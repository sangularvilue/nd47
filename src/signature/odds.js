// What a comparison of the lidar of 2017 and the public aerial of 2022 (NAIP) with our campus found missing (29 December): sheds, a garage, lean-tos, the hall behind West Lake Hall, two shelters of the softball park,
// a cover beside the soccer stadium; and trees the survey had read into roofs, coaches and halls that are gone. Outlines, heights and the colour of the roofs are the lidar's and the aerial's.
//   Guesses: everything about the walls (stuff, doors, which side is open), what each building is for.
import { W } from '../geo.js';
import { Face, turn, shade, LIME, U } from './eastparts.js';
import { line } from './sports.js';

const WEST = 594304555, RILEY = 152170424, FIX = 236663809, CROSS = 236663799, GALVIN = 16109842, SOCCER = 16058814, SOFT = 962420162, COLUMBA = 206874642;
const SHED = 4294967302, HALLWAY = SHED + 1, PUMP = SHED + 2, TAN = SHED + 3, BLUE = SHED + 4, PEN = [SHED + 5, SHED + 6], DOCK = SHED + 7;
const DARK = [0.04, 0.041, 0.044], METAL = [0.5, 0.5, 0.48], PALE = [0.62, 0.61, 0.57], BROWN = [0.2, 0.13, 0.1], WHITE = [0.68, 0.675, 0.65], BLUEISH = [0.085, 0.155, 0.27];
// surveyed "trees" on a hard, even, dry top that is no crown on the aerial
const PHANTOM = [[-866.5, -361.5], [-845.5, -1176.5], [-802.5, -240.5], [-760.5, 193.5], [-544.5, -835.5], [-485.5, -261.5], [-329.5, -390.5], [-288.5, 532.5], [-287.5, 528.5], [-264.5, -380.5], [-259.5, -373.5], [-243.5, -373.5], [-210.5, -427.5], [-202.5, -426.5], [-151.5, 686.5], [-124.5, -37.5], [-73.5, -1091.5], [-12.5, 41.5], [89.5, -585.5], [94.5, 589.5], [96.5, -585.5], [96.5, -575.5], [96.5, -558.5], [96.5, 594.5], [103.5, -584.5], [115.5, -570.5], [118.5, -579.5], [119.5, 580.5], [124.5, 577.5], [124.5, 701.5], [129.5, 574.5], [178.5, 318.5], [185.5, 273.5], [190.5, 280.5], [194.5, 274.5], [205.5, -789.5], [223.5, 415.5], [240.5, 273.5], [255.5, 277.5], [260.5, 287.5], [315.5, -953.5], [322.5, 676.5], [322.5, 681.5], [329.5, -977.5], [436.5, -957.5], [447.5, -955.5], [457.5, -954.5], [489.5, -955.5], [512.5, -954.5], [525.5, -210.5], [528.5, -954.5], [530.5, -210.5], [537.5, -954.5], [547.5, -949.5], [562.5, -954.5], [716.5, 160.5], [720.5, 141.5], [724.5, 141.5], [754.5, 153.5], [770.5, 200.5], [812.5, 192.5], [823.5, 192.5], [920.5, -537.5], [920.5, -532.5], [973.5, -837.5], [1160.5, -26.5]];

const gone = (data) => { const key = (x, y) => Math.round(x / 4) + ',' + Math.round(y / 4), at = new Map(); for (const p of PHANTOM) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = key(p[0] + i * 4, p[1] + j * 4); if (!at.has(k)) at.set(k, []); at.get(k).push(p); } if (data.trees) data.trees = data.trees.filter((t) => !at.get(key(t[0], t[1]))?.some((p) => Math.hypot(p[0] - t[0], p[1] - t[1]) < 0.3)); };

// a plain building of boxes in the frame turned by ax: [u0, u1, v0, v1, eaves over its base, colour of the roof, rise, ridge along v?]; g: base over the datum
export function boxes(like, id, g, ax, R, more = {}) {
  const P = turn(ax), b = [Math.min(...R.map((r) => r[0])), Math.max(...R.map((r) => r[1])), Math.min(...R.map((r) => r[2])), Math.max(...R.map((r) => r[3]))], w = [];
  for (const [a, c, d, e, h, , r = 0, t = 0] of R) for (const [p, q, end] of [[[a, d], [c, d], t], [[c, d], [c, e], !t], [[c, e], [a, e], t], [[a, e], [a, d], !t]]) w.push([...P(...p), ...P(...q), -1, h, end ? r : 0]);
  return { ...like, id, n: '', part: 1, src: 'box', par: 0.25, ax, g: 223 + g, o: [P(b[0], b[2]), P(b[1], b[2]), P(b[1], b[3]), P(b[0], b[3])], hl: [], c: P((b[0] + b[1]) / 2, (b[2] + b[3]) / 2), a: (b[1] - b[0]) * (b[3] - b[2]), h: Math.max(...R.map((r) => r[4] + (r[6] || 0))), built: 1, err: 0, rf: [], noUnit: () => true,
    m: R.map(([a, c, d, e, h, col, r = 0, t = 0]) => [...P((a + c) / 2, (d + e) / 2), t ? (e - d) / 2 : (c - a) / 2, t ? (c - a) / 2 : (e - d) / 2, t, h, r ? 1 : 0, r, 0, col]), w, ...more };
}

export function prepareOdds(data, on) {
  gone(data); const has = (id) => data.buildings.find((b) => b.id === id && b.m), like = has(FIX) || has(CROSS) || has(GALVIN) || has(SOCCER) || has(SOFT) || has(RILEY); if (!like || data.buildings.some((b) => b.id === SHED || b.id === TAN || b.id === BLUE)) return;
  const add = (host, ...q) => { if (has(host)) data.buildings.push(boxes(like, ...q)); };
  const at = (x, y, ax, hu, hv, ...rest) => { const [u, v] = turn(-ax)(x, y); return [u - hu, u + hu, v - hv, v + hv, ...rest]; };
  add(CROSS, SHED, 0.45, -0.56, [at(123.4, 577.6, -0.56, 12.4, 4.1, 2.35, '7a5a50', 0.95)]);
  add(CROSS, HALLWAY, 0.85, -0.531, [at(97.1, 594.4, -0.531, 3.6, 4.3, 6.7, 'e4e3dc')]);
  add(FIX, PUMP, -0.05, 0.02, [at(75.3, 657.2, 0.02, 5.3, 7.9, 3.5, 'c9bfa9', 1.35, 1)]);
  add(GALVIN, TAN, 1.75, 0.0459, [at(519.2, -208.7, 0.0459, 3.8, 3.7, 3.75, 'cdbda6'), at(527.8, -213.6, 0.0459, 5.3, 5.2, 3.65, 'cdbda6')]);
  add(RILEY, DOCK, 0.3, 0.0478, [at(214, -215.8, 0.0478, 9.6, 3.3, 2.7, 'c4b8a2')]);
  add(SOCCER, BLUE, 2, 0, [[0, 1, 0, 1, -1.4, '4a4e55']], { w: [], o: OPEN[0], c: [920.4, -537.8] }); // open: posts and a roof, drawn below
  add(SOFT, PEN[0], 3.1, 0, [[0, 1, 0, 1, -1.4, 'd8d7d0']], { w: [], c: [972.3, -840.6], o: OPEN[1] });
  add(SOFT, PEN[1], 3.1, 0, [[0, 1, 0, 1, -1.4, 'd8d7d0']], { w: [], c: [1033, -899.2], o: OPEN[2] });
  for (const id of [BLUE, ...PEN]) { const b = has(id); if (b) b.m[0].splice(0, 4, ...b.c, 0.5, 0.5); }
  on(WEST, (k) => { // the hall in the court on the north side: a broad low gable
    const [u, v] = turn(-k.b.ax)(-481.3, -260.8); k.wing(u, v, 10.4, 11.7, 4.25, 1, 3.4, 0, '5d5650'); k.wall(u - 10.4, v - 11.7, u + 10.4, v - 11.7, 4.25); k.wall(u + 10.4, v - 11.7, u + 10.4, v + 11.7, 4.25, 3.4); k.wall(u + 10.4, v + 11.7, u - 10.4, v + 11.7, 4.25); k.wall(u - 10.4, v + 11.7, u - 10.4, v - 11.7, 4.25, 3.4); k.wing(u - 4.6, v - 14.4, 5.8, 3, 3.2, 0, 0, 0, 'b7afa3'); k.wall(u + 1.2, v - 17, u + 1.2, v - 11.7, 3.2); });
  on(RILEY, (k) => { const [u0, u1, v0, v1] = [207, 247.2, -237.2, -217.3]; k.wing((u0 + u1) / 2, (v0 + v1) / 2, (u1 - u0) / 2, (v1 - v0) / 2, 4.1, 1, 3.7, 0, '8f877c'); k.wall(u1, v0, u1, v1, 4.1, 3.7); k.wall(u1, v1, u0, v1, 4.1); k.wall(u0, v1, u0, v0, 4.1, 3.7); }); // the lean-to along its north side: half a gable, the other half lies inside the hall
  on(FIX, (k) => { const [u0, v0] = turn(-k.b.ax)(233.4, 590), [u1] = turn(-k.b.ax)(249.6, 592), v1 = v0 + 6.3; k.wing((u0 + u1) / 2, (v0 - 1 + v1) / 2, (u1 - u0) / 2, (v1 - v0 + 1) / 2, 3); k.wall(u1, v0 - 1, u1, v1, 3); k.wall(u1, v1, u0, v1, 3); k.wall(u0, v1, u0, v0 - 1, 3); });
  if (has(PUMP)) { data.areas.push({ t: 'paved', n: '', o: [[73.4, 649.6], [73.4, 643], [69, 637], [62, 631.5], [89, 631.5], [81, 637], [77.4, 643], [77.4, 649.6]], hl: [] }); }
}

// a rolled door in a plain wall, between s0 and s1
function roller(F0, gbs, s0, s1, h, col = PALE, z = 0) { const lift = (n) => (g, a, b, ...q) => F0[n](g, a, b, ...(n === 'flat' ? [q[0] + z, q[1] + z, ...q.slice(2)] : [q[0], q[1], q[2] + z, q[3] + z, ...q.slice(4)])), F = { flat: lift('flat'), box: lift('box') }; const D = gbs.detail || gbs.trim, T = gbs.trim; F.flat(T, s0, s1, -0.6, h, 0.02, col); for (let y = 0.35; y < h - 0.1; y += 0.42) F.flat(D, s0, s1, y, y + 0.025, 0.03, shade(col, 0.55)); F.box(T, s0 - 0.12, s0, 0, 0.07, -0.6, h + 0.12, shade(col, 0.7)); F.box(T, s1, s1 + 0.12, 0, 0.07, -0.6, h + 0.12, shade(col, 0.7)); F.box(T, s0, s1, 0, 0.07, h, h + 0.12, shade(col, 0.7)); }
function leaf(F, gbs, m, h = 2.12, w = 0.95, col = BROWN) { const T = gbs.trim; F.flat(T, m - w / 2, m + w / 2, -0.1, h, 0.03, col); for (const s of [m - w / 2 - 0.09, m + w / 2]) F.box(T, s, s + 0.09, 0, 0.08, -0.1, h + 0.09, shade(col, 0.6)); F.box(T, m - w / 2, m + w / 2, 0, 0.08, h, h + 0.09, shade(col, 0.6)); F.box(gbs.detail || T, m + w / 2 - 0.14, m + w / 2 - 0.09, 0.03, 0.08, 0.95, 1.15, METAL); }
const faceOf = (ax) => { const P = turn(ax); return (c, hu, hv, d) => { const [u, v] = turn(-ax)(...c); return line(P, d, d === 'S' ? v - hv : d === 'N' ? v + hv : d === 'W' ? u - hu : u + hu, d === 'S' || d === 'N' ? u - hu : v - hv, d === 'S' || d === 'N' ? u + hu : v + hv); }; };
// a shelter for throwing in: high walls on three sides, a white roof rising away from the field, the front open over a low wall
const pen = (D) => (P, gbs, tint, b) => { const T = gbs.trim, S = gbs.plain || T, back = { N: 'S', E: 'W' }[D], o = b.o, side = { S: [0, 1], E: [1, 2], N: [2, 3], W: [3, 0] }, F = (d) => { const [i, j] = side[d], p = o[i], q = o[j]; return line(turn(0), d, d === 'S' || d === 'N' ? p[1] : p[0], Math.min(d === 'S' || d === 'N' ? p[0] : p[1], d === 'S' || d === 'N' ? q[0] : q[1]), Math.max(d === 'S' || d === 'N' ? p[0] : p[1], d === 'S' || d === 'N' ? q[0] : q[1])); };
  for (const d of ['N', 'S', 'E', 'W']) { const f = F(d), top = d === D ? 5.35 : 4.3; if (d === back) { f.box(T, 0, f.L, -0.12, 0.12, 1.98, 2.3, WHITE); f.flat(T, 0, f.L, -0.5, 0.9, 0, LIME); f.flat(T, 0, f.L, -0.5, 0.9, -0.15, LIME); for (let i = 0; i <= 3; i++) f.box(T, Math.max(0, f.L * i / 3 - 0.07), Math.min(f.L, f.L * i / 3 + 0.07), -0.14, 0, 0.9, 2, METAL); continue; } f.flat(S, 0, f.L, -0.8, top, 0, tint, true); const i = side[d]; new Face(o[i[1]], o[i[0]]).flat(S, 0.2, f.L - 0.2, 0.3, top, -0.2, tint, true); f.box(T, 0, f.L, -0.25, 0.05, top, top + 0.12, LIME); }
  const q = o.map((p) => { const hi = D === 'N' ? p[1] === o[2][1] : p[0] === o[1][0]; return W(p, hi ? 4.1 : 2.25); }); T.quad(...q, ...U, WHITE); T.quad(...[...q].reverse(), ...U, shade(WHITE, 0.6)); };

const OPEN = [[[915, -546], [925.8, -546], [925.8, -529.6], [915, -529.6]], [[966.8, -844.9], [977.8, -844.9], [977.8, -836], [966.8, -836]], [[1029, -904.9], [1036.9, -904.9], [1036.9, -893.6], [1029, -893.6]]];
export const ODD_SOLID = { [BLUE]: [915.3, 925.5].flatMap((x) => [0, 1, 2, 3].map((i) => { const y = -545.6 + i * 5.2, r = 0.12; return [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]]; })), [PEN[0]]: [OPEN[1]], [PEN[1]]: [OPEN[2]] };
export const ODDS = {
  [COLUMBA](P, gbs) { const f = line(P, 'N', -19.2, -305, -286.2); for (let i = 0; i < 5; i++) roller(f, gbs, 0.9 + i * 3.6, 3.5 + i * 3.6, 2.5, PALE, -1.75); }, // garage doors towards the yard
  [SHED](P, gbs, tint, b) { const f = faceOf(b.ax)(b.c, 12.4, 4.1, 'N'); for (let i = 0; i < 6; i++) roller(f, gbs, 1.1 + i * 3.85, 4.1 + i * 3.85, 2.1); leaf(faceOf(b.ax)(b.c, 12.4, 4.1, 'W'), gbs, 4.1, 2.05); },
  [HALLWAY](P, gbs, tint, b) { const f = faceOf(b.ax)(b.c, 3.6, 4.3, 'N'); roller(f, gbs, 1.8, 5.4, 3.6); },
  [PUMP](P, gbs, tint, b) { const f = faceOf(b.ax)(b.c, 5.3, 7.9, 'S'); leaf(f, gbs, 4.6, 2.2, 1.9); f.box(gbs.trim, 7, 8.6, 0, 0.06, 1.2, 2.2, DARK); },
  [TAN](P, gbs, tint, b) { const f = line(turn(b.ax), 'N', turn(-b.ax)(527.8, -213.6)[1] + 5.2, turn(-b.ax)(523.2, -208)[0], turn(-b.ax)(533, -208)[0]); leaf(f, gbs, 4, 2.15, 1.9, METAL); },
  [BLUE](P, gbs, tint, b) { const T = gbs.trim, [[x0, y0], [x1], [, y1]] = b.o, m = (x0 + x1) / 2, e = 2.65, r = 4.15, q = (x, y, h) => W([x, y], h); // as the covers of the ballpark
    for (const [a, c, h0, h1] of [[x0, m, e, r], [m, x1, r, e]]) { T.quad(q(a, y0, h0), q(c, y0, h1), q(c, y1, h1), q(a, y1, h0), ...U, BLUEISH); T.quad(q(a, y1, h0 - 0.1), q(c, y1, h1 - 0.1), q(c, y0, h1 - 0.1), q(a, y0, h0 - 0.1), ...U, WHITE); for (let k = 1; k < 12; k++) { const x = a + (c - a) * k / 12, h = h0 + (h1 - h0) * k / 12; (gbs.detail || T).quad(q(x - 0.02, y0, h + 0.04), q(x + 0.02, y0, h + 0.04), q(x + 0.02, y1, h + 0.04), q(x - 0.02, y1, h + 0.04), ...U, shade(BLUEISH, 1.3)); } }
    for (const [y, s] of [[y0, 1], [y1, -1]]) { const a = [q(x0, y, e), q(x1, y, e), q(m, y, r)]; T.tri(...(s > 0 ? a : [a[1], a[0], a[2]]), [0, 0], [1, 0], [0.5, 1], WHITE); } for (const x of [x0 + 0.3, x1 - 0.3]) for (let i = 0; i < 4; i++) { const y = y0 + 0.4 + i * (y1 - y0 - 0.8) / 3; for (const d of ['N', 'S', 'E', 'W']) { const f = line(turn(0), d, d === 'S' ? y - 0.08 : d === 'N' ? y + 0.08 : d === 'W' ? x - 0.08 : x + 0.08, (d === 'S' || d === 'N' ? x : y) - 0.08, (d === 'S' || d === 'N' ? x : y) + 0.08); f.flat(T, 0, 0.16, -0.5, e + 0.1, 0, WHITE); } } },
  [PEN[0]]: pen('N'), [PEN[1]]: pen('E'),
};
