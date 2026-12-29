// Duncan Hall, 2008. Pages looked at, nothing of them copied: tour.nd.edu/locations and residentiallife.nd.edu (Duncan Hall), both show the court north of the hall. From them: orange tan brick with dark and pale ones strewn in,
// upright windows of small panes in pale bars with a stone sill and head, a stone course at the foot (no other course and no quoins), brown copper gutters and leaders with hopper heads, a canted bay of two storeys with a
// brick parapet on the east wing; the chapel wing on the west side of the court with two rows of two-light stone windows, two gabled dormers on its wall, and two gables one before the other at its north end, the taller with
// a cross, the lower with one narrow window over a blind pointed niche. Every wing, eave, ridge, dormer, lower end and bay stands where the lidar survey of 2017 has it (sections across each wing).
// Assumed: the number of windows away from the court, the windows of the bays the pictures do not show, bare gables.
import { Face, LIME, LIME_D, STONE_FRAME, U, arc, band, gable, prism, shade, turn, win } from './eastparts.js';
import { reworker } from './easthalls.js';

export const DUNCAN = 16217291;
const near = (a, b, e = 0.4) => Math.abs(a - b) < e, PALE = 13, ROWS = [[0.96, 2.05], [4.75, 1.65], [8.3, 1.65]], COURSE = [0.78, 0.94], BROWN = [0.085, 0.052, 0.038];
const E = 10.7, R = 6.9, H = 5.8; // eave, rise and half width of the four main wings: one roof of 50 degrees all round
const CH = { u0: -382.4, u1: -370.3, v0: -537.8, v1: -524, v2: -519.6, e: 8.2, r: 7.3, e2: 4.7, u2: -379.4, s: 3.2, p2: 11.9 }; // the chapel: its walls, the plane of the taller gable, of the lower one, eave and rise; the lower gable: its low western eave, its peak
const LIGHTS = [2.0, 4.9, 7.8, 11.4].map((s) => [s, 1.25, 2]).concat([[14.6, 0.55, 1]]), DORMERS = [[4.9, 2.5, 10.1, 12.1], [11.4, 3.2, 10.4, 13.0]]; // s from the corner of the court; [middle, width, eave, peak]
// canted bays before the walls: middle, width at the wall, depth, top, the way they look, the storeys with windows
const BAYS = [[-353.25, -530.6, 5.4, 1.6, 8.0, 'W', 2], [-349.3, -560.5, 5.2, 1.5, 8.0, 'S', 2], [-405.2, -582.9, 5.2, 1.6, 8.0, 'W', 2], [-361.9, -581.9, 5.2, 1.6, 8.0, 'E', 2], [-386.3, -549.6, 5.2, 1.7, 12.5, 'W', 3]];

export function prepareDuncan(data) {
  reworker(data)(DUNCAN, (k) => {
    const b = k.b, w = (...a) => k.wall(...a); b.m = []; b.w = []; b.rf = []; b.over = 0.3; b.flush = true; b.fascia = BROWN; b.lean = (g) => ({ ...g, plain: g.blend || g.plain });
    // the east wing and its two lower ends
    k.ridge(-347.4, -538.1, 18.7, 5.85, E, R + 0.05); w(-341.55, -556.8, -341.55, -519.4, E); w(-341.55, -519.4, -353.25, -519.4, E, R + 0.05); w(-353.25, -519.4, -353.25, -540.35, E); w(-353.25, -551.75, -353.25, -556.8, E); w(-353.25, -556.8, -341.55, -556.8, E, R + 0.05);
    k.ridge(-347.4, -517.4, 3, 4.75, 10.45, 5.65); w(-342.65, -519.4, -342.65, -514.4, 10.45); w(-342.65, -514.4, -352.15, -514.4, 10.45, 5.65); w(-352.15, -514.4, -352.15, -519.4, 10.45);
    k.ridge(-349.4, -558.1, 2.4, 3.75, 10.6, 4.5); w(-353.15, -556.8, -353.15, -560.5, 10.6); w(-353.15, -560.5, -345.65, -560.5, 10.6, 4.5); w(-345.65, -560.5, -345.65, -556.8, 10.6);
    // the wing behind the court, with four dormers to the south, and the one running south from it
    k.wing(-361.6, -546.05, 14.2, H, E, 1, R); for (const u of [-367.7, -363.5, -360.1, -355.7]) k.dormer(u, -4.1, 2.0, 14.8); w(-353.25, -540.35, -366.55, -540.35, E); w(-370.15, -551.85, -353.25, -551.85, E);
    k.ridge(-375.95, -565.2, 19.2, H, E, R); const mid = b.m.length - 1; for (const [v, wide] of [[-571.9, 1.8], [-566.3, 2.4], [-563.6, 2.4], [-557.6, 1.8]]) b.rf.push([1, mid, v + 565.2, -4.1, wide, 14.8]); w(-370.15, -578.6, -370.15, -551.85, E); w(-381.75, -556.6, -381.75, -578.6, E);
    // the block at the crossing with its high parapet, a gable to the west
    k.wing(-381, -550.8, 5.2, H, E, 1, R); w(-386.2, -545, -386.2, -556.6, E, R); w(-386.2, -556.6, -381.75, -556.6, E); k.wing(-381.85, -545.15, 4.45, 3.55, 18.75); w(-377.4, -541.6, -386.3, -541.6, 18.75); w(-386.3, -541.6, -386.3, -548.7, 18.75); w(-386.3, -548.7, -377.4, -548.7, 18.75, 0, 10); w(-377.4, -548.7, -377.4, -541.6, 18.75, 0, 10);
    // the south wing, lower at both ends
    k.wing(-383.9, -584.4, 16.5, H, E, 1, R); w(-400.4, -590.2, -367.4, -590.2, E); w(-367.4, -590.2, -367.4, -578.6, E, R); w(-367.4, -578.6, -370.15, -578.6, E); w(-381.75, -578.6, -400.4, -578.6, E); w(-400.4, -578.6, -400.4, -590.2, E, R);
    k.wing(-402.3, -585.65, 2.9, 4.45, 11.1, 1, 5.4); w(-405.2, -590.1, -400.4, -590.1, 11.1); w(-405.2, -581.2, -405.2, -590.1, 11.1, 5.4); w(-400.4, -581.2, -405.2, -581.2, 11.1);
    k.wing(-365.1, -581.5, 3.2, 3.85, 10.6, 1, 4.6); w(-367.4, -585.35, -361.9, -585.35, 10.6); w(-361.9, -585.35, -361.9, -577.65, 10.6, 4.6); w(-361.9, -577.65, -367.4, -577.65, 10.6);
    // the chapel; its lower north end is one slope longer than the other and drawn below
    k.ridge(-376.35, -532.8, 8.8, 6.05, CH.e, CH.r); w(CH.u1, CH.v0, CH.u1, CH.v2, CH.e); w(CH.u1, -540.35, CH.u1, CH.v0, CH.e); w(CH.u1, CH.v1, CH.u0, CH.v1, CH.e, CH.r); w(CH.u0, CH.v1, CH.u0, -541.6, CH.e); w(CH.u1, CH.v2, -374, CH.v2, CH.e2); w(-374, CH.v2, CH.u2, CH.v2, CH.e2); w(CH.u2, CH.v2, CH.u2, CH.v1, CH.e2);
    const uv = turn(-b.ax), P = turn(b.ax), box = (u0, u1, v0, v1) => [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
    b.foot = [box(-353.25, -341.55, -556.8, -519.4), box(-352.15, -342.65, -520, -514.4), box(-353.15, -345.65, -560.5, -556), box(-376, -353, -551.85, -540.35), box(-381.75, -370.15, -579, -551), box(-386.3, -376, -556.6, -541.6), box(-400.4, -367.4, -590.2, -578.6), box(-405.2, -400, -590.1, -581.2), box(-368, -361.9, -585.35, -577.65), box(CH.u0, CH.u1, -542, CH.v1), box(CH.u2, CH.u1, CH.v1, CH.v2)];
    const bayAt = (p, q, s) => BAYS.some(([u, v, wide]) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], a = (u - p[0]) * d[0] + (v - p[1]) * d[1], o = (u - p[0]) * d[1] - (v - p[1]) * d[0]; return near(o, 0) && Math.abs(a - s) < wide / 2 + 0.75; });
    b.plan = ([x0, y0, x1, y1, z0, z1]) => {
      const L = Math.hypot(x1 - x0, y1 - y0), lo = Math.max(z0, 0), p = uv(x0, y0), q = uv(x1, y1), belts = z0 > 0 ? null : [COURSE], chapel = z1 < 8.5;
      if (z1 < 5) return 'own'; // the lower gable at the north end, below
      if (chapel && near(p[0], CH.u1) && near(q[0], CH.u1) && L > 5) return { win: [], holes: chapelLights().map((h) => [h.a, h.y0, h.b, h.y1]), belts: [[1.12, 1.28]] };
      if (chapel) return { win: [], belts: [[1.12, 1.28]] };
      if (z1 - lo < 2.4 || L < 2.4 || [[-519.4, E], [-556.8, E]].some(([v, e]) => near(p[1], v, 0.1) && near(q[1], v, 0.1) && near(z1, e, 0.1)) || [-367.4, -400.4].some((u) => near(p[0], u, 0.1) && near(q[0], u, 0.1)) || z1 > 18) return { win: [], belts }; // walls half behind a lower end
      const N = Math.max(1, Math.round(L / 4)), B = L / N, out = []; for (const [y, h] of ROWS) for (let i = 0; i < N; i++) if (y > lo + 0.3 && !(y < 8 && bayAt(p, q, (i + 0.5) * B))) out.push([(i + 0.5) * B, y, 1.25, h, PALE]);
      return { win: out, belts };
    };
  });
}
const chapelLights = () => LIGHTS.flatMap(([s, w, n]) => [[1.35, 3.55], [4.6, 7.0]].filter(([y]) => n > 1 || y < 2).map(([a, b]) => win(s, w, a, b, { n, ny: n > 1 && a > 4 ? [b - 0.8] : [], ring: 0.16, frame: STONE_FRAME, w: 0.14, z: 0.2 })));

export function drawDuncan(b, gbs, tint) {
  if (b.id !== DUNCAN) return; const P = turn(b.ax), T = gbs.trim; gbs = b.lean(gbs);
  for (const [u, v, w, d, top, way, n] of BAYS) { // the front two thirds of the width; a wide window in it, narrow ones in the cants, stone under and over the upper ones, a brick parapet
    const c = 1.15, f = way === 'W' ? (s, o) => [u - o, v - s] : way === 'E' ? (s, o) => [u + o, v + s] : (s, o) => [u + s, v - o], pts = [f(-w / 2, 0), f(-w / 2 + c, d), f(w / 2 - c, d), f(w / 2, 0)];
    prism(P, gbs, pts, -1.5, top, { tint, roof: true, skip: [3], courses: Array.from({ length: n - 1 }, (_, i) => 6.45 + i * 3.55), wins: (i, L) => ROWS.slice(0, n).map(([y, h], j) => win(L / 2, i === 1 ? 1.75 : 0.62, y, y + h, { n: i === 1 ? 2 : 1, ny: [y + h * 0.5], frame: STONE_FRAME, z: 0.18, ring: j ? 0 : 0.12, t: 0.08, w: 0.09 })) });
    for (let i = 0; i < 3; i++) { const F = new Face(P(...pts[i]), P(...pts[i + 1])); F.box(T, -0.03, F.L + 0.03, 0, 0.07, ...COURSE, LIME); }
  }
  const E = new Face(P(CH.u1, CH.v0), P(CH.u1, CH.v2));
  for (const h of chapelLights()) { E.fill(gbs, h, 0, { ...h.k, rev: LIME_D, nx: h.k.n > 1 ? [0.5] : [] }); E.flat(T, h.a - 0.16, h.b + 0.16, h.y1, h.y1 + 0.2, 0.03, LIME); if (h.y0 > 4) E.flat(T, h.a - 0.12, h.a, h.y0, h.y1, 0.03, LIME), E.flat(T, h.b, h.b + 0.12, h.y0, h.y1, 0.03, LIME); }
  { // brown copper leaders with hopper heads, where the court's pictures show them: beside the porch, between the third and fourth window, at the north end; on the wing behind the court between each two windows
    const D = gbs.detail || T, C = [0.10, 0.058, 0.038], back = new Face(P(-353.25, -540.35), P(-366.55, -540.35)), pipe = (F, s, y) => { F.box(D, s - 0.06, s + 0.06, 0.03, 0.15, 0.1, y - 0.5, C); F.box(D, s - 0.17, s + 0.17, 0, 0.28, y - 0.5, y - 0.12, C); F.box(D, s - 0.05, s + 0.05, 0.05, 0.2, y - 0.12, y + 0.25, C); for (let h = 1.5; h < y - 1; h += 2.4) F.box(D, s - 0.09, s + 0.09, 0, 0.16, h, h + 0.06, C); };
    for (const s of [0.45, 9.6, E.L - 0.4]) pipe(E, s, 7.9); for (const s of [3.33, 9.97]) pipe(back, s, 10.4); }
  for (const [s, w, e, pk] of DORMERS) gable(E, gbs, s - w / 2, s + w / 2, -0.4, 0.06, CH.e - 0.35, e, pk, [win(s, w > 3 ? 1.1 : 0.55, CH.e + 0.35, e - 0.15, { n: w > 3 ? 2 : 1, ring: 0.14, z: 0.2 })], tint, { back: (pk - CH.e) / 1.207 + 0.35 });
  for (const [s, w, e] of DORMERS) for (const k of [-1, 1]) { const x = s + k * (w / 2 - 0.02), d = (e - CH.e) / 1.207, uv = (o, y) => [o / 1.6, y / 1.6], t = [[0, CH.e - 0.3], [-d - 0.3, e], [0, e]]; if (k < 0) t.reverse(); gbs.plain.tri(...t.map(([o, y]) => E.P(x, o, y)), ...t.map(([o, y]) => uv(o, y)), tint); } // cheeks of the dormers
  { // the lower gable at the north end: its peak stands over the window, 3.2 m from the court, and its roof runs down further to the west than to the east; the blind niche under the window
    const F = new Face(P(CH.u1, CH.v2), P(CH.u2, CH.v2)), L = F.L, m = CH.s, pk = CH.p2, g = gbs.plain, hs = [[m - 0.48, 5.0, m + 0.48, 7.2]], roof = (s) => (s < m ? CH.e + (pk - CH.e) * s / m : pk - (pk - CH.e2) * (s - m) / (L - m)), k = 1.6;
    const strip = (a, c, y0, y1, o = 0) => { const v = [[a, y0], [c, y0], [c, y1 ?? roof(c)], [a, y1 ?? roof(a)]]; if (o < 0) v.reverse(); if (Math.abs(v[1][1] - v[2][1]) < 1e-3) { v.splice(2, 1); g.tri(...v.map(([s, y]) => F.P(s, o, y)), ...v.map(([s, y]) => [s / k, y / k]), tint); } else g.quad(...v.map(([s, y]) => F.P(s, o, y)), ...v.map(([s, y]) => [s / k, y / k]), tint); };
    const [a, y0, c, y1] = hs[0]; strip(0, a, -1.5); strip(a, c, -1.5, y0); strip(a, m, y1); strip(m, c, y1); strip(c, L, -1.5); F.box(T, 0, L, 0, 0.05, 1.12, 1.28, LIME); { const W = new Face(P(CH.u2, CH.v2), P(CH.u2, CH.v1)); W.flat(g, 0, W.L, -1.5, CH.e2, 0, tint, true); W.box(T, 0, W.L, 0, 0.05, 1.12, 1.28, LIME); } const h = win(m, c - a, y0, y1, { n: 1, ny: [y0 + 0.75, y0 + 1.5], ring: 0.14, z: 0.2, frame: STONE_FRAME }); F.fill(gbs, h, 0, { z: 0.2, rev: LIME_D, frame: STONE_FRAME, t: 0.08, w: 0.06, nx: [0.5], ny: h.k.ny }); F.box(T, a - 0.16, c + 0.16, 0, 0.05, y1, y1 + 0.2, LIME);
    const S = gbs.roofs.slate, D = CH.v2 - CH.v1, C = [1.0, 1.02, 1.05], v = 4.6; for (const [p, q] of [[0, m], [m, L]]) { const l = Math.hypot(q - p, roof(q) - roof(p)) / v; S.quad(F.P(p, -D, roof(p)), F.P(p, 0, roof(p)), F.P(q, 0, roof(q)), F.P(q, -D, roof(q)), ...(p ? [[0, l], [D / v, l], [D / v, 0], [0, 0]] : [[0, 0], [D / v, 0], [D / v, l], [0, l]]), C); }
    for (const [p, q] of [[0, m], [m, L]]) { const A = (s, o, d) => F.P(s, o, roof(s) + d); T.quad(A(p, 0.1, -0.02), A(q, 0.1, -0.02), A(q, 0.1, 0.32), A(p, 0.1, 0.32), ...U, LIME); T.quad(A(p, 0.1, 0.32), A(q, 0.1, 0.32), A(q, -0.4, 0.32), A(p, -0.4, 0.32), ...U, LIME); T.quad(A(p, -0.4, 0.32), A(q, -0.4, 0.32), A(q, -0.4, -0.02), A(p, -0.4, -0.02), ...U, LIME); } // coping
    F.box(T, -0.12, 0.5, -0.42, 0.13, CH.e - 0.4, CH.e + 0.35, LIME); F.box(T, L - 0.5, L + 0.12, -0.42, 0.13, CH.e2 - 0.4, CH.e2 + 0.35, LIME); F.box(T, L - 0.05, L + 0.12, -D, -0.4, CH.e2 - 0.14, CH.e2 + 0.02, BROWN);
    const n = { a: m - 0.6, b: m + 0.6, y0: 1.5, y1: 3.4, r: 1.05, pt: true }, r = arc(n, 10), I = shade(LIME, 0.85);
    F.flat(T, n.a, n.b, n.y0, n.y1, 0.02, I); for (let i = 0; i < 10; i++) T.quad(F.P(r[i][0], 0.02, n.y1), F.P(r[i + 1][0], 0.02, n.y1), F.P(r[i + 1][0], 0.02, r[i + 1][1]), F.P(r[i][0], 0.02, r[i][1]), ...U, I);
    band(F, T, n, 0.07, 0, 0.2, LIME); for (const [x, d] of [[n.a - 0.2, n.a], [n.b, n.b + 0.2]]) F.box(T, x, d, 0, 0.07, n.y0, n.y1, LIME); F.box(T, n.a - 0.28, n.b + 0.28, 0, 0.14, n.y0 - 0.2, n.y0, LIME);
  }
  for (const [u0, v0, u1, v1] of [[-377.4, -541.6, -386.3, -541.6], [-386.3, -541.6, -386.3, -548.7], [-386.3, -548.7, -377.4, -548.7], [-377.4, -548.7, -377.4, -541.6]]) { const F = new Face(P(u0, v0), P(u1, v1)); F.box(T, -0.1, F.L + 0.1, -0.4, 0.12, 18.55, 18.85, LIME); } // the stone cap of the block at the crossing
  { const F = new Face(P(CH.u1, CH.v1), P(CH.u0, CH.v1)), m = 6.05, y = CH.e + CH.r + 0.4; F.box(T, m - 0.3, m + 0.3, -0.45, 0.1, y - 0.2, y + 0.25, LIME); F.box(T, m - 0.12, m + 0.12, -0.3, -0.06, y + 0.25, y + 1.6, LIME); F.box(T, m - 0.45, m + 0.45, -0.3, -0.06, y + 0.9, y + 1.14, LIME); } // the cross on the peak
}
