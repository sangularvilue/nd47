// What hangs on a person and swings: hair, later hems, hoods, strings, scarves. A few chains of joints per piece, moved at a fixed 60 steps a second by the animated head or chest they hang on.
//   data D (F.sway of a face, or a garment's): { chains, joints, rest: Float32Array(chains*joints*3), stiff: Float32Array(joints) share of the way back to rest per step, damp: share of the swing lost per step,
//     limit: Float32Array(joints) metres furthest from rest, gravity 0..1, wind 0..1, capsules: Float32Array(n*8) [ax,ay,az,ra, bx,by,bz,rb], capsuleOn: Uint8Array(n) 0 = goes with the piece, 1 = goes with the body }
//   metres, y up, z to the front, in the frame of the piece; joint 0 is fixed. Every vertex has aSway = [chain A / 255, chain B / 255, share of B, along], along * (joints - 1) = place on the chain.
//   const S = makeSway(D);  each frame, after the person is posed: S.update(dt, head.matrixWorld.elements, body.matrixWorld.elements, wind);  S.offsets (Float32Array, vec3 per joint) goes to the shader (swayMaterial)
//   Still and in calm air every offset is 0: the piece has the shape it was modelled in. No three.js in the solver, nothing allocated per frame.
const H = 1 / 60, G = 9.81;
export function makeSway(D, { phase = 0 } = {}) {
  const C = D.chains, J = D.joints, n = C * J, R = D.rest, x = new Float64Array(n * 3), v = new Float64Array(n * 3), T = new Float64Array(n * 3), T0 = new Float64Array(n * 3), a = new Float64Array(n * 3), b = new Float64Array(n * 3), out = new Float32Array(n * 3), len = new Float64Array(n), touch = new Uint8Array(C), h0 = new Float64Array(16), h1 = new Float64Array(16), h = new Float64Array(16), b0 = new Float64Array(16), b1 = new Float64Array(16), bm = new Float64Array(16), caps = D.capsules || new Float32Array(0), nc = caps.length / 8, cw = new Float64Array(nc * 6), pairs = [];
  const near = (px, py, pz, c, o) => { const ex = c[o + 3] - c[o], ey = c[o + 4] - c[o + 1], ez = c[o + 5] - c[o + 2], l = ex * ex + ey * ey + ez * ez; let t = l > 0 ? ((px - c[o]) * ex + (py - c[o + 1]) * ey + (pz - c[o + 2]) * ez) / l : 0; return t < 0 ? 0 : t > 1 ? 1 : t; };
  for (let j = 0; j < n; j++) if (j % J) { const o = j * 3; len[j] = Math.hypot(R[o] - R[o - 3], R[o + 1] - R[o - 2], R[o + 2] - R[o - 1]); }
  // a joint that is modelled inside a capsule may stay as deep as it was; pairs that can never meet are left out
  for (let k = 0; k < nc; k++) { const q = k * 8, c = [caps[q], caps[q + 1], caps[q + 2], caps[q + 4], caps[q + 5], caps[q + 6]]; for (let j = 0; j < n; j++) { if (!(j % J)) continue; const o = j * 3, t = near(R[o], R[o + 1], R[o + 2], c, 0), d = Math.hypot(...[0, 1, 2].map((i) => R[o + i] - c[i] - (c[i + 3] - c[i]) * t)), r = caps[q + 3] + (caps[q + 7] - caps[q + 3]) * t; if (d < r + D.limit[j % J] + (D.capsuleOn?.[k] ? 0.12 : 0.02)) pairs.push(k, j, Math.min(1, d / r)); } }
  const np = pairs.length / 3, P = Float64Array.from(pairs); let acc = 0, fresh = true, calm = 0, asleep = false, time = phase * 7.3;
  const put = (m, p, i, o, q) => { const X = p[i], Y = p[i + 1], Z = p[i + 2]; o[q] = m[0] * X + m[4] * Y + m[8] * Z + m[12]; o[q + 1] = m[1] * X + m[5] * Y + m[9] * Z + m[13]; o[q + 2] = m[2] * X + m[6] * Y + m[10] * Z + m[14]; };
  function step(m, bo, s, wx, wy, wz) {
    time += H; const gx = G * H * H * D.gravity * m[4] / s, gy = G * H * H * D.gravity * (m[5] / s - 1), gz = G * H * H * D.gravity * m[6] / s; let live = 0; touch.fill(0);
    for (let k = 0; k < nc; k++) { const M = D.capsuleOn?.[k] ? bo : m; put(M, caps, k * 8, cw, k * 6); put(M, caps, k * 8 + 4, cw, k * 6 + 3); }
    for (let j = 0; j < n; j++) put(m, R, j * 3, T, j * 3);
    for (let c = 0; c < C; c++) { const f = 1 + 0.45 * Math.sin(time * 2.9 + c * 1.7) * Math.sin(time * 1.13 + c * 0.6), ux = wx * f * H, uy = wy * f * H, uz = wz * f * H;
      for (let j = 0; j < J; j++) { const o = (c * J + j) * 3; if (!j) { for (let i = 0; i < 3; i++) { x[o + i] = T[o + i]; v[o + i] = 0; } continue; }
        const st = D.stiff[j], air = 0.014 * D.wind * (0.4 + 0.6 * j / (J - 1)), d = D.damp; // the swing dies down against the head, the air pulls towards the wind
        for (let i = 0; i < 3; i++) { const q = o + i, t = T[q] - T0[q]; let w = v[q]; w += (t - w) * d; w += ((i ? (i > 1 ? uz : uy) : ux) - w) * air; w += (T[q] - x[q]) * st + (i ? (i > 1 ? gz : gy) : gx); a[q] = x[q]; x[q] += w; } } }
    for (let it = 0; it < 3; it++) { const last = it === 2;
      if (it) for (let q = 0; q < np; q++) { const k = P[q * 3], j = P[q * 3 + 1], o = j * 3, z = k * 6, t = near(x[o], x[o + 1], x[o + 2], cw, z), dx = x[o] - cw[z] - (cw[z + 3] - cw[z]) * t, dy = x[o + 1] - cw[z + 1] - (cw[z + 4] - cw[z + 1]) * t, dz = x[o + 2] - cw[z + 2] - (cw[z + 5] - cw[z + 2]) * t, r = (caps[k * 8 + 3] + (caps[k * 8 + 7] - caps[k * 8 + 3]) * t) * P[q * 3 + 2] * s, l2 = dx * dx + dy * dy + dz * dz; if (l2 < r * r && l2 > 1e-12) { const l = Math.sqrt(l2), u = Math.min(r - l, 0.004 * s) / l, h = u * 0.8; // pushed out at a walking pace and without a kick: no jump when a lock slips over the shoulder
          x[o] += dx * u; x[o + 1] += dy * u; x[o + 2] += dz * u; a[o] += dx * h; a[o + 1] += dy * h; a[o + 2] += dz * h; touch[(j / J) | 0] = 1; } }
      for (let j = 0; j < n; j++) { const e = j % J; if (!e) continue; const o = j * 3, p = o - 3; // no further from rest than allowed, and hair does not stretch
        let dx = x[o] - T[o], dy = x[o + 1] - T[o + 1], dz = x[o + 2] - T[o + 2], l = it === 1 ? Math.sqrt(dx * dx + dy * dy + dz * dz) : 0, L = D.limit[e] * s; if (l > 0.6 * L) { const y = (l / L - 0.6) / 0.4, u = L * (0.6 + 0.4 * y / (1 + y)) / l; // softly, no stop to be seen
          x[o] = T[o] + dx * u; x[o + 1] = T[o + 1] + dy * u; x[o + 2] = T[o + 2] + dz * u; }
        dx = x[o] - x[p]; dy = x[o + 1] - x[p + 1]; dz = x[o + 2] - x[p + 2]; l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9; const u = len[j] * s / l - 1, up = last || e === 1 ? 0 : 0.35; x[o] += dx * u * (1 - up); x[o + 1] += dy * u * (1 - up); x[o + 2] += dz * u * (1 - up); x[p] -= dx * u * up; x[p + 1] -= dy * u * up; x[p + 2] -= dz * u * up; } }
    b.set(out0); const i2 = 1 / (s * s); // offsets seen from the piece
    for (let j = 0; j < n; j++) { const o = j * 3, rub = touch[(j / J) | 0]; if (!(j % J)) continue; for (let i = 0; i < 3; i++) { const t = T[o + i] - T0[o + i]; let u = x[o + i] - a[o + i] - t; if (rub) u *= 0.55; v[o + i] = t + u; u = Math.abs(u); if (u > live) live = u; } const dx = x[o] - T[o], dy = x[o + 1] - T[o + 1], dz = x[o + 2] - T[o + 2]; out0[o] = (m[0] * dx + m[1] * dy + m[2] * dz) * i2; out0[o + 1] = (m[4] * dx + m[5] * dy + m[6] * dz) * i2; out0[o + 2] = (m[8] * dx + m[9] * dy + m[10] * dz) * i2; }
    T0.set(T); return live;
  }
  const out0 = new Float64Array(n * 3), scaleOf = (m) => Math.hypot(m[4], m[5], m[6]);
  const api = { offsets: out, x, T, get asleep() { return asleep; }, reset() { fresh = true; }, share(array) { api.offsets = array; return api; },
    update(dt, head, body, wind) { const wx = wind ? wind[0] : 0, wy = wind ? wind[1] : 0, wz = wind ? wind[2] : 0; let far = 0; for (let i = 12; i < 15; i++) far = Math.max(far, Math.abs(head[i] - h1[i])); const S = scaleOf(head);
      if (fresh || dt > 0.25 || far > 0.6) { h0.set(head); h1.set(head); b0.set(body); b1.set(body); for (let j = 0; j < n; j++) put(h1, R, j * 3, T, j * 3); x.set(T); T0.set(T); v.fill(0); out0.fill(0); b.fill(0); api.offsets.fill(0, 0, n * 3); acc = 0; fresh = asleep = false; calm = 0; return api; }
      let moved = 0; for (let i = 0; i < 16; i++) moved = Math.max(moved, Math.abs(head[i] - h1[i]), Math.abs(body[i] - b1[i])); const still = moved < 2e-5 && wx * wx + wy * wy + wz * wz < 1e-4;
      if (asleep && still) return api; asleep = false; h0.set(h1); h1.set(head); b0.set(b1); b1.set(body); const before = acc; acc += dt; let live = 0, k = 0;
      while (acc >= H - 1e-9) { acc -= H; k++; const f = Math.min(1, (k * H - before) / dt); for (let i = 0; i < 16; i++) { h[i] = h0[i] + (h1[i] - h0[i]) * f; bm[i] = b0[i] + (b1[i] - b0[i]) * f; } live = Math.max(live, step(h, bm, S, wx, wy, wz)); }
      calm = still && live < 4e-6 ? calm + dt : 0; if (calm > 0.4) asleep = true; const f = acc / H, o = api.offsets; for (let i = 0; i < n * 3; i++) o[i] = b[i] + (out0[i] - b[i]) * f; return api; } };
  return api;
}
// people in the middle distance: no solver, only a lag from the walking phase (0..1 of a stride), the speed (m/s) and the wind as the person feels it [side, front]
export function swayLag(D, out, phase, speed, side = 0, front = 0) { const k = 6.2832, s = Math.min(1.5, speed); for (let c = 0; c < D.chains; c++) for (let j = 1; j < D.joints; j++) { const o = (c * D.joints + j) * 3, w = (j / (D.joints - 1)) ** 1.6 * D.limit[j] * (1 - D.stiff[D.joints - 1] * 6); out[o] = w * (0.16 * s * Math.sin(phase * k - 0.9 - 0.4 * j) + 0.10 * side); out[o + 1] = w * 0.05 * s * Math.sin(phase * 2 * k - 0.6); out[o + 2] = w * (-0.10 * s + 0.07 * s * Math.sin(phase * 2 * k - 1.1 - 0.3 * j) + 0.10 * front); } return out; }
// a light wind that comes and goes, the same everywhere but not at the same moment. dir: where it blows to, radians from +z towards +x
export function makeWind({ speed = 1.4, dir = 0.9, gust = 0.7 } = {}) { const W = { speed, dir, gust, at(t, x, z, out) { const p = t - (x * Math.sin(W.dir) + z * Math.cos(W.dir)) / Math.max(0.5, W.speed), g = 0.5 * Math.sin(p * 0.83) + 0.3 * Math.sin(p * 2.17 + 1.3) + 0.2 * Math.sin(p * 4.9 + 0.4), v = W.speed * Math.max(0, 1 + W.gust * g), a = W.dir + 0.35 * Math.sin(p * 0.61 + 2); out[0] = v * Math.sin(a); out[1] = 0.12 * v * g; out[2] = v * Math.cos(a); return out; } }; return W; }
// the vertex side: move a mesh by its chains. Works on any material that builds on three's own; keeps an earlier onBeforeCompile
export function swayShader(sh, offsets, chains, joints) {
  sh.uniforms.uSway = { value: offsets }; const J = joints.toFixed(1);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', () => `#include <common>
attribute vec4 aSway; uniform vec3 uSway[${chains * joints}];
vec3 swOne(float c, float u, out vec3 d) { float j = min(floor(u), ${J} - 2.0); int o = int(c * ${J} + j + 0.5); vec3 a = uSway[o], b = uSway[o + 1]; vec3 p = j > 0.5 ? uSway[o - 1] : a, q = j < ${J} - 2.5 ? uSway[o + 2] : b; float f = u - j; vec3 ma = j > 0.5 ? 0.5 * (b - p) : vec3(0.0), mb = j < ${J} - 2.5 ? 0.5 * (q - a) : b - a; float g = f * f; d = (6.0 * g - 6.0 * f) * (a - b) + (3.0 * g - 4.0 * f + 1.0) * ma + (3.0 * g - 2.0 * f) * mb; return (2.0 * g * f - 3.0 * g + 1.0) * a + (g * f - 2.0 * g + f) * ma + (3.0 * g - 2.0 * g * f) * b + (g * f - g) * mb; }
vec3 swAt(out vec3 bend) { float u = aSway.w * (${J} - 1.0); vec3 da, db; vec3 a = swOne(floor(aSway.x * 255.0 + 0.5), u, da), b = swOne(floor(aSway.y * 255.0 + 0.5), u, db); bend = mix(da, db, aSway.z); return mix(a, b, aSway.z); }
`).replace('#include <beginnormal_vertex>', () => `#include <beginnormal_vertex>
#define SWAYN
vec3 swB, swO = swAt(swB); if (aSway.w > 0.0) objectNormal = normalize(objectNormal + vec3(0.0, dot(swB, objectNormal) / 0.07, 0.0));`).replace('#include <begin_vertex>', () => `#include <begin_vertex>
#ifdef SWAYN
transformed += swO;
#else
{ vec3 swB; transformed += swAt(swB); }
#endif`); return sh;
}
// Chain data from the shape of a hair piece alone, for styles that bring none: long loose hair hangs from the ears down in up to eight chains round the head, a ponytail in two.
// geos: BufferGeometry[] of the cards; gives D and sets aSway on each. null: too short to move
export function hairChains(geos, { THREE, body = [] }) {
  const V = []; for (const g of geos) { const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 3) V.push([p[i], p[i + 1], p[i + 2]]); } let low = 9; for (const q of V) low = Math.min(low, q[1]); if (low > -0.07) return null;
  const tips = V.filter((q) => q[1] < low + 0.09), tail = tips.every((q) => Math.abs(q[0]) < 0.075 && q[2] < -0.13), J = 5, hang = V.filter((q) => (tail ? q[2] < -0.15 : true)), top = tail ? Math.min(0.03, Math.max(...hang.map((q) => q[1])) - 0.03) : -0.015, L = top - low, ang = (q) => Math.atan2(q[0], -(q[2] + 0.08)); let A = 0.4; for (const q of hang) if (q[1] < top - 0.3 * L) A = Math.max(A, Math.abs(ang(q))); A = Math.min(A, 2.4);
  const C = tail ? 2 : Math.max(4, Math.min(8, Math.round(A * 2 / 0.6) + 1)), rest = new Float32Array(C * J * 3), pos = (q) => (tail ? Math.min(1, Math.max(0, 0.5 + q[0] / 0.08)) : Math.min(1, Math.max(0, 0.5 + ang(q) / (2 * A)))) * (C - 1), along = (q) => (tail && q[2] >= -0.15 ? 0 : Math.min(1, Math.max(0, (top - q[1]) / L)));
  for (let c = 0; c < C; c++) for (let j = 0; j < J; j++) { const o = (c * J + j) * 3, y = top - L * j / (J - 1); let s = 0, sx = 0, sz = 0; for (const q of hang) { const w = Math.exp(-(((q[1] - y) / 0.022) ** 2) - ((pos(q) - c) / 0.45) ** 2) + 1e-12; s += w; sx += w * q[0]; sz += w * q[2]; } rest[o] = sx / s; rest[o + 1] = y; rest[o + 2] = sz / s; }
  for (const g of geos) { const p = g.attributes.position.array, k = p.length / 3, a = new Uint8Array(k * 4); for (let i = 0; i < k; i++) { const q = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], u = pos(q), f = Math.min(C - 2, Math.floor(u)); a[i * 4] = f; a[i * 4 + 1] = f + 1; a[i * 4 + 2] = Math.round((u - f) * 255); a[i * 4 + 3] = Math.round(along(q) * 255); } g.setAttribute('aSway', new THREE.BufferAttribute(a, 4, true)); }
  const k = L / 0.3, caps = [[0, 0.03, -0.075, 0.082, 0, -0.02, -0.095, 0.070, 0], ...body]; // the skull goes with the hair; neck, shoulders and back with the body
  return { chains: C, joints: J, rest, stiff: Float32Array.from([1, tail ? 0.10 : 0.09, tail ? 0.034 : 0.040, tail ? 0.020 : 0.026, tail ? 0.014 : 0.019]), damp: tail ? 0.045 : 0.075, limit: Float32Array.from([0, 0.03 * k, 0.07 * k, 0.11 * k, 0.15 * k]), gravity: 1, wind: 1, capsules: Float32Array.from(caps.flatMap((c) => c.slice(0, 8))), capsuleOn: Uint8Array.from(caps.map((c) => c[8])) };
}
