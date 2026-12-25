// Hats as sewn objects: a six-panel cotton cap with a curved stitched peak, strap and buckle, and a ribbed knit hat with a turned-up cuff (and a yarn pompom), a flat tweed cap, a bucket hat, the cap worn backwards.
// Everything is laid on the measured head it is for. Frame: metres, origin between the eyes, x to the person's left, y up, z forward. No drawing here.
// The fall of the cloth comes from tools/hats/drape.py (assets/people2/hat_folds.bin.gz).
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, wrap = (a) => a - Math.round(a / TAU) * TAU;
export const KIND = { cap: 1, knit: 2, pom: 20, flat: 21, bucket: 22, back: 23 }, PART = { crown: 0, brim: 1, band: 2, strap: 3, button: 4, buckle: 5, under: 6, knit: 8, cuff: 9, lining: 10, tweed: 12, yarn: 13, canvas: 15 }; // pom: the knit hat, with a pompom on top
export const ARCH = [0.44, 0.29], CUFF = 0.054, RIBS = 84; // the opening at the back: half width (radians), height (share of the way up); height of the turned-up edge

// ---- the folds
let folds = null;
export function parseFolds(buf) {
  const n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), { w, h } = H, D = new Uint8Array(buf, 4 + n), hi = [], lo = [], G = [], r = 14; let sum = 0;
  for (let i = -r; i <= r; i++) { G.push(Math.exp(-0.5 * (i / 8) ** 2)); sum += G[G.length - 1]; }
  for (let l = 0; l < H.n; l++) {
    const a = new Float32Array(w * h), t = new Float32Array(w * h), b = new Float32Array(w * h); for (let i = 0; i < w * h; i++) a[i] = D[(l * w * h + i) * 4 + 3] / 6250;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += G[i + r] * a[y * w + ((x + i + w) % w)]; t[y * w + x] = s / sum; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += G[i + r] * t[clamp(y + i, 0, h - 1) * w + x]; b[y * w + x] = s / sum; }
    hi.push(a); lo.push(b);
  }
  return { ...H, data: D, hi, lo, layers: (kind) => H.kinds.map((k, i) => (k === kind ? i : -1)).filter((i) => i >= 0) };
}
export const loadFolds = () => (folds ||= (async () => { let b = await (await fetch(new URL('../../../assets/people2/hat_folds.bin.gz', import.meta.url))).arrayBuffer(); if (new Uint8Array(b, 0, 1)[0] === 31) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); return parseFolds(b); })());
const sample = (F, m, a, v) => { const { w, h } = F, x = (((a / TAU) % 1) + 1) % 1 * w, y = clamp(v) * (h - 1), i = Math.floor(x), j = Math.min(h - 2, Math.floor(y)), f = x - i, g = y - j, q = (p, o) => m[o * w + (p % w)]; return mix(mix(q(i, j), q(i + 1, j), f), mix(q(i, j + 1), q(i + 1, j + 1), f), g); };

// ---- the head: radius for every direction from C. tris: flat array of corners (9 numbers a triangle); modelled hair on the scalp is pressed to what a hat leaves of it
const NA = 72, NE = 37, E0 = -0.9, plain = (d, s) => s / Math.sqrt((d[0] / 0.086) ** 2 + (d[1] / 0.087) ** 2 + (d[2] / (d[2] > 0 ? 0.100 : 0.095)) ** 2);
export function headOf(T, { scale = 1, hair = 0.003, bald = false } = {}) {
  const C = [0, 0.035 * scale, -0.085 * scale], elev = (j) => E0 + (j / (NE - 1)) * (Math.PI / 2 - E0); let R = new Float32Array(NA * NE);
  const put = (x, y, z) => { x -= C[0]; y -= C[1]; z -= C[2]; const r = Math.hypot(x, y, z), i = Math.round((Math.atan2(x, z) / TAU + 1) * NA) % NA, j = Math.round((Math.asin(y / r) - E0) / (Math.PI / 2 - E0) * (NE - 1)); if (j >= 0 && j < NE && r > R[j * NA + i]) R[j * NA + i] = r; };
  for (let t = 0; t < T.length; t += 9) {
    const long = Math.max(Math.hypot(T[t] - T[t + 3], T[t + 1] - T[t + 4], T[t + 2] - T[t + 5]), Math.hypot(T[t] - T[t + 6], T[t + 1] - T[t + 7], T[t + 2] - T[t + 8])), n = Math.min(12, Math.max(1, Math.ceil(long / 0.004)));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v, x = T[t] * w + T[t + 3] * u + T[t + 6] * v, y = T[t + 1] * w + T[t + 4] * u + T[t + 7] * v, z = T[t + 2] * w + T[t + 5] * u + T[t + 8] * v; if (Math.abs(x) > 0.066 * scale && y < 0.024 * scale && z < -0.05 * scale && z > -0.128 * scale) continue; /* ears */ put(x, y, z); }
  }
  for (let j = 0; j < NE; j++) for (let i = 0; i < NA; i++) { const a = (i / NA) * TAU, e = elev(j), k = j * NA + i, q = plain([Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], scale), skin = Math.exp(-((wrap(a) / 1.1) ** 2)) * (1 - ss(0.35, 0.55, e)); R[k] = R[k] ? clamp(R[k], q * mix(0.94, 0.86, skin), q * mix(bald ? 1.5 : 1.06, 1.14, skin)) : q; }
  const all = R.slice(); for (let q = 0; q < 3; q++) { const O = R.slice(), at = (i, j) => O[clamp(j, 0, NE - 1) * NA + ((i + NA) % NA)]; for (let j = 0; j < NE; j++) for (let i = 0; i < NA; i++) R[j * NA + i] = 0.4 * at(i, j) + 0.15 * (at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1)); }
  for (let k = 0; k < R.length; k++) R[k] = Math.max(R[k], Math.min(all[k], R[k] + 0.002)); { let s = 0; for (let i = 0; i < NA; i++) s += R[(NE - 1) * NA + i] / NA; for (let i = 0; i < NA; i++) R[(NE - 1) * NA + i] = s; }
  const r = (a, e) => { const x = (((a / TAU) % 1) + 1) % 1 * NA, y = clamp((e - E0) / (Math.PI / 2 - E0)) * (NE - 1), i = Math.floor(x) % NA, j = Math.min(NE - 2, Math.floor(y)), f = x - Math.floor(x), g = y - j, n = (i + 1) % NA; return mix(mix(R[j * NA + i], R[j * NA + n], f), mix(R[(j + 1) * NA + i], R[(j + 1) * NA + n], f), g); };
  return { C, scale, hair, r, at: (a, e, o) => { const q = r(a, e) + o; return [C[0] + Math.sin(a) * Math.cos(e) * q, C[1] + Math.sin(e) * q, C[2] + Math.cos(a) * Math.cos(e) * q]; }, polar: (x, y, z) => { x -= C[0]; y -= C[1]; z -= C[2]; const l = Math.hypot(x, y, z); return [Math.atan2(x, z), Math.asin(y / l), l]; } };
}
/** Where the hat sits: y = front + fall * (z - 0.012) is its lower edge, the line the hair is pressed above. The peak of a cap continues the edge in front. yaw: PI = worn backwards */
export function seatOf(H, kind, { front = { cap: 0.052, back: 0.056, flat: 0.052, bucket: 0.050 }[kind] || 0.050, fall = { bucket: 0.18, back: 0.24 }[kind] || 0.27, pitch = kind === 'flat' ? 0.30 : 0.16, yaw = kind === 'back' ? Math.PI : 0 } = {}) {
  const s = H.scale, plane = (z) => front * s + fall * (z - 0.012 * s), solve = (a, f) => { let lo = -0.7, hi = 1.3; for (let q = 0; q < 24; q++) { const m = (lo + hi) / 2, p = H.at(a, m, 0.002); if (p[1] < f(p)) lo = m; else hi = m; } return lo; }, flat = (a) => solve(a, (p) => plane(p[2]));
  if (kind === 'bucket') { const b = [0, 0.5, 1, 1.5].map((k) => H.at(k * Math.PI, flat(k * Math.PI), 0.004)), az = (b[0][2] - b[2][2]) / 2; return { kind, front, fall, yaw, edge: flat, plane, cone: [(b[1][0] - b[3][0]) / 2, az, b[0][2] - az, 0.84], wide: 0.053 * s }; }
  if (kind === 'knit' || kind === 'pom') return { kind, front, fall, yaw, edge: (a) => flat(a) + 0.02 * Math.sin(a) ** 2 - 0.05 * (0.5 - 0.5 * Math.cos(a)) ** 2, plane };
  const len = (kind === 'flat' ? 0.056 : 0.072) * s, ac = kind === 'flat' ? 0.98 : 1.06, turn = (p) => [p[0] * Math.cos(yaw) - p[2] * Math.sin(yaw), p[1], p[0] * Math.sin(yaw) + p[2] * Math.cos(yaw)], mid = turn(H.at(yaw, flat(yaw), 0.002)), cn = turn(H.at(yaw + ac, flat(yaw + ac), 0.002)), t = Math.tan(pitch), k = Math.max(1.5, (mid[1] - t * (cn[2] - mid[2]) - cn[1]) / cn[0] ** 2), peak = (x, z) => mid[1] - t * (z - mid[2]) - k * x * x;
  const edge = (a) => { const w = 1 - ss(ac - 0.10, ac + 0.10, Math.abs(wrap(a - yaw))), e = flat(a); return w > 0 ? mix(e, solve(a, (p) => { const q = turn(p); return peak(q[0], q[2]); }), w) : e; };
  return { kind, front, fall, yaw, edge, plane, peak, len, ac, mid, cn, turn, k, t, foot: [Math.abs(cn[0]) + 0.016 * s, cn[2] + 0.002, mid[2] - cn[2] + len - 0.002 * s] };
}
class Sewn {
  constructor() { Object.assign(this, { p: [], q: [], u: [], k: [], f: [], c: [] }); }
  // rows of points; q: the same without the small folds, for the normals (the folds are shaded from their own picture); sway: [chain, weight]
  grid(nu, nv, f, { flip = false, skip } = {}) {
    const b = this.p.length / 3, row = nv + 1; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const r = f(i, j); this.p.push(...r.p); this.q.push(...(r.q || r.p)); this.u.push(...r.u); this.k.push(r.part, Math.round(255 * clamp(r.ao ?? 1))); this.c.push(...(r.sway || [0, 0])); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { if (skip?.(i, j)) continue; const a = b + i * row + j, c = a + row, d = c + 1, e = a + 1; flip ? this.f.push(a, d, c, a, e, d) : this.f.push(a, c, d, a, d, e); } return this;
  }
  done() {
    const n = this.p.length / 3, P = this.q, N = new Float32Array(n * 3), key = new Map(), id = new Int32Array(n), acc = [], F = this.f, G = [];
    for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`; let g = key.get(k); if (g === undefined) { key.set(k, (g = acc.length)); acc.push([0, 0, 0]); } id[i] = g; }
    for (let t = 0; t < F.length; t += 3) { const [a, b, c] = [F[t] * 3, F[t + 1] * 3, F[t + 2] * 3], u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (Math.hypot(...x) < 1e-11) continue; G.push(F[t], F[t + 1], F[t + 2]); for (const i of [F[t], F[t + 1], F[t + 2]]) for (let k = 0; k < 3; k++) acc[id[i]][k] += x[k]; }
    for (let i = 0; i < n; i++) { const g = acc[id[i]], l = Math.hypot(...g) || 1; for (let k = 0; k < 3; k++) N[i * 3 + k] = g[k] / l; }
    return { pos: new Float32Array(this.p), nor: N, uv: new Float32Array(this.u), part: this.k.filter((_, i) => !(i & 1)), ao: this.k.filter((_, i) => i & 1), sway: this.c, index: G };
  }
}

// the peak: card between two layers of cloth, bent round one axis, sewn to the front third only
function peakOf(M, H, seat, level, above, below) {
  const s = H.scale, yaw = seat.yaw, nu = [30, 12, 4][level], nv = [7, 3, 1][level], back = (q) => [q[0] * Math.cos(yaw) + q[2] * Math.sin(yaw), q[1], -q[0] * Math.sin(yaw) + q[2] * Math.cos(yaw)], xc = Math.abs(seat.cn[0]), zc = seat.cn[2] + 0.002, dz = seat.mid[2] - zc + seat.len;
    const side = (top) => (i, j) => { const w = (i / nu) * 2 - 1, y = (w * Math.PI) / 2, b = w * seat.ac, inn = seat.turn(H.at(b + yaw, seat.edge(b + yaw), 0.0012)), ox = Math.sign(w) * (xc * Math.abs(Math.sin(y)) ** 0.82 + 0.024 * s * Math.sin(2 * Math.abs(y))), oz = zc + dz * Math.max(0, Math.cos(y)) ** 0.80, L = Math.hypot(ox - inn[0], oz - inn[2]), rim = j === nv + 1, f = rim ? 1 : (j / nv) * (1 - Math.min(0.5, 0.0010 / Math.max(L, 1e-4))), x = mix(inn[0], ox, f), z = mix(inn[2], oz, f), h = seat.peak(x, z) - 0.08 * L * f * f - (rim ? 0.0015 : top ? 0 : 0.0030) * Math.min(1, L / 0.012); return { p: back([x, h, z]), u: [x, L * (1 - f)], part: top ? above : below, ao: top ? mix(0.55, 1, ss(0, 0.16, f)) : 0.75 }; };
    M.grid(nu, nv + 1, side(true), { flip: true }); M.grid(nu, nv + 1, side(false));
}
/** level 0..2 (about 4000, 500 and 80 triangles); F: loadFolds(); layer: which fall of the cloth */
export function buildCap(H, F, seat, { level = 0, layer = 0 } = {}) {
  const M = new Sewn(), s = H.scale, yaw = seat.yaw, A = [], step = ([5, 15, 45][level] * Math.PI) / 180, B = [15, 6, 3][level];
  for (let k = 0; k * step < TAU - 1e-6; k++) A.push(k * step); if (level < 2) for (const x of level ? [ARCH[0]] : [0.33, 0.39, 0.42, ARCH[0]]) A.push(Math.PI - x, Math.PI + x); A.sort((a, b) => a - b); A.push(TAU);
  const E = A.map((a) => seat.edge(a + yaw)), arch = (a) => { const d = Math.abs(wrap(a - Math.PI)) / ARCH[0]; return level === 2 || d >= 0.999 ? 0 : ARCH[1] * Math.sqrt(1 - d * d); };
  const crown = (a, e0, v) => { const e = mix(e0, Math.PI / 2, v), o = H.hair - 0.0045 * (1 - ss(0, 0.22, v)) - 0.0010 + 0.0010 * ss(0.72, 1, v) + 0.0011 * Math.cos(6 * a) * Math.sin(Math.PI * v), p = (m) => H.at(a + yaw, e, (0.0055 + (sample(F, m[layer], a, v) - 0.0055) * mix(0.35, 1, ss(0.08, 0.60, v)) * mix(1, 0.55, ss(0.45, 0.95, v))) * s + o); return { p: p(F.hi), q: p(F.lo) }; }; // seams stand, the cloth between them lies flatter
  // the crown from its turned edge up to the button
  M.grid(A.length - 1, B + 1, (i, j) => { const a = A[i], v0 = arch(a), t = Math.max(0, j - 1) / B, v = mix(v0, 1, t), u = [a / TAU, v], c = crown(a, E[i], v); if (!j) { const n = v0 ? 0.6 : 0, d = c.p.map((x, k) => x - H.C[k]), l = Math.hypot(...d); return { p: c.p.map((x, k) => x - (d[k] / l) * (v0 ? 0.0022 : Math.max(0.001, l - H.r(a + yaw, E[i]) - 0.0005))), u, part: PART.crown, ao: 0.35 + n * 0.2 }; } return { ...c, u, part: PART.crown, ao: mix(0.72, 1, ss(0, 0.12, v - v0)) }; });
  peakOf(M, H, seat, level, PART.brim, PART.under);
  if (level === 0) {
    // the sweatband inside, up to the opening
    M.grid(A.length - 1, 2, (i, j) => { const a = A[i], e = E[i] + (j * 0.015) / 0.095 + 0.001; return { p: H.at(a + yaw, e, 0.0009 - 0.0004 * j), u: [a * 0.095, j * 0.015], part: PART.band, ao: [0.6, 0.35, 0.15][j] }; }, { flip: true, skip: (i) => arch((A[i] + A[i + 1]) / 2) > 0 });
    // strap over the opening, its loose end and the buckle
    const n = 16, W = 0.56, off = (a) => 0.0040 + 0.0035 * Math.cos((wrap(a - Math.PI) / W) * 1.5), strap = (w0, w1, lift, loose) => M.grid(n, 2, (i, j) => { const a = Math.PI + mix(w0, w1, i / n), e0 = seat.edge(a + yaw), r = H.r(a + yaw, e0), t = i / n; return { p: H.at(a + yaw, e0 + (0.0035 + j * 0.0100) / r, off(a) + lift - (j === 1 ? 0 : 0.0005) + (loose ? 0.0035 * t * t : 0)), u: [a * 0.097, j * 0.0100], part: PART.strap, ao: 0.95, sway: loose ? [1, t * t * 0.6] : [0, 0] }; }); strap(-W, W, 0, false); strap(-0.10, 0.30, 0.0022, true);
    const ab = Math.PI + 0.04, eb = seat.edge(ab + yaw), rb = H.r(ab + yaw, eb), at = (x, y, o) => H.at(ab + yaw + x / rb, eb + (0.0135 + y) / rb, off(ab) + o), box = (x0, x1, y0, y1) => { M.grid(1, 1, (i, j) => ({ p: at(mix(x0, x1, i), mix(y0, y1, j), 0.0046), u: [i, j], part: PART.buckle })); M.grid(4, 1, (i, j) => { const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]][i]; return { p: at(...c, j ? 0.0046 : 0.0026), u: [i / 4, j], part: PART.buckle, ao: 0.8 }; }); }; box(-0.0052, -0.0034, -0.0112, 0.0112); box(0.0034, 0.0052, -0.0112, 0.0112); box(-0.0034, 0.0034, 0.0098, 0.0112); box(-0.0034, 0.0034, -0.0112, -0.0098);
  }
  if (level === 1) M.grid(4, 1, (i, j) => { const a = Math.PI + (i / 2 - 1) * 0.5, e0 = seat.edge(a + yaw); return { p: H.at(a + yaw, e0 + (0.0035 + j * 0.020) / 0.095, 0.0055), u: [a * 0.097, j * 0.020], part: PART.strap }; });
  if (level < 2) { const t = crown(0, E[0], 1).p, nb = level ? 6 : 12; M.grid(nb, 3, (i, j) => { const a = (i / nb) * TAU, c = [0, 0.55, 1.15, 1.571][j], r = j === 3 ? 0 : 0.0072 * Math.cos(c); return { p: [t[0] + Math.sin(a) * r, t[1] - 0.0008 + 0.0046 * Math.sin(c), t[2] + Math.cos(a) * r], u: [a * 0.007, j * 0.003], part: PART.button, ao: [0.35, 0.8, 1, 1][j] }; }); }
  return M.done();
}
export function buildKnit(H, F, seat, { level = 0, layer = 3 } = {}) {
  const M = new Sewn(), s = H.scale, A = [RIBS * 2, 24, 8][level], nb = [9, 4, 2][level], E = [], prof = [[[0.004, 0.0008], [0, 0.0020], [-0.0025, 0.0052], [0.001, 0.0082], [0.016, 0.0091], [CUFF - 0.004, 0.0086], [CUFF, 0.0068], [CUFF - 0.002, 0.0040]], [[0.002, 0.001], [-0.002, 0.0062], [0.026, 0.0092], [CUFF, 0.0070], [CUFF + 0.001, 0.0040]], [[0, 0.005], [CUFF, 0.007]]][level];
  for (let i = 0; i <= A; i++) { const a = (i / A) * TAU; E.push(seat.edge(a) + 0.020 * Math.sin(2 * a + layer) + 0.012 * Math.sin(5 * a + layer * 2)); } E[A] = E[0];
  M.grid(A, prof.length - 1 + nb, (i, j) => { const a = (i / A) * TAU, e0 = E[i], r0 = H.r(a, e0), all = (Math.PI / 2 - e0) * 0.095, rib = level ? 0 : (i % 2 ? -1 : 1) * 0.0008;
    if (j < prof.length) { const [y, o] = prof[j], wob = 0.0009 * Math.sin(4 * a + layer) * ss(0, 2, j), at = (q) => H.at(a, e0 + y / r0, H.hair - 0.002 + o * s + wob + q); return { p: at(j ? rib : 0), q: at(0), u: [a / TAU, y / all], part: PART.cuff, ao: level ? 1 : [0.25, 0.5, 0.85, 1, 1, 1, 0.8, 0.30][j] }; }
    const g = (j - prof.length + 1) / nb, v = mix((CUFF - 0.002) / all, 1, g), e = mix(e0, Math.PI / 2, v), o = H.hair - 0.0035, at = (m, q) => H.at(a, e, mix(sample(F, m[layer], a, v), sample(F, F.lo[layer], a, 0.86), 0.8 * ss(0.80, 0.97, v)) * s + o + q); return { p: at(F.hi, rib * (1 - ss(0.75, 1, v))), q: at(F.lo, 0), u: [a / TAU, v], part: PART.knit, ao: mix(0.42, 1, ss(0, 0.22, g)) }; });
  if (!level) M.grid(56, 1, (i, j) => { const a = (i / 56) * TAU, e = E[i * 3] + (j * 0.03) / 0.09; return { p: H.at(a, e, 0.0008), u: [a / TAU, j * 0.2], part: PART.lining, ao: 0.35 - 0.2 * j }; }, { flip: true });
  return M.done();
}
/** The pompom alone: wound yarn cut open, some hundred short ends round a dark middle. seat: that of the knit hat under it */
export function buildPom(H, F, seat, { level = 0, layer = 3 } = {}) {
  const M = new Sewn(), s = H.scale; let z = 77; const rnd = () => (z = (z * 16807) % 2147483647) / 2147483647, top = H.at(0, Math.PI / 2, sample(F, F.lo[layer], 0, 0.86) * s + H.hair - 0.0035), R = 0.0345 * s, c = [top[0] + 0.002, top[1] + R * 0.66, top[2] - 0.004], ball = (r, nu, nv, ao) => M.grid(nu, nv, (i, j) => { const a = (i / nu) * TAU, e = (j / nv - 0.5) * Math.PI, w = 1 + 0.07 * Math.sin(3 * a + 1) * Math.cos(e) + 0.05 * Math.sin(5 * e); return { p: [c[0] + Math.sin(a) * Math.cos(e) * r * w, c[1] + Math.sin(e) * r * w * 0.94, c[2] + Math.cos(a) * Math.cos(e) * r * w], u: [i * 7 + j, 0.4], part: PART.yarn, ao }; });
  if (level === 2) { ball(R, 6, 4, 0.8); return M.done(); }
  ball(R * (level ? 0.88 : 0.84), level ? 10 : 12, level ? 6 : 8, level ? 0.7 : 0.45);
  const N = level ? 80 : 1000, seg = 1, sides = level ? 1 : 3, thick = level ? 0.0050 : 0.0024;
  for (let n = 0; n < N; n++) { const y = 1 - (2 * (n + 0.5)) / N, a = n * 2.399963 + rnd() * 0.5, q = Math.sqrt(Math.max(0, 1 - y * y)), d = [Math.sin(a) * q + (rnd() - 0.5) * 0.24, y + (rnd() - 0.5) * 0.24, Math.cos(a) * q + (rnd() - 0.5) * 0.24], l = Math.hypot(...d), len = R * (0.94 + 0.13 * rnd()), sag = 0.0030 * (0.4 + rnd()), bx = (rnd() - 0.5) * 0.007, bz = (rnd() - 0.5) * 0.007; for (let k = 0; k < 3; k++) d[k] /= l;
    if (d[1] < -0.86) continue; const g = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], u = [g[1] * d[2] - g[2] * d[1], g[2] * d[0] - g[0] * d[2], g[0] * d[1] - g[1] * d[0]], ul = Math.hypot(...u), v = []; for (let k = 0; k < 3; k++) u[k] /= ul; v.push(d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]);
    M.grid(sides, seg, (i, j) => { const t = j / seg, h = mix(level ? 0.6 : 0.78, 1, t), f = h * h, an = (i / sides) * TAU * (sides > 1 ? 1 : 0.5) + n, w = thick * s * (t > 0.99 ? (level ? 0.85 : 0.38) : 1), x = Math.cos(an) * w, yy = Math.sin(an) * w; return { p: [0, 1, 2].map((k) => c[k] + d[k] * len * h * (k === 1 ? 0.94 : 1) + u[k] * x + v[k] * yy + (k === 1 ? -sag * f : k ? bz * f : bx * f)), u: [n + 0.5, t], part: PART.yarn, ao: mix(level ? 0.65 : 0.42, 1, t) }; }); }
  const B = M.done(); for (let i = 0; i < B.part.length; i++) { const d = [0, 1, 2].map((k) => B.pos[i * 3 + k] - c[k]), l = Math.hypot(...d) || 1, m = d.map((x, k) => x / l + 0.55 * B.nor[i * 3 + k]), ml = Math.hypot(...m) || 1; for (let k = 0; k < 3; k++) B.nor[i * 3 + k] = m[k] / ml; } return B; // lit as a tuft, not as four hundred sticks
}
const outOf = (H, p, gap) => { const [a, e, l] = H.polar(...p), need = H.r(a, e) + gap; return l >= need ? p : p.map((x, k) => H.C[k] + ((x - H.C[k]) * need) / l); };
/** A flat cap: a side panel that leans out, one large top piece that runs forward and down on to a short stiff peak */
export function buildFlat(H, F, seat, { level = 0, layer = 0 } = {}) {
  const M = new Sewn(), s = H.scale, nu = [80, 28, 10][level], ns = [5, 2, 1][level], nt = [14, 5, 2][level], hi = F.hi[layer], T = H.at(0, Math.PI / 2, H.hair + 0.0075 * s); T[2] = H.C[2] - 0.006 * s;
  const at = (i) => { const a = (i / nu) * TAU, w = wrap(a), f = Math.exp(-((w / 0.80) ** 2)), back = 0.5 - 0.5 * Math.cos(a), e = seat.edge(a), E = H.at(a, e, 0.0015), over = (0.011 + 0.026 * f - 0.005 * back ** 2) * s, up = mix(mix(0.030, 0.038, back), 0.0045, f) * s, B = [E[0] + Math.sin(a) * over, E[1] + up, E[2] + Math.cos(a) * over]; if (f > 0.02) B[1] = Math.max(B[1], seat.peak(B[0], B[2]) + 0.0035 + 0.004 * (1 - f)); return { a, f, back, E, B, over, up }; }, A = Array.from({ length: nu + 1 }, (_, i) => at(i % nu)), fold = (a, v, k) => (sample(F, hi, a, v) - 0.0055) * k * s;
  M.grid(nu, ns + 1, (i, j) => { const q = A[i], t = Math.max(0, j - 1) / ns, y = (t * Math.PI) / 2, g = Math.sin(y), h = 1 - Math.cos(y) * (1 - 0.25 * Math.sin(2 * y)), p = [mix(q.E[0], q.B[0], g), mix(q.E[1], q.B[1], h), mix(q.E[2], q.B[2], g)], arc = (i / nu) * 0.62; return { p: j ? outOf(H, p, 0.0015 + 0.003 * t) : H.at((i / nu) * TAU, seat.edge((i / nu) * TAU) + 0.02, 0.0004), u: [arc, t * Math.hypot(q.over, q.up)], part: PART.tweed, ao: j ? mix(0.62, 0.92, t) : 0.3 }; });
  const top = A.map((q) => Array.from({ length: nt + 1 }, (_, j) => over1(q, (j / nt) ** 1.25))), run = top.map((l) => { const d = Array(nt + 1).fill(0); for (let j = nt - 1; j >= 0; j--) d[j] = d[j + 1] + Math.hypot(...l[j].map((x, k) => x - l[j + 1][k])); return d; });
  M.grid(nu, nt, (i, j) => ({ p: top[i][j], u: [Math.sin(A[i].a) * run[i][j] + 0.4, Math.cos(A[i].a) * run[i][j]], part: PART.tweed, ao: mix(0.80, 1, ss(0, 0.10, (j / nt) ** 1.25)) })); // one piece of cloth, measured out from the button
  function over1(q, u) { const rho = 1 - u, n = mix(2.5, 1.55, q.f), m = mix(1.75, 1.12, q.f), h = (1 - rho ** n) ** (1 / m), dent = fold(q.a, mix(0.25, 0.9, u), 0.75) * Math.sin(Math.PI * Math.min(1, u * 1.2)) - 0.0022 * s * Math.exp(-(((u - 0.30) / 0.16) ** 2)) * Math.exp(-(((Math.abs(wrap(q.a)) - 1.05) / 0.35) ** 2)), x = mix(T[0], q.B[0], rho), z = mix(T[2], q.B[2], rho), p = outOf(H, [x, mix(q.B[1], T[1], h) + dent, z], H.hair + 0.0015); return p; }
  peakOf(M, H, seat, level, PART.tweed, PART.tweed);
  if (!level) { const y0 = T[1]; M.grid(12, 3, (i, j) => { const a = (i / 12) * TAU, c = [0, 0.55, 1.15, 1.571][j], r = j === 3 ? 0 : 0.0085 * Math.cos(c); return { p: [T[0] + Math.sin(a) * r, y0 - 0.0008 + 0.0042 * Math.sin(c), T[2] + Math.cos(a) * r], u: [Math.sin(a) * r, Math.cos(a) * r], part: PART.tweed, ao: [0.35, 0.8, 1, 1][j] }; }); }
  return M.done();
}
/** A bucket hat: a wall, a flat top, a soft sloping brim with rows of stitching */
export function buildBucket(H, F, seat, { level = 0, layer = 0 } = {}) {
  const M = new Sewn(), s = H.scale, nu = [84, 30, 10][level], nw = [9, 3, 1][level], nt = [5, 2, 1][level], nb = [8, 3, 1][level], hi = F.hi[layer], T = H.at(0, Math.PI / 2, H.hair + 0.0035 * s), tilt = 0.10;
  const A = Array.from({ length: nu + 1 }, (_, i) => { const a = ((i % nu) / nu) * TAU, e = seat.edge(a); return { a, E: H.at(a, e, 0.0045 * s) }; }), roof = (z) => T[1] + tilt * (z - T[2]), ring = (q, k) => [T[0] + (q.E[0] - T[0]) * k, 0, H.C[2] + (q.E[2] - H.C[2]) * k], arc = 0.62, y1of = (q) => roof(ring(q, 0.81)[2]);
  if (!level) M.grid(nu, 2, (i, j) => { const q = A[i], e = seat.edge(q.a); return { p: j ? H.at(q.a, e + 0.05 + 0.2 * (j - 1), 0.0006) : [q.E[0], q.E[1] + 0.0005, q.E[2]], u: [(i / nu) * arc, j * 0.015], part: PART.band, ao: [0.5, 0.3, 0.15][j] }; }, { flip: true }); // the sweatband closes the gap to the head
  M.grid(nu, nw, (i, j) => { const q = A[i], t = j / nw, o = ring(q, 0.86 - 0.05 * ss(0.78, 1, t)), y1 = roof(o[2]), len = y1 - q.E[1], h = t - 0.03 * ss(0.8, 1, t) , b = Math.sin(Math.PI * t), d = (sample(F, hi, q.a, 0.15 + 0.6 * t) - 0.0065) * 0.8 * b * s + 0.0016 * s * Math.sin(2 * q.a + 1) * b, k = 1 + d / 0.09, p = [mix(q.E[0], o[0], t ** 1.3) * k, mix(q.E[1], y1, h), H.C[2] + (mix(q.E[2], o[2], t ** 1.3) - H.C[2]) * k]; return { p: outOf(H, p, H.hair + 0.001), u: [(i / nu) * arc, len * (1 - t) + 1], part: PART.canvas, ao: mix(0.66, 1, ss(0, 0.2, t)) }; });
  M.grid(nu, nt, (i, j) => { const q = A[i], t = j / nt, k = 0.81 * (1 - t), o = ring(q, k), dip = 0.0018 * s * Math.sin(3 * q.a + 2) * Math.sin(Math.PI * t) ; return { p: outOf(H, [o[0], roof(o[2]) - 0.03 * (y1of(q) - q.E[1]) * (1 - ss(0, 0.25, t)) + dip, o[2]], H.hair + 0.001), u: [(i / nu) * arc, 0.075 * t + 2], part: PART.canvas, ao: 1 }; });
  const W = seat.wide, brim = (top) => (i, j) => { const q = A[i], rim = j === nb + 1, t = rim ? 1 : j / nb, wave = (0.0040 * Math.sin(3 * q.a + layer) + 0.0028 * Math.sin(5 * q.a + 2 * layer + 1)) * s * t * t, m = (seat.cone[3] + 0.10 * Math.sin(q.a) ** 2) , run = (W * t) / Math.hypot(1, m), n = Math.hypot(q.E[0], q.E[2] - H.C[2]), d = [q.E[0] / n, (q.E[2] - H.C[2]) / n]; return { p: [q.E[0] + d[0] * run, q.E[1] - m * run + 0.006 * s * Math.sin(Math.PI * t) * 0.6 + wave - (top || rim ? (rim ? 0.0008 : 0) : 0.0018 * Math.min(1, j)), q.E[2] + d[1] * run], u: [(i / nu) * mix(arc, arc * 1.5, t), W * (1 - t)], part: top ? PART.brim : PART.under, ao: top ? mix(0.62, 1, ss(0, 0.2, t)) : mix(0.45, 0.8, t) }; };
  M.grid(nu, nb + 1, brim(true), { flip: true }); M.grid(nu, nb + 1, brim(false)); return M.done();
}
const MAKE = { cap: buildCap, back: buildCap, knit: buildKnit, flat: buildFlat, bucket: buildBucket, pom: buildPom };
export const buildHat = (H, F, seat, o) => MAKE[o?.only || seat.kind](H, F, seat, o), foldsOf = (F, kind) => F.layers(kind === 'knit' || kind === 'pom' ? 'knit' : 'cap');
/** Hair under a hat: above the edge it lies on the scalp, below it swells out again. (x, y, z) in the head's frame, card: loose hair rather than skin -> how far to move it, or null. ports: a pony tail goes out through the opening of a cap */
export function press(H, seat, { port = false } = {}) {
  const n = 144, E = Array.from({ length: n + 1 }, (_, i) => seat.edge((i / n) * TAU)); const drop = E.map((e, i) => (H.r((i / n) * TAU, e) + H.hair) * Math.cos(e)); return (x, y, z, card) => {
    // long hair behind hangs straight down from under the band, in locks, instead of standing off as it did over the whole head
    if (card && y > -0.24 * H.scale) { const a = Math.atan2(x - H.C[0], z - H.C[2]), w = 1 - ss(1.05, 1.35, Math.abs(wrap(a - Math.PI))), k = (((a / TAU) % 1) + 1) % 1 * n, i = Math.min(n - 1, Math.floor(k)), ey = H.C[1] + Math.tan(mix(E[i], E[i + 1], k - i)) * mix(drop[i], drop[i + 1], k - i), under = ey - 0.003 - y; if (w > 0 && under > 0) { const d = Math.hypot(x - H.C[0], z - H.C[2]), lock = Math.sin(a * 23 + 1.3) * Math.sin(a * 41), R = mix(drop[i], drop[i + 1], k - i) - 0.10 * Math.min(under, 0.12) + 0.004 * ss(0, 0.02, under) + 0.006 * lock * ss(0.02, 0.09, under); if (d > R) { const q = (R / d - 1) * w; return [(x - H.C[0]) * q, 0, (z - H.C[2]) * q]; } if (w > 0.99) return null; } }
    const [a, e, r] = H.polar(x, y, z), k = (((a / TAU) % 1) + 1) % 1 * n, i = Math.floor(k), up = (e - mix(E[i], E[i + 1], k - i)) * 0.095; if (up < -0.075 || (!card && up < -0.003 && z > -0.125 * H.scale)) return null; if (port && Math.abs(wrap(a - Math.PI - seat.yaw)) < 0.42 && up < 0.045 && r > H.r(a, e) + 0.028) return null;
    const inn = H.r(a, e) + H.hair - 0.0035; let most = up > -0.003 ? inn : inn + (-0.003 - up) * 0.5; if (r <= most) return null; if (up < -0.045) most = mix(most, r, ss(-0.045, -0.075, up)); const f = most / r - 1; return [(x - H.C[0]) * f, (y - H.C[1]) * f, (z - H.C[2]) * f]; };
}
