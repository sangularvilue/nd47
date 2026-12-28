// Zahm Hall as it stands: a north-south wing with a cross wing at both ends, the long bar to the west with its two bays, an arched porch in the corner between them.
// Page looked at (nothing of it is copied): tour.nd.edu zahm-hall, which shows the south side. Plan, eaves, ridges, bays and porch: lidar (USGS 2017) and OpenStreetMap.
// Assumed: the windows of the east, north and west sides, which repeat the rhythm of the south; the gothic door of the surveyed east entrance.
import { LIME, LIME_D } from './sash.js';
import { arc, box, brick, every, pair, three, turn, walls } from './northquad.js';

const ID = 16214779, E = 10.5, CAP = 14.8, SL = '6f7a86', FLAT = 'cfcfc8', LOW = 4.9, ROWS = [1.98, 5.2, 8.36], BELT = [1.68, 1.88], TALL = 1.72;
const two = (s, y, w = 0.82, h = TALL) => pair(s, y, w, h, 0.5), tri = (s, y) => three(s, y, 0.8, TALL), PORCH = { u0: 153.15, u1: 156.95, v: 23.6, top: 4.85 };

export function prepareZahm(data) {
  const b = data.buildings.find((q) => q.id === ID); if (!b?.w || b.zahm) return; b.zahm = true; b.gq = b.baked = false; const P = turn(b.ax);
  const mass = (u, v, l, w, t, kind, rise, cap = 0, e = E, c = SL) => [...P(u, v), l, w, t, e, kind, rise, cap, c];
  b.m = [mass(163.35, 39.6, 22.8, 6.3, 1, 1, 6.3, CAP), mass(164.3, 16.75, 7.1, 4.15, 0, 1, 4.25), mass(164.4, 62.4, 7.7, 3.8, 0, 1, 4.15), mass(146.2, 32.97, 21.8, 5.67, 0, 2, 5.67, CAP - 0.03), mass(126.35, 42.4, 9.4, 3.55, 1, 1, 3.9), mass(123.3, 32.95, 3.4, 3.7, 0, 1, 3.6),
    mass(124.55, 54.25, 6.15, 2.45, 0, 0, 0, 0, LOW, FLAT), mass(121.35, 44.2, 1.45, 7.6, 0, 0, 0, 0, LOW, FLAT), mass(122.15, 28.3, 2.25, 0.95, 0, 0, 0, 0, LOW, FLAT)];
  // dormers of slate with one light: [kind, roof, along it, across it, width, top]
  const row = (m, at, c, l) => l.map((s) => [3, m, s - at, c, 1.3, 13.15, 1]);
  b.rf = [...row(3, 146.2, -5.2, [128, 131.6, 135, 138.4, 141.6, 144.8, 148.2, 151.4]), ...row(3, 146.2, 5.2, [133.4, 137, 140.6, 144.2, 147.8, 151.4]), ...row(1, 164.3, -3.6, [159.4, 162.9, 165.9, 169.3]), ...row(2, 164.4, 3.3, [159.4, 162.9, 165.9, 169.3]),
    ...row(0, 39.6, -5.8, [24.5, 28.3, 32.1, 35.9, 39.7, 43.5, 47.3, 51.1, 54.9]), ...row(0, 39.6, 5.8, [42.6, 46.4, 50.2, 54])];
  const side = (L) => every(L, 3.8, ROWS, two), up = (L) => every(L, 3.8, [8.36], two), end = (L, k = 0) => [...ROWS.slice(k).flatMap((y) => two(L / 2, y)), ...two(L / 2, 11.35, 0.75, 1.4)], own = (q) => ({ gab: q, own: 1 });
  const S = [[127.5, tri], [131.2, two], [138.1, two], [141.4, two], [144.7, two], [151.4, two]].flatMap(([u, f]) => ROWS.flatMap((y) => f(u - 124.4, y))).concat([134.4, 148.1].flatMap((u) => tri(u - 124.4, 8.36)));
  walls(b, [
    { a: [124.4, 27.3], b: [157.2, 27.3], y1: E, belt: BELT, win: [...S, ...two(155.1 - 124.4, 5.75, 0.75, 1.2), ...two(155.1 - 124.4, 8.36, 0.75)] },
    { a: [157.2, 27.3], b: [157.2, 20.9], y1: E, belt: BELT, win: ROWS.map((y) => [4.7, y, 0.8, TALL]) }, { a: [157.2, 20.9], b: [157.2, 12.6], y1: E, belt: BELT, ...own(4.15), win: [...ROWS.flatMap((y) => [[2.3, y, 0.8, TALL], [6.0, y, 0.8, TALL]]), ...two(4.15, 11.35, 0.75, 1.4)] },
    { a: [157.2, 12.6], b: [171.4, 12.6], y1: E, belt: BELT, win: [2.2, 5.7, 8.7, 12.1].flatMap((s) => ROWS.flatMap((y) => two(s, y))) }, { a: [171.4, 12.6], b: [171.4, 20.9], y1: E, belt: BELT, ...own(4.15), win: end(8.3) }, { a: [171.4, 20.9], b: [169.65, 20.9], y1: E },
    { a: [169.65, 20.9], b: [169.65, 58.6], y1: E, belt: BELT, win: side }, { a: [169.65, 58.6], b: [172.1, 58.6], y1: E }, { a: [172.1, 58.6], b: [172.1, 66.2], y1: E, belt: BELT, ...own(4.05), win: end(7.6) }, { a: [172.1, 66.2], b: [156.7, 66.2], y1: E, belt: BELT, win: side }, { a: [156.7, 66.2], b: [156.7, 58.6], y1: E, belt: BELT, ...own(4.05), win: end(7.6) }, { a: [156.7, 58.6], b: [157.05, 58.6], y1: E },
    { a: [157.05, 58.6], b: [157.05, 38.64], y1: E, belt: BELT, win: side }, { a: [157.05, 38.64], b: [129.9, 38.64], y1: E, belt: BELT, win: side }, { a: [129.9, 38.64], b: [129.9, 51.8], y1: E, belt: BELT, win: side },
    { a: [129.9, 51.8], b: [122.8, 51.8], y0: LOW, y1: E, ...own(3.9), win: [...two(3.55, 8.36), ...two(3.55, 11.3, 0.75, 1.35)] }, { a: [122.8, 51.8], b: [122.8, 36.65], y0: LOW, y1: E, win: up }, { a: [122.8, 36.65], b: [119.9, 36.65], y0: LOW, y1: E }, { a: [119.9, 36.65], b: [119.9, 29.25], y1: E, belt: BELT, ...own(3.6), win: end(7.4) },
    { a: [119.9, 29.25], b: [124.4, 29.25], y0: LOW, y1: E }, { a: [124.4, 29.25], b: [124.4, 27.3], y0: LOW, y1: E },
    { a: [119.9, 29.25], b: [119.9, 27.35], y1: LOW }, { a: [119.9, 27.35], b: [124.4, 27.35], y1: LOW, belt: BELT, win: two(2.2, ROWS[0]) },
    { a: [130.7, 51.8], b: [130.7, 56.7], y1: LOW, belt: BELT, win: two(2.45, ROWS[0]) }, { a: [130.7, 56.7], b: [118.4, 56.7], y1: LOW, belt: BELT, win: (L) => every(L, 3.8, [ROWS[0]], two) }, { a: [118.4, 56.7], b: [118.4, 51.8], y1: LOW, belt: BELT, win: two(2.45, ROWS[0]) }, { a: [118.4, 51.8], b: [119.9, 51.8], y1: LOW }, { a: [119.9, 51.8], b: [119.9, 36.65], y1: LOW, belt: BELT, win: (L) => every(L, 3.8, [ROWS[0]], two) }]);
  const f = [P(124.4, 27.3), P(157.2, 27.3)];
  b.pipes = () => true; // the rain pipes are green copper with a head under the eaves, drawn here
  b.parts = [{ k: 'copper', a: f[0], b: f[1], at: [129.5, 139.9, 143.1, 153.3 - 0.25].map((u) => u - 124.4), top: E }, { k: 'copper', a: P(157.2, 12.6), b: P(171.4, 12.6), at: [3.95, 10.4], top: E }, { k: 'copper', a: P(157.2, 27.3), b: P(157.2, 20.9), at: [6.1], top: E },
    ...[134.4, 148.1].map((u) => ({ k: 'cant', a: f[0], b: f[1], q: [u - 124.4, 2.15, 0.72, 7.75, 0, ROWS.slice(0, 2)] })), { k: 'gable', a: P(152.95, 27.27), b: P(157.15, 27.27), y0: E, e: 11.9, top: 14.35, win: two(2.1, 10.95, 0.7, 1.4) },
    { k: 'brickporch', a: P(PORCH.u0, PORCH.v), b: P(PORCH.u1, PORCH.v), depth: 27.3 - PORCH.v, h: 1.12, top: PORCH.top }];
  b.o = [[124.4, 27.3], [PORCH.u0, 27.3], [PORCH.u0, PORCH.v], [157.2, PORCH.v], [157.2, 12.6], [171.4, 12.6], [171.4, 20.9], [169.65, 20.9], [169.65, 58.6], [172.1, 58.6], [172.1, 66.2], [156.7, 66.2], [156.7, 58.6], [157.05, 38.64], [129.9, 38.64], [129.9, 51.8], [130.7, 51.8], [130.7, 56.7], [118.4, 56.7], [118.4, 51.8], [119.9, 51.8], [119.9, 27.35]].map((q) => P(...q));
  // the porch door, and the surveyed one on the east side at the end of its walk
  const n = P(1, 0), s = P(0, -1), door = P(169.65, 56.4); data.doors = (data.doors || []).filter((d) => d[5] !== ID).concat([[...P(155.05, 27.3), ...s, 0, ID], [...door, ...n, 0, ID]]);
  for (const r of data.roads) if (r.f && r.p.length === 2 && Math.hypot(r.p[1][0] - 166.8, r.p[1][1] - 65.1) < 0.2) r.p[1] = [door[0] + n[0] * 0.6, door[1] + n[1] * 0.6];
}

const COPPER = [0.13, 0.20, 0.17];
export function copperPipes(gbs, F, { at, top }) { for (const s of at) { box(F, gbs.trim, s - 0.05, s + 0.05, 0.03, 0.14, 0, top - 0.35, COPPER); box(F, gbs.trim, s - 0.17, s + 0.17, 0.02, 0.26, top - 0.62, top - 0.3, COPPER); box(F, gbs.fine || gbs.trim, s - 0.09, s + 0.09, 0.02, 0.19, top - 0.8, top - 0.62, COPPER); } }
/** The porch in the corner: a box of brick with a parapet of limestone, a moulded arch, a blank shield where the stone steps up */
export function brickPorch(gbs, F, { depth, h, top }, tint, y0, gb = gbs.trim) {
  const L = F.L, s = L / 2, spring = 2.35, A = arc(h + 0.3, spring, h + 0.3), wall = (S, a, c, lo, hi) => brick(gbs.plain, S, [[a, lo], [c, lo], [c, hi], [a, hi]], tint), side = (S) => { wall(S, 0, S.L, y0, top); box(S, gb, 0, S.L, 0, 0.06, ...BELT, LIME); };
  wall(F, 0, s - h - 0.3, y0, top); wall(F, s + h + 0.3, L, y0, top); for (let i = 0; i + 1 < A.length; i++) brick(gbs.plain, F, [[s + A[i][0], A[i][1]], [s + A[i + 1][0], A[i + 1][1]], [s + A[i + 1][0], top], [s + A[i][0], top]], tint);
  for (const [p, q] of [[[0, -depth], [0, 0]]]) side(F.constructor.at ? new F.constructor(F.xy(...p), F.xy(...q)) : F);
  // three steps of moulding, each a little further in
  for (const [k, w, o] of [[0.18, 0.14, 0.06], [0.06, 0.12, -0.06], [0, 0.06, -0.18]]) { const B = arc(h + k + w, spring, h + k + w), C = arc(h + k, spring, h + k), n = B.length; for (let i = 0; i + 1 < n; i++) { const q = (R, j, out) => F.P(s + R[j][0], out, R[j][1]), U = [[0, 0], [1, 0], [1, 1], [0, 1]]; gb.quad(q(C, i, o), q(C, i + 1, o), q(B, i + 1, o), q(B, i, o), ...U, LIME); gb.quad(q(C, i + 1, o), q(C, i, o), q(C, i, o - 0.3), q(C, i + 1, o - 0.3), ...U, LIME_D); }
    for (const e of [-1, 1]) { const [a, c] = [e * (h + k), e * (h + k + w)].sort((p, q) => p - q); box(F, gb, s + a, s + c, o - 0.3, o, y0, spring, LIME); } }
  // the vault behind the arch and the plastered sides
  const V = arc(h, spring, h), U = [[0, 0], [1, 0], [1, 1], [0, 1]]; for (let i = 0; i + 1 < V.length; i++) gb.quad(F.P(s + V[i + 1][0], -0.2, V[i + 1][1]), F.P(s + V[i][0], -0.2, V[i][1]), F.P(s + V[i][0], -depth, V[i][1]), F.P(s + V[i + 1][0], -depth, V[i + 1][1]), ...U, LIME_D);
  for (const e of [-1, 1]) { const [a, c] = [e * h, e * (h + 0.05)].sort((p, q) => p - q); box(F, gb, s + a, s + c, -depth, -0.2, y0, spring, LIME_D); }
  for (const [a, c] of [[0, s - h - 0.42], [s + h + 0.42, L]]) if (c - a > 0.05) box(F, gb, a, c, 0, 0.06, ...BELT, LIME);
  box(F, gb, -0.06, L, -depth, 0.08, top, top + 0.2, LIME); box(F, gb, s - 0.62, s + 0.62, -0.3, 0.1, top - 0.45, top + 0.42, LIME); box(F, gb, s - 0.3, s + 0.3, 0.1, 0.16, top - 0.32, top + 0.26, LIME_D);
}
