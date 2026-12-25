// What of a hair style can move: a few chains of joints per style and, for every point of a strip, which two chains it follows and how far down it sits. Worked out from the strips themselves when a style is first used, so the files carry nothing extra. No three.js here (used by node tests too).
import { radiusAt, brim, RC } from './hairline.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const MOST = 40; // chains * joints, the length of the uniform array
// from: height (m over mid-eyes) where hair starts to be free; root: counted from the scalp instead (short cuts: they only quiver); limit: metres a tip may leave its place
const LOOSE = { chains: 6, joints: 5, from: 0.0, gravity: 0.8, wind: 0.8 };
export const SWAY = {
  long: { ...LOOSE, chains: 8, stiff: 0.02, damp: 0.05, limit: 0.17 }, longTuck: { ...LOOSE, chains: 8, stiff: 0.02, damp: 0.05, limit: 0.17 }, shoulder: { ...LOOSE, stiff: 0.034, damp: 0.07, limit: 0.09 }, shoulderTuck: { ...LOOSE, stiff: 0.034, damp: 0.07, limit: 0.09 },
  bob: { ...LOOSE, joints: 4, stiff: 0.075, damp: 0.1, limit: 0.045 }, curls: { ...LOOSE, joints: 4, from: 0.03, stiff: 0.13, damp: 0.14, limit: 0.03, gravity: 0.4, wind: 0.5 }, ponytail: { ...LOOSE, chains: 5, stiff: 0.013, damp: 0.035, limit: 0.16, gravity: 1 },
  tousled: { chains: 4, joints: 3, root: 1, stiff: 0.45, damp: 0.25, limit: 0.005, gravity: 0, wind: 0.4 }, sidepart: { chains: 4, joints: 3, root: 1, stiff: 0.6, damp: 0.3, limit: 0.0025, gravity: 0, wind: 0.25 },
};
/** H: an opened pack (hair.js openStrands). -> null or { spec, chains, joints, rest (pack space), a, b, mix (per card), along (per point, 0..1) } */
export function chainsOf(H, name, hat) {
  const spec = SWAY[name]; if (!spec || (spec.root && hat)) return null; const { A, Q } = H, J = spec.joints, M = H.cards, pt = (e) => [0, 2, 4].map((k) => Q.getInt16(e * 12 + k, true) * 1.2e-5), free = [], along = []; let q = 0;
  for (let i = 0; i < M; i++) { const n = A.getUint8(i * 12), P = []; for (let k = 0; k < n; k++) P.push(pt(q + k)); let on = spec.root ? 1 : 0, gone = 0; const s = [0]; let tail = false;
    if (H.tie) { let near = 9, at = 0; P.forEach((p, k) => { const d = Math.hypot(p[0] - H.tie[0], p[1] - H.tie[1], p[2] - H.tie[2]); if (d < near) { near = d; at = k; } }); tail = near < 0.03 && at < n - 1; if (tail) gone = at; }
    for (let k = 1; k < n; k++) { const a = P[k - 1], b = P[k], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), top = Math.min(spec.from, hat ? brim(b[2]) - 0.012 : 9); let w; if (spec.root) w = 1; else if (tail) w = k > gone ? 1 : 0; else if (H.tie && P[n - 1][1] > -0.03) w = 0; else w = on ? 1 : b[1] >= top ? 0 : a[1] <= top ? 1 : (top - b[1]) / (a[1] - b[1]); if (w) on = 1; s.push(s[k - 1] + l * w); }
    const mid = P.filter((p, k) => s[k] > 0), m = mid.length || 1, c = mid.reduce((o, p) => [o[0] + p[0] / m, o[1] + p[1] / m, o[2] + p[2] / m], [0, 0, 0]), L = s[n - 1]; free.push({ i, q, n, P, s, L, tail, w: L * (A.getUint8(i * 12 + 3) / 1e4), key: tail ? 10 + c[0] : Math.atan2(c[0], c[2] - RC[2]) }); q += n; }
  const all = new Float32Array(q), a = new Uint8Array(M), b = new Uint8Array(M), mix = new Float32Array(M), rest = [];
  // chains side by side: from the face round by the back of the head to the other side; a tail has its own
  const groups = H.tie ? [[free.filter((c) => c.L > 0 && !c.tail), 2], [free.filter((c) => c.tail), spec.chains - 2]] : [[free.filter((c) => c.L > 0), spec.chains]]; let base = 0;
  for (const [G, C] of groups) { if (!G.length) continue; for (const c of G) if (!c.tail) c.key = c.key < 0 ? c.key + 6.2831853 : c.key; G.sort((x, y) => x.key - y.key); const W = G.reduce((o, c) => o + c.w, 0) || 1; let run = 0;
    for (const c of G) { const u = clamp(((run + c.w / 2) / W) * C - 0.5, 0, C - 1); run += c.w; const i = Math.min(C - 2, Math.floor(u)); c.u = u; a[c.i] = base + i; b[c.i] = base + i + 1; mix[c.i] = ss(0, 1, u - i); }
    for (let k = 0; k < C; k++) { const near = G.filter((c) => Math.abs(c.u - k) < 0.5), T = near.length ? near : G, order = T.map((c) => c.L).sort((x, y) => x - y), len = Math.max(0.004, order[Math.floor(order.length * 0.8)]), at = (c, s) => { let j = 1; while (j < c.n - 1 && c.s[j] < s) j++; const f = clamp((s - c.s[j - 1]) / (c.s[j] - c.s[j - 1] || 1), 0, 1); return [0, 1, 2].map((e) => c.P[j - 1][e] + (c.P[j][e] - c.P[j - 1][e]) * f); }, full = T.filter((c) => c.L >= len * 0.6); G.len ??= []; G.len[k] = len;
      // the strip closest to the middle of its bunch stands for it: an average of many would run through the head
      let best = null, bd = 1e9; const M3 = [0.5, 1].map((f) => { const o = [0, 0, 0]; let w = 0; for (const c of full) { const p = at(c, c.L * f); for (let e = 0; e < 3; e++) o[e] += p[e] * c.w; w += c.w; } return o.map((v) => v / w); }); for (const c of full) { if (c.L > len * 1.25) continue; let d = 0; [0.5, 1].forEach((f, i) => { const p = at(c, c.L * f); d += Math.hypot(p[0] - M3[i][0], p[1] - M3[i][1], p[2] - M3[i][2]); }); if (d < bd) { bd = d; best = c; } } for (let j = 0; j < J; j++) rest.push(...at(best, (best.L * j) / (J - 1))); }
    for (const c of G) { const i = Math.min(C - 2, Math.floor(c.u)), len = G.len[i] + (G.len[i + 1] - G.len[i]) * (c.u - i); for (let k = 0; k < c.n; k++) all[c.q + k] = clamp(c.s[k] / len, 0, 1); }
    base += C; }
  return base ? { spec, chains: base, joints: J, rest: Float32Array.from(rest), a, b, mix, along: all } : null;
}
/** what the solver (src/people2/sway.js) needs for one head: joints fitted to it like the strips, and bodies to keep out of. place, pack: as for dress() */
export function swayFor(C, pack, place, mirror) {
  const { spec, chains, joints } = C, R0 = pack.R, R = place.R, rest = new Float32Array(C.rest.length); for (let k = 0; k < rest.length; k += 3) { const x0 = C.rest[k], y = C.rest[k + 1], z = C.rest[k + 2], x = mirror ? -x0 : x0, u = [x - RC[0], y - RC[1], z - RC[2]], f = 1 + ((radiusAt(R, x, y, z) - radiusAt(R0, x0, y, z)) * ss(-0.24, -0.10, y)) / Math.hypot(...u); for (let e = 0; e < 3; e++) rest[k + e] = RC[e] + u[e] * f; }
  const ramp = (f) => Float32Array.from({ length: joints }, (_, j) => f(j / (joints - 1))), r = (x, y, z) => radiusAt(R, RC[0] + x, RC[1] + y, RC[2] + z), side = (r(1, 0, 0) + r(-1, 0, 0)) / 2, back = r(0, 0.1, -1), low = r(0, -0.45, -1);
  const caps = [[0, RC[1] + 0.012, RC[2] + 0.035, side, 0, RC[1] + 0.012, RC[2] - (back - side), side, 0], [0, -0.052, -0.045, 0.054, 0, -0.030, RC[2] - low + 0.062, 0.056, 0], [0, -0.055, -0.092, 0.060, 0, -0.160, -0.095, 0.060, 1], [0.050, -0.192, -0.095, 0.046, 0.185, -0.236, -0.095, 0.046, 1], [-0.050, -0.192, -0.095, 0.046, -0.185, -0.236, -0.095, 0.046, 1], [0.085, -0.290, -0.085, 0.072, -0.085, -0.290, -0.085, 0.072, 1]];
  return { chains, joints, rest, stiff: ramp((t) => spec.stiff * (1.6 - 0.6 * t)), damp: spec.damp, limit: ramp((t) => spec.limit * Math.pow(t, 1.3)), gravity: spec.gravity, wind: spec.wind, capsules: Float32Array.from(caps.flatMap((c) => c.slice(0, 8))), capsuleOn: Uint8Array.from(caps.map((c) => c[8])) };
}
