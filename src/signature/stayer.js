// Stayer Center: the court to the south with its three canted bays of stone and glass, the gabled wing beside it.
// Page looked at (nothing of it is copied): facilities.nd.edu/projects/completed-projects (court side, looking north-west). Masses, ridges, the bays' places and depth and the three wall gables of the north side: lidar 2017.
// Seen: the recess with its bays, the inner side and the south gable of the west wing. Assumed: the south gable of the east wing alike; everything else keeps the plain windows of the kit.
import { Face, gable, win, prism, front, merlons, block, glaze, LIME, LIME_D, U } from './eastparts.js';
import { W } from '../geo.js';
import { look } from './easthalls.js';

export const STAYER = 351695732;
const S0 = -786, U0 = 205.1, U1 = 241.1, SOUTH = -793.8, BAYS = [212, 222.3, 232.6], GUTTER = [0.075, 0.045, 0.032], OAK = [0.30, 0.15, 0.05], DARK = [0.03, 0.03, 0.033], WHITE = [1, 1, 1], ROOF = '6a6e74';
const outline = (m) => [[m - 3, S0], [m - 1.3, S0 - 1.8], [m + 1.3, S0 - 1.8], [m + 3, S0]], two = (m, y0, y1, w = 1.45, k = {}) => win(m, w, y0, y1, { n: 2, ring: 0.2, slim: true, ...k });
const pipe = (F, gbs, s, y1) => { F.box(gbs.trim, s - 0.07, s + 0.07, 0.02, 0.17, 0, y1, GUTTER); F.box(gbs.trim, s - 0.17, s + 0.17, 0.02, 0.28, y1, y1 + 0.42, GUTTER); };

function bay(P, gbs, m, tint, door) {
  const D = gbs.detail, pts = outline(m);
  prism(P, gbs, pts, -1.5, 9.3, { stone: LIME, roof: false, cap: 0, skip: [3], wins: (i, L) => [win(L / 2, L - 0.72, door && i === 0 ? 0.05 : 0.55, 8.75, { n: 2, ny: [2.75, 5.0, 7.3], ring: 0, slim: true, z: 0.22, w: 0.13 })] });
  prism(P, gbs, pts, 9.3, 10.55, { tint, cap: 0.16, skip: [3], courses: [9.2] });
  for (let i = 0; i < 3; i++) { const F = new Face(P(...pts[i]), P(...pts[i + 1])), h = { a: 0.36, b: F.L - 0.36 };
    F.box(gbs.trim, 0, F.L, 0, 0.1, -1.5, 0.28, [0.36, 0.355, 0.34]); merlons(F, gbs, 0, F.L, 0, 10.71, tint, { w: 0.95, h: 0.3 });
    if (D !== gbs.trim) for (const y of [1.65, 3.9, 6.15, 8.0]) F.flat(D, h.a, h.b, y - 0.015, y + 0.015, -0.16, DARK); // leading
    if (door && i === 0) { const s = F.L / 2; F.flat(gbs.trim, h.a, h.b, 0.02, 0.35, -0.12, DARK); for (const x of [h.a + 0.06, s, h.b - 0.06]) F.flat(gbs.trim, x - 0.06, x + 0.06, 0.05, 2.7, -0.1, DARK); for (const d of [-0.16, 0.16]) F.box(D, s + d - 0.02, s + d + 0.02, -0.1, -0.02, 0.8, 1.7, [0.5, 0.5, 0.48]); } }
}
function southGable(P, gbs, m, tint) { // three openings below, over them one stone panel with the lower light and the great window
  const F = look(P, 'S', SOUTH, m, 12.7), c = 6.35, T = gbs.trim, big = win(c, 3.1, 8.4, 11.7, { n: 3, r: 1.75, pt: true, ny: [10.0], ring: 0.3, z: 0.4 });
  gable(F, gbs, 0, 12.7, -0.45, 0, -1.5, 14, 20, [big, win(c, 3.1, 5.1, 7.3, { n: 3, ring: 0.3, z: 0.35 }), ...[-2.5, 0, 2.5].map((d) => win(c + d, 1.35, 0.6, 3.1, { n: 2, ny: [2.3], ring: 0.24, slim: true }))], tint);
  F.box(T, 0, 12.7, 0, 0.09, 4.35, 4.58, LIME); F.box(T, c - 0.09, c + 0.09, 0, 0.07, 14.8, 17.3, LIME); F.box(T, c - 0.6, c + 0.6, 0, 0.07, 16.3, 16.48, LIME);
  for (const s of [0.45, 12.25]) { F.box(gbs.plain, s - 0.45, s + 0.45, 0, 0.75, -1.5, 8.6, tint, true); T.quad(F.P(s - 0.45, 0.75, 8.6), F.P(s + 0.45, 0.75, 8.6), F.P(s + 0.45, 0, 9.7), F.P(s - 0.45, 0, 9.7), ...U, LIME); F.box(T, s - 0.5, s + 0.5, 0, 0.8, 4.3, 4.6, LIME); }
}
export function drawStayer(P, gbs, tint) {
  const T = gbs.trim, F = look(P, 'S', S0, (U0 + U1) / 2, U1 - U0), hs = [];
  for (const u of [207.2, 217.15, 227.45, 238.4]) { const s = u - U0; hs.push(two(s, 0.95, 3.15, 1.45, { ny: [2.35] }), two(s, 5.05, 7.0), two(s, 9.35, 11.35)); }
  for (const u of BAYS) hs.push(win(u - U0, 2.3, 11.15, 12.0, { n: 3, ring: 0.16, slim: true }));
  front(F, gbs, tint, 0, F.L, -1.5, 12.4, hs, { foot: false }); F.box(T, 0, F.L, 0, 0.22, 12.22, 12.42, GUTTER); F.box(T, 0, F.L, 0, 0.06, -1.5, 0.3, [0.36, 0.355, 0.34]);
  for (const u of BAYS) { bay(P, gbs, u, tint, u === BAYS[1]); pipe(F, gbs, u + 3.35 - U0, 11.6); } pipe(F, gbs, 0.25, 11.6);
  { // inner side of the west wing: a wall gable with two small windows, the porch with the oak door in the corner
    const E = look(P, 'E', U0, (S0 + SOUTH) / 2, S0 - SOUTH), o = 1.1; front(E, gbs, tint, 0, 0.75, -1.5, 14, []); front(E, gbs, tint, 7, E.L, -1.5, 14, []);
    gable(E, gbs, 0.75, 7, -0.45, 0.02, -1.5, 14, 17.2, [two(3.7, 5.3, 7.0), two(3.7, 9.6, 11.4)], tint, { back: 3.4 }); E.box(T, 0, E.L, 0, 0.09, 4.35, 4.55, LIME); E.box(T, 0, E.L, 0, 0.06, -1.5, 0.3, [0.36, 0.355, 0.34]); pipe(E, gbs, 0.4, 13.1);
    const h = win(6.0, 1.05, 0.03, 2.35, { n: 1, ring: 0.22, z: 0.35, slim: true }); block(E, gbs, 4.9, E.L, 0, o, -1.5, 3.7, [h], { tint, cap: 0.16, merlon: false }); merlons(E, gbs, 4.9, E.L, o, 3.86, tint, { w: 0.8, h: 0.35 });
    E.flat(T, h.a, h.b, 0.03, 2.35, o - 0.3, OAK); for (const y of [0.35, 1.2, 1.95]) E.flat(gbs.detail, h.a + 0.12, h.b - 0.12, y - 0.03, y + 0.03, o - 0.28, [0.16, 0.075, 0.025]); E.box(gbs.detail, h.b - 0.2, h.b - 0.14, o - 0.3, o - 0.22, 0.95, 1.15, [0.5, 0.42, 0.25]);
    for (const s of [5.15, 6.85]) E.box(gbs.detail, s - 0.08, s + 0.08, o + 0.02, o + 0.2, 1.95, 2.4, DARK); T.quad(E.P(4.9, o, 3.7), E.P(E.L, o, 3.7), E.P(E.L, 0, 3.7), E.P(4.9, 0, 3.7), ...U, LIME_D); }
  southGable(P, gbs, 198.65, tint); southGable(P, gbs, 247.75, tint);
  { const g = gbs.roofs.slate, q = (u, v, y) => W(P(u, v), y), L = (U1 - U0) / 4.6, C = [0.95, 0.96, 0.98]; g.quad(q(U0, -786.4, 12.4), q(U1, -786.4, 12.4), q(U1, -773, 19.85), q(U0, -773, 19.85), [0, 0], [L, 0], [L, 3.3], [0, 3.3], C); } // the ridge lies nearer the north side: this slope is the flatter one
}
export function prepareStayer(k) {
  const b = k.b; b.mid = true; b.m = []; b.rf = []; b.w = []; const w = k.wall, [a, c] = [192.2, 254.3], N = -764.5, M = -766;
  k.wing(223.1, -773, 24.4, 7, 12.4, 1, 7.4, 0, ROOF); k.ridge(198.65, (SOUTH + N) / 2, 14.65, 6.45, 14, 5.95, ROOF); k.ridge(247.7, (SOUTH + N) / 2, 14.65, 6.6, 14, 5.95, ROOF); k.wing(195.4, -770.9, 3.3, 5.6, 14, 1, 5.9, 0, ROOF); k.wing(251, -770.9, 3.4, 5.6, 14, 1, 5.9, 0, ROOF); w(a, -765.3, a, -776.5, 14, 5.9, 14); w(c, -776.5, c, -765.3, 14, 5.9, 14); // cross gables at the outer sides
  w(U0, -786.4, U0, -765.3, 14, 0, 12.2); w(U1, -765.3, U1, -786.4, 14, 0, 12.2); // the wings' inner walls between the lower eave and their own
  w(U1, S0, U1, SOUTH, 14); w(c, SOUTH, c, N, 14); w(a, N, a, SOUTH, 14); w(c, N, U1, N, 14, 5.95); w(U0, N, a, N, 14, 5.95); w(U1, N, U1, M, 14); w(U0, M, U0, N, 14); w(U1, M, U0, M, 12.4); w(U1, S0, U1, M, 14, 0, 12.4); w(U0, M, U0, S0, 14, 0, 12.4); // the last two: strips over the lower roof
  for (const u of [213.2, 223, 233]) k.dormer(u, 6.7, 4.6, 16.9, 0);
  b.plan = ([, , , , z0]) => (z0 > 5 ? { win: [] } : null); k.door(BAYS[1], S0, 3); k.door(U0, S0 - 1.5, 2); k.door(U1, -790.4, 0);
}
export const STAYER_SOLIDS = [...BAYS.map(outline), [[U0, -788.9], [U0 + 1.1, -788.9], [U0 + 1.1, S0], [U0, S0]]];
