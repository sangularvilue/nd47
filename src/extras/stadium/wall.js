// The outer wall of the stadium: pale gate walls at the four corners, brick blocks beside them, brick flanks and the Rockne Gate on the north side, and
// the open upper concourse above it all, under the overhanging stand. Lines and heights are lidar; openings, joints and trim are read off photographs by eye.
// Not shown by any source, so assumed: five openings at gates A, D and E (counted only at B), the name of gate E (left out), what stands on the upper concourse.
// Heights h are metres above the ground outside, G0 in world height. Every stretch of wall has a frame: s along it (left to right seen from outside), o outwards.
import * as THREE from 'three';
import { Mesh3, steps, WALK, TOP } from './bowl.js';
import { letters } from './letters.js';

const RAD = Math.PI / 180, TAU = Math.PI * 2, up = [0, 1, 0], down = [0, -1, 0], wrap = (t) => ((t % TAU) + TAU) % TAU;
export const G0 = 1.6, COPE = 12.9, THICK = 1.0; // ground outside, top of the wall, thickness
const DECK = WALK - G0, OPEN = [[38.9, 141.6], [219.2, 321.9]]; // the upper concourse and the two arcs where it can be seen
const GATES = { // radius of the wall by angle, from the lidar
  A: [[39.5, 115.8], [40, 116.2], [42, 117.7], [44, 118.4], [46, 119.7], [48, 120.7], [50, 121.7], [52, 122.7], [54, 123.7], [58, 124.9], [60.2, 125]],
  E: [[120.3, 124], [122, 123.4], [126, 121.9], [130, 120.9], [134, 118.4], [138, 115.9], [140, 114.4], [141.3, 113.6]],
  D: [[219.6, 114.3], [222, 116.2], [224, 117.7], [228, 119.9], [232, 122.2], [236, 124.4], [240.2, 124.9]],
  B: [[300.6, 126], [304, 125.7], [306, 125.4], [310, 123.9], [314, 121.9], [318, 118.7], [320, 116.9], [321.8, 115.2]],
};
const NAME = { A: 'Dan Devine Gate', B: 'Ara Parseghian Gate', D: 'Lou Holtz Gate', E: null };
export const NORTH = { x: 438, y: -379.6, w: 25 }; // Rockne Gate, front

export class Skin extends Mesh3 { // a Mesh3 whose quads may carry their own normals
  quad(a, b, c, d, hint, col, uv, s) { super.quad(a, b, c, d, hint, col, uv && this.uo ? [uv[0] + this.uo, uv[1], uv[2] + this.uo, uv[3], uv[4] + this.uo, uv[5], uv[6] + this.uo, uv[7]] : uv, s); }
  panel() { if (this.uo) this.uo = this.uo > 1800 ? 104 : this.uo + 99; } // from here on another casting: its own tone, and joints of its own
  tri(a, b, c, hint, col = 1) { this.quad(a, b, c, c, hint, col); this.i.length -= 3; }
  soft(a, b, c, d, na, nb, nc, nd, hint, col, uv) { this.quad(a, b, c, d, hint, col, uv); const k = this.n.length - 12; [na, nb, nc, nd].forEach((v, i) => { for (let j = 0; j < 3; j++) this.n[k + i * 3 + j] = v[j]; }); }
}

// ---------------------------------------------------------------- plan
export function outline(B) {
  const { cx, cy } = B, at = (d, r) => [cx + Math.cos(d * RAD) * r, cy + Math.sin(d * RAD) * r], V = [], E = [];
  const to = (p, e) => { V.push(p); E.push(e); }; // e describes the stretch that starts at p
  const gate = (k) => { const T = GATES[k], R = (d) => { let i = 0; while (i < T.length - 2 && d > T[i + 1][0]) i++; return T[i][1] + (T[i + 1][1] - T[i][1]) * (d - T[i][0]) / (T[i + 1][0] - T[i][0]); }, a = T[0][0], b = T.at(-1)[0], n = 200, P = Array.from({ length: n + 1 }, (_, i) => { const d = a + (b - a) * i / n; return at(d, R(d)); }), L = [0]; for (let i = 0; i < n; i++) L.push(L[i] + Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]));
    const q = Array.from({ length: 6 }, (_, j) => { let i = 0; while (i < n - 1 && L[i + 1] < L[n] * j / 5) i++; const f = (L[n] * j / 5 - L[i]) / (L[i + 1] - L[i]); return [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f]; }); for (let j = 0; j < 5; j++) to(q[j], { k: 'gate', gate: k, bay: j }); return q[5]; };
  const hidden = (a, b) => { for (let d = a; d < b - 1; d += 3) to(at(d, B.rim(d * RAD)[0] + 1.45), { k: 'hid' }); };
  const n0 = NORTH.x + NORTH.w / 2, n1 = NORTH.x - NORTH.w / 2, yb = NORTH.y - 0.55;
  let p = gate('A'); to(p, { k: 'side' }); to(at(60.2, 133), { k: 'block' }); to(at(68.4, 133), { k: 'side' }); to(at(68.4, 132), { k: 'flank' }); to([n0, yb], { k: 'nib' });
  to([n0, NORTH.y], { k: 'rockne' }); to([n1, NORTH.y], { k: 'nib' }); to([n1, yb], { k: 'flank' }); to(at(111.6, 132), { k: 'side' }); to(at(111.6, 133), { k: 'block' }); to(at(120.3, 133), { k: 'side' });
  p = gate('E'); to(p, { k: 'hid' }); hidden(143, 219); to(at(218.6, B.rim(218.6 * RAD)[0] + 1.45), { k: 'hid' });
  p = gate('D'); to(p, { k: 'side' }); to(at(240.2, 133), { k: 'block' }); to(at(248, 133), { k: 'side' }); to(at(248, 131.6), { k: 'south' }); for (const d of [259, 270, 281]) to(at(d, 131), { k: 'south' }); to(at(292.8, 131.6), { k: 'side' }); to(at(292.8, 133), { k: 'block' }); to(at(300.6, 133), { k: 'side' });
  p = gate('B'); to(p, { k: 'hid' }); hidden(323.5, 399); to(at(398.6, B.rim(38.6 * RAD)[0] + 1.45), { k: 'hid' });
  const N = V.length, dir = (i) => { const a = V[i], b = V[(i + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]; };
  const inset = (d) => V.map((p, i) => { const a = dir((i + N - 1) % N), b = dir(i), m = [-(a[1] + b[1]), a[0] + b[0]], k = m[0] * -b[1] + m[1] * b[0]; return Math.abs(k) < 0.2 ? [p[0] - b[1] * d, p[1] + b[0] * d] : [p[0] + m[0] * d / k, p[1] + m[1] * d / k]; });
  const I = inset(THICK), I6 = inset(0.62);
  E.forEach((e, i) => { const j = (i + 1) % N, [ux, uy, L] = dir(i); Object.assign(e, { a: V[i], b: V[j], ia: I[i], ib: I[j], u: [ux, uy], n: [uy, -ux], L }); e.seen = e.k !== 'hid'; });
  const ray = (R) => { const M = 7200, T = new Float32Array(M + 1); let i0 = 0; for (let m = 0; m <= M; m++) { const t = (m + 0.5) / M * TAU, c = Math.cos(t), s = Math.sin(t); let best = 0; for (let o = 0; o < R.length; o++) { const i = (i0 + o) % R.length, a = R[i], b = R[(i + 1) % R.length], ex = b[0] - a[0], ey = b[1] - a[1], D = c * ey - s * ex; if (Math.abs(D) < 1e-9) continue; const ax = a[0] - cx, ay = a[1] - cy, q = (ax * ey - ay * ex) / D, f = (ax * s - ay * c) / D; if (q > 0 && f >= -1e-6 && f <= 1 + 1e-6) best = Math.max(best, q); } T[m] = best; } return (t) => T[Math.min(M, Math.floor(wrap(t) / TAU * M))]; };
  // radii are exact at the corners because the rings that use them break there
  const brk = []; for (const R of [I, I6, V]) for (const p of R) { const t = wrap(Math.atan2(p[1] - cy, p[0] - cx)); brk.push(t - 0.0012, t + 0.0012); }
  const open = (t) => { const d = wrap(t) / RAD; return OPEN.some(([a, b]) => d > a && d < b); };
  return { V, E, I, inner: ray(I), parapet: ray(I6), outer: ray(V), brk: brk.map(wrap).sort((a, b) => a - b), open, gaps: OPEN.map(([a, b]) => [(a + b) / 2 * RAD, (b - a) / 2 * RAD]) };
}
// frame of a stretch
const frame = (e) => ({ ...e, P: (s, h, o = 0) => [e.a[0] + e.u[0] * s + e.n[0] * o, h + G0, -(e.a[1] + e.u[1] * s + e.n[1] * o)], N: (s, h, o) => [e.u[0] * s + e.n[0] * o, h, -(e.u[1] * s + e.n[1] * o)] });

// wall face with rectangular holes [s0, s1, h0, h1]
function face(M, F, s0, s1, h0, h1, holes, o, col = 1, back = false) {
  const cut = [...new Set([s0, s1, ...holes.flatMap((h) => [h[0], h[1]])])].filter((s) => s >= s0 - 1e-6 && s <= s1 + 1e-6).sort((a, b) => a - b), n = F.N(0, 0, back ? -1 : 1);
  for (let i = 0; i + 1 < cut.length; i++) { const a = cut[i], b = cut[i + 1]; if (b - a < 1e-4) continue; let y = h0; for (const q of [...holes.filter((h) => h[0] < b - 1e-6 && h[1] > a + 1e-6 && h[2] < h1).sort((p, r) => p[2] - r[2]), [0, 0, h1, h1]]) { if (q[2] > y + 1e-4) M.quad(F.P(a, y, o), F.P(b, y, o), F.P(b, q[2], o), F.P(a, q[2], o), n, col, [a, y, b, y, b, q[2], a, q[2]]); y = Math.max(y, q[3]); } }
}
// the four sides of a hole between depths o0 and o1
const grow = ([s0, s1, h0, h1], r) => [s0 - r, s1 + r, h0 > 0.05 ? h0 - r : h0, h1 + r];
function reveal(M, F, [s0, s1, h0, h1], o0, o1, col = 1, floor = true, r = 0) { // r: the arris is cut back by that much; the face then has the hole grow(hole, r)
  if (r) { const n = F.N(0, 0, 1), q = o0 - r, g = h0 > 0.05 ? r : 0; for (const [s, k] of [[s0, 1], [s1, -1]]) M.soft(F.P(s - k * r, h0 - g, o0), F.P(s, h0, q), F.P(s, h1, q), F.P(s - k * r, h1 + r, o0), n, F.N(k, 0, 0.3), F.N(k, 0, 0.3), n, F.N(k, 0, 1), col, [0, h0, r, h0, r, h1, 0, h1]);
    M.soft(F.P(s0 - r, h1 + r, o0), F.P(s1 + r, h1 + r, o0), F.P(s1, h1, q), F.P(s0, h1, q), n, n, F.N(0, -1, 0.3), F.N(0, -1, 0.3), F.N(0, -1, 1), col * 0.9, [s0, h1, s1, h1, s1, h1, s0, h1]); if (g && floor) M.soft(F.P(s0 - r, h0 - r, o0), F.P(s1 + r, h0 - r, o0), F.P(s1, h0, q), F.P(s0, h0, q), n, n, F.N(0, 1, 0.3), F.N(0, 1, 0.3), F.N(0, 1, 1), col, [s0, h0, s1, h0, s1, h0, s0, h0]); o0 = q; }
  const w = Math.abs(o1 - o0); for (const [s, d] of [[s0, 1], [s1, -1]]) M.quad(F.P(s, h0, o0), F.P(s, h0, o1), F.P(s, h1, o1), F.P(s, h1, o0), F.N(d, 0, 0), col, [0, h0, w, h0, w, h1, 0, h1]);
  M.quad(F.P(s0, h1, o0), F.P(s1, h1, o0), F.P(s1, h1, o1), F.P(s0, h1, o1), down, col * 0.8, [s0, 0, s1, 0, s1, w, s0, w]); if (floor && h0 > 0.05) M.quad(F.P(s0, h0, o0), F.P(s1, h0, o0), F.P(s1, h0, o1), F.P(s0, h0, o1), up, col, [s0, 0, s1, 0, s1, w, s0, w]);
}
// a block standing out from the wall, arrises eased so that the light runs along them
let chipSeed = 4099; const chipRnd = () => ((chipSeed = (chipSeed * 16807) % 2147483647) / 2147483647);
function slab(M, F, s0, s1, h0, h1, o0, o1, col = 1, r = 0.025, chips = false) { // chips: upright arrises worn and knocked off here and there
  M.panel?.(); if (chips && s1 - s0 > 0.4 && h1 - h0 > 0.5) { const A = F.P, n = F.N(0, 0, 1), m = 0.12, top = h1 - r, bot = h0 + (h0 > 0.05 ? r : 0), N = Math.max(2, Math.round((h1 - h0) / 0.3));
    M.quad(A(s0 + m, bot, o1), A(s1 - m, bot, o1), A(s1 - m, top, o1), A(s0 + m, top, o1), n, col, [s0 + m, bot, s1 - m, bot, s1 - m, top, s0 + m, top]);
    for (const [e, k] of [[s0, 1], [s1, -1]]) { const S = F.N(-k, 0, 0); let y = bot, q = r; for (let i = 0; i < N; i++) { const last = i === N - 1, z = last ? top : bot + (top - bot) * (i + 0.25 + chipRnd() * 0.7) / N, w = last ? r : chipRnd() < (h0 < 0.5 ? 0.34 : 0.12) ? r * (1.7 + chipRnd() * 2) : r * (0.8 + chipRnd() * 0.5), U = (a, b) => [e + k * a, y, e + k * b, z];
      M.quad(A(e + k * q, y, o1), A(e + k * m, y, o1), A(e + k * m, z, o1), A(e + k * w, z, o1), n, col, [e + k * q, y, e + k * m, y, e + k * m, z, e + k * w, z]); M.soft(A(e, y, o1 - q), A(e + k * q, y, o1), A(e + k * w, z, o1), A(e, z, o1 - w), S, n, n, S, F.N(-k, 0, 1), col, [e, y, e + k * q, y, e + k * w, z, e, z]); M.quad(A(e, y, o0), A(e, y, o1 - q), A(e, z, o1 - w), A(e, z, o0), S, col, [o0, y, o1 - q, y, o1 - w, z, o0, z]); y = z; q = w; } }
    M.soft(A(s0, h1, o1 - r), A(s1, h1, o1 - r), A(s1 - r, top, o1), A(s0 + r, top, o1), up, up, n, n, F.N(0, 1, 1), col, [s0, h1, s1, h1, s1, top, s0, top]); M.quad(A(s0, h1, o0), A(s1, h1, o0), A(s1, h1, o1 - r), A(s0, h1, o1 - r), up, col, [s0, 0, s1, 0, s1, o1 - o0, s0, o1 - o0]); for (const [s, k] of [[s0, -1], [s1, 1]]) M.quad(A(s, top, o0), A(s, top, o1 - r), A(s, h1, o1 - r), A(s, h1, o0), F.N(k, 0, 0), col, [o0, top, o1, top, o1, h1, o0, h1]);
    if (h0 > 0.05) M.quad(A(s0, h0, o0), A(s1, h0, o0), A(s1, h0, o1 - r), A(s0, h0, o1 - r), down, col * 0.8); return; }
  const n = F.N(0, 0, 1), L = F.N(-1, 0, 0), R = F.N(1, 0, 0), A = F.P, a = s0 + r, b = s1 - r, c = h0 + (h0 > 0.05 ? r : 0), d = h1 - r, q = o1 - r;
  M.quad(A(a, c, o1), A(b, c, o1), A(b, d, o1), A(a, d, o1), n, col, [a, c, b, c, b, d, a, d]);
  M.soft(A(s0, c, q), A(a, c, o1), A(a, d, o1), A(s0, d, q), L, n, n, L, F.N(-1, 0, 1), col, [s0, c, a, c, a, d, s0, d]); M.soft(A(s1, c, q), A(b, c, o1), A(b, d, o1), A(s1, d, q), R, n, n, R, F.N(1, 0, 1), col, [s1, c, b, c, b, d, s1, d]);
  M.soft(A(a, h1, q), A(b, h1, q), A(b, d, o1), A(a, d, o1), up, up, n, n, F.N(0, 1, 1), col, [a, h1, b, h1, b, d, a, d]);
  M.quad(A(s0, h1, o0), A(s1, h1, o0), A(s1, h1, q), A(s0, h1, q), up, col, [s0, 0, s1, 0, s1, q - o0, s0, q - o0]); if (h0 > 0.05) M.quad(A(s0, h0, o0), A(s1, h0, o0), A(s1, h0, o1), A(s0, h0, o1), down, col * 0.8);
  for (const [s, k] of [[s0, L], [s1, R]]) M.quad(A(s, h0, o0), A(s, h0, q), A(s, h1, q), A(s, h1, o0), k, col, [o0, h0, q, h0, q, h1, o0, h1]);
}
// sweep a profile [[o, h], ...] along a plan path; corners are mitred and eased. Outside is to the right of the path
export function sweep(M, path, prof, { col = 1, closed = false, r = 0.03, base = G0, caps = true } = {}) {
  const N = path.length, D = (i) => { const a = path[i], b = path[(i + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, m = path.map((_, i) => { const a = D(closed ? (i + N - 1) % N : Math.max(0, i - 1)), b = D(closed ? i : Math.min(N - 2, i)), x = a[1] + b[1], y = -a[0] - b[0], k = x * b[1] - y * b[0]; return [x / k, y / k]; });
  // ease the corners of the profile: each becomes two points, and each point takes the normal of its longer side
  const Q = []; prof.forEach((p, i) => { const a = prof[i - 1], b = prof[i + 1]; if (!a || !b) return Q.push(p); const la = Math.hypot(p[0] - a[0], p[1] - a[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), e = Math.min(r, la * 0.4, lb * 0.4), turn = Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) / la / lb; if (turn < 0.1) return Q.push(p); Q.push([p[0] + (a[0] - p[0]) * e / la, p[1] + (a[1] - p[1]) * e / la], [p[0] + (b[0] - p[0]) * e / lb, p[1] + (b[1] - p[1]) * e / lb]); });
  const S = []; let v = 0; const cum = [0]; for (let j = 0; j + 1 < Q.length; j++) { const x = Q[j + 1][0] - Q[j][0], y = Q[j + 1][1] - Q[j][1], l = Math.hypot(x, y); S.push([y / l, -x / l, l]); cum.push(v += l); } // profiles run upwards on the outside
  const nor = Q.map((_, j) => { const a = S[j - 1], b = S[j]; return !a ? b : !b ? a : a[2] > b[2] ? a : b; }); let u = 0;
  for (let i = 0; i < (closed ? N : N - 1); i++) { const k = (i + 1) % N, a = path[i], b = path[k], d = D(i), n = [d[1], -d[0]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), P = (p, w, q) => [p[0] + w[0] * q[0], q[1] + base, -(p[1] + w[1] * q[0])], W = (q) => [n[0] * q[0], q[1], -n[1] * q[0]];
    for (let j = 0; j + 1 < Q.length; j++) M.soft(P(a, m[i], Q[j]), P(b, m[k], Q[j]), P(b, m[k], Q[j + 1]), P(a, m[i], Q[j + 1]), W(nor[j]), W(nor[j]), W(nor[j + 1]), W(nor[j + 1]), W(S[j]), col, [u, cum[j], u + L, cum[j], u + L, cum[j + 1], u, cum[j + 1]]); u += L; }
  if (!closed && caps) for (const [i, s] of [[0, -1], [N - 1, 1]]) { const d = D(Math.min(i, N - 2)), P = (q) => [path[i][0] + m[i][0] * q[0], q[1] + base, -(path[i][1] + m[i][1] * q[0])], lo = Math.min(...Q.map((q) => q[1])); for (let j = 0; j + 1 < Q.length; j++) if (Math.abs(Q[j][0] - Q[j + 1][0]) > 1e-3) M.quad(P([Q[j][0], lo]), P([Q[j + 1][0], lo]), P(Q[j + 1]), P(Q[j]), [d[0] * s, 0, -d[1] * s], col); }
}
export function tube(M, a, b, r0, r1 = r0, n = 10, col = 1) { // round bar
  const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), z = d.clone().normalize(), x = new THREE.Vector3(0, 1, 0).cross(z); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize(); const y = z.clone().cross(x), N = (i) => { const t = i / n * TAU; return x.clone().multiplyScalar(Math.cos(t)).addScaledVector(y, Math.sin(t)); }, P = (p, v, r) => [p[0] + v.x * r, p[1] + v.y * r, p[2] + v.z * r];
  for (let i = 0; i < n; i++) { const p = N(i), q = N(i + 1), e = p.toArray(), f = q.toArray(); M.soft(P(a, p, r0), P(a, q, r0), P(b, q, r1), P(b, p, r1), e, f, f, e, e, col, [0, 0, 1, 0, 1, 1, 0, 1]); if (r1 > 0.01) M.quad(b, P(b, p, r1), P(b, q, r1), b, z.toArray(), col); }
}

// ---------------------------------------------------------------- building
export function buildWall(B, O, { lite = false } = {}) {
  const { cx, cy, P, r } = B, pre = new Skin(), brick = new Skin(), conc = new Skin(), infill = new Skin(), iron = new Skin(), galv = new Skin(), mesh = new Skin(), lit = new Skin(), lamp = new Skin(), gold = new Skin(), dark = new Skin(), room = new Skin(), cope = new Skin(), cloth = new Skin(), pole = new Skin(), cloths = new Skin(), segs = [], people = [], doors = []; pre.uo = 5;
  // what only counts from close by, per gate: near and far stand for one another (stadium.js shows one of them)
  const SITES = {}, site = (F) => { const k = F.k === 'gate' ? F.gate + F.bay : F.k === 'block' ? 'B' + Math.round(F.a[0]) : 'N'; return (SITES[k] ??= { near: { iron: new Skin(), galv: new Skin(), lamp: new Skin(), glass: new Skin(), dark: new Skin() }, far: { iron: new Skin(), bars: new Skin(), galv: new Skin(), lamp: new Skin() }, box: new THREE.Box3() }); };
  const SH = 0.62, word = (M, F, t, c, h, o, opt) => letters(M, t, (x, y, z) => F.P(c + x, h + y, o + z), opt);
  const bar = (M, a, b, w) => M.beam(a, b, w);
  // ---- iron grilles. leaf: free part in the middle [s0, s1, h] that stands open
  const grille = (F, s0, s1, h1, o, open) => {
    const S = site(F), I = S.near.iron, J = S.far.iron, c = (s0 + s1) / 2, TR = 3.2, h0 = open ? TR : 0.06, n = Math.round((s1 - s0) / 0.142), A = F.P; for (const s of [s0, s1]) for (const h of [0, h1]) S.box.expandByPoint(new THREE.Vector3(...A(s, h, 0)));
    const flat = (M, a, b, w, d = 0.014) => M.beam(a, b, d, 1, w), H = []; for (let h = 0.62; h < h1 - 0.25; h += 0.62) if (Math.abs(h - TR) > 0.22) H.push(h);
    for (const M of [I, J]) { for (const s of [s0 + 0.05, s1 - 0.05]) bar(M, A(s, 0, o), A(s, h1, o), 0.1); bar(M, A(s0, h1 - 0.05, o), A(s1, h1 - 0.05, o), 0.1); bar(M, A(s0, TR, o), A(s1, TR, o), 0.09); if (M === I) for (const h of H) if (h > h0) M.beam(A(s0, h, o), A(s1, h, o), 0.02, 1, 0.045); }
    S.far.bars.quad(A(s0, h0, o), A(s1, h0, o), A(s1, h1, o), A(s0, h1, o), F.N(0, 0, 1), 1, [0, h0, n, h0, n, h1, 0, h1].map((v, i) => (i & 1 ? v / 0.62 : v))); // rails and bars both in the picture: one bar wide, one rail high
    for (let i = 1; i < n; i++) { const s = s0 + (s1 - s0) * i / n; tube(I, A(s, h0, o), A(s, h1 - 0.08, o), 0.0115, 0.0115, 6); if (i % 2) I.box(A(s, TR + 0.05, o), 0.036, 0.05, 0.036, 0); }
    // the wide flat curve over the leaves: two bands with rings between them
    { const m = lite ? 14 : 30, y = TR + 0.35, R = Math.min(h1 - 0.45, y + 2.3) - y, X = (s1 - s0) * 0.47, f = (a, k, d = 0.022) => A(c - Math.cos(a) * X * k, y + Math.sin(a) * R * k, o + d); for (let i = 0; i < m; i++) for (const k of [1, 0.93]) { const a = Math.PI * i / m, b = Math.PI * (i + 1) / m; bar(I, f(a, k), f(b, k), 0.03); if (k === 1 && !(i & 1)) bar(J, f(a, 1), f(Math.PI * Math.min(m, i + 2) / m, 1), 0.06); }
      const q = lite ? 0 : 18; for (let i = 0; i < q; i++) { const a = Math.PI * (i + 0.5) / q, e = 0.052, P0 = (t) => A(c - Math.cos(a) * X * 0.965 + Math.cos(t) * e, y + Math.sin(a) * R * 0.965 + Math.sin(t) * e, o + 0.022); for (let j = 0; j < 8; j++) bar(I, P0(j / 8 * TAU), P0((j + 1) / 8 * TAU), 0.012); } }
    // leaves: frame, bars with spear heads, hinges, lock box with a pull; the middle pair of a gate stands open
    const leaf = (P0, w, near) => { const M = near ? I : J, T = TR - 0.34; for (const h of near ? [0.1, 0.62, 1.12, 1.24, 1.86, 2.48, T] : [0.1, 1.18, T]) M.beam(P0(0, h), P0(w, h), 0.026, 1, h === 0.1 || h === T || !near ? 0.07 : 0.04); for (const q of [0.03, w - 0.03]) bar(M, P0(q, 0.05), P0(q, T + 0.03), 0.06); if (!near) return S.far.bars.quad(P0(0, 0.08), P0(w, 0.08), P0(w, T + 0.16), P0(0, T + 0.16), F.N(0.4, 0, 1), 1, [0, 0.13, w / 0.142, 0.13, w / 0.142, 5, 0, 5]);
      const k = Math.round(w / 0.142); for (let i = 1; i < k; i++) { const q = w * i / k; tube(I, P0(q, 0.08), P0(q, T + 0.1), 0.0115, 0.0115, 6); tube(I, P0(q, T + 0.1), P0(q, T + 0.14), 0.012, 0.024, 6); tube(I, P0(q, T + 0.14), P0(q, T + 0.25), 0.024, 0.001, 6); } for (const h of [0.35, 1.5, T - 0.2]) tube(I, P0(-0.03, h), P0(-0.03, h + 0.16), 0.028, 0.028, 8); };
    const w = (s1 - s0) / 2 - 0.13; for (const [s, k] of [[s0 + 0.12, 1], [s1 - 0.12, -1]]) { const L = open ? (q, h) => A(s + k * 0.12 * q / w, h, o - 0.05 - q) : (q, h) => A(s + k * q, h, o); if (open) { leaf(L, w, true); leaf(L, w, false); const p = L(w - 0.16, 1.02); I.box(p, 0.09, 0.3, 0.2, Math.atan2(F.n[0], -F.n[1])); } }
    if (!open) { for (const M of [I, J]) for (const q of [-0.05, 0.05]) bar(M, A(c + q, 0, o + 0.02), A(c + q, TR, o + 0.02), 0.06); const y = Math.atan2(F.n[0], -F.n[1]); I.box(A(c - 0.14, 1.0, o + 0.05), 0.2, 0.3, 0.09, y); tube(I, A(c - 0.14, 1.05, o + 0.14), A(c - 0.14, 1.25, o + 0.14), 0.012, 0.012, 6); for (const s of [s0 + 0.11, s1 - 0.11]) for (const h of [0.35, 1.5, 2.7]) tube(I, A(s, h, o + 0.04), A(s, h + 0.16, o + 0.04), 0.028, 0.028, 8); I.box(A(c, 0.0, o + 0.03), 0.04, 0.35, 0.04, y); }
  };
  const rail = (F, s0, s1, h, o, H = 1.02) => { const S = site(F); for (const y of [h + 0.08, h + H]) { tube(S.near.galv, F.P(s0, y, o), F.P(s1, y, o), 0.026, 0.026, 8); bar(S.far.galv, F.P(s0, y, o), F.P(s1, y, o), 0.05); } const n = Math.max(2, Math.round((s1 - s0) / 1.2)); for (let i = 0; i <= n; i++) { const s = s0 + 0.03 + (s1 - s0 - 0.06) * i / n; for (const M of [S.near.galv, S.far.galv]) bar(M, F.P(s, h, o), F.P(s, h + H, o), 0.045); S.near.galv.box(F.P(s, h, o), 0.13, 0.014, 0.13, Math.atan2(F.n[0], -F.n[1])); if (i < n) { const e = s0 + 0.03 + (s1 - s0 - 0.06) * (i + 1) / n; for (const [a, b, y, z] of [[s + 0.05, e - 0.05, h + 0.14, h + 0.14], [s + 0.05, e - 0.05, h + H - 0.06, h + H - 0.06], [s + 0.05, s + 0.05, h + 0.14, h + H - 0.06], [e - 0.05, e - 0.05, h + 0.14, h + H - 0.06]]) bar(S.near.galv, F.P(a, y, o), F.P(b, z, o), 0.022); } } mesh.quad(F.P(s0, h + 0.1, o), F.P(s1, h + 0.1, o), F.P(s1, h + H, o), F.P(s0, h + H, o), F.N(0, 0, 1), 1, [s0, 0, s1, 0, s1, H, s0, H].map((v) => v / 0.4)); };
  const band = (h0, h1, d) => [[0, h0], [d, h0 + 0.02], [d, h1 - 0.02], [0, h1]]; // projecting course
  const COPING = (h1, h0 = h1 - 0.62) => [[0, h0], [0.09, h0 + 0.03], [0.09, h1 - 0.03], [0.06, h1], [-SH - 0.05, h1 - 0.05], [-SH - 0.05, h1 - 0.3], [-SH, h1 - 0.32]];
  const plan = (F, s0, s1, o = 0) => [s0, s1].map((s) => { const p = F.P(s, 0, o); return [p[0], -p[2]]; });
  // ---- the inside of the wall and what holds people back; doors: [s0, s1] left open
  const HIGH = 12.55 - G0, lining = (F, holes, open) => { const i0 = (F.ia[0] - F.a[0]) * F.u[0] + (F.ia[1] - F.a[1]) * F.u[1], i1 = (F.ib[0] - F.a[0]) * F.u[0] + (F.ib[1] - F.a[1]) * F.u[1]; if (i1 - i0 < 0.02) return; const k = 1 / 2.4;
      const Fi = { ...F }; const n0 = room.u.length; face(room, Fi, i0, i1, -0.1, 1.25, holes, -THICK, [0.36, 0.34, 0.30], true); face(room, Fi, i0, i1, 1.25, HIGH, holes, -THICK, [0.33, 0.24, 0.16], true); for (let i = n0; i < room.u.length; i++) room.u[i] *= k;
      const at = (s, o) => { const p = F.P(s, 0, o); return [p[0], -p[2]]; }; if (!open) segs.push([F.a, F.b], [F.ia, F.ib]); else { const [a, b] = open; segs.push([F.a, at(a, 0)], [at(b, 0), F.b], [F.ia, at(a, -THICK)], [at(b, -THICK), F.ib], [at(a, 0), at(a, -THICK)], [at(b, 0), at(b, -THICK)]); doors.push({ a: at(a, 0), F, s: (a + b) / 2, w: (b - a) / 2 }); } };
  const E = O.E.map(frame);

  E.forEach((F, ei) => {
    const L = F.L, c = L / 2;
    if (F.k === 'hid') { segs.push([F.ia, F.ib]); return; }
    if (F.k === 'gate') {
      const H = 8.0, w = 2.9, R1 = [c - 3.42, c + 3.42, 0, 9.3], R2 = [c - 3.14, c + 3.14, 0, 8.42], d1 = 0.13, d2 = 0.27, hole = [c - w, c + w, 0, H], mid = F.bay === 2, j = 0.045, e = 0.03; pre.panel();
      face(pre, F, j, L - j, 0, COPE - 0.6, [grow(R1, e)], 0); for (const [a, b] of [[0, j], [L - j, L]]) face(pre, F, a, b, 0, COPE - 0.6, [], -0.1, 0.4); for (const [s, k] of [[j, -1], [L - j, 1]]) pre.quad(F.P(s, 0, 0), F.P(s, 0, -0.1), F.P(s, COPE - 0.6, -0.1), F.P(s, COPE - 0.6, 0), F.N(k, 0, 0), 0.8, [0, 0, 0.1, 0, 0.1, 12, 0, 12]);
      reveal(pre, F, R1, 0, -d1, 1, true, e); pre.panel(); face(pre, F, R1[0], R1[1], 0, R1[3], [grow(R2, e)], -d1); reveal(pre, F, R2, -d1, -d2, 1, true, e); pre.panel(); face(pre, F, R2[0], R2[1], 0, R2[3], [grow(hole, e)], -d2); reveal(pre, F, hole, -d2, -THICK, 1, true, e);
      slab(cope, F, c - w - 0.12, c + w + 0.12, H + 0.1, H + 0.24, -d2, -d2 + 0.09, 1, 0.02); // drip over the opening
      for (const [a, b] of [[j, R1[0]], [R1[1], L - j]]) { slab(pre, F, a, b, 0, 1.05, 0, 0.1, 1, 0.035, true); slab(pre, F, a, b, 0, 0.32, 0.1, 0.16, 1, 0.04); } for (const [a, b] of [[R1[0], c - w], [c + w, R1[1]]]) slab(pre, F, a, b, 0, 0.32, -d2, -0.03, 1, 0.03, true);
      grille(F, c - w, c + w, H, -0.62, mid); for (const k of [-1.45, 1.45]) lantern(F, c + k, 5.0, -2.5, 1.2); lining(F, [hole], mid ? [c - w + 0.12, c + w - 0.12] : null);
      for (const [k, q, col] of [[-1, -4.4, 0], [1, -4.4, 1], [0, -6.0, 0]]) banner(F, c + k * 1.9, q, HIGH - 1.4, 3.6, 1.25, col);
      if (mid) { const nm = NAME[F.gate]; word(dark, F, F.gate, c, 9.95, 0, { H: 0.98, depth: 0.05, bevel: 0.01 }); if (nm) word(dark, F, nm, c, 8.72, -d1, { H: 0.33, depth: 0.03, bevel: 0.005, track: 70 }); }
    } else if (F.k === 'block') {
      const a = 4, b = L - 4, w = 2.5, hole = [c - w, c + w, 2.8, 10.4]; face(brick, F, 0, L, 0, 14.7, [hole], 0); face(brick, F, a, b, 14.7, 16.0, [], 0); reveal(pre, F, hole, 0.02, -THICK, 0.95);
      for (const s of [c - w - 0.36, c + w]) slab(pre, F, s, s + 0.36, 2.5, 10.4, 0, 0.07); slab(pre, F, c - w - 0.5, c + w + 0.5, 10.4, 11.15, 0, 0.1); slab(pre, F, c - w - 0.5, c + w + 0.5, 2.5, 2.8, 0, 0.16); slab(pre, F, c - w, c + w, 6.2, 6.9, -THICK, -0.12); rail(F, c - w, c + w, 6.9, -0.3); rail(F, c - w, c + w, 2.8, -0.3);
      for (const s of [2, L - 2]) { slab(pre, F, s - 0.3, s + 0.3, 6.6, 12.6, 0, 0.09); slab(pre, F, s - 0.42, s + 0.42, 12.6, 13.0, 0, 0.16); slab(pre, F, s - 0.42, s + 0.42, 6.3, 6.6, 0, 0.14); }
      slab(pre, F, 0, L, 0, 1.0, 0, 0.08, 1, 0.035); slab(pre, F, 0, L, 0, 0.3, 0.08, 0.14, 1, 0.04); lining(F, [hole], null);
      // the parts above the neighbours: sides, back, roof and three stepped copings
      const D = 4.4, ends = (s0, s1, h0, h1) => { for (const [s, k] of [[s0, -1], [s1, 1]]) brick.quad(F.P(s, h0, 0), F.P(s, h0, -D), F.P(s, h1, -D), F.P(s, h1, 0), F.N(k, 0, 0), 1, [0, h0, D, h0, D, h1, 0, h1]); face(brick, F, s0, s1, h0, h1, [], -D, 1, true); };
      ends(0, L, 11.2, 14.7); ends(a, b, 14.7, 16.0); for (const [s0, s1, h] of [[0, a, 15.3], [b, L, 15.3], [a, b, 16.6]]) { const p = [plan(F, s0, s1)[0], plan(F, s0, s1)[1], plan(F, s1, s1, -D)[0], plan(F, s0, s0, -D)[0]]; sweep(cope, p, COPING(h), { closed: true }); conc.quad(F.P(s0, h - 0.4, 0), F.P(s1, h - 0.4, 0), F.P(s1, h - 0.4, -D), F.P(s0, h - 0.4, -D), up, 0.8); }
      mast(F, c, 11.4, 27);
    } else if (F.k === 'side' || F.k === 'nib') { const h = F.k === 'nib' ? COPE : F.L > 3 ? 14.7 : COPE; face(F.k === 'nib' ? pre : brick, F, 0, L, 0, h - 0.5, [], 0); if (L > 3) slab(pre, F, 0, L, 0, 1.0, 0, 0.08); lining(F, [], null); }
    else if (F.k === 'south') { face(brick, F, 0, L, 0, COPE - 0.6, [], 0); lining(F, [], null); }
    else if (F.k === 'flank') flank(F); else if (F.k === 'rockne') rockne(F);
  });
  // copings run through along whole stretches
  { let run = [], kind = null; const done = () => { if (run.length > 1) sweep(cope, run, kind === 'flank' || kind === 'south' ? [[0, COPE - 1.02], [0.07, COPE - 1.0], [0.07, COPE - 0.3], [0.13, COPE - 0.24], [0.13, COPE - 0.03], [0.1, COPE], [-SH - 0.05, COPE - 0.05], [-SH - 0.05, COPE - 0.3], [-SH, COPE - 0.32]] : COPING(COPE)); run = []; };
    for (const F of E) { const k = ['gate', 'flank', 'south'].includes(F.k) ? F.k : null; if (k !== kind || !k) { done(); kind = k; } if (k) { if (!run.length) run.push(F.a); run.push(F.b); } } done();
    for (const F of E) if (['gate', 'flank', 'south'].includes(F.k)) face(F.k === 'gate' ? conc : brick, F, 0, F.L, F.k === 'gate' ? DECK : 11.2, COPE - 0.3, [], -SH, 0.8, true); }

  function lantern(F, s, h, o, k, top = HIGH) { // hanging lamp in three drums, each with a dark rim; h: its lower end
    const S = site(F), A = (q) => F.P(s, h + q * k, o), cyl = (M, a, b, r0, r1 = r0, n = 14, col = 1) => tube(M, A(a), A(b), r0 * k, r1 * k, n, col), g = [0.36, 0.27, 0.165], tiers = [[0.12, 0.42, 0.17], [0.46, 0.80, 0.23], [0.84, 1.06, 0.17]];
    for (const [a, b, r] of tiers) { cyl(S.near.lamp, a, b, r, r, 16, g); for (const y of [a, b]) cyl(S.near.iron, y - 0.018, y + 0.018, r + 0.02, r + 0.02, 16); for (let i = 0; i < 8; i++) { const t = i / 8 * TAU, X = (q) => { const p = A(q); return [p[0] + Math.cos(t) * (r + 0.008) * k, p[1], p[2] + Math.sin(t) * (r + 0.008) * k]; }; bar(S.near.iron, X(a), X(b), 0.014); } } cyl(S.near.iron, 0.02, 0.1, 0.05, 0.16); cyl(S.near.iron, -0.05, 0.02, 0.012, 0.04, 8); cyl(S.near.iron, 1.08, 1.2, 0.19, 0.05); tube(S.near.iron, A(1.2), F.P(s, top, o), 0.014, 0.014, 6);
    for (const [a, b, r] of tiers) { cyl(S.far.lamp, a, b, r, r, 10, g); for (const y of [a, b]) cyl(S.far.iron, y - 0.025, y + 0.025, r + 0.02, r + 0.02, 10); } cyl(S.far.iron, -0.02, 0.1, 0.03, 0.17, 8); cyl(S.far.iron, 1.06, 1.2, 0.19, 0.05, 8); tube(S.far.iron, A(1.06), F.P(s, top, o), 0.02, 0.02, 4); }
  function banner(F, s, o, top, H, W, gold) { // dark cloth hung from a pole, as in a photograph of 2012: a few soft folds of unequal width, flat under the hem at the top and deeper towards the foot
    const n = lite ? 10 : 22, R = lite ? 2 : 6, a = gold ? [0.022, 0.032, 0.07] : [0.014, 0.025, 0.065], b = [0.24, 0.16, 0.04], f = s * 2.3 + o;
    const D = (x, t) => 0.075 * (0.12 + 0.88 * t ** 0.8) * (Math.sin(x * 2.9 + f + 0.8 * Math.sin(x * 1.9 + f * 1.7) + 0.6 * t) * 0.6 + Math.sin(x * 5.3 + f * 0.6 - 1.1 * t) * 0.16 * t + Math.sin(x * 1.3 + f) * 0.5), Y = (x, t) => top - H * t + 0.035 * t * Math.sin(x * 5.1 + f + 1.2), P = (x, t) => F.P(s + x * (1 - 0.035 * t), Y(x, t), o + D(x, t)), N = (x, t) => { const l = -(D(x + 0.01, t) - D(x - 0.01, t)) / 0.02; return F.N(l / Math.hypot(l, 1), 0, 1 / Math.hypot(l, 1)); };
    const rows = [0, 0.22 / H, ...Array.from({ length: R - 1 }, (_, i) => 0.22 / H + (1 - 0.44 / H) * (i + 1) / R), 1 - 0.22 / H, 1];
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) { const t = rows[j + 1], q = rows[j], x = W * (i / n - 0.5), y = W * ((i + 1) / n - 0.5), z = (x + y) / 2, k = (1 + 2.6 * D(z, t)) * (1 - 0.18 * t), c = (j === 0 || j === rows.length - 2 ? b : a).map((v) => v * k); cloth.soft(P(x, t), P(y, t), P(y, q), P(x, q), N(x, t), N(y, t), N(y, q), N(x, q), F.N(0, 0, 1), c); }
    tube(iron, F.P(s - W / 2 - 0.08, top, o), F.P(s + W / 2 + 0.08, top, o), 0.022, 0.022, 8); for (const k of [-1, 1]) tube(iron, F.P(s + k * W / 2, top, o), F.P(s + k * W / 2, top < 6 ? 6.25 : HIGH, o), 0.008, 0.008, 4); }
  function A0(F, s, h, o) { return F.P(s, h, o); }
  function flag([x, y, z], gold) { // flown on game days (a 2020s photograph shows one on such a mast); two plain colours, streaming east from the mast
    const L = 3.0, H = 1.8, n = lite ? 6 : 16, a = [0.014, 0.026, 0.075], b = [0.40, 0.26, 0.05], P = (u, v) => [x + 0.08 + u * L * 0.95, y - v * H - 0.35 * u * u, z + 0.16 * u * Math.sin(u * 7 + v * 0.9)], N = (u, v) => { const d = -(0.16 * Math.sin(u * 7 + v * 0.9) + 0.16 * u * 7 * Math.cos(u * 7 + v * 0.9)) / L, l = Math.hypot(d, 1); return [d / l, 0, 1 / l]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const u = i / n, w = (i + 1) / n, t = j / 2, q = (j + 1) / 2; cloths.soft(P(u, q), P(w, q), P(w, t), P(u, t), N(u, q), N(w, q), N(w, t), N(u, t), [0, 0, 1], (j === 0) === gold ? b : a, [u, q, w, q, w, t, u, t]); } }
  function mast(F, s, h0, h1, o = 0.62, back = 0, gold = false) { flag(A0(F, s, h1 - 0.25, o), gold); const A = (h, q = o) => F.P(s, h, q); tube(pole, A(h0 - 0.12), A(h1), 0.11, 0.05, 14); tube(pole, A(h1), A(h1 + 0.22), 0.1, 0.02, 10); // steel mast on the wall (photograph of 2012): a flat plate on the stone, a shoe under its foot and two clamps
    const q = Math.max(0.2, o - back + 0.16); slab(pole, F, s - 0.5, s + 0.5, h0 - 0.05, h0 + 2.05, back - 0.05, back + 0.07, 1.7, 0.02); slab(pole, F, s - 0.3, s + 0.3, h0 - 0.05, h0 + 0.12, back, back + q, 1.5, 0.02);
    for (const h of [0.95, 1.8]) slab(pole, F, s - 0.2, s + 0.2, h0 + h, h0 + h + 0.16, back, back + q, 1.3, 0.02); }

  function flank(F) { // five bays, counted off the photographed one: mesh rail in a flat opening, a narrow second gap, block infill below, all in a shallow panel between brick piers
    const n = 5, p = 7.05, e = 1.15, W = 4.24, w = 1.68, d = 0.11, L = F.L, first = F.a[0] > NORTH.x ? L - e - W : e, dir = F.a[0] > NORTH.x ? -1 : 1, zones = [], thru = [];
    for (let i = 0; i < n; i++) { const a = first + dir * i * p, c = a + W / 2; zones.push([a, a + W, 1.0, 11.7]); thru.push([c - w, c + w, 4.55, 4.95], [c - w, c + w, 5.6, 8.05]); }
    zones.sort((a, b) => a[0] - b[0]); face(brick, F, 0, L, 0, COPE - 1, zones, 0); slab(pre, F, 0, L, 0, 1.0, -0.4, 0.1, 1, 0.04); slab(pre, F, 0, L, 0, 0.26, 0.1, 0.16, 1, 0.04);
    for (const q of zones) { const c = (q[0] + q[1]) / 2, a = c - w, b = c + w, hole = [a, b, 1.0, 8.05]; reveal(brick, F, q, 0, -d); face(brick, F, q[0], q[1], 1.0, 11.75, [hole], -d); reveal(brick, F, hole, -d, -THICK);
      for (const [x, y] of [[q[0], c - 0.008], [c + 0.008, q[1]]]) slab(pre, F, x, y, 8.05, 9.3, -d, -0.02, 1, 0.018);
      face(infill, F, a, b, 1.0, 4.55, [], -0.3); for (const [x, y, g, h] of [[a, a + 0.09, 1.0, 4.37], [b - 0.09, b, 1.0, 4.37], [a, b, 4.37, 4.55]]) slab(pre, F, x, y, g, h, -0.32, -0.25, 0.92, 0.012); infill.quad(F.P(a, 4.55, -0.3), F.P(b, 4.55, -0.3), F.P(b, 4.55, -THICK), F.P(a, 4.55, -THICK), up); slab(pre, F, a, b, 4.95, 5.6, -THICK, -0.24); rail(F, a, b, 5.6, -0.27); }
    const cut = [0, ...zones.flatMap((q) => [q[0], q[1]]), L]; for (let i = 0; i < cut.length; i += 2) if (cut[i + 1] - cut[i] > 0.4) slab(pre, F, cut[i] + 0.01, cut[i + 1] - 0.01, 1.01, 1.87, 0, 0.035, 1, 0.014, true); // precast panel at the foot of each pier
    lining(F, thru, null);
  }

  function rockne(F) {
    const c = F.L / 2, W = 2.3, mids = [c - 8.13, c, c + 8.13], lo = mids.map((m) => [m - W, m + W, 0, 6.25]), hi = mids.map((m) => [m - W, m + W, 6.95, 10.1]), holes = [...lo, ...hi], xs = 8.1;
    face(pre, F, 0, F.L, 0, 12.3, holes.map((q) => grow(q, 0.03)), 0); for (const [a, b] of [[0, xs], [F.L - xs, F.L]]) face(pre, F, a, b, 12.3, 14.6, [], 0);
    lo.forEach((q, i) => { reveal(pre, F, q, 0, -THICK, 1, true, 0.03); grille(F, q[0], q[1], 6.25, -0.55, i === 1); }); hi.forEach((q) => { reveal(pre, F, q, 0, -THICK, 1, true, 0.03); rail(F, q[0], q[1], 6.95, -0.2); });
    lining(F, holes, [c - W + 0.12, c + W - 0.12]);
    for (const m of mids) slab(pre, F, m - W + 0.04, m + W - 0.04, 6.285, 6.915, 0, 0.045, 1, 0.015); word(dark, F, 'Knute Rockne Gate', c, 6.44, 0.045, { H: 0.34, W: 4.1, depth: 0.03, bevel: 0.005 });
    // paired pilasters, each with two steps, on a high plinth
    for (const [a, b] of [[0.12, 1.02], [1.12, 1.98], ...[-1, 1].flatMap((k) => [[c + k * 4.065 - 1.55, c + k * 4.065 - 0.12], [c + k * 4.065 + 0.12, c + k * 4.065 + 1.55]]), [F.L - 1.98, F.L - 1.12], [F.L - 1.02, F.L - 0.12]]) { slab(pre, F, a, b, 1.05, 10.2, 0, 0.17, 1, 0.022, true); slab(pre, F, a + 0.17, b - 0.17, 1.05, 10.05, 0.17, 0.34, 1, 0.022, true); }
    for (const [a, b] of [[0, c - 8.13 - W], [c - 8.13 + W, c - W], [c + W, c + 8.13 - W], [c + 8.13 + W, F.L]]) { slab(pre, F, a, b, 0, 1.05, 0, 0.44, 1, 0.035, true); slab(pre, F, a, b, 0, 0.28, 0.44, 0.5, 1, 0.04); }
    // side blocks above the flank roof
    const D = 8.5; for (const [a, b] of [[0, xs], [F.L - xs, F.L]]) { for (const [s, k] of [[a, -1], [b, 1]]) pre.quad(F.P(s, 11.2, 0), F.P(s, 11.2, -D), F.P(s, 14.6, -D), F.P(s, 14.6, 0), F.N(k, 0, 0), 1, [0, 11.2, D, 11.2, D, 14.6, 0, 14.6]); face(pre, F, a, b, 11.2, 14.6, [], -D, 1, true); const A = plan(F, a, b), C = plan(F, a, b, -D); sweep(cope, [A[0], A[1], C[1], C[0]], COPING(15.2), { closed: true }); conc.quad(F.P(a, 14.8, 0), F.P(b, 14.8, 0), F.P(b, 14.8, -D), F.P(a, 14.8, -D), up, 0.8); }
    face(pre, F, xs, F.L - xs, 12.3, COPE, [], 0); conc.quad(F.P(xs, COPE, 0.2), F.P(F.L - xs, COPE, 0.2), F.P(F.L - xs, COPE, -0.62), F.P(xs, COPE, -0.62), up, 1); face(pre, F, xs, F.L - xs, 11.2, COPE, [], -0.62, 0.8, true);
    // the curved fascia with the name of the university, its soffit and the two corbels
    const R = 11, n = lite ? 16 : 32, ob = (x) => 0.35 + 1.4 * Math.cos(Math.min(1, Math.abs(x) / R) * Math.PI / 2) ** 0.8, sx = Array.from({ length: n + 1 }, (_, i) => -R + 2 * R * i / n), path = sx.map((x) => plan(F, c + x, c + x, ob(x))[0]);
    sweep(pre, path, [[-0.42, 10.3], [-0.16, 10.3], [-0.16, 10.36], [-0.09, 10.36], [-0.09, 10.3], [-0.03, 10.3], [0, 10.34], [0, 12.56], [0.07, 12.6], [0.07, 12.86], [0.03, 12.92], [-0.5, 12.92]], { r: 0.02 }); // with a drip groove in the soffit
    for (let i = 0; i < n; i++) { const a = sx[i], b = sx[i + 1]; pre.quad(F.P(c + a, 10.3, 0), F.P(c + b, 10.3, 0), F.P(c + b, 10.3, ob(b) - 0.4), F.P(c + a, 10.3, ob(a) - 0.4), down, 0.75, [a, 0, b, 0, b, 1, a, 1]); pre.quad(F.P(c + a, 12.9, 0), F.P(c + b, 12.9, 0), F.P(c + b, 12.9, ob(b) - 0.4), F.P(c + a, 12.9, ob(a) - 0.4), up, 1); }
    for (const s of [-R, R]) pre.quad(F.P(c + s, 10.3, 0), F.P(c + s, 10.3, ob(s) - 0.1), F.P(c + s, 12.9, ob(s) + 0.1), F.P(c + s, 12.9, 0), F.N(Math.sign(s), 0, 0), 0.9);
    for (const k of [-1, 1]) { const s = c + k * 4.065, w = 0.32, Z = [[8.7, 0.32], [9.0, 0.34], [9.5, 0.55], [9.95, 1.0], [10.32, 1.45]]; for (let i = 0; i + 1 < Z.length; i++) { const [h0, o0] = Z[i], [h1, o1] = Z[i + 1]; pre.quad(F.P(s - w, h0, o0), F.P(s + w, h0, o0), F.P(s + w, h1, o1), F.P(s - w, h1, o1), F.N(0, -0.6, 1), 0.9); for (const q of [-1, 1]) pre.quad(F.P(s + q * w, h0, 0), F.P(s + q * w, h0, o0), F.P(s + q * w, h1, o1), F.P(s + q * w, h1, 0), F.N(q, 0, 0), 0.9); } }
    { const e = (x) => { const j = Math.max(0, Math.min(n - 1, Math.floor((x + R) / (2 * R) * n))), k = (x - sx[j]) / (sx[j + 1] - sx[j]); return ob(sx[j]) + (ob(sx[j + 1]) - ob(sx[j])) * k; }; letters(gold, 'UNIVERSITY OF NOTRE DAME', (x, y, z) => F.P(c + x, 11.12 + y, e(x) + z), { H: 0.66, W: 14.4, depth: 0.075, bevel: 0.014 }); } // on the chords of the fascia
    for (const k of [-1, 1]) mast(F, c + k * 8.5, 10.75, 29.5, 1.5, ob(8.5), k > 0);
    // upper floor behind the second row of openings, and lamps that hang in the gateways
    { const G = 5.6; room.quad(F.P(0.6, 6.95, -THICK), F.P(F.L - 0.6, 6.95, -THICK), F.P(F.L - 0.6, 6.95, -G), F.P(0.6, 6.95, -G), up, 0.32); room.quad(F.P(0.6, 6.25, -THICK), F.P(F.L - 0.6, 6.25, -THICK), F.P(F.L - 0.6, 6.25, -G), F.P(0.6, 6.25, -G), down, 0.42); room.quad(F.P(0.6, 6.25, -G), F.P(F.L - 0.6, 6.25, -G), F.P(F.L - 0.6, 6.95, -G), F.P(0.6, 6.95, -G), F.N(0, 0, -1), 0.4); rail(F, 0.6, F.L - 0.6, 6.95, -G);
      for (const m of mids) { lantern(F, m, 4.2, -2.2, 1.05, 6.25); for (const [k, q, g] of [[-1, -4.6, 0], [1, -4.6, 1]]) banner(F, m + k * 1.15, q, 5.75, 1.9, 1.2, g); for (const q of [-1.6, -2.9, -4.2, -5.5]) room.box(F.P(m, 5.93, q), 4.4, 0.32, 0.22, Math.atan2(F.u[1], F.u[0]), 0.2);
        for (const q of [-2.6, -5.0]) { tube(site(F).near.iron, F.P(m, 10.2, q), F.P(m, HIGH, q), 0.014, 0.014, 6); tube(site(F).near.lamp, F.P(m, 9.72, q), F.P(m, 9.78, q), 0.17, 0.17, 14, [0.36, 0.27, 0.165]); tube(site(F).near.iron, F.P(m, 9.78, q), F.P(m, 10.2, q), 0.21, 0.05, 14); } } }
  }

  // ---------------------------------------------------------------- upper concourse
  const rimQ = (t) => B.rim(t)[0], upper = B.rows.filter((R) => R.tier), bw = (t) => r(t, 16.3) + 2.5, tip = (t) => rimQ(t) + 0.5, K = (v) => () => v, LIT = [0.24, 0.20, 0.155];
  const arcs = OPEN.map(([a, b]) => [a * RAD, b * RAD]), cuts = (a, b, n = lite ? 160 : 288) => [...new Set([...steps(a, b, n), ...O.brk.filter((t) => t > a && t < b)])].sort((p, q) => p - q);
  const ring = (M, a, b, q0, h0, q1, h1, hint, c0, c1 = c0, n) => { const s = cuts(a, b, n), k = (c) => (typeof c === 'number' ? [c, c, c] : c); for (let i = 0; i + 1 < s.length; i++) { const A = s[i], Z = s[i + 1]; if (Z - A < 1e-6) continue; const m = (A + Z) / 2, R = q0(m), l = Math.hypot(q1(m) - q0(m), h1(m) - h0(m)); if (l < 0.01) continue; const nn = Array.isArray(hint) ? hint : [Math.cos(m) * hint, 0, -Math.sin(m) * hint], v0 = Array.isArray(hint) ? 0 : h0(m); M.quad(P(A, q0(A), h0(A)), P(Z, q0(Z), h0(Z)), P(Z, q1(Z), h1(Z)), P(A, q1(A), h1(A)), nn, [k(c0), k(c0), k(c1), k(c1)], [A * R, v0, Z * R, v0, Z * R, v0 + l, A * R, v0 + l]); } };
  const isGate = (t) => { const d = wrap(t) / RAD; return d < 60.2 || d > 120.3 && d < 141.7 || d > 219 && d < 240.2 || d > 300.6; }, edge = (t) => (isGate(t) ? O.parapet(t) : rimQ(t) + 1.0);
  // rows of the stand in pairs: stepped underside
  const st = []; for (let i = 0; i < upper.length; i += 1) st.push([upper[i].h, upper[i].h1]); const CAP = TOP - 0.55, under = (q, t) => { if (q >= r(t, 21.6)) return CAP; let h = st[0][0]; for (const [a] of st) if (r(t, a) <= q) h = a; return Math.min(CAP, h - 0.72); };
  for (const [a, b] of arcs) {
    ring(conc, a, b, bw, K(WALK), edge, K(WALK), up, [0.52, 0.5, 0.47], [0.95, 0.95, 0.95]);
    ring(lit, a, b, bw, K(WALK), bw, (t) => under(bw(t), t) + 0.3, 1, LIT.map((v) => v * 1.1), LIT.map((v) => v * 0.55));
    for (const [h0, h1] of st) { const u0 = (t) => Math.max(bw(t) - 0.3, r(t, h0)), u1 = (t) => Math.max(bw(t) - 0.3, h1 > 21.5 ? r(t, 21.6) : r(t, h1)), y = Math.min(CAP, h0 - 0.72); if (h1 < 16.6) continue; const f = Math.min(1, Math.max(0, (h0 - 16) / 5.5)), g = 0.36 + 0.3 * f; ring(conc, a, b, u0, K(y), u1, K(y), down, g, g * 1.05); if (y < CAP - 0.01) ring(conc, a, b, u1, K(y), u1, K(Math.min(CAP, h1 - 0.72)), 1, g * 1.15); }
    ring(conc, a, b, (t) => r(t, 21.6), K(CAP), tip, K(CAP), down, 0.62, 0.8);
    // rim band with a notch and a small post at every rib
    ring(conc, a, b, tip, K(CAP), tip, (t) => Math.min(23.55, B.rim(t)[1] - 0.25), 1, 0.92, 1);
    // edge where no gate wall stands in front: a solid parapet, and the roof over the flank below it
    { const s = cuts(a, b); let i0 = -1; for (let i = 0; i <= s.length - 1; i++) { const m = i + 1 < s.length ? (s[i] + s[i + 1]) / 2 : 0, on = i + 1 < s.length && !isGate(m); if (on && i0 < 0) i0 = i; if (!on && i0 >= 0) { const A = s[i0], Z = s[i], e = (t) => rimQ(t) + 1.0; ring(conc, A, Z, e, K(12.75), e, K(WALK + 1.1), 1, 0.85, 1); ring(conc, A, Z, (t) => e(t) - 0.2, K(WALK), (t) => e(t) - 0.2, K(WALK + 1.1), -1, 0.6, 0.8); ring(conc, A, Z, (t) => e(t) - 0.2, K(WALK + 1.1), e, K(WALK + 1.1), up, 1); ring(conc, A, Z, e, K(12.8), (t) => O.parapet(t), K(12.8), up, 0.7, 0.8); i0 = -1; } } }
    for (const [t, k] of [[a, -1], [b, 1]]) { const n = [Math.sin(t) * -k, 0, Math.cos(t) * -k].map((v) => v), q0 = bw(t) - 0.5, q1 = Math.max(edge(t), tip(t)) + 0.4; for (let i = 0; i < 4; i++) { const f = q0 + (q1 - q0) * i / 4, g = q0 + (q1 - q0) * (i + 1) / 4; brick.quad(P(t, f, WALK - 0.4), P(t, g, WALK - 0.4), P(t, g, 23.5), P(t, f, 23.5), [n[0], 0, -n[2]].map((v, i) => (i === 2 ? n[2] : v)), 0.8, [f, WALK, g, WALK, g, 23.5, f, 23.5]); } }
    // ribs: on the bay lines of the gates, evenly spaced between them, and two close to the axis of the north gate
    const T = []; for (const F of E) if (F.k === 'gate') { const t = wrap(Math.atan2(F.a[1] - cy, F.a[0] - cx)); if (t > a + 0.02 && t < b - 0.02) T.push(t); } T.sort((p, q) => p - q);
    const g0 = T[(T.length >> 1) - 1] + 0.0745, g1 = T[T.length >> 1], mid = (a + b) / 2, north = mid < Math.PI, fill = north ? [[g0, Math.PI / 2 - 0.0228], [Math.PI / 2 + 0.0228, g1]] : [[g0, g1]]; for (const [p, q] of fill) { const n = Math.max(1, Math.round((q - p) * 120 / 8.6)); for (let i = 0; i <= n; i++) if (!T.some((t) => Math.abs(t - (p + (q - p) * i / n)) < 0.03)) T.push(p + (q - p) * i / n); }
    for (const t of T) {
      const qt = tip(t), qc = rimQ(t) - 4.2, w = 0.275, S = (q, h, k) => { const p = P(t, q, h); return [p[0] - Math.sin(t) * k * w, h, p[2] - Math.cos(t) * k * w]; }, sd = (k) => [-Math.sin(t) * k, 0, -Math.cos(t) * k], out = [Math.cos(t), 0, -Math.sin(t)], n = lite ? 5 : 9;
      const X = (i) => { const x = i / n; return [qc + 0.35 + (qt - 0.02 - qc - 0.35) * x, 17.2 + 3.7 * Math.sin(x * Math.PI / 2) ** 0.85]; }, tan = (i) => { const [q0, h0] = X(Math.max(0, i - 1)), [q1, h1] = X(Math.min(n, i + 1)), l = Math.hypot(q1 - q0, h1 - h0); return [out[0] * (h1 - h0) / l, -(q1 - q0) / l, out[2] * (h1 - h0) / l]; };
      for (let i = 0; i < n; i++) { const [q0, h0] = X(i), [q1, h1] = X(i + 1), a0 = 0.62 + 0.25 * i / n, a1 = 0.62 + 0.25 * (i + 1) / n; for (const k of [-1, 1]) conc.quad(S(q0, h0, k), S(q1, h1, k), S(q1, under(q1, t) + 0.4, k), S(q0, under(q0, t) + 0.4, k), sd(k), [[a0, a0, a0], [a1, a1, a1], [a1 * 0.75, a1 * 0.75, a1 * 0.75], [a0 * 0.7, a0 * 0.7, a0 * 0.7]], [q0, h0, q1, h1, q1, h1 + 2, q0, h0 + 2]); conc.soft(S(q0, h0, -1), S(q0, h0, 1), S(q1, h1, 1), S(q1, h1, -1), tan(i), tan(i), tan(i + 1), tan(i + 1), [out[0], -1, out[2]], a0, [0, h0, 0.55, h0, 0.55, h1, 0, h1]); }
      // raker from the column back to the wall
      const qi = bw(t), hb = (q) => under(q, t) - 0.55; for (const k of [-1, 1]) conc.quad(S(qi, hb(qi), k), S(qc, hb(qc) - 0.2, k), S(qc, under(qc, t) + 0.4, k), S(qi, under(qi, t) + 0.4, k), sd(k), 0.42, [qi, 0, qc, 0, qc, 1, qi, 1]); conc.quad(S(qi, hb(qi), -1), S(qi, hb(qi), 1), S(qc, hb(qc) - 0.2, 1), S(qc, hb(qc) - 0.2, -1), down, 0.35);
      // column, arrises cut
      const hw = 0.35, cf = 0.06, C = [[hw - cf, hw], [hw, hw - cf], [hw, -hw + cf], [hw - cf, -hw], [-hw + cf, -hw], [-hw, -hw + cf], [-hw, hw - cf], [-hw + cf, hw]].map(([x, y]) => (h) => { const p = P(t, qc + x, h); return [p[0] - Math.sin(t) * y, h, p[2] - Math.cos(t) * y]; }), top = under(qc, t) + 0.3, mc = P(t, qc, 15); for (let i = 0; i < 8; i++) { const p = C[i], q = C[(i + 1) % 8], m = p(15).map((v, j) => (v + q(15)[j]) / 2 - mc[j]); conc.quad(p(WALK), q(WALK), q(top), p(top), [m[0], 0, m[2]], [0.62, 0.62, 0.62].map((v) => v + (i < 4 ? 0.12 : 0)), [i, WALK, i + 0.6, WALK, i + 0.6, top, i, top]); }
      // a small floodlight under the raker, looking out and down
      { const q = qc + 0.75, h = 17.0, y = t; conc.box(P(t, q - 0.1, h + 0.1), 0.1, 0.35, 0.1, y, 0.5); iron.box(P(t, q, h - 0.06), 0.24, 0.16, 0.34, y); const e = 0.13, Z = (a, b) => { const p = P(t, q + a * 0.09, h - 0.068); return [p[0] - Math.sin(t) * b * e, p[1], p[2] - Math.cos(t) * b * e]; }; lamp.quad(Z(-1, -1), Z(1, -1), Z(1, 1), Z(-1, 1), down, [0.8, 0.7, 0.5]); }
      // the notch: a dark slot and a post in it
      const ez = (k, o, h) => { const p = P(t, qt + o, h); return [p[0] - Math.sin(t) * k, h, p[2] - Math.cos(t) * k]; }, tp = Math.min(23.8, B.rim(t)[1]); conc.quad(ez(-0.2, 0.012, 22.3), ez(0.2, 0.012, 22.3), ez(0.2, 0.012, tp + 0.005), ez(-0.2, 0.012, tp + 0.005), out, 0.3); for (const k of [-0.27, 0.27]) conc.box([ez(k, 0.02, 0)[0], 22.2, ez(k, 0.02, 0)[2]], 0.3, tp - 22.2 + 0.1, 0.14, t, 0.95);
    }
    T.sort((p, q) => p - q);
    // on the deck between the ribs: lit stalls and doors in the back wall, lamps under the stand, people
    let seed = 77 + Math.round(a * 100); const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); for (let i = 0; i + 1 < T.length; i++) { const t = (T[i] + T[i + 1]) / 2, q = bw(t) + 0.03, half = (T[i + 1] - T[i]) / 2 * q - 0.6, Q = (s, h, d = 0) => { const p = P(t, q + d, h); return [p[0] - Math.sin(t) * s, h, p[2] - Math.cos(t) * s]; }, n = [Math.cos(t), 0, -Math.sin(t)], pl = (M, s0, s1, h0, h1, d, c) => M.quad(Q(s0, WALK + h0, d), Q(s1, WALK + h0, d), Q(s1, WALK + h1, d), Q(s0, WALK + h1, d), n, c); const door = B.vom.find((v) => v.l === 2 && Math.abs(v.t - t) * q < half + 0.6), v = rnd();
      if (half < 1.4) continue; const w = Math.min(2.6, half - 0.2);
      if (door || v < 0.3) for (const s of [-0.95, 0.95]) { pl(lit, s - 0.85, s + 0.85, 0, 2.3, 0.02, [0.10, 0.09, 0.08]); } else if (v < 0.78) { pl(lamp, -w, w, 1.1, 2.55, 0.02, [[0.16, 0.12, 0.07], [0.16, 0.12, 0.07], [0.34, 0.26, 0.15], [0.34, 0.26, 0.15]]); pl(lit, -w, w, 0, 1.05, 0.05, [0.2, 0.17, 0.13]); conc.box(Q(0, WALK + 1.02, 0.25), 0.55, 0.08, w * 2 + 0.3, t, 0.7); for (let k = 0; k < 4; k++) pl(lit, -w + k * w / 2 + 0.08, -w + (k + 1) * w / 2 - 0.08, 1.12, 1.5 + rnd() * 0.7, 0.04, [0.08 + rnd() * 0.2, 0.08, 0.06]); pl(lit, -w, w, 2.6, 3.0, 0.06, [0.05, 0.08, 0.17]); }
      for (const d of [2.2, 5.6]) { const h = under(q + d, t) - 0.12; for (const s of [-1, 1]) conc.box(Q(s * half * 0.5, h - 0.06, d), 0.24, 0.07, 1.5, t, 0.3); for (const s of [-1, 1]) lamp.quad(Q(s * half * 0.5 - 0.7, h - 0.065, d - 0.08), Q(s * half * 0.5 + 0.7, h - 0.065, d - 0.08), Q(s * half * 0.5 + 0.7, h - 0.065, d + 0.08), Q(s * half * 0.5 - 0.7, h - 0.065, d + 0.08), down, 1); }
      const m = Math.round(3 + rnd() * 6); for (let k = 0; k < m; k++) { const lean = rnd() < 0.4, d = lean ? edge(t) - q - 0.85 : 1.2 + rnd() * 6, s = (rnd() * 2 - 1) * half, p = Q(s, WALK, d), look = lean ? Math.atan2(n[0], n[2]) : rnd() * TAU; people.push([p[0], WALK, p[2], look + Math.PI * (lean ? 1 : 0), 0, 0, -1]); } }
  }
  // rim coping, over everything
  for (const [a, b] of arcs) { const s = steps(a, b, lite ? 120 : 240); sweep(conc, s.map((t) => { const p = P(t, tip(t), 0); return [p[0], -p[2]]; }), [[0, 23.5], [0.07, 23.53], [0.07, 23.78], [-0.6, 23.8]], { base: 0, r: 0.02 }); }
  return { pre, cope, cloth, pole, flags: cloths, brick, conc, infill, iron, galv, mesh, lit, lamp, gold, dark, room, segs, people, doors, sites: Object.values(SITES) };
}
