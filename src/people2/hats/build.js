// Hats as sewn objects: a six-panel cotton cap with a curved stitched peak, strap and buckle, and a ribbed knit hat with a turned-up cuff.
// Everything is laid on the measured head it is for. Frame: metres, origin between the eyes, x to the person's left, y up, z forward. No drawing here.
// The fall of the cloth comes from tools/hats/drape.py (assets/people2/hat_folds.bin.gz).
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, wrap = (a) => a - Math.round(a / TAU) * TAU;
export const KIND = { cap: 1, knit: 2 }, PART = { crown: 0, brim: 1, band: 2, strap: 3, button: 4, buckle: 5, under: 6, knit: 8, cuff: 9, lining: 10 };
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
export function seatOf(H, kind, { front = kind === 'cap' ? 0.052 : 0.050, fall = 0.27, pitch = 0.16, yaw = 0 } = {}) {
  const s = H.scale, plane = (z) => front * s + fall * (z - 0.012 * s), solve = (a, f) => { let lo = -0.7, hi = 1.3; for (let q = 0; q < 24; q++) { const m = (lo + hi) / 2, p = H.at(a, m, 0.002); if (p[1] < f(p)) lo = m; else hi = m; } return lo; }, flat = (a) => solve(a, (p) => plane(p[2]));
  if (kind !== 'cap') return { kind, front, fall, yaw, edge: (a) => flat(a) + 0.02 * Math.sin(a) ** 2 - 0.05 * (0.5 - 0.5 * Math.cos(a)) ** 2, plane };
  const ac = 1.06, turn = (p) => [p[0] * Math.cos(yaw) - p[2] * Math.sin(yaw), p[1], p[0] * Math.sin(yaw) + p[2] * Math.cos(yaw)], mid = turn(H.at(yaw, flat(yaw), 0.002)), cn = turn(H.at(yaw + ac, flat(yaw + ac), 0.002)), t = Math.tan(pitch), k = Math.max(1.5, (mid[1] - t * (cn[2] - mid[2]) - cn[1]) / cn[0] ** 2), peak = (x, z) => mid[1] - t * (z - mid[2]) - k * x * x;
  const edge = (a) => { const w = 1 - ss(ac - 0.10, ac + 0.10, Math.abs(wrap(a - yaw))), e = flat(a); return w > 0 ? mix(e, solve(a, (p) => { const q = turn(p); return peak(q[0], q[2]); }), w) : e; };
  return { kind, front, fall, yaw, edge, plane, peak, ac, mid, cn, turn, k, t, foot: [Math.abs(cn[0]) + 0.016 * s, cn[2] + 0.002, mid[2] - cn[2] + 0.070 * s] };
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

/** level 0..2 (about 4000, 500 and 80 triangles); F: loadFolds(); layer: which fall of the cloth */
export function buildCap(H, F, seat, { level = 0, layer = 0 } = {}) {
  const M = new Sewn(), s = H.scale, yaw = seat.yaw, A = [], step = ([5, 15, 45][level] * Math.PI) / 180, B = [15, 6, 3][level];
  for (let k = 0; k * step < TAU - 1e-6; k++) A.push(k * step); if (level < 2) for (const x of level ? [ARCH[0]] : [0.33, 0.39, 0.42, ARCH[0]]) A.push(Math.PI - x, Math.PI + x); A.sort((a, b) => a - b); A.push(TAU);
  const E = A.map((a) => seat.edge(a + yaw)), arch = (a) => { const d = Math.abs(wrap(a - Math.PI)) / ARCH[0]; return level === 2 || d >= 0.999 ? 0 : ARCH[1] * Math.sqrt(1 - d * d); };
  const crown = (a, e0, v) => { const e = mix(e0, Math.PI / 2, v), o = H.hair - 0.0045 * (1 - ss(0, 0.22, v)) - 0.0010 + 0.0010 * ss(0.72, 1, v) + 0.0011 * Math.cos(6 * a) * Math.sin(Math.PI * v), p = (m) => H.at(a + yaw, e, (0.0055 + (sample(F, m[layer], a, v) - 0.0055) * mix(0.35, 1, ss(0.08, 0.60, v)) * mix(1, 0.55, ss(0.45, 0.95, v))) * s + o); return { p: p(F.hi), q: p(F.lo) }; }; // seams stand, the cloth between them lies flatter
  // the crown from its turned edge up to the button
  M.grid(A.length - 1, B + 1, (i, j) => { const a = A[i], v0 = arch(a), t = Math.max(0, j - 1) / B, v = mix(v0, 1, t), u = [a / TAU, v], c = crown(a, E[i], v); if (!j) { const n = v0 ? 0.6 : 0, d = c.p.map((x, k) => x - H.C[k]), l = Math.hypot(...d); return { p: c.p.map((x, k) => x - (d[k] / l) * (v0 ? 0.0022 : Math.max(0.001, l - H.r(a + yaw, E[i]) - 0.0005))), u, part: PART.crown, ao: 0.35 + n * 0.2 }; } return { ...c, u, part: PART.crown, ao: mix(0.72, 1, ss(0, 0.12, v - v0)) }; });
  // the peak: card between two layers of cloth, bent round one axis, sewn to the front third only
  { const nu = [30, 12, 4][level], nv = [7, 3, 1][level], back = (q) => [q[0] * Math.cos(yaw) + q[2] * Math.sin(yaw), q[1], -q[0] * Math.sin(yaw) + q[2] * Math.cos(yaw)], xc = Math.abs(seat.cn[0]), zc = seat.cn[2] + 0.002, dz = seat.mid[2] - zc + 0.072 * s;
    const side = (top) => (i, j) => { const w = (i / nu) * 2 - 1, y = (w * Math.PI) / 2, b = w * seat.ac, inn = seat.turn(H.at(b + yaw, seat.edge(b + yaw), 0.0012)), ox = Math.sign(w) * (xc * Math.abs(Math.sin(y)) ** 0.82 + 0.024 * s * Math.sin(2 * Math.abs(y))), oz = zc + dz * Math.max(0, Math.cos(y)) ** 0.80, L = Math.hypot(ox - inn[0], oz - inn[2]), rim = j === nv + 1, f = rim ? 1 : (j / nv) * (1 - Math.min(0.5, 0.0010 / Math.max(L, 1e-4))), x = mix(inn[0], ox, f), z = mix(inn[2], oz, f), h = seat.peak(x, z) - 0.08 * L * f * f - (rim ? 0.0015 : top ? 0 : 0.0030) * Math.min(1, L / 0.012); return { p: back([x, h, z]), u: [x, L * (1 - f)], part: top ? PART.brim : PART.under, ao: top ? mix(0.55, 1, ss(0, 0.16, f)) : 0.75 }; };
    M.grid(nu, nv + 1, side(true), { flip: true }); M.grid(nu, nv + 1, side(false)); }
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
export const buildHat = (H, F, seat, o) => (seat.kind === 'cap' ? buildCap : buildKnit)(H, F, seat, o);
/** Hair under a hat: above the edge it lies on the scalp, below it swells out again. (x, y, z) in the head's frame, card: loose hair rather than skin -> how far to move it, or null. ports: a pony tail goes out through the opening of a cap */
export function press(H, seat, { port = false } = {}) {
  const n = 144, E = Array.from({ length: n + 1 }, (_, i) => seat.edge((i / n) * TAU)); const drop = E.map((e, i) => (H.r((i / n) * TAU, e) + H.hair) * Math.cos(e)); return (x, y, z, card) => {
    // long hair behind hangs straight down from under the band, in locks, instead of standing off as it did over the whole head
    if (card && y > -0.24 * H.scale) { const a = Math.atan2(x - H.C[0], z - H.C[2]), w = 1 - ss(1.05, 1.35, Math.abs(wrap(a - Math.PI))), k = (((a / TAU) % 1) + 1) % 1 * n, i = Math.min(n - 1, Math.floor(k)), ey = H.C[1] + Math.tan(mix(E[i], E[i + 1], k - i)) * mix(drop[i], drop[i + 1], k - i), under = ey - 0.003 - y; if (w > 0 && under > 0) { const d = Math.hypot(x - H.C[0], z - H.C[2]), lock = Math.sin(a * 23 + 1.3) * Math.sin(a * 41), R = mix(drop[i], drop[i + 1], k - i) - 0.10 * Math.min(under, 0.12) + 0.004 * ss(0, 0.02, under) + 0.006 * lock * ss(0.02, 0.09, under); if (d > R) { const q = (R / d - 1) * w; return [(x - H.C[0]) * q, 0, (z - H.C[2]) * q]; } if (w > 0.99) return null; } }
    const [a, e, r] = H.polar(x, y, z), k = (((a / TAU) % 1) + 1) % 1 * n, i = Math.floor(k), up = (e - mix(E[i], E[i + 1], k - i)) * 0.095; if (up < -0.075 || (!card && up < -0.003 && z > -0.125 * H.scale)) return null; if (port && Math.abs(wrap(a - Math.PI - seat.yaw)) < 0.42 && up < 0.045 && r > H.r(a, e) + 0.028) return null;
    const inn = H.r(a, e) + H.hair - 0.0035; let most = up > -0.003 ? inn : inn + (-0.003 - up) * 0.5; if (r <= most) return null; if (up < -0.045) most = mix(most, r, ss(-0.045, -0.075, up)); const f = most / r - 1; return [(x - H.C[0]) * f, (y - H.C[1]) * f, (z - H.C[2]) * f]; };
}
