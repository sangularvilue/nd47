// Halls east and south of the quads as photographs show them, and Bond Hall. Pages looked at (nothing of them is copied or shipped): tour.nd.edu/locations: irish-athletic-center, debartolo-hall, bond-hall.
// Sizes and places: lidar 2017 and OpenStreetMap; the Irish Athletic Center is younger than the lidar, its ridge is measured from its shadow in NAIP 2022 (eave about 21 m, ridge about 30 m, +-2 m).
// Assumed: the sides of Bond Hall no picture shows repeat the windows of its front; the south end of the Irish Athletic Center repeats the north one.
import { W, inPoly } from '../geo.js';
import { TER, baseOf } from '../terrain.js';
import { Face, turn, back, shade, arc, LIME, LIME_D, U } from './eastparts.js';
import { prepareNorthEast, drawNorthEast, northEastSolids } from './eastnorth.js';
import { closeSolids, drawClose, prepareClose } from './eastclose.js';
import { clearFronts } from './eastclear.js';
import { prepareEdge, drawEdge, edgeSolids, edgeBite, edgeGround } from './eastedge.js';
import { prepareNorthMore, drawNorthMore, northMoreSolids } from './northmore.js';
import { prepareMore, drawMore, moreSolids } from './eastmore.js';
import { prepareFronts, drawFronts } from './eastfronts.js';
import { lobby } from './hardware.js';
import { gate, gateSolid, GATE } from './eastfacades.js';
import { prepareHalls, drawHall, hallSolids } from './easthalls.js';

const DEBARTOLO = 43656200, IRISH = 16058808, BOND = 198930069;
// Before the walls are raised: take out what is drawn here, and lay the wings of the roofs as they are
export function prepareEast(data) {
  prepareHalls(data); prepareMore(data); prepareEdge(data); prepareNorthEast(data); prepareNorthMore(data); prepareClose(data); const get = (id) => data.buildings.find((b) => b.id === id), wing = (b, u, v, hu, hv, ...r) => [...turn(b.ax)(u, v), hu, hv, 0, ...r];
  { const b = get(DEBARTOLO); if (b) { // five blocks in a row on the west side, deep recesses between them (outline of OpenStreetMap, lidar); a wide slate roof on each from wall to wall, a copper gable riding on it
    const uv = back(b.ax), P = turn(b.ax), S = '7a7f83', H = 12.4, WL = 196.4, near = (p, q) => Math.abs(p - q) < 0.15;
    b.w = b.w.filter((w) => !(w[4] > 10 && w[5] > 12.5 || w[4] > 12.2) && !(w[4] < 0 && w[5] > 12.5)).map((w) => { const q = [...w]; if (Math.abs(q[5] - 11.6) < 0.1) q[5] = H; return q; }).filter((w) => !(w[4] > 11 && uv(w[0], w[1])[1] < -578)).filter((w) => { const p = uv(w[0], w[1]), q = uv(w[2], w[3]); return !(near(p[0], WL) && near(q[0], WL)); });
    const ring = [[WL, -464.5]]; BLOCKS.forEach(([v0, v1, back], i) => { ring.push([WL, v1]); if (back) ring.push([back, v1], [back, BLOCKS[i + 1][0]], [WL, BLOCKS[i + 1][0]]); });
    for (let i = 0; i + 1 < ring.length; i++) b.w.push([...P(...ring[i]), ...P(...ring[i + 1]), -1, H, 0]);
    if (data.doors) data.doors = data.doors.map((d) => { if (d[5] !== DEBARTOLO) return d; const p = uv(d[0], d[1]); if (!near(p[0], WL - 0.05)) return d; const i = BLOCKS.findIndex(([, v1, k], j) => k && p[1] < v1 && p[1] > BLOCKS[j + 1][0]); return i < 0 ? d : [...P(BAY, p[1]), ...d.slice(2)]; }); // the two doors stand in the low bays of the recesses
    for (const [v0, v1] of BAYS) { b.w.push([...P(BAY, v0), ...P(BAY, v1), -1, 5.3, 0]); b.m.push(wing(b, (BAY + 202.5) / 2, (v0 + v1) / 2, (202.5 - BAY) / 2, (v0 - v1) / 2, 5.3, 0, 0, 0, '7a8284')); }
    b.m = [...ROWS.map(([v, h]) => [...P(206.2, v), h, 8.2, 1, H, 1, 8.2 * SLOPE, 15.62, S]), ...b.m.filter((m) => m[5] < 6 || uv(m[0], m[1])[0] > 220), wing(b, 209.3, -522.2, 6.8, 62.3, H, 0, 0, 0, '7a8284'), ...BLOCKS.map(([v0, v1]) => wing(b, 199.45, (v0 + v1) / 2, 3.05, (v0 - v1) / 2, H - 0.02, 0, 0, 0, '7a8284')), wing(b, 200.65, -486.2, 1.85, 2.8, H, 0, 0, 0, '7a8284'), wing(b, 200.9, -562.3, 1.6, 2.6, H, 0, 0, 0, '7a8284')];
    // the room to the plaza runs out to a point between two slabs of stone (aerial); the survey has a square there
    b.w = b.w.filter((w) => { const p = uv(w[0], w[1]), q = uv(w[2], w[3]); return !(Math.max(p[0], q[0]) > 247 && Math.min(p[1], q[1]) > -535 && Math.max(p[1], q[1]) < -515); }); b.m = b.m.filter((m) => { const [u, v] = uv(m[0], m[1]); return !(Math.abs(v + 526.58) < 0.3 && m[5] < 6 && u > 230 || u > 247 && m[5] < 7); });
    for (let i = 0; i < POINT.length - 1; i++) b.w.push([...P(...POINT[i]), ...P(...POINT[i + 1]), -1, i > 1 && i < POINT.length - 4 ? 5.08 : 6.48, 0]); } }
  { const b = get(IRISH); if (b) { b.w = b.w.filter((w) => w[5] < 12); b.m[0][5] = 21; for (const f of data.barriers || []) if (f.t === 'fence' && f.p.some((p) => Math.hypot(p[0] - 875.4, p[1] + 402.3) < 0.6) && f.p.length > 3) { f.p = [...f.p.slice(0, -2), [GATE.x1 - 0.2, GATE.y]]; data.barriers.push({ ...f, p: [[GATE.x0 + 0.2, GATE.y], [875.5, -404.6]] }); break; } } } // the fence gives way to the gate
  { const b = get(BOND); if (b) { b.pipes = () => true; b.noGear = true; /* none on the aerial */ { const o = [...COURT_WALL[0], ...COURT_WALL[1]]; data.areas.push({ t: 'plaza', n: '', o, hl: [] }, { t: 'plaza', n: '', o: [[-266, -175.85], [-257.4, -175.75], [-257.1, -180.4], [-266, -180.55]], hl: [] }); data.trees = data.trees.filter((t) => !inPoly([t[0], t[1]], o)); } { const R = STAIR.pit(b), c = R.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]); for (const r of data.roads || []) if (r.t === 'steps' && r.p.every(([x, y]) => Math.hypot(x - c[0], y - c[1]) < 14)) r.own = true; } // no common handrails on this stair: the picture shows none
    TER.t?.flatten(STAIR.pit(b), 0.72 + baseOf(b)); b.fronts = b.w.filter((w) => w[4] <= 0 && w[5] < 15); b.w = []; b.m = b.m.filter((m) => m[5] < 14.5); b.m.push(wing(b, -231.5, -166.6, 9.5, 8.6, 16.3, 0, 0, 0, 'c9c8c2')); if (data.doors) data.doors = data.doors.filter((d) => !(d[5] === BOND && d[2] > 0.9)); (b.ways ||= []).push([...turn(b.ax)(-204.5, -166.6), 6.5, turn(b.ax)(1, 0)]); } }
  prepareFronts(data); data.cleared = clearFronts(data, eastSolids);
}
// from south to north: slab, glass, point, glass, slab
const SEATS = [[212.4, -501, 212.2, -496.6], [213.6, -525.4, 213.3, -516.6], [214.2, -539.4, 213.9, -533.4]], POINT = [[247.3, -536.2], [251.25, -536.2], [251.25, -533.5], [260.14, -526.6], [251.25, -519.7], [251.25, -517], [247.3, -517]];
const BLOCKS = [[-464.5, -483.4, 198.8], [-489, -507.9, 202.5], [-514.8, -533.6, 202.5], [-540.6, -559.7, 199.3], [-565, -584.5, 0]], BAYS = [[-507.9, -514.8], [-533.6, -540.6]], BAY = 199.3, SLOPE = 0.6; // from, to along the building; how far back the recess after it goes
const ROWS = BLOCKS.map(([p, q]) => [(p + q) / 2, (p - q) / 2 - 0.02]); // middle and half length

// Parts too thin to see from afar (bars, sills, mouldings, under 24 cm or 0.35 m2) go into a builder of their own, drawn only within 120 m
export function lean(gbs) {
  const T = gbs.trim, D = gbs.detail; if (!D) return gbs;
  // a piece narrower than 0.24 m or smaller than 0.35 m2 is no more than a pixel or two from 120 m
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), size = (a, b, c, e) => { const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [e[0] - b[0], e[1] - b[1], e[2] - b[2]]; return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; }, thin = (a, b, c, e) => { const A = size(a, b, c, e); return A < 0.35 || A / Math.max(d(a, b), d(b, c), d(c, e), d(e, a)) < 0.24; };
  return { ...gbs, trim: { quad: (...q) => (thin(...q) ? D : T).quad(...q), face: (...q) => (thin(...q) ? D : T).face(...q), tri: (...q) => (size(q[0], q[1], q[2], q[2]) < 0.35 ? D : T).tri(...q), smooth: (P, ...q) => (size(...P) < 0.35 ? D : T).smooth(P, ...q) } };
}
export function east(b, gbs, tint) { gbs = lean(gbs); ({ [DEBARTOLO]: debartolo, [IRISH]: irish, [BOND]: bond })[b.id]?.(b, gbs, tint); drawFronts(b, gbs); drawHall(b, gbs, tint); drawMore(b, gbs, tint); drawEdge(b, gbs, tint); drawNorthEast(b, gbs, tint); drawNorthMore(b, gbs, tint); drawClose(b, gbs, tint); }

// ---------------------------------------------------------------- DeBartolo Hall: the copper gables and the glazed end of each
function debartolo(b, gbs) {
  const P = turn(b.ax), CU = [0.225, 0.285, 0.265], BROWN = [0.07, 0.046, 0.034], um = 206.2, hw = 2.7, y0 = 15.62, y1 = 18.8;
  { // the east side: the pointed glass room (its place and outline: aerial; its height: lidar; the glazing assumed), two small copper gables over the entrances beside it (their height assumed)
    const T = gbs.trim, D = gbs.detail || T, DARK = [0.03, 0.03, 0.032], st = shade(LIME, 0.94); for (const [a, c] of [[-536.2, -533.5], [-519.7, -517]]) { const F = new Face(P(251.25, a), P(251.25, c)); F.box(T, 0, F.L, -6.4, 0, -1.5, 6.48, st, false, false); F.box(T, -0.06, F.L + 0.06, -6.46, 0.06, 6.48, 6.62, LIME); for (const y of [2.1, 4.3]) F.box(D, -0.008, F.L + 0.008, -4, 0.008, y, y + 0.025, shade(LIME, 0.6)); }
    for (const [p, q] of [[POINT[2], POINT[3]], [POINT[3], POINT[4]]]) { const F = new Face(P(...p), P(...q)), L = F.L, n = 5; F.box(T, 0, L, -0.3, 0.06, -1.5, 0.4, LIME_D, false, false); lobby(F, gbs, 0, L, 0.4, 4.25, -0.04, 0.05, true); for (let i = 0; i <= n; i++) { const s = L * i / n; F.box(T, Math.max(0, s - 0.05), Math.min(L, s + 0.05), -0.04, 0.08, 0.4, 4.25, DARK); } for (const y of [0.4, 1.25, 3.2]) F.box(D, 0, L, -0.04, 0.04, y, y + 0.06, DARK); F.box(T, 0, L, -0.3, 0.14, 4.25, 5.12, BROWN); F.box(T, 0, L, -0.3, 0.2, 5.12, 5.24, shade(BROWN, 1.3)); }
    { const y = 5.02, q = [[247.2, -534], [251.25, -533.5], [260.14, -526.6], [251.25, -519.7], [247.2, -519]], c = [0.62, 0.55, 0.47]; for (const [i, j, k] of [[0, 1, 2], [0, 2, 3], [0, 3, 4]]) gbs.roofs.flat.tri(...[i, j, k].map((e) => W(P(...q[e]), y)), ...[i, j, k].map((e) => q[e].map((v) => v / 4)), c); }
    for (const m of [-513.4, -539.2]) { const F = new Face(P(248.75, m - 1.75), P(248.75, m + 1.75)), L = F.L, g = 6.35, e = 4.95, q = (s, o, y) => F.P(s, o, y); F.box(T, 0, L, -1.45, 0, 3.95, e, BROWN); T.tri(q(0, 0, e), q(L, 0, e), q(L / 2, 0, g), ...U.slice(0, 3), BROWN); for (const s of [0.06, L - 0.06]) F.box(T, s - 0.05, s + 0.05, -0.12, -0.02, -1, 3.95, DARK);
      for (const k of [-1, 1]) { const a = L / 2 + k * (L / 2 + 0.15), y = e - 0.1, v = [q(a, 0.12, y), q(a, -3.4, y), q(L / 2, -3.4, g), q(L / 2, 0.12, g)]; T.quad(...(k > 0 ? v : [v[1], v[0], v[3], v[2]]), ...U, CU); const w = [q(a, 0.12, y - 0.14), q(L / 2, 0.12, g - 0.14), q(L / 2, 0.12, g), q(a, 0.12, y)]; T.quad(...(k < 0 ? w : [w[1], w[0], w[3], w[2]]), ...U, shade(CU, 0.7)); for (let i = 1; i < 6; i++) { const o = 0.12 - i * 0.58, r = [q(a, o + 0.015, y + 0.03), q(a, o - 0.015, y + 0.03), q(L / 2, o - 0.015, g + 0.03), q(L / 2, o + 0.015, g + 0.03)]; D.quad(...(k > 0 ? r : [r[1], r[0], r[3], r[2]]), ...U, shade(CU, 0.72)); } } }
    // low walls to sit on in the west court (aerial; 45 cm high assumed)
    for (const [x0, y0, x1, y1] of SEATS) { const F = new Face([x0, y0], [x1, y1]), z = Math.max(TER.h(x0, y0), TER.h(x1, y1)) - baseOf(b); F.box(T, 0, F.L, -0.22, 0.22, z - 0.5, z + 0.38, LIME_D); F.box(T, -0.04, F.L + 0.04, -0.27, 0.27, z + 0.38, z + 0.47, LIME); const G = new Face([x1, y1], [x0, y0]); G.flat(T, 0, G.L, z - 0.5, z + 0.38, 0.22, LIME_D); G.flat(T, -0.04, G.L + 0.04, z + 0.38, z + 0.47, 0.27, LIME); }
  }
  for (const [v, h] of ROWS) for (const e of [-1, 1]) {
    const v1 = v + e * (h + 0.05), F = e < 0 ? new Face(P(um - hw, v1), P(um + hw, v1)) : new Face(P(um + hw, v1), P(um - hw, v1)), T = gbs.trim, L = hw * 2;
    // one slope of the copper roof each time round, with its standing seams; it hangs over the end a little
    const a = P(um + e * (hw + 0.2), v - h - 0.3), c = P(um + e * (hw + 0.2), v + h + 0.3), r0 = P(um, v - h - 0.3), r1 = P(um, v + h + 0.3), q = [W(a, y0 - 0.2), W(c, y0 - 0.2), W(r1, y1), W(r0, y1)], len = 2 * h + 0.6; if (e < 0) { [q[0], q[1], q[2], q[3]] = [q[1], q[0], q[3], q[2]]; }
    T.quad(...q, ...U, CU); { const n = Math.round(len / 0.6), l = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), g = 0.03 / len; for (let i = 1; i < n; i++) { const t = i / n, lift = (p) => [p[0], p[1] + 0.03, p[2]]; T.quad(lift(l(q[0], q[1], t - g)), lift(l(q[0], q[1], t + g)), lift(l(q[3], q[2], t + g)), lift(l(q[3], q[2], t - g)), ...U, shade(CU, 0.72)); } }
    { const A = P(um + e * hw, v - h), C = P(um + e * hw, v + h), k = [W(A, 12.5), W(C, 12.5), W(C, y0), W(A, y0)]; T.quad(...(e < 0 ? [k[1], k[0], k[3], k[2]] : k), ...U, BROWN); } // boards under its edge, down to the slate
    // the end: a copper-brown frame, glass, a wheel in it
    T.tri(F.P(0, 0, y0), F.P(L, 0, y0), F.P(L / 2, 0, y1 - 0.05), ...U.slice(0, 3), BROWN); F.flat(T, 0, L, 12.6, y0, 0, BROWN); const cy = 14.05, R = 1.5, N = 20, ring = (r, o) => Array.from({ length: N }, (_, i) => { const t = i / N * 2 * Math.PI; return F.P(L / 2 + Math.cos(t) * r, o, cy + Math.sin(t) * r); }), g0 = ring(R, 0.03), g1 = ring(R * 0.9, 0.06), g2 = ring(R, 0.06), hub = F.P(L / 2, 0.03, cy);
    { const g = gbs.roofs.slate, q = (s, y) => F.P(L / 2 + s, -0.04, y), k = (s, y) => [s / 3, y / 3]; for (const s of [-1, 1]) { const p = [[s * 8.2, 12.38], [s * hw, 12.38], [s * hw, 15.68], [s * hw, 15.68]]; if (s > 0) p.reverse(); g.quad(...p.map((r) => q(...r)), ...p.map((r) => k(...r)), [1.12, 1.14, 1.1]); T.quad(...(s < 0 ? [[-8.35, 12.32], [-hw, 15.6], [-hw, 15.84], [-8.35, 12.56]] : [[hw, 15.6], [8.35, 12.32], [8.35, 12.56], [hw, 15.84]]).map(([a, y]) => F.P(L / 2 + a, 0.06, y)), ...U, shade(BROWN, 1.3)); } } // slate-hung gable on both sides of the louvre, a metal edge on it
    F.box(T, L / 2 - 9.95, L / 2 + 9.95, 0, 0.14, 12.22, 12.44, shade(BROWN, 1.3)); F.box(T, 0, L, 0, 0.1, y0 + 0.42, y0 + 0.62, shade(BROWN, 1.3)); if (e > 0) for (const k of [-1, 1]) { const G = k < 0 ? new Face(P(um - 9.8, v + h), P(um - 9.8, v - h)) : new Face(P(um + 9.8, v - h), P(um + 9.8, v + h)); G.box(T, -0.12, G.L + 0.12, 0, 0.16, 12.22, 12.44, shade(BROWN, 1.3)); } // the metal edge of the eaves, no parapet
    for (let j = -5; j <= 5; j++) { const y = j * 0.25, w = Math.sqrt(Math.max(0, R * R * 0.86 - y * y)); if (w > 0.2) F.box(T, L / 2 - w, L / 2 + w, 0.03, 0.1, cy + y - 0.045, cy + y + 0.045, shade(BROWN, 1.9)); }
    for (let i = 0; i < N; i++) { const k = (i + 1) % N; T.tri(hub, g0[i], g0[k], ...U.slice(0, 3), shade(BROWN, 0.35)); T.quad(g1[i], g2[i], g2[k], g1[k], ...U, shade(BROWN, 2.2)); }
    for (let i = 0; i < 2; i++) { const t = i / 2 * Math.PI, x = Math.cos(t), y = Math.sin(t), w = 0.05, p = (s, k) => F.P(L / 2 + x * s * R - y * k, 0.12, cy + y * s * R + x * k); T.quad(p(-1, -w), p(1, -w), p(1, w), p(-1, w), ...U, shade(BROWN, 2.2)); }
    for (const s of [-1, 1]) F.box(T, s < 0 ? 0 : L - 0.3, s < 0 ? 0.3 : L, -0.1, 0.1, 12.6, y0, shade(BROWN, 1.3)); { const q = (o, a, y0b, y1b) => F.flat(T, a, a + 0.12, y0b, y1b, o, shade(BROWN, 1.3)); q(0.05, L / 2 - 0.06, 12.6, cy - R); }
    for (const s of [-1, 1]) { const A = [L / 2 + s * hw, y0 - 0.25], C = [L / 2, y1]; for (const [d, o] of [[0.34, 0.22]]) { const v2 = [F.P(A[0], o, A[1] - d), F.P(C[0], o, C[1] - d), F.P(C[0], o, C[1]), F.P(A[0], o, A[1])]; T.quad(...(s < 0 ? v2 : [v2[1], v2[0], v2[3], v2[2]]), ...U, shade(BROWN, 1.3)); } }
  }
}

// ---------------------------------------------------------------- Irish Athletic Center: brick piers, tall glass between them, a glass gable at either end
function irish(b, gbs, tint) {
  gate(gbs, tint);
  const P = turn(b.ax), u0 = 809.6, u1 = 874.5, v0 = -532.1, v1 = -406.6, top = 21.0, RIDGE = 30, { plain, trim } = gbs, STEEL = [0.10, 0.115, 0.13], um = (u0 + u1) / 2, GLASS = [1.35, 1.6, 1.9];
  const sides = [[P(u1, v0), P(u1, v1), 0], [P(u1, v1), P(u0, v1), 1], [P(u0, v1), P(u0, v0), 2], [P(u0, v0), P(u1, v0), 1]];
  for (const [p, q, k] of sides) {
    const F = new Face(p, q), L = F.L, n = k === 1 ? 7 : 15, c = 4.6, w = (L - 2 * c) / n, holes = [], G = (s) => c + w * s;
    for (let i = 0; i < n; i++) { const m = G(i + 0.5), hw = (w - 2.6) / 2, hid = k === 2 && inWing(F.xy(m), b); if (hid) continue; holes.push({ a: m - hw, b: m + hw, y0: 3.0, y1: 15.6 }); }
    F.wall(plain, 0, L, 2.1, top, holes, 0, tint, true); F.box(trim, 0, L, -0.2, 0.16, -1.5, 2.1, LIME, false, false);
    for (const h of holes) { const ny = []; for (let y = h.y0 + 1.8; y < h.y1 - 0.5; y += 1.8) ny.push(y); F.fill(gbs, h, 0, { z: 0.35, rev: tint, gb: plain, frame: STEEL, t: 0.1, nx: w > 7 ? [0.25, 0.5, 0.75] : [1 / 3, 2 / 3], ny, w: 0.09, sill: LIME, glass: GLASS }); F.box(trim, h.a - 0.15, h.b + 0.15, -0.02, 0.06, h.y1, h.y1 + 0.35, LIME); }
    for (let i = 0; i <= n; i++) { const s = G(i); F.box(plain, s - 0.75, s + 0.75, 0, 0.75, -1.5, 17.6, tint, true); F.box(trim, s - 0.82, s + 0.82, 0, 0.82, 17.6, 17.85, LIME); F.box(trim, s - 0.8, s + 0.8, 0.1, 0.85, -1.5, 2.1, LIME, false, false); }
    for (const s of [0.9, L - 0.9]) { F.box(plain, s - 0.9, s + 0.9, 0, 0.75, -1.5, 22.4, tint, true); F.box(trim, s - 1, s + 1, -1.8, 0.85, 22.4, 22.7, LIME); }
    // a frieze of narrow niches between two courses
    for (let i = 0; i < n; i++) for (let j = 0; j < 7; j++) { const s = G(i) + 1.05 + (w - 2.1) * (j + 0.5) / 7; F.flat(trim, s - 0.13, s + 0.13, 18.2, 19.7, 0.015, shade(tint, 0.10)); }
    F.box(trim, 0, L, -0.1, 0.12, top - 0.75, top - 0.5, LIME); F.box(trim, 0, L, -0.35, 0.16, top, top + 0.25, LIME);
    if (k !== 1) continue;
    // the glass gable: set back behind the parapet, under the white edge of the roof
    const hw = L / 2 - 0.4, y = (s) => top + 0.25 + (RIDGE - top - 0.6) * (1 - Math.abs(s - L / 2) / hw), g = gbs.glass || gbs.units, o = -0.6;
    for (const s of [-1, 1]) { const t = [F.P(L / 2 + s * hw, o, top), F.P(L / 2, o, top), F.P(L / 2, o, RIDGE - 0.35)]; g.tri(...(s < 0 ? t : [t[1], t[0], t[2]]), ...U.slice(0, 3), GLASS); }
    for (let s = L / 2 - Math.floor(hw / 1.6) * 1.6; s < L - 0.6; s += 1.6) F.flat(trim, s - 0.045, s + 0.045, top, y(s), o + 0.06, STEEL);
    for (let h = top + 1.6; h < RIDGE - 1; h += 1.6) { const r = hw * (1 - (h - top - 0.25) / (RIDGE - top - 0.6)); F.flat(trim, L / 2 - r, L / 2 + r, h - 0.045, h + 0.045, o + 0.07, STEEL); }
    for (const s of [-1, 1]) { const v = [F.P(L / 2 + s * L / 2, 0, top + 0.1), F.P(L / 2, 0, RIDGE - 0.35), F.P(L / 2, 0, RIDGE + 0.1), F.P(L / 2 + s * L / 2, 0, top + 0.55)]; trim.quad(...(s < 0 ? v : [v[1], v[0], v[3], v[2]]), ...U, [0.62, 0.62, 0.6]); }
  }
  const WHITE = [1.25, 1.24, 1.2], f = gbs.roofs.flat, e = top + 0.5, r0 = P(um, v0), r1 = P(um, v1), t = (p) => [p[0] / 4, p[1] / 4];
  { const a = P(u1, v0), c = P(u1, v1); f.quad(W(a, e), W(c, e), W(r1, RIDGE), W(r0, RIDGE), ...[a, c, r1, r0].map(t), WHITE); } { const a = P(u0, v0), c = P(u0, v1); f.quad(W(c, e), W(a, e), W(r0, RIDGE), W(r1, RIDGE), ...[c, a, r0, r1].map(t), WHITE); }
}
const inWing = (p, b) => { const [, v] = back(b.ax)(...p); return v > -454.5 || v < -494.8; }; // the low wings along the west side cover these bays

// ---------------------------------------------------------------- Bond Hall: limestone, three rows of windows, the arched entrance over its granite stair
function bond(b, gbs) {
  const { trim } = gbs, LS = [0.535, 0.50, 0.42], FR = [0.13, 0.045, 0.03], Pt = turn(b.ax);
  const front = (w) => { const m = back(b.ax)((w[0] + w[2]) / 2, (w[1] + w[3]) / 2); return m[0] > -218; };
  for (const w of b.fronts || []) {
    const F = new Face([w[0], w[1]], [w[2], w[3]]), L = F.L, y1 = w[5], main = front(w), mid = L / 2, pitch = 3.07, holes = [], kinds = []; if (L < 0.5) continue;
    const add = (k, a, b2, lo, hi, r) => { holes.push({ a, b: b2, y0: lo, y1: hi, r, n: gbs.lite ? (main ? 6 : 4) : main ? 8 : 6 }); kinds.push(k); }, xs = [];
    if (main) for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) xs.push(mid + s * (8.6 + pitch * i)); for (const [lo, hi] of [[11.5, 13.3], [5.7, 7.6]]) add('small', mid + s * 6.1 - 0.45, mid + s * 6.1 + 0.45, lo, hi); }
    else { const n = Math.floor((L - 1.2) / pitch); for (let i = 0; i < n; i++) xs.push(mid + (i - (n - 1) / 2) * pitch); }
    for (const x of xs) { add('top', x - 1.05, x + 1.05, 11.5, 13.3); add('arch', x - 0.86, x + 0.86, 6.4, 9.1, 0.86); for (const s of [-1, 1]) add('pair', x + s * 0.55 - 0.4, x + s * 0.55 + 0.4, 4.35, 5.55); add('low', x - 0.8, x + 0.8, 1.35, 3.0); }
    if (main) { F.wall(trim, 0, mid - 5.1, 3.7, y1, holes.filter((h) => h.b < mid), 0, LS); F.wall(trim, mid + 5.1, L, 3.7, y1, holes.filter((h) => h.a > mid), 0, LS); F.wall(trim, 0, mid - 5.1, -1.5, 3.7, holes.filter((h) => h.b < mid && h.y0 < 3.7), 0.12, LS); F.wall(trim, mid + 5.1, L, -1.5, 3.7, holes.filter((h) => h.a > mid && h.y0 < 3.7), 0.12, LS); }
    else { F.wall(trim, 0, L, 3.7, y1, holes.filter((h) => h.y1 > 3.7), 0, LS); F.wall(trim, 0, L, -1.5, 3.7, holes.filter((h) => h.y0 < 3.7), 0.12, LS); }
    const near = main || !gbs.fine ? gbs : lean({ ...gbs, detail: gbs.fine }); // the small parts of the sides only from close by
    holes.forEach((h, i) => { const k = kinds[i]; F.fill(near, h, k === 'low' ? 0.12 : 0, { slim: gbs.lite ? k !== 'low' && (!main || k === 'pair') : !main && k !== 'pair' && k !== 'low', z: k === 'pair' ? 0.24 : 0.32, rev: LIME_D, frame: FR, t: 0.09, nx: k === 'low' ? [0.5] : k === 'top' ? [0.3, 0.7] : k === 'arch' ? [0.27, 0.73] : k === 'pair' ? [] : [0.5], ny: k === 'low' ? [2.45] : k === 'top' ? [12.75] : k === 'arch' ? [9.1] : [], w: 0.07, sill: k !== 'pair' ? LS : null });
      if (k === 'arch' && main) { const c = arc(h, 6), m = (h.a + h.b) / 2, g = (p) => [m + (p[0] - m) * 1.26, h.y1 + (p[1] - h.y1) * 1.26]; for (let j = 0; j < 6; j++) { const [p, q] = [c[j], c[j + 1]], [r, s] = [g(p), g(q)]; trim.quad(F.P(p[0], 0.05, p[1]), F.P(q[0], 0.05, q[1]), F.P(s[0], 0.05, s[1]), F.P(r[0], 0.05, r[1]), ...U, shade(LS, 1.04)); } F.box(trim, m - 0.13, m + 0.13, 0, 0.12, h.y1 + h.r - 0.02, h.y1 + h.r + 0.36, LS); } });
    if (gbs.fine && !gbs.lite) { // the joints of the ashlar: courses at the ground (on the front all over, with upright ones between them) (their spacing is a guess; tour.nd.edu shows the courses at the ground)
      const J = shade(LS, 0.62), G = gbs.fine, zones = main ? [[0, mid - 5.12], [mid + 5.12, L]] : [[0, L]], hits = (y0, y1) => holes.filter((h) => h.y0 < y1 && h.y1 + (h.r || 0) + (h.r ? 0.4 : 0) > y0).map((h) => { const e = h.r && y1 > h.y1 ? 0.36 : 0.02; return [h.a - e, h.b + e]; });
      for (let y = 0.1, i = 0; y < (main ? 13.6 : 3.5); y += y < 3.4 ? 0.6 : 0.9, i++) { const o = (y < 3.7 ? 0.12 : 0) + 0.004, step = y < 3.4 ? 0.6 : 0.9, H = hits(y - 0.01, y + 0.01), V = hits(y, y + step); if (Math.abs(y - 3.75) < 0.2 || Math.abs(y - 10.67) < 0.2) continue;
        for (const [a, c] of zones) { let s = a; for (const [p, q] of H.filter((h) => h[1] > a && h[0] < c)) { if (p > s) F.flat(G, s, p, y - 0.006, y + 0.006, o, J); s = Math.max(s, q); } if (c > s) F.flat(G, s, c, y - 0.006, y + 0.006, o, J); if (main) for (let x = a + 1.2 + (i % 2) * 1.2; x < c - 0.3; x += 2.4) if (!V.some((h) => x > h[0] - 0.02 && x < h[1] + 0.02) && !(y < 3.7 && y + step > 3.7)) F.flat(G, x - 0.006, x + 0.006, y, y + step, o, J); } } }
    const run = (o, lo, hi, col) => { for (const [a, c] of main ? [[0, mid - 5.1], [mid + 5.1, L]] : [[0, L]]) F.box(trim, a, c, 0, o, lo, hi, col); };
    run(0.2, 3.62, 3.85, LS); run(0.1, 10.55, 10.8, LS); run(0.14, 13.75, 13.95, LS); run(0.34, y1 - 0.32, y1 - 0.06, LS); run(0.42, y1 - 0.06, y1 + 0.06, LS);
    if (main) portico(F, mid, gbs, LS);
  }
  { // the service court behind the hall: a curved wall of the same stone with two gate piers. Place and plan: Indiana imagery 2022; heights by their shadows there, about 4 and 5 m; no picture of it
    const base = baseOf(b), foot = (x, y) => TER.h(x, y) - base - 0.4;
    for (const l of COURT_WALL) for (let i = 0; i + 1 < l.length; i++) { const p = l[i], q = l[i + 1], y = Math.min(foot(...p), foot(...q)); for (const F of [new Face(p, q), new Face(q, p)]) { F.box(trim, -0.02, F.L + 0.02, 0, 0.24, y, 3.6, LS, false, false); F.box(trim, -0.02, F.L + 0.02, 0, 0.31, 3.6, 3.78, LS); F.box(trim, -0.02, F.L + 0.02, 0.2, 0.3, y, y + 0.85, shade(LS, 0.95), false, false); } }
    for (const [x, y] of COURT_PIER) { const c = Math.cos(b.ax), k = Math.sin(b.ax), f = foot(x, y), p = [x - 0.62 * c, y - 0.62 * k], q = [x + 0.62 * c, y + 0.62 * k]; for (const F of [new Face(p, q), new Face(q, p)]) { F.box(trim, 0, 1.24, 0, 0.62, f, 4.6, LS, false, false); F.box(trim, -0.08, 1.32, 0, 0.7, f, f + 0.95, shade(LS, 0.95), false, false); F.box(trim, -0.06, 1.3, 0, 0.68, 4.3, 4.42, LS); F.box(trim, -0.14, 1.38, 0, 0.76, 4.6, 4.86, LS); } } }
  { // the lantern over the stair hall: plain stone, no picture of its walls
    const c = [[-241, -175.2], [-222, -175.2], [-222, -158], [-241, -158]]; for (let i = 0; i < 4; i++) { const F = new Face(Pt(...c[i]), Pt(...c[(i + 1) % 4])); F.flat(trim, 0, F.L, 14, 16.3, 0, shade(LS, 0.9)); F.box(trim, 0, F.L, -0.1, 0.1, 16.2, 16.4, LS); } }
}

const COURT_WALL = [[[-247.28, -167.9], [-248.77, -168.01], [-250.37, -168.42], [-251.97, -169.33], [-253.57, -170.61], [-254.96, -172.11], [-255.92, -173.49], [-256.5, -174.99]], [[-256.35, -182.13], [-255.6, -183.73], [-254.53, -185.01], [-253.25, -186.14], [-251.55, -187.1], [-249.63, -187.72], [-247.92, -187.89], [-246.81, -187.85]]], COURT_PIER = [[-256.73, -175.73], [-256.47, -181.39]]; // plan metres
// Bond's stair: seventeen steps in three lengths, each between a pair of cheeks: [first, last step, half width, height of the cheek over its top step]
export const STAIR = { floor: 3.42, u: -217.4, v: -166.6, first: 3.5, tread: 0.52, n: 17, y0: 0.9, runs: [[0, 4, 6.55, 0.45], [5, 11, 8.25, 0.3], [12, 17, 9.7, 0.25]], out: (i) => STAIR.first + i * STAIR.tread, y: (i) => STAIR.floor - i * (STAIR.floor - STAIR.y0) / STAIR.n,
  at: (b) => { const P = turn(b.ax); return (s, o) => P(STAIR.u + o, STAIR.v + s); }, pit: (b) => { const Q = STAIR.at(b); return [Q(-12.5, -0.5), Q(12.5, -0.5), Q(12.5, 12.6), Q(-12.5, 12.6)]; }, // the lidar has the stair as a bank of earth: taken off again
  cheeks: () => STAIR.runs.flatMap(([a, c, w]) => [-1, 1].map((s) => [s * w, s * (w + 1.2), a ? STAIR.out(a - 1) : 0, STAIR.out(c) + 0.15])) };
// what a walker climbs: the stair of Bond Hall
export function eastGround(data) {
  const b = data.buildings.find((q) => q.id === BOND); const more = edgeGround(data); if (!b) return more; const uv = back(b.ax), Z = baseOf(b), S = STAIR, R = S.pit(b);
  return [...more, { level: null, x0: Math.min(...R.map((r) => r[0])), x1: Math.max(...R.map((r) => r[0])), y0: Math.min(...R.map((r) => r[1])), y1: Math.max(...R.map((r) => r[1])), h: (x, y) => {
    const [u, v] = uv(x, y), o = u - S.u, s = Math.abs(v - S.v), i = Math.max(0, Math.ceil((o - S.first) / S.tread)); if (i > S.n || o < -1.2 || s > S.runs.find((r) => i <= r[1])[2]) return null; return Z + S.y(i); } }];
}
// what stops him: the cheeks and the jambs of the portico
export function eastSolids(b) {
  if (b.id === DEBARTOLO) { const P = turn(b.ax); return [...BAYS.map(([v0, v1]) => [P(BAY, v0), P(202.6, v0), P(202.6, v1), P(BAY, v1)]), POINT.map((p) => P(...p)), ...SEATS.map(([x0, y0, x1, y1]) => [[x0 - 0.27, y0], [x1 - 0.27, y1], [x1 + 0.27, y1], [x0 + 0.27, y0]])]; }
  if (b.id === IRISH) { const P = turn(b.ax), uv = back(b.ax)(b.m[0][0], b.m[0][1]), [, , p, q, t] = b.m[0], hu = (t ? q : p) + 0.75, hv = (t ? p : q) + 0.75; return [[[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => P(uv[0] + i * hu, uv[1] + j * hv)), gateSolid]; } // its piers
  if (b.id !== BOND) return moreSolids(b) || edgeSolids(b) || (northEastSolids(b) || closeSolids(b))?.concat(northEastSolids(b) && closeSolids(b) || []) || hallSolids(b) || northMoreSolids(b);
  const Q = STAIR.at(b), box = (a, c, o0, o1) => [Q(a, o0), Q(a, o1), Q(c, o1), Q(c, o0)];
  return [...STAIR.cheeks().map((c) => Object.assign(box(...c), { low: true })), box(-5.1, -1.95, 0, 1.5), box(1.95, 5.1, 0, 1.5), ...[-3.25, 3.25].map((s) => box(s - 0.96, s + 0.96, 1.5, 2.58)), ...COURT_PIER.map(([x, y]) => [[x - 0.7, y - 0.7], [x + 0.7, y - 0.7], [x + 0.7, y + 0.7], [x - 0.7, y + 0.7]]), ...COURT_WALL.flatMap((l) => l.slice(1).map((q, i) => { const p = l[i], d = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [-(q[1] - p[1]) / d * 0.3, (q[0] - p[0]) / d * 0.3]; return [[p[0] - n[0], p[1] - n[1]], [q[0] - n[0], q[1] - n[1]], [q[0] + n[0], q[1] + n[1]], [p[0] + n[0], p[1] + n[1]]]; }))];
}
export const eastBite = (b) => { if (b.id !== BOND) return edgeBite(b); const Q = STAIR.at(b); return [Q(-1.95, 0), Q(-1.95, -0.9), Q(1.95, -0.9), Q(1.95, 0)]; }; // the recess before the door

function portico(F, m, gbs, LS) {
  const { trim } = gbs, FLOOR = STAIR.floor, o1 = 1.5, half = 5.1, OAK = [0.33, 0.10, 0.04], FR = [0.13, 0.045, 0.03], GRANITE = [0.36, 0.235, 0.20], arch = { a: m - 1.95, b: m + 1.95, y0: FLOOR, y1: 10.95, r: 1.95 };
  // the block that stands forward, with its deep arched recess; entablature, attic
  F.wall(trim, m - half, m + half, -1.5, 14.7, [{ ...arch, a: m - 1.95, b: m + 1.95 }], o1, LS);
  for (const s of [-1, 1]) { const x = m + s * half, q = [F.P(x, 0, -1.5), F.P(x, o1, -1.5), F.P(x, o1, 14.7), F.P(x, 0, 14.7)]; trim.quad(...(s < 0 ? q : [q[1], q[0], q[3], q[2]]), ...U, LS); }
  const deep = -0.9, c = arc(arch, 12), q = (...p) => trim.quad(...p, ...U, shade(LS, 0.92));
  q(F.P(arch.a, o1, FLOOR), F.P(arch.a, deep, FLOOR), F.P(arch.a, deep, arch.y1), F.P(arch.a, o1, arch.y1)); q(F.P(arch.b, deep, FLOOR), F.P(arch.b, o1, FLOOR), F.P(arch.b, o1, arch.y1), F.P(arch.b, deep, arch.y1));
  for (let i = 0; i < 12; i++) { const [a, d] = [c[i], c[i + 1]]; q(F.P(a[0], deep, a[1]), F.P(d[0], deep, d[1]), F.P(d[0], o1, d[1]), F.P(a[0], o1, a[1])); const g = (p, k) => [m + (p[0] - m) * k, arch.y1 + (p[1] - arch.y1) * k]; for (const [k0, k1, o] of [[1, 1.16, 0.10], [1.16, 1.32, 0.17], [1.32, 1.4, 0.24]]) { const v = [g(a, k0), g(d, k0), g(d, k1), g(a, k1)]; trim.quad(...v.map((p) => F.P(p[0], o1 + o, p[1])), ...U, shade(LS, 1.03)); } }
  F.box(trim, m - 0.22, m + 0.22, o1, o1 + 0.4, arch.y1 + arch.r - 0.05, arch.y1 + arch.r + 0.75, LS); // keystone
  // back of the recess: lunette, architrave, the oak doors with a light over them
  const lun = { a: m - 1.35, b: m + 1.35, y0: 10.95, y1: 11.0, r: 1.35 }, door = { a: m - 1.1, b: m + 1.1, y0: FLOOR, y1: 8.6 };
  F.wall(trim, arch.a, arch.b, FLOOR, 13, [lun, door], deep, LS); F.fill(gbs, lun, deep, { z: 0.2, frame: FR, t: 0.08, nx: [0.33, 0.67], sill: null }); F.box(trim, m - 1.7, m + 1.7, deep, deep + 0.3, 9.1, 9.35, LS); for (const s of [-1, 1]) F.box(trim, m + s * 1.32 - 0.2, m + s * 1.32 + 0.2, deep, deep + 0.12, FLOOR, 8.95, LS);
  F.fill(gbs, { ...door, y0: 6.75 }, deep, { z: 0.25, frame: FR, t: 0.1, nx: [0.5], ny: [7.7], sill: null });
  F.flat(trim, door.a, door.b, FLOOR, 6.75, deep - 0.2, OAK); for (const s of [-1, 1]) for (const [lo, hi] of [[0.25, 1.05], [1.2, 1.95], [2.1, 3.0]]) F.box(trim, m + s * 0.55 - 0.36, m + s * 0.55 + 0.36, deep - 0.2, deep - 0.15, FLOOR + lo, FLOOR + hi, shade(OAK, 1.25)); F.flat(trim, m - 0.02, m + 0.02, FLOOR, 6.75, deep - 0.13, shade(OAK, 0.3)); F.box(trim, door.a, door.b, deep - 0.2, deep - 0.05, 6.65, 6.85, FR);
  { const P = (s, o) => F.P(s, o, FLOOR); trim.quad(P(arch.a, deep - 0.2), P(arch.a, o1), P(arch.b, o1), P(arch.b, deep - 0.2), ...U, shade(LS, 0.9)); }
  // four columns on plinths and what they carry
  for (const x of [-3.75, -2.75, 2.75, 3.75]) { const tube = (r0, y0, r1, y1, n = 10) => { const z = o1 + 0.62, p = (r, i) => { const t = i / n * 2 * Math.PI; return [Math.cos(t) * r, Math.sin(t) * r]; }; for (let i = 0; i < n; i++) { const a = p(r0, i), d = p(r0, i + 1), e = p(r1, i + 1), f = p(r1, i), v = [[a, y0], [d, y0], [e, y1], [f, y1]].map(([k, y]) => F.P(m + x + k[0], z + k[1], y)), nn = [a, d, e, f].map((k) => { const w = F.P(k[0], k[1], 0), w0 = F.P(0, 0, 0), l = Math.hypot(w[0] - w0[0], w[2] - w0[2]) || 1; return [(w[0] - w0[0]) / l, 0, (w[2] - w0[2]) / l]; }); trim.smooth([v[1], v[0], v[3], v[2]], [nn[1], nn[0], nn[3], nn[2]], LS); } };
    F.box(trim, m + x - 0.46, m + x + 0.46, o1 + 0.16, o1 + 1.08, FLOOR - 0.6, FLOOR + 0.22, LS); tube(0.42, FLOOR + 0.22, 0.42, FLOOR + 0.36); tube(0.36, FLOOR + 0.36, 0.31, 9.75); tube(0.31, 9.75, 0.42, 9.95); F.box(trim, m + x - 0.44, m + x + 0.44, o1 + 0.18, o1 + 1.06, 9.95, 10.1, LS); }
  for (const s of [-1, 1]) { const a = m + s * 3.25; F.box(trim, a - 1.1, a + 1.1, o1, o1 + 1.05, 10.1, 10.62, LS); F.box(trim, a - 1.22, a + 1.22, o1, o1 + 1.2, 10.62, 10.86, LS); }
  F.box(trim, m - half - 0.1, m + half + 0.1, 0, o1 + 0.12, 14.0, 14.45, LS); F.box(trim, m - half - 0.35, m + half + 0.35, 0, o1 + 0.42, 14.45, 14.75, LS); F.box(trim, m - half + 0.1, m + half - 0.1, -3.2, o1, 14.75, 16.0, LS); F.box(trim, m - half, m + half, -3.3, o1 + 0.12, 16.0, 16.2, LS);
  // seventeen granite steps, wider at each of the two breaks, between stepped cheeks with planters
  const S = STAIR, rise = S.y(0) - S.y(1);
  for (const [i0, i1, w, h] of S.runs) {
    for (let i = i1; i >= i0; i--) F.box(trim, m - w, m + w, i ? S.out(i - 1) - 0.1 : 0, S.out(i), S.y(i) - rise - 0.3, S.y(i), shade(GRANITE, 0.94 + (i * 7 % 5) * 0.03), false, false);
    for (const s of [-1, 1]) { const y = S.y(i0) + h, x = m + s * (w + 0.6); F.box(trim, x - 0.6, x + 0.6, i0 ? S.out(i0 - 1) : 0, S.out(i1) + 0.15, -1, y, LS, false, false);
      if (i0) { const a = S.out(i0 - 1); trim.face(F.P(x + 0.6, a, -1), F.P(x - 0.6, a, -1), F.P(x - 0.6, a, y), F.P(x + 0.6, a, y), LS); const g = s * (S.runs[i0 > 5 ? 1 : 0][2] + 1.2), e = s * w; if (Math.abs(g) < w) F.box(trim, m + Math.min(g, e), m + Math.max(g, e), a - 0.12, a, -1, S.y(i0), LS, false, false); }
      if (!i0) { const c = [x, S.out(i1) - 0.55], V = [0.20, 0.30, 0.26], ring = (r0, a, r1, d, k) => { for (let j = 0; j < 7; j++) { const [t0, t1] = [j, j + 1].map((e) => e / 7 * 6.2832), q = (r, t, yy) => F.P(c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r, yy); trim.quad(q(r0, t1, a), q(r0, t0, a), q(r1, t0, d), q(r1, t1, d), ...U, k); } }; ring(0.26, y, 0.12, y + 0.5, V); ring(0.12, y + 0.5, 0.08, y + 1.75, V); ring(0.08, y + 1.75, 0.2, y + 1.95, V); ring(0.13, y + 1.95, 0.23, y + 2.15, [0.75, 0.74, 0.7]); ring(0.23, y + 2.15, 0.17, y + 2.33, [0.75, 0.74, 0.7]); ring(0.17, y + 2.33, 0.01, y + 2.41, [0.75, 0.74, 0.7]); } // a bronze lamp on either upper cheek
      if (i0 === 12) { const n = 10, z = S.out(16), cyl = (r0, a, r1, d) => { for (let k = 0; k < n; k++) { const t0 = k / n * 6.2832, t1 = (k + 1) / n * 6.2832; trim.quad(F.P(x + Math.cos(t1) * r0, z + Math.sin(t1) * r0, a), F.P(x + Math.cos(t0) * r0, z + Math.sin(t0) * r0, a), F.P(x + Math.cos(t0) * r1, z + Math.sin(t0) * r1, d), F.P(x + Math.cos(t1) * r1, z + Math.sin(t1) * r1, d), ...U, LS); } }; cyl(0.22, y, 0.15, y + 0.11); cyl(0.15, y + 0.11, 0.34, y + 0.45); cyl(0.34, y + 0.45, 0.38, y + 0.52); cyl(0.38, y + 0.52, 0.04, y + 0.5); } }
  }
}
