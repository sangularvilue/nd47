// Long walls of the newer halls with their windows where the pictures have them, and the gate beside the Irish Athletic Center. Pages looked at (nothing of them is copied): tour.nd.edu/locations: stinson-remick-hall-of-engineering, mccourtney-hall, jordan-hall-of-science, irish-athletic-center.
// Assumed: windows hidden behind trees (Stinson-Remick's ground floor in part, Jordan's ground floor beside the porch), all depths. The gate's sign is an empty frame.
import { W } from '../geo.js';
import { Face, LIME, LIME_D, U, arc, band, block, glaze, shade, win } from './eastparts.js';

const face = (P, u0, v0, u1, v1) => new Face(P(u0, v0), P(u1, v1)), BAR = [0.075, 0.07, 0.06];
// a brick wall down to the ground with its windows and a stone foot
function wall(F, gbs, y1, holes, tint) { F.wall(gbs.plain, 0, F.L, -1.5, y1, holes, 0, tint, true); for (const h of holes) glaze(F, gbs, h, 0); F.box(gbs.trim, 0, F.L, 0, 0.07, -1.5, 0.45, LIME); }
// a brick strip against the wall that steps back under two stone slopes
function buttress(F, gbs, s, w, y, out, tint) { F.box(gbs.plain, s - w / 2, s + w / 2, 0, out, -1.5, y * 0.55, tint, true); F.box(gbs.plain, s - w / 2, s + w / 2, 0, out * 0.6, y * 0.55, y, tint, true); for (const [t, o0, o1, h] of [[y * 0.55, out * 0.55, out + 0.05, 0.45], [y, 0, out * 0.6 + 0.05, 0.5]]) { const a = s - w / 2 - 0.03, b = s + w / 2 + 0.03, p = (x, o, yy) => F.P(x, o, yy), T = gbs.trim; T.quad(p(a, o1, t), p(b, o1, t), p(b, o0, t + h), p(a, o0, t + h), ...U, LIME); T.tri(p(a, o0, t), p(a, o1, t), p(a, o0, t + h), ...U.slice(0, 3), LIME); T.tri(p(b, o1, t), p(b, o0, t), p(b, o0, t + h), ...U.slice(0, 3), LIME); F.flat(T, a, b, t - 0.12, t, o1, LIME); } }
// a small arched light laid on the wall
function light(F, gbs, m, w, y0, y1, r, o) { const h = { a: m - w / 2, b: m + w / 2, y0, y1, r }, k = 0.16, G = gbs.glass || gbs.units, T = gbs.trim, fan = (g, q, e, col) => { const c = arc(q); F.flat(g, q.a, q.b, q.y0, q.y1, e, col); for (let i = 0; i + 1 < c.length; i++) g.tri(F.P(m, e, q.y1), F.P(c[i + 1][0], e, c[i + 1][1]), F.P(c[i][0], e, c[i][1]), ...U.slice(0, 3), col); }; fan(T, { ...h, a: h.a - k, b: h.b + k, y0: y0 - k, r: r + k }, o + 0.03, LIME); fan(G, h, o + 0.05, [1, 1, 1]); }

// Stinson-Remick between gable and tower: three wide arched openings, glass over a stone panel over glass; single lights under the eave; a stone-framed bay beside the tower
export function stinson(P, gbs, tint) {
  const F = face(P, 123.3, -644, 123.3, -613.6), T = gbs.trim, S0 = 27, A = [5.4, 12.1, 18.8], holes = A.map((m) => win(m, 3.7, 0.8, 6.9, { r: 1.05, n: 4, ny: [1.9, 5.9], ring: 0.24, z: 0.4, frame: BAR, t: 0.07, w: 0.06 }));
  wall(F, gbs, 13.6, [...holes, ...[1.2, 4.4, 6.4, 11.1, 13.1, 17.8, 19.8, 24.4].map((s) => win(s, 0.95, 10.2, 12.2, { n: 1, ny: [11.6], ring: 0.18 })), ...[1.2, 24.4].map((s) => win(s, 0.7, 4.9, 6.9, { n: 1, ring: 0.18 }))], tint);
  for (const m of A) { F.box(T, m - 1.85, m + 1.85, -0.36, -0.12, 3.1, 5.5, LIME); for (let i = 0; i < 4; i++) F.box(gbs.detail || T, m - 1.72 + i * 0.88, m - 0.92 + i * 0.88, -0.12, -0.08, 3.35, 5.25, shade(LIME, 1.06)); }
  for (const s of [2.7, 8.75, 15.45, 22.2]) buttress(F, gbs, s, 0.62, 8.6, 0.5, tint);
  face(P, 125.4, -644.5, 125.4, -643.98).flat(gbs.plain, 0, 0.52, -1.5, 14.7, 0, tint, true); // the corner between the gable and this wall
  block(F, gbs, S0, F.L, -0.6, 0.45, -1.5, 15.9, [[1.2, 3.4], [5.2, 8.4], [10.6, 13.6]].map(([a, b]) => win((S0 + F.L) / 2, 1.7, a, b, { n: 2, ny: [b - 0.9], ring: 0.42 })), { tint, cap: 0.3 });
}
// the tower's front: tracery panels in stone over the tall window, small pendants under it, a plain name plate
export function stinsonTower(F, gbs, m) {
  const T = gbs.trim, D = gbs.detail || T; F.box(T, m - 2.4, m + 2.4, 0, 0.14, 15.2, 16.8, LIME);
  for (const s of [-1.4, 0, 1.4]) { F.flat(D, m + s - 0.6, m + s + 0.6, 15.4, 16.6, 0.15, LIME_D); for (const [x, y] of [[0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]]) { const n = 10, c = (i, r) => F.P(m + s + x + Math.cos(i / n * 6.2832) * r, 0.18, 16 + y + Math.sin(i / n * 6.2832) * r); for (let i = 0; i < n; i++) D.quad(c(i, 0.22), c(i + 1, 0.22), c(i + 1, 0.3), c(i, 0.3), ...U, LIME); } }
  for (const s of [-2.1, -0.7, 0.7, 2.1]) F.box(T, m + s - 0.13, m + s + 0.13, 0, 0.14, Math.abs(s) > 1 ? 8 : 7.7, 9.1, LIME); F.box(T, m - 1.3, m + 1.3, 0, 0.06, 6.95, 7.5, LIME);
  for (const s of [-1, 1]) { const c = m + s * 3.35; F.box(T, c - 0.2, c + 0.2, 0, 0.22, 5, 10.3, LIME); F.box(T, c - 0.12, c + 0.12, 0, 0.13, 10.3, 11, LIME); }
}
// McCourtney's long north wing: seven bays, a pair of lights on each floor, stone between the upper two, a buttress between the bays
export function mccourtney(P, gbs, tint) {
  const F = face(P, 593, 28.2, 593, -17.6), n = 7, p = F.L / n, T = gbs.trim, pairs = (y0, y1) => Array.from({ length: n }, (_, i) => p * (i + 0.5)).flatMap((c) => [-0.85, 0.85].map((e) => win(c + e, 1.25, y0, y1, { n: 2, ny: [y1 - 0.75], ring: 0.17, w: 0.07, t: 0.08 })));
  wall(F, gbs, 14.8, [...pairs(1, 3.1), ...pairs(5.3, 7.5), ...pairs(10.3, 12.7)], tint);
  for (let i = 0; i < n; i++) { const c = p * (i + 0.5); F.box(T, c - 1.66, c + 1.66, 0, 0.045, 7.7, 10.1, LIME); for (const e of [-0.85, 0.85]) F.box(gbs.detail || T, c + e - 0.55, c + e + 0.55, 0.045, 0.075, 7.95, 9.85, shade(LIME, 1.05)); F.flat(T, c - 0.06, c + 0.06, 10.1, 12.9, 0.05, LIME); }
  for (let i = 0; i <= n; i++) buttress(F, gbs, Math.min(F.L - 0.4, Math.max(0.4, i * p)), 0.75, 9.4, 0.55, tint);
}
// the brick end of that wing, under the cut-off ridge the lidar shows, with a stone coping
export function wingEnd(P, gbs, tint) {
  const F = face(P, 593, -17.6, 617.6, -17.6), L = F.L, y0 = 14.5, y1 = 19.75, e = 5.1, uv = (s, y) => [s / 1.6, y / 1.6], o = 0.02; gbs.plain.quad(F.P(0, o, y0), F.P(L, o, y0), F.P(L - e, o, y1), F.P(e, o, y1), uv(0, y0), uv(L, y0), uv(L - e, y1), uv(e, y1), tint);
  const T = gbs.trim, t = 0.3; for (const [a, ya, b, yb] of [[-0.15, 14.55, e, y1], [e, y1, L - e, y1], [L - e, y1, L + 0.15, 14.55]]) { const q = (s, k, y) => F.P(s, k, y); T.quad(q(a, 0.14, ya), q(b, 0.14, yb), q(b, 0.14, yb + t), q(a, 0.14, ya + t), ...U, LIME); T.quad(q(a, 0.14, ya + t), q(b, 0.14, yb + t), q(b, -0.4, yb + t), q(a, -0.4, ya + t), ...U, LIME); T.quad(q(b, -0.4, yb), q(a, -0.4, ya), q(a, -0.4, ya + t), q(b, -0.4, yb + t), ...U, LIME); }
}
// the front of its porch above the arch is all stone
export function mccourtneyPorch(F, gbs, holes) { F.wall(gbs.trim, 0.05, F.L - 0.05, 8.6, 14.7, holes, 0.27, shade(LIME, 0.98)); for (const s of [3.1, 6.1]) F.flat(gbs.detail || gbs.trim, s - 0.02, s + 0.02, 8.6, 14.7, 0.275, LIME_D); F.box(gbs.trim, 0, F.L, 0.2, 0.36, 13.2, 13.4, LIME); }

// Jordan's south wall on both sides of the tower: mullioned pairs and single lights as they come, pointed arches at the ground to the west
export function jordan(P, gbs, tint) {
  const L = face(P, 573.4, -317.4, 594, -317.4), R = face(P, 602.5, -317.4, 621.3, -317.4), top = [10.3, 12.6], mid = [5.4, 7.7], low = [0.9, 3.2], q = (s, w, [a, b]) => win(s, w, a, b, { n: Math.round(w / 0.75), ny: [b - 0.7], ring: 0.19, w: 0.08, t: 0.08 });
  wall(L, gbs, 13.6, [...[2.7, 7.4, 13, 17.5].map((s) => q(s, 1.5, top)), q(1.6, 0.75, mid), q(4, 0.75, mid), q(7.4, 1.5, mid), q(11.8, 0.75, mid), q(14.2, 0.75, mid), ...[7.4, 13].map((s) => win(s, 2.6, 0.5, 1.7, { r: 1.7, pt: true, n: 4, ny: [], ring: 0.3, z: 0.35, frame: BAR, t: 0.07, w: 0.06 }))], tint);
  wall(R, gbs, 13.6, [q(0.9, 0.6, [10.6, 12]), q(2.5, 0.6, [11.2, 12.6]), q(6.4, 1.5, top), q(12, 1.5, top), q(16.2, 0.75, top), q(6.4, 2.25, mid), q(12, 2.25, mid), q(16.2, 0.75, mid), q(6.4, 2.25, low), q(12, 2.25, low), q(16.2, 0.75, low)], tint);
}
// a small pointed dormer in dark copper with one arched light, on the slope over the south wall (eave 13.6, 6.6 m of rise on 5.9)
export function gabledDormer(P, gbs, u) {
  const F = face(P, u - 0.7, -315.6, u + 0.7, -315.6), T = gbs.trim, CU = [0.085, 0.052, 0.036], m = 0.7, e = 17, pk = 18.4, back = (y) => 1.8 - (y - 13.6) / 6.6 * 5.9, q = (s, o, y) => F.P(s, o, y), be = back(e), bp = back(pk);
  T.quad(q(0, 0, 15.4), q(1.4, 0, 15.4), q(1.4, 0, e), q(0, 0, e), ...U, CU); T.tri(q(0, 0, e), q(1.4, 0, e), q(m, 0, pk), ...U.slice(0, 3), CU);
  T.quad(q(0, be, 15.4), q(0, 0, 15.4), q(0, 0, e), q(0, be, e), ...U, CU); T.quad(q(1.4, 0, 15.4), q(1.4, be, 15.4), q(1.4, be, e), q(1.4, 0, e), ...U, CU);
  for (const k of [-1, 1]) { const x = m + k * 0.92, y = e - 0.44, bx = back(y), v = [q(x, 0.2, y), q(m, 0.2, pk + 0.06), q(m, bp, pk + 0.06), q(x, bx, y)], f = [q(x, 0.2, y - 0.14), q(m, 0.2, pk - 0.08), q(m, 0.2, pk + 0.06), q(x, 0.2, y)]; T.quad(...(k < 0 ? [v[0], v[1], v[2], v[3]] : [v[1], v[0], v[3], v[2]]), ...U, shade(CU, 1.2)); T.quad(...(k < 0 ? f : [f[1], f[0], f[3], f[2]]), ...U, shade(CU, 1.4)); }
  light(F, gbs, m, 0.56, 15.75, 16.85, 0.42, 0);
}
export const jordanGable = (L) => [1.1, 5.4, 10.3].flatMap((y) => [[2.3, 1.5], [L * 0.51, 0.75], [L - 2.3, 1.5]].map(([s, w]) => win(s, w, y, y + 2.3, { n: w > 1 ? 2 : 1, ny: [y + 1.6], ring: 0.19 })));
export function jordanHead(F, gbs) { const m = F.L / 2; F.box(gbs.trim, 0.2, F.L - 0.2, 0.2, 0.3, 13.5, 13.75, LIME); F.box(gbs.trim, m - 2.6, m + 2.6, 0.2, 0.28, 17.2, 17.35, LIME); for (const s of [-0.75, 0.75]) light(F, gbs, m + s, 0.62, 14.5, 16.1, 0.31, 0.22); const d = (r, o, c) => gbs.trim.quad(F.P(m, o, 18.2 - r), F.P(m + r, o, 18.2), F.P(m, o, 18.2 + r), F.P(m - r, o, 18.2), ...U, c); d(0.5, 0.25, LIME); d(0.3, 0.27, LIME_D); }

// The gate to the practice fields at the north-east corner of the Irish Athletic Center: two brick piers with stone caps, two black leaves with spikes, an arched blue-grey frame over them, left empty
export const GATE = { x0: 876.2, x1: 883.4, y: -402.4, h: 0.55 };
export function gate(gbs, tint) {
  const F = new Face([GATE.x1, GATE.y], [GATE.x0, GATE.y]), L = F.L, T = gbs.trim, D = gbs.detail || T, K = [0.012, 0.012, 0.013], FR = [0.045, 0.062, 0.088], w = 1.1;
  for (const s of [0, L - w]) { F.box(gbs.plain, s, s + w, -0.55, 0.55, -1.5, 2.75, tint, true); F.box(gbs.plain, s, s + w, -0.55, -0.549, -1.5, 2.75, tint, true); F.box(T, s - 0.04, s + w + 0.04, -0.6, 0.6, -1.5, 0.3, LIME); F.box(T, s - 0.08, s + w + 0.08, -0.63, 0.63, 2.75, 2.93, LIME); F.box(T, s - 0.02, s + w + 0.02, -0.57, 0.57, 2.93, 3.0, LIME); }
  { const B = new Face([GATE.x0, GATE.y], [GATE.x1, GATE.y]); for (const s of [0, L - w]) B.flat(gbs.plain, s, s + w, -1.5, 2.75, 0.55, tint, true); // the piers from inside
    for (const G of [F, B]) { const a = w + 0.03, b = L - w - 0.03, m = L / 2; for (const [p, q] of [[a, m - 0.04], [m + 0.04, b]]) { G.flat(T, p, q, 0.1, 2.15, 0.02, K); G.box(T, p, q, 0.02, 0.06, 0.1, 0.17, K); G.box(T, p, q, 0.02, 0.06, 1.98, 2.05, K); G.box(T, p, p + 0.07, 0.02, 0.07, 0.1, 2.3, K); G.box(T, q - 0.07, q, 0.02, 0.07, 0.1, 2.3, K); const n = Math.round((q - p) / 0.14); for (let i = 1; i < n; i++) { const s = p + (q - p) * i / n; G.box(D, s - 0.012, s + 0.012, 0.0, 0.035, 0.17, 2.36, K); D.tri(G.P(s - 0.028, 0.012, 2.36), G.P(s + 0.028, 0.012, 2.36), G.P(s, 0.012, 2.5), ...U.slice(0, 3), K); } } }
    // the frame: posts on the piers, two rails that rise a little to the middle, thin wires between them
    const p0 = 0.75, p1 = L - 0.75, arch = (s) => 0.42 * (1 - (2 * (s - p0) / (p1 - p0) - 1) ** 2), n = 14; for (const G of [F, B]) { for (const s of [p0, p1]) G.box(T, s - 0.05, s + 0.05, -0.05, 0.05, 3.0, 4.35, FR); for (const [y, t] of [[3.3, 0.09], [4.1, 0.09], [3.6, 0.012], [3.85, 0.012]]) for (let i = 0; i < n; i++) { const s0 = p0 + (p1 - p0) * i / n, s1 = p0 + (p1 - p0) * (i + 1) / n, y0 = y + arch(s0), y1 = y + arch(s1), g = t > 0.05 ? T : D; g.quad(G.P(s0, 0.045, y0), G.P(s1, 0.045, y1), G.P(s1, 0.045, y1 + t), G.P(s0, 0.045, y0 + t), ...U, FR); if (t > 0.05) { g.quad(G.P(s0, 0.045, y0 + t), G.P(s1, 0.045, y1 + t), G.P(s1, 0, y1 + t), G.P(s0, 0, y0 + t), ...U, FR); g.quad(G.P(s0, 0, y0), G.P(s1, 0, y1), G.P(s1, 0.045, y1), G.P(s0, 0.045, y0), ...U, FR); } } for (let i = 1; i < 24; i++) { const s = p0 + (p1 - p0) * i / 24, a = arch(s); G.flat(D, s - 0.006, s + 0.006, 3.35 + a, 4.12 + a, 0.02, FR); } } }
}
export const gateSolid = [[GATE.x0, GATE.y - GATE.h], [GATE.x1, GATE.y - GATE.h], [GATE.x1, GATE.y + GATE.h], [GATE.x0, GATE.y + GATE.h]];
