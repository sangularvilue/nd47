// Law School, south part (Eck Hall of Law). Looked at (nothing copied): a university panorama of the west side at law.nd.edu and photographs of the archway from both sides. Roofs and the flat bays: lidar (USGS 2017).
// Seen: two gables to the west, each with a stone bay of two storeys on a corbel; between them a battlemented field of stone windows over a pointed door; the battlemented stair corner beside the archway; the gable to the east with its canted bay. Assumed: south front, court and the exact spacing of plain windows.
import { Face, LIME, LIME_D, lite, merlons, pane, portal, prism, turn, win } from './eastparts.js';
import { leader, pier } from './lawarch.js';

const NORTH = -465.5, GABLE = 62.2, RANGE = 66.1, BAY = 63.8, B0 = -487.2, B1 = -481, G = [-471.7, -501.65], DOOR = -482.35, EAST = 119.6, EG = -467.15, LOW = 107;
const S1 = [1.3, 3.5], S2 = [5.3, 7.3], S3 = [9.3, 11.4], cusp = (m, w, n) => win(m, w, S1[0], S1[1], { n, ring: 0.2, z: 0.2, r: 0.3 }), plain = (m, w, y, n) => win(m, w, y[0], y[1], { n, ring: 0.18, z: 0.2 });
const COLS = [86.6, 82.4, 78.2, 74.0]; // from the archway westwards; then the stone bay
const north = () => [...COLS.flatMap((u, i) => [cusp(u, i ? 2.0 : 1.4, i ? 3 : 2), plain(u, 1.3, S2, 2), plain(u, i % 2 ? 1.3 : 2.0, S3, i % 2 ? 2 : 3)]), ...[64.6, 71.4].flatMap((u) => [S1, S2, S3].map((y) => plain(u, 0.75, y, 1)))];
const gable = (m) => [-4.1, 4.1].flatMap((d) => [S1, S2, S3].map((y) => plain(m + d * (m < -490 ? 0.78 : 1), 0.75, y, 1)));
const range = () => [-479.5, -489.3, -492.6, -495.6].flatMap((v) => [S1, S2, S3].map((y) => plain(v, 1.3, y, 2)));
const stair = () => [[1.3, 2.7], [5.0, 6.4], [8.0, 9.5]].map((y) => plain(-463.9, 0.6, y, 1)), east = () => [-3.7, 3.7].map((d) => win(EG + d, 0.75, 6.4, 8.6, { n: 1, ring: 0.22, z: 0.22 }));
const chapel = () => [-437.4, -433.1].map((v) => win(v, 2.0, 1.2, 2.9, { n: 3, r: 1.7, pt: true, ring: 0.26, z: 0.25 }));
const link = () => [-417.6, -411.9].flatMap((v, i) => [S1, S2, S3].map((y) => plain(v, i ? 0.75 : 1.3, y, i ? 1 : 2)));
const near = (a, c) => Math.abs(a - c) < 0.15;
export function eckPlan(w, u, v, a, c, of) { // a, c: from and to along the wall; of(windows): their holes
  if (w[4] > 0 && !(u !== null && near(u, 90))) return null;
  if (u !== null && near(u, 85.6) && a < -412 && c < -408) return { win: [], holes: of(link()), gable: [] };
  if (v !== null && c < 66.5 && [-477.9, -496.9, -506.4].some((q) => near(v, q))) return { win: [] };
  if (v !== null && near(v, NORTH) && c < 91) return { win: [], holes: of(north()) };
  if (u !== null && near(u, GABLE)) return { win: [], holes: of(a > -480 ? gable(G[0]) : gable(G[1])), gable: [] };
  if (u !== null && near(u, RANGE) && a > -512 && c < -477) return { win: [], holes: of(range()) };
  if (u !== null && near(u, BAY) && c < -480 && a > -488) return { win: [], holes: of([win(DOOR, 1.9, -1.5, 2.2, { r: 1.4 }), ...stories()]) };
  if (v !== null && (near(v, B0) || near(v, B1)) && c < 66.5) return { win: [] };
  if (u !== null && near(u, 90) && a < -461 && c > -466.2) return { win: [], holes: w[4] > 0 ? [] : of(stair()) };
  if (u !== null && near(u, EAST) && a > -473) return { win: [], holes: of(east()), gable: [] };
  if (v !== null && w[5] < 6.3 && a > 101 && c < 108 && v > -440) return { win: [] };
  if (u !== null && near(u, LOW) && a > -440 && c < -430) return { win: [], holes: of(chapel()) };
  return null;
}
const stories = () => [[5.3, 7.3], [9.0, 11.4]].map(([p, q]) => win((B0 + B1) / 2, 5.0, p, q, { n: 5, ring: 0, z: 0.25 }));
export function prepareEck(data, b) {
  const P = turn(b.ax), L = turn(-b.ax); data.doors = (data.doors || []).filter((d) => d[5] !== b.id || L(d[0], d[1])[1] > -420); b.rf = (b.rf || []).filter((f) => L(...b.m[f[1]].slice(0, 2))[1] > -455); // one stood in the archway, the other a little behind the front drawn here
  for (const r of data.roads) for (let i = 0; i < r.p.length; i++) { const [u, v] = L(...r.p[i]); if (Math.abs(v + 451.2) < 0.8 && u > 30 && u < 140) { r.p[i] = P(u, -452.35); if (u < 105) r.w = Math.max(r.w, 4.4); } else if (Math.abs(v + 483) < 0.3 && u > 64 && u < 66) r.p[i] = P(BAY - 0.2, DOOR); } // the walk runs through the middle of the arch (survey: 1 m beside it) and is as wide as the photographs show it, about 4.4 m
  b.noUnit = (r) => L(r[0], r[1])[0] > 107; // what the first reading of the lidar took for a plant box is the ridge of the east gable
  (b.ways ||= []).push([...P(89, -452.35), 3, P(-1, 0)], [...P(103, -452.35), 3, P(1, 0)], [...P(BAY, DOOR), 1.4, P(-1, 0)]);
}

// a stone bay of two storeys standing out on a corbel. y: its foot; rows: the windows
function oriel(F, gbs, s, w, y0, y1, rows, n, tint, foot) {
  const T = gbs.trim, fine = gbs.fine || T, h = w / 2, Q = (a, o) => F.xy(s + a, o), pts = [[-h, 0], [-h + 0.6, 0.75], [h - 0.6, 0.75], [h, 0]];
  if (!foot) for (let i = 0; i < 3; i++) { const k = i / 3; F.box(T, s - h * (0.55 + 0.4 * k), s + h * (0.55 + 0.4 * k), 0, 0.25 + 0.45 * k, y0 - 0.75 + i * 0.25, y0 - 0.5 + i * 0.25, i % 2 ? LIME_D : LIME); }
  prism(Q, gbs, pts, y0, y1, { stone: LIME, tint, skip: [3], cap: 0.2, wins: (i, l) => rows.map(([p, q]) => win(l / 2, i === 1 ? l - 0.36 : l * 0.62, p, q, { n: i === 1 ? n : 1, ring: 0, z: 0.12, lite: true })) });
  for (let i = 0; i < 3; i++) { const e = new Face(Q(...pts[i]), Q(...pts[i + 1])); for (const [p, q] of rows) { e.box(T, 0, e.L, 0, 0.07, p - 0.16, p - 0.04, LIME_D); if (i === 1) for (let k = 1; k < n; k++) e.box(fine, 0.18 + (e.L - 0.36) * k / n - 0.05, 0.18 + (e.L - 0.36) * k / n + 0.05, 0, 0.04, p - 1.05, p - 0.22, LIME_D); } }
}

export function drawEck(b, gbs, tint) {
  { const F = new Face(turn(b.ax)(64, -471.7), turn(b.ax)(94, -471.7)), D = [0.2, 0.18, 0.15]; F.box(gbs.whole || gbs.trim, 0, 30, -0.05, 0.05, 0, 14, D); F.box(gbs.whole || gbs.trim, 3.5, 3.6, -5.8, 0, 0, 12.8, D); } // walls inside, so that no sunbeam runs from window to window through the whole hall
  const P = turn(b.ax), T = gbs.trim, on = (F, hs, at) => { for (const h of hs) { const m = at((h.a + h.b) / 2), w = (h.b - h.a) / 2; lite(F, gbs, { ...h, a: m - w, b: m + w }, 0); } }, west = (u) => new Face(P(u, -400), P(u, -520)), vW = (v) => -400 - v, eastF = (u) => new Face(P(u, -520), P(u, -400)), vE = (v) => v + 520;
  { const F = new Face(P(100, NORTH), P(50, NORTH)), at = (u) => 100 - u; on(F, north(), at); oriel(F, gbs, at(68), 3.4, 4.9, 12.2, [[6.0, 7.6], [9.4, 11.5]], 3, tint); F.box(T, at(90), at(62.2), 0, 0.07, 0.5, 0.65, LIME); for (const u of [89.6, 76.1, 62.9]) leader(F, gbs, at(u), 12.8); }
  { const F = west(GABLE); for (const m of G) { on(F, gable(m), vW); oriel(F, gbs, vW(m), 3.6, 4.9, 12.3, [[6.0, 7.8], [9.6, 11.6]], 3, tint); pane(F, gbs, vW(m), 0.4, 14.2, 15.5, 0); } }
  for (const v of [-478.6, -496.2]) leader(west(RANGE), gbs, vW(v), 12.8); on(west(85.6), link(), vW); pane(west(85.6), gbs, vW(-414.7), 0.4, 14.2, 15.4, 0); on(west(RANGE), range(), vW); on(west(90), stair(), vW);
  { // the stone field: five lights in two storeys, a plain panelled band between, the door to the left below it
    const F = west(BAY), a = vW(B1), c = vW(B0), m = (a + c) / 2, d = vW(DOOR), hs = stories().map((h) => ({ ...h, a: m - 2.5, b: m + 2.5 })), s = [a + 0.05, c - 0.05];
    F.wall(T, s[0], s[1], 4.9, 12.6, hs, 0.1, LIME); for (const h of hs) { lite(F, gbs, h, 0.1); F.box(T, s[0], s[1], 0.1, 0.2, h.y0 - 0.16, h.y0, LIME); } F.box(T, s[0], s[1], 0, 0.2, 4.75, 4.95, LIME); F.box(T, s[0], s[1], 0, 0.22, 12.5, 12.7, LIME); for (const e of s) F.box(T, Math.min(e, e < m ? e + 0.45 : e - 0.45), Math.max(e, e < m ? e + 0.45 : e - 0.45), 0.1, 0.24, 4.9, 12.6, LIME_D);
    for (let i = 1; i < 5; i++) F.box(gbs.detail || T, m - 2.5 + i - 0.05, m - 2.5 + i + 0.05, 0.1, 0.15, 7.45, 8.8, LIME_D); merlons(F, gbs, a, c, 0, 14.0, tint, { w: 1.1, h: 0.45, d: 0.32 });
    F.wall(gbs.plain, d - 1.0, d + 1.0, 2.2, 3.7, [{ a: d - 0.95, b: d + 0.95, y0: 1, y1: 2.2, r: 1.4, pt: true }], 0, tint, true); portal(F, gbs, d, 1.9, 0, { y0: 0.16, spring: 2.2, rise: 1.4, deep: 0.6, ring: 0.4, head: 2.2 }); }
  // the stair corner: weathered piers at both ends, battlements
  { const F = west(90), a = vW(-461.4), c = vW(-465.5); pier(F, gbs, a, a + 0.8, [[0.5, -1.5, 5.4, 0.5], [0.3, 5.4, 9.6, 0.4], [0.16, 9.6, 11.6, 0.3]], tint); merlons(F, gbs, a, c, 0, 15.0, tint, { w: 1.2, h: 0.4, d: 0.32 }); F.box(T, a, c, 0, 0.07, 13.4, 13.58, LIME); }
  // east: the gable with a canted bay from the ground, a slit in the gable; the low piece north of the archway with pointed windows
  { const F = eastF(EAST), m = vE(EG); on(F, east(), vE); oriel(F, gbs, m, 3.9, -1, 10.7, [[6.7, 8.8]], 3, tint, true); for (const y of [5.4, 9.2]) F.box(T, m - 1.5, m + 1.5, 0.7, 0.82, y, y + 0.12, LIME_D); pane(F, gbs, m, 0.55, 12.9, 14.4, 0); F.box(T, m - 1.7, m + 1.7, 0, 0.07, 14.6, 14.8, LIME); }
  { const F = eastF(LOW); on(F, chapel(), vE); for (const v of [-435.25, -431.4, -439.1]) pier(F, gbs, vE(v) - 0.28, vE(v) + 0.28, [[0.6, -1.5, 3.6, 0.5], [0.35, 3.6, 5.4, 0.5]], tint); for (const h of chapel()) { const s = { a: vE(h.a), b: vE(h.b), y0: h.y0, y1: h.y1, r: h.r, pt: true }; F.wall(gbs.plain, s.a, s.b, s.y1, s.y1 + s.r, [{ ...s, y0: 0 }], 0, tint, true); } }
}
