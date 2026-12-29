// Dunne, Flaherty, Baumer and Johnson Family Halls: one casement of two lights to a bay under a stone head, small brick gables over the top windows, bays.
// Count, spacing and form by eye from the halls' pages (tour.nd.edu, residentiallife.nd.edu). Lidar 2017 gives Dunne and Flaherty their heights;
// Baumer and Johnson are younger than it, so their storeys (3.4 m) follow Flaherty and their eaves the proportions of the pictures. Sides no picture shows repeat the seen ones: a guess.
import { Face, LIME, U, block, prism, win, portal, turn } from './eastparts.js';
import { MOTTLED } from '../halls.js';
const DARK = [0.05, 0.048, 0.044], BLIND = [0.62, 0.59, 0.51], W = 1.35;
export const ROWS = [[1, 2.1], [4.4, 1.65], [7.8, 1.65], [11.15, 1.65]];
const run = (a, step, n) => Array.from({ length: n }, (_, i) => a + step * i);
// line: [side, at, places along it, small gables?]; skip: [side, at, from, to, up to this height]
const HALL = {
  594247407: { pitch: 3.3, rows: [[1.1, 2.3], [5.2, 1.75], [9.1, 1.75]], line: [], skip: [] },
  594247410: { pitch: 3.5, rows: ROWS, line: [['E', 541.9, run(39.2, 3.6, 6), true], ['W', 529.4, run(41.5, 3.6, 5), true]], skip: [] },
  726163744: { pitch: 4, rows: ROWS, line: [['W', -195.3, [-661.2, -652, -643.8, -637], true], ['S', -632.6, [-207.2, -200]]], skip: [['W', -195.3, -654.6, -649.4, 10.9]] },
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
  b.framed = (gbs, tint) => { const T = gbs.trim, S = gbs.roofs.slate;
    for (const w of b.w) { const F = new Face([w[0], w[1]], [w[2], w[3]]), { list, small } = places(b, h, w), doors = w[4] > 0 ? [] : (b.portals || []).map((d) => [(d.x - w[0]) * F.d[0] + (d.y - w[1]) * F.d[1], Math.abs((d.x - w[0]) * F.n[0] + (d.y - w[1]) * F.n[1]), d]).filter((d) => d[1] < 0.3);
      for (const [s, y, l, t] of list) { if (doors.some(([c, , d]) => s + l / 2 > c - d.hw - 0.1 && s - l / 2 < c + d.right + 0.1 && y < d.up + d.top + 0.2)) continue; F.flat(T, s - l / 2 - 0.12, s + l / 2 + 0.12, y + t, y + t + 0.24, 0.03, LIME); if (gbs.lite) F.flat(T, s - l / 2 - 0.1, s + l / 2 + 0.1, y - 0.15, y, 0.03, LIME); else F.box(gbs.detail || T, s - l / 2 - 0.1, s + l / 2 + 0.1, 0, 0.08, y - 0.15, y, LIME); }
      for (const s of small || []) { const o = 0.44, r = 1.12, lo = w[5] - 0.42, e = w[5] + 0.38, p = e + 1.5, C = [0.95, 0.96, 0.98]; // stands as far out as the gutter it breaks; the slate runs back into the roof, which climbs one to one
        F.box(gbs.plain, s - r, s + r, 0, o, lo, e, tint, true); F.box(T, s - r, s + r, 0, o + 0.03, lo - 0.1, lo, LIME);
        const a = F.P(s - r, o, e), c = F.P(s + r, o, e), m = F.P(s, o, p), d = F.P(s, -2.1, p), a1 = F.P(s - r, -0.6, e), c1 = F.P(s + r, -0.6, e); gbs.plain.tri(a, c, m, [0, 0], [r / 0.8, 0], [r / 1.6, 0.94], tint);
        S.tri(c, c1, d, [0, 0], [0.22, 0], [0.55, 0.4], C); S.tri(c, d, m, [0, 0], [0.55, 0.4], [0, 0.4], C); S.tri(a1, a, d, [0.22, 0], [0, 0], [0.55, 0.4], C); S.tri(a, m, d, [0, 0], [0, 0.4], [0.55, 0.4], C);
        for (const [g, f] of [[s - r, 1], [s + r, -1]]) { const n = [F.P(g - f * 0.1, o + 0.05, e - 0.08), F.P(s, o + 0.05, p), F.P(s, o + 0.05, p + 0.14), F.P(g - f * 0.1, o + 0.05, e + 0.06)]; T.quad(...(f > 0 ? n : [n[1], n[0], n[3], n[2]]), ...U, [0.1, 0.075, 0.06]); } } } };
}
// a course of stone across a gable with a tall upright through it: the cross of these halls
export function crossBand(F, gbs, m, half, e, rise, o) { const y = e + rise * 0.36, h = half * 0.64 - 0.1, T = gbs.trim; F.box(T, m - h, m + h, o - 0.02, o + 0.06, y, y + 0.26, LIME); F.box(T, m - 0.2, m + 0.2, o - 0.02, o + 0.12, y - 0.75, y + 1.35, LIME); }
const pairs = (rows, w, n) => rows.map(([y, t]) => win(w[0], w[1], y, y + t, { n, ring: 0.1, frame: DARK, w: 0.06 }));
const shaft = (P, gbs, tint, pts, top, rows, o = {}) => prism(P, gbs, pts, -1.5, top, { tint, skip: [3], cap: 0.28, courses: [0.44, top - 1.1], wins: (i, L) => pairs(rows, [L / 2, i === 1 ? Math.min(2, L - 0.8) : 0.75], i === 1 ? 2 : 1), ...o });
// what stands before the walls; boxes for the walker are in SOLID of easthalls.js
export const BAYS = { 726163744: [[-195.3, -649.6], [-196.7, -650.9], [-196.7, -653.1], [-195.3, -654.4]], 986070416: [[600.3, 174.7], [599, 173.5], [599, 171.3], [600.3, 170.1]], south: [[603.2, 166.4], [604.5, 165], [607.9, 165], [609.2, 166.4]] };
export function baumerBay(P, gbs, tint) { shaft(P, gbs, tint, BAYS[726163744], 10.9, ROWS.slice(0, 3)); }
export function johnsonBays(P, gbs, tint, look) {
  shaft(P, gbs, tint, BAYS[986070416], 10.9, ROWS.slice(0, 3)); shaft(P, gbs, tint, BAYS.south, 13, ROWS.slice(0, 3));
  prism(P, gbs, [[602.3, 200.5], [601.2, 199.7], [601.2, 198.3], [602.3, 197.5]], 3.7, 10, { stone: LIME, skip: [3], cap: 0.25, wins: (i, L) => pairs(ROWS.slice(1, 3), [L / 2, i === 1 ? 1.05 : 0.6], 1) }); // the stone oriel on the long wing
  const D = look(P, 'S', 209.9, 599.9, 3.2); block(D, gbs, 0, 3.2, 0, 0.5, -1.5, 4.5, [{ a: 0.7, b: 2.5, y0: -1.5, y1: 2.1, r: 0.95, pt: true }], { stone: LIME, cap: 0.2 }); portal(D, gbs, 1.6, 1.8, 0.5, { y0: 0, spring: 2.1, rise: 0.95, deep: 0.35, ring: 0.3, oak: [0.42, 0.15, 0.035], head: 1.95 });
}
// the chapel's blind doorway: a flat stone arch with long and short stones, a small blind window over it
export function chapelFront(F, gbs, m) {
  const T = gbs.trim; F.box(T, m - 2.05, m + 2.05, 0.15, 0.32, -1, 4.55, LIME); F.box(T, m - 1.6, m + 1.6, 0.15, 0.36, 4.55, 4.85, LIME); F.flat(T, m - 1.5, m + 1.5, 0.2, 4.2, 0.33, BLIND);
  for (let i = 0; i < 6; i++) for (const e of [-1, 1]) F.box(T, m + e * (2.05 + (i % 2 ? 0.14 : 0.3) / 2) - (i % 2 ? 0.07 : 0.15), m + e * (2.05 + (i % 2 ? 0.14 : 0.3) / 2) + (i % 2 ? 0.07 : 0.15), 0.15, 0.3, i * 0.75, i * 0.75 + 0.75, LIME);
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
