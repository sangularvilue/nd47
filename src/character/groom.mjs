import * as T from 'three';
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
    n.normalize();
    const radius = sampleRadius(Math.atan2(n.x, n.z), Math.acos(n.y)) + off;
    return [
      n.x * radius + wave,
      n.y * radius + 0.004 - drape * t * t * Math.max(0, len - 0.045) + wave * 0.5,
      n.z * radius - 0.074 - 0.024 * drape * t + wave * 0.65,
    ];
  }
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
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j <= ny; j++) {
      const a = (tau * i) / nx,
        h = (j / ny) * 0.962;
      const k = pos.length / 3;
      const t = tier.hairs ? (0.19 + 0.33 * long) * smooth(1.04, 0.86, h) + long * 0.74 * h : 0.81;
      put(
        guide(a, h, t, 0.04 * cos(a * 14)),
        base.clone().multiplyScalar(0.52 + 0.16 * cos(16 * a + 4 * h)),
        t * t * (tier.hairs ? long : 1),
      );
      if (i * j) ix.push(k - ny - 2, k - ny - 1, k, k - ny - 2, k, k - 1);
    }
  // Each lock is a tapered ribbon. The film exporter can reuse the centre lines.
  const guides = [];
  for (let i = 0; i < (tier.hairs * r.density) / 100; i++) {
    const a = random() * tau,
      h = Math.sqrt(random()) * 1.035,
      j = (random() - 0.45) * 0.6,
      seed = random() * 2;
    const shade = (random() < r.gray * 0.01 ? white : color).clone().multiplyScalar(0.48 + random() * 1.24);
    const w = (tier.hairs < 1000 ? 0.005 : tier.hairs < 5000 ? 0.00135 : 0.00062) * (0.5 + random());
    const strand = [],
      axis = vec(cos(a), 0.19, -sin(a)).normalize();
    for (let n = 0; n <= tier.segments; n++) {
      const t = n / tier.segments,
        p = vec(...guide(a, h, t, j, seed)),
        k = pos.length / 3;
      strand.push(...p.toArray());
      const width = w * (1 - 0.985 * t) * (1 - 0.82 * smooth(0.84, 1.03, h)),
        c = shade.clone().multiplyScalar(0.46 + 0.85 * t);
      for (const sign of [-1, 1])
        put(
          p
            .clone()
            .addScaledVector(axis, sign * width)
            .toArray(),
          c,
          t * t,
        );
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
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.54, side: T.DoubleSide }),
  );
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
