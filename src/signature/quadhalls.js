// Hayes-Healy Center (stone fins and pairs of tall lights) and the quad front of North Dining Hall. Looked at: National Register nomination 78000053, photographs 9 and 11; experience.nd.edu: north-dining-hall.
// Outlines and heights: lidar 2017. Assumed: the sides no picture shows; that the pictured front of North Dining Hall is the western one (its two lean-to roofs and the gabled porch between them are in the lidar there);
// its porches' depth. The east entrance of 2017 is known from a drawing only, not where it stands, and is left out.
import { Face, turn, shade, win, glaze, LIME, LIME_D, U, B } from './eastparts.js';
import { W } from '../geo.js';
import { TER, baseOf } from '../terrain.js';
import { nameOn } from './names.js';

const BRONZE = [0.05, 0.038, 0.03];
export const HAYES = 152169664, NDH = 152170412;
const COPPER = [0.13, 0.12, 0.10], RANGE = [[106.2, 134.8], [142.6, 171]], PORCH = [[134.8, 142.6, 1], [98.6, 106.2, 0], [171, 178.8, 0]], U0 = 240, U1 = 247.5;
const at = (b, p) => { const [u, v] = turn(-b.ax)(p[0], p[1]); return [u, v]; };

export function prepareQuadHalls(data, lean) {
  const h = data.buildings.find((q) => q.id === HAYES), n = data.buildings.find((q) => q.id === NDH);
  const cu = data.buildings.find((q) => q.id === CUSHING); if (cu && data.doors && !data.doors.some((d) => d[5] === CUSHING)) data.doors.push([...turn(cu.ax)(138, -343.3), ...turn(cu.ax)(0, 1), 1, CUSHING]); // the raised middle of the front, where two walks end
  if (h?.w) { h.sq = true; h.lean = lean; h.cuts = []; h.plan = () => ({ win: [] }); }
  const hg = data.buildings.find((q) => q.id === HAGGAR); if (hg && data.doors && !data.doors.some((d) => d[5] === HAGGAR)) data.doors.push([...turn(hg.ax)(205.4, 219.2), ...turn(hg.ax)(0, 1), 1, HAGGAR]); if (hg && data.roads) data.roads.push({ t: 'footway', f: 1, w: 3, br: 0, n: '', p: [[205.4, 219.6], [205.4, 224.4]].map((q) => turn(hg.ax)(...q)) }); /* from the door over the strip of lawn to the walk */ // the low vestibule on the north side, seen in the lidar; its door is assumed
  if (!n?.w) return; const P = turn(n.ax), F = (a, c) => [...P(...a), ...P(...c)], ns = 'aba49a';
  n.sq = true; n.lean = lean; n.cuts = []; const west = (w) => [[w[0], w[1]], [w[2], w[3]]].every((p) => at(n, p)[0] < 248);
  n.w = n.w.filter((w) => !west(w)); n.m = n.m.filter((m) => { const [u] = at(n, m); return u > 246; }).map((m) => { const [u, v] = at(n, m); return Math.abs(u - 252.1) < 1 ? [...P((U1 + 263.6) / 2, v), (263.6 - U1) / 2, ...m.slice(3)] : m; });
  for (const [v0, v1] of RANGE) n.m.push([...P((U0 + U1) / 2, (v0 + v1) / 2), (U1 - U0) / 2, (v1 - v0) / 2, 0, 5.9, 0, 0, 0, ns]);
  n.w.push([...F([U1, 180.4], [U1, 98]), -1, 6.1, 0], [...F([U1, 98], [U1, 88.3]), -1, 5.19, 0], [...F([U1, 99.1], [U1, 88.3]), 5.19, 5.19, 2.7], [...F([U1, 190.5], [U1, 180.4]), -1, 5.6, 0], [...F([U1, 188.8], [U1, 180.4]), 5.6, 5.6, 2.9], [...F([263.6, 180.4], [263.6, 188.8]), 5.6, 5.6, 2.9]);
  n.m.push([...P((U1 + 263.6) / 2, 184.6), (263.6 - U1) / 2, 4.2, 0, 5.6, 1, 2.9, 0, '6b7078']);
  n.w = n.w.filter((w) => !(w[4] < 0 && [[w[0], w[1]], [w[2], w[3]]].every((p) => Math.abs(at(n, p)[0] - EU) < 0.3))); n.m.push([...P(EU - 4.5, 93.7), 4.5, 5.4, 0, 6.1, 1, 3.4, 0, '6b7078']);
  if (data.roads) for (const [v, w, from] of [[138.7, 6.8, 237.2], [102.4, 4.4, 236.8], [174.9, 3, 236.4]]) data.roads.push({ t: 'footway', f: 1, w, br: 0, n: '', p: [P(from, v), P(U0 - 0.05, v)] }); // paved from the walk to the porches (Indiana imagery 2022; the northern one taken to be like them)
  if (data.doors) for (const [a, c, main] of PORCH) data.doors.push([...P(U1, (a + c) / 2), ...P(-1, 0), main, NDH]);
}

function hayes(P, gbs, b) {
  const T = gbs.trim, seen = new Set();
  for (const w of b.w) {
    if (w[4] > 0) continue; const F = new Face([w[0], w[1]], [w[2], w[3]]); if (F.L < 6 || seen.has(w[0] + ',' + w[1])) continue; seen.add(w[0] + ',' + w[1]);
    const n = Math.max(1, Math.round((F.L - 1.3) / 3.2)), s = (F.L - 1.3) / n, h = 0.92, top = 8.75, spring = 8.45;
    F.box(T, 0, F.L, 0, 0.16, -1, 0.45, LIME, false); F.box(T, 0, F.L, 0, 0.12, 9.25, 9.86, LIME);
    for (let i = 0; i < n; i++) {
      let porch = false; const m = 0.65 + s * (i + 0.5); if (b.mid && at(b, F.xy(m, 0))[1] > -224.5 && at(b, F.xy(m, 0))[0] > 121.9 && at(b, F.xy(m, 0))[0] < 135.1) porch = true; /* the entrance: midquad.js; the upper storey runs on over its roof (science.nd.edu/about/facilities) */ const lo = porch ? 4.2 : 0.45, hs = [-1, 1].map((k) => win(m + k * h / 2, h - 0.3, porch ? 4.55 : 0.75, spring, { n: 1, slim: !!gbs.lite, ny: gbs.lite ? (porch ? [] : [4.4]) : porch ? [5.3] : [1.5, 3.95, 4.55, 5.3], frame: BRONZE, w: 0.07, t: 0.05, ring: 0, z: 0.02 }));
      F.wall(T, m - h - 0.12, m + h + 0.12, lo, top, hs, 0.2, LIME, false); for (const x of hs) glaze(F, gbs, x, 0.2);
      F.box(T, m - h - 0.12, m + h + 0.12, 0, 0.198, lo - 0.01, lo, LIME_D, false); if (!porch && !gbs.lite) for (const x of hs) F.box(T, x.a, x.b, 0.18, 0.225, 3.95, 4.55, [0.07, 0.06, 0.052], false, false); /* a dark panel at the floor between the storeys */ for (const k of [-1, 0, 1]) F.box(T, m + k * h - 0.13, m + k * h + 0.13, 0, 0.42, lo, top + 0.1, LIME);
      F.box(T, m - h - 0.13, m + h + 0.13, 0, 0.42, top, top + 0.3, LIME);
    }
  }
}

// The low curved wall of brick round the planting beside the south-east porch, plan metres: Indiana imagery 2022; brick with a stone seat after the architect's drawing on the hall's page, its height assumed. The south end stands 0.6 m further in, clear of the bench
const SEAT = (() => { const K = [[284.35, 107.3], [284.75, 106.3], [286.3, 105.2], [287.7, 104.1], [288.65, 102.6], [288.75, 101], [288.1, 99.6], [286.6, 98.65], [283.75, 98.5]], out = []; for (let i = 0; i + 1 < K.length; i++) { const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)]; for (let k = 0; k < 3; k++) { const t = k / 3; out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); } } return [...out, K[K.length - 1], [283.55, 107.3], K[0]]; })();
const seatFaces = () => SEAT.slice(1).map((q, i) => new Face(q, SEAT[i]));
function seatWall(b, gbs, tint) {
  const base = baseOf(b), T = gbs.fine || gbs.trim; let y = -9; for (const q of SEAT) y = Math.max(y, TER.h(...q) - base); let s = 0;
  for (const F of seatFaces()) { const L = F.L, e = 0.03, uv = (a, c) => [[(s + L) / B, a / B], [s / B, a / B], [s / B, c / B], [(s + L) / B, c / B]], h = y + 0.4; for (const o of [0.16, -0.16]) { const q = [F.P(-e, o, y - 0.7), F.P(L + e, o, y - 0.7), F.P(L + e, o, h), F.P(-e, o, h)], t = uv(y - 0.7, h); if (o < 0) { q.reverse(); t.reverse(); } gbs.plain.quad(...q, ...t, tint); } F.box(T, -0.07, L + 0.07, -0.2, 0.2, h, h + 0.09, LIME); s += L; }
}
function dining(P, gbs, tint, b) {
  seatWall(b, gbs, tint);
  const T = gbs.trim, g = gbs.plain, G = gbs.glass || gbs.units, DARK = [0.05, 0.048, 0.045], R = gbs.roofs.slate, sl = Math.hypot(U1 - U0, 4.4);
  for (const [v0, v1] of RANGE) {
    const F = new Face(P(U0, v1), P(U0, v0)), L = F.L, n = 9, s = (L - 0.9) / n, up = [], low = [];
    for (let i = 0; i < n; i++) { const m = 0.45 + s * (i + 0.5); up.push({ a: m - 1.02, b: m + 1.02, y0: 3.55, y1: 5.35 }); for (const k of [-1, 1]) low.push({ a: m + k * 0.56 - 0.42, b: m + k * 0.56 + 0.42, y0: 0.35, y1: 2.05 }); }
    F.wall(g, 0, L, -1.2, 5.95, [...up, ...low], 0, tint, true);
    for (const q of [...up, ...low]) { const z = -0.35, big = q.y0 > 3; F.flat(G, q.a, q.b, q.y0, q.y1, z, [1, 1, 1]); for (const [a, c, d, e] of [[q.a, q.y0, q.a, q.y1], [q.b, q.y1, q.b, q.y0], [q.a, q.y1, q.b, q.y1], [q.b, q.y0, q.a, q.y0]]) g.quad(F.P(a, 0, c), F.P(a, z, c), F.P(d, z, e), F.P(d, 0, e), ...U, shade(tint, 0.8)); if (big) { F.box(T, q.a, q.b, -0.2, 0.05, 2.8, 3.55, LIME); F.flat(T, q.a + 0.65, q.b - 0.65, 3.02, 3.32, 0.055, LIME_D); } F.flat(T, q.a, q.b, q.y1 - 0.07, q.y1, z + 0.02, DARK); }
    F.box(T, 0, L, 0, 0.05, 2.5, 2.72, LIME); F.box(T, 0, L, 0, 0.42, 5.95, 6.13, COPPER);
    for (let i = 0; i <= n; i++) { // battered buttresses: a stone foot, brick above, dying into the wall under the course
      const c = 0.45 + s * i, w = 0.36, o = (y) => 0.05 + 0.9 * Math.max(0, (2.5 - y) / 2.5), q = (g0, y0, y1, col, uv) => { const [a, d] = [o(y0), o(y1)]; g0.quad(F.P(c - w, a, y0), F.P(c + w, a, y0), F.P(c + w, d, y1), F.P(c - w, d, y1), ...(uv ? [[0, y0 / B], [2 * w / B, y0 / B], [2 * w / B, y1 / B], [0, y1 / B]] : U), col); for (const e of [-1, 1]) { const Q = [F.P(c + e * w, a, y0), F.P(c + e * w, 0, y0), F.P(c + e * w, 0, y1), F.P(c + e * w, d, y1)], t = uv ? [[a / B, y0 / B], [0, y0 / B], [0, y1 / B], [d / B, y1 / B]] : U; if (e > 0) g0.quad(...Q, ...t, col); else g0.quad(Q[1], Q[0], Q[3], Q[2], t[1], t[0], t[3], t[2], col); } };
      q(T, -0.6, 0.75, LIME); q(g, 0.75, 2.5, tint, true);
    }
    // the lean-to roof, its brick back and ends with a stone coping
    const [a, d] = [v1 - 0.25, v0 + 0.25], q = [P(U0 - 0.4, a), P(U0 - 0.4, d), P(U1, d), P(U1, a)]; R.quad(W(q[0], 5.95), W(q[1], 5.95), W(q[2], 10.35), W(q[3], 10.35), [0, 0], [L / 4.6, 0], [L / 4.6, sl / 4.6], [0, sl / 4.6], [0.86, 0.88, 0.92]);
    const K = new Face(P(U1, v0), P(U1, v1)); K.flat(g, 0, L, 5.9, 10.4, 0, tint, true); K.box(T, 0, L, -0.3, 0.06, 10.4, 10.55, LIME);
    for (const [E, f] of [[new Face(P(U1, v1), P(U0, v1)), 1], [new Face(P(U0, v0), P(U1, v0)), -1]]) {
      const l = E.L, h = (x) => 5.95 + 4.4 * (f > 0 ? 1 - x / l : x / l), t = (x, y) => [x / B, y / B]; E.flat(g, 0, l, -1.2, 5.95, 0, tint, true); f > 0 ? g.tri(E.P(0, 0, 5.95), E.P(l, 0, 5.95), E.P(0, 0, 10.4), t(0, 5.95), t(l, 5.95), t(0, 10.4), tint) : g.tri(E.P(0, 0, 5.95), E.P(l, 0, 5.95), E.P(l, 0, 10.4), t(0, 5.95), t(l, 5.95), t(l, 10.4), tint);
      E.box(T, 0, l, 0, 0.05, 2.5, 2.72, LIME); { const x = f > 0 ? l : 0; E.box(T, x - 0.25, x + 0.25, -0.33, 0.07, 5.72, 6.18, LIME); } for (const [z0, z1, e0, e1] of [[0.06, -0.32, 0.22, 0.22], [0.06, 0.06, -0.12, 0.22]]) T.quad(E.P(0, z0, h(0) + e0), E.P(l, z0, h(l) + e0), E.P(l, z1, h(l) + e1), E.P(0, z1, h(0) + e1), ...U, LIME);
    }
  }
  { // the corner towards Mod Quad: a gable with a round window and tall lights, a flat stone porch on two piers before the door beside it (facilities.nd.edu/news: north-dining-hall-ndh-renovation, a drawing)
    const F = new Face(P(EU, 88.3), P(EU, 99.1)), L = F.L, m = L / 2, w = win(3.3, 3, 1.2, 5, { n: 3, frame: [0.4, 0.37, 0.31], ny: [] }), n = 16, at = (k, r) => [m + Math.cos(k / n * 6.2832) * r, 6.9 + Math.sin(k / n * 6.2832) * r];
    F.wall(g, 0, L, -1.2, 6.1, [w], 0, tint, true); glaze(F, gbs, w, 0); g.tri(F.P(0, 0, 6.1), F.P(L, 0, 6.1), F.P(m, 0, 9.5), [0, 6.1 / B], [L / B, 6.1 / B], [m / B, 9.5 / B], tint); F.box(T, 0, L, 0, 0.06, 5.55, 5.75, LIME);
    for (const [s0, s1] of [[-0.1, m], [m, L + 0.1]]) { const h = (s) => 9.55 - Math.abs(s - m) * 3.4 / m, q = (z, d) => [F.P(s0, z, h(s0) + d), F.P(s1, z, h(s1) + d)], [a, b] = q(0.1, -0.05), [c, d] = q(0.1, 0.22), [e, f] = q(-0.35, 0.22); T.quad(a, b, d, c, ...U, LIME); T.quad(c, d, f, e, ...U, LIME); }
    for (let k = 0; k < n; k++) { const f = (j, r, o) => { const [s, y] = at(j, r); return F.P(s, o, y); }; T.quad(f(k, 0.72, 0.05), f(k, 0.95, 0.05), f(k + 1, 0.95, 0.05), f(k + 1, 0.72, 0.05), ...U, LIME); G.tri(f(k, 0.72, 0.03), f(k + 1, 0.72, 0.03), F.P(m, 0.03, 6.9), ...U.slice(0, 3), [1, 1, 1]); }
    F.flat(T, m - 0.03, m + 0.03, 6.2, 7.6, 0.05, LIME_D); F.flat(T, m - 0.7, m + 0.7, 6.87, 6.93, 0.05, LIME_D);
    const R = new Face(P(EU + 0.05, 99.1), P(291.2, 99.1)); R.box(T, 0, R.L, 0, 3.9, 4.0, 4.55, LIME); nameOn(gbs.fine || T, R, 'NORTH DINING HALL', R.L / 2, 4.16, 3.9, [0.07, 0.065, 0.06], { H: 0.24, W: 4.4 }); /* the drawing has the name there */ for (const [u, v] of EAST) { const c = new Face(P(u - 0.3, v), P(u + 0.3, v)); c.box(T, 0, 0.6, -0.3, 0.3, -1, 4, LIME); }
  }
  for (const [v0, v1] of PORCH) { // a low gable of copper on round piers, glazed in the gable, before a door in the brick
    const F = new Face(P(U0 + 0.9, v1), P(U0 + 0.9, v0)), m = F.L / 2, D = U1 - U0 - 0.9, h = m - 0.05;
    F.box(T, 0.05, F.L - 0.05, -0.25, 0, 3.55, 3.95, COPPER); T.tri(F.P(m - h, 0, 3.95), F.P(m + h, 0, 3.95), F.P(m, 0, 5.0), ...U.slice(0, 3), COPPER); F.flat(G, m - 1.6, m + 1.6, 4.05, 4.5, 0.02, [1, 1, 1]); F.flat(T, m - 0.05, m + 0.05, 3.95, 4.9, 0.04, COPPER);
    for (const e of [-1, 1]) { const q = [F.P(m + e * (h + 0.05), 0.2, 3.92), F.P(m, 0.2, 5.08), F.P(m, -D, 5.08), F.P(m + e * (h + 0.05), -D, 3.92)]; T.quad(...(e > 0 ? q : [q[1], q[0], q[3], q[2]]), ...U, shade(COPPER, 1.3)); T.quad(...(e > 0 ? [q[3], q[2], q[1], q[0]] : [q[2], q[3], q[0], q[1]]), ...U, COPPER); }
    T.quad(F.P(0.05, -D, 3.55), F.P(F.L - 0.05, -D, 3.55), F.P(F.L - 0.05, 0, 3.55), F.P(0.05, 0, 3.55), ...U, LIME_D);
    for (const s of PIERS) { const c = F.xy(m + s, -0.35), ring = (y) => Array.from({ length: 10 }, (_, i) => W([c[0] + Math.cos(i * 0.6283) * 0.27, c[1] + Math.sin(i * 0.6283) * 0.27], y)), a = ring(-0.6), d = ring(3.55); for (let i = 0; i < 10; i++) { const j = (i + 1) % 10; T.quad(a[i], a[j], d[j], d[i], ...U, LIME); } }
  }
}
const PIERS = [-1.9, 1.9], EU = 282.4, EAST = [[283.4, 95.6], [290.4, 95.6]], HAGGAR = 235217115, CUSHING = 76245813;
export const QUAD_HALLS = { [HAYES]: (P, gbs, tint, b) => hayes(P, gbs, b), [NDH]: (P, gbs, tint, b) => dining(P, gbs, tint, b) };
export function quadHallSolids(b) {
  if (b.id !== NDH) return []; const P = turn(b.ax), r = (u0, u1, v0, v1) => [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
  return [...seatFaces().map((F) => Object.assign([F.xy(0, -0.18), F.xy(F.L, -0.18), F.xy(F.L, 0.18), F.xy(0, 0.18)], { low: true })), ...EAST.map(([u, v]) => r(u - 0.3, u + 0.3, v - 0.3, v + 0.3)), ...PORCH.flatMap(([a, c]) => PIERS.map((s) => r(U0 + 0.98, U0 + 1.52, (a + c) / 2 - s - 0.27, (a + c) / 2 - s + 0.27))), ...RANGE.flatMap(([a, c]) => Array.from({ length: 10 }, (_, i) => { const v = c - 0.45 - (c - a - 0.9) / 9 * i; return r(U0 - 0.8, U0, v - 0.36, v + 0.36); }))];
}
