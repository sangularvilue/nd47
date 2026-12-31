import { arch } from './dental-arch.mjs';
// Bind-space vertex colors for the ICT mouth. Colors are linear RGB.
const clamp = (x) => Math.max(0, Math.min(1, x));
function smooth(lo, hi, x) {
  const t = clamp((x - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
}

function tintTeeth(asset, indices, colors, protectedVertices, dentalShade, edges) {
  // A coarse crown can lose its lowest vertex or its widest points.
  // Evaluate each retained source in the original crown's coordinate system.
  for (const i of new Set(indices)) {
    if (protectedVertices[i]) continue;
    const id = asset.src[i];
    const row = arch.find(([first, last]) => first <= id && id <= last);
    if (!row) throw Error('Missing dental source ' + id);
    const [, , up, side, rank, tangent, tip, lo, hi, centerZ] = row;
    const [x0, y0, z0] = asset.pos.subarray(i * 3, i * 3 + 3);
    const y = 1000 * up * y0, z = z0 * 1000;
    const a = 1000 * (side * x0 - tangent * z0);
    const dentin = [0.075, 0.135, 0.205, 0.16][Math.min(rank, 3)] +
      side * (rank % 2 ? 0.023 : -0.017);
    const u = 2 * clamp((a - lo) / Math.max(hi - lo, 0.1)) - 1;
    // Thin cutting enamel and rounded corners reveal the dark mouth.
    // Offset the wear slightly between the upper incisors.
    const wear = up === 1 && rank < 3
      ? [0.20, 0.48, 0.12][rank] * (1 + side * 0.24) + 0.35 * u ** 2 * (1 + 0.24 * u)
      : 0;
    const edge = y - tip;
    // Only trim toward the gum, with a larger radius at the outside
    // corner. Keep the central contact tips and the lower arch fixed.
    if (edges && up === 1 && rank < 2 && edge < 4 &&
        asset.src[i] !== 18074 && asset.src[i] !== 18150) {
      const radius = u > 0 ? (rank ? 1.25 : 1.04) : (rank ? 0.75 : 0.41);
      const cut = radius * smooth(0.24, 1, Math.abs(u)) * (1 - edge / 4) ** 2;
      if (cut > 0) edges.push([i * 3 + 1, cut * 0.001]);
    }
    const thin = Math.exp(-edge / (0.85 + wear));
    const neck = smooth(2.8, 9.5, edge);
    const depth = 0.38 + 0.62 * smooth(-26, 25, 0.65 * centerZ + 0.35 * z);
    const shade = 1.23 * depth * (1 - 0.24 * u ** 2 + side * (rank % 2 ? 0.014 : -0.019));
    const canine = rank === 2;
    colors[i * 3] = shade * (0.48 - 0.18 * thin - 0.16 * neck);
    colors[i * 3 + 1] = shade * (0.403 - 0.13 * thin - 0.16 * neck) * (canine ? 0.94 : 1);
    colors[i * 3 + 2] = shade * (0.315 - 0.064 * thin - 0.141 * neck) * (canine ? 0.87 : 1);
    if (dentalShade) {
      // Relative linear RGB attenuation, shared with dentition.py.
      const loss = dentin + 0.08 * neck + 0.047 * u ** 2;
      const warm = 1 - 0.72 * thin;
      const strength = dentalShade / 100;
      colors[i * 3] *= 1 - strength * loss;
      colors[i * 3 + 1] *= 1 - strength * (loss + 0.046 * warm);
      colors[i * 3 + 2] *= 1 - strength * (loss + 0.122 * warm);
    }
  }
}

// Supply the head's existing RGB buffer. Enamel is absolute linear RGB
// (white material base); tissue colors attenuate the existing material bases.
export function tintMouth(asset, colors, dentalShade = 0, edges = null) {
  if (!Number.isFinite(dentalShade) || dentalShade < 0 || dentalShade > 100)
    throw RangeError('Invalid dental shade');
  const { ix, groups, pos } = asset;
  const protectedVertices = new Uint8Array(pos.length / 3);
  const oral = {};
  let start = 0;
  for (const [name, count] of Object.entries(groups)) {
    const indices = ix.subarray(start, start + count);
    start += count;
    if (name === 'cavity' || name === 'tongue' || name === 'teeth') oral[name] = indices;
    else for (const i of indices) protectedVertices[i] = 1;
  }

  for (const [name, indices] of Object.entries(oral)) {
    if (name === 'teeth') {
      tintTeeth(asset, indices, colors, protectedVertices, dentalShade, edges);
      continue;
    }
    for (const i of new Set(indices)) {
      const k = i * 3;
      const x = Math.abs(pos[k] * 1000);
      const y = pos[k + 1] * 1000;
      const z = pos[k + 2] * 1000;
      // The cavity group also contains the eye sockets and shares vertices
      // with the skin at the openings.
      if (protectedVertices[i] || y > -25) continue;
      const front = smooth(-20, 28, z) * (1 - 0.48 * smooth(13, 34, x));
      const cavity = name === 'cavity';
      const aperture = 1 - 0.4 * smooth(3, 19, Math.abs(y + 70));
      const shade = cavity ? 0.08 + 0.74 * front * aperture : 0.12 + 0.43 * front;
      colors[k] = shade;
      colors[k + 1] = shade * (cavity ? 0.89 : 0.82);
      colors[k + 2] = shade * (cavity ? 0.93 : 0.89);
    }
  }
}
