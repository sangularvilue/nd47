// Ryan, Knott and Siegfried Halls, the south pavilion of the Joyce Center, the brick of Innovation Park. Pages looked at (nothing of them is copied or shipped):
// tour.nd.edu/locations: ryan-hall, knott-hall, siegfried-hall, innovation-park. The Joyce Center: masses by lidar 2017, its south front and round by two photographs (Commons, architect's project page): shapes and proportions read by eye.
// Places and heights: lidar 2017, OpenStreetMap, NAIP 2022 (where paving meets the doors). Assumed: which bays of Knott and Siegfried carry oriels; the row of gables of Ryan besides the two the lidar has.
import { Face, turn, shade, gable, pane, win, block, prism, band, arc, glaze, LIME, LIME_D, U } from './eastparts.js';
import { TER, baseOf } from '../terrain.js';
import { cage } from './hardware.js';
import * as THREE from 'three';
import { W, area, inPoly } from '../geo.js';
import { look, box, porch, reworker } from './easthalls.js';
import { layBoxes } from './massing.js';
import { boxes } from './odds.js';

const RYAN = 152173957, KNOTT = 16075454, SIEGFRIED = 16435558, INNOVATION = 147380432, JOYCE = 16075176, PAVILION = JOYCE + 2 ** 32, DOMES = [1186049720, 1186049721], LOBBY = [4294967313, 4294967314];
const near = (a, b, e = 0.4) => Math.abs(a - b) < e, BRONZE = [0.115, 0.07, 0.036], OAK = [0.34, 0.17, 0.07], IRON = [0.03, 0.028, 0.026];
// the front with the entrance of the twin halls, looking west on one and east on the other: line u, stretch v, middle of the entrance, middles of the oriel columns
const TWIN = { [KNOTT]: { d: 'E', at: 489.4, v0: 36.1, v1: 52.8, door: 49.8, bays: [44.9, 41.8, 38.7], sign: 1 }, [SIEGFRIED]: { d: 'W', at: 348.2, v0: 12.4, v1: 38, door: 34.9, bays: [30, 26.9, 21, 17.9], sign: -1 } };
const TOWER = [-87, -78.75, -630.6, -623.6], PORCH = [-82.75, -77.6, -623.6, -620.3]; // Ryan, lidar 2017: tower 18.1 m high, on its north side a flat-roofed block 5.2 m high that stands 1.1 m further out

// Ryan's wings after the survey: three four-storey bars and the crossing one, two gables to the walk, the low chapel end with its cross roof, seven bays of two storeys
const RYAN_BOXES = [['v', -135.6, -124.4, -632.75, -593.5, 11.2, 6.45], ['u', -130, -89, -628.9, -616.9, 10, 7.3], ['v', -95.55, -82.75, -668, -616.5, 10.2, 7.55], ['u', -133.95, -89, -664.55, -651.9, 10.5, 7.1], ['u', -89, -79.95, -639.2, -630.6, 10.05, 5.4], ['u', -89, -82.2, -667.15, -655.3, 9.9, 6.75],
  ['f', -95.75, -82.6, -616.5, -602.25, 4.2], ['v', -93, -86.3, -616.5, -600, 5, 3.9], ['u', -100.25, -79.6, -602.25, -593.25, 6.3, 5.65], ['v', -93.4, -86.25, -598.5, -591.05, 7.5, 4.5],
  ['f', -137, -135, -608.5, -604.2, 7.4], ['f', -137, -135, -626, -621.8, 7.4], ['f', -125, -123, -607.8, -603.5, 7.4], ['f', -124.2, -119.6, -652.5, -650.7, 7.4], ['f', -108.4, -103.8, -652.5, -650.7, 7.4], ['f', -114, -109.6, -618, -615.8, 7.4], ['f', -114, -109.6, -630, -627.8, 7.4]];

export function prepareMore(data) {
  const on = reworker(data), get = (id) => data.buildings.find((b) => b.id === id);
  on(RYAN, (k) => { k.b.mixed = true; layBoxes(k, data, RYAN_BOXES); k.b.rf = k.b.rf.filter((f) => !near(f[4], 3.37, 0.02)); /* that one is the south gable */ k.cut('u', -82.75, -630.6, -620.3); k.wall(-82.75, -623.6, -82.75, -620.3, 10.2, 0, 5.2); /* over the porch */ k.drop((p, q, w) => Math.max(p[1], q[1]) < -616 /* the chapel keeps its gable */ && p[0] > -84 && q[0] > -84 && near(p[0], q[0], 0.1) && (w[6] > 0 || p[0] > -82.5)); });
  for (const id of [KNOTT, SIEGFRIED]) on(id, (k) => { const t = TWIN[id]; k.cut('u', t.at, t.v0, t.v1); k.door(t.at, t.door, 4); });
  { const b = get(INNOVATION); if (b) b.tint = [0.60, 0.62, 0.62]; } // a darker, browner red than the red halls of the village
  for (const id of DOMES) { const b = get(id); if (b) { b.h = 23.2; b.rh = 13.3; b.rc = '#dccdab'; } } // lidar: rim 9.9 m, crown 23.2 m, the curve of a sphere
  const j = get(JOYCE); if (j && !get(PAVILION)) { 
    const w = [[621, -627, 639, -627, 11.5, 15], [681, -627, 699, -627, 11.5, 15], [639, -633, 681, -633, 11.5, 16], [639, -627, 639, -633, 11.5, 16], [681, -633, 681, -627, 11.5, 16], [639, -615, 621, -615, 9, 15], [699, -615, 681, -615, 9, 15]].map((q) => [...q, 0]);
    const m = [[660, -621, 39, 6, 15], [660, -631.5, 39, 4.5, 11.5], [660, -624, 21, 9, 16]].map(([x, y, a, c, h]) => [x, y, a, c, 0, h, 0, 0, 0, 'c9c8c2']);
    j.o = j.o.filter(([, y]) => y > -616.5); // the pavilion stands in front of the round of the concourse
    // the lobbies on both sides stand out of the round and are lower than it (lidar 7.4 m, a strip of 3.5 m along the front; the small block south of the west one 4.9 m); the aerial has a pale green roof at both ends of each
    const cut = (r) => j.o.filter((p) => !r.some(([x, y]) => p[0] === x && p[1] === y)), TILE = 'cbb79d', GREEN = 'a3c4b8'; j.o = cut([[601.4, -543.5], [600.6, -543.5], [600.1, -543.9], [599.2, -547.3], [598.4, -552.1], [597.7, -556.4], [597.1, -559.7], [597.3, -560.7], [597.9, -561.2], [599, -570], [597, -578.6]]); j.o = cut([[720.7, -560.1], [721.5, -559.7], [721.7, -558.8], [719.9, -550.1], [719, -543.3], [718.4, -542.7], [717.7, -542.7]]);
    data.buildings.push(boxes({ ...j, par: 0.3 }, LOBBY[0], j.g - 223, -0.164, [[680.5, 684, -456, -438.1, 4.35, TILE], [684, 691.6, -451.6, -442.6, 8.2, TILE], [684, 691.6, -456, -451.6, 8.2, GREEN], [684, 691.6, -442.6, -438.1, 8.2, GREEN], [683.7, 692, -474, -464.7, 5.6, TILE]], { blankBrick: 1 }), boxes({ ...j, par: 0.3 }, LOBBY[1], j.g - 223, 0.204, [[589.5, 593.5, -694.4, -676.7, 4.3, TILE], [583, 589.5, -689.6, -681, 8.1, TILE], [583, 589.5, -694.4, -689.6, 8.1, GREEN], [583, 589.5, -681, -676.7, 8.1, GREEN]], { blankBrick: 1 }));
    j.blankBrick = 1; j.par = 0.25; for (const id of BEDS) { const b = get(id); if (b) b.blankBrick = 1; } // plain brick all round, a thin pale coping
    if (data.doors) data.doors = data.doors.filter((d) => !(d[5] === JOYCE && d[1] < -636)); // drawn with the front
    ROOF.ring = j.o; ROOF.beds = BEDS.map(get).filter(Boolean); data.buildings.push({ ...j, id: PAVILION, n: '', part: 1, h: 16, src: 'box', par: 0.25, ax: 0, o: [[621, -636], [699, -636], [699, -615], [621, -615]], hl: [], c: [660, -625.5], a: 1638, built: 1, err: 0, w, m });
  }
}

const GRASS = [0.125, 0.165, 0.04], PALE = [0.62, 0.61, 0.57], BEDS = [1303761414, 1304354888, 1307311185, 1307311186];
const ROOF = { ring: [], beds: [] };
// a flat cover over an outline, and a strip along its edge
const cover = (T, o, h, c) => { const v = o.map((q) => new THREE.Vector2(q[0], q[1])); for (const f of THREE.ShapeUtils.triangulateShape(v, [])) { const [p, q, r] = f.map((i) => o[i]), up = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0; T.tri(...(up ? [p, q, r] : [p, r, q]).map((e) => W(e, h)), ...U.slice(0, 3), c); } };
const edge = (T, o, w, h, c, k) => { for (let i = 0; i < o.length; i++) { const p = o[i], q = o[(i + 1) % o.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 0.3) continue; const n = [-(q[1] - p[1]) / l * w * k, (q[0] - p[0]) / l * w * k], v = [p, q, [q[0] + n[0], q[1] + n[1]], [p[0] + n[0], p[1] + n[1]]].map((e) => W(e, h)); T.quad(...(k > 0 ? v : [v[1], v[0], v[3], v[2]]), ...U, c); } };
// Ryan: the canted stone bay on the tower, three storeys of windows under a sloping stone top
function ryanOriel(F, gbs, m) {
  const T = gbs.trim, G = gbs.glass || gbs.units, M = gbs.fine || T, h = 1.45, k = 0.95, d = 0.6, q = [[m - h, 0], [m - k, d], [m + k, d], [m + h, 0]], y1 = 9.1, rows = [[1.3, 3.2], [5.9, 8.1]];
  for (let i = 0; i < 3; i++) { const S = new Face(F.xy(...q[i]), F.xy(...q[i + 1])), L = S.L, side = i !== 1; let y = -1.5; const lights = side ? [[0.12, L - 0.12]] : [[0.2, L / 2 - 0.08], [L / 2 + 0.08, L - 0.2]];
    for (const [a, b] of [...rows, [y1, y1]]) { S.flat(T, 0, L, y, a, 0, LIME); y = b; if (a === b) break; let s = 0; for (const [c, e] of [...lights, [L, L]]) { S.flat(T, s, c, a, b, 0, LIME); s = e; if (c === e) break; const V = (x, o, z) => S.P(x, o, z), z = -0.14; T.quad(V(c, 0, a), V(c, z, a), V(c, z, b), V(c, 0, b), ...U, LIME_D); T.quad(V(e, z, a), V(e, 0, a), V(e, 0, b), V(e, z, b), ...U, LIME_D); T.quad(V(c, 0, a), V(e, 0, a), V(e, z, a), V(c, z, a), ...U, LIME); T.quad(V(c, z, b), V(e, z, b), V(e, 0, b), V(c, 0, b), ...U, LIME_D);
      S.flat(G, c, e, a, b, z, [1, 1, 1]); for (const [x0, x1, w0, w1] of [[c, c + 0.05, a, b], [e - 0.05, e, a, b], [c, e, a, a + 0.05], [c, e, b - 0.05, b], [c, e, b - 0.72, b - 0.67], [(c + e) / 2 - 0.015, (c + e) / 2 + 0.015, a, b]]) S.flat(M, x0, x1, w0, w1, z + 0.02, IRON); } }
    S.box(T, 0, L, 0, 0.07, 4.9, 5.08, LIME); S.box(T, 0, L, 0, 0.09, y1 - 0.14, y1, LIME); T.quad(S.P(0, 0.09, y1), S.P(L, 0.09, y1), F.P(q[i + 1][0], 0, y1 + 0.55), F.P(q[i][0], 0, y1 + 0.55), ...U, LIME); }
}
// Ryan: the open porch beside the tower. A pointed arch to the lawn, a square opening to the north, lanterns, stone at the corner; the oak doors at its back and its ceiling are assumed
function ryanPorch(P, gbs, tint, b) {
  const [u0, u1, v0, v1] = PORCH, T = gbs.trim, t = 0.42, a = u1 - t, c = v1 - t, top = 3.95, inn = shade(tint, 0.62), arch = { a: 0.62, b: 2.52, y0: -1.5, y1: 2.1, r: 1.5, pt: true }, open = { a: 1.25, b: 2.65, y0: 0.5, y1: 2.3 };
  prism(P, gbs, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], -1.5, 5.2, { tint, courses: [4.9], cap: 0.12, skip: [3], wins: (i) => (i === 1 ? [arch] : i === 2 ? [open] : []) });
  const F = new Face(P(u1, v0), P(u1, v1)), N = new Face(P(u1, v1), P(u0, v1)), L = F.L, e = arc(arch, 12), q = (X, s, o, y) => X.P(s, o, y), R = 0.36;
  for (const [X, h] of [[F, arch], [N, open]]) { T.quad(q(X, h.a, 0, h.y0), q(X, h.a, -t, h.y0), q(X, h.a, -t, h.y1), q(X, h.a, 0, h.y1), ...U, LIME_D); T.quad(q(X, h.b, -t, h.y0), q(X, h.b, 0, h.y0), q(X, h.b, 0, h.y1), q(X, h.b, -t, h.y1), ...U, LIME_D); X.flat(T, h.a - R * (h.r ? 1 : 0.5), h.a, h.y0, h.y1, 0.04, LIME); X.flat(T, h.b, h.b + R * (h.r ? 1 : 0.5), h.y0, h.y1, 0.04, LIME); }
  for (let i = 0; i < 12; i++) T.quad(q(F, e[i][0], -t, e[i][1]), q(F, e[i + 1][0], -t, e[i + 1][1]), q(F, e[i + 1][0], 0, e[i + 1][1]), q(F, e[i][0], 0, e[i][1]), ...U, LIME_D);
  band(F, T, arch, 0.04, 0, R, LIME); band(F, T, arch, 0.075, R - 0.1, R, LIME_D); T.quad(q(N, open.a, -t, open.y1), q(N, open.b, -t, open.y1), q(N, open.b, 0, open.y1), q(N, open.a, 0, open.y1), ...U, LIME_D); N.box(T, open.a - 0.24, open.b + 0.24, -t, 0.08, open.y0 - 0.16, open.y0, LIME); N.box(T, open.a - 0.24, open.b + 0.24, 0, 0.05, open.y1, open.y1 + 0.24, LIME);
  F.box(T, L - 0.3, L, 0, 0.045, -1.5, 4.9, LIME); N.box(T, 0, 0.3, 0, 0.045, -1.5, 4.9, LIME);
  // inside: four walls looking in, floor and ceiling
  const flip = (h, l) => ({ ...h, a: l - h.b, b: l - h.a }), E = new Face(P(a, c), P(a, v0)), O = new Face(P(u0, c), P(a, c)), B = new Face(P(u0 + 0.05, v0), P(u0 + 0.05, c)), S = new Face(P(a, v0 + 0.02), P(u0, v0 + 0.02)), I = gbs.plain;
  E.wall(I, 0, E.L, -1.5, top, [flip(arch, E.L)], 0, inn, true); O.wall(I, 0, O.L, -1.5, top, [flip(open, O.L)], 0, inn, true); B.wall(I, 0, B.L, -1.5, top, [], 0, inn, true); S.wall(I, 0, S.L, -1.5, top, [], 0, inn, true);
  const f = Math.max(...[[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map((p) => TER.h(...P(...p)))) - baseOf(b) + 0.03; // the paving lies on the highest corner of the ground
  const lid = (y, o, k) => T.quad(...o.map((p) => W(P(...p), y)), ...U, k); lid(f, [[u0, v0], [u1 - 0.02, v0], [u1 - 0.02, v1 - 0.1], [u0, v1 - 0.1]], [0.36, 0.34, 0.3]); lid(top, [[u0, c], [a, c], [a, v0], [u0, v0]], [0.3, 0.28, 0.24]);
  const m = B.L / 2, w = 0.92, G = gbs.glass || gbs.units; B.box(T, m - w - 0.16, m + w + 0.16, 0, 0.07, f, f + 2.45, LIME_D); for (const s of [-1, 1]) { const x = m + s * w / 2; B.flat(T, x - w / 2 + 0.012, x + w / 2 - 0.012, f + 0.02, f + 2.27, 0.08, shade(OAK, 0.5)); B.flat(G, x - 0.24, x + 0.24, f + 1.05, f + 2.05, 0.09, [1, 1, 1]); B.box(T, m + s * 0.07 - 0.015, m + s * 0.07 + 0.015, 0.09, 0.14, f + 0.95, f + 1.25, IRON); }
  for (const s of [0.13, L - 0.16]) { F.box(T, s - 0.05, s + 0.05, 0.04, 0.32, 3.42, 3.47, IRON); cage(F, gbs, s, 0.27, 2.75, { w: 0.11, h: 0.42, top: 3.44 }); }
}
const MORE = {
  // the brick tower at the end of the middle wing: pointed stone door, a column of stone windows beside it, stepped buttresses; gables either side
  [RYAN](P, gbs, tint, b) {
    gbs = { ...gbs, plain: gbs.blend || gbs.plain }; const [u0, u1, v0, v1] = TOWER, T = gbs.trim, L = v1 - v0, col = 3.5;
    prism(P, gbs, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], -1.5, 18.2, { tint, courses: [4.9], cap: 0.4, wins: (i, l) => (i === 1 ? [...[[1.3, 3.2], [5.9, 8.1], [9.5, 11.7], [13.5, 15.5]].slice(3).map(([a, b]) => win(col, 1.7, a, b, { n: 2, ny: [b - 0.8], ring: 0.32 }))] : i === 2 ? [win(l / 2, 1.1, 12.6, 14.6, { n: 1 })] : i === 0 ? [win(l / 2, 1.1, 12.6, 14.6, { n: 1 })] : []) });
    const F = look(P, 'E', u1, (v0 + v1) / 2, L); ryanOriel(F, gbs, col); ryanPorch(P, gbs, tint, b);
    const N = look(P, 'N', v1, (u0 + u1) / 2, u1 - u0), S = look(P, 'S', v0, (u0 + u1) / 2, u1 - u0);
    for (const [G, s] of [[F, L - 0.55], [F, 0.55], [N, 0.55], [S, S.L - 0.55]]) for (const [o, a, b] of [[0.85, G === N ? 5.3 : -1.5, 7.2], [0.5, 7.2, 12.4]]) { G.box(gbs.plain, s - 0.5, s + 0.5, 0, o, a, b, tint, true); const q = (x, d, y) => G.P(x, d, y), i = o === 0.85 ? 0.45 : 0; T.quad(q(s - 0.56, o + 0.06, b), q(s + 0.56, o + 0.06, b), q(s + 0.56, i, b + 0.75), q(s - 0.56, i, b + 0.75), ...U, LIME); for (const e of [-0.56, 0.56]) T.tri(...(e < 0 ? [q(s + e, i, b), q(s + e, o + 0.06, b), q(s + e, i, b + 0.75)] : [q(s + e, o + 0.06, b), q(s + e, i, b), q(s + e, i, b + 0.75)]), ...U.slice(0, 3), LIME); }
    for (const [m, w, pk, at, e] of [[-634.9, 8.6, 15.45, -79.95, 10.05], [-661.22, 11.85, 16.65, -82.2, 9.9]]) { const G = look(P, 'E', at, m, w); gable(G, gbs, 0, w, -0.4, 0, -1.5, e, pk, [-2, 2].flatMap((s) => [1.1, 5.2].map((y) => win(w / 2 + s, 1.7, y, y + 2.2, { ny: [y + 1.4] }))), tint, { slit: [1.4, 1.9, 2] }); }
  },
  [KNOTT]: twin, [SIEGFRIED]: twin,
  // the planted roof of the concourse: lawn, a pale edge, rings round the domes, the walks of the aerial picture (NAIP 2022); lidar: 9.9 m, the four corner beds 11.3 m
  [JOYCE](P, gbs) { // called with the pavilion: the round concourse and its beds are not fitted buildings
    const T = gbs.trim, y = 10.05, D = [[657.2, -451.7], [657.5, -562.3]], at = (q, h) => W(q, h), ring = ROOF.ring, s = area(ring) > 0 ? 1 : -1;
    for (const o of ROOF.beds) { cover(T, o.o, o.h + 0.05, GRASS); edge(T, o.o, 0.9, o.h + 0.08, PALE, area(o.o) > 0 ? 1 : -1); } cover(T, ring, y, GRASS); edge(T, ring, 1.4, y + 0.03, PALE, s);
    for (const [x, z] of D) { const N = 48, e = (r, i) => at([x + r * Math.cos(i / N * 2 * Math.PI), z + r * Math.sin(i / N * 2 * Math.PI)], y + 0.04); for (let i = 0; i < N; i++) T.quad(e(46.5, i), e(49, i), e(49, i + 1), e(46.5, i + 1), ...U, PALE); }
    const px = ([x, z]) => [x * 0.2 + 575, -390 - z * 0.2], clear = ([x, z]) => D.every(([a, c]) => Math.hypot(x - a, z - c) > 47) && inPoly([x, z], ring, []);
    for (const w of [[[150, 490], [285, 665]], [[50, 535], [250, 700]], [[265, 487], [130, 672]], [[357, 537], [325, 640]], [[410, 543], [415, 615]], [[520, 530], [498, 620]], [[580, 495], [710, 668]], [[612, 468], [770, 610]], [[770, 490], [600, 672]]]) { const [p, q] = w.map(px), l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(l / 2), o = [-(q[1] - p[1]) / l * 1.1, (q[0] - p[0]) / l * 1.1], g = (i) => [p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n]; for (let i = 0; i < n; i++) { const a = g(i), c = g(i + 1); if (clear(a) && clear(c)) T.quad(...[[a[0] - o[0], a[1] - o[1]], [c[0] - o[0], c[1] - o[1]], [c[0] + o[0], c[1] + o[1]], [a[0] + o[0], a[1] + o[1]]].map((e) => at(e, y + 0.035)), ...U, PALE); } }
  },
  // the pavilion of 2009-11: two brick towers, a front of glass in three parts between them, wings of three bays with tall windows, an open porch at each outer corner; a white roof with ribs running up to the dome
  [PAVILION](P, gbs, tint) {
    MORE[JOYCE](P, gbs); roundParts(gbs, tint);
    const T = gbs.trim, G = gbs.glass || gbs.units, WHITE = [0.72, 0.72, 0.70];
    const BR = [0.13, 0.10, 0.07], C = [0.60, 0.555, 0.46], pane = (n, ny) => ({ n, ny, ring: 0, frame: BR, t: 0.09, w: 0.09, z: 0.22 }), br = (F, a, b, c, d, y0, y1) => F.box(gbs.plain, a, b, c, d, y0, y1, tint, true, false);
    // a wing's face: piers forward, bays set back, a stone head over each, brick above. bays: [from, to, windows]; none: an open porch
    const wing = (F, piers, bays, top) => { const L = F.L, D = 0.55; F.wall(gbs.plain, 0, L, 8.4, top, [], 0, tint, true); F.box(T, -0.1, L + 0.1, -0.35, 0.09, top, top + 0.28, C); F.box(T, -0.05, L + 0.05, -0.35, 0.05, top - 0.02, top, LIME_D);
      for (const [a, b] of piers) { br(F, a, b, -D, 0, -1.5, 8.4); F.box(T, a - 0.05, b + 0.05, -D, 0.06, -1.5, 0.62, C); for (const s of [a + 0.42, b - 0.42]) if (b - a > 1.5) F.box(T, s - 0.03, s + 0.03, 0, 0.012, 0.62, top - 0.7, shade(tint, 0.13)); }
      for (const [a, b, n] of bays) { F.box(T, a, b, -D, -0.04, 7.15, 8.4, C);
        if (!n) { // the porch, 4 m deep: ceiling, back wall with louvres, its floor is the ground
          const z = -4, q = (s, o, y) => F.P(s, o, y); F.flat(gbs.plain, a, b, -1.5, 7.15, z, shade(tint, 0.8), true); T.quad(q(a, z, 7.15), q(b, z, 7.15), q(b, -D, 7.15), q(a, -D, 7.15), ...U, shade(C, 0.8)); for (const [s, e] of [[a, 1], [b, -1]]) { const v = [q(s, z, -1.5), q(s, -D, -1.5), q(s, -D, 7.15), q(s, z, 7.15)], uv = [[0, -0.9], [2.1, -0.9], [2.1, 4.5], [0, 4.5]], k = e > 0 ? [0, 1, 2, 3] : [1, 0, 3, 2]; gbs.plain.quad(...k.map((i) => v[i]), ...k.map((i) => uv[i]), shade(tint, 0.8)); }
          const m = (a + b) / 2; F.box(T, m - 1.1, m + 1.1, z, z + 0.06, 0.1, 6.6, BR); for (let y = 2.9; y < 6.5; y += 0.24) F.box(gbs.fine || T, m - 1.02, m + 1.02, z + 0.06, z + 0.13, y, y + 0.11, shade(BR, 1.7)); F.flat(G, m - 0.98, m + 0.98, 0.25, 2.75, z + 0.08, [1, 1, 1]); continue; }
        const w = Math.min(2.1, (b - a - 0.5 * (n + 1)) / n), g = (b - a - n * w) / (n + 1); F.wall(gbs.plain, a, b, -1.5, 7.15, Array.from({ length: n }, (_, i) => ({ a: a + g + i * (w + g), b: a + g + i * (w + g) + w, y0: 0.55, y1: 7.15 })), -D, tint, true);
        for (let i = 0; i < n; i++) { const s = a + g + i * (w + g); glaze(F, gbs, { a: s, b: s + w, y0: 0.55, y1: 7.15, k: pane(2, [2.2, 3.85, 5.5]) }, -D); if (i) br(F, s - g + 0.1, s - 0.1, -D, -0.2, -1.5, 7.15); } } };
    const PW = [[1.9, 8.6, 0], [10.2, 16.6, 2], [18.1, 24, 2]], PP = [[0, 1.9], [8.6, 10.2], [16.6, 18.1]], flip = (l, L) => l.map(([a, b, ...r]) => [L - b, L - a, ...r]).reverse();
    wing(look(P, 'S', -636, 633, 24), PP, PW, 11.5); { const k = 27 / 24, wide = (l) => l.map(([a, b, ...r]) => [a * k, b * k, ...r]); wing(look(P, 'S', -636, 685.5, 27), wide(flip(PP, 24)), wide(flip(PW, 24)), 11.5); }
    // the ends: the porch goes round the corner, then tall windows
    { const E = look(P, 'E', 699, -625.5, 21), Wf = look(P, 'W', 621, -625.5, 21), ps = [[0, 1.9], [5.6, 7.2], [19.4, 21]], bs = [[1.9, 5.6, 0], [7.2, 19.4, 4]]; wing(E, ps, bs, 11.5); wing(Wf, flip(ps, 21), flip(bs, 21), 11.5); for (const F of [E, Wf]) { const s = F === E ? 9 : 0; F.box(gbs.plain, s, s + 12, -0.6, -0.3, 11.5, 15, tint, true, false); F.box(T, s, s + 12, -0.65, -0.22, 15, 15.25, C); } }
    // set back over the wings: a long low window beside each tower
    for (const u of [642, 675]) { const F = look(P, 'S', -633, u, 5.4); F.flat(G, 0, 5.4, 12.15, 13.25, 0.04, [1, 1, 1]); for (let i = 0; i <= 4; i++) F.box(T, i * 1.33, i * 1.33 + 0.07, 0.03, 0.1, 12.15, 13.25, BR); F.box(T, -0.1, 5.5, 0, 0.09, 13.25, 13.4, C); F.box(T, -0.1, 5.5, 0, 0.09, 12.0, 12.15, C); }
    for (const u of [645, 665]) { // towers: two piers and a slot of windows between them, caps in steps, a flagpole
      prism(P, gbs, [[u, -637.4], [u + 7, -637.4], [u + 7, -630], [u, -630]], -1.5, 17.5, { tint, cap: 0.55, courses: [], wins: () => [] }); const F = look(P, 'S', -637.4, u + 3.5, 7);
      for (const [a, b, top] of [[0.25, 3.0, 17.6], [4.1, 6.75, 17.1]]) { br(F, a, b, 0, 0.7, -1.5, top); F.box(T, a - 0.07, b + 0.07, -0.2, 0.78, top, top + 0.75, C); F.box(T, a - 0.08, b + 0.08, 0, 0.85, -1.5, 0.95, C); for (const s of [a + 0.45, b - 0.45]) F.box(T, s - 0.03, s + 0.03, 0.7, 0.712, 1.2, top - 1, shade(tint, 0.13)); }
      F.flat(G, 3.0, 4.1, 0.9, 6.4, 0.06, [1, 1, 1]); F.flat(G, 3.0, 4.1, 9.0, 11.7, 0.06, [1, 1, 1]); for (const y of [0.9, 2.3, 3.7, 5.1, 6.4, 9.0, 10.3, 11.6]) F.box(T, 3.0, 4.1, 0.05, 0.12, y, y + 0.09, BR); F.box(T, 3.52, 3.59, 0.05, 0.12, 0.9, 6.4, BR); F.box(T, 3.52, 3.59, 0.05, 0.12, 9.0, 11.7, BR); F.box(T, 3.0, 4.1, 0, 0.3, 6.5, 7.0, C); F.box(T, 3.0, 4.1, 0, 0.3, 11.7, 12.0, C);
      const S = [0.62, 0.63, 0.64], R = 0.055; F.box(T, 3.55 - R, 3.55 + R, 0.42 - R, 0.42 + R, 12.6, 26.4, S); F.box(T, 3.45, 3.65, 0.2, 0.52, 12.6, 12.75, S); F.box(T, 3.47, 3.63, 0.34, 0.5, 26.4, 26.56, [0.6, 0.45, 0.16]); // a plain blue flag hangs in folds
      const n = 7, at = (i, y) => F.P(3.62 + i * 0.17, 0.42 + Math.sin(i * 1.5) * 0.13 * Math.min(1, i / 2), y - i * i * 0.022); for (let i = 0; i < n; i++) T.quad(at(i, 24.3), at(i + 1, 24.3), at(i + 1, 26.2), at(i, 26.2), ...U, shade([0.022, 0.04, 0.11], 0.8 + 0.4 * (i % 2))); }
    { // between the towers: doors under thin canopies, glass in three parts, a stone head, brick
      const F = look(P, 'S', -636.6, 658.5, 13), parts = [[0.15, 2.5], [3.9, 9.1], [10.5, 12.85]]; F.wall(gbs.plain, 0, 13, 4.0, 5.6, [], 0, tint, true); F.box(T, 0, 13, -0.3, 0.12, 13.3, 14.5, C); F.wall(gbs.plain, 0, 13, 14.5, 16.3, [], 0.02, tint, true); F.box(T, -0.05, 13.05, -0.4, 0.14, 16.3, 16.55, C); { const q = [[652, -636.6], [665, -636.6], [665, -633], [652, -633]].map((p) => W(P(...p), 16.4)); gbs.roofs.flat.quad(...q, [0, 0], [3, 0], [3, 1], [0, 1], [0.8, 0.8, 0.8]); }
      for (const [a, b] of [[2.5, 3.9], [9.1, 10.5]]) { br(F, a, b, -0.3, 0.45, -1.5, 13.3); F.box(T, a - 0.07, b + 0.07, 0, 0.55, -1.5, 1.3, C); }
      for (const [i, [a, b]] of parts.entries()) { const n = i === 1 ? 5 : 2; glaze(F, gbs, { a, b, y0: 5.6, y1: 13.3, k: pane(n, [7.15, 8.7, 10.25, 11.8]) }, 0); glaze(F, gbs, { a, b, y0: -0.4, y1: 4.0, k: { ...pane(i === 1 ? 6 : 2, [2.45]), z: 0.9 } }, 0); F.box(T, a - 0.35, b + 0.35, 0, 1.9, 3.85, 4.05, [0.34, 0.32, 0.30]); for (let k = 0; k < (i === 1 ? 6 : 2); k++) { const w = (b - a) / (i === 1 ? 6 : 2), s = a + (k + (k % 2 ? 0.14 : 0.86)) * w; F.box(gbs.fine || T, s - 0.02, s + 0.02, -0.83, -0.77, 0.85, 1.45, [0.6, 0.6, 0.58]); } }
      for (const s of [-8.6, 21.6]) F.box(T, s - 0.9, s + 0.9, 1.3, 1.8, 0.42, 0.5, [0.30, 0.17, 0.09]); }
    const a = [639.5, 680.5], c = [646, 674], y0 = -615, y1 = -598, h = 16.2; { const at = (t, y, z) => W(P(a[0] + (a[1] - a[0]) * t + ((c[0] - a[0]) * (1 - t) + (c[1] - a[1]) * t) * (y - y0) / (y1 - y0), y), z); T.quad(at(0, y0, h), at(1, y0, h), at(1, y1, h), at(0, y1, h), ...U, WHITE); T.quad(at(1, y0, 9), at(1, y1, 9), at(1, y1, h), at(1, y0, h), ...U, WHITE); T.quad(at(0, y1, 9), at(0, y0, 9), at(0, y0, h), at(0, y1, h), ...U, WHITE); T.quad(at(1, y1, 9), at(0, y1, 9), at(0, y1, h), at(1, y1, h), ...U, WHITE);
      for (let i = 0; i <= 5; i++) { const t = i / 5, w = 0.008, z = h + 2.4; T.quad(at(t - w, y0, h), at(t - w, y0, h + 0.4), at(t - w, y1, z), at(t - w, y1, h), ...U, WHITE); T.quad(at(t + w, y0, h + 0.4), at(t + w, y0, h), at(t + w, y1, h), at(t + w, y1, z), ...U, WHITE); T.quad(at(t - w, y0, h + 0.4), at(t + w, y0, h + 0.4), at(t + w, y1, z), at(t - w, y1, z), ...U, WHITE); } }
  },
};
// the round of the Joyce Center below its planted roof: upright fins on the hollow of the west side, the loading doors in the hollow of the east side and under the bed at the south-east
function roundParts(gbs, tint) {
  const T = gbs.trim, o = ROOF.ring, dark = [0.07, 0.065, 0.06];
  for (let i = 0; i < o.length; i++) { const p = o[i], q = o[(i + 1) % o.length], x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2; if (!(x > 583 && x < 611.5 && ((y > -537 && y < -526.5) || (y > -490.5 && y < -481)))) continue; const F = new Face(p, q), n = Math.max(1, Math.round(F.L / 1.5)); for (let k = 0; k < n; k++) { const s = (k + 0.5) * F.L / n; F.box(gbs.plain, s - 0.2, s + 0.2, 0, 0.45, -1.5, 9.6, tint, true, false); } }
  { const F = new Face([712.6, -528.4], [715.6, -527.3]), G = new Face([715.6, -527.3], [730.5, -526.8]); void F; G.flat(T, 1.2, 7.4, -1.5, 5.2, 0.03, dark); G.box(T, 0.9, 1.2, 0, 0.3, -1.5, 5.5, LIME_D); G.box(T, 7.4, 7.7, 0, 0.3, -1.5, 5.5, LIME_D); G.box(T, 0.9, 7.7, 0, 0.35, 5.2, 5.6, LIME_D); }
  { const F = new Face([701.2, -614.3], [719.7, -592.2]); F.flat(T, 1, F.L - 1, -1.5, 3.3, 0.03, dark); F.box(T, 0.8, F.L - 0.8, 0, 0.3, 3.3, 3.6, LIME_D); for (let i = 0; i <= 6; i++) { const s = 1 + (F.L - 2) * i / 6; F.box(gbs.plain, s - 0.35, s + 0.35, 0, 0.28, -1.5, 3.3, tint, true, false); if (i < 6) for (let y = 0.5; y < 3.2; y += 0.55) F.box(gbs.fine || T, s + 0.4, s + (F.L - 2) / 6 - 0.4, 0.03, 0.07, y, y + 0.04, [0.16, 0.15, 0.14]); } }
}
// Knott and Siegfried: wide bronze-framed windows, brick oriels in columns, a stone band over the ground floor, the low entrance block with its stone head
function twin(P, gbs, tint, b) {
  const t = TWIN[b.id], T = gbs.trim, G = gbs.glass || gbs.units, F = look(P, t.d, t.at, (t.v0 + t.v1) / 2, t.v1 - t.v0), S = (v) => (t.d === 'E' ? v - t.v0 : t.v1 - v), m = S(t.door), rows = [4.75, 8.05, 11.35], w = (s, y, k = 2.3) => win(s, k, y, y + 1.85, { n: 2, ny: [], ring: 0, frame: BRONZE, t: 0.12, w: 0.12, z: 0.3 }), top = b.m[0][5];
  const plain = [m, ...(b.id === SIEGFRIED ? [S(23.95), S(14.9)] : [])], holes = [...plain.flatMap((s) => rows.map((y) => w(s, y))), ...(b.id === SIEGFRIED ? [S(23.95), S(14.9)] : [S(41.8)]).map((s) => w(s, 1.0, 1.9))];
  block(F, gbs, 0, F.L, -0.4, 0, -1.5, top, holes, { tint, cap: 0.3 });
  for (const v of t.bays) { const s = S(v), k = 0.78, o = 0.62; F.box(gbs.plain, s - k, s + k, 0, o, 4.1, 13.1, tint, true, true); F.box(T, s - k - 0.04, s + k + 0.04, 0, o + 0.05, 13.1, 13.3, LIME);
    for (const y of rows) { F.box(T, s - k - 0.02, s + k + 0.02, 0, o + 0.02, y, y + 1.75, BRONZE); for (const e of [-1, 1]) F.flat(G, s + e * 0.38 - 0.32, s + e * 0.38 + 0.32, y + 0.1, y + 1.65, o + 0.035, [1, 1, 1]); for (const e of [-1, 1]) { const x = s + e * (k + 0.035), q = [F.P(x, 0.1, y + 0.1), F.P(x, o - 0.08, y + 0.1), F.P(x, o - 0.08, y + 1.65), F.P(x, 0.1, y + 1.65)]; G.quad(...(e < 0 ? q : [q[1], q[0], q[3], q[2]]), ...U, [1, 1, 1]); } } }
  F.box(T, 0, F.L, 0, 0.07, 3.3, 3.75, LIME); F.box(T, 0, F.L, 0, 0.06, -1.5, 0.7, LIME);
  { // the entrance block; its door leaves are bronze
    const a = m - 1.9, c = m + 1.9, o = 2.3; block(F, gbs, a, c, 0, o, -1.5, 2.65, [{ a: m - 1.0, b: m + 1.0, y0: -1.5, y1: 2.65 }], { tint, cap: 0 }); F.box(T, a - 0.05, c + 0.05, 0, o + 0.08, 2.65, 3.6, LIME); F.box(T, a - 0.1, c + 0.1, 0, o + 0.13, 3.6, 3.78, LIME);
    for (const [p, q] of [[a, m - 1.0], [m + 1.0, c]]) F.box(T, p - (p === a ? 0.05 : 0), q + (q === c ? 0.05 : 0), 0, o + 0.05, -1.5, 0.75, LIME, false, false); F.flat(T, m - 1, m + 1, 0, 2.65, o - 0.3, BRONZE); for (const e of [-1, 1]) F.flat(G, m + e * 0.49 - 0.36, m + e * 0.49 + 0.36, 0.25, 2.45, o - 0.27, [1, 1, 1]);
    for (const e of [-1, 1]) { const x = m + e, q = [F.P(x, o, -1), F.P(x, o - 0.3, -1), F.P(x, o - 0.3, 2.65), F.P(x, o, 2.65)]; T.quad(...(e < 0 ? q : [q[1], q[0], q[3], q[2]]), ...U, LIME_D); F.box(T, m + e * 0.06 - 0.02, m + e * 0.06 + 0.02, o - 0.27, o - 0.2, 0.9, 1.5, [0.5, 0.4, 0.2]); } }
  for (const v of b.w) { if (v[4] > 0 || v[5] < 13 || Math.hypot(v[2] - v[0], v[3] - v[1]) < 1) continue; const q = new Face([v[0], v[1]], [v[2], v[3]]); q.box(T, 0, q.L, 0, 0.07, 3.3, 3.62, LIME); } // the band goes round
}

const SOLID = { [RYAN]: [box(...TOWER), box(-79, -77.9, -630.6, -629.5), box(-79, -77.9, -624.7, -623.6), box(-79, -78.15, -628.4, -625.8), box(-78.02, -77.6, -623.6, -622.98), box(-78.02, -77.6, -621.08, -620.3), box(-82.8, -77.6, -620.72, -620.3)], [KNOTT]: porch(489, 491.7, 47.9, 51.7, 'E', 49.8, 1, 0.3), [SIEGFRIED]: porch(345.9, 348.6, 33, 36.8, 'W', 34.9, 1, 0.3), [PAVILION]: [box(645, 652, -638, -630), box(665, 672, -638, -630), box(652, 665, -637.4, -633)] };
export const moreSolids = (b) => { const P = turn(b.ax || 0); return SOLID[b.id]?.map((o) => o.map((q) => P(...q))); };
export function drawMore(b, gbs, tint) { MORE[b.id]?.(turn(b.ax || 0), gbs, tint, b); }
