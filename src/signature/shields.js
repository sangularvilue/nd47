// Jack and Kathy Shields Family Hall: a long range of tall arched windows, the entrance tower with its deep recess, a lower front with halls standing back behind it.
// Page looked at (nothing of it is copied): the architects' view of the street side at facilities.nd.edu, marked there as preliminary. Outline: OpenStreetMap; the lidar of 2017 is older than the hall, so heights are read off the view against its doors.
// Assumed: the number of bays, all sides but the street one, the path to the door.
import { TER, baseOf } from '../terrain.js';
import { Face, win, prism, front, arc, band, lite, LIME, LIME_D, U } from './eastparts.js';
import { look } from './easthalls.js';
import { cage } from './hardware.js';
import { nameOn } from './names.js';

export const SHIELDS = 1458122198;
const W0 = 808.05, T0 = 859, T1 = 874.4, R0 = 880, E0 = 976.55, S = -376.2, TS = -379.9, V2 = -371, TOP = 10.5, LOW = 7.6, HIGH = 12.4, ROOF = '8a8c8c', ID = 866.7;

export function prepareShields(k, data) {
  const b = k.b; b.ax = 0; b.m = []; b.w = []; b.rf = []; b.lv = 2; b.pipes = () => true; const f = (u0, u1, v0, v1, h) => k.wing((u0 + u1) / 2, (v0 + v1) / 2, (u1 - u0) / 2, (v1 - v0) / 2, h - 0.8, 0, 0, 0, ROOF), w = (u0, v0, u1, v1, h, y) => k.wall(u0, v0, u1, v1, h - 0.8, 0, y);
  f(W0, T0, S, -357.35, TOP); f(820, E0, -357.35, -347.8, HIGH); f(T0, E0, V2, -357.35, HIGH); f(855.75, E0, -347.8, -329.15, HIGH); f(890.65, E0, -329.15, -320.05, HIGH); f(925.2, E0, -320.05, -316.25, HIGH); f(E0, 988.25, -348.95, -316.2, HIGH); f(R0, E0, S, V2, LOW);
  b.par = 0.8; w(W0, -357.35, W0, S, TOP); w(820, -357.35, W0, -357.35, TOP); w(820, -347.8, 820, -357.35, HIGH); w(855.75, -347.8, 820, -347.8, HIGH); w(855.75, -329.15, 855.75, -347.8, HIGH); w(890.65, -329.15, 855.75, -329.15, HIGH); w(890.65, -320.05, 890.65, -329.15, HIGH); w(925.2, -320.05, 890.65, -320.05, HIGH); w(925.2, -316.25, 925.2, -320.05, HIGH);
  w(988.25, -316.2, 925.2, -316.2, HIGH); w(988.25, -348.95, 988.25, -316.2, HIGH); w(E0, -348.95, 988.25, -348.95, HIGH); w(E0, V2, E0, -348.95, HIGH); w(E0, S, E0, V2, LOW); w(820, -357.35, T0, -357.35, HIGH, TOP - 0.8); w(T0, -357.35, T0, V2, HIGH, TOP - 0.8); w(E0, V2, E0, V2 + 0.01, HIGH, LOW);
  k.door(ID, TS, 12); data.roads?.push({ t: 'footway', f: 1, w: 3.4, br: 0, n: '', p: [[ID, TS - 0.3], [ID, -390], [ID, -399]] });
}
// a pier with a stone cap and a plain stone drop on its face
function pier(F, gbs, s, w, o0, o1, y0, y1, tint) {
  const T = gbs.trim; F.box(gbs.plain, s - w / 2, s + w / 2, o0, o1, y0, y1, tint, true); F.box(T, s - w / 2 - 0.05, s + w / 2 + 0.05, o0, o1 + 0.05, y1, y1 + 0.42, LIME); F.box(T, s - w / 2 - 0.04, s + w / 2 + 0.04, o0, o1 + 0.06, -1.5, 0.85, LIME);
  const D = gbs.fine || T; F.box(D, s - 0.17, s + 0.17, o1, o1 + 0.09, y1 - 1.15, y1, LIME); F.box(D, s - 0.09, s + 0.09, o1, o1 + 0.06, y1 - 1.55, y1 - 1.15, LIME_D);
}
const slots = (F, gbs, m, n, y, h, o, tint) => { const c = [0.085, 0.062, 0.045]; for (let i = 0; i < n; i++) { const s = m + (i - (n - 1) / 2) * 0.72; F.flat(gbs.fine || gbs.trim, s - 0.15, s + 0.15, y, y + h, o + 0.006, c); } };
// a range of n bays: windows from make(middle), piers between them, slots over them, a stone coping
function range(F, gbs, tint, n, y0, y1, make, { slot = 0, foot = true, w = 1.1, o = 0.42 } = {}) {
  const p = F.L / n, T = gbs.trim; front(F, gbs, tint, 0, F.L, y0, y1, Array.from({ length: n }, (_, i) => make(p * (i + 0.5))), { foot: false }); if (foot) F.box(T, 0, F.L, 0, 0.1, -1.5, 0.82, LIME);
  F.box(gbs.plain, 0, F.L, -0.4, -0.02, y1 - 0.9, y1, tint, true); F.box(T, 0, F.L, -0.42, 0.09, y1, y1 + 0.24, LIME); for (let i = 0; i <= n; i++) { const s = Math.min(F.L - w / 2, Math.max(w / 2, p * i)); if (foot) pier(F, gbs, s, w, 0, o, -1.5, y1 + 0.1, tint); else F.box(gbs.plain, s - w / 2, s + w / 2, 0, o * 0.6, y0, y1 - 0.3, tint, true); if (slot && i < n) slots(F, gbs, p * (i + 0.5), 6, slot, 0.75, 0, tint); }
}
export function drawShields(P, gbs, tint, b) {
  const T = gbs.trim, D = gbs.fine || T, g = Math.max(-0.4, TER.h(ID, TS - 1.2) - baseOf(b)) + 0.03;
  range(new Face(P(W0, S), P(T0, S)), gbs, tint, 7, -1.5, TOP, (m) => win(m, 3.5, 1.2, 6.5, { n: 3, r: 0.75, ny: [2.9, 4.9], ring: 0.24, z: 0.3 }), { slot: 8.5 });
  range(new Face(P(R0, S), P(E0, S)), gbs, tint, 11, -1.5, LOW, (m) => win(m, 3.7, 1.1, 4.1, { n: 4, r: 0.55, ny: [2.6], ring: 0.22, z: 0.28 }));
  range(new Face(P(T1, V2), P(E0, V2)), gbs, tint, 11, 6.7, HIGH, (m) => win(m, 3.4, 9.5, 10.8, { n: 4, ring: 0.14, z: 0.2 }), { foot: false });
  { const F = new Face(P(T1, V2), P(R0, V2)); F.wall(gbs.plain, 0, F.L, -1.5, 6.7, [], 0, tint, true); F.box(T, 0, F.L, 0, 0.1, -1.5, 0.82, LIME); const G = look(P, 'W', R0, (S + V2) / 2, V2 - S); G.wall(gbs.plain, 0, G.L, -1.5, LOW, [], 0, tint, true); G.box(T, 0, G.L, 0, 0.08, -1.5, 0.82, LIME); G.box(T, 0, G.L, -0.42, 0.08, LOW, LOW + 0.24, LIME); }
  // the tower: a middle part between two lower shoulders
  for (const [a, c] of [[T0, 862], [871.4, T1]]) { const q = [[a, TS + 0.8], [c, TS + 0.8], [c, -367], [a, -367]]; prism(P, gbs, q, -1.5, 17.2, { tint, cap: 0.35 }); const F = look(P, 'S', TS + 0.8, (a + c) / 2, c - a), s = a === T0 ? 0.65 : F.L - 0.65; pier(F, gbs, s, 1.3, 0, 0.4, -1.5, 17.4, tint); F.box(T, 0, F.L, 0, 0.1, -1.5, 0.85, LIME); }
  const c = [[862, TS], [871.4, TS], [871.4, -367], [862, -367]]; prism(P, gbs, c, -1.5, 21.2, { tint, cap: 0.35, skip: [0] });
  const F = new Face(P(...c[0]), P(...c[1])), m = F.L / 2, i = -1.15, h = { a: m - 2.35, b: m + 2.35, y0: g, y1: 16.2, r: 0.85, n: 10 }, lo = win(m, 3.5, g, 8, { n: 3, r: 0.6, ny: [g + 2.75, g + 4.6, 6.7], ring: 0, z: 0.2 }), up = win(m, 3.5, 11.6, 15.6, { n: 3, r: 0.7, ny: [13.6], ring: 0, z: 0.2 });
  F.wall(gbs.plain, 0, F.L, -1.5, 21.2, [h], 0, tint, true); F.wall(T, h.a, h.b, g, 17.1, [lo, up], i, LIME, false); for (const w of [lo, up]) lite(F, gbs, w, i);
  T.quad(F.P(h.a, 0, g), F.P(h.a, i, g), F.P(h.a, i, h.y1), F.P(h.a, 0, h.y1), ...U, LIME); T.quad(F.P(h.b, i, g), F.P(h.b, 0, g), F.P(h.b, 0, h.y1), F.P(h.b, i, h.y1), ...U, LIME); T.quad(F.P(h.a, 0.1, g), F.P(h.b, 0.1, g), F.P(h.b, i, g), F.P(h.a, i, g), ...U, LIME_D); { const q = arc(h); for (let j = 0; j + 1 < q.length; j++) T.quad(F.P(q[j][0], i, q[j][1]), F.P(q[j + 1][0], i, q[j + 1][1]), F.P(q[j + 1][0], 0, q[j + 1][1]), F.P(q[j][0], 0, q[j][1]), ...U, LIME_D); }
  band(F, T, h, 0.05, 0, 0.4, LIME); for (const [a, e] of [[h.a - 0.4, h.a], [h.b, h.b + 0.4]]) F.box(T, a, e, 0, 0.05, -1.5, h.y1, LIME); F.box(T, 0, F.L, 0, 0.1, -1.5, g - 0.01, LIME); for (const [a, e] of [[0, h.a - 0.4], [h.b + 0.4, F.L]]) F.box(T, a, e, 0, 0.1, g - 0.01, 0.85, LIME);
  F.box(D, h.a, h.b, i, i + 0.12, 8.75, 8.95, LIME); F.box(D, h.a, h.b, i, i + 0.12, 11.2, 11.4, LIME); if (gbs.fine) { nameOn(D, F, 'SHIELDS', m, 10.05, i + 0.01, [0.08, 0.08, 0.08], { H: 0.42 }); nameOn(D, F, 'FAMILY HALL', m, 9.4, i + 0.01, [0.08, 0.08, 0.08], { H: 0.36 }); }
  { const o = i + 0.12, a = m - 1.05, e = m + 1.05, OAK = [0.34, 0.15, 0.06]; F.box(T, a - 0.12, e + 0.12, i - 0.1, o - 0.02, g, g + 2.75, OAK); F.box(D, m - 0.02, m + 0.02, o - 0.02, o, g, g + 2.45, [0.1, 0.05, 0.02]); for (const s of [m - 0.52, m + 0.52]) { F.flat(gbs.glass || gbs.units, s - 0.36, s + 0.36, g + 0.3, g + 2.3, o + 0.002, [1, 1, 1]); F.box(D, s + (s < m ? 0.4 : -0.46), s + (s < m ? 0.46 : -0.4), o, o + 0.07, g + 0.95, g + 1.3, [0.2, 0.15, 0.08]); } }
  for (const s of [0.72, F.L - 0.72]) pier(F, gbs, s, 1.44, 0, 0.5, -1.5, 20.6, tint); slots(F, gbs, m, 9, 18.6, 0.95, 0, tint); F.box(T, m - 2.6, m + 2.6, -0.5, 0.12, 21.5, 22.0, LIME); for (const s of [h.a - 0.95, h.b + 0.95]) cage(F, gbs, s, 0.24, 3.3, { w: 0.13, h: 1.1, top: 4.8 });
}
export const SHIELDS_SOLIDS = [[[T0, TS + 0.8], [862, TS], [871.4, TS], [T1, TS + 0.8], [T1, S], [T0, S]]];
