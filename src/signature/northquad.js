// Halls north and west of God Quad as photographs show them: Breen-Phillips, Farley, Geddes, Carroll, Lewis, the Keenan-Stanford link, Old College and the Log Chapel.
// Pages looked at (nothing of them is copied): residentiallife.nd.edu breen-phillips, farley, carroll, lewis; tour.nd.edu breen-phillips-hall, farley-hall, geddes-hall, keenan-hall, lewis-hall, old-college, log-chapel.
// Plans, eaves and ridges: lidar 2017 and OpenStreetMap. The pictures show one or two fronts of each hall; the windows of the others follow the same rhythm (assumed), and so do the depth of the porches' mouldings.
import { TER, baseOf } from '../terrain.js';
import { Face, LIME, LIME_D, rect } from './sash.js';
import { Face as Solid, arc as fourCentred, shade } from './eastparts.js';
import { CELL, openRect } from '../windows.js';
import { heroSolids } from './north.js';
import { W } from '../geo.js';
import { cage, leaf, lobby } from './hardware.js';
import { nameOn } from './names.js';
import { brickPorch, copperPipes } from './zahm.js';

const BP = 152170417, FARLEY = 152173979, GEDDES = 16148836, CARROLL = 206874639, LEWIS = 3184210, KEENAN = 152170433, OLD = 594304561, CHAPEL = 594304557;
const U = [[0, 0], [1, 0], [1, 1], [0, 1]], OAK = [0.27, 0.115, 0.045], PLANK = [0.10, 0.05, 0.026], GLASS = [0.045, 0.055, 0.066], BRONZE = [0.05, 0.042, 0.034], WHITE = [0.6, 0.57, 0.5], SPAN = [0.15, 0.18, 0.16];
export const turn = (ax) => { const c = Math.cos(ax), s = Math.sin(ax); return (u, v) => [u * c - v * s, u * s + v * c]; };

// ---------------------------------------------------------------- windows: [middle, sill, width, height]
export const pair = (s, y, w = 0.82, h = 1.6, d = 0.52) => [[s - d, y, w, h], [s + d, y, w, h]], three = (s, y, w = 0.78, h = 1.6) => [-0.92, 0, 0.92].map((d) => [s + d, y, w, h]);
export const every = (L, step, sills, make, edge = 0.4) => { if (L < 2.2) return []; const n = Math.max(1, Math.round((L - 2 * edge) / step)), t = (L - 2 * edge) / n; return Array.from({ length: n }, (_, i) => edge + t * (i + 0.5)).flatMap((s) => sills.flatMap((y) => (t < 2.6 ? [[s, y, 0.8, 1.6]] : make(s, y)))); };

// A hall's walls, in its own axes: { a: [u, v], b: [u, v], y0, y1, gab, win, belt, own }. own: a gable with windows in it, drawn here
export function walls(b, list) {
  const P = turn(b.ax), S = list.map((w) => { const p = P(...w.a), q = P(...w.b); return { ...w, F: new Face(p, q), row: [...p, ...q, w.y0 ?? -1, w.y1, w.gab || 0] }; });
  b.w = S.map((w) => w.row); b.own = S.filter((w) => w.own);
  b.plan = (r) => { // the row may have been cut where another wall covers it
    const w = S.find((q) => { const at = (x, y) => [(x - q.F.p[0]) * q.F.d[0] + (y - q.F.p[1]) * q.F.d[1], (x - q.F.p[0]) * q.F.n[0] + (y - q.F.p[1]) * q.F.n[1]], [s0, o0] = at(r[0], r[1]), [s1, o1] = at(r[2], r[3]); return s1 > s0 && Math.abs(o0) < 0.05 && Math.abs(o1) < 0.05 && s0 > -0.1 && s1 < q.F.L + 0.1 && Math.abs(q.y1 - r[5]) < 0.05; });
    if (!w) return { win: [] }; if (w.own) return 'own'; const s0 = (r[0] - w.F.p[0]) * w.F.d[0] + (r[1] - w.F.p[1]) * w.F.d[1], L = Math.hypot(r[2] - r[0], r[3] - r[1]);
    return { win: (typeof w.win === 'function' ? w.win(w.F.L) : w.win || []).map(([s, ...q]) => [s - s0, ...q]).filter((q) => q[0] - q[2] / 2 > 0.1 && q[0] + q[2] / 2 < L - 0.1 && q[1] > Math.max(0, r[4]) + 0.2 && q[1] + q[3] < r[5] - 0.15), belt: r[4] <= 0 ? w.belt : null, holes: (w.holes || []).map((q) => [q[0] - s0, q[1], q[2] - s0, q[3]]) };
  };
}
const move = (data, id, near, to) => { const d = (data.doors || []).filter((q) => q[5] === id).sort((p, q) => Math.hypot(p[0] - near[0], p[1] - near[1]) - Math.hypot(q[0] - near[0], q[1] - near[1]))[0]; if (d) { d[0] = to[0]; d[1] = to[1]; } };

// Geddes' pointed lights, two and two: half width, sill, spring of the arch, its rise
const LANCET = { h: 0.47, y: 1.2, spring: 3.4, rise: 0.78 }, lancets = (at) => at.flatMap((s) => [-0.6, 0.6].map((k) => [s + k - LANCET.h, LANCET.y, s + k + LANCET.h, LANCET.spring + LANCET.rise]));
const THREE_ROWS = [1.55, 4.65, 7.75], BELT = [0.98, 1.16];
const quad3 = (L) => every(L, 4.1, THREE_ROWS, pair);

export function prepareNorthQuad(data) {
  const get = (id) => data.buildings.find((q) => q.id === id);
  { const b = get(BP); if (b?.w) { // two gables at the north end, a slate roof with a row of small dormers, a gabled cross wing at the south
    const P = turn(b.ax), e = 10.1, [x, y] = P(257.15, -32), [nx, ny] = P(262.4, -9.75), [sx, sy] = P(264, -54.1), [lx, ly] = P(272.05, -16.15), [ex, ey] = P(278.1, -9.75), c = ['6f7a86', '74787c'];
    b.m = [[x, y, 26, 7.15, 1, e, 2, 7.15, 14.37, c[0]], [nx, ny, 14, 4.35, 0, e, 1, 3.95, 0, c[0]], [sx, sy, 15.6, 4.1, 0, 10.5, 1, 3.8, 0, c[0]], [lx, ly, 7.75, 2.05, 0, 4.46, 0, 0, 0, 'cfcfc8'], [ex, ey, 1.7, 4.35, 0, 4.46, 0, 0, 0, 'cfcfc8']];
    // c > 0: the west side. l runs north from the middle
    b.rf = [...[-1.2, -4.9, -9.9, -13.6].concat([8.5, 3.6]).map((l) => [3, 0, l, 5.75, 1.25, 13.05, 1]), ...[9, 4, -1, -6, -11].map((l) => [3, 0, l, -5.75, 1.25, 13.05, 1])];
    const side = (L) => every(L, 3.9, THREE_ROWS, pair), attic = [[4.35, 10.5, 0.8, 1.45]].flatMap(([s, ...q]) => [[s - 0.5, ...q], [s + 0.5, ...q]]);
    walls(b, [
      { a: [248.4, -5.4], b: [248.4, -14.1], y1: e, gab: 3.95, own: 1, belt: BELT, win: [...attic, ...pair(4.35, 7.75), ...THREE_ROWS.slice(1).flatMap((q) => [[7.6, q, 0.8, 1.6]]), [1.1, 1.55, 0.8, 1.6], [1.1, 4.65, 0.8, 1.6]], bay: [4.35, 2.35, 1.0, 7.0] },
      { a: [248.4, -14.1], b: [250, -14.1], y1: e }, { a: [250, -14.1], b: [250, -50], y1: e, belt: BELT, win: () => [...pair(1.85, 5.3, 0.72, 1.15, 0.45), ...pair(1.85, 7.75), ...[5.6, 9.2, 12.8, 16.9, 20.5, 24.6, 28.2, 32.2, 35].flatMap((s, i) => THREE_ROWS.flatMap((q) => (i === 2 && q < 5 ? [] : i === 8 ? [[s, q, 0.8, 1.6]] : pair(s, q))))] },
      { a: [250, -50], b: [248.4, -50], y1: 10.5 }, { a: [248.4, -50], b: [248.4, -58.2], y1: 10.5, gab: 3.8, own: 1, belt: BELT, win: [...THREE_ROWS.flatMap((q) => pair(4.1, q)), [3.6, 10.7, 0.8, 1.4], [4.6, 10.7, 0.8, 1.4]] },
      { a: [248.4, -58.2], b: [279.6, -58.2], y1: 10.5, belt: BELT, win: side }, { a: [279.6, -58.2], b: [279.6, -50], y1: 10.5, gab: 3.8, own: 1, belt: BELT, win: THREE_ROWS.flatMap((q) => pair(4.1, q)) }, { a: [279.6, -50], b: [264.3, -50], y1: 10.5, belt: BELT, win: side },
      { a: [264.3, -50], b: [264.3, -18.2], y1: e, belt: BELT, win: side }, { a: [264.3, -18.2], b: [264.3, -14.1], y0: 4.4, y1: e, win: (L) => [...pair(L / 2, 7.75)] }, { a: [264.3, -14.1], b: [276.4, -14.1], y0: 4.4, y1: e, win: (L) => every(L, 3.9, [5.4, 7.75], pair) },
      { a: [276.4, -14.1], b: [276.4, -5.4], y0: 4.4, y1: e, gab: 3.95, own: 1, win: [5.4, 7.75].flatMap((q) => pair(4.35, q)) }, { a: [276.4, -5.4], b: [248.4, -5.4], y1: e, belt: BELT, win: side },
      { a: [264.3, -18.2], b: [279.8, -18.2], y1: 4.46, win: (L) => every(L, 3.9, [1.3], three) }, { a: [279.8, -18.2], b: [279.8, -5.4], y1: 4.46, win: (L) => every(L, 3.9, [1.3], three) }, { a: [279.8, -5.4], b: [276.4, -5.4], y1: 4.46 }]);
    move(data, BP, [248.7, -1.8], P(249.98, -15.9)); b.parts = [{ k: 'cant', a: P(250, -14.1), b: P(250, -50), q: [12.8, 2.1, 0.9, 7.0] }, { k: 'gable', a: P(250.02, -14.0), b: P(250.02, -17.8), y0: e, e: 11.7, top: 13.9, win: pair(1.9, 10.25, 0.72, 1.35, 0.45) }, { k: 'porch', a: P(248.45, -14.15), b: P(248.45, -17.65), depth: 1.55, h: 1.15, top: 4.5, name: 'BREEN-PHILLIPS HALL' }];
  } }
  { const b = get(FARLEY); if (b?.w && b.m.length > 3) { // tall gable over an oak door in the south front, a stone porch in the west one
    const P = turn(b.ax), low = (y) => (Math.abs(y - 11.9) < 0.05 || Math.abs(y - 10.44) < 0.05 ? 10.5 : Math.abs(y - 12.8) < 0.1 ? 10.5 : y), e = 10.5; b.w = b.w.map((w) => [w[0], w[1], w[2], w[3], Math.min(low(w[4]), 10.4), low(w[5]), w[5] > 11 && w[6] > 0 ? (w[6] < 2 ? 3.7 : 3.9) : w[6]]);
    b.m = b.m.map((m, i) => (i === 0 ? [m[0], m[1], m[3], m[2], 1, e, 2, m[2], 14.65, '6f7680'] : i === 1 ? [...m.slice(0, 5), e, 2, m[3], 14.46, '6f7680'] : i === 2 ? [...m.slice(0, 5), e, 1, 3.7, 0, '6f7680'] : i === 3 ? [...m.slice(0, 5), e, 1, 3.9, 0, '6f7680'] : m));
    { // the footprint runs 3 m past the north eaves: the lidar has lawn there, not the flat strip that was made of it
      const lv = (x, y) => y * Math.cos(b.ax) - x * Math.sin(b.ax), i = b.m.findIndex((m) => m[3] < 1.6 && Math.abs(lv(m[0], m[1]) - 62) < 0.5); if (i > 3) b.m.splice(i, 1);
      const N = 60.45, at = (x, y) => (lv(x, y) > 63 && lv(x, y) < 64 ? P(x * Math.cos(b.ax) + y * Math.sin(b.ax), N) : [x, y]);
      b.w = b.w.filter((w) => !(Math.abs(lv(w[0], w[1]) - 60.45) < 0.2 && Math.abs(lv(w[2], w[3]) - 60.45) < 0.2)).map((w) => [...at(w[0], w[1]), ...at(w[2], w[3]), ...w.slice(4)]).filter((w) => Math.hypot(w[2] - w[0], w[3] - w[1]) > 0.3); b.o = b.o.map((q) => at(q[0], q[1]));
    }
    const [gx, gy] = P(256.35, 9.6); b.m.push([gx, gy, 3.0, 3.95, 1, e, 1, 3.95, 0, '6f7680']); // the south gable's own roof
    const uv = (x, y) => { const c = Math.cos(b.ax), s = Math.sin(b.ax); return [x * c + y * s, y * c - x * s]; }, list = []; let S = null;
    for (const w of b.w) { const a = uv(w[0], w[1]), q = uv(w[2], w[3]); if (Math.abs(a[1] - q[1]) < 0.3 && a[1] < 10 && w[4] < 0 && q[0] > a[0]) { S = S ? { a: a[0] < S.a[0] ? a : S.a, b: q[0] > S.b[0] ? q : S.b } : { a, b: q }; continue; }
      const L = Math.hypot(w[2] - w[0], w[3] - w[1]), g = w[6] > 0; list.push({ a, b: q, y0: w[4], y1: w[5], gab: w[6], own: g ? 1 : 0, belt: BELT, win: g ? [...THREE_ROWS.flatMap((y) => pair(L / 2, y)), ...pair(L / 2, 10.7, 0.75, 1.3, 0.47)] : quad3 }); }
    const v = S.a[1], u0 = S.a[0], u1 = S.b[0], f = v - 1.3, row = (l) => l.flatMap(([s, k]) => THREE_ROWS.flatMap((y, i) => (k === 1 ? [[s, y, 0.75, 1.6]] : i || k === 2 ? pair(s, y) : three(s, y)))), [ga, gb] = [252.4, 260.3];
    list.push({ a: [u0, v], b: [ga, v], y1: e, belt: BELT, win: row([[ga - u0 - 2.1, 2]]) }, { a: [ga, v], b: [ga, f], y1: e }, { a: [ga, f], b: [gb, f], y1: e, gab: 3.95, own: 1, belt: BELT, stone: 1, win: [4.65, 7.75].flatMap((y) => pair(3.95, y)).concat(pair(3.95, 10.8, 0.75, 1.4, 0.47)) }, { a: [gb, f], b: [gb, v], y1: e },
      { a: [gb, v], b: [u1, v], y1: e, belt: BELT, win: row([[1.0, 1], [4.3, 3], [8.7, 3], [13, 3]]) });
    { const q = list.find((w) => w.a[1] > 34 && w.b[1] < 34 && w.a[0] < 252 && w.y0 < 0), t = q && q.a[1] - 35.3; if (q) q.win = (L) => quad3(L).flatMap((k) => (Math.abs(k[0] - t) > 2.6 || k[1] > 7 ? [k] : [])).concat(pair(t, 5.5, 0.75, 1.15, 0.47)); } // over the porch: low windows, as over the one of Breen-Phillips
    for (const w of list) if (w.gab > 0) w.verge = 1; // no copings here (by eye: residentiallife.nd.edu, farley-hall)
    walls(b, list); // dormers over the south front (mass 3, c < 0), the west and the east side of the long wing
    const l3 = (u) => u - uv(b.m[3][0], b.m[3][1])[0]; b.rf = [...[ga - 2.1, gb + 1.0, gb + 4.3, gb + 8.7, gb + 13].map((u) => [3, 3, l3(u), -3.35, 1.7, 13.2, 1]), ...[-16, -11.8, -7.6, -3.4, 0.8, 5, 9.2, 13.4].flatMap((l) => [[3, 0, l, 5.4, 1.3, 13.2, 1], [3, 0, l, -5.4, 1.3, 13.2, 1]]), ...[-12, -7.8, -3.6, 0.6].map((l) => [3, 1, l, 4.35, 1.3, 13.1, 1]), ...(b.rf || []).filter((r) => r[0] === 2 && r[1] === 2)];
    const d = P(256.35, f), n = [d[0] - P(256.35, f + 1)[0], d[1] - P(256.35, f + 1)[1]]; data.doors.push(Object.assign([+d[0].toFixed(2), +d[1].toFixed(2), n[0], n[1], 0, FARLEY], { kit: 'gothicGrand' })); /* two leaves under a wide arch */ data.roads.push({ t: 'footway', f: 1, w: 2.4, br: 0, n: '', p: [[d[0] + n[0], d[1] + n[1]], [254.8, 20.5]] });
    const west = Math.min(...list.map((q) => q.a[0]).filter((u) => u > 248.5)); b.parts = [{ k: 'porch', a: P(248.1, 37.3), b: P(248.1, 33.3), depth: Math.max(1.2, west - 248.1), h: 1.3, top: 4.95, low: true, name: 'FARLEY HALL' }]; move(data, FARLEY, [246.31, 51.21], P(west - 0.02, 35.3));
  } }
  { const b = get(GEDDES); if (b?.w) { // a gabled bay with a stone oriel over the arched door, pointed windows in pairs below, a canted bay at the west gable
    const P = turn(b.ax), v = -54.06, e = 12.78, f = v - 1.0, uv = (x, y) => { const c = Math.cos(b.ax), s = Math.sin(b.ax); return [x * c + y * s, y * c - x * s]; }, list = [], row = (ss, low) => ss.flatMap((s) => [...pair(s, 5.75, 0.95, 1.9, 0.6), ...pair(s, 9.55, 0.95, 1.9, 0.6), ...(low ? pair(s, 1.4, 0.85, 2.3, 0.55) : [])]), belt = [4.75, 5.0];
    for (const w of b.w) { const a = uv(w[0], w[1]), q = uv(w[2], w[3]); if (Math.abs(a[1] - v) < 0.3 && Math.abs(q[1] - v) < 0.3) continue; const L = Math.hypot(w[2] - w[0], w[3] - w[1]); list.push({ a, b: q, y0: w[4], y1: w[5], gab: w[6], own: w[6] > 0 ? 1 : 0, belt, win: w[6] > 0 ? [1.6, 11.7].flatMap((s) => [1.4, 5.75, 9.55].map((y) => [s, y, 0.95, 1.9])).concat(a[0] > 320 ? [...pair(L / 2, 5.75), ...pair(L / 2, 9.55), ...pair(L / 2, 13.6)] : pair(L / 2, 13.9)) : (l) => every(l, 4.2, [1.4, 5.75, 9.55], (s, y) => pair(s, y, 0.95, 1.9, 0.6)), bay: w[6] > 0 && a[0] < 320 ? [L / 2, 2.6, 1.9, 12.1, 1] : null }); }
    const us = uv(309.7, -38.9)[0], ue = uv(340, -37.4)[0], [ga, gb] = [319.3, 325.6];
    list.push({ a: [us, v], b: [ga, v], y1: e, belt, win: row([2.2, 5.9, 9.5]), holes: lancets([2.2, 5.9, 9.5]) }, { a: [ga, v], b: [ga, f], y1: 13.2 }, { a: [ga, f], b: [gb, f], y1: 13.2, gab: 3.9, own: 1, hole: [3.15 - 1.35, -1.5, 3.15 + 1.35, 4], win: [[2.75, 11.6, 0.8, 1.7], [3.55, 11.6, 0.8, 1.7]] }, { a: [gb, f], b: [gb, v], y1: 13.2 }, { a: [gb, v], b: [ue, v], y1: e, belt, win: row([2.2, 5.9, 9.6], 1) }); walls(b, list);
    const [x, y] = P((ga + gb) / 2, f + 3.4), m1 = uv(b.m[1][0], b.m[1][1]); b.m = [...b.m.map((q) => [...q]), [x, y, 3.4, 3.15, 1, 13.2, 1, 3.9, 0, '8a9096']]; b.m[1][9] = '8a9096';
    b.rf = [...[311, 314.8, 330, 334].map((u) => [3, 1, u - m1[0], -4.7, 1.45, 16.95, 1]), ...(b.rf || []).filter((r) => r[1] !== 1)];
    b.parts = [{ k: 'oriel', a: P(ga, f), b: P(gb, f), s: 3.15 }, { k: 'lancets', a: P(us, v), b: P(ga, v), at: [2.2, 5.9, 9.5] }, { k: 'stones', a: P(us, v), b: P(ga, v), at: [2.2, 5.9, 9.5], ys: [5.75, 9.55], sq: true, end: 0.35 }, { k: 'stones', a: P(gb, v), b: P(ue, v), at: [2.2, 5.9, 9.6], ys: [5.75, 9.55], end: -0.35 }]; const d = data.doors.find((q) => q[5] === GEDDES && q[4] === 2); if (d) { [d[0], d[1]] = P((ga + gb) / 2, f - 0.02); d.own = true; }
  } }
  { const b = get(CARROLL); if (b?.w) { // four storeys of sashes in pairs, a broad gable in the middle of either long side
    // the survey of 2017 has it 3.6 m east of the mapped outline, the eaves a metre lower and the ridge two metres higher than fitted before
    const P = turn(b.ax), u = -717, v = -111.6, hu = 7.85, hv = 20.3, [x, y] = P(u, v), e = 17, h = 6.5; { const [dx, dy] = P(3.6, 0), go = (q) => [q[0] + dx, q[1] + dy]; b.o = b.o.map(go); b.hl = (b.hl || []).map((r) => r.map(go)); b.c = go(b.c); if (data.doors) data.doors = data.doors.map((d) => (d[5] === CARROLL ? [...go(d), ...d.slice(2)] : d)); b.m[0] = [x, y, hu, hv, 0, e, 2, 4.5, 0]; }
    const o = 0.45, rows = [[1.15, 1.65], [4.6, 2.05], [8.75, 2.05], [12.9, 2.05]], win = (L) => rows.flatMap(([y, t]) => (L > 13.3 && L < 14.2 ? [3.6, 9.5] : L > 15 ? [3.2, L / 2, L - 3.2] : [2, L / 2, L - 2]).flatMap((s) => pair(s, y, 1, t, 0.72))), list = [], top = { y1: e, belt: [16.25, 16.5] };
    for (const k of [1, -1]) { const p = (du, dv) => [u + du * k, v + dv * k], L = 2 * h; list.push({ a: p(hu, -hv), b: p(hu, -h), y1: e, win }, { a: p(hu, -h), b: p(hu + o, -h), y1: e }, { a: p(hu + o, -h), b: p(hu + o, h), y1: e, gab: 4.5, own: 1, win: [...win(L), ...[-2, -1, 0, 1, 2].map((i) => [h + i * 0.95, 17.4, 0.6, 0.95])], course: [16.3, 16.55], cross: 1 }, { a: p(hu + o, h), b: p(hu, h), y1: e }, { a: p(hu, h), b: p(hu, hv), y1: e, win }, { a: p(hu, hv), b: p(-hu, hv), y1: e, win }); }
    walls(b, list); b.m = [[...b.m[0].slice(0, 9), '5f6a78'], [x, y, hu + o, h, 0, e, 1, 4.5, 0, '5f6a78']]; b.rf = (b.rf || []).filter((r) => r[0] === 2); b.parts = [{ k: 'lobby', F: new Face(P(u + hu + o, v - 2), P(u + hu + o, v + 2)) }, { k: 'strips', F: new Face(P(u + hu + o, v - h), P(u + hu + o, v + h)) }]; // the glass lobby stands before the side to the lake; NAIP 2022 shows its dark roof there and none to the west, and the paved walks along both long sides
    for (const q of [[[-704.5, -93], [-704.5, -120], [-705.3, -131], [-707.3, -134.4]], [[-727.2, -94], [-727.2, -133]]]) data.roads?.push({ t: 'footway', f: 1, w: 2.2, br: 0, n: '', p: q.map((r) => P(...r)) });
    b.parts.push({ k: 'knobs', at: [...[-1, 1].flatMap((i) => [-1, 1].map((j) => [...P(u + i * (hu - 0.1), v + j * (hv - 0.1)), e])), ...[-1, 1].map((j) => [...P(u, v + j * (hv - hu)), e + 4.5])] }); // small stone finials: the four corners and the ends of the ridge
  } }
  { const b = get(OLD); if (b?.w) { // brick, low hipped shingle roof, a flat-roofed wing of two storeys on the lake side, porch on the uphill front
    const P = turn(b.ax), U0 = -304.9, U1 = -295.1, V0 = 9.5, V1 = 23.1, VW = 26, e = 7.23, w5 = 5.05, up = [5.45, 1.2], mid = [2.35, 1.75], one = (ss, [y, h]) => ss.map((s) => [s, y, 0.95, h]), [x, y] = P((U0 + U1) / 2, (V1 + VW) / 2);
    const m = b.m[0]; b.m = [[m[0], m[1], m[3], m[2], 1, ...m.slice(5, 9), '7d6d5a'], [x, y, (U1 - U0) / 2, (VW - V1) / 2, 0, w5, 0, 0, 0, '6d6a66']]; b.shingle = true; b.wood = [0.70, 0.60, 0.48]; b.tint = null; b.par = 0; b.fascia = [0.46, 0.43, 0.36];
    walls(b, [{ a: [U1, V0], b: [U1, V1], y1: e, win: [...one([2.2, 8.8, 12], up), ...one([6.6, 8.8], mid)] }, { a: [U1, V1], b: [U0, V1], y0: w5 - 0.1, y1: e, win: one([2, 4.9, 7.8], [5.7, 0.95]) }, { a: [U0, V1], b: [U0, V0], y1: e, win: (L) => every(L, 3.4, [1], (s) => [...one([s], up), ...one([s], mid)]) }, { a: [U0, V0], b: [U1, V0], y1: e, win: (L) => every(L, 3.2, [1], (s) => [...one([s], up), ...one([s], mid)]) },
      { a: [U1, V1], b: [U1, VW], y1: w5, win: [[1, 2.75, 0.95, 1.6], [1.95, 2.75, 0.95, 1.6]].concat([[1, 0.35, 0.95, 1.65], [1.95, 0.35, 0.95, 1.65]]) }, { a: [U1, VW], b: [U0, VW], y1: w5, win: [1.6, 4.6, 7.8].flatMap((s) => pair(s, 2.75, 0.72, 1.5, 0.42)).concat(pair(1.6, 0.4, 0.72, 1.5, 0.42), pair(7.8, 0.4, 0.72, 1.5, 0.42)) }, { a: [U0, VW], b: [U0, V1], y1: w5, win: [[1.45, 2.75, 0.95, 1.6]] }]);
    { const plan = b.plan; b.lights = new Map(); b.plan = (r) => { const q = plan(r); if (!q?.win?.length) return q; const hs = q.win.map(([s, y, w, h]) => ({ a: s - w / 2, b: s + w / 2, y0: y, y1: y + h })); b.lights.set(r.slice(0, 5).map((v) => v.toFixed(2)).join(), [r.slice(0, 4), hs]); return { ...q, win: [], holes: [...(q.holes || []), ...hs.map((h) => [h.a, h.y0, h.b, h.y1])] }; }; } // two plain dark sashes, one pane each: drawn below
    b.parts = [{ k: 'panes' }, { k: 'stoop', F: new Face(P(U1, V0), P(U1, V1)), s: 3.4 }, { k: 'hood', F: new Face(P(U1, VW), P(U0, VW)), s: 4.6 }, ...[[[U1, V1], [U1, VW]], [[U1, VW], [U0, VW]], [[U0, VW], [U0, V1]]].map(([p, q]) => ({ k: 'eave', F: new Face(P(...p), P(...q)), y: w5 }))]; b.rf = (b.rf || []).map(([k, i, l, c, ...q]) => [k, i, c, -l, ...q]); // the ridge runs along the long side, so the chimney stands on the slates
  } }
  for (const d of data.doors || []) if (d[5] === LEWIS) d.kit = 'modern'; // glass doors at the back of the porch, no stone doorway
  { const b = get(LEWIS); if (b?.w) { // arcade on the ground, bands of paler brick, a dark panel under every window
    const rows = [1.3, 4.35, 7.4, 10.45, 13.5], P = (w) => new Face([w[0], w[1]], [w[2], w[3]]), side = (w, s) => { const F = P(w); return TER.h(...F.xy(s, 0.6)) - baseOf(b); }, clear = (w, s, y) => w[4] > 0 || y > side(w, s) + 3.3; // the lawn stands up to a storey higher on one side: no window behind the arcade
    const bays = [], Q = turn(b.ax), [pu, p0, p1] = LEWIS_PORCH; b.parts = [{ k: 'lewis', bays }, { k: 'lewisporch', a: Q(pu, p0), b: Q(pu, p1), depth: pu + 16.9 }];
    { const [x, y] = Q(pu + 0.1, 147.2), at = [-16.2, 148.9]; data.roads.push({ t: 'footway', f: 1, w: 3.2, br: 0, n: '', p: [[x, y], at] }); const d = data.doors.find((q) => q[5] === LEWIS); if (d) [d[0], d[1]] = Q(-16.9, 147.2); } // the walk goes up to the middle arch, the doors are behind it
    b.plan = (w) => { // called for each wall as it is built; what stands before it is kept for drawNorthQuad
      const F = P(w), L = F.L; if (w[5] < 8) return { win: every(L, 3.6, [1.1, 4.7], (s, y) => [[s, y, 1.25, 1.6]]) };
      const win = every(L, 3.6, rows, (s, y) => [[s, y, 1.4, 1.65]]).filter((q) => q[1] > w[4] + 0.5 && clear(w, q[0], q[1])), t = (L - 0.8) / Math.max(1, Math.round((L - 0.8) / 3.6)), arches = [];
      const doors = (b.portals || []).filter((d) => Math.abs((d.x - F.p[0]) * F.n[0] + (d.y - F.p[1]) * F.n[1]) < 0.4).map((d) => [(d.x - F.p[0]) * F.d[0] + (d.y - F.p[1]) * F.d[1], d.hw + 1.3]);
      if (w[4] <= 0 && t >= 3) for (let s = 0.4 + t / 2; s < L; s += t) if (!doors.some((d) => Math.abs(d[0] - s) < d[1])) { const h = Math.min(1.45, t / 2 - 0.35), y0 = side(w, s) + 0.05, A = segment(h, y0 + 1.85, 0.5); arches.push({ s, h, y0, A, top: Math.max(...A.map((q) => q[1])) }); }
      if (L > 3) bays.push({ F, y0: w[4], y1: w[5], win: t > 2.6 ? win : [], arches, clear: (y) => clear(w, L / 2, y) });
      return { win, holes: arches.map((q) => [q.s - q.h, q.y0, q.s + q.h, q.top]) };
    };
  } }
  { const b = get(KEENAN); if (b?.w) { const wings = b.plan, w = b.w.find((q) => q[5] < 7 && Math.abs(q[0] - 161.5) < 0.8 && q[1] < 140 && q[3] > 147); if (w) { // the link: windows like the wings', in front of the stairs a stone frame full of glass
    const W0 = new Face([w[0], w[1]], [w[2], w[3]]), H = w[5], link = { k: 'link', F: W0, units: [] }; b.parts = [link];
    b.plan = (r) => { const F = new Face([r[0], r[1]], [r[2], r[3]]); if (r[5] !== H || F.L < 10 || F.d[0] * W0.d[0] + F.d[1] * W0.d[1] < 0.999 || Math.abs((r[0] - w[0]) * W0.n[0] + (r[1] - w[1]) * W0.n[1]) > 0.3) return wings?.(r) ?? null; link.F = F;
      const along = (q) => (q.x - F.p[0]) * F.d[0] + (q.y - F.p[1]) * F.d[1], ds = (b.portals || []).filter((q) => Math.abs((q.x - F.p[0]) * F.n[0] + (q.y - F.p[1]) * F.n[1]) < 0.4 && along(q) > 6 && along(q) < F.L - 4).sort((p, q) => along(q) - along(p)), d = ds[0], sd = d ? along(d) : F.L - 6.4, m = link.m = sd - 1.075, y = Math.max(TER.h(...F.xy(m, 1)) - baseOf(b), 0) + 0.12, U7 = link.units = [];
      for (let i = 0; i < 6; i++) { const s = m + (i - 2.5) * 2.15; U7.push([s, 3.75, 1.78, 1.5]); if (!(i === 3 && ds[0]) && !(i === 2 && ds[1])) U7.push([s, y, 1.78, 2.7 - y]); } link.doors = ds.slice(0, 2).map((q) => [along(q) - q.hw, -1.5, along(q) + (q.right ?? q.hw), q.up + q.top]); // two double doors in the middle, two tall windows on either side
      const a = m - 6.65; for (const f of [0, 1]) U7.push([a / 2, H / 2 * (f + 0.266), 1.9, H / 2 * 0.535]); return { win: [], holes: U7.map(rect) }; }; } } }
  { const b = get(CHAPEL); if (b?.logs) { b.wood = [0.86, 0.71, 0.54]; b.m = b.m.map((m) => [...m.slice(0, 9), '80715c']); const g = b.logs.filter((w) => w[6] > 0).sort((p, q) => q[0] - p[0])[0], l = b.logs.filter((w) => !(w[6] > 0)).sort((p, q) => p[1] - q[1])[0]; b.parts = [{ k: 'cabin', F: new Face([g[0], g[1]], [g[2], g[3]]), G: new Face([l[0], l[1]], [l[2], l[3]]), e: g[5], pk: g[5] + g[6] }]; } }
}

// Lewis' porch, a flat box in the corner beside the stair tower: three low arches before a deep floor (by eye: tour.nd.edu and residentiallife.nd.edu lewis-hall; place and depth: Indiana imagery 2022, the arch in its south end assumed)
const LEWIS_PORCH = [-12.95, 143.0, 151.27], PIERS = (L) => [0, 1, 2].map((i) => [L * (i + 0.5) / 3, 1.06]);
const lewisFloor = (b, F, depth) => { let y = -9; for (const s of [0.3, F.L / 2, F.L - 0.3]) for (const o of [0, -depth / 2, 0.4 - depth]) y = Math.max(y, TER.h(...F.xy(s, o))); return y - baseOf(b) + 0.03; };
export const lewisGround = (data) => { const b = data.buildings.find((q) => q.id === LEWIS), p = b?.parts?.find((q) => q.k === 'lewisporch'); if (!p) return []; const F = new Face(p.a, p.b), Q = [[0, 0.1], [F.L, 0.1], [F.L, -p.depth], [0, -p.depth]].map((q) => F.xy(...q)), xs = Q.map((q) => q[0]), ys = Q.map((q) => q[1]); let h = null;
  return [{ level: null, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), h: (x, y) => { const s = (x - F.p[0]) * F.d[0] + (y - F.p[1]) * F.d[1], o = (x - F.p[0]) * F.n[0] + (y - F.p[1]) * F.n[1]; return s < 0 || s > F.L || o > 0.1 || o < -p.depth ? null : (h ??= baseOf(b) + lewisFloor(b, F, p.depth)); } }]; };

// what a walker must not pass through: the jambs of the porches, posts, canted bays. Corners in plan
export function northSolids(b) {
  if (!b.parts) return heroSolids(b.id);
  const out = [], q = (F, s0, s1, o0, o1) => out.push([F.xy(s0, o0), F.xy(s1, o0), F.xy(s1, o1), F.xy(s0, o1)]);
  for (const w of b.own || []) if (w.bay) q(w.F, w.bay[0] - w.bay[1], w.bay[0] + w.bay[1], 0, w.bay[2]);
  for (const p of b.parts) { if (!p.F && !p.a) continue; const F = p.F || new Face(p.a, p.b), m = F.L / 2;
    if (p.k === 'stones') { const c = p.end > 0 ? 0.42 : F.L - 0.42; q(F, c - 0.4, c + 0.4, 0, 0.75); }
    if (p.k === 'oriel') for (const e of [-2.8, 2.8]) q(F, p.s + e - 0.33, p.s + e + 0.33, 0, 0.62);
    if (p.k === 'cant') q(F, p.q[0] - p.q[1], p.q[0] + p.q[1], 0, p.q[2]);
    if (/porch$/.test(p.k)) { q(F, 0, m - p.h, -p.depth, 0.3); q(F, m + p.h, F.L, -p.depth, 0.3); }
    if (p.k === 'lewisporch') { let s = 0; for (const [m, h] of [...PIERS(F.L), [F.L + 1.06, 1.06]]) { q(F, s, m - h, -0.45, 0); s = m + h; } const d = p.depth; q(F, 0, 0.45, -d / 2 + 1.25, 0); q(F, 0, 0.45, -d, -d / 2 - 1.25); }
    if (p.k === 'lobby') q(F, m - 1.75, m + 1.75, 0, 2.3);
    if (p.k === 'flat') for (const e of [-1.6, 1.6]) q(F, m + e - 0.17, m + e + 0.17, 1.45, 1.79);
    if (p.k === 'stoop') for (const e of [-1.55, 1.55]) q(F, p.s + e - 0.07, p.s + e + 0.07, 1.3, 1.44); }
  return out;
}

// ---------------------------------------------------------------- drawing
export const box = (F, gb, ...q) => F.box(gb, ...q), tilt = (gb, F, s0, y0, s1, y1, o0, o1, t, col) => { const q = (s, o, y) => F.P(s, o, y), A = (k, n) => gb.quad(...(s1 > s0 ? k : [k[1], k[0], k[3], k[2]]), ...U, n); // a slab rising from s0 to s1
  A([q(s0, o1, y0), q(s1, o1, y1), q(s1, o1, y1 + t), q(s0, o1, y0 + t)], col); A([q(s0, o1, y0 + t), q(s1, o1, y1 + t), q(s1, o0, y1 + t), q(s0, o0, y0 + t)], col); A([q(s0, o0, y0), q(s1, o0, y1), q(s1, o1, y1), q(s0, o1, y0)], col.map((v) => v * 0.8)); A([q(s1, o0, y1), q(s0, o0, y0), q(s0, o0, y0 + t), q(s1, o0, y1 + t)], col.map((v) => v * 0.9)); gb.quad(q(s0, o0, y0), q(s0, o1, y0), q(s0, o1, y0 + t), q(s0, o0, y0 + t), ...U, col); };
export const brick = (gb, F, pts, col, o = 0) => { const p = pts.map(([s, y]) => F.P(s, o, y)), u = pts.map(([s, y]) => [s / 1.6, y / 1.6]); if (pts.length === 3) gb.tri(...p, ...u, col); else gb.quad(...p, ...u, col); };

// a window of the shared kit (src/windows.js) in an opening: kind 7 steel frames in three lights, 10 small panes. Its glass lies about 0.2 m behind o; far away the painted window of the facade texture
function unit(gbs, F, k, [s, y, w, h], o = -0.02) {
  if (k === 10) return F.sash(gbs, [s, y, w, h], o); const [x0, r0, x1, r1] = openRect(k), bw = w / (x1 - x0), fh = h / (r1 - r0), a = s - w / 2, c = F.xy(a - x0 * bw, o), m = F.xy(a - x0 * bw + bw / 2, o), g = gbs.walls[k], by = gbs.base, y0 = y - r0 * fh;
  g.frame([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); g.quad(F.P(a, o, y), F.P(a + w, o, y), F.P(a + w, o, y + h), F.P(a, o, y + h), [x0, r0], [x1, r0], [x1, r1], [x0, r1], [1, 1, 1]); g.frame([c[0], by + y0, -c[1], bw, F.d[0], -F.d[1], 0, fh, -1e4, 1e4]);
  gbs.cells?.push({ k, x: c[0], y: by + y0, z: -c[1], dx: F.d[0], dz: -F.d[1], sx: bw / CELL[k][0], sy: fh / CELL[k][1], cx: m[0], cy: by + y0 + fh / 2, cz: -m[1] });
}
// the head of an arched opening: the wall between curve and top at o, the soffit and jambs back to d
function head(gb, F, s, A, y0, top, o, d, col, under = gb, dark = col) {
  const T = (q) => [(s + q[0]) / 1.6, q[1] / 1.6], n = A.length - 1; for (let i = 0; i < n; i++) { const a = A[i], b = A[i + 1], c = [A[i < n / 2 ? 0 : n][0], top]; gb.tri(F.P(s + a[0], o, a[1]), F.P(s + b[0], o, b[1]), F.P(s + c[0], o, top), T(a), T(b), T(c), col); under.quad(F.P(s + b[0], o, b[1]), F.P(s + a[0], o, a[1]), F.P(s + a[0], d, a[1]), F.P(s + b[0], d, b[1]), T(b), T(a), T([a[0], a[1] + o - d]), T([b[0], b[1] + o - d]), dark); }
  for (const k of [-1, 1]) { const e = s + k * (A[n][0] - 0.008), y1 = A[0][1], q = [F.P(e, o, y0), F.P(e, d, y0), F.P(e, d, y1), F.P(e, o, y1)], u = [[0, y0 / 1.6], [(o - d) / 1.6, y0 / 1.6], [(o - d) / 1.6, y1 / 1.6], [0, y1 / 1.6]]; if (k > 0) { q.reverse(); u.reverse(); } under.quad(...q, ...u, dark); }
}
// a pointed light with its stone frame
function lancet(gbs, F, s, o, brick) {
  const { h, y, spring, rise } = LANCET, g = gbs.trim, f = gbs.fine || g, A = arc(h, spring, rise, 8), B = arc(h + 0.23, spring, rise + 0.3, 8); unit(gbs, F, 10, [s, y, 2 * h, spring + rise - y]);
  if (brick) head(gbs.plain, F, s, A, y, spring + rise, 0, -0.21, brick, f, LIME_D); else head(g, F, s, A, y, spring + rise, o, -0.21, LIME, f, LIME_D);
  if (brick) { for (let i = 0; i < 8; i++) g.quad(...[A[i], A[i + 1], B[i + 1], B[i]].map((q) => F.P(s + q[0], o, q[1])), ...U, LIME); for (const k of [-1, 1]) F.flat(g, s + k * (h + 0.115) - 0.115, s + k * (h + 0.115) + 0.115, y - 0.1, spring, o, LIME); }
  ring(f, F, s, arc(h + 0.03, spring, rise + 0.04, 8), arc(h + 0.09, spring, rise + 0.12, 8), o, o + 0.06, LIME);
}

// brick gable with windows right up into it, under a stone coping
function gable(gbs, F, y0, e, pk, win, tint, s0 = 0, s1 = F.L, verge = 0, open = []) { // verge: no stone, the slates run out over the brick
  const up = verge ? 0.1 : 0.3, m = (s0 + s1) / 2, h = m - s0, at = (y) => (y <= e + up ? 0 : (y - e - up) / (pk - e) * h), holes = [...win.map(rect), ...open], ys = [e + up, ...holes.flatMap((q) => [q[1], q[3]]).filter((y) => y > e + up && y < pk), pk + up].sort((a, b) => a - b);
  F.pierce(gbs.plain, s0, s1, y0, e + up, holes, 0, tint, true);
  for (let i = 0; i + 1 < ys.length; i++) { const [a, b] = [ys[i], ys[i + 1]], p = at(a), q = at(b); if (b - a < 1e-3) continue; brick(gbs.plain, F, [[s0 + p, a], [s0 + q, a], [s0 + q, b]], tint); brick(gbs.plain, F, [[s1 - q, a], [s1 - p, a], [s1 - q, b]], tint); if (h - q > 0.01) F.pierce(gbs.plain, s0 + q, s1 - q, a, b, holes, 0, tint, true); }
  { const B = new Face(F.xy(s1, -0.24), F.xy(s0, -0.24)); brick(gbs.plain, B, [[0, e], [2 * h, e], [h, pk + up]], tint); } // its back, over the roof
  if (verge) for (const [a, b] of [[s0 - 0.1, m], [s1 + 0.1, m]]) tilt(gbs.trim, F, a, e + up - 0.04, b, pk + up, -0.34, 0.13, 0.07, [0.09, 0.087, 0.085]);
  else for (const [a, b] of [[s0 - 0.06, m], [s1 + 0.06, m]]) tilt(gbs.trim, F, a, e + up, b, pk + up, -0.28, 0.07, 0.13, LIME); if (!verge) for (const s of [s0, s1]) box(F, gbs.trim, s - 0.12, s + 0.12, -0.28, 0.1, e + up - 0.2, e + up + 0.16, LIME);
  for (const w of win) F.sash(gbs, w);
}
// one flat arc of a circle, as low arches of brick are laid
const segment = (h, spring, rise, n = 8) => { const R = (h * h + rise * rise) / (2 * rise), a = Math.asin(h / R); return Array.from({ length: n + 1 }, (_, i) => { const t = a * (2 * i / n - 1); return [R * Math.sin(t), spring + rise - R * (1 - Math.cos(t))]; }); };
export const arc = (h, spring, rise, n = 16) => { const R = (h * h + rise * rise) / (2 * h); return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, k = t <= 0.5 ? t * 2 : 2 - 2 * t, a = Math.asin(Math.min(1, rise / R)) * k, x = R <= h + 1e-6 ? h * Math.cos(Math.PI * t) : h - R + R * Math.cos(a), y = R <= h + 1e-6 ? h * Math.sin(Math.PI * t) : R * Math.sin(a); return [R <= h + 1e-6 ? -x : t <= 0.5 ? -x : x, spring + y]; }); };
// filled shape under an arch, and a ring round it
const under = (gb, F, s, A, y0, o, col) => { for (let i = 0; i + 1 < A.length; i++) if (A[i + 1][0] - A[i][0] > 1e-4) gb.quad(F.P(s + A[i][0], o, y0), F.P(s + A[i + 1][0], o, y0), F.P(s + A[i + 1][0], o, A[i + 1][1]), F.P(s + A[i][0], o, A[i][1]), ...U, col); };
const over = (gb, F, s, A, y1, o, col) => { for (let i = 0; i + 1 < A.length; i++) if (A[i + 1][0] - A[i][0] > 1e-4) gb.quad(F.P(s + A[i][0], o, A[i][1]), F.P(s + A[i + 1][0], o, A[i + 1][1]), F.P(s + A[i + 1][0], o, y1), F.P(s + A[i][0], o, y1), ...U, col); };
function ring(gb, F, s, A, B, o0, o1, col) { for (let i = 0; i + 1 < A.length; i++) { const [a, b, c, d] = [A[i], A[i + 1], B[i + 1], B[i]]; gb.quad(F.P(s + a[0], o1, a[1]), F.P(s + b[0], o1, b[1]), F.P(s + c[0], o1, c[1]), F.P(s + d[0], o1, d[1]), ...U, col); gb.quad(F.P(s + d[0], o1, d[1]), F.P(s + c[0], o1, c[1]), F.P(s + c[0], o0, c[1]), F.P(s + d[0], o0, d[1]), ...U, col); gb.quad(F.P(s + b[0], o1, b[1]), F.P(s + a[0], o1, a[1]), F.P(s + a[0], o0, a[1]), F.P(s + b[0], o0, b[1]), ...U, col.map((v) => v * 0.85)); } }

// moulded round arch of stone standing in front of the wall
// a flat Tudor arch, a little pointed
const tudor = (h, spring, rise, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const x = -Math.cos(Math.PI * i / n), a = Math.abs(x); return [h * x, spring + rise * (0.84 * Math.pow(Math.max(0, 1 - a ** 2.3), 0.6) + 0.16 * (1 - a))]; });
function porch(gbs, { a, b, depth, h, top, low, name }, ground) {
  const F = new Face(a, b), L = F.L, s = L / 2, g = gbs.trim, y0 = ground(F, s) - 0.5, k0 = low ? 0.62 : 0.92, arch = low ? tudor : arc, spring = top - 0.95 - h * k0, A = arch(h, spring, h * k0), p = (k, o0, o1, col) => { const B = arch(h + k, spring, (h + k) * k0); return [B, o0, o1, col]; };
  box(F, g, 0, s - h, -depth, 0, y0, spring, LIME); box(F, g, s + h, L, -depth, 0, y0, spring, LIME); F.flat(g, 0, s - h, spring, top, 0, LIME); F.flat(g, s + h, L, spring, top, 0, LIME); over(g, F, s, A, top, 0, LIME);
  for (let i = 0; i + 1 < A.length; i++) g.quad(F.P(s + A[i + 1][0], 0, A[i + 1][1]), F.P(s + A[i][0], 0, A[i][1]), F.P(s + A[i][0], -depth, A[i][1]), F.P(s + A[i + 1][0], -depth, A[i + 1][1]), ...U, LIME_D);
  for (const [q, d] of [[0, -1], [L, 1]]) { const S = new Face(F.xy(q, d < 0 ? -depth : 0), F.xy(q, d < 0 ? 0 : -depth)); S.flat(g, 0, depth, spring, top, 0, LIME); }
  ring(g, F, s, arch(h + 0.02, spring, (h + 0.02) * k0), p(0.16)[0], 0, 0.05, LIME); ring(g, F, s, p(0.2)[0], p(0.34)[0], 0, 0.1, LIME); for (const k of [-1, 1]) { box(F, g, s + k * (h + 0.09) - 0.07, s + k * (h + 0.09) + 0.07, 0, 0.05, y0, spring, LIME); box(F, g, s + k * (h + 0.27) - 0.07, s + k * (h + 0.27) + 0.07, 0, 0.1, y0, spring, LIME); }
  for (const e of [0.14, L - 0.14]) { box(F, g, e - 0.2, e + 0.2, 0, 0.32, y0, spring + 0.1, LIME); box(F, g, e - 0.16, e + 0.16, 0, 0.18, spring + 0.1, top - 0.35, LIME); }
  box(F, g, -0.1, L + 0.1, -depth, 0.14, top, top + 0.16, LIME); box(F, g, 0, L, -depth, 0.04, top + 0.16, top + 0.42, LIME_D); box(F, g, s - 0.95, s + 0.95, 0, 0.05, top - 0.5, top - 0.16, LIME_D); if (name) nameOn(gbs.fine || g, F, name, s, top - 0.4, 0.052, LIME, { H: 0.14, W: Math.min(1.7, name.length * 0.13) }); // our own letters
  if (low) for (const e of [-1, 1]) { const m = s + e * (h * 0.86), y = top - 0.72; (gbs.fine || g).quad(F.P(m, 0.03, y - 0.17), F.P(m + 0.14, 0.03, y), F.P(m, 0.03, y + 0.17), F.P(m - 0.14, 0.03, y), ...U, LIME_D); } // two small lozenges
  box(F, g, s - 0.015, s + 0.015, -depth / 2 - 0.015, -depth / 2 + 0.015, spring + h * 0.5, spring + h * 0.9, BRONZE); cage(F, gbs, s, -depth / 2, spring + h * 0.5 - 0.42, { top: spring + h * 0.9 });
}
// canted bay: [middle, half width, depth, top, stone base]. Windows in three faces
function cant(gbs, F, [s, h, d, top, geddes, at], tint, ground) {
  const R = [[s - h, 0], [s - h + d * 0.8, d], [s + h - d * 0.8, d], [s + h, 0]].map((q) => F.xy(...q)), g = gbs.trim, f = gbs.fine || g, y0 = -1.2, rows = at || geddes && [6.0, 9.3] || [1.55, 4.65];
  for (let i = 0; i < 3; i++) { const S = new Face(R[i], R[i + 1]), L = S.L, m = L / 2, win = rows.flatMap((y) => (L > 2 && !geddes ? three(m, y, 0.78, 1.6).filter((q) => Math.abs(q[0] - m) + 0.42 < m) : L > 2 ? [[m, y, 1.0, 1.9]] : L > 1 ? [[m, y, 0.62, geddes ? 1.8 : 1.6]] : []));
    S.pierce(gbs.plain, 0, L, geddes ? 4.95 : y0, top, win.map(rect), 0, tint, true); for (const w of win) S.sash(gbs, w); if (geddes) for (const w of win) { const p = w[0] - w[2] / 2, q = w[0] + w[2] / 2, t = Math.min(0.24, p - 0.03); for (const v of [[p - t, p, w[1], w[1] + w[3]], [q, q + t, w[1], w[1] + w[3]], [p - t, q + t, w[1] + w[3], w[1] + w[3] + 0.24], [p - t, q + t, w[1] - 0.2, w[1]]]) S.flat(g, ...v, 0.03, LIME); }
    if (geddes) { S.pierce(g, 0, L, y0, 5.0, [[m - LANCET.h, LANCET.y, m + LANCET.h, LANCET.spring + LANCET.rise]], 0.02, LIME); lancet(gbs, S, m, 0.02); } else box(S, g, 0, L, 0, 0.06, ...BELT, LIME);
    if (geddes) { for (const [c, r, o] of [[LIME, 0.36, 0.03], [LIME_D, 0.25, 0.04]]) if (L > 1.3) f.quad(S.P(m, o, 8.55 - r), S.P(m + r, o, 8.55), S.P(m, o, 8.55 + r), S.P(m - r, o, 8.55), ...U, c); for (const y of [top - 0.16, 4.72]) for (let k = 1, n = Math.round(L / 0.24); k < n; k++) box(S, f, L * k / n - 0.05, L * k / n + 0.05, 0, 0.07, y, y + 0.13, LIME); box(S, f, 0, L, 0, 0.06, top - 0.75, top - 0.62, LIME); }
    box(S, f, -0.05, L + 0.05, -0.1, 0.1, top - (geddes ? 0 : 0.75), top - (geddes ? -0.16 : 0.58), LIME); box(S, g, -0.05, L + 0.05, -0.25, 0.08, top, top + 0.15, LIME); if (geddes) box(S, f, -0.04, L + 0.04, 0, 0.09, 4.85, 5.08, LIME); }
  const q = R.map((p) => W(p, top + 0.02)); g.quad(...q, ...U, LIME_D);
}

// a buttress in steps [depth, height] with sloping stone tops
function butt(F, gbs, s, w, steps, tint) { const g = gbs.trim, a = s - w / 2, b = s + w / 2; let y = -1.5; steps.forEach(([o, h], i) => { const e = steps[i + 1]?.[0] ?? 0.02, d = (o - e) * 1.3 + 0.12, P = (x, z, k) => F.P(x, z, k); box(F, gbs.plain, a, b, 0, o, y, h, tint, true); box(F, g, a - 0.03, b + 0.03, 0, o + 0.04, h - 0.18, h, LIME); g.quad(P(a - 0.03, o + 0.04, h), P(b + 0.03, o + 0.04, h), P(b + 0.03, e, h + d), P(a - 0.03, e, h + d), ...U, LIME); g.tri(P(b + 0.03, o + 0.04, h), P(b + 0.03, e, h), P(b + 0.03, e, h + d), ...U.slice(0, 3), LIME); g.tri(P(a - 0.03, e, h), P(a - 0.03, o + 0.04, h), P(a - 0.03, e, h + d), ...U.slice(0, 3), LIME); y = h; }); }

const SMOOTH = [0.445, 0.288, 0.148]; // the smooth stone of Lewis' bands and porch
function lewisPorch(gbs, F, D, y0, tint) {
  const g = gbs.trim, f = gbs.fine || g, T = 0.45, SP = y0 + 2.12, RISE = 0.4, TOP = y0 + 3.72, LID = [0.06, 0.055, 0.05], GLOW = [0.92, 0.86, 0.74], CEIL = [0.40, 0.38, 0.34];
  // one side with its openings: brick piers, over them smooth stone in blocks with the arches cut out of it; also its inner face
  const side = (S, L, open) => {
    const back = new Face(S.xy(L, -T), S.xy(0, -T)); let s = 0;
    for (const [m, h] of [...open, [L + 9, 9]]) { box(S, gbs.plain, s, m - h, -T, 0, y0 - 0.8, SP, tint, true, true); box(S, g, s - 0.02, m - h + 0.02, -T - 0.02, 0.03, SP - 0.16, SP, SMOOTH); s = m + h; }
    for (const [B, mir] of [[S, 0], [back, 1]]) { let e = 0; for (const [m, h] of mir ? open.map(([m, h]) => [L - m, h]).reverse() : open) { const A = segment(h, SP, RISE); B.flat(g, e, m - h, SP, TOP, 0, SMOOTH); over(g, B, m, A, TOP, 0, SMOOTH); if (!mir) for (let i = 0; i < 8; i++) g.quad(S.P(m + A[i + 1][0], 0, A[i + 1][1]), S.P(m + A[i][0], 0, A[i][1]), S.P(m + A[i][0], -T, A[i][1]), S.P(m + A[i + 1][0], -T, A[i + 1][1]), ...U, SMOOTH.map((v) => v * 0.8)); e = m + h; } B.flat(g, e, L, SP, TOP, 0, SMOOTH); }
    const J = SMOOTH.map((v) => v * 0.55); for (const [m, h] of open) for (const k of [-0.66, -0.22, 0.22, 0.66]) { const x = m + k * h, a = SP + RISE * (1 - k * k); S.flat(f, x - 0.004, x + 0.004, a, TOP, 0.004, J); } for (const [m] of open.slice(1)) { const x = m - L / open.length / 2; S.flat(f, x - 0.004, x + 0.004, SP, TOP, 0.004, J); } S.flat(f, 0, L, SP + RISE + 0.36, SP + RISE + 0.368, 0.004, J); // joints of the stones
  };
  const L = F.L, W0 = new Face(F.xy(0, -D), F.xy(0, 0)), N0 = new Face(F.xy(L, 0), F.xy(L, -1)); side(F, L, PIERS(L)); side(W0, D - T, [[D / 2, 1.25]]); box(N0, g, 0, 0.9, -0.02, 0, y0 - 0.8, TOP, SMOOTH);
  box(F, g, 0, L, -D, -T, TOP - 0.42, TOP - 0.4, CEIL); g.quad(F.P(0, -T, TOP - 0.42), F.P(0, -D, TOP - 0.42), F.P(L, -D, TOP - 0.42), F.P(L, -T, TOP - 0.42), ...U, CEIL); // ceiling, three round lamps in it
  for (const [m] of PIERS(L)) g.quad(...[[-1, -1], [-1, 1], [1, 1], [1, -1]].reverse().map(([a, c]) => F.P(m + a * 0.13, -D / 2 + c * 0.13, TOP - 0.425)), ...U, GLOW);
  box(F, g, -0.1, L, -D, 0.1, TOP, TOP + 0.13, LID, false); g.quad(F.P(-0.1, 0.1, TOP + 0.131), F.P(L, 0.1, TOP + 0.131), F.P(L, -D, TOP + 0.131), F.P(-0.1, -D, TOP + 0.131), ...U, [0.24, 0.235, 0.22]);
  box(F, g, 0, L, -D, 0.12, y0 - 0.5, y0, [0.36, 0.35, 0.32]); F.box(f, L / 2 - 0.85, L / 2 + 0.85, -T - 1.3, -T - 0.3, y0, y0 + 0.012, [0.03, 0.029, 0.027]); // floor and a mat
  nameOn(f, F, 'LEWIS HALL', L / 2, SP + RISE + 0.44, 0.004, [0.045, 0.04, 0.036], { H: 0.34, W: 3.3 });
  for (const s of [L / 3, 2 * L / 3]) { const n = 8, r = 0.085, a = SP - 0.62, c = SP - 0.24, o = 0.15, at = (i, y) => F.P(s + r * Math.cos(i * 2 * Math.PI / n), o + r * Math.sin(i * 2 * Math.PI / n), y); for (let i = 0; i < n; i++) g.quad(at(i + 1, a), at(i, a), at(i, c), at(i + 1, c), ...U, GLOW); box(F, f, s - 0.09, s + 0.09, 0, 0.24, c, c + 0.025, LID); box(F, f, s - 0.09, s + 0.09, 0, 0.24, a - 0.025, a, LID); } // white cylinders on the piers
}

export function drawNorthQuad(b, gbs, tint) {
  if (!b.own && !b.parts) return; const g = gbs.trim, fine = gbs.fine || g, base = baseOf(b), ground = (F, s, o = 1) => TER.h(...F.xy(s, o)) - base;
  for (const w of b.own || []) {
    const F = w.F, L = F.L, gaps = (b.portals || []).filter((d) => Math.abs((d.x - F.p[0]) * F.n[0] + (d.y - F.p[1]) * F.n[1]) < 0.4).map((d) => { const s = (d.x - F.p[0]) * F.d[0] + (d.y - F.p[1]) * F.d[1]; return [s - d.half - 0.1, s + d.half + 0.1, d.up + d.top]; });
    const win = w.win.filter((q) => !(w.bay && Math.abs(q[0] - w.bay[0]) < w.bay[1] + 0.3 && q[1] < w.bay[3] + 0.1) && q[1] > Math.max(0, w.y0 ?? 0) + 0.2 && !gaps.some((d) => q[0] + q[2] / 2 > d[0] && q[0] - q[2] / 2 < d[1] && q[1] < d[2] + 0.1));
    gable(gbs, F, (w.y0 ?? -1) <= 0 ? -1.5 : w.y0, w.y1, w.y1 + w.gab, win, tint, 0, F.L, w.verge, w.hole ? [w.hole] : []);
    if (w.belt && (w.y0 ?? -1) <= 0) { let s = 0; for (const [p, q] of [...(w.bay ? [[w.bay[0] - w.bay[1], w.bay[0] + w.bay[1]]] : gaps), [L, L]].sort((p, q) => p[0] - q[0])) { if (p - s > 0.05) box(F, g, s, p, 0, 0.06, ...w.belt, LIME); s = q; } }
    if (w.course) { box(F, g, 0, L, 0, 0.09, ...w.course, LIME); box(F, g, L / 2 - 2.5, L / 2 + 2.5, 0, 0.07, 18.17, 18.35, LIME); box(F, g, L / 2 - 2.5, L / 2 + 2.5, 0, 0.05, 19.3, 19.5, LIME); for (const s of [0.45, 4.3, L - 4.3, L - 0.45]) box(F, gbs.plain, s - 0.3, s + 0.3, 0, 0.14, -1, w.course[0], tint, true); } // shallow piers between the pairs
    if (w.stone) { const y = w.y1 + w.gab - 1.05; box(F, g, L / 2 - 1.15, L / 2 + 1.15, 0, 0.04, y - 0.1, y + 0.1, LIME); g.quad(F.P(L / 2, 0.06, y - 0.5), F.P(L / 2 + 0.34, 0.06, y), F.P(L / 2, 0.06, y + 0.5), F.P(L / 2 - 0.34, 0.06, y), ...U, LIME); }
    if (w.cross) { const y = w.y1 + w.gab + 0.4; box(F, g, L / 2 - 0.22, L / 2 + 0.22, -0.3, 0.1, y - 0.05, y + 0.35, LIME); box(F, g, L / 2 - 0.07, L / 2 + 0.07, -0.17, -0.03, y + 0.35, y + 1.95, LIME); box(F, g, L / 2 - 0.45, L / 2 + 0.45, -0.17, -0.03, y + 1.2, y + 1.36, LIME); }
    if (w.bay) cant(gbs, F, w.bay, tint, ground);
  }
  for (const p of b.parts || []) {
    const F = p.F || (p.a && new Face(p.a, p.b));
    if (p.k === 'cant') cant(gbs, F, p.q, tint, ground);
    if (p.k === 'copper') copperPipes(gbs, F, p);
    if (p.k === 'porch') porch(gbs, p, ground); if (p.k === 'brickporch') brickPorch(gbs, F, p, tint, ground(F, F.L / 2) - 0.6);
    if (p.k === 'gable') { gable(gbs, F, p.y0, p.e, p.top, p.win, tint); // a gable in the plane of the wall, its little roof running back into the slates
      const rg = gbs.roofs.slate, m = F.L / 2, back = -4.2, c = [0.95, 0.96, 1.0], o = 0.05; rg.quad(F.P(-o, -0.2, p.e), F.P(m, -0.2, p.top), F.P(m, back, p.top), F.P(-o, back + 2.2, p.e), [0, 0], [0, 0.6], [0.9, 0.6], [0.45, 0], c); rg.quad(F.P(m, -0.2, p.top), F.P(F.L + o, -0.2, p.e), F.P(F.L + o, back + 2.2, p.e), F.P(m, back, p.top), [0, 0.6], [0, 0], [0.45, 0], [0.9, 0.6], c);
      for (const [s, d] of [[0, -1], [F.L, 1]]) { const S = new Face(F.xy(s, d < 0 ? -2 : 0), F.xy(s, d < 0 ? 0 : -2)); S.flat(gbs.plain, 0, 2, p.y0, p.e, 0, tint, true); } }
    if (p.k === 'stones') { // flat stones over the pairs and under them, the moulded belt with small square blocks, the buttress at the end of the wall
      for (const s of p.at) for (const y of p.ys) { box(F, g, s - 0.13, s + 0.13, -0.06, 0.012, y, y + 1.9, [0.2, 0.17, 0.13]); box(F, g, s - 1.2, s + 1.2, 0, 0.06, y + 1.9, y + 2.12, LIME); box(F, g, s - 1.2, s + 1.2, 0, 0.1, y - 0.16, y, LIME); } box(F, g, 0, F.L, 0, 0.15, 5.0, 5.2, LIME); box(F, fine, 0, F.L, 0, 0.1, 4.62, 4.75, LIME); if (p.sq) for (const s of p.at) { box(F, g, s - 0.26, s + 0.26, 0, 0.12, 4.2, 4.72, LIME); F.flat(fine, s - 0.17, s + 0.17, 4.29, 4.63, 0.125, LIME_D); }
      butt(F, gbs, p.end > 0 ? 0.42 : F.L - 0.42, 0.8, [[0.75, 5.3], [0.4, 9.9]], tint); }
    if (p.k === 'oriel') { // two storeys of stone framed lights on a moulded foot, in a field of dressed stone from buttress to buttress that comes down to the door
      const s = p.s, h = 1.45, d = 0.8, y0 = 5.2, y1 = 11.0, X = 2.15, R = [[s - h, 0], [s - h + 0.6, d], [s + h - 0.6, d], [s + h, 0]].map((q) => F.xy(...q)); F.flat(g, s - X, s + X, 4, y1 + 0.3, 0.03, LIME); for (const e of [-1, 1]) F.flat(g, ...[s + e * 1.35, s + e * X].sort((m, n) => m - n), -1.5, 4, 0.03, LIME);
      { // a plain deep arch, the doors at its back
        const G0 = Math.max(ground(F, s, 0.5), ground(F, s - 1.2, 0.5), ground(F, s + 1.2, 0.5)) + 0.03, sp = G0 + 2.35, tudor = (h, r) => fourCentred({ a: -h, b: h, y1: sp, r, tu: 1 }, 12), A = tudor(1.35, 0.85), z = -1.55, WOOD = [0.2, 0.075, 0.035], fg = gbs.glass || gbs.units; over(g, F, s, A, 4, 0.03, LIME); ring(g, F, s, A, tudor(1.55, 1.0), 0.03, 0.11, LIME); nameOn(fine, F, 'GEDDES HALL', s, 3.7, 0.03, shade(LIME_D, 0.72), { H: 0.24, W: 2.3 });
        const lobed = (x, y, k, o) => { box(F, fine, x - 0.03 * k, x + 0.03 * k, o, o + 0.05, y - 0.42 * k, y + 0.3 * k, LIME_D); box(F, fine, x - 0.24 * k, x + 0.24 * k, o, o + 0.045, y + 0.03 * k, y + 0.09 * k, LIME_D); for (const [u, v] of [[-0.24, 0.06], [0.24, 0.06], [0, 0.3], [0, -0.42]]) box(F, fine, x + u * k - 0.055 * k, x + u * k + 0.055 * k, o, o + 0.055, y + v * k - 0.055 * k, y + v * k + 0.055 * k, LIME_D); }; for (const e of [-1, 1]) lobed(s + e * 1.85, G0 + 3.35, 1, 0.03); lobed(s, 14.98, 1.35, 0.06);
        for (let i = 0; i < 12; i++) { const [p, q] = [A[i], A[i + 1]]; g.quad(F.P(s + p[0], z, p[1]), F.P(s + q[0], z, q[1]), F.P(s + q[0], 0.11, q[1]), F.P(s + p[0], 0.11, p[1]), ...U, LIME_D); } for (const e of [-1, 1]) { const v = [F.P(s + e * 1.35, 0.03, -1.5), F.P(s + e * 1.35, z, -1.5), F.P(s + e * 1.35, z, sp), F.P(s + e * 1.35, 0.03, sp)]; g.quad(...(e < 0 ? v : [v[1], v[0], v[3], v[2]]), ...U, LIME); const c = s + e * 0.66; lobby(F, gbs, c - 0.4, c + 0.4, G0 + 0.5, G0 + 2.05, z + 0.04, G0); leaf(F, gbs, ...(e < 0 ? [s - 1.33, s - 0.02] : [s + 0.02, s + 1.33]), G0, G0 + 2.3, z + 0.03, -e, { pane: [c - 0.4, c + 0.4, G0 + 0.5, G0 + 2.05], bead: [0.11, 0.045, 0.025] }); box(F, fine, c - 0.02, c + 0.02, z + 0.05, z + 0.08, G0 + 0.5, G0 + 2.05, WOOD); cage(F, gbs, s + e * 1.85, 0.28, G0 + 1.95, { w: 0.12, h: 0.42, top: G0 + 2.7 }); box(F, fine, s + e * 1.85 - 0.02, s + e * 1.85 + 0.02, 0, 0.3, G0 + 2.68, G0 + 2.72, BRONZE); }
        under(g, F, s, A, G0, z + 0.02, WOOD); F.flat(fg, s - 1.2, s + 1.2, G0 + 2.45, sp + 0.35, z + 0.035, [1, 1, 1]); box(F, fine, s - 0.03, s + 0.03, z + 0.02, z + 0.07, G0, sp + 0.8, WOOD.map((v) => v * 0.5)); g.quad(F.P(s - 1.35, 0.1, G0), F.P(s + 1.35, 0.1, G0), F.P(s + 1.35, z, G0), F.P(s - 1.35, z, G0), ...U, LIME_D);
      }
      for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const [a, b] = [s + e * X, s + e * (X + 0.22)].sort((m, n) => m - n); F.flat(g, a, b, 0.2 + i * 1.85, 1.1 + i * 1.85, 0.03, LIME); } // the field toothed into the brick
      F.flat(g, s - 1.25, s - 0.82, 11.3, 13.75, 0.03, LIME); F.flat(g, s + 0.82, s + 1.25, 11.3, 13.75, 0.03, LIME); F.flat(g, s - 0.82, s + 0.82, 13.32, 13.75, 0.03, LIME); box(F, g, s - 2.75, s + 2.75, 0, 0.08, 14.05, 14.25, LIME); box(F, g, s - 0.42, s + 0.42, 0, 0.06, 14.25, 15.7, LIME); // round the top window, over it a course and a panel with a small cross
      for (const e of [-1, 1]) { const x = s + e * 2.15; g.quad(F.P(x, 0.05, 12.75), F.P(x + 0.3, 0.05, 13.15), F.P(x, 0.05, 13.55), F.P(x - 0.3, 0.05, 13.15), ...U, LIME); butt(F, gbs, s + e * 2.8, 0.66, [[0.62, 4.9], [0.42, 8.2], [0.22, 11.1]], tint); }
      const pr = [[0, 0.09], [0.16, 0.06], [0.2, -0.12], [0.42, -0.24], [0.62, -0.5], [0.95, -0.85]].map(([y, o]) => [y0 - y, [[s - h - o, 0], [s - h + 0.6 - o * 0.5, d + o], [s + h - 0.6 + o * 0.5, d + o], [s + h + o, 0]].map(([a, z]) => [a, Math.max(0.03, z)])]); // the foot
      for (let k = 0; k + 1 < pr.length; k++) for (let i = 0; i < 3; i++) { const [y, A] = pr[k], [z, B] = pr[k + 1]; g.quad(F.P(B[i][0], B[i][1], z), F.P(B[i + 1][0], B[i + 1][1], z), F.P(A[i + 1][0], A[i + 1][1], y), F.P(A[i][0], A[i][1], y), ...U, k % 2 ? LIME_D : LIME); }
      for (let i = 0; i < 3; i++) { const S = new Face(R[i], R[i + 1]), L = S.L, n = i === 1 ? 2 : 1; for (const [a, c] of [[y0, y0 + 0.55], [y0 + 2.55, y0 + 3.3], [y1 - 0.7, y1]]) { S.flat(g, 0, L, a, c, 0, LIME); if (c - a > 0.6) for (let k = 0; k < n; k++) S.flat(fine, L * k / n + 0.13, L * (k + 1) / n - 0.13, a + 0.18, c - 0.12, 0.012, LIME_D); } for (const q of [y0 + 0.55, y0 + 3.3]) { for (let k = 0; k < n; k++) unit(gbs, S, 10, [L * (k + 0.5) / n, q, L / n - 0.1, 2], -0.03); for (let k = 0; k <= n; k++) box(S, fine, Math.max(0, L * k / n - 0.07), Math.min(L, L * k / n + 0.07), -0.12, 0, q, q + 2, LIME); }
        for (const y of [y0 + 0.42, y0 + 2.55, y0 + 3.16, y1 - 0.14]) box(S, fine, -0.03, L + 0.03, -0.1, 0.08, y, y + 0.13, LIME); }
      const A = [[s - h, 0], [s - h + 0.6, d], [s + h - 0.6, d], [s + h, 0]]; for (let i = 0; i < 3; i++) g.quad(F.P(A[i][0], A[i][1] + 0.05, y1), F.P(A[i + 1][0], A[i + 1][1] + 0.05, y1), F.P(s + (A[i + 1][0] - s) * 0.8, 0.02, y1 + 0.4), F.P(s + (A[i][0] - s) * 0.8, 0.02, y1 + 0.4), ...U, LIME); }
    if (p.k === 'lancets') for (const s of p.at) { for (const k of [-0.6, 0.6]) lancet(gbs, F, s + k, 0.03, tint); box(F, fine, s - 1.4, s + 1.4, 0, 0.12, LANCET.y - 0.24, LANCET.y - 0.08, LIME); }
    if (p.k === 'knobs') for (const [x, y, h] of p.at) { const K = new Face([x - 0.2, y], [x + 0.2, y]); box(K, g, 0, 0.4, -0.2, 0.2, h - 0.1, h + 0.55, LIME); box(K, g, 0.12, 0.28, -0.08, 0.08, h + 0.55, h + 1.35, LIME); }
    if (p.k === 'strips') { for (const s of [0.4, F.L / 2 - 2.35, F.L / 2 + 2.35, F.L - 0.4]) { box(F, gbs.plain, s - 0.4, s + 0.4, 0, 0.09, 3.6, 15.3, tint, true); box(F, fine, s - 0.46, s + 0.46, 0, 0.17, 15.3, 15.75, shade(tint, 0.6)); box(F, fine, s - 0.42, s + 0.42, 0, 0.13, 15.08, 15.3, shade(tint, 0.5)); } for (const [a, c, o] of [[0, F.L, 0.03], [-13.8, 0, -0.42], [F.L, F.L + 13.8, -0.42]]) F.flat(g, a, c, 3.2, 3.5, o, shade(tint, 0.42)); } // flat piers of brick between the pairs of windows, a band over the ground floor
    // the glass is laid with its measures turned round: plain dark panes, no blind behind them
    if (p.k === 'lobby') { // a small glass lobby on a brick foot under a thin dark roof that stands over it on all sides (tour.nd.edu carroll-hall); the door in its south end is a guess
      const s = F.L / 2, y = Math.max(ground(F, s), ground(F, s, 2)) + 0.1, h = 1.75, d = 2.3, K = [0.07, 0.06, 0.05], S = [new Face(F.xy(s - h, 0), F.xy(s - h, d)), new Face(F.xy(s - h, d), F.xy(s + h, d)), new Face(F.xy(s + h, d), F.xy(s + h, 0))];
      box(F, g, s - 2.3, s + 2.3, 0, d + 0.55, y + 2.75, y + 3.0, K); box(F, g, s - h, s + h, 0, d, y - 1, y + 0.02, LIME_D);
      S.forEach((e, i) => { const n = i === 1 ? 3 : 2, w = e.L / n; for (let j = 0; j < n; j++) { const a = j * w, c = a + w, dr = i === 0 && j === 1; if (!dr) e.flat(gbs.plain, a, c, y, y + 0.8, 0, tint, true); { const G = gbs.glass || gbs.units, x = a + 0.06, X = c - 0.06, Y = y + (dr ? 0.3 : 0.85), Z = y + 2.7; G.quad(e.P(x, -0.08, Y), e.P(X, -0.08, Y), e.P(X, -0.08, Z), e.P(x, -0.08, Z), [1, 0], [0, 0], [0, 1], [1, 1], [1, 1, 1]); } box(e, fine, a, c, -0.1, 0.02, y + (dr ? 0.05 : 0.8), y + (dr ? 0.3 : 0.88), K); box(e, fine, a, c, -0.1, 0, y + (dr ? 2.15 : 1.75), y + (dr ? 2.22 : 1.82), K); if (dr) box(e, fine, a + 0.16, a + 0.2, 0, 0.07, y + 0.95, y + 1.35, [0.42, 0.41, 0.39]); } for (let j = 0; j <= n; j++) box(e, g, Math.max(0, j * w - 0.05), Math.min(e.L, j * w + 0.05), -0.1, 0.02, y, y + 2.75, K); }); }
    if (p.k === 'flat') { const s = F.L / 2, y = Math.max(ground(F, s), 0) + 0.15; box(F, g, s - 1.9, s + 1.9, 0, 1.9, y + 3.1, y + 3.5, LIME); for (const e of [-1.6, 1.6]) box(F, g, s + e - 0.17, s + e + 0.17, 1.45, 1.79, y - 0.6, y + 3.1, LIME); box(F, g, s - 1.9, s + 1.9, 0, 2.0, y - 1.2, y, LIME_D); door(gbs, F, s, y, 1.7, 2.5, OAK); }
    if (p.k === 'panes') for (const [r, hs] of b.lights.values()) { const S = new Solid([r[0], r[1]], [r[2], r[3]]); for (const h of hs) S.fill(gbs, h, 0, { z: 0.13, rev: tint, gb: gbs.plain, frame: [0.022, 0.02, 0.018], t: 0.1, ny: [(h.y0 + h.y1) / 2], w: 0.075, sill: shade(LIME, 0.62) }); }
    if (p.k === 'eave') { box(F, g, -0.28, F.L + 0.28, -0.4, 0.3, p.y - 0.02, p.y + 0.16, [0.42, 0.385, 0.31]); box(F, g, -0.05, F.L + 0.05, 0, 0.1, p.y - 0.2, p.y - 0.02, [0.36, 0.33, 0.27]); } // a thin board eave instead of a parapet
    if (p.k === 'stoop') { const s = p.s, y = Math.max(ground(F, s, 0.8), 2.0) + 0.05, GREY = [0.27, 0.25, 0.225], REN = [0.15, 0.138, 0.122]; box(F, g, s - 1.7, s + 1.7, 0, 1.5, y - 1.6, y, [0.3, 0.29, 0.27]); box(F, g, s - 1.9, s + 1.9, 0, 1.7, y + 2.4, y + 2.62, GREY); box(F, fine, s - 2, s + 2, 0, 1.8, y + 2.62, y + 2.68, GREY.map((v) => v * 0.6)); for (const e of [-1.55, -0.5, 1.55]) for (const [w, a, c] of [[0.075, 0, 0.8], [0.05, 0.8, 1.9], [0.075, 1.9, 2.4], [0.095, 0.78, 0.86], [0.095, 1.84, 1.92]]) box(F, g, s + e - w, s + e + w, 1.37 - w, 1.37 + w, y + a, y + c, GREY);
      const sill = (x) => ground(F, x, 0.3), W0 = 0.85, n = 9; for (let i = 0; i < n; i++) { const a = F.L * i / n, c = F.L * (i + 1) / n, u = sill(a) + W0, v = sill(c) + W0; g.quad(F.P(a, 0.075, sill(a) - 0.4), F.P(c, 0.075, sill(c) - 0.4), F.P(c, 0.075, v), F.P(a, 0.075, u), ...U, REN); g.quad(F.P(a, 0.075, u), F.P(c, 0.075, v), F.P(c, 0, v), F.P(a, 0, u), ...U, REN); } // the cellar wall in grey render, sloping with the lawn
      { const w = 12, q = sill(w) + 0.02; box(F, g, w - 0.55, w + 0.55, 0, 0.1, q, q + 1.25, [0.022, 0.02, 0.018]); box(F, gbs.units, w - 0.46, w + 0.46, 0, 0.105, q + 0.09, q + 1.16, GLASS); box(F, fine, w - 0.46, w + 0.46, 0, 0.12, q + 0.6, q + 0.66, [0.022, 0.02, 0.018]); box(F, fine, 7.5, 8, 0.07, 0.1, sill(7.7) + 0.35, sill(7.7) + 0.65, [0.3, 0.29, 0.27]); } // its window by the corner and the vent
      { const bal = (S, L) => { box(S, fine, 0, L, -0.035, 0.035, y + 0.8, y + 0.87, GREY); box(S, fine, 0, L, -0.025, 0.025, y + 0.1, y + 0.15, GREY); for (let k = 1, m = Math.round(L / 0.13); k < m; k++) box(S, fine, L * k / m - 0.018, L * k / m + 0.018, -0.018, 0.018, y + 0.15, y + 0.8, GREY); }; bal(new Face(F.xy(s - 1.55, 1.37), F.xy(s - 0.5, 1.37)), 1.05); bal(new Face(F.xy(s - 1.55, 0.02), F.xy(s - 1.55, 1.37)), 1.35); bal(new Face(F.xy(s + 1.55, 0.02), F.xy(s + 1.55, 1.37)), 1.35); }
      { const [x, h, w] = [8.8, 2.42, 0.62]; box(F, fine, x - w / 2, x + w / 2, -0.1, 0.3, h, h + 0.4, [0.42, 0.42, 0.40]); box(F, fine, x - w / 2 + 0.05, x + w / 2 - 0.05, 0.3, 0.305, h + 0.05, h + 0.35, [0.16, 0.16, 0.155]); } door(gbs, F, s + 0.5, y, 1.0, 2.1, PLANK); box(F, gbs.units, s - 1.1, s - 0.4, 0, 0.03, y + 0.7, y + 2.0, GLASS); }
    if (p.k === 'hood') { const s = p.s, y = Math.max(ground(F, s, 0.8), -0.5) + 0.1, H = [0.13, 0.118, 0.105]; door(gbs, F, s, y, 0.95, 2.1, [0.33, 0.30, 0.26]); for (const e of [-1, 1]) { tilt(g, F, s + e * 0.92, y + 2.4, s, y + 3.1, 0, 0.95, 0.07, H); box(F, fine, s + e * 0.72 - 0.045, s + e * 0.72 + 0.045, 0, 0.82, y + 2.32, y + 2.42, H); box(F, fine, s + e * 0.72 - 0.04, s + e * 0.72 + 0.04, 0, 0.09, y + 1.75, y + 2.35, H); } g.tri(F.P(s - 0.85, 0.86, y + 2.4), F.P(s + 0.85, 0.86, y + 2.4), F.P(s, 0.86, y + 3.05), ...U.slice(0, 3), [0.36, 0.33, 0.28]); box(F, g, s - 0.85, s + 0.85, 0, 0.88, y + 2.36, y + 2.42, H);
      for (const [x, h] of [[1.18, 0.42], [7.38, 0.42], [1.18, 2.77]]) { box(F, fine, x - 0.28, x + 0.28, -0.1, 0.28, h, h + 0.36, [0.42, 0.42, 0.40]); box(F, fine, x - 0.23, x + 0.23, 0.28, 0.285, h + 0.05, h + 0.31, [0.16, 0.16, 0.155]); } } // window air units, as in the picture
    if (p.k === 'lewis') { const pale = SMOOTH; // smooth bands hardly yellower than the brick, a dark drip under each (its page at residentiallife.nd.edu)
      for (const { F, y0, y1, win, arches, clear } of p.bays) {
        for (const y of [3.23, 6.28, 9.33, 12.38, 15.3]) if (y > y0 && y < y1 - 0.4 && clear(y + 1.12)) { F.flat(g, 0, F.L, y, y + 0.5, 0.02, pale); F.flat(g, 0, F.L, y - 0.05, y, 0.015, [0.10, 0.075, 0.05]); }
        for (const [s, y] of win) F.flat(g, s - 0.71, s + 0.71, y - 0.62, y - 0.1, 0.02, SPAN);
        for (const { s, h, y0: f, A, top } of arches) { unit(gbs, F, 7, [s, f, 2 * h, top - f], -0.05); head(gbs.plain, F, s, A, f, top, 0, -0.23, tint, fine, tint.map((v) => v * 0.8)); const B = segment(h + 0.1, f + 1.98, 0.62); for (let k = 0; k < 8; k++) g.quad(...[A[k], A[k + 1], B[k + 1], B[k]].map((q) => F.P(s + q[0], 0.03, q[1])), ...[A[k], A[k + 1], B[k + 1], B[k]].map((q) => [q[0] / 1.6, q[1] / 1.6]), pale); } } } // steel windows a good 0.2 m back in brick arches
    if (p.k === 'lewisporch') lewisPorch(gbs, F, p.depth, lewisFloor(b, F, p.depth), tint);
    if (p.k === 'link' && p.units.length) { const m = p.m; for (const q of p.units) unit(gbs, F, 7, q, 0); F.pierce(g, m - 6.45, m + 6.45, -1, 5.55, [...p.units.map(rect), ...p.doors], 0.03, LIME); box(F, g, m - 6.65, m + 6.65, 0, 0.26, 5.55, 5.85, LIME);
      for (let i = 0; i <= 6; i++) { const e = m - 6.45 + i * 2.15; const d = p.doors.find((d) => e > d[0] - 0.15 && e < d[2] + 0.15); box(F, g, e - 0.17, e + 0.17, 0, 0.22, d ? d[3] : -1, 5.7, LIME); }
      p.doors.forEach((d, i) => p.doors.length > 1 && nameOn(fine, F, i ? 'KEENAN' : 'STANFORD', (d[0] + d[2]) / 2, Math.max(d[3] + 0.12, 3.2), 0.034, [0.08, 0.075, 0.07], { H: 0.2, W: i ? 1.1 : 1.35 })); }
    if (p.k === 'cabin') { const y = ground(F, 4.35, 0.6) + 0.12, o = 0.1; box(F, g, 4.35 - 0.62, 4.35 + 0.62, 0, 0.13, y - 0.4, y + 2.2, [0.17, 0.09, 0.045]); door(gbs, F, 4.35, y, 0.95, 2.05, [0.10, 0.045, 0.02], 0.13); for (const e of [-1, 1]) { for (const [a, c] of [[0.25, 0.85], [1.0, 1.45]]) box(F, fine, 4.35 + e * 0.21 - 0.14, 4.35 + e * 0.21 + 0.14, 0.15, 0.175, y + a, y + c, [0.135, 0.062, 0.028]); box(F, g, 4.35 + e * 0.56 - 0.1, 4.35 + e * 0.56 + 0.1, 0, 0.17, y - 0.1, y + 2.25, [0.2, 0.095, 0.035]); } box(F, g, 4.35 - 0.9, 4.35 + 0.9, 0, 0.8, y - 0.6, y - 0.02, [0.36, 0.35, 0.32]); // plank door under a small window high in the gable; one more on the long side
      const pane = (S, s, a, w, h) => { box(S, g, s - w / 2 - 0.09, s + w / 2 + 0.09, 0, o + 0.02, a - 0.09, a + h + 0.09, PLANK); box(S, gbs.units, s - w / 2, s + w / 2, 0, o + 0.03, a, a + h, GLASS); for (const k of [1 / 3, 2 / 3]) box(S, g, s - w / 2 + w * k - 0.015, s - w / 2 + w * k + 0.015, o, o + 0.05, a, a + h, WHITE); box(S, g, s - w / 2, s + w / 2, o, o + 0.05, a + h / 2 - 0.015, a + h / 2 + 0.015, WHITE); };
      pane(F, 3.75, 4.5, 0.75, 0.8); pane(p.G, p.G.L * 0.62, ground(p.G, p.G.L * 0.62, 0.5) + 1.4, 0.7, 0.8); const c = F.L / 2; box(F, g, c - 0.05, c + 0.05, 0, 0.1, p.pk, p.pk + 1.15, PLANK); box(F, g, c - 0.32, c + 0.32, 0, 0.1, p.pk + 0.68, p.pk + 0.78, PLANK); }
  }
}
function door(gbs, F, s, y, w, h, col, o = 0.02) { // planks, a frame, a handle
  const g = gbs.trim; box(F, g, s - w / 2, s + w / 2, 0, o + 0.03, y, y + h, col); for (let k = 1, n = Math.round(w / 0.17); k < n; k++) box(F, g, s - w / 2 + w * k / n - 0.008, s - w / 2 + w * k / n + 0.008, o + 0.03, o + 0.036, y, y + h, col.map((v) => v * 0.4)); for (const e of [-1, 1]) box(F, g, s + e * (w / 2 + 0.06) - 0.06, s + e * (w / 2 + 0.06) + 0.06, 0, o + 0.08, y, y + h + 0.12, col.map((v) => v * 0.7)); box(F, g, s - w / 2, s + w / 2, 0, o + 0.08, y + h, y + h + 0.12, col.map((v) => v * 0.7)); box(F, g, s + w * 0.36, s + w * 0.4, o + 0.03, o + 0.1, y + 0.95, y + 1.2, BRONZE);
}
