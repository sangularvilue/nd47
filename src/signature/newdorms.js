// Dunne, Flaherty, Baumer and Johnson Family Halls: one casement of two lights to a bay under a stone head, small brick gables over the top windows, bays.
// Count, spacing and form by eye from the halls' pages (tour.nd.edu, residentiallife.nd.edu). Lidar 2017 gives Dunne and Flaherty their heights;
// Baumer and Johnson are younger than it, so their storeys (3.4 m) follow Flaherty and their eaves the proportions of the pictures. Sides no picture shows repeat the seen ones: a guess.
import { W as WW } from '../geo.js';
import { TER, baseOf } from '../terrain.js';
import { cage } from './hardware.js';
import { nameOn } from './names.js';
import { OPENINGS } from './openings.js';
import { Face, LIME, LIME_D, U, block, prism, win, portal, turn, stoneBay, gable, arc, band } from './eastparts.js';
import { MOTTLED } from '../halls.js';
const DARK = [0.05, 0.048, 0.044], BLIND = [0.62, 0.59, 0.51], W = 1.35;
export const ROWS = [[1, 2.1], [4.4, 1.65], [7.8, 1.65], [11.15, 1.65]];
const run = (a, step, n) => Array.from({ length: n }, (_, i) => a + step * i);
// line: [side, at, places along it, small gables?]; skip: [side, at, from, to, up to this height]
const HALL = {
  594247407: { pitch: 3.3, rows: [[1.1, 2.3], [5.2, 1.75], [9.1, 1.75]], line: [['E', 539.6, [124.7, 128, 131.4, 134.8, 137.9, 143.1, 146.3, 149.6]]], skip: [] },
  594247410: { pitch: 3.5, rows: ROWS, line: [['E', 541.9, run(39.2, 3.6, 6), true], ['W', 529.4, run(41.5, 3.6, 5), true]], skip: [['E', 523.3, 13.4, 19.8, 12]] },
  726163744: { pitch: 4, rows: ROWS, line: [['E', -211.3, [-616.2, -612.8, -608.8, -604.5], true], ['N', -618.9, [-207.5, -199.7]]], skip: [['E', -211.3, -611.2, -606.4, 10.9], ['N', -601.8, -220.6, -216, 10.9]] },
  986070416: { pitch: 3.4, rows: ROWS, line: [['S', 212, run(574.4, 3.55, 8), true], ['S', 209.9, run(575.6, 3.9, 6)]], skip: [['W', 602.2, 197.2, 200.8, 10], ['S', 166.3, 602.8, 609.6, 13]] },
};
export const NEW = Object.keys(HALL).map(Number);
const near = (a, b, e = 0.25) => Math.abs(a - b) < e;
function places(b, h, w) { // [middle, sill, width, height] of a wall's windows
  const uv = turn(-b.ax), p = uv(w[0], w[1]), q = uv(w[2], w[3]), L = Math.hypot(q[0] - p[0], q[1] - p[1]), x = near(p[1], q[1]), i = x ? 0 : 1, side = x ? (q[0] > p[0] ? 'S' : 'N') : q[1] > p[1] ? 'E' : 'W', at = p[1 - i], k = q[i] > p[i] ? 1 : -1;
  if (L < 1.9) return { list: [] }; const own = h.line.find((l) => l[0] === side && near(l[1], at)), low = w[5] < 7;
  const mid = own ? own[2].map((v) => (v - p[i]) * k).filter((s) => s > 0.5 && s < L - 0.5) : L < 3.6 ? [L / 2] : run(L / Math.round(L / h.pitch) / 2, L / Math.round(L / h.pitch), Math.round(L / h.pitch)), wide = L < 3.2 ? 0.8 : W, shut = h.skip.filter((s) => s[0] === side && near(s[1], at));
  const rows = own && low ? [[1.15, 1.45]] : low ? [[1.15, 1.9]] : h.rows, list = [];
  for (const s of mid) for (const [y, t] of rows) { const v = p[i] + k * s; if (y < Math.max(w[4], 0) + 0.3 || y + t > w[5] - 0.25 || shut.some((c) => v > c[2] && v < c[3] && y < c[4])) continue; if (own && low) for (const d of [-0.8, 0, 0.8]) list.push([s + d, y, 0.72, t]); else list.push([s, y, low ? 0.8 : wide, t]); }
  return { list, small: own?.[3] && w[5] > 13 ? mid : null };
}
export function newDorm(b) {
  const h = HALL[b.id]; b.plan = (w) => ({ win: places(b, h, w).list.map((s) => [...s, 12]), belt: w[4] <= 0 ? [0.42, 0.64] : null });
  b.framed = (gbs, tint) => { const T = gbs.trim;
    for (const w of b.w) { const F = new Face([w[0], w[1]], [w[2], w[3]]), { list, small } = places(b, h, w), doors = w[4] > 0 ? [] : (b.portals || []).map((d) => [(d.x - w[0]) * F.d[0] + (d.y - w[1]) * F.d[1], Math.abs((d.x - w[0]) * F.n[0] + (d.y - w[1]) * F.n[1]), d]).filter((d) => d[1] < 0.3);
      for (const [s, y, l, t] of list) { if (doors.some(([c, , d]) => s + l / 2 > c - d.hw - 0.1 && s - l / 2 < c + d.right + 0.1 && y < d.up + d.top + 0.2)) continue; F.flat(T, s - l / 2 - 0.12, s + l / 2 + 0.12, y + t, y + t + 0.24, 0.03, LIME); if (gbs.lite) F.flat(T, s - l / 2 - 0.1, s + l / 2 + 0.1, y - 0.15, y, 0.03, LIME); else F.box(gbs.detail || T, s - l / 2 - 0.1, s + l / 2 + 0.1, 0, 0.08, y - 0.15, y, LIME); }
      for (const s of small || []) smallGable(F, gbs, s, w[5], tint); } };
}
// a small brick gable over a window of the top storey
export function smallGable(F, gbs, s, top, tint) { const T = gbs.trim, S = gbs.roofs.slate, o = 0.44, r = 1.12, lo = top - 0.42, e = top + 0.38, p = e + 1.5, C = [0.95, 0.96, 0.98]; // stands as far out as the gutter it breaks; the slate runs back into the roof, which climbs one to one
        F.box(gbs.plain, s - r, s + r, 0, o, lo, e, tint, true); F.box(T, s - r, s + r, 0, o + 0.03, lo - 0.1, lo, LIME);
        const a = F.P(s - r, o, e), c = F.P(s + r, o, e), m = F.P(s, o, p), d = F.P(s, -2.1, p), a1 = F.P(s - r, -0.6, e), c1 = F.P(s + r, -0.6, e); gbs.plain.tri(a, c, m, [0, 0], [r / 0.8, 0], [r / 1.6, 0.94], tint);
        S.tri(c, c1, d, [0, 0], [0.22, 0], [0.55, 0.4], C); S.tri(c, d, m, [0, 0], [0.55, 0.4], [0, 0.4], C); S.tri(a1, a, d, [0.22, 0], [0, 0], [0.55, 0.4], C); S.tri(a, m, d, [0, 0], [0, 0.4], [0.55, 0.4], C);
        for (const [g, f] of [[s - r, 1], [s + r, -1]]) { const n = [F.P(g - f * 0.1, o + 0.05, e - 0.08), F.P(s, o + 0.05, p), F.P(s, o + 0.05, p + 0.14), F.P(g - f * 0.1, o + 0.05, e + 0.06)]; T.quad(...(f > 0 ? n : [n[1], n[0], n[3], n[2]]), ...U, [0.1, 0.075, 0.06]); }
}
// a course of stone across a gable with a tall upright through it: the cross of these halls
export function crossBand(F, gbs, m, half, e, rise, o) { const y = e + rise * 0.36, h = half * 0.64 - 0.1, T = gbs.trim; F.box(T, m - h, m + h, o - 0.02, o + 0.06, y, y + 0.26, LIME); F.box(T, m - 0.2, m + 0.2, o - 0.02, o + 0.12, y - 0.75, y + 1.35, LIME); }
const pairs = (rows, w, n) => rows.map(([y, t]) => win(w[0], w[1], y, y + t, { n, ring: 0.1, frame: DARK, w: 0.06 }));
const shaft = (P, gbs, tint, pts, top, rows, o = {}) => prism(P, gbs, pts, -1.5, top, { tint, skip: [3], cap: 0.28, courses: [0.44, top - 1.1], wins: (i, L) => pairs(rows, [L / 2, i === 1 ? Math.min(2, L - 0.8) : 0.75], i === 1 ? 2 : 1), ...o });
// what stands before the walls; boxes for the walker are in SOLID of easthalls.js
export const BAYS = { 726163744: [[-211.3, -611], [-209.9, -609.9], [-209.9, -607.7], [-211.3, -606.6]], baumerNorth: [[-216.1, -601.8], [-217.2, -600.5], [-219.4, -600.5], [-220.5, -601.8]], baumerBed: [[-190.3, -603.9], [-188.1, -606.3], [-183.2, -605], [-181.5, -602.7], [-183.4, -601.2], [-186, -600.9], [-188.2, -601.2], [-189.7, -602.2]], 986070416: [[600.3, 174.7], [599, 173.5], [599, 171.3], [600.3, 170.1]], south: [[603.2, 166.4], [604.5, 165], [607.9, 165], [609.2, 166.4]] };
const OAK = [0.36, 0.125, 0.032], INK = [0.17, 0.15, 0.125];
// Baumer's north front (the picture; which side it is: NAIP 2022): the porch stands to the right of the gable's middle, its name on the raised stone of the parapet; sloped stone shoulders at its foot; wall lanterns
// its porch as the door needs it: m the middle of the gable, d the door, o the front of the porch, y the ground before the door over the foot of the hall
const baumerPorch = (F, b) => { const m = F.L / 2, d = m + 1, o = 2.2; return { m, d, o, y: b.sillY ??= Math.max(...[-1, 0, 1].map((e) => TER.h(...F.xy(d + e, o + 0.2)))) - baseOf(b) + 0.06 }; };
export function baumerOpening(b) { const P = turn(b.ax), F = new Face(P(-188.65 + 6.65, -615.1), P(-188.65 - 6.65, -615.1)), { d, o, y } = baumerPorch(F, b), [x, y2] = F.xy(d, o - 0.5); return { id: b.id, x, y: y2, nx: F.n[0], ny: F.n[1], t: [...F.d], half: 1.05, high: 2.25, up: y, own: true, name: 'Baumer Hall', wood: [0.13, 0.05, 0.018] }; }
// the ground under the porch and the vestibule, which the survey lets rise a hand's breadth or two towards the house, level with the ground before the door
export function baumerFloor(b) { if (!TER.t) return; const q = baumerOpening(b), P = (u, o) => [q.x + q.t[0] * u + q.nx * o, q.y + q.t[1] * u + q.ny * o]; TER.t.flatten([P(-3.6, 0), P(3.6, 0), P(3.6, -5), P(-3.6, -5)], baseOf(b) + q.up - 0.06); }
export function baumerFront(P, gbs, tint, look, b) {
  const F = look(P, 'N', -615.1, -188.65, 13.3), T = gbs.trim, N = gbs.fine || T, { m, d, o, y } = baumerPorch(F, b), a = m - 2.4, c = m + 3.7, z = y + 2.85; // y, z: the ground before the door, which lies lower than the floor of the hall, and the foot of the arch
  stoneBay(F, gbs, m, 3.6, 6, 13.3, [[6.3, 7.4], [10, 12.6]], 2, 0.3); for (const s of [-1, 1]) for (const q of [7.75, 8.75]) F.box(T, m + s * 0.75 - 0.6, m + s * 0.75 + 0.6, 0.45, 0.49, q, q + 0.85, LIME_D);
  block(F, gbs, a, c, 0, o, -1.5, 4.5, [{ a: d - 1.05, b: d + 1.05, y0: -1.5, y1: z, r: 1.3, pt: true }, win(a + 0.72, 0.7, 1.1, 3.4, { n: 1, ny: [2.7], ring: 0.12, frame: DARK, w: 0.06 })], { tint, cap: 0.25 }); for (const [x, X] of [[a - 0.04, d - 1.47], [d + 1.47, c + 0.04]]) F.box(T, x, X, o, o + 0.07, 0.42, 0.62, LIME);
  portal(F, gbs, d, 2.1, o, { y0: y, spring: z, rise: 1.3, deep: 0.5, ring: 0.42, oak: OAK, board: true, head: 2.25, opening: OPENINGS.find((q) => q.own && q.id === b.id) });
  F.box(T, d - 1.75, d + 1.75, o - 0.4, o + 0.16, 4.15, 4.9, LIME); for (const e of [-1, 1]) F.box(T, d + e * 1.55 - 0.3, d + e * 1.55 + 0.3, o - 0.45, o + 0.22, 4.9, 5.12, LIME); nameOn(N, F, 'BAUMER HALL', d, 4.41, o + 0.165, INK, { H: 0.2, W: 2.3 });
  for (const e of [-1, 1]) { cage(F, gbs, d + e * 1.72, o + 0.2, 2.35, { w: 0.09, h: 0.46, top: 2.9 }); const x = e < 0 ? a : c; F.box(T, x - 0.3, x + 0.3, o, o + 0.28, 2.35, 2.62, LIME); F.box(gbs.plain, x - 0.27, x + 0.27, o, o + 0.24, -1.5, 2.35, tint, true); }
  const C = look(P, 'N', -618.9, -203.6, 14); stoneBay(C, gbs, 7, 3.1, 0.6, 14.4, ROWS.map(([y, t]) => [y, y + t]), 3, 0.05); for (const s of [3.2, 7, 10.8]) C.box(T, s - 0.45, s + 0.45, -0.3, 0.07, 14.95, 15.75, LIME); // one column of stone between single windows, under a parapet
  shaft(P, gbs, tint, BAYS[726163744], 10.9, ROWS.slice(0, 3)); shaft(P, gbs, tint, BAYS.baumerNorth, 10.9, ROWS.slice(0, 3));
  // the low curved stone wall of the raised bed before the door (its line: NAIP 2022; its height by the picture)
  const L = BAYS.baumerBed, R = [4, 5, 6, 7, 0].map((i) => P(...(i === 0 ? L[0] : L[i]))), g = baseOf(b), hs = R.map(([x, y]) => TER.h(x, y) - g), top = Math.max(...hs) + 0.42; R.unshift(P(...L[3])); hs.unshift(TER.h(...R[0]) - g);
  for (let i = 0; i + 1 < R.length; i++) { const W1 = new Face(R[i + 1], R[i]); W1.box(T, -0.05, W1.L + 0.05, -0.36, 0, Math.min(hs[i], hs[i + 1]) - 0.4, top - 0.09, [0.40, 0.375, 0.32], false, false); W1.box(T, -0.08, W1.L + 0.08, -0.4, 0.05, top - 0.09, top, LIME); }
}
// Dunne's way in (the picture): a canted oriel of two storeys with a parapet over a pointed door in a narrow stone porch, lanterns beside the arch
export function dunneEntrance(P, gbs, look) {
  const T = gbs.trim, N = gbs.fine || T, v = 140.5, F = look(P, 'E', 539.6, v, 5), m = F.L / 2, o = 0.5, y = Math.max(0, TER.h(...F.xy(m, o + 0.6)) - (gbs.base || 0) + 0.02) /* the picture has the foot of the door level with the walk; the hall's own foot lies lower */, bay = (w, f, d, k = 0) => [[539.4, v - w / 2], [539.6 + d, v - f / 2], [539.6 + d, v + f / 2], [539.4, v + w / 2]];
  prism(P, gbs, bay(2.9, 1.55, 1.2), 4, 13.3, { stone: LIME, skip: [3], cap: 0.26, wins: (i, L) => [[5.2, 2.05], [9.1, 2.35]].map(([y, t]) => win(L / 2, i === 1 ? 1.05 : 0.55, y, y + t, { n: i === 1 ? 2 : 1, ny: [y + t * 0.68], ring: 0, frame: DARK, w: 0.06 })) });
  for (const [w, f, d, y0, y1] of [[2.6, 1.4, 1, 3.8, 4], [2.1, 1.1, 0.72, 3.62, 3.8]]) { const q = bay(w, f, d); prism(P, gbs, q, y0, y1, { stone: LIME_D, skip: [3], cap: 0, roof: false }); T.quad(...q.map(([x, y]) => WW(P(x, y), y0)), ...U, LIME_D); } T.quad(...bay(2.9, 1.55, 1.2).map(([x, y]) => WW(P(x, y), 4)), ...U, LIME_D);
  const G = look(P, 'E', 540.8, v, 1.55); for (const [y0, y1] of [[4.72, 5.0], [7.6, 8.75], [11.8, 12.9]]) G.box(T, 0.16, 1.39, 0, 0.035, y0, y1, LIME_D); nameOn(N, G, 'DUNNE HALL', 0.775, 4.3, 0.004, INK, { H: 0.13, W: 1.36 });
  block(F, gbs, m - 1.4, m + 1.4, 0, o, -1.5, 3.62, [{ a: m - 0.8, b: m + 0.8, y0: -1.5, y1: Math.max(2.05, y + 1.97), r: 3.3 - Math.max(2.3, y + 1.97), pt: true }], { stone: LIME, cap: 0 }); portal(F, gbs, m, 1.6, o, { y0: y, spring: Math.max(2.05, y + 1.97), rise: 3.3 - Math.max(2.3, y + 1.97), deep: 0.4, ring: 0.3, oak: OAK, board: true, head: 1.95 });
  for (const e of [-1, 1]) cage(F, gbs, m + e * 1.66, 0.36, 2.75, { w: 0.12, h: 0.44, top: 3.35 });
  const D = look(P, 'E', 539.6, 124, 2); D.box(T, 0.2, 1.8, 0, 0.12, -1, 2.5, LIME); D.flat(T, 0.42, 1.58, 0, 2.2, 0.13, OAK); D.flat(gbs.glass || T, 0.8, 1.2, 1.35, 1.95, 0.14, [1, 1, 1]);
}
// Flaherty's way in from the court (the picture): a brick gable standing a little forward, a stone panel of four casements in it, a deep stone doorway between brick shoulders that step down
export function flahertyEntrance(P, gbs, tint, look) {
  const F = look(P, 'E', 523.3, 16.5, 6), T = gbs.trim, N = gbs.fine || T, m = 3, o = 0.5, q = 4, y = Math.max(0, TER.h(...F.xy(m, q + 0.6)) - (gbs.base || 0) + 0.02); // the porch's depth, width and height: lidar 2017
  gable(F, gbs, 0.2, 5.8, -0.4, o, -1.5, 10.7, 14, [], tint, { back: 4.6 }); crossBand(F, gbs, m, 2.8, 10.7, 3.3, o);
  stoneBay(F, gbs, m, 2.5, 5.1, 9.75, [[5.45, 6.1], [7.4, 9.35]], 2, o); for (const e of [-1, 1]) F.box(T, m + e * 0.52 - 0.4, m + e * 0.52 + 0.4, o + 0.16, o + 0.2, 6.38, 7.05, LIME_D);
  const h = { a: m - 0.95, b: m + 0.95, y0: -1.5, y1: 2.25 + y, r: 1.15, pt: true }; block(F, gbs, m - 2.75, m + 2.75, 0, q, -1.5, 5.05, [{ ...h, a: m - 1.55, b: m + 1.55, y1: 5.05, r: 0, pt: false }], { tint, cap: 0 });
  F.box(T, m - 2.7, m + 2.7, 0, q, 4.95, 5.05, [0.3, 0.29, 0.27]); F.wall(T, m - 1.55, m + 1.55, -1.5, 5.05, [h], q + 0.03, LIME); portal(F, gbs, m, 1.9, q + 0.03, { y0: y, spring: 2.25 + y, rise: 1.15, deep: 0.5, ring: 0.36, oak: OAK, board: true, head: 2.05 });
  for (const e of [-1, 1]) { const at = (x, w) => [m + e * x - w / 2, m + e * x + w / 2]; for (let i = 0; i < 7; i++) F.box(T, ...at(1.55 + (i % 2 ? 0.08 : 0.15), i % 2 ? 0.16 : 0.3), q - 0.02, q + 0.04, 0.62 + i * 0.63, 1.25 + i * 0.63, LIME);
    F.box(T, ...at(2.12, 1.36), 0.4, q + 0.08, 5.05, 5.2, LIME); F.box(gbs.plain, ...at(2.4, 0.7), q - 0.7, q, 5.2, 5.62, tint, true); F.box(T, ...at(2.4, 0.8), q - 0.75, q + 0.08, 5.62, 5.78, LIME); // shoulders of the parapet
    F.box(gbs.plain, ...at(2.78, 0.5), q - 0.9, q + 0.02, -1.5, 2.4, tint, true); F.box(T, ...at(2.8, 0.56), q - 0.95, q + 0.08, 2.4, 2.62, LIME); F.box(T, ...at(2.8, 0.42), q - 0.9, q + 0.02, 2.62, 2.84, LIME); F.box(T, ...at(2.16, 1.3), q, q + 0.07, 0.42, 0.62, LIME);
    cage(F, gbs, m + e * 2.05, q + 0.24, 2.75 + y, { w: 0.12, h: 0.5, top: 3.4 + y }); }
  F.box(T, m - 1.5, m + 1.5, 0.4, q + 0.1, 5.05, 5.22, LIME); nameOn(N, F, 'FLAHERTY HALL', m, 4.52, q + 0.035, [0.45, 0.33, 0.12], { H: 0.2, W: 2.7 });
}
export function johnsonBays(P, gbs, tint, look) {
  shaft(P, gbs, tint, BAYS[986070416], 10.9, ROWS.slice(0, 3)); shaft(P, gbs, tint, BAYS.south, 13, ROWS.slice(0, 3));
  prism(P, gbs, [[602.3, 200.5], [601.2, 199.7], [601.2, 198.3], [602.3, 197.5]], 3.7, 10, { stone: LIME, skip: [3], cap: 0.25, wins: (i, L) => pairs(ROWS.slice(1, 3), [L / 2, i === 1 ? 1.05 : 0.6], 1) }); // the stone oriel on the long wing
  battled(look(P, 'S', 209.9, 585.1, 26.4), gbs, 0, 26.4, 3.95, 0.3, 4.4); battled(look(P, 'E', 571.9, 201.2, 6), gbs, 0, 6, 5.2, 0.3, 3); for (const [u, w] of [[559.3, 3.4], [570.2, 3.4]]) battled(look(P, 'S', 198.2, u, w), gbs, 0, w, 5.2, 0.3, 2.2); battled(look(P, 'W', 557.6, 205.1, 13.8), gbs, 0, 13.8, 5.2, 0.3, 3.4);
  const D = look(P, 'S', 209.9, 599.9, 3.2); block(D, gbs, 0, 3.2, 0, 0.5, -1.5, 4.75, [{ a: 0.7, b: 2.5, y0: -1.5, y1: 2.2, r: 1.1, pt: true }], { stone: LIME, cap: 0.2 }); portal(D, gbs, 1.6, 1.8, 0.5, { y0: 0, spring: 2.2, rise: 1.1, deep: 0.35, ring: 0.3, oak: OAK, board: true, head: 2 });
}
// a low wall's parapet: brick with a stone coping that steps down for a hand's length every few metres
function battled(F, gbs, s0, s1, y, h, step) { const T = gbs.trim, n = Math.max(1, Math.round((s1 - s0) / step)), w = (s1 - s0) / n; F.box(T, s0, s1, -0.3, 0.06, y - 0.16, y + 0.02, LIME); for (let i = 0; i < n; i++) F.box(T, s0 + i * w + (i ? 0.22 : 0), s0 + (i + 1) * w - (i < n - 1 ? 0.22 : 0), -0.28, 0.04, y + 0.02, y + h, LIME); }
// the chapel's blind doorway: a flat stone arch with long and short stones, a small blind window over it
export function chapelFront(F, gbs, m) {
  const T = gbs.trim; const h = { a: m - 1.62, b: m + 1.62, y0: 0.35, y1: 3.95, r: 0.42 }, c = arc(h, 10); F.box(T, m - 2.05, m + 2.05, 0.15, 0.3, -1, 3.95, LIME); // a flat curved head under a moulding
  band(F, T, h, 0.3, 0, 0.42, LIME, 10); band(F, T, h, 0.37, 0.42, 0.56, LIME, 10); band(F, T, h, 0.34, 0, 0.1, LIME_D, 10); F.flat(T, h.a, h.b, 0.35, 3.95, 0.31, BLIND); for (let i = 0; i < 10; i++) T.quad(F.P(c[i][0], 0.31, 3.95), F.P(c[i + 1][0], 0.31, 3.95), F.P(c[i + 1][0], 0.31, c[i + 1][1]), F.P(c[i][0], 0.31, c[i][1]), ...U, BLIND); for (const e of [-1, 1]) F.box(T, m + e * 1.62 - 0.05, m + e * 1.62 + 0.05, 0.3, 0.34, 0.35, 3.95, LIME_D);
  for (let i = 0; i < 5; i++) for (const e of [-1, 1]) F.box(T, m + e * (2.05 + (i % 2 ? 0.14 : 0.3) / 2) - (i % 2 ? 0.07 : 0.15), m + e * (2.05 + (i % 2 ? 0.14 : 0.3) / 2) + (i % 2 ? 0.07 : 0.15), 0.15, 0.3, i * 0.75, i * 0.75 + 0.75, LIME);
  F.flat(T, m - 0.55, m + 0.55, 5.9, 7.6, 0.24, LIME); T.tri(F.P(m - 0.55, 0.24, 7.6), F.P(m + 0.55, 0.24, 7.6), F.P(m, 0.24, 8.4), U[0], U[1], U[2], LIME); F.flat(T, m - 0.3, m + 0.3, 6.15, 7.55, 0.26, BLIND);
  for (const s of [m - F.L / 2 + 0.35, m + F.L / 2 - 0.35]) F.box(gbs.trim, s - 0.4, s + 0.4, 0, 0.3, 5.2, 5.5, LIME); F.box(T, m - F.L / 2, m + F.L / 2, 0.15, 0.27, -1.2, 0.5, LIME, false, false);
  F.box(T, m - 0.1, m + 0.1, -0.1, 0.1, 10.3, 11.7, LIME); F.box(T, m - 0.45, m + 0.45, -0.1, 0.1, 11, 11.2, LIME);
}
// drawn with the lively brick, windows and all (b.mixed in buildings.js)
export const spread = (data) => {
  for (const b of data.buildings) if (MOTTLED.includes(b.id)) b.mixed = true;
  // a tree against the north wall of these low flats had been read as a stair tower: two or three lone cells of the 2017 lidar stand that high, their neighbours at the ground
  const b = data.buildings.find((q) => q.id === 16199922); if (b && b.h > 17) { b.h = 10.42; b.m = b.m.map((m) => (m[5] > 17 ? [...m.slice(0, 5), 5.65, ...m.slice(6)] : m)); b.w = b.w.filter((w) => w[4] < 5).map((w) => (w[5] > 17 ? [...w.slice(0, 5), 5.65, ...w.slice(6)] : w)); }
};
