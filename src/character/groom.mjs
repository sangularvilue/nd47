import * as T from 'three';
import { frontLayers } from './curtain.mjs';
import { fringe } from './fringe.mjs';
import { rng } from '../people2/outfit.js';
import { sample, smooth } from './performance.mjs';
const tau = 2 * Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const vec = (...a) => new T.Vector3(...a);

// A damped tip follows the moving crown. Replay a short, fixed time window
// to make an arbitrary seek agree with sequential playback at every LOD.
// The crown lever is relative to the skull pivot in the bind pose.
export function tipOffset(clip, seconds, length) {
  const step = 1 / 90;
  const omega = 2 * Math.PI * clamp(7.6 / Math.sqrt(length * 0.34), 2.3, 8.5);
  const maximum = Math.min(0.02, length * 0.0009);
  const tip = vec(0, 0, 0),
    velocity = vec(0, 0, 0);
  function crown(at) {
    const v = sample(clip, at);
    const fill = v.chestLift || 0;
    return vec(
      0.055 * (v.neckYaw + (v.torsoYaw || 0)) - 0.128 * v.neckRoll,
      0.004 * fill - 0.055 * v.neckPitch,
      0.003 * fill + 0.128 * v.neckPitch,
    );
  }
  let previous = crown(seconds - 42 * step);
  let current = crown(seconds - 41 * step);
  for (let i = 40; i >= 0; i--) {
    const next = crown(seconds - i * step);
    const impulse = previous.add(next).addScaledVector(current, -2);
    velocity.multiplyScalar(1 - 1.32 * omega * step);
    velocity.addScaledVector(tip, -omega * omega * step).addScaledVector(impulse, -1 / step);
    tip.addScaledVector(velocity, step);
    previous = current;
    current = next;
  }
  return tip.clampLength(0, maximum);
}

// Measured from the ICT eye midpoint. Interpolate the skull radius, excluding ears.
// All tiers sample the same guide field, including the low-poly hair envelope.
export function groom(r, tier, shape, neutral, indices) {
  const random = rng(215),
    { sin, cos, abs } = Math;
  const color = new T.Color(r.color),
    white = new T.Color('#c3beba');
  const part = 0.014 * r.part,
    long = smooth(6, 20, r.length),
    curl = r.curl / 100,
    flow = r.flow / 100;
  const crown = (r.crownBreak || 0) / 100;
  const ringlets = smooth(21, 31, r.length) * smooth(28, 42, r.curl);
  // At the longest settings there are about two full turns below the ears.
  // Keep at least four samples per turn on the draped portion of a film lock.
  // Studio displays each line as triangles. Sample the crown arc more
  // densely there. Film reconstruction smooths its own exported guides.
  const segments = tier.segments * (ringlets > 0 ? (tier.face === 1 ? 4 : 2) : 1);
  // Fit a smooth radial field to the current scalp. Fill sparse bins with a
  // soft ellipsoid prior so the envelope is available on reduced meshes too.
  const cols = 36,
    rows = 20,
    field = new Float32Array(cols * rows);
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const az = (tau * i) / cols,
        lat = j * 0.14,
        dx = sin(az) * sin(lat),
        dy = cos(lat),
        dz = cos(az) * sin(lat);
      let total = 0.12,
        radius = 0.12 / Math.hypot(dx / 0.078, dy / 0.102, dz / 0.095);
      for (let k = 0; k < indices.length; k++) {
        if (indices[k] >= 11248) continue;
        const x = neutral[k * 3],
          y = neutral[k * 3 + 1] - 0.004,
          z = neutral[k * 3 + 2] + 0.074;
        if (y < -0.068 || (abs(x) > 0.083 && y < 0.016) || (z > 0.073 && y < 0.024)) continue;
        const dot = x * dx + y * dy + z * dz;
        if (dot < 0.055) continue;
        const d = x * x + y * y + z * z - dot * dot;
        if (d > 0.0016) continue;
        const weight = 1 / (1 + d * 6500) ** 3;
        radius += weight * (dot + d / 0.18);
        total += weight;
      }
      field[i * rows + j] = radius / total;
    }
  function sampleRadius(a, b) {
    const u = ((a / tau + 2) % 1) * cols,
      i = Math.floor(u),
      v = clamp(b / 0.14, 0, rows - 1.001),
      j = Math.floor(v);
    const at = (k) => field[k * rows + j] * (1 - v + j) + field[k * rows + j + 1] * (v - j);
    return at(i) * (1 - u + i) + at((i + 1) % cols) * (u - i);
  }
  // Recede at the temples independently of the centre hairline. Use
  // scalp azimuth so the same outline drives pigment, guides and shells.
  function templeArc(front, side) {
    if (!r.recession) return 0;
    const angle = Math.atan2(Math.abs(side), front);
    const shift = side < 0 ? 0.037 : -0.018;
    const bay = smooth(0.10, 0.64 + shift, angle) * smooth(1.39, 0.84 + shift, angle);
    return r.recession * 0.0046 * bay * (1 + 0.046 * side);
  }
  function hairline(a) {
    const front = cos(a),
      side = sin(a),
      back = smooth(0.1, -0.9, front);
    return (
      1.02 +
      0.47 * smooth(1, 0.4, front) +
      0.28 * smooth(0.55, 0.3, front) +
      0.48 * back +
      r.hairline * 0.009 * front -
      templeArc(front, side) -
      0.042 * cos(a * 4) * Math.max(0, front) +
      0.019 * sin(21 * a) +
      0.016 * sin(13 * a) +
      0.014 * sin(37 * a)
    );
  }
  // Tint the scalp behind the strands, feathering to bare skin at the
  // same hairline used to grow the guides. Avoid painted-on patches at the temples.
  const roots = new Float32Array(neutral.length).fill(1);
  for (let i = 0; i < indices.length; i++) {
    if (indices[i] >= 11248) continue;
    const k = 3 * i,
      x = neutral[k],
      y = neutral[k + 1] - 0.004,
      z = neutral[k + 2] + 0.074;
    const a = Math.atan2(x, z);
    const angle = Math.atan2(Math.hypot(x, z), y);
    const mask =
      smooth(0.02, 0.195, hairline(a) - angle) *
      smooth(0.025, 0.066, Math.hypot(x, y, z)) *
      smooth(-0.068, -0.032, y) *
      smooth(0.086, 0.076, Math.abs(x)) *
      (0.45 + 0.0052 * r.density);
    for (let c = 0; c < 3; c++) roots[k + c] = 1 - mask * (1 - Math.min(1, baseTone(c)));
  }
  function baseTone(c) {
    return [color.r, color.g, color.b][c] * 1.4;
  }
  function shapeCrown(p, radius, amount) {
    // Move neighbours in space together, even if their follicles are far
    // apart. Keep the part assignment and the fall below the ears intact.
    const height = smooth(0.045, 0.103, p.y);
    const relief = smooth(0.001, 0.020, p.length() - radius);
    const strength = amount * height * relief;
    const wave = sin(61 * p.x + 19 * p.z + 0.8 * sin(71 * p.z));
    const bend = sin(105 * p.x - 27 * p.z + 1.2 * wave);
    p.y += strength * (0.006 * wave + 0.0025 * bend - 0.002);
    p.x += strength * (0.0025 * bend - 0.0035);
  }
  // Carry the roots across the skull to a curtain beside or behind the ears.
  // The spiral then advances along the fall in metres. Neighbours share its
  // phase and break apart slightly nearer the end of each lock.
  function ringlet(a, angle, t, jitter, seed, volume) {
    const x = sin(a) * sin(angle), y = cos(angle), z = cos(a) * sin(angle);
    // Small irregularities in the part are tied to root location so the
    // same follicles stay on the same side across tiers and frame seeks.
    const split = 0.5 * part * smooth(-0.6, 0.45, z);
    const side = x < split + 0.022 * sin(27 * z) + 0.014 * sin(53 * z) ? -1 : 1;
    // End the part near the vertex. Direct medial roots over the occiput
    // instead of splitting the entire rear crown into two lateral fans.
    const rear = smooth(0.13, -0.33, z) * smooth(0.73, 0.06, abs(x));
    const lateral = 1.57 - 0.63 * z - 0.9 * Math.min(0, z) + 0.13 * flow;
    const whorl = 0.12 * sin(6 * z + 3 * x) + 0.045 * flow;
    const lane = lateral + rear * (Math.PI - side * (1.14 * x + whorl) - lateral);
    const band = Math.round(9 * lane + 0.6 * sin(7 * angle));
    const roll = sin(13.73 * band + 2.7 * side);
    // Use scalp coordinates for a second, continuous scale of curl variation.
    // Nearby fibres share a wave even across the quantized routing lanes.
    const wave = sin(10 * x + 5 * z + 2 * y) * cos(7 * z - 3 * y);
    // Gather the hanging locks without moving their follicles. Reduce
    // within-lock spread and shift the centres independently by a few mm.
    const separate = (r.separation || 0) * 0.01;
    const gather = 0.38 + 0.32 * separate;
    const route = side * ((1 - gather) * lane + gather * band / 9 + 0.036 * wave
      + 0.052 * separate * roll);
    const dx = sin(route), dz = cos(route);
    const sweep = Math.acos(clamp(x * dx + z * dz, -1, 1));
    const exit = clamp(0.13 + 0.23 * sweep, 0.15, 0.59);
    const u = Math.min(1, t / exit);
    // Keep nape roots below the ear line instead of pulling them up
    // towards the part. Higher roots follow a lifted arc around the skull.
    const lower = Math.min(0, y);
    const ridge = sin(18 * z + 6 * x + 2 * sin(7 * x)) * cos(8 * y - 3 * x);
    const puff = (0.11 + 0.065 * wave + 0.04 * ridge) * Math.max(0, z);
    const p = vec(
      x * (1 - u) + dx * u,
      y * (1 - u) + lower * u + puff * sin(Math.PI * u),
      z * (1 - u) + dz * u,
    ).normalize();
    const settling = smooth(0, 0.55, u);
    const lift = (0.02 + 0.12 * volume + 0.005 * roll + 0.012 * jitter) * settling;
    // Flatten the broad paired arches above the temples. Individual
    // sections peak at slightly different distances along the sweep.
    const arch = sin(Math.PI * u ** (1 + 0.22 * wave));
    const ridgeLift = separate * 0.006 * (0.5 + 0.5 * ridge) ** 2;
    const crest = (volume * (0.30 + 0.11 * ridge) + 0.0025 * roll + ridgeLift) * arch;
    const radius = sampleRadius(Math.atan2(p.x, p.z), Math.acos(clamp(p.y, -1, 1)));
    p.multiplyScalar(radius + lift + crest + 0.00045);
    if (crown && t) shapeCrown(p, radius, crown);
    const fall = Math.max(0, (t - exit) / (1 - exit));
    const fade = 1 - r.fade * 0.01 * smooth(0.76, 1.69, angle);
    const drop = fall * Math.max(0, r.length * 0.01 - 0.052 - 0.066 * sweep + 0.06 * lower) *
      (0.81 + 0.065 * roll + 0.10 * jitter + 0.036 * seed) * fade;
    const pitch = 32 + 28 * curl + 5 * roll + 6 * wave;
    const phase = drop * pitch + band * 1.84 + (0.43 - 0.22 * separate) * seed + 2.7 * side
      + 0.66 * wave + 0.56 * sin(16 * drop + 2.1 * roll);
    const coil = smooth(0.67, 1.27 + 0.11 * wave, t / exit) * curl * (0.017 + 0.004 * roll - 0.003 * wave) * (1 - 0.21 * fall);
    const outward = coil * cos(phase) + 0.009 * sin(3.8 * fall + roll) * fall;
    const across = coil * sin(phase);
    return [p.x + dx * outward - dz * across, p.y + 0.004 - drop,
            p.z - 0.074 + dz * outward + dx * across - 0.01 * fall];
  }
  function guide(a, h, t, jitter = 0, seed = 0) {
    const front = cos(a),
      side = sin(a),
      back = smooth(0.1, -0.9, front);
    const angle = h * hairline(a),
      top = cos(angle),
      wide = sin(angle);
    const bias = Math.tanh(6 * (side * wide - part * 0.54));
    const fade = 1 - r.fade * 0.01 * smooth(0.76, 1.69, angle);
    const len = r.length * 0.01,
      sweep = t * Math.min(len, 0.11) * (0.41 + abs(flow) * 0.46) * fade;
    const drape = long * smooth(0.58, 0.97, h) * (1 - smooth(0.46, 0.91, front));
    const volume =
      (1 - 0.39 * Math.exp(-(((side * wide - part * 0.56) / 0.058) ** 2)) * Math.max(0, front)) *
      fade *
      Math.min(0.008 + r.volume * 0.00031, len * 0.46) *
      (0.38 + 0.62 * Math.max(top, 0)) *
      (1 + jitter);
    const spiral = ringlets && t ? ringlet(a, angle, t, jitter, seed, volume) : null;
    if (spiral && ringlets === 1) return spiral;
    const lock = 0.3 * sin(17 * a + 6 * h) + 0.17 * cos(35 * a - 2 * h);
    // Straight short locks arch, then settle near the scalp. Group the
    // tips into neighbouring sweeps, leaving the curlier cuts more upright.
    const settle = (1 - long) * (1 - curl) * smooth(2, 4, r.length);
    const comb = settle * smooth(0.02, 0.76, front) * Math.min(1, Math.abs(part) * 2);
    const off =
      0.00045 +
      volume *
        (0.03 + (0.76 - 0.465 * settle) * t + (0.34 + 0.025 * settle) * sin(t * Math.PI)) *
        (1 + lock * (1 - 0.46 * settle));
    const wave = Math.min(r.length * 0.0008, 0.011) * curl * t * sin(12 * t + seed + 7 * a);
    const n = vec(side * wide, top, front * wide);
    n.x += bias * sweep * 6 + sweep * (0.92 * Math.sin(a * 15) + seed - 1);
    n.y += sweep * (0.6 * Math.cos(a * 16) + 0.7 * (seed - 1));
    n.z -= sweep * (flow * 8 + 2);
    n.y -= sweep * 4 * back;
    // Follow the part across the crown. Reduce the upright crest at the midline.
    n.x += comb * sweep * (bias * 8.7 - part * 3.1);
    n.y -= settle * sweep * (4.9 * wide * (1 - front * 0.43) + 1.2 * t);
    n.z -= comb * sweep * (2.8 * t - 0.9);
    // A band of neighbouring roots rises together, then breaks sideways.
    // Use scalp coordinates so the pattern survives sparse sampling and seeks.
    let lift = 0;
    if (r.separation && t) {
      const x = side * wide, z = front * wide;
      const band = 24 * x + 11 * z + 1.5 * sin(13 * z + 4 * x);
      const ridge = 0.5 + 0.5 * cos(band);
      const roll = sin(19 * z - 8 * x) * 0.5 + 0.5;
      const amount = r.separation * 0.01 * settle * smooth(0.08, 0.65, top);
      const arc = amount * sin(t * (2.4 + 0.96 * roll));
      lift = arc * (ridge ** 2 * (0.006 + 0.011 * roll) - 0.002);
      n.x -= arc * (0.034 * sin(band) + 0.06 * sin(9 * z - 13 * x));
      n.z += arc * (0.07 * cos(12 * x + 8 * z) - 0.017 * sin(band));
    }
    n.normalize();
    const radius = sampleRadius(Math.atan2(n.x, n.z), Math.acos(n.y)) + off + lift;
    const original = [
      n.x * radius + wave,
      n.y * radius + 0.004 - drape * t * t * Math.max(0, len - 0.045) + wave * 0.5,
      n.z * radius - 0.074 - 0.024 * drape * t + wave * 0.65,
    ];
    if (!spiral) return original;
    // Two outside points can have a chord through the head. Retain the
    // scalp clearance while transitioning from the short to hanging route.
    const point = vec(...original).lerp(vec(...spiral), ringlets).sub(centre);
    const reach = point.length();
    const az = Math.atan2(point.x, point.z);
    const lat = Math.acos(clamp(point.y / reach, -1, 1));
    const clearance = 4 * ringlets * (1 - ringlets) * smooth(0, 0.22, t) * 0.012;
    const outside = sampleRadius(az, lat) + clearance;
    if (reach < outside) point.multiplyScalar(outside / reach);
    return point.add(centre).toArray();
  }
  // Leave pigmented crops on their existing path. Flattening their
  // contrast hides dark curls against the undercoat.
  const crop = tier.face < 2 ? smooth(4, 2, r.length) * smooth(35, 80, r.gray) : 0;
  const pos = [],
    colors = [],
    ix = [],
    weights = [];
  const put = (p, c, w) => {
    pos.push(...p);
    colors.push(...c.toArray());
    weights.push(w);
  };
  const base = color.clone().lerp(white, r.gray * 0.008);
  const nx = tier.hairs ? 64 : 18,
    ny = tier.hairs ? 14 : 6;
  const centre = vec(0, 0.004, -0.074);
  // The crowd head only has 51 samples. Moving each ring down its own
  // strand used to split the pole and uncover the forehead at a side part.
  // Use guide height on a closed radial shell and protect the sparse scalp.
  const hull = [];
  if (!tier.hairs) {
    for (let i = 0; i < indices.length; i++) {
      const p = vec()
        .fromArray(neutral, i * 3)
        .sub(centre);
      if (indices[i] < 11248 && p.y > -0.045 && !(p.z > 0.078 && p.y < 0.024)) hull.push(p);
    }
  }
  function envelope(a, h) {
    if (!h) a = 0;
    const root = vec(...guide(a, h, 0)).sub(centre);
    const arc = vec(...guide(a, h, tier.hairs ? 0.33 : 0.61, 0.04 * cos(a * 14))).sub(centre);
    const axis = root.clone().normalize();
    const theta = h * hairline(a);
    const sample = (v) => sampleRadius(Math.atan2(v.x, v.z), Math.acos(clamp(v.y / v.length(), -1, 1)));
    // Sample only the crown lift here; distance down a hanging curl is
    // not volume above the scalp.
    const height = Math.max(0.0008, arc.length() - sample(arc));
    const partDistance = Math.abs(axis.x - 0.5 * part * smooth(-0.6, 0.45, axis.z));
    const partFill = tier.hairs ? smooth(0.03, 0.46, partDistance) : 1;
    const lift = height + ringlets * ((0.008 + 0.00007 * r.volume) * partFill - height);
    const density = 0.3 + 0.007 * r.density;
    let radius = sampleRadius(a, theta) + lift * density * (1 - 0.52 * smooth(0.73, 1, h));
    for (const p of hull) {
      const dot = p.dot(axis);
      if (dot > 0) radius = Math.max(radius, dot - 6 * (p.lengthSq() - dot * dot));
    }
    // Allow for the chord between successive rings cutting into the curved skull.
    const bias = tier.hairs ? -0.0012 - 0.004 * smooth(0.82, 0.96, h) : 0.0028;
    const rim = axis.multiplyScalar(radius + bias);
    // The mobile shell has no ribbons. Soften the same displacement at
    // its sparse vertices before the existing scalp clearance pass.
    if (!tier.hairs && crown && ringlets)
      shapeCrown(rim, sampleRadius(a, theta), 0.65 * crown * ringlets);
    rim.add(centre);
    const drape = long * smooth(0.57, 0.96, h) * smooth(0.91, 0.46, cos(a));
    if (drape) rim.lerp(vec(...guide(a, h, 0.82, 0.04 * cos(a * 14))), drape);
    return rim.toArray();
  }
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= ny; j++) {
      const a = i === nx ? 0 : (tau * i) / nx,
        h = (j / ny) * 0.962;
      const k = pos.length / 3;
      const motion = 0.025 + long * smooth(0.57, 0.96, h) * smooth(0.91, 0.46, cos(a));
      put(
        envelope(a, h),
        base
          .clone()
          .multiplyScalar(tier.hairs ? 0.52 + 0.16 * cos(16 * a + 4 * h) : 0.83 + 0.18 * cos(6 * a + 3 * h)),
        motion * 0.68,
      );
      if (i * j) ix.push(k - ny - 2, k - ny - 1, k, k - ny - 2, k, k - 1);
    }
  if (!tier.hairs) {
    // Check the actual triangles at the scalp vertices. Chords across
    // the crown can sit inside the skin even when all the corners clear.
    // Scale all three corners of the closest patch radially so the hit
    // moves out to the scalp. Share any correction at the pole and seam.
    const points = weights.map((_, i) =>
      vec()
        .fromArray(pos, i * 3)
        .sub(centre),
    );
    const factors = new Float32Array(points.length).fill(1);
    const canonical = (i) => (i % (ny + 1) ? i % (nx * (ny + 1)) : 0);
    const ray = new T.Ray(),
      hit = vec();
    for (const v of hull) {
      ray.direction.copy(v).normalize();
      let at = -1,
        far = 0;
      for (let i = 0; i < ix.length; i += 3) {
        if (
          ray.intersectTriangle(points[ix[i]], points[ix[i + 1]], points[ix[i + 2]], false, hit) &&
          hit.lengthSq() > far
        ) {
          at = i;
          far = hit.lengthSq();
        }
      }
      if (at < 0) continue;
      const scale = Math.min(1.16, (v.length() + 0.0015) / Math.sqrt(far));
      for (let j = 0; j < 3; j++) {
        const k = canonical(ix[at + j]);
        factors[k] = Math.max(factors[k], scale);
      }
    }
    // Emit one shared pole and a closed seam so normals and tint
    // interpolate continuously. Drop the collapsed half of each top quad.
    const vertices = new Map(),
      triangles = ix.splice(0);
    const tint = colors.splice(0),
      motion = weights.splice(0);
    pos.length = 0;
    for (let i = 0; i < triangles.length; i += 3) {
      const ids = triangles.slice(i, i + 3).map(canonical);
      if (ids[0] === ids[2]) continue;
      for (const k of ids) {
        if (!vertices.has(k)) {
          vertices.set(k, weights.length);
          put(
            points[k].multiplyScalar(factors[k]).add(centre).toArray(),
            new T.Color().fromArray(tint, 3 * k),
            motion[k],
          );
        }
        ix.push(vertices.get(k));
      }
    }
  }
  // Each lock is a tapered ribbon. The film exporter can reuse the centre lines.
  // Only full hanging curls have enough ribbons to hide the scalp shell.
  // Leave the shell in the geometry for export, excluding it from WebGL draws.
  const curtain = ringlets === 1 && tier.face < 2 && r.density >= 60;
  const shellIndices = ix.length;
  const bundle = curtain || crop;
  const flowAxis = bundle ? new Int16Array(4 * (weights.length +
    2 * (segments + 1) * Math.ceil(tier.hairs * r.density / 100))) : null;
  const halfStrip = bundle ? new Int16Array(3 * flowAxis.length / 4) : null;
  const guides = [];
  const loose = (r.wisps > 0 || (r.frontLayers > 0 && r.length > 20)) && tier.hairs;
  const strokes = [];
  for (let i = 0; i < (tier.hairs * r.density) / 100; i++) {
    const a = random() * tau,
      h = Math.sqrt(random()) * 1.035,
      j = (random() - 0.45) * 0.6,
      seed = random() * 2;
    const silver = random() < r.gray * 0.01;
    const shade = (silver ? white : color).clone().multiplyScalar(0.48 + random() * 1.24);
    if (tier.hairs && r.gray) {
      // Each triangle strip covers a small bundle. Average its unpigmented
      // strands with surrounding fibres so a single tip cannot flash white.
      const coverage = r.gray / 100;
      shade.lerp(base, 0.64 - 0.20 * coverage);
      if (silver) shade.multiplyScalar(0.62 + 0.10 * coverage);
    }
    const w = (tier.hairs < 1000 ? 0.00255 : tier.hairs < 5000 ? 0.00083 : 0.00048) * (0.5 + random());
    if (loose) {
      const line = [];
      for (let n = 0; n <= segments; n++) line.push(...guide(a, h, n / segments, j, seed));
      strokes.push({ line, h, shade, w });
    } else {
      const path = Array.from({ length: segments + 1 }, (_, n) =>
        vec(...guide(a, h, n / segments, j, seed)),
      );
      ribbon(path, h, shade, w);
    }
  }
  if (loose) {
    // Direct the centre lines before building ribbon normals or exporting
    // them. Keep the ordinary streaming generator for the other cuts.
    const changed = fringe(strokes.map((s) => s.line), r);
    const front = frontLayers(strokes, r, changed);
    strokes.forEach(({ line, h, shade, w }, i) => {
      const path = Array.from({ length: segments + 1 }, (_, n) => vec().fromArray(line, n * 3));
      const blend = changed.has(i) ? r.wisps / 100 : 0;
      const taper = 1 - blend + blend * Math.sqrt(tier.hairs / 8000);
      ribbon(path, h, shade, w * taper * (front.has(i) ? 0.56 : 1));
    });
  }
  function ribbon(path, h, shade, w) {
    const strand = [];
    const rootNormal = path[0].clone().sub(centre).normalize();
    const axis = vec().crossVectors(rootNormal, path.at(-1).clone().sub(path[0])).normalize();
    const edge = smooth(0.84, 1.035, h);
    for (let n = 0; n <= segments; n++) {
      const t = n / segments,
        p = path[n],
        k = pos.length / 3;
      strand.push(...p.toArray());
      // Parallel transport the width axis instead of forcing every lock to
      // face around the head. A sideways sweep needs height across the hair.
      const tangent = path[Math.min(n + 1, segments)]
        .clone()
        .sub(path[Math.max(0, n - 1)])
        .normalize();
      axis.addScaledVector(tangent, -axis.dot(tangent)).normalize();
      // Long ribbons need a larger footprint along the drape. Keep the
      // identical centreline, tip taper and guide export used by Cycles.
      const coverage = 1 + ringlets * (1.14 + 0.85 * t);
      const width = w * coverage * (1 - 0.98 * t ** 1.8) * (1 - 0.85 * edge),
        c = shade.clone().multiplyScalar(
          (0.57 + 0.92 * t) * (1 + 0.36 * edge) *
          (1 - 0.46 * smooth(0.2, 0.94, t) * smooth(0.065, 0.42, shade.g)),
        );
      for (const sign of [-1, 1]) {
        if (bundle) {
          // Unit tangent and signed width, with distances packed in centimetres.
          const id = weights.length;
          for (let i = 0; i < 3; i++) {
            flowAxis[id * 4 + i] = Math.round(32767 * tangent.getComponent(i));
            halfStrip[id * 3 + i] = Math.round(3276700 * sign * width * axis.getComponent(i));
          }
          flowAxis[id * 4 + 3] = Math.round(3276700 * sign * width);
        }
        put(
          p
            .clone()
            .addScaledVector(axis, sign * width)
            .toArray(),
          c,
          t * t,
        );
      }
      if (n) ix.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
    if (tier.face === 0) guides.push(strand);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  const mesh = new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: tier.face === 2 ? 0.77 : 0.68,
      side: T.DoubleSide,
    }),
  );
  if (bundle) {
    g.setAttribute('flowAxis', new T.BufferAttribute(flowAxis, 4, true));
    g.setAttribute('halfStrip', new T.BufferAttribute(halfStrip, 3, true));
  }
  if (crop) shadeCrop(mesh.material, crop, base);
  if (curtain) {
    g.setDrawRange(shellIndices, ix.length - shellIndices);
    mesh.material.customProgramCacheKey = () => 'hanging-curl-v2';
    mesh.material.onBeforeCompile = (shader) => {
      // Orient the strip across its projected centreline. The previous
      // transported plane vanished edge-on, exposing the angular shell.
      shader.vertexShader = `
        attribute vec4 flowAxis;
        attribute vec3 halfStrip;
        varying vec3 vFibre;
        varying float vOcclusion;
      ` + shader.vertexShader.replace('#include <begin_vertex>', `
        vec3 core = position - 0.01 * halfStrip;
        vec3 eye = normalize(-(modelViewMatrix * vec4(core, 1.0)).xyz);
        vec3 side = cross(flowAxis.xyz, eye * normalMatrix);
        vec3 transformed = core + side * inversesqrt(max(0.002, dot(side, side))) * (0.0074 * flowAxis.w);
        vFibre = mat3(modelViewMatrix) * flowAxis.xyz;
        // Light reaches the outside of the curtain more readily than the
        // underlayers near the ears and jaw. Follow the actor during turns.
        float radius = length(vec3(core.x, max(core.y - 0.004, 0.0), core.z + 0.074));
        vOcclusion = mix(0.32, 1.0, smoothstep(0.081, 0.119, radius));
      `);
      // Shade each bundle as a cylinder. Avoid flipped backface highlights
      // and the white flashes from flat facets viewed at grazing angles.
      shader.fragmentShader = `
        varying vec3 vFibre;
        varying float vOcclusion;
      ` + shader.fragmentShader
        .replace('#include <normal_fragment_begin>', `
          #include <normal_fragment_begin>
          vec3 fibre = normalize(vFibre);
          vec3 eye = normalize(vViewPosition);
          normal = normalize(eye - 0.91 * fibre * dot(fibre, eye));
          nonPerturbedNormal = normal;
          // Directional lights are in view space, like the transported
          // tangent. Broaden the lobe across the unresolved fibre bundle.
          float sheen = 0.0;
          float energy = 0.0;
          #if NUM_DIR_LIGHTS > 0
            for (int l = 0; l < NUM_DIR_LIGHTS; ++l) {
              vec3 h = eye + directionalLights[l].direction;
              float axial = dot(fibre, h) * inversesqrt(max(0.0001, dot(h,h)));
              float power = dot(directionalLights[l].color, vec3(0.213, 0.715, 0.072));
              power *= smoothstep(0.0, 0.4, dot(h,h));
              sheen += power * pow(max(0.0, 1.0 - axial * axial), 9.0);
              energy += power;
            }
          #endif
          diffuseColor.rgb *= vOcclusion * (0.69 + 0.32 * sheen / max(energy, 0.001));
        `)
        .replace('#include <lights_physical_fragment>', `
          #include <lights_physical_fragment>
          material.specularColor *= 0.32 * vOcclusion;
        `);
    };
  }
  mesh.name = 'hair';
  const p = g.attributes.position,
    rest = p.array.slice();
  const offset = new T.Vector3();
  function move(delta) {
    if (delta) offset.copy(delta);
    else offset.set(0, 0, 0);
    for (let i = 0; i < weights.length; i++) {
      p.array[3 * i] = rest[3 * i] + weights[i] * offset.x;
      p.array[3 * i + 1] = rest[3 * i + 1] + weights[i] * offset.y;
      p.array[3 * i + 2] = rest[3 * i + 2] + weights[i] * offset.z;
    }
    p.needsUpdate = true;
  }
  return { mesh, move, guides, roots, offset };
}

// Very short strips can disappear when their plane faces away from the
// camera. Recover their projected width and light the shell as undergrowth.
// Keep CPU positions intact for the path tracer and distance representations.
function shadeCrop(material, amount, base) {
  material.customProgramCacheKey = () => 'close-crop-v1';
  material.onBeforeCompile = shader => {
    shader.uniforms.rootTone = { value: base };
    shader.uniforms.cropAmount = { value: amount };
    const shared = `
      uniform float cropAmount;
      varying vec3 vScalp;
      varying vec3 vLocal;
      varying float vStrip;
    `;
    shader.vertexShader = shared + `
      attribute vec4 flowAxis;
      attribute vec3 halfStrip;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      // The shell has no tangent. Width may quantize to zero at a fine tip.
      vStrip = step(0.5, dot(flowAxis.xyz, flowAxis.xyz));
      vec3 root = position - 0.01 * halfStrip;
      vec3 eye = normalize(-(modelViewMatrix * vec4(root, 1.0)).xyz);
      vec3 side = cross(flowAxis.xyz, eye * normalMatrix);
      vec3 across = side * inversesqrt(max(0.02, dot(side, side)));
      float scale = mix(0.53, 0.68, smoothstep(0.028, 0.065, abs(root.x)));
      transformed = mix(position, root + across * (0.01 * flowAxis.w * scale), cropAmount);
      vLocal = root - vec3(0.0, 0.004, -0.074);
      vScalp = normalMatrix * vLocal;
    `);
    shader.fragmentShader = shared + `
      uniform vec3 rootTone;
      float cropNoise(vec2 p) {
        vec2 f = fract(p);
        vec2 cell = floor(p);
        vec4 h = dot(cell, vec2(1.0, 71.0)) + vec4(0., 1., 71., 72.);
        vec4 v = fract(sin(h * 0.73) * 1564.317);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(v.x, v.y, f.x), mix(v.z, v.w, f.x), f.y);
      }
    ` + shader.fragmentShader
      .replace('#include <normal_fragment_begin>', `
        #include <normal_fragment_begin>
        vec3 radial = normalize(vScalp);
        float shell = 1.0 - vStrip;
        // Compress the sharp changes between opposite faces of thin ribbons.
        vec3 blended = mix(normal, radial, cropAmount);
        normal = dot(blended, blended) > 0.0001 ? normalize(blended) : radial;
        nonPerturbedNormal = normal;
        // Project short fibres up the forehead and down the sides.
        // Filter away the pattern at distances where the cells are subpixel.
        vec3 n = normalize(vLocal);
        vec2 uv = vec2(atan(n.x, n.z + 0.00001), asin(clamp(n.y, -1.0, 1.0)));
        uv.x += 0.13 * sin(uv.y * 3.0 + uv.x * 2.0);
        uv *= vec2(86.0, 21.0);
        float fade = 1.0 - smoothstep(0.9, 2.6, length(fwidth(uv)));
        float grain = (cropNoise(uv) - 0.5) * fade;
        grain += 0.55 * (cropNoise(uv * 0.42) - 0.5) *
          (1.0 - smoothstep(2.2, 5.0, length(fwidth(uv))));
        vec3 undercoat = rootTone * (0.38 + 0.42 * grain);
        vec3 strand = 0.54 * diffuseColor.rgb + 0.15 * rootTone;
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(strand, undercoat, shell), cropAmount);
      `)
      .replace('#include <lights_physical_fragment>', `
        #include <lights_physical_fragment>
        material.specularColor *= mix(1.0, 0.31 * vStrip, cropAmount);
      `)
      .replace('#include <opaque_fragment>', `
        // A single lit plane overstates the return from an entire bundle
        // at the silhouette. Attenuate grazing light on the silver fibres.
        float rim = 1.0 - smoothstep(0.0, 0.55, dot(normalize(vScalp), normalize(vViewPosition)));
        float response = smoothstep(0.04, 0.34, rootTone.g);
        outgoingLight *= 1.0 - 0.52 * cropAmount * response * rim;
        #include <opaque_fragment>
      `);
  };
}
