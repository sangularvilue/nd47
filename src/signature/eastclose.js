// The buildings of the east side that had only been seen from afar: Radiation Research, the greenhouse of Galvin, the entrance of the Rolfs Sports Recreation Center; the bicycle shelter behind McCourtney, picnic tables at Grace.
// Radiation Research: a grid of pale posts and breast walls, three rows of dark glass; clarklab.nd.edu/contact (view from the Library, far off), Indiana imagery 2022 (28 bays along the north side, 9 across the ends, wide paved
// entrances north and south, a narrow one in the south), lidar 2017 (walls 12.4 m, roof 11.8, top storey 14.6, platforms half a metre high before both entrances).
// Galvin's greenhouse: a glass lean-to on a brick base with an open terrace round it, the base rounded at its east end; Indiana imagery 2022, lidar 2017 (base 9.9 m, glass 13.8 falling to 11.7).
// Rolfs Recreation: a half-round porch 5 m high, over it a glass-roofed passage 12 m high that runs back over the hall, two low rooms with pebbled roofs at the west corners; Indiana imagery 2022, lidar 2017.
// The shelter: a translucent half-barrel 15 m long on posts, seven tables: Indiana imagery 2022; its height (2.6 m) and posts assumed.
// East plant: four wide windows high in the south wall, two lagged pipes from there to the cold-water tank, a white tank at the north-east corner; Indiana imagery 2022; heights assumed.
// Assumed: the doors, windows and brick of the porch of Rolfs, the glass over its doors; the look of the doors of Radiation Research, the closed walls of its top storey, that the base of the greenhouse has no windows, the glazing bars of its upright sides.
import { W } from '../geo.js';
import { baseOf, TER } from '../terrain.js';
import { Face, turn, shade, LIME, LIME_D, U, B } from './eastparts.js';
import { STEEL, leaf, lobby, sill } from './hardware.js';
import { box, look, reworker } from './easthalls.js';

const RAD = 16109829, GALVIN = 16109842, REC = 16461612, GRACE = 152170414, MCE = 1210825305, PLANT = 986070427;
const line = (P, d, at, a, c) => { const F = look(P, d, at, (a + c) / 2, c - a), up = d === 'E' || d === 'S'; return [F, (x) => (up ? x - a : c - x)]; };
const PALE = [0.47, 0.435, 0.365], PALE_D = [0.39, 0.36, 0.30], DK = [0.035, 0.034, 0.033], CONC = [0.40, 0.385, 0.35];

// ---- Radiation Research: side, its plane, from, to, bays, the bays with doors
const R = { u0: 305.2, u1: 356.8, v0: -222, v1: -196.8, top: 12.4, st: 3.95, plat: 0.6 };
const SIDES = [['N', R.v1, R.u0, R.u1, 28, [12, 16]], ['S', R.v0, R.u0, R.u1, 28, [12, 16], [7, 8]], ['E', R.u1, R.v0, R.v1, 9], ['W', R.u0, R.v0, R.v1, 9]];
// platforms before the wide doors: middle, half width, depth; three steps down on the long side
const PLATS = [['N', R.v1, 331, 5.6, 2.6], ['S', R.v0, 331, 8, 2.6]], STEP = 0.34, NS = 3;

// ---- Galvin: the base of the greenhouse in plan, counter-clockwise from the hall's west end; the glass
const BASE = [[483.4, -324.2], [483.3, -334.9], [492.4, -334.6], [492.5, -331.3], [503.6, -330.8], [503.6, -334.7], [507.3, -334.6], [507.4, -336.2], [510.8, -337.0], [513.6, -336.9], [515.7, -336.0], [517.1, -334.2], [517.6, -331.8], [517.3, -329.4], [516.6, -327], [516.5, -322.6]];
const GLASS = { x0: 485.1, x1: 514.6, y0: -324.6, y1: -331.2, x2: 508.6, y2: -332.9, h0: 13.8, k: 0.33, floor: 8.95, lean: 0.045 };
const gy = (x, d) => GLASS.y0 + (x - 485) * GLASS.lean - d; // d: metres south of the hall's wall

// ---- Rolfs: middle and radius of the round porch, half width of the passage, its front and back
const Q = { u: 685.6, v: -355.3, r: 11.9, h: 5, w: 2.75, f: 673.5, g: 677.4, e: 698.5, eave: 10.8, top: 12.1 };
const ARC = Array.from({ length: 21 }, (_, i) => { const a = (96.5 + 167 * i / 20) * Math.PI / 180; return [Q.u + Math.cos(a) * Q.r, Q.v + Math.sin(a) * Q.r]; });
const FIRE = 235217117, FIRE_TABLES = [[262.88, 230.55, 1.55], [265.03, 230.83, 1.55]], TABLES = [[434.7, 188.9, 0.6], [437.3, 186.4, 0.6], [440.8, 183.3, 0.6], [447.8, 179.2, 0.3], [452.9, 179.5, 0.3], [441, 179.9, 0.5]], SHED = [[676.0, 45.3], [691.6, 46.2]];

export function prepareClose(data) {
  const on = reworker(data);
  on(REC, (k) => { const b = k.b, near = (a, c) => Math.abs(a - c) < 0.3; k.drop((p, q) => Math.min(p[0], q[0]) < 684.6 || near(p[1], q[1]) && near(p[1], -315.5) && p[0] < 699 || near(p[1], -392.6) && near(q[1], -392.6) && p[0] < 699); k.dropWing(([u], m) => u < 694 || m[6] === 2);
    const lo = 5.1, hi = 8.9, G = 'a39a8a'; k.wing(691.35, -324.6, 7.15, 9.1, lo, 0, 0, 0, G); k.wing(691.35, -385, 7.15, 7.6, lo, 0, 0, 0, G); k.wing(691.35, -355.55, 7.15, 21.85, hi, 0, 0, 0, '4b4c4d');
    k.wall(698.5, -315.5, 684.2, -315.5, lo); k.wall(684.2, -392.6, 698.5, -392.6, lo); k.wall(684.2, -315.5, 684.2, -333.7, lo); k.wall(684.2, -333.7, 684.2, -343.6, hi); k.wall(684.2, -343.6, 684.2, -367, hi, 0, 4.9); k.wall(684.2, -367, 684.2, -377.4, hi); k.wall(684.2, -377.4, 684.2, -392.6, lo);
    k.wall(698.5, -315.5, 698.5, -333.7, hi, 0, lo); k.wall(698.5, -377.4, 698.5, -392.6, hi, 0, lo); k.wall(698.5, -333.7, 684.2, -333.7, hi, 0, lo); k.wall(684.2, -377.4, 698.5, -377.4, hi, 0, lo); (b.ways ||= []).push([...turn(b.ax)(Q.f, Q.v), 6], [...turn(b.ax)(680, Q.v), 12]); });
  on(RAD, (k) => { const b = k.b, P = turn(b.ax); b.par = 0.6; b.plan = () => 'own'; b.pipes = () => true; (b.ways ||= []).push([...P(331, R.v1), 7.2], [...P(331, R.v0), 9], [...P(319, R.v0), 1.6]); b.apron = [[...P(331, R.v0), 8], [...P(319, R.v0), 0.9]]; // what stands in the yard keeps off them (landmarks.js)
    for (const [u, v, q, w] of [[331, R.v1 + 3.4, R.v1 + 9.6, 7.2], [331, R.v0 - 3.4, R.v0 - 7.2, 6]]) data.roads.push({ t: 'footway', f: 1, w, br: 0, n: '', p: [P(u, v), P(u, q)] }); });
  on(MCE, () => data.roads.push({ t: 'footway', f: 1, w: 2.4, br: 0, n: '', p: [[661.4, 79.1], [667.4, 79.3]] })); // to the west door
  on(GALVIN, (k) => { (k.b.ways ||= []).push([498, -323, 19]); });
}

function radiation(b, gbs) {
  const P = turn(b.ax), T = gbs.trim, G = gbs.glass || gbs.units, D = gbs.fine || gbs.detail || T;
  for (const [d, at, a, c, n, ...doors] of SIDES) {
    const [F] = line(P, d, at, a, c), p = F.L / n, open = (i) => doors.some(([k, m]) => i >= k && i < m);
    for (let s = 0; s < 3; s++) { const y = s * R.st, g0 = y + 1.75, g1 = y + 3.6, bay = [];
      for (let i = 0; i < n; i++) { if (!s && open(i)) continue; F.flat(G, i * p, (i + 1) * p, g0, g1 + 0.3, -0.2, [1, 1, 1]); if (bay.length && bay.at(-1)[1] === i) bay.at(-1)[1] = i + 1; else bay.push([i, i + 1]); }
      for (const [i, j] of bay) { F.box(T, i * p, j * p, -0.22, 0, s ? y - 0.35 : -1.5, g0, PALE_D, false, false); F.flat(D, i * p, j * p, g0, g0 + 0.07, -0.18, DK); F.flat(D, i * p, j * p, g1 - 0.06, g1, -0.18, DK); }
      if (s === 0) for (const [k, m] of doors) F.box(T, k * p, m * p, -0.22, 0, g1 - 0.05, g1 + 0.02, PALE_D, false, false); }
    F.box(T, -0.02, F.L + 0.02, -0.3, 0.04, 3 * R.st - 0.35, R.top, PALE); F.box(T, -0.06, F.L + 0.06, -0.32, 0.08, R.top, R.top + 0.07, [0.6, 0.59, 0.56]);
    for (let i = 0; i <= n; i++) { const s = i * p, e = i === 0 ? [0.02, 0.3] : i === n ? [0.3, 0.02] : [0.15, 0.15]; F.box(T, s - e[0], s + e[1], -0.22, 0.34, -1.5, R.top + 0.1, PALE, false, false); }
    for (const [k, m] of doors) { const y0 = m - k > 1 ? R.plat : Math.max(0.05, TER.h(...F.xy((k + m) / 2 * p, 0.4)) - baseOf(b) + 0.04), t = y0 + 2.45; // glazed doors between the posts, a light over them
      F.flat(T, k * p, m * p, -1.5, y0, -0.2, PALE_D);
      for (let i = k; i < m; i++) { const s0 = i * p + 0.15, s1 = (i + 1) * p - 0.15, c = (s0 + s1) / 2, o = -0.2; lobby(F, gbs, s0, s1, y0, 3.55, o, y0); for (const [x0, x1, h0, h1] of [[s0, s0 + 0.07, y0, 3.55], [s1 - 0.07, s1, y0, 3.55], [s0, s1, t, t + 0.09], [s0, s1, 3.47, 3.55], [c - 0.06, c + 0.06, y0, t], [s0, s1, y0, y0 + 0.2]]) F.box(T, x0, x1, o, o + 0.06, h0, h1, DK, false, false);
        if (!gbs.lite) for (const e of [0, 1]) leaf(F, gbs, e ? c : s0, e ? s1 : c, y0, t, o + 0.06, e ? -1 : 1, { metal: STEEL, plate: null }); sill(F, gbs, s0, s1, y0, o, 1.4); } }
  }
  for (const [d, at, m, h, deep] of PLATS) { const F = look(P, d, at, m, 2 * h), L = 2 * h, g = Math.min(...[0.1, 0.5, 0.9].map((q) => TER.h(...F.xy(L * q, deep + 1.2)))) - baseOf(b), r = (R.plat - g) / NS;
    F.box(T, 0, L, 0, deep, -1.5, R.plat, CONC, false, false); for (let i = 1; i < NS; i++) F.box(T, 0, L, deep + (i - 1) * STEP, deep + i * STEP, -1.5, R.plat - i * r, CONC, false, false); }
  // the top storey, set back
  const X = [311.1, 352.1, -215.1, -204]; for (const [d, at, a, c, n] of [['N', X[3], X[0], X[1], 11], ['S', X[2], X[0], X[1], 11], ['E', X[1], X[2], X[3], 3], ['W', X[0], X[2], X[3], 3]]) { const [F] = line(P, d, at, a, c), p = F.L / n; F.flat(T, 0, F.L, 11.5, 14.55, 0, PALE_D); F.box(T, -0.05, F.L + 0.05, -0.3, 0.08, 14.55, 14.8, PALE); for (let i = 0; i <= n; i++) F.box(T, Math.max(0, i * p - 0.13), Math.min(F.L, i * p + 0.13), 0, 0.2, 11.5, 14.6, PALE, false, false); }
}
// the steps and platforms, to walk on
export function closeGround(data) {
  const b = data.buildings.find((q) => q.id === RAD); if (!b?.plan) return []; const P = turn(b.ax), z = baseOf(b);
  return PLATS.map(([d, at, m, h, deep]) => { const F = look(P, d, at, m, 2 * h), L = 2 * h, far = deep + (NS - 1) * STEP, g = Math.min(...[0.1, 0.5, 0.9].map((q) => TER.h(...F.xy(L * q, deep + 1.2)))) - z, r = (R.plat - g) / NS, C = [F.xy(0, 0), F.xy(L, 0), F.xy(0, far), F.xy(L, far)];
    return { level: null, x0: Math.min(...C.map((q) => q[0])), x1: Math.max(...C.map((q) => q[0])), y0: Math.min(...C.map((q) => q[1])), y1: Math.max(...C.map((q) => q[1])), h: (x, y) => { const dx = x - F.p[0], dy = y - F.p[1], s = dx * F.d[0] + dy * F.d[1], o = dx * F.n[0] + dy * F.n[1]; return s < 0 || s > L || o < 0 || o > far ? null : z + R.plat - Math.max(0, Math.ceil((o - deep) / STEP)) * r; } }; });
}

function greenhouse(b, gbs, tint) {
  const T = gbs.trim, G = gbs.glass || gbs.units, D = gbs.detail || T, FR = [0.30, 0.34, 0.37], N = BASE.length, q = GLASS, top = 9.75, h = (x, d) => q.h0 - q.k * d;
  let run = 0; for (let i = 0; i + 1 < N; i++) { const F = new Face(BASE[i], BASE[i + 1]), L = F.L, uv = (s, y) => [(run + s) / B, y / B]; gbs.plain.quad(F.P(0, 0, -1.5), F.P(L, 0, -1.5), F.P(L, 0, top), F.P(0, 0, top), uv(0, -1.5), uv(L, -1.5), uv(L, top), uv(0, top), tint); run += L; // the bricks run on round the curve
    F.box(T, -0.06, L + 0.06, -0.42, 0.06, top, top + 0.17, LIME); if (!gbs.lite) F.flat(gbs.detail || T, 0, L, -1.5, 0.25, 0.012, LIME_D); const I = new Face(BASE[i + 1], BASE[i]); I.flat(gbs.plain, 0, L, q.floor, top, 0.34, tint, true); }
  for (const p of [BASE.slice(0, 3).concat([[492.5, -331.3], [492.5, -323.8]]), [[492.5, -331.3], [503.6, -330.8], [503.6, -323.2], [492.5, -323.8]], [[503.6, -323.2], ...BASE.slice(5, 7), BASE[15]], [BASE[6], ...BASE.slice(7)]]) for (let i = 1; i + 1 < p.length; i++) gbs.roofs.flat.tri(...[p[0], p[i], p[i + 1]].map((v) => W(v, q.floor)), ...[p[0], p[i], p[i + 1]].map((v) => v.map((t) => t / 4)), [0.8, 0.8, 0.8]);
  // the lean-to: x from, to, depth; panes 1.57 m wide, a stouter bar at every other one
  const part = (x0, x1, deep) => { const n = Math.round((x1 - x0) / 1.57), w = (x1 - x0) / n, A = (x, d, y) => W([x, gy(x, d)], y); for (let i = 0; i < n; i++) { const a = x0 + i * w, c = a + w; for (let j = 0; j < 2; j++) { const d0 = deep * j / 2, d1 = deep * (j + 1) / 2; G.quad(A(a, d1, h(a, d1)), A(c, d1, h(c, d1)), A(c, d0, h(c, d0)), A(a, d0, h(a, d0)), ...U, [1, 1, 1]); } G.quad(A(a, deep, q.floor), A(c, deep, q.floor), A(c, deep, h(c, deep)), A(a, deep, h(a, deep)), ...U, [1, 1, 1]); }
    for (let i = 0; i <= n; i++) { const x = x0 + i * w, t = i % 2 ? 0.035 : 0.065, g = i % 2 ? D : T; g.quad(A(x - t, deep + 0.03, h(x, deep) + 0.05), A(x + t, deep + 0.03, h(x, deep) + 0.05), A(x + t, 0, h(x, 0) + 0.05), A(x - t, 0, h(x, 0) + 0.05), ...U, FR); g.quad(A(x - t, deep + 0.04, q.floor), A(x + t, deep + 0.04, q.floor), A(x + t, deep + 0.04, h(x, deep) + 0.05), A(x - t, deep + 0.04, h(x, deep) + 0.05), ...U, FR); }
    for (const d of [0.04, 0.25, 0.5, 0.75, 1].map((f) => f * deep)) (d === deep || d < 0.3 ? T : D).quad(A(x0, d + 0.04, h(x0, d) + 0.045), A(x1, d + 0.04, h(x1, d) + 0.045), A(x1, d - 0.04, h(x1, d) + 0.055), A(x0, d - 0.04, h(x0, d) + 0.055), ...U, FR);
    for (const y of [q.floor + 0.02, q.floor + 1.3, h(0, deep) - 0.1]) D.quad(A(x0, deep + 0.045, y), A(x1, deep + 0.045, y), A(x1, deep + 0.045, y + 0.09), A(x0, deep + 0.045, y + 0.09), ...U, FR);
    for (const [x, e] of [[x0, -1], [x1, 1]]) { const v = [A(x, 0, q.floor), A(x, deep, q.floor), A(x, deep, h(x, deep)), A(x, 0, h(x, 0))]; G.quad(...(e < 0 ? v : [v[1], v[0], v[3], v[2]]), ...U, [1, 1, 1]); for (const d of [0.33, 0.66, 1]) { const p = [A(x + e * 0.02, deep * d - 0.06, q.floor), A(x + e * 0.02, deep * d, q.floor), A(x + e * 0.02, deep * d, h(x, deep * d)), A(x + e * 0.02, deep * d - 0.06, h(x, deep * d - 0.06))]; D.quad(...(e < 0 ? p : [p[1], p[0], p[3], p[2]]), ...U, FR); } } };
  part(q.x0, q.x2, 6.6); part(q.x2, q.x1, 8.3);
}
function passage(b, gbs, tint) {
  const P = turn(b.ax), T = gbs.trim, D = gbs.fine || gbs.detail || T, G = gbs.glass || gbs.units, WHITE = [1, 1, 1], M = [0.36, 0.38, 0.39]; let run = 0;
  for (let i = 0; i < 20; i++) { const F = new Face(P(...ARC[i]), P(...ARC[i + 1])), L = F.L, m = L / 2, win = i % 2 && i !== 9 && i !== 10 ? { a: m - 0.6, b: m + 0.6, y0: 0.9, y1: 3.2 } : null; F.wall(gbs.plain, 0, L, -1.5, 4.8, win ? [win] : [], 0, tint, true); if (win) F.fill(gbs, win, 0, { z: 0.22, rev: LIME_D, frame: DK, t: 0.06, ny: [2.5], sill: LIME }); run += L;
    F.box(T, -0.03, L + 0.03, 0, 0.06, 0.55, 0.7, LIME, false, false); F.box(T, -0.04, L + 0.04, -0.35, 0.08, 4.8, 5, LIME); const a = P(...ARC[i]), c = P(...ARC[i + 1]), o = P(Q.u, Q.v), k = [o, a, c]; gbs.roofs.flat.tri(...k.map((p) => W(p, 4.65)), ...k.map((p) => p.map((v) => v / 4)), [0.75, 0.75, 0.75]); }
  // the passage: brick front with its doors and the glass over them, sides above the low roofs, the glass roof
  const F = look(P, 'W', Q.f, Q.v, 2 * Q.w), L = F.L, m = L / 2, y = Math.max(0.03, TER.h(...F.xy(m, 0.5)) - baseOf(b) + 0.03), door = { a: m - 1.7, b: m + 1.7, y0: y, y1: 9.4 };
  F.wall(gbs.plain, 0, L, -1.5, Q.eave, [door], 0, tint, true); F.fill(gbs, { ...door, y0: y + 2.7 }, 0, { z: 0.4, rev: tint, gb: gbs.plain, frame: DK, nx: [1 / 3, 2 / 3], ny: [4.6, 6.3, 8], sill: null });
  for (const [s, e] of [[door.a, 1], [door.b, -1]]) { const v = [F.P(s, 0, y), F.P(s, -0.4, y), F.P(s, -0.4, y + 2.7), F.P(s, 0, y + 2.7)]; gbs.plain.quad(...(e > 0 ? v : [v[1], v[0], v[3], v[2]]), [0, 0], [0.25, 0], [0.25, 1.7], [0, 1.7], tint); }
  lobby(F, gbs, door.a, door.b, y, y + 2.7, -0.4, y); for (let i = 0; i < 4; i++) { const a = door.a + i * 0.85, c = a + 0.85; for (const [p, q, h0, h1] of [[a, a + 0.06, y, y + 2.7], [c - 0.06, c, y, y + 2.7], [a, c, y, y + 0.22], [a, c, y + 2.2, y + 2.32]]) F.box(T, p, q, -0.4, -0.35, h0, h1, DK, false, false); if (!gbs.lite) leaf(F, gbs, a, c, y, y + 2.2, -0.35, i % 2 ? -1 : 1, { metal: STEEL, plate: null }); } sill(F, gbs, door.a, door.b, y, -0.4, 1.4);
  gbs.plain.tri(F.P(0, 0, Q.eave), F.P(L, 0, Q.eave), F.P(m, 0, Q.top), [0, 0], [L / B, 0], [m / B, 0.8], tint); F.box(T, -0.05, L + 0.05, -0.3, 0.06, Q.eave - 0.12, Q.eave + 0.06, LIME); for (const e of [0, 1]) { const A = F.P(e ? L + 0.06 : -0.06, 0.05, Q.eave), C = F.P(m, 0.05, Q.top), t = 0.2, U2 = (p) => [p[0], p[1] + t, p[2]], v = e ? [C, A, U2(A), U2(C)] : [A, C, U2(C), U2(A)]; T.quad(...v, ...U, LIME); }
  for (const [d, v] of [['N', Q.v + Q.w], ['S', Q.v - Q.w]]) { const [S0, S] = line(P, d, v, Q.f, Q.e), a = Math.min(S(Q.f), S(Q.e)), c = Math.max(S(Q.f), S(Q.e)); S0.flat(gbs.plain, a, c, 4.6, Q.eave, 0, tint, true); S0.box(T, a, c, -0.2, 0.08, Q.eave - 0.12, Q.eave + 0.06, M, false, false); }
  { const E = look(P, 'E', Q.e, Q.v, 2 * Q.w); E.flat(gbs.plain, 0, E.L, 8.8, Q.eave, 0, tint, true); gbs.plain.tri(E.P(0, 0, Q.eave), E.P(E.L, 0, Q.eave), E.P(m, 0, Q.top), [0, 0], [E.L / B, 0], [m / B, 0.8], tint); }
  const n = 14, w = (Q.e - Q.g) / n, A = (u, e, f, up = 0) => W(P(u, Q.v + e * Q.w * (1 - f)), Q.eave + 0.05 + (Q.top - Q.eave) * f + up); for (const e of [-1, 1]) { const side = (g, u0, u1, f0, f1, up, col) => { const v = [A(u0, e, f0, up), A(u1, e, f0, up), A(u1, e, f1, up), A(u0, e, f1, up)]; g.quad(...(e < 0 ? v : [v[1], v[0], v[3], v[2]]), ...U, col); };
    side(gbs.roofs.flat, Q.f, Q.g, 0, 1, 0, [0.7, 0.7, 0.7]); for (let i = 0; i < n; i++) side(G, Q.g + i * w, Q.g + (i + 1) * w, 0, 1, 0, WHITE); for (let i = 0; i <= n; i++) side(T, Q.g + i * w - 0.05, Q.g + i * w + 0.05, 0, 1, 0.04, M); for (const f of [0.25, 0.5, 0.75]) side(D, Q.g, Q.e, f - 0.015, f + 0.015, 0.03, M); side(T, Q.g, Q.e, 0.95, 1, 0.05, M); }
}
// a table with two benches on one frame
function picnic(b, gbs) {
  const g = gbs.fine || gbs.trim, base = baseOf(b), WOOD = [0.23, 0.125, 0.07], IR = [0.05, 0.05, 0.05];
  for (const [x, y, a] of b.id === FIRE ? FIRE_TABLES : TABLES) { const F = new Face([x, y], [x + Math.cos(a), y + Math.sin(a)]), z = TER.h(x, y) - base; for (const [o, h, w] of [[0, 0.74, 0.37], [-0.66, 0.44, 0.13], [0.66, 0.44, 0.13]]) F.box(g, -0.92, 0.92, o - w, o + w, z + h - 0.04, z + h, WOOD, false, true); if (!gbs.lite) for (const s of [-0.6, 0.6]) { F.box(g, s - 0.03, s + 0.03, -0.7, 0.7, z + 0.34, z + 0.4, IR, false, true); for (const o of [-0.45, 0.45]) F.box(g, s - 0.03, s + 0.03, o - 0.03, o + 0.03, z - 0.05, z + 0.7, IR, false, true); } }
}
function shelter(b, gbs) {
  const T = gbs.trim, D = gbs.detail || T, F = new Face(...SHED), L = F.L, z = Math.min(TER.h(...SHED[0]), TER.h(...SHED[1])) - baseOf(b), S = [0.42, 0.43, 0.44], SKY = [0.55, 0.60, 0.62], n = 6, at = (i) => { const a = Math.PI * (0.06 + 0.62 * i / n); return [1.9 - Math.cos(a) * 2.1 - 1.9, 1.05 + Math.sin(a) * 1.55]; };
  for (let i = 0; i < n; i++) { const [o0, h0] = at(i), [o1, h1] = at(i + 1), v = [F.P(0, -o0, z + h0), F.P(L, -o0, z + h0), F.P(L, -o1, z + h1), F.P(0, -o1, z + h1)]; T.quad(...v, ...U, SKY); T.quad(v[1], v[0], v[3], v[2], ...U, [0.78, 0.80, 0.86]); }
  for (let k = 0; k <= 10; k++) { const s = L * k / 10; for (let i = 0; i < n; i++) { const [o0, h0] = at(i), [o1, h1] = at(i + 1); D.quad(F.P(s - 0.03, -o0 + 0.02, z + h0 + 0.03), F.P(s + 0.03, -o0 + 0.02, z + h0 + 0.03), F.P(s + 0.03, -o1 + 0.02, z + h1 + 0.03), F.P(s - 0.03, -o1 + 0.02, z + h1 + 0.03), ...U, S); } if (k % 2 === 0) F.box(T, s - 0.05, s + 0.05, -at(0)[0] - 0.05, -at(0)[0] + 0.05, z - 0.2, z + at(0)[1], S, false, true); }
}
// the east plant from the south and north-east
function plant(b, gbs) {
  const T = gbs.trim, D = gbs.detail || T, G = gbs.glass || gbs.units, F = new Face([743.3, 449.9], [775.3, 449.9]), base = baseOf(b), TIN = [0.50, 0.51, 0.52], STUCCO = [0.62, 0.61, 0.58];
  for (const [a, c] of [[2.2, 7.4], [9.1, 13.9], [16.2, 21], [23.3, 28.2]]) { F.box(T, a - 0.2, c + 0.2, 0, 0.07, 6.95, 9.3, LIME, false, false); const n = 4, w = (c - a) / n; for (let i = 0; i < n; i++) { F.flat(G, a + i * w, a + (i + 1) * w, 7.1, 9.1, 0.08, [1, 1, 1]); F.box(D, a + i * w - 0.03, a + i * w + 0.03, 0.07, 0.12, 7.1, 9.1, DK, false, false); } for (const y of [7.1, 8.4, 9.04]) F.box(D, a, c, 0.07, 0.12, y, y + 0.06, DK, false, false); }
  const tube = (pts, r, col) => { const n = gbs.lite ? 6 : 10; for (let k = 0; k + 1 < pts.length; k++) { const A = pts[k], C = pts[k + 1], d = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], L = Math.hypot(...d), e = d.map((v) => v / L), p = Math.abs(e[1]) > 0.9 ? [1, 0, 0] : [-e[2], 0, e[0]], l = Math.hypot(...p), u = p.map((v) => v / l), v = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]], at = (q, i) => { const t = i / n * Math.PI * 2, c = Math.cos(t) * r, s = Math.sin(t) * r; return [0, 1, 2].map((j) => q[j] + u[j] * c + v[j] * s); }; for (let i = 0; i < n; i++) T.quad(at(A, i), at(A, i + 1), at(C, i + 1), at(C, i), ...U, col); } };
  for (const [x0, x1, y1] of [[768.2, 766.6, 444.8], [771.7, 768.2, 443]]) { const z = TER.h(x0, 446) - base; tube([W([x0, 449.9], z + 4.2), W([x0, 447.6], z + 4.2), W([x0, 446.9], z + 3.6), W([x0, 446.6], z + 1.5), W([(x0 + x1) / 2, 445.8], z + 1.1), W([x1, y1], z + 1.1)], 0.42, TIN); }
  { const [x, y, q] = [775.2, 492.7, 1.75], z = TER.h(x, y) - base, n = 16, at = (i, k, h) => [x + Math.cos(i / n * 6.2832) * k, z + h, -(y + Math.sin(i / n * 6.2832) * k)]; for (let i = 0; i < n; i++) { T.quad(at(i, q, -0.3), at(i + 1, q, -0.3), at(i + 1, q, 4.2), at(i, q, 4.2), ...U, STUCCO); T.quad(at(i, q, 4.2), at(i + 1, q, 4.2), at(i + 1, 0.3, 4.9), at(i, 0.3, 4.9), ...U, shade(STUCCO, 1.05)); } }
}
export function drawClose(b, gbs, tint) { if (b.id === PLANT) plant(b, gbs); else if (b.id === REC) passage(b, gbs, tint); else if (b.id === GRACE || b.id === FIRE) picnic(b, gbs); else if (b.id === MCE) shelter(b, gbs); else if (b.id === RAD) radiation(b, gbs); else if (b.id === GALVIN) greenhouse(b, gbs, tint); }
export const closeSolids = (b) => (b.id === GALVIN ? [BASE] : b.id === REC ? [ARC.map((p) => turn(b.ax)(...p))] : b.id === GRACE ? TABLES.map(([x, y]) => [[x - 0.8, y - 0.8], [x + 0.8, y - 0.8], [x + 0.8, y + 0.8], [x - 0.8, y + 0.8]]) : b.id === PLANT ? [[[773.5, 491], [777, 491], [777, 494.4], [773.5, 494.4]], [[766.4, 443], [772.2, 443], [772.2, 449.9], [767.7, 449.9]]] : b.id === MCE ? [[[675.9, 45.1], [691.7, 46], [691.7, 46.4], [675.9, 45.5]]] : null);
