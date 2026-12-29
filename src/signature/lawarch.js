// Law School: the archway tower with the Commons over it and the links beside it, as photographs of both sides show them (looked at only, nothing of them is copied); width, heights of roofs and place: lidar (USGS 2017), line of the walk: OpenStreetMap.
// Read by proportion from the west side, against the tower's width: clear way 6.4 m, spring 4.1, crown 4.7, sill of the great window 6.2. One stone frame holds both. West: the word Logos in letters of our own; the word on the east side was not legible and is left out.
import { TER, baseOf } from '../terrain.js';
import { W } from '../geo.js';
import { GLOW } from './south.js';
import { DARK, robed } from './sash.js';
import { Face, LIME, LIME_D, U, arc, at, band, glaze, octagon, prism, shade, turn, win } from './eastparts.js';

export const V = -452.35, NEAR = 90.2, FAR = 102; // the middle of the way; both fronts of the tower
const N0 = -446.9, S0 = -457.8, HALF = 3.2, SPRING = 4.1, CROWN = 4.7, SILL = 6.2, HEAD = 8.1, APEX = 12.1, TOP = 20.9;
const SIDE = 1.22, A1 = N0 + 2.1, A2 = N0 + 6.95, A3 = N0 + 11.85, AS = S0 - 2.15, DEEP = 2.6; // middles of the small arches: north of the tower one open and two niches, south one open
const WARMTH = [0.50, 0.41, 0.29], PAVE = [0.30, 0.245, 0.20], CAP = [0.045, 0.043, 0.045];
// what the solid boxes of the plan give way to: u0, u1, v0, v1
export const lawCuts = () => [[80, 115, V - HALF, V + HALF], ...[A1, AS].map((v) => [80, 115, v - SIDE, v + SIDE]), ...[A2, A3].map((v) => [80, NEAR + DEEP, v - SIDE, v + SIDE])];
const small = (v) => ({ a: v - SIDE, b: v + SIDE, y0: -1.5, y1: 2.7, r: 1.9, pt: true }), light = (v, w, n) => win(v, w, 7.3, 9.75, { n, ny: [], ring: 0.24, z: 0.24 });
const NORTH = () => [light(A1, 0.75, 1), light(A2, 2.35, 3), light(A3, 2.35, 3), light(-430.1, 2.35, 3), light(-425.4, 1.5, 2), light(-422.0, 0.6, 1)], ARCADE = (west) => (west ? [A1, A2, A3] : [A1]).map(small);
// a wing's box less the ways through it. o: its four corners
export function lawBoxes(b, o) {
  const L = turn(-b.ax), P = turn(b.ax), q = o.map((p) => L(...p)), us = q.map((p) => p[0]), vs = q.map((p) => p[1]); let out = [[Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)]], hit = false;
  for (const [c0, c1, d0, d1] of lawCuts()) out = out.flatMap((r) => { const [u0, u1, v0, v1] = r; if (c1 <= u0 || c0 >= u1 || d1 <= v0 || d0 >= v1) return [r]; hit = true; return [[u0, u1, v0, d0], [u0, u1, d1, v1], [u0, c0, Math.max(v0, d0), Math.min(v1, d1)], [c1, u1, Math.max(v0, d0), Math.min(v1, d1)]].filter((k) => k[1] - k[0] > 0.05 && k[3] - k[2] > 0.05); });
  return hit ? out.map(([u0, u1, v0, v1]) => [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)]) : [o];
}

export function pier(F, gbs, a, c, steps, tint) { // a pier with sloping stone tops
  const T = gbs.whole || gbs.trim; for (const [o, y0, y1, up] of steps) { F.box(gbs.plain, a, c, 0, o, y0, y1, tint, true, false); F.box(T, a - 0.03, c + 0.03, 0, o + 0.05, y1 - 0.22, y1, LIME); F.box(gbs.fine || T, a - 0.02, c + 0.02, 0, o + 0.035, y1 - 0.62, y1 - 0.42, LIME); const q = (s, x, y) => F.P(s, x, y), A = a - 0.03, C = c + 0.03, O = o + 0.05; T.quad(q(A, O, y1), q(C, O, y1), q(C, 0, y1 + up), q(A, 0, y1 + up), ...U, LIME); T.tri(q(C, O, y1), q(C, 0, y1), q(C, 0, y1 + up), ...U.slice(0, 3), LIME_D); T.tri(q(A, 0, y1), q(A, O, y1), q(A, 0, y1 + up), ...U.slice(0, 3), LIME_D); }
}
// two stone legs that meet in steps, brick between them
// a rain pipe with its hopper head, collars and shoe
export function leader(F, gbs, s, y) {
  const D = gbs.detail || gbs.trim, f = gbs.fine || D; F.box(D, s - 0.05, s + 0.05, 0.03, 0.13, 0.25, y - 0.5, DARK); F.box(D, s - 0.15, s + 0.15, 0, 0.24, y - 0.5, y - 0.2, DARK); F.box(f, s - 0.1, s + 0.1, 0.02, 0.19, y - 0.62, y - 0.5, DARK); F.box(f, s - 0.04, s + 0.04, 0.06, 0.14, y - 0.2, y + 0.1, DARK); for (let h = 2.2; h < y - 1; h += 2.6) F.box(f, s - 0.1, s + 0.1, 0, 0.15, h - 0.04, h + 0.04, DARK); F.box(f, s - 0.06, s + 0.06, 0.05, 0.27, 0.12, 0.26, DARK);
}
// a plain carved rose: four petals round a boss
function rose(F, g, m, y, o, r) {
  const cone = (s, h, R, z, n) => { for (let i = 0; i < n; i++) { const [a, b] = [i, i + 1].map((k) => k / n * Math.PI * 2); g.tri(F.P(s + Math.cos(a) * R, o, h + Math.sin(a) * R), F.P(s + Math.cos(b) * R, o, h + Math.sin(b) * R), F.P(s, o + z, h), ...U.slice(0, 3), LIME); } };
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; cone(m + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.46, 0.055, 6); } cone(m, y, r * 0.26, 0.085, 6);
}
const gablet = (F, g, m, w, o, y, h) => { for (const [p, q, a, b] of [[0.62, 1, 0, 0.3], [0.44, 0.8, 0.3, 0.52], [0.2, 0.6, 0.52, 0.76]]) for (const e of [-1, 1]) F.box(g, ...[m + e * w * p / 2, m + e * w * q / 2].sort((i, j) => i - j), o - 0.02, o + 0.07, y + h * a, y + h * b, LIME); F.box(g, m - w * 0.17, m + w * 0.17, o - 0.02, o + 0.07, y + h * 0.7, y + h, LIME); };
const seg = (h, spring, crown) => { const r = crown - spring, R = (h * h + r * r) / (2 * r); return (x) => crown - R + Math.sqrt(R * R - x * x); }, LOW = seg(HALF, SPRING, CROWN);
const LOGOS = [[[0.5, 5.6, 0.5, 0.5], [0.5, 0.5, 3.4, 0.3], [0.5, 5.6, 1.8, 4.9]], ...['o', 'g', 'o', 's'].map((c) => (c === 's' ? [[0.4, 3.0, 1.7, 3.8], [0.4, 3.0, 2.6, 1.3], [2.6, 1.3, 1.5, 0.2], [1.5, 0.2, 0.3, 0.7]] : [[0.5, 0.7, 0.5, 3.1], [0.5, 3.1, 1.8, 3.9], [2.6, 3.4, 2.6, c === 'g' ? -1.2 : 0.8], [0.5, 0.7, 1.7, 0.1], ...(c === 'g' ? [[2.6, -1.2, 0.8, -1.5]] : [])]))];
function word(F, g, m, y, o, h) { const k = h / 6; let x = m - k * 9; for (const l of LOGOS) { for (const [a, b, c, d] of l) { const L = Math.hypot(c - a, d - b), n = [-(d - b) / L * 0.36, (c - a) / L * 0.36], q = (i, j, e) => F.P(x + (i + n[0] * e) * k, o, y + (j + n[1] * e) * k); g.quad(q(a, b, -1), q(c, d, -1), q(c, d, 1), q(a, b, 1), ...U, [0.1, 0.09, 0.08]); } x += k * (l === LOGOS[0] ? 4.1 : 3.6); } }

// one front of the tower: F runs along it, m its middle
function tower(F, gbs, m, tint, west) {
  const T = gbs.trim, D = gbs.detail || T, fine = gbs.fine || T, outer = { a: m - 4.02, b: m + 4.02, y0: -1.5, y1: HEAD, r: APEX + 0.8 - HEAD, pt: true }, N = 14;
  const niche = [-2.3, 0, 2.3].map((x) => ({ a: m + x - (x ? 0.36 : 0.42), b: m + x + (x ? 0.36 : 0.42), y0: 14.75, y1: x ? 16.7 : 17.0, r: x ? 0.6 : 0.75, pt: true }));
  F.wall(gbs.plain, 0, F.L, -1.5, TOP, [outer, ...niche], 0, tint, true);
  for (const [i, h] of niche.entries()) { const e = -0.32, c = arc(h, 8); F.flat(T, h.a, h.b, h.y0, h.y1, e, LIME_D); T.quad(F.P(h.a, 0, h.y0), F.P(h.a, e, h.y0), F.P(h.a, e, h.y1), F.P(h.a, 0, h.y1), ...U, LIME_D); T.quad(F.P(h.b, e, h.y0), F.P(h.b, 0, h.y0), F.P(h.b, 0, h.y1), F.P(h.b, e, h.y1), ...U, LIME_D);
    for (let k = 0; k < 8; k++) { const [a, b] = [c[k], c[k + 1]]; T.quad(F.P(a[0], e, h.y1), F.P(b[0], e, h.y1), F.P(b[0], e, b[1]), F.P(a[0], e, a[1]), ...U, LIME_D); T.quad(F.P(a[0], e, a[1]), F.P(b[0], e, b[1]), F.P(b[0], 0, b[1]), F.P(a[0], 0, a[1]), ...U, LIME_D); }
    band(F, T, h, 0.04, 0, 0.17, LIME, 8); F.flat(T, h.a - 0.17, h.a, h.y0, h.y1, 0.04, LIME); F.flat(T, h.b, h.b + 0.17, h.y0, h.y1, 0.04, LIME); F.box(T, h.a - 0.2, h.b + 0.2, -0.3, 0.08, h.y0 - 0.16, h.y0, LIME); if (i === 1) { F.box(T, m - 0.2, m + 0.2, -0.3, 0.12, h.y0, h.y0 + 0.5, LIME); robed(fine, F, m, -0.08, h.y0 + 0.5, 1.95, [0.62, 0.61, 0.58], 6); } }
  // the frame: mouldings from the wall down to the glass line, up both sides and round the point in one sweep
  const PROF = [[0, 0.05], [0.26, 0.05], [0.33, -0.12], [0.5, -0.12], [0.6, -0.34], [0.82, -0.5]], ring = PROF.map(([d, o]) => { const h = { a: outer.a + d, b: outer.b - d, y1: HEAD, r: outer.r - d * 0.96, pt: true }, c = arc(h, N); return [[h.a, -1.2], ...c, [h.b, -1.2]].map(([s, y]) => F.P(s, o, y)); });
  for (let k = 0; k + 1 < ring.length; k++) for (let i = 0; i < N + 2; i++) (gbs.whole || T).quad(ring[k + 1][i], ring[k + 1][i + 1], ring[k][i + 1], ring[k][i], ...U, k % 2 ? shade(LIME, 0.86) : LIME);
  // stone between the low arch and the sill, in seven panels
  const x = (i) => -HALF + HALF * 2 * i / N, o = -0.46; for (let i = 0; i < N; i++) { const [a, b] = [x(i), x(i + 1)], [p, q] = [LOW(a), LOW(b)]; T.quad(F.P(m + a, o, p), F.P(m + b, o, q), F.P(m + b, o, SILL), F.P(m + a, o, SILL), ...U, shade(LIME, 0.93)); T.quad(F.P(m + a, o + 0.14, p), F.P(m + b, o + 0.14, q), F.P(m + b, o + 0.14, q + 0.2), F.P(m + a, o + 0.14, p + 0.2), ...U, LIME); T.quad(F.P(m + a, o + 0.14, p + 0.2), F.P(m + b, o + 0.14, q + 0.2), F.P(m + b, o, q + 0.24), F.P(m + a, o, p + 0.24), ...U, LIME); T.quad(F.P(m + a, -1.0, p), F.P(m + b, -1.0, q), F.P(m + b, o + 0.14, q), F.P(m + a, o + 0.14, p), ...U, LIME_D); }
  for (let i = 0; i <= 7; i++) { const c = -HALF + HALF * 2 * i / 7, s = Math.max(-HALF + 0.05, Math.min(HALF - 0.05, c)); F.box(T, m + s - 0.05, m + s + 0.05, o, o + 0.06, LOW(s) + 0.2, SILL, LIME); } F.box(T, m - HALF, m + HALF, o, o + 0.07, SILL - 0.2, SILL - 0.1, LIME); F.flat(T, m - 0.4, m + 0.4, CROWN + 0.3, SILL - 0.26, o + 0.012, shade(LIME, 0.62)); if (west) word(F, fine, m, 5.3, o + 0.025, 0.3);
  F.box(T, m - HALF, m + HALF, -0.9, -0.3, SILL - 0.1, SILL + 0.08, LIME);
  for (const e of [-1, 1]) { const s = m + e * HALF; const q = [F.P(s, -0.5, -1), F.P(s, -1.0, -1), F.P(s, -1.0, SPRING), F.P(s, -0.5, SPRING)]; T.quad(...(e < 0 ? q : [q[1], q[0], q[3], q[2]]), ...U, LIME_D); }
  // the great window: seven lights cut by the arch, two bars, leading near by. No panes: one looks through the room to the window on the other side
  const h = { a: m - HALF, b: m + HALF, y1: HEAD, r: APEX - HEAD, pt: true }, z0 = -0.66, z1 = -0.44, G = [0.06, 0.06, 0.06];
  for (let i = 1; i < 7; i++) { const s = h.a + HALF * 2 * i / 7; F.box(gbs.whole || T, s - 0.075, s + 0.075, z0, z1, SILL, at(h, s), LIME); }
  for (const y of [8.15, 10.3]) { const w = y <= HEAD ? HALF : (() => { let k = HALF; while (k > 0 && at(h, m + k) < y) k -= 0.02; return k; })(); F.box(T, m - w, m + w, z0 + 0.03, z1 - 0.05, y - 0.06, y + 0.06, LIME); }
  for (let i = 0; i < 7; i++) for (const f of [0.34, 0.66]) { const s = h.a + HALF * 2 * (i + f) / 7; F.flat(fine, s - 0.008, s + 0.008, SILL, at(h, s), -0.55, G); } for (let y = SILL + 0.44; y < APEX - 0.3; y += 0.44) { let k = HALF; while (k > 0 && at(h, m + k) < y) k -= 0.03; F.flat(fine, m - k, m + k, y - 0.008, y + 0.008, -0.55, G); }
  // stone courses, carved squares (plain), battlements
  F.box(T, 1.6, F.L - 1.6, 0, 0.08, 13.55, 13.75, LIME); F.box(T, 1.2, F.L - 1.2, 0, 0.12, 18.75, 19.0, LIME); for (let i = -3; i <= 3; i++) F.box(D, m + i * 1.2 - 0.09, m + i * 1.2 + 0.09, 0, 0.17, 18.56, 18.76, LIME_D);
  for (const e of [-1, 1]) { const s = m + e * 3.3; F.box(T, s - 0.38, s + 0.38, 0, 0.05, 12.45, 13.21, LIME); F.box(D, s - 0.26, s + 0.26, 0.05, 0.075, 12.57, 13.09, LIME_D); rose(F, gbs.fine || D, s, 12.83, 0.076, 0.24); }
  for (const e of [-1, 1]) { // corner piers in steps, a stepped gablet and a lantern on each
    const c = m + e * (F.L / 2 - 0.62), w = 0.86, a = c - w, b = c + w; pier(F, gbs, a, b, [[0.78, -1.5, 7.0, 0.4], [0.52, 7.0, 9.5, 0.3], [0.4, 9.5, 13.9, 0.75]], tint); F.box(T, a - 0.04, b + 0.04, 0, 0.45, west ? 13.1 : 11.9, 13.7, LIME); if (!west) F.box(T, a - 0.05, b + 0.05, 0, 0.47, 12.75, 12.81, LIME_D); gablet(F, T, c, 1.72, 0.79, 5.65, 1.6); F.box(T, a - 0.05, b + 0.05, 0, 0.86, 1.15, 1.35, LIME); F.box(T, a - 0.04, b + 0.04, 0, 0.84, -1, 0.35, LIME_D);
    const l = c + e * 0.1; F.box(T, l - 0.13, l + 0.13, 0.86, 1.12, 3.15, 3.85, GLOW); F.box(T, l - 0.17, l + 0.17, 0.82, 1.16, 3.85, 3.97, DARK); F.box(T, l - 0.16, l + 0.16, 0.8, 1.15, 3.05, 3.15, DARK); for (const [i, j] of [[-1, 0.87], [1, 0.87], [-1, 1.11], [1, 1.11]]) F.box(fine, l + i * 0.13 - 0.02, l + i * 0.13 + 0.02, j - 0.02, j + 0.02, 3.15, 4.12, DARK); }
}
function battlement(F, gbs, tint) { // three broad teeth between the turrets, stone on top and in the gaps
  const a = 0.95, L = F.L - a * 2, gap = 0.7, w = (L - gap * 4) / 3; F.box(gbs.trim, a, a + L, -0.4, 0.06, TOP - 0.02, TOP + 0.1, LIME); for (let i = 0; i < 3; i++) { const s = a + gap + i * (w + gap); F.box(gbs.plain, s, s + w, -0.35, 0, TOP, TOP + 0.5, tint, true, false); F.box(gbs.trim, s - 0.05, s + w + 0.05, -0.4, 0.06, TOP + 0.5, TOP + 0.63, LIME); }
  const I = new Face(F.xy(F.L, -0.35), F.xy(0, -0.35)); I.flat(gbs.plain, 0, F.L, 19.2, TOP, 0, tint, true);
}
function crown(P, gbs, u, v, tint) { // an eight-sided turret with a cap of dark metal and an iron cross
  prism(P, gbs, octagon(u, v, 0.92), 13.6, 21.75, { tint, roof: false, cap: 0.16, courses: [18.75] }); const T = gbs.trim, fine = gbs.fine || T, R = [[0.98, 21.9], [1.02, 22.12], [0.9, 22.45], [0.55, 22.75], [0.1, 22.92], [0.05, 23.5]];
  for (let k = 0; k + 1 < R.length; k++) { const a = octagon(u, v, R[k][0]), b = octagon(u, v, R[k + 1][0]); for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; T.quad(W(P(...a[i]), R[k][1]), W(P(...a[j]), R[k][1]), W(P(...b[j]), R[k + 1][1]), W(P(...b[i]), R[k + 1][1]), ...U, CAP); } }
  for (let i = 0; i < 8; i++) { const a = octagon(u, v, 1.03), j = (i + 1) % 8, m = [(a[i][0] + a[j][0]) / 2, (a[i][1] + a[j][1]) / 2]; for (const q of [[a[i], a[j]], [a[j], a[i]]]) fine.tri(W(P(...q[0]), 22.12), W(P(...q[1]), 22.12), W(P(...m), 22.5), ...U.slice(0, 3), CAP); }
  const F = new Face(P(u, v + 1), P(u, v - 1)); F.box(T, 0.95, 1.05, -0.04, 0.04, 23.4, 24.45, CAP); F.box(T, 0.7, 1.3, -0.035, 0.035, 23.98, 24.08, CAP); F.box(fine, 0.88, 1.12, -0.12, 0.12, 23.3, 23.42, CAP);
}
// a low way through a link, or a niche of the depth d: brick sides, plain ceiling, paving
function lane(P, gbs, v, u0, u1, tint, floor, back) {
  const A = new Face(P(u0, v + SIDE), P(u1, v + SIDE)), B = new Face(P(u1, v - SIDE), P(u0, v - SIDE)); for (const F of [A, B]) F.flat(gbs.plain, 0, F.L, -1, 4.9, 0, shade(tint, 0.92), true); if (back) new Face(P(u1, v + SIDE), P(u1, v - SIDE)).flat(gbs.plain, 0, SIDE * 2, -1, 4.9, 0, shade(tint, 0.92), true);
  const q = (u, w, y) => W(P(u, w), y); gbs.trim.quad(q(u0, v + SIDE, 4.85), q(u1, v + SIDE, 4.85), q(u1, v - SIDE, 4.85), q(u0, v - SIDE, 4.85), ...U, WARMTH); pave(P, gbs, u0 - 0.2, u1 + (back ? 0 : 0.2), v - SIDE, v + SIDE, floor, 3);
}
function pave(P, gbs, u0, u1, v0, v1, floor, n) { for (let i = 0; i < n; i++) { const a = u0 + (u1 - u0) * i / n, c = u0 + (u1 - u0) * (i + 1) / n, y = (u) => Math.max(floor(u, v0), floor(u, (v0 + v1) / 2), floor(u, v1)) + 0.03; gbs.trim.quad(W(P(a, v0), y(a)), W(P(c, v0), y(c)), W(P(c, v1), y(c)), W(P(a, v1), y(a)), ...U, PAVE); } }

const bollards = [NEAR - 1.6, FAR + 1.6].flatMap((u) => [-1, 1].map((e) => [u, V + e * 3.0]));
export const archSolids = (b) => { const P = turn(b.ax), out = [], box = (u0, u1, v0, v1) => out.push([P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)]); for (const [a, c] of [[NEAR - 0.8, NEAR], [FAR, FAR + 0.8]]) for (const v of [N0 - 0.62, S0 + 0.62]) box(a, c, v - 0.86, v + 0.86); for (const [u, v] of bollards) box(u - 0.08, u + 0.08, v - 0.08, v + 0.08); for (const v of [A1 + 2.43, A2 + 2.45, A3 + 2.45]) box(NEAR - 0.5, NEAR + 0.1, v - 0.32, v + 0.32); return out; };

export function drawArch(b, gbs, tint) {
  const P = turn(b.ax), T = gbs.trim, fine = gbs.fine || T, base = baseOf(b), floor = (u, v) => TER.h(...P(u, v)) - base, w = new Face(P(NEAR, N0), P(NEAR, S0)), e = new Face(P(FAR, S0), P(FAR, N0)), m = w.L / 2; tower(w, gbs, m, tint, true); tower(e, gbs, m, tint, false);
  const n = new Face(P(FAR, N0), P(NEAR, N0)), s = new Face(P(NEAR, S0), P(FAR, S0)); for (const F of [n, s]) { F.flat(gbs.plain, 0, F.L, -1.5, TOP, 0, tint, true); F.box(T, 0, F.L, 0, 0.12, 18.75, 19.0, LIME); } for (const F of [w, e, n, s]) battlement(F, gbs, tint); for (const u of [NEAR + 0.6, FAR - 0.6]) for (const v of [N0 - 0.62, S0 + 0.62]) crown(P, gbs, u, v, tint);
  // the way: brick sides a little back from the stone, a low vault with three ribs, paving, a chandelier of four lanterns, bollards
  { const u0 = NEAR + 1, u1 = FAR - 1, h = HALF + 0.3, y = seg(h, SPRING - 0.05, CROWN + 0.05), q = (u, x, z) => W(P(u, V - x), z), K = 8; for (const [a, c] of [[P(u0, V + h), P(u1, V + h)], [P(u1, V - h), P(u0, V - h)]]) { const F = new Face(a, c); F.flat(gbs.plain, 0, F.L, -1, SPRING, 0, tint, true); F.box(T, 0, F.L, 0, 0.06, -1, 0.3, LIME_D); }
    for (const [u, d] of [[u0, 1], [u1, -1]]) for (const k of [-1, 1]) { const f = [q(u, k * HALF, -1), q(u, k * h, -1), q(u, k * h, SPRING + 0.1), q(u, k * HALF, SPRING + 0.1)]; T.quad(...(d * k > 0 ? [f[1], f[0], f[3], f[2]] : f), ...U, LIME_D); }
    for (let i = 0; i < K; i++) { const a = -h + 2 * h * i / K, c = -h + 2 * h * (i + 1) / K; T.quad(q(u0, a, y(a)), q(u1, a, y(a)), q(u1, c, y(c)), q(u0, c, y(c)), ...U, WARMTH); for (const g of [0.02, 0.35, 0.65, 0.98]) { const r = u0 + (u1 - u0) * g, z = 0.14; T.quad(q(r - z, a, y(a) - 0.12), q(r + z, a, y(a) - 0.12), q(r + z, c, y(c) - 0.12), q(r - z, c, y(c) - 0.12), ...U, LIME); T.quad(q(r - z, c, y(c) - 0.12), q(r - z, a, y(a) - 0.12), q(r - z, a, y(a)), q(r - z, c, y(c)), ...U, LIME_D); T.quad(q(r + z, a, y(a) - 0.12), q(r + z, c, y(c) - 0.12), q(r + z, c, y(c)), q(r + z, a, y(a)), ...U, LIME_D); } }
    pave(P, gbs, NEAR - 0.6, FAR + 0.6, V - HALF, V + HALF, floor, 6); const F = new Face(P((u0 + u1) / 2, V + 1), P((u0 + u1) / 2, V - 1)); F.box(T, 0.97, 1.03, -0.03, 0.03, 4.15, CROWN, DARK); F.box(T, 0.45, 1.55, -0.03, 0.03, 4.28, 4.34, DARK); for (const [x, o] of [[0.45, 0], [1.55, 0], [1, 0.5], [1, -0.5]]) { F.box(T, x - 0.09, x + 0.09, o - 0.09, o + 0.09, 3.85, 4.15, GLOW); F.box(fine, x - 0.11, x + 0.11, o - 0.11, o + 0.11, 4.15, 4.3, DARK); } F.box(fine, 0.98, 1.02, -0.5, 0.5, 4.28, 4.33, DARK);
    for (const [u, v] of bollards) { const B = new Face(P(u, v + 0.08), P(u, v - 0.08)), g = floor(u, v); B.box(T, 0, 0.16, -0.08, 0.08, g - 0.2, g + 1.0, DARK); } }
  // the Commons between the two windows: floor, walls, ceiling, a hanging lantern (assumed plain)
  { const a = NEAR + 0.9, c = FAR - 0.9, h = 4.5, q = (u, x, z) => W(P(u, V + x), z), y0 = SILL - 0.05, y1 = 13.3; T.quad(q(a, -h, y0), q(c, -h, y0), q(c, h, y0), q(a, h, y0), ...U, [0.24, 0.17, 0.11]); T.quad(q(a, h, y1), q(c, h, y1), q(c, -h, y1), q(a, -h, y1), ...U, WARMTH); T.quad(q(a, h, y0), q(c, h, y0), q(c, h, y1), q(a, h, y1), ...U, WARMTH); T.quad(q(c, -h, y0), q(a, -h, y0), q(a, -h, y1), q(c, -h, y1), ...U, WARMTH);
    for (const F of [new Face(P(a, S0), P(a, N0)), new Face(P(c, N0), P(c, S0))]) F.wall(T, m - h, m + h, y0, y1, [{ a: m - HALF - 0.05, b: m + HALF + 0.05, y0, y1: HEAD, r: APEX + 0.05 - HEAD, pt: true }], 0, WARMTH);
    const F = new Face(P((a + c) / 2, V + 1), P((a + c) / 2, V - 1)); F.box(T, 0.72, 1.28, -0.28, 0.28, 9.4, 10.6, GLOW); F.box(T, 0.66, 1.34, -0.34, 0.34, 10.6, 10.72, DARK); F.box(T, 0.98, 1.02, -0.02, 0.02, 10.7, y1, DARK); }
  // the links: windows, arcade, buttresses
  for (const west of [true, false]) { const F = west ? new Face(P(90.3, -420), P(90.3, -463)) : new Face(P(102.1, -463), P(102.1, -420)), at0 = west ? (v) => -420 - v : (v) => v + 463, on = (h) => { const p = at0(h.a), q = at0(h.b); return { ...h, a: Math.min(p, q), b: Math.max(p, q) }; }, wins = [...NORTH(), light(AS, 0.75, 1)].map(on), ways = [...ARCADE(west), small(AS)].map(on), all = [...wins, ...ways];
    for (const [p, q] of [[-446.9, -420.6], [west ? -461.4 : -461.8, -457.8]].map((e) => e.map(at0).sort((x, y) => x - y))) F.wall(gbs.plain, p, q, -1.5, 11.2, all.filter((h) => h.a > p && h.b < q), 0, tint, true);
    for (const g of wins) { glaze(F, gbs, g, 0); const k = g.k.n, l = (g.b - g.a) / k; for (let i = 0; i < k; i++) for (const e of [-1, 1]) { const C = [[0, 9.32], [0.2, 9.58], [0.5, 9.7]].map(([x, y]) => [g.a + l * (i + 0.5 + e * (0.5 - x)), y]); for (let n = 0; n < 2; n++) { const V = [[...C[n]], [...C[n + 1]], [C[n + 1][0], 9.75], [C[n][0], 9.75]].map(([x, y]) => F.P(x, -0.185, y)); (gbs.detail || T).quad(...(e < 0 ? V : [V[1], V[0], V[3], V[2]]), ...U, LIME); } } }
    for (const h of ways) { const T = gbs.whole || gbs.trim; band(F, T, h, 0.05, 0, 0.3, LIME, 10); for (const s of [h.a - 0.3, h.b]) F.box(T, s, s + 0.3, 0, 0.05, -1, h.y1, LIME); const c = arc(h, 10); for (let i = 0; i < 10; i++) T.quad(F.P(c[i][0], -0.4, c[i][1]), F.P(c[i + 1][0], -0.4, c[i + 1][1]), F.P(c[i + 1][0], 0.05, c[i + 1][1]), F.P(c[i][0], 0.05, c[i][1]), ...U, LIME_D); }
    { const s = at0(west ? -442.0 : -441.6); leader(F, gbs, s, 10.9); }
    if (west) for (const v of [A1 + 2.43, A2 + 2.45, A3 + 2.45, -427.7]) { const s = at0(v); pier(F, gbs, s - 0.32, s + 0.32, [[0.5, -1.5, 6.6, 0.35], [0.28, 6.6, 9.0, 0.4]], tint); gablet(F, gbs.detail || T, s, 0.7, 0.51, 4.7, 0.9); } }
  for (const v of [A1, AS]) lane(P, gbs, v, 90.35, 102.05, tint, floor); for (const v of [A2, A3]) lane(P, gbs, v, 90.35, NEAR + DEEP, tint, floor, true);
}
