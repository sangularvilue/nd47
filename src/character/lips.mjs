import { smooth } from './performance.mjs';

// The contact solver closes the centre. Near full closure also seal the
// flanks, where the upper can diverge from the lower by a fraction of a mm.
// The ICT jaw response separates lower-lip vertices from the opposing surface.
export function lipContact(asset) {
  const landmarks = [6216, 6470, 5711, 5966].map((k) => asset.src.indexOf(k) * 3 + 1);
  if (landmarks.some((i) => i < 0)) throw Error('Missing ICT lip landmarks');
  const [upperL, lowerL, upperR, lowerR] = landmarks;
  const region = [];
  asset.jawOpen$.forEach((id, i) => {
    if (asset.src[id] >= 11248) return;
    const index = id * 3;
    const x = asset.pos[index];
    const weight =
      smooth(0.012, 0.028, -asset.jawOpen[3 * i + 1] * 0.00001) *
      smooth(0.023, 0.016, Math.abs(x)) *
      smooth(0.012, 0.003, Math.abs(asset.pos[index + 1] + 0.072)) *
      smooth(0.016, 0.027, asset.pos[index + 2]);
    if (weight > 0) region.push([index + 1, weight, x < 0, smooth(0, 0.009, Math.abs(x))]);
  });
  const lift = (gap) => Math.max(0, Math.min(0.0007, gap + 0.00006));
  return (positions, seal) => {
    const contact = smooth(0.65, 0.98, seal ?? 0);
    if (!contact) return;
    const left = lift(positions[upperL] - positions[lowerL]);
    const right = lift(positions[upperR] - positions[lowerR]);
    for (const [index, weight, isRight, flank] of region) {
      positions[index] += contact * weight * (0.000065 + flank * (isRight ? right : left));
    }
  };
}

// Optional F/V pose on the full ICT mesh. The tooth tips and inner lip
// are measured after identity, jaw, roll and expression deformations.
export function incisorContact(asset) {
  let clearance;
  const [left, right, lip, upper] = [18074, 18150, 5517, 5533].map((id) => asset.src.indexOf(id) * 3);
  if (Math.min(left, right, lip, upper) < 0) throw Error('Missing ICT incisor landmarks');
  const region = [];
  asset.jawOpen$.forEach((id, i) => {
    if (asset.src[id] >= 11248) return;
    const j = id * 3;
    const weight =
      smooth(0.013, 0.031, -asset.jawOpen[3 * i + 1] * 0.00001) *
      smooth(0.021, 0.004, Math.abs(asset.pos[j])) *
      smooth(0.016, 0.003, Math.abs(asset.pos[j + 1] - asset.pos[lip + 1])) *
      smooth(0.014, 0.004, Math.abs(asset.pos[j + 2] - asset.pos[lip + 2]));
    if (weight > 0) region.push([j, weight]);
  });
  return (p, strength, seal, exit = 0, lead = 0) => {
    if (!strength && !exit) return;
    const blend = (strength ?? 0) * smooth(0.65, 0, seal ?? 0);
    const y = Math.min(p[left + 1], p[right + 1]) - 0.00012;
    const z = (p[left + 2] + p[right + 2]) / 2 + 0.00055;
    const dy = Math.max(-0.005, Math.min(0.003, y - p[lip + 1]));
    const dz = Math.max(-0.003, Math.min(0.002, z - p[lip + 2]));
    // A tall exposed crown needs more lead to pass in front of the edge
    // before bilabial closure. Ease forward while the rim is still low.
    const exposure = p[upper + 1] - Math.min(p[left + 1], p[right + 1]);
    const advance = lead && strength
      ? lead * smooth(0.0035, 0.005, exposure) * smooth(0, 0.48, strength) *
        Math.min(0.0025, Math.max(0, z + 0.004 - p[lip + 2] - blend * dz))
      : 0;
    for (const [j, weight] of region) {
      p[j + 1] += blend * weight * dy;
      p[j + 2] += weight * (blend * dz + advance);
    }
    // During the release, keep the wet inner rim below the cutting
    // edge until it has moved forward past the face of the crown.
    if (exit) {
      for (const [j, weight] of region) {
        const back = smooth(0.0038, 0.001, p[j + 2] - z);
        const over = Math.max(0, p[j + 1] - y + 0.00015);
        p[j + 1] -= exit * back * Math.min(1, 1.8 * weight) * Math.min(0.005, over);
      }
    }
    // A wider crown can land higher on the flanks. Limit the second
    // correction to fully rolled poses and leave bilabial timing intact.
    if (blend > 0.8) {
      clearance ??= cuttingEdge(asset);
      const gap = Math.min(...clearance(p));
      const drop = smooth(0.8, 1, blend) * Math.max(0, Math.min(0.001, 0.00005 - gap));
      if (drop) for (const [j, weight] of region) p[j + 1] -= weight * drop;
    }
  };
}

export function cuttingEdge(a) {
  const { src, ix } = a;
  const tips = [18074, 18150].map((id) => src.indexOf(id) * 3);
  let seeds = new Set([5517, 5938, 6443]),
    patch;
  for (let ring = 0; ring < 5; ring++) {
    patch = [];
    const next = new Set();
    for (let i = 0; i < a.groups.skin; i += 3) {
      const tri = [ix[i], ix[i + 1], ix[i + 2]];
      if (!tri.some((k) => seeds.has(src[k]))) continue;
      tri.forEach((k) => next.add(src[k]));
      patch.push(tri.map((k) => k * 3));
    }
    seeds = next;
  }
  // Vertical ray through each cutting tip, evaluated in head space.
  function gap(v, k) {
    let distance = Infinity;
    for (const [i, j, l] of patch) {
      const ux = v[j] - v[i],
        uz = v[j + 2] - v[i + 2],
        vx = v[l] - v[i],
        vz = v[l + 2] - v[i + 2];
      const x = v[k] - v[i],
        z = v[k + 2] - v[i + 2],
        det = ux * vz - uz * vx;
      if (Math.abs(det) < 1e-15) continue;
      const s = (x * vz - z * vx) / det,
        t = (ux * z - uz * x) / det;
      if (s < 0 || t < 0 || s + t > 1) continue;
      distance = Math.min(
        distance,
        v[k + 1] - v[i + 1] - s * (v[j + 1] - v[i + 1]) - t * (v[l + 1] - v[i + 1]),
      );
    }
    return distance;
  }
  return (v) => tips.map((k) => gap(v, k));
}
