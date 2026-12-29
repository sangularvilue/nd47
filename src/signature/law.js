// Law School (Biolchini Hall and Eck Hall of Law), north-west part. Page looked at (nothing of it is copied): tour.nd.edu law-school, seen from the lawn in the north-west.
// Roofs, the entrance bay, the square tower with the thin lantern on its corner and the low porch: lidar (USGS 2017), the walk to the entrance: OpenStreetMap. Fronts the picture does not show keep the windows of the other halls.
import { brickTint } from '../halls.js';
import { leaf, sill } from './hardware.js';
import { TER, baseOf } from '../terrain.js';
import { CONC, lantern } from './south.js';
import { heads, leaf as knot } from './southquad.js';
import { DARK, lean } from './sash.js';
import { Face, LIME, LIME_D, U, arc, band, glaze, lite, merlons, octagon, pane, prism, shade, stoneBay, turn, win } from './eastparts.js';
import { W } from '../geo.js';
import { archSolids, drawArch, pier } from './lawarch.js';
import { drawEck, eckPlan, prepareEck } from './eck.js';

export const LAWSCHOOL = 76245805;
const X = 69.1, OUT = -345.9, NORTH = -348.8, WEST = 61.8, END = 58.6, DOOR = 0.9, TREAD = 0.32, OAK = [0.15, 0.05, 0.03];
const low = (u, w = 2.4) => win(u, w, 1.45, 3.7, { n: Math.round(w / 0.6), ring: 0.2, z: 0.2, r: 0.35 }), mid = (u, w = 1.5) => win(u, w, 6.1, 8.5, { n: 2, ring: 0.18, z: 0.2 }), top = (u) => win(u, 0.8, 9.9, 12.0, { n: 1, ring: 0.18, z: 0.2 });
const COLS = [92.4, 88.1, 83.8, 79.5, 75.4], BAYS = [-361.0, -365.8, -370.6, -375.4, -380.2]; // assumed spacing of the front left of the entrance; five bays of the west side
// walls no picture shows (east range, courts): paired lights in three rows, one every 4.4 m (assumed), in the same brick as the rest
function rest([x0, y0, x1, y1, z0, z1]) {
  const L = Math.hypot(x1 - x0, y1 - y0); if (L < 3.4 || z1 < 10.5 || z0 > 8.5) return null; const n = Math.max(1, Math.round((L - 1) / 4.4)), out = [];
  for (let i = 0; i < n; i++) for (const [p, q] of [[1.45, 3.6], [5.7, 7.9], [9.5, 11.6]]) if (p > z0 + 0.4 && q < z1 - 0.3) out.push(win(L * (i + 0.5) / n, 1.4, p, q, { n: 2, ring: 0.2, z: 0.2 })); return out.length ? out : null;
}
const sameHoles = (p, r) => p && p !== 'own' && p.holes?.length === r.length && p.holes.every((h, i) => h[0] === r[i].a && h[1] === r[i].y0);
const fronts = (b) => { const P = turn(b.ax); return { N: [new Face(P(100, NORTH), P(50, NORTH)), (u) => 100 - u], E: [new Face(P(100, OUT), P(50, OUT)), (u) => 100 - u], G: [new Face(P(END, -340), P(END, -400)), (v) => -340 - v], S: [new Face(P(WEST, -340), P(WEST, -400)), (v) => -340 - v] }; };
const holes = (hs, at) => hs.map((h) => { const m = (h.a + h.b) / 2, w = (h.b - h.a) / 2, s = at(m); return [s - w, h.y0, s + w, h.y1 + (h.r || 0)]; });
const front = () => [...COLS.flatMap((u) => [low(u), mid(u), top(u)]), low(61.7, 2.7), mid(61.7), top(61.7)], hall = () => BAYS.flatMap((v) => [win(v, 1.7, 5.4, 11.2, { n: 2, ny: [7.3, 9.3], ring: 0.22, z: 0.22 }), win(v, 1.1, 1.0, 2.9, { n: 2, r: 0.8, pt: true, ring: 0.2, z: 0.2 })]), end = () => [-351.2, -356.6].map((v) => win(v, 0.75, 1.5, 3.0, { n: 1, r: 0.55, pt: true, ring: 0.18, z: 0.2 }));

export function prepareLaw(data) {
  const b = data.buildings.find((q) => q.id === LAWSCHOOL); if (!b?.w || !b.m.some((m) => m[6] === 0 && m[5] > 18 && m[5] < 20)) return; b.law = true; const L = turn(-b.ax), near = (a, c) => Math.abs(a - c) < 0.15; b.tint = brickTint(LAWSCHOOL);
  b.plan = (w) => {
    const p = L(w[0], w[1]), q = L(w[2], w[3]), v = near(p[1], q[1]) ? p[1] : null, u = near(p[0], q[0]) ? p[0] : null, d = Math.sign(v === null ? q[1] - p[1] : q[0] - p[0]), o = v === null ? p[1] : p[0], at = (m) => (m - o) * d, [a, c] = [o, v === null ? q[1] : q[0]].sort((m, n) => m - n), of = (hs) => holes(hs.filter((h) => h.a > a && h.b < c), at);
    if (u !== null && a > -462.5 && c < -420 && (near(u, 90.3) || near(u, 102.1) || near(u, 90.2) || near(u, 102)) && Math.min(Math.abs(w[5] - 19.4), Math.abs(w[5] - 11.2)) < 0.3 || v !== null && w[5] > 19 && a > 90 && c < 102.5) return 'own'; // the archway tower and the links: lawarch.js
    { const e = eckPlan(w, u, v, a, c, of); if (e) return e; }
    if (w[6] && v !== null && a > 61 && c < 80 && v < -354 && v > -390) return 'own';                                                                  // the flat-topped range ends inside its neighbours
    if (v !== null && near(v, NORTH) && a > 58 && c < 95) return { win: [], holes: of(front()) };
    if (v !== null && near(v, OUT) && near(c, 73.4)) return { win: [], holes: [[at(X) - 1.45, -1.5, at(X) + 1.45, 4.6], [at(X) - 1.9, 6.0, at(X) + 1.9, 11.3]], gable: [] };
    if (u !== null && near(u, END) && a < -355 && c > -350) return { win: [], holes: of(end()), gable: [] };
    if (u !== null && near(u, WEST) && a < -355) return { win: [], holes: of(hall()) };
    if (v !== null && near(v, -358.6) && c < 62) return { win: [] };
    if (w[5] > 19 && c < 70 && a < 70) return { win: [] };                                           // the tower
    if (w[5] < 6.3 && c < 62) return { win: [], holes: u !== null && near(u, 58.4) ? [[Math.min(at(-386.3), at(-384.4)), -1.5, Math.max(at(-386.3), at(-384.4)), 3.6]] : v !== null ? [[Math.min(at(61), at(59.2)), -1.5, Math.max(at(61), at(59.2)), 3.6]] : [] };
    if (u !== null && (near(u, 64.8) || near(u, 73.4)) && c > -347 && a < -347) return { win: [] }; const r = rest(w); return r ? { win: [], holes: r.map((h) => [h.a, h.y0, h.b, h.y1]) } : null;
  };
  b.rest = b.w.filter((w) => rest(w) && sameHoles(b.plan(w), rest(w)));
  b.rf = (b.rf || []).filter((f) => { const m = b.m[f[1]], c = L(m[0], m[1]); return !(f[0] === 1 && c[1] > -355 && c[0] < 80); }); // the bay itself and its two sides, read as dormers
  b.pipes = ([x, y]) => { const [u, v] = L(x, y); return v < -405 || (v > -390 && v < -344 && u < 80); }; // south of the entrance court the few that show are drawn in eck.js and lawarch.js
  b.lean = (g) => ({ ...g, plain: g.blend || g.plain });
  prepareEck(data, b); const { E: [F, s] } = fronts(b); data.roads.push({ t: 'footway', f: 1, w: 3.4, br: 0, n: '', p: [F.xy(s(X), 2.6), F.xy(s(X), 7.6)] }); // the surveyed walk goes on to the steps
}
const flight = (b) => { const { E: [F, at] } = fronts(b), base = baseOf(b), s = at(X), g = TER.h(...F.xy(s, 3.2)) - base, n = Math.max(1, Math.round((DOOR - g) / 0.16)); return { F, s, g, n, h: (DOOR - g) / n, z: base + DOOR, land: 1.3, far: 1.3 + (n - 1) * TREAD }; };
const HALF = 1.9;
export function lawGround(data) {
  const b = data.buildings.find((q) => q.id === LAWSCHOOL); if (!b?.law) return []; const { F, s, n, h, z, land, far } = flight(b), C = [F.xy(s - HALF, 0), F.xy(s + HALF, 0), F.xy(s - HALF, far), F.xy(s + HALF, far)];
  return [{ level: null, x0: Math.min(...C.map((q) => q[0])), x1: Math.max(...C.map((q) => q[0])), y0: Math.min(...C.map((q) => q[1])), y1: Math.max(...C.map((q) => q[1])), h: (x, y) => { const dx = x - F.p[0], dy = y - F.p[1], a = dx * F.d[0] + dy * F.d[1] - s, o = dx * F.n[0] + dy * F.n[1]; return Math.abs(a) > HALF || o < 0 || o > far ? null : z - Math.max(0, Math.ceil((o - land) / TREAD)) * h; } }];
}
export const lawSolids = (b) => { if (!b.law) return []; const { F, s } = flight(b); return [-1, 1].map((e) => [F.xy(s + e * HALF, 0), F.xy(s + e * (HALF + 0.35), 0), F.xy(s + e * (HALF + 0.35), 1.3), F.xy(s + e * HALF, 1.3)]).concat(archSolids(b)); };

export function drawLaw(b, gbs, tint) {
  if (!b.law) return; const whole = gbs.trim; gbs = { ...lean(gbs, 0.24), whole }; const T = gbs.trim, fine = gbs.fine || T, { N, E, G, S } = fronts(b), P = turn(b.ax), on = ([F, at], hs) => { for (const h of hs) { const m = at((h.a + h.b) / 2), w = (h.b - h.a) / 2; lite(F, gbs, { ...h, a: m - w, b: m + w }, 0); dress(F, { ...h, a: m - w, b: m + w }); } };
  // near by: jambs whose stones run into the brick by turns, small pointed heads in the lights (tour.nd.edu law-school)
  const dress = (F, h) => { const R = h.k.ring || 0.2, H = h.y1 - h.y0, m = Math.max(2, Math.round(H / 0.36)), n = h.k.n || 1; for (let j = 0; j < m; j += 2) { const y = h.y0 + H * j / m, q = y + H / m; F.flat(fine, h.a - R - 0.13, h.a - R, y, q, 0.03, LIME); F.flat(fine, h.b + R, h.b + R + 0.13, y, q, 0.03, LIME); } if (!h.pt && h.b - h.a > 0.7) { const l = (h.b - h.a) / n; heads(F, gbs, h.a, h.b, n, h.y1 - 0.06 - l * (h.r ? 0.3 : 0.62), -(h.k.z || 0.2) + 0.08); } };
  // a moulded course of stone a metre up, all round the foot
  { const run = ([F, at], u0, u1) => { const [p, q] = [at(u0), at(u1)].sort((a, c) => a - c); F.box(T, p, q, 0, 0.09, 0.78, 0.9, LIME); F.box(fine, p, q, 0, 0.055, 0.68, 0.78, LIME_D); }; run(N, 58.6, 64.8); run(N, 73.4, 94.5); run(G, -348.8, -358.6); run(S, -358.6, -382.8); const [F, at] = E, s = at(X); for (const k of [-1, 1]) F.box(T, ...[s + k * 2.15, s + k * 4.3].sort((a, c) => a - c), 0, 0.09, 0.78, 0.9, LIME); }
  drawArch(b, gbs, tint); drawEck(b, gbs, tint); const near = { ...gbs, detail: fine }; for (const w of b.rest) { const F = new Face([w[0], w[1]], [w[2], w[3]]); for (const h of rest(w)) lite(F, near, h, 0); } on(N, front()); on(S, hall()); on(G, end());
  // ---- the entrance bay: steps, a door with a straight head under a pointed stone field, the tall window, buttresses
  { const [F, at] = E, s = at(X), f = flight(b), y = DOOR, h = { a: s - 1.45, b: s + 1.45, y0: y, y1: 3.0, r: 1.6, pt: true };
    F.flat(T, h.a, h.b, 3.0, 4.6, -0.42, LIME); for (const k of [-1, 1]) F.flat(T, ...[s + k * 1.0, s + k * 1.45].sort((p, q) => p - q), y, 3.0, -0.42, LIME); F.flat(T, s - 1.0, s + 1.0, y, 3.25, -0.4, OAK); F.box(fine, s - 0.03, s + 0.03, -0.4, -0.37, y, 3.25, DARK); for (const k of [-0.5, 0.5]) for (const [p, q] of [[1.1, 1.7], [1.85, 3.05]]) F.flat(fine, s + k - 0.33, s + k + 0.33, p, q, -0.385, shade(OAK, 1.35)); F.box(T, s - 1.1, s + 1.1, -0.42, -0.3, 3.25, 3.45, LIME_D); for (const k of [-1, 1]) leaf(F, gbs, ...(k < 0 ? [s - 1.0, s - 0.03] : [s + 0.03, s + 1.0]), y, 3.25, -0.385, -k, {}); sill(F, gbs, s - 1.0, s + 1.0, y, -0.38, f.land + 0.3);
    const c = arc(h, 12); T.quad(F.P(h.a, 0, y), F.P(h.a, -0.42, y), F.P(h.a, -0.42, 3), F.P(h.a, 0, 3), ...U, LIME_D); T.quad(F.P(h.b, -0.42, y), F.P(h.b, 0, y), F.P(h.b, 0, 3), F.P(h.b, -0.42, 3), ...U, LIME_D); for (let i = 0; i < 12; i++) { const [p, q] = [c[i], c[i + 1]]; T.quad(F.P(p[0], -0.42, p[1]), F.P(q[0], -0.42, q[1]), F.P(q[0], 0.03, q[1]), F.P(p[0], 0.03, p[1]), ...U, LIME_D); T.quad(F.P(p[0], 0.03, p[1]), F.P(q[0], 0.03, q[1]), F.P(q[0], 0.03, 5.35), F.P(p[0], 0.03, 5.35), ...U, LIME); }
    for (const k of [-1, 1]) { F.box(T, ...[s + k * 1.45, s + k * 2.15].sort((p, q) => p - q), 0, 0.03, -1, 5.35, LIME); lantern(T, fine, F, s + k * 1.8, 0.03, 2.75); F.box(T, ...[s + k * HALF, s + k * (HALF + 0.35)].sort((p, q) => p - q), 0, 1.3, -1, y + 0.12, LIME_D); pier(F, gbs, ...[s + k * 3.35, s + k * 4.3].sort((p, q) => p - q), [[0.55, -1.5, 6.1, 0.6], [0.28, 6.1, 9.9, 0.5]], tint); }
    band(F, T, h, 0.09, 0, 0.16, LIME_D); F.box(T, s - 2.2, s + 2.2, 0, 0.1, 5.35, 5.5, LIME); F.box(T, s - HALF, s + HALF, -0.5, f.land, -1, y, CONC); for (let k = 1; k < f.n; k++) F.box(T, s - HALF, s + HALF, f.land + (k - 1) * TREAD, f.land + k * TREAD, f.g - 0.4, y - k * f.h, CONC);
    // a carved roundel over the door, small lights in its leaves, two black rails down the steps: same page
    { const Y = 3.86, ring = (a, c, o0, o1) => { for (let i = 0; i < 20; i++) { const A = (k, q, o) => { const t = (i + k) / 20 * Math.PI * 2; return F.P(s + Math.cos(t) * q, o, Y + Math.sin(t) * q); }; fine.quad(A(0, a, o0), A(0, c, o1), A(1, c, o1), A(1, a, o0), ...U, LIME); } }; ring(0.36, 0.42, -0.38, -0.36); ring(0.42, 0.5, -0.36, -0.415); knot(F, fine, s, Y, 0.3, -0.415); for (const [x, y] of [[-0.72, -0.2], [0.72, -0.2], [0, 0.66]]) knot(F, fine, s + x, Y + y, 0.13, -0.415);
      for (const k of [-0.5, 0.5]) { F.flat(fine, s + k - 0.2, s + k + 0.2, 2.3, 2.92, -0.355, [0.04, 0.045, 0.05]); F.box(fine, s + k - 0.012, s + k + 0.012, -0.36, -0.345, 2.3, 2.92, OAK); F.box(fine, s + k - 0.2, s + k + 0.2, -0.36, -0.345, 2.6, 2.624, OAK); }
      for (const k of [-1, 1]) { const x = s + k * 1.12, foot = f.g, a = f.land + 0.05, c = f.far + 0.05, q = (e, o, z) => F.P(x + e * 0.02, o, z); for (const [o, z] of [[a, y], [c, foot]]) F.box(fine, x - 0.02, x + 0.02, o - 0.02, o + 0.02, z - 0.05, z + 0.92, DARK); for (const e of [-1, 1]) fine.quad(...(e > 0 ? [q(e, c, foot + 0.9), q(e, a, y + 0.9), q(e, a, y + 0.94), q(e, c, foot + 0.94)] : [q(e, a, y + 0.9), q(e, c, foot + 0.9), q(e, c, foot + 0.94), q(e, a, y + 0.94)]), ...U, DARK); fine.quad(q(-1, c, foot + 0.94), q(1, c, foot + 0.94), q(1, a, y + 0.94), q(-1, a, y + 0.94), ...U, DARK); } }
    glaze(F, gbs, win(s, 3.8, 6.0, 11.3, { n: 5, ny: [7.8, 9.6], ring: 0.24, z: 0.25 }), 0); F.box(T, s - 3.0, s + 3.0, 0, 0.07, 12.5, 12.7, LIME); pane(F, gbs, s, 0.4, 13.3, 14.4, 0); }
  // ---- the west gable: an oriel of two storeys on a corbel, a string course, a slit
  { const [F, at] = G, s = at(-354.2), Q = (a, o) => F.xy(s + a, o), pts = [[-1.9, 0], [-1.15, 0.85], [1.15, 0.85], [1.9, 0]];
    for (let i = 0; i < 4; i++) { const k = i / 4; F.box(T, s - 1.0 - 0.8 * k, s + 1.0 + 0.8 * k, 0, 0.3 + 0.5 * k, 4.3 + i * 0.2, 4.5 + i * 0.2, i % 2 ? LIME_D : LIME); }
    prism(Q, gbs, pts, 5.1, 11.5, { stone: LIME, tint, skip: [3], cap: 0.22, wins: (i, l) => [[6.0, 7.8], [9.4, 11.1]].map(([p, q]) => win(l / 2, i === 1 ? 1.85 : 0.75, p, q, { n: i === 1 ? 3 : 1, ring: 0, z: 0.12, lite: true })) });
    for (let i = 0; i < 3; i++) { const e = new Face(Q(...pts[i]), Q(...pts[i + 1])); for (const y of [5.5, 8.1, 9.05]) e.box(fine, 0, e.L, 0, 0.06, y, y + 0.1, LIME_D); }
    F.box(T, s - 3.4, s + 3.4, 0, 0.07, 13.0, 13.2, LIME); pane(F, gbs, s, 0.35, 13.9, 15.6, 0); }
  // ---- the west side: buttresses between five tall windows
  { const [F, at] = S; for (const v of [-363.4, -368.2, -373.0, -377.8, -382.3]) pier(F, gbs, at(v) - 0.38, at(v) + 0.38, [[0.7, -1.5, 5.0, 0.6], [0.4, 5.0, 9.6, 0.7]], tint); }
  // ---- the tower: string course, battlements, few windows; the lantern on its south-west corner; the porch with pointed openings
  { const c = [[58.4, -398.2], [69.4, -398.2], [69.4, -387.9], [58.4, -387.9]]; for (let i = 0; i < 4; i++) { const F = new Face(P(...c[i]), P(...c[(i + 1) % 4])); F.box(T, -0.06, F.L + 0.06, 0, 0.09, 18.4, 18.62, LIME); merlons(F, gbs, 0, F.L, 0, 20.27, tint, { w: 1.5, h: 0.6, d: 0.32 }); if (i === 0) for (const s of [3.4, 8.2]) for (const [y, z] of [[6.4, 8.2], [10.2, 12.0]]) pane(F, gbs, s, 0.8, y, z, 0, 1); if (i === 3) { stoneBay(F, gbs, 4.5, 3.6, 1.4, 10.9, [[2.0, 4.4], [6.9, 9.3]], 3); for (const y of [6.4, 10.2]) pane(F, gbs, 8.4, 0.7, y, y + 1.7, 0, 1); F.box(T, F.L - 0.45, F.L - 0.33, 0, 0.12, 0.2, 17.9, DARK); } }
    const u = 59.1, v = -397.5; let r = 0.95; prism(P, gbs, octagon(u, v, r), 19.5, 21.2, { tint, stone: LIME, roof: false }); prism(P, gbs, octagon(u, v, 0.8), 21.4, 24.0, { tint, stone: LIME, roof: false, cap: 0.15, wins: (i, l) => [win(l / 2, 0.24, 21.8, 23.6, { n: 1, ring: 0, z: 0.05 })] });
    const R = [[0.9, 24.15], [0.7, 24.9], [0.3, 25.5], [0.07, 25.8], [0.04, 27.6]]; for (let k = 0; k < 4; k++) { const a = octagon(u, v, R[k][0]), d = octagon(u, v, R[k + 1][0]); for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; T.quad(W(P(...a[i]), R[k][1]), W(P(...a[j]), R[k][1]), W(P(...d[j]), R[k + 1][1]), W(P(...d[i]), R[k + 1][1]), ...U, k < 2 ? LIME_D : DARK); } }
    for (const [F, m] of [[new Face(P(58.4, -382.8), P(58.4, -387.9)), 2.55], [new Face(P(61.8, -382.8), P(58.4, -382.8)), 1.7]]) { const h = { a: m - 0.95, b: m + 0.95, y0: 0, y1: 2.3, r: 1.3, pt: true }, k = arc(h, 8); F.wall(T, m - 0.95, m + 0.95, 2.3, 3.6, [], -0.35, [0.03, 0.028, 0.026]); F.flat(T, h.a, h.b, -1, 2.3, -0.35, [0.03, 0.028, 0.026]); for (let i = 0; i < 8; i++) T.quad(F.P(k[i][0], 0, k[i][1]), F.P(k[i + 1][0], 0, k[i + 1][1]), F.P(k[i + 1][0], 0, 3.6), F.P(k[i][0], 0, 3.6), ...U, LIME); band(F, T, h, 0.05, 0, 0.3, LIME); for (const e of [h.a - 0.3, h.b]) F.flat(T, e, e + 0.3, -1, 2.3, 0.05, LIME); F.box(T, 0, F.L, 0, 0.08, 5.4, 5.6, LIME); } }
}
