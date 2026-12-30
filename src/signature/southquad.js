// Alumni and Dillon Halls, the Rockne Memorial, South Dining Hall and O'Shaughnessy Hall. Pages looked at (nothing of them is copied or shipped): tour.nd.edu/locations: alumni-hall, dillon-hall,
// knute-rockne-memorial-gymnasium, oshaughnessy-hall, south-quad; residentiallife.nd.edu: alumni-hall, dillon-hall; dining.nd.edu and experience.nd.edu: south-dining-hall; National Register nomination 78000053.
// Outlines, eaves and ridges: lidar 2017 read on a one metre grid. Assumed: every side no picture shows, depths, all that is smaller than about half a metre.
import { nameOn } from './names.js';
import { cage } from './hardware.js';
import { layBoxes } from './massing.js';
import { reworker } from './easthalls.js';
import { W } from '../geo.js';
import { baseOf } from '../terrain.js';
import { Face, turn, shade, arc, prism, octagon, merlons, stoneBay, pane, portal, win, glaze, band, LIME, LIME_D, U, B } from './eastparts.js';

import { COYLE, GROJEAN, NEW_DOORS, NEW_DORM, NEW_HALLS, NEW_LEVEL, NEW_MASS, NEW_OPEN, NEW_STACK, NEW_WALKS, newBites } from './newhalls.js';
import { QUAD_HALLS, prepareQuadHalls, quadHallSolids } from './quadhalls.js';

export const ALUMNI = 76245857, DILLON = 16476186, ROCKNE = 76245829, SDH = 76245835, OSH = 198932577;
const SLATE = '6b7078', OAK = [0.17, 0.075, 0.035], RED = [0.23, 0.075, 0.03], MID = -194.2;                         // MID: middle of the dining hall's front
const look = (P, d, at, m, w) => { const a = m - w / 2, c = m + w / 2, f = (u0, v0, u1, v1) => new Face(P(u0, v0), P(u1, v1)); return d === 'E' ? f(at, a, at, c) : d === 'W' ? f(at, c, at, a) : d === 'S' ? f(a, at, c, at) : f(c, at, a, at); };

// ---- masses. A wing: [u0, u1, v0, v1, eave, roof 0 flat 1 gabled 2 hipped, rise, ridge along 'u' or 'v', height of a flat deck, sides that are not walls here]
const STEEP = 9.8; // rise the great roofs would have if they were not cut off flat at 16.3 m
const MASS = {
  [ALUMNI]: [
    [-29.8, -17.1, -400, -356, 10, 2, STEEP, 'v', 16.3], [-64, -16.5, -406.3, -394, 10, 2, STEEP, 'u', 16.3], [-61.7, -53.3, -422.2, -400.6, 9.6, 1, 5.5, 'v'],
    [-41.5, -19.5, -362, -350.2, 10, 2, 8.8, 'u', 16.3], [-24, -14.4, -365.2, -356.8, 10.2, 1, 6, 'u'], [-62.5, -40, -358.8, -350.2, 9.6, 1, 5.5, 'u'],
    [-27.3, -17.2, -358, -349.9, 10, 1, 6.2, 'v'], [-26.6, -19.2, -352, -347.2, 9.2, 1, 4.6, 'v'], [-68.5, -62.5, -363.7, -349.5, 3.7, 0], [-62.5, -41.5, -361.6, -358.8, 3.7, 0], [-21.3, -12.4, -408, -396.6, 18.2, 0, 0, 'u', 0, 'NESW'],
    [-65.2, -58, -405.1, -396.2, 10, 1, 6.2, 'u']],
  [DILLON]: [
    [-117.2, -103.9, -400, -357, 10, 2, STEEP, 'v', 16.4], [-148, -83.6, -407.5, -394.2, 10, 2, STEEP, 'u', 16.4], [-148, -139.4, -423, -400.8, 9.6, 1, 5.5, 'v'], [-95.2, -86.8, -424.2, -400.8, 9.6, 1, 5.6, 'v'],
    [-146, -104, -363.8, -351.4, 10, 2, 9, 'u', 16.4], [-153.8, -145, -363.4, -355.2, 8.7, 1, 5.6, 'u'], [-144.2, -135.2, -357.6, -350.9, 10, 1, 6.4, 'v'], [-144.2, -135.2, -364.6, -357.6, 10, 1, 6.4, 'v'],
    [-113.5, -105.1, -357, -348.3, 10, 1, 6.3, 'v'], [-104.5, -90, -358.9, -350.2, 9.6, 1, 5.6, 'u'], [-90, -85.7, -358, -351.2, 8.7, 1, 4.4, 'u'], [-89.6, -82.5, -365.2, -357, 3.8, 0], [-104, -89.6, -362.9, -358.9, 3.6, 0],
    [-88, -83.8, -405.3, -396.4, 10, 1, 6.2, 'u']],
  [ROCKNE]: [[-394.6, -383.4, -342.3, -285.7, 12.9, 0], [-384, -379.8, -318.8, -309.2, 14.9, 0], [-438.6, -397.5, -326.3, -301.8, 16.4, 0], [-438.6, -394, -321.7, -306.3, 17.5, 0], [-436, -394.6, -338.5, -289.7, 7.4, 0], [-446, -436, -338.5, -290.5, 3.4, 0]],
  [OSH]: [[267.6, 285.1, -347.3, -244.3, 10.8, 1, 11.2, 'v', 16.5], [266.2, 272.5, -285.3, -277.3, 10.8, 1, 4.9, 'u'], [273.8, 284, -245, -236.8, 10.8, 1, 6, 'v'], [285.6, 316.3, -343.2, -327.2, 8.4, 2, 7.6, 'u', 11.8], [244.5, 266, -342.2, -332.7, 8.8, 1, 4.7, 'u'], [264.3, 275.4, -342.5, -329.2, 23.2, 0, 0, 'u', 0, 'NW'], [247.8, 269.2, -377.6, -342, 5.6, 2, 11.8, 'v', 8.4]],
};
// gabled dormers standing in the eaves or on the slope, chimneys on the ridges: [wing, along from its middle, across (+ north or west), width, top] and [wing, along, across, w, d, top]
const DORM = {
  [ALUMNI]: [...[-6.2, -9, -11.8].map((l) => [5, l + 3, 4.05, 1.9, 12.7]), [3, -5.6, 3.9, 1.5, 14.7], ...[-14, -7, 0].flatMap((l) => [[0, l, -4.3, 1.5, 14.9], [0, l, 4.3, 1.5, 14.9]]), ...[-14, -5, 4].flatMap((l) => [[1, l, 4.3, 1.5, 14.9], [1, l, -4.3, 1.5, 14.9]])],
  [DILLON]: [[4, -4, 4.1, 1.5, 14.6], [4, 5, 4.1, 1.5, 14.6], ...[-12, -4, 4].flatMap((l) => [[0, l, -4.3, 1.5, 14.9], [0, l, 4.3, 1.5, 14.9]]), ...[-16, -6, 4, 14].flatMap((l) => [[1, l, 4.3, 1.5, 14.9], [1, l, -4.3, 1.5, 14.9]])],
};
const STACK = { [ALUMNI]: [[3, -10.6, -1.4, 1.5, 1.1, 20.2], [1, -12.65, -4.85, 1.4, 1, 19.6]], [DILLON]: [[4, 18, -1.2, 1.4, 1, 19.6], [7, -2.5, 0.8, 1.4, 1, 19.4], [0, -13.3, 5.35, 1.6, 1.2, 20.1], [1, -23.4, -2.35, 1.4, 1, 19.6], [1, 31.2, -0.75, 1.4, 1, 18.4]] };
// entrances: [u, v, looks, main]
const DOORS = { [ALUMNI]: [[-22.9, -347.2, 'N', 0], [-29.6, -380, 'W', 0], [-57.5, -422.2, 'S', 0]], [DILLON]: [[-109.3, -348.3, 'N', 0], [-117.2, -381, 'W', 0], [-86.8, -418, 'E', 0], [-148, -404, 'W', 0]], [OSH]: [[285.1, -316.7, 'E', 0]] };
// windows cut where the photographs have them, instead of the bays of the kit: [looks, line, middle, [[from the middle, width, sill, head, lights, transoms]]]
const row = (y0, y1, ss, w, n, ny) => ss.map((s) => [s, w, y0, y1, n, ny || [(y0 + y1) / 2]]);
const OPEN = {
  [ALUMNI]: [['N', -347.2, -22.9, []], ['E', -14.4, -361, []], ['S', -422.2, -57.5, row(4.2, 6.1, [-2.2, 2.2], 1.7, 2).concat(row(7.4, 9.1, [-2.2, 2.2], 1.7, 2))]],
  [DILLON]: [['N', -350.2, -97.25, [...row(0.95, 3.1, [5.2], 3, 3, []), ...row(1.1, 3.1, [1.6, -2, -5.4], 1.9, 2, []), ...row(4.4, 6.2, [5.2, 1.6, -2, -5.4], 1.9, 2, []), ...row(7.5, 9.3, [5.2, 1.6, -2, -5.4], 1.9, 2, [])]], ['E', -105.1, -349.25, row(4.3, 6.1, [0], 0.8, 1).concat(row(7.5, 9.3, [0], 0.8, 1))], ['N', -348.3, -109.3, [...row(4.3, 6.1, [-2.75, 2.75], 0.75, 1), ...row(7.5, 9.3, [-2.75, 2.75], 0.75, 1), ...row(1.1, 2.9, [-3.1, 3.1], 0.75, 1)]], ['N', -350.9, -139.7, [...row(1.1, 3.4, [0], 3.6, 4, [2.6]), ...row(4.4, 6.2, [-2.2, 2.2], 1.7, 2), ...row(7.5, 9.3, [-2.2, 2.2], 1.7, 2)]]],
};
const BLANK = { [ROCKNE]: (z0) => z0 > 5 };

Object.assign(MASS, NEW_MASS); Object.assign(DORM, NEW_DORM); Object.assign(STACK, NEW_STACK); Object.assign(DOORS, NEW_DOORS); Object.assign(OPEN, NEW_OPEN);
const cutWalls = (wings) => { // the four sides of every wing less what stands inside its neighbours
  const out = []; wings.forEach((a, i) => { for (const d of 'NESW') {
    if ((a[9] || '').includes(d)) continue; const ns = d === 'N' || d === 'S', at = d === 'N' ? a[3] : d === 'S' ? a[2] : d === 'E' ? a[1] : a[0], s0 = ns ? a[0] : a[2], s1 = ns ? a[1] : a[3], gab = a[5] === 1 && (a[7] === 'v') === ns ? a[6] : 0, hide = [];
    wings.forEach((c, j) => { if (j === i) return; const lo = ns ? c[2] : c[0], hi = ns ? c[3] : c[1], p = Math.max(s0, ns ? c[0] : c[2]), q = Math.min(s1, ns ? c[1] : c[3]); if (at > lo + 0.02 && at < hi - 0.02 && q - p > 0.02) hide.push([p, q, c[4] + (c[5] ? 0 : 0.5)]); });
    const xs = [...new Set([s0, s1, ...hide.flatMap((h) => h.slice(0, 2))])].sort((x, y) => x - y), seg = [];
    for (let k = 0; k + 1 < xs.length; k++) { const m = (xs[k] + xs[k + 1]) / 2, z = Math.max(-1, ...hide.filter((h) => h[0] < m && h[1] > m).map((h) => h[2])); if (xs[k + 1] - xs[k] < 0.05) continue; const l = seg[seg.length - 1]; if (l && l[2] === z) l[1] = xs[k + 1]; else seg.push([xs[k], xs[k + 1], z]); }
    for (const [p, q, z] of seg) if (z < a[4] - 0.4) out.push([d, at, p, q, z, a[4]]); if (gab && seg.some((s) => s[2] < a[4] + gab * 0.6)) out.push([d, at, s0, s1, a[4], a[4], gab]);
  } }); return out;
};

// the shared builders, with every strip and small piece of stone turned over to what is drawn within 120 m only
export function light(gbs) {
  const T = gbs.trim, D = gbs.detail; if (!D || T.light) return gbs; const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), cr = (a, b, c, e) => { const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [e[0] - b[0], e[1] - b[1], e[2] - b[2]]; return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; };
  const four = (a, b, c, e) => { const A = cr(a, b, c, e), L = Math.max(d(a, b), d(b, c), d(c, e), d(e, a)); return A < 0.6 || A / L < 0.3 ? D : T; }, three = (a, b, c) => (Math.max(d(a, b), d(b, c), d(c, a)) < 1.2 ? D : T);
  return { ...gbs, trim: { light: true, quad: (...q) => four(...q).quad(...q), face: (...q) => four(...q).face(...q), tri: (...q) => three(...q).tri(...q), smooth: (...q) => T.smooth(...q) } };
}
// rain pipes no nearer to each other than so many metres
const sparse = (gap, never) => { const kept = []; return (p) => { if (never?.(p)) return true; if (kept.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.05)) return false; if (kept.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < gap)) return true; kept.push(p); return false; }; };

export function prepareSouthQuad(data) {
  for (const b of data.buildings) {
    const wings = MASS[b.id]; if (!wings || !b.w) continue; const P = turn(b.ax), F = (d, at, s0, s1) => { const f = look(P, d, at, (s0 + s1) / 2, s1 - s0); return [...f.xy(0), ...f.xy(f.L)]; };
    b.m = wings.map(([u0, u1, v0, v1, e, k, r = 0, al = 'u', cap = 0]) => { const t = al === 'v'; return [...P((u0 + u1) / 2, (v0 + v1) / 2), (t ? v1 - v0 : u1 - u0) / 2, (t ? u1 - u0 : v1 - v0) / 2, t ? 1 : 0, e, k, r, cap, k ? SLATE : '6a6e72']; });
    b.w = cutWalls(wings).map(([d, at, p, q, z0, z1, gab = 0]) => [...F(d, at, p, q), z0, z1, gab]); b.rs = ''; b.src = 'photo'; if (b.id === ALUMNI || b.id === DILLON) b.fascia = [0.15, 0.27, 0.22]; /* green copper gutters */ if (NEW_LEVEL[b.id]) { b.uphill = true; b.g = NEW_LEVEL[b.id]; for (const w of b.w) if (w[4] < 0) w[4] = -3; } b.lv = 3; b.sq = true; if (b.id === OSH) for (const w of b.w) if (w[6] > 9) w[6] = 0; // these two ends are drawn below: the roof has a flat strip on top
    b.rf = [...(DORM[b.id] || []).map(([i, l, c, w, top]) => [1, i, l, c, w, top]), ...(STACK[b.id] || []).map(([i, l, c, w, d, top]) => [2, i, l, c, w, d, top])];
    if (data.doors && DOORS[b.id]) { data.doors = data.doors.filter((d) => d[5] !== b.id); for (const [u, v, d, main] of DOORS[b.id]) { const f = look(P, d, d === 'N' || d === 'S' ? v : u, d === 'N' || d === 'S' ? u : v, 2); const q = [...f.xy(1), ...f.n, main, b.id]; if (b.id === ALUMNI && d === 'N') { q.kit = 'gothic'; q.broad = 1.55; } /* two leaves under one arch, near two metres (its page at tour.nd.edu) */ data.doors.push(q); } }
    b.cuts = (OPEN[b.id] || []).map(([d, at, m, ws]) => ({ F: look(P, d, at, m, 20), hs: ws.map(([s, w, y0, y1, n, ny]) => win(10 + s, w, y0, y1, { n, ny, lead: b.id === ALUMNI || b.id === DILLON })) }));
    if (b.id === ROCKNE) rockneCuts(P, b);
    if (NEW_WALKS[b.id]) data.roads?.push({ t: 'footway', f: 1, w: 2.6, br: 0, n: '', p: NEW_WALKS[b.id].map((q) => P(...q)) });
    b.lean = light; b.pipes = sparse(b.id === DILLON ? 26 : b.id === ALUMNI ? 32 : 20, b.id === OSH ? (p) => { const [u, v] = turn(-b.ax)(p[0], p[1]); return u < 269 && Math.abs(v + 281.3) < 4.2; } : null);
    const blank = BLANK[b.id]; b.plan = (r) => {
      const at = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], L = Math.hypot(r[2] - r[0], r[3] - r[1]), d = [(r[2] - r[0]) / L, (r[3] - r[1]) / L];
      const c = b.cuts.find(({ F }) => F.d[0] * d[0] + F.d[1] * d[1] > 0.99 && Math.abs((at[0] - F.p[0]) * F.n[0] + (at[1] - F.p[1]) * F.n[1]) < 0.15 && Math.abs((at[0] - F.p[0]) * F.d[0] + (at[1] - F.p[1]) * F.d[1] - F.L / 2) < F.L / 2 && L < F.L + 1);
      if (c) { if (c.own) return 'own'; const s0 = (r[0] - c.F.p[0]) * d[0] + (r[1] - c.F.p[1]) * d[1]; return { win: [], holes: c.hs.map((h) => [h.a - s0, h.y0, h.b - s0, h.y1]) }; }
      return blank?.(r[4]) ? { win: [] } : null;
    };
  }
  dining(data); prepareQuadHalls(data, light);
}

// ---- parts
// a stone oriel on a corbel, three sides of a flat octagon: rows of lights, a carved panel between two of them, a pierced parapet
// (the page of dillon-hall at residentiallife.nd.edu: plain shields under little arches between the rows, leaf work in square panels in the parapet, a moulded foot; every carving here is our own and blank)
const SHIELD = [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.02], [0.32, -0.36], [0, -0.55], [-0.32, -0.36], [-0.5, -0.02]];
export function shield(f, G, s, y, h, o) { const c = SHIELD.map(([a, b]) => [s + a * h * 0.82, y + b * h]), n = c.length, bv = 0.12; for (let i = 0; i < n; i++) { const p = c[i], q = c[(i + 1) % n], a = [p[0] + (s - p[0]) * bv, p[1] + (y - p[1]) * bv], e = [q[0] + (s - q[0]) * bv, q[1] + (y - q[1]) * bv]; G.quad(f.P(...[a[0], o + 0.05, a[1]]), f.P(e[0], o + 0.05, e[1]), f.P(q[0], o, q[1]), f.P(p[0], o, p[1]), ...U, LIME_D); G.tri(f.P(s, o + 0.055, y), f.P(e[0], o + 0.05, e[1]), f.P(a[0], o + 0.05, a[1]), ...U.slice(0, 3), LIME); } }
export function leaf(f, G, s, y, r, o) { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.39, w = 0.3, R = r * (i % 2 ? 0.92 : 1.0), at = (t, k, z) => f.P(s + Math.cos(t) * k, o + z, y + Math.sin(t) * k), tip = at(a, R, 0.0), mid = at(a, R * 0.55, 0.06), hub = at(a, r * 0.12, 0.02), L = at(a + w * 1.5, R * 0.6, 0), Q = at(a - w * 1.5, R * 0.6, 0); G.quad(hub, Q, tip, mid, ...U, LIME); G.quad(hub, mid, tip, L, ...U, LIME); } }
function oriel(P, gbs, d, at, m, { w = 3, deep = 0.95, y0, y1, rows, front = 2, corbel = 1.1 }) {
  const T = gbs.trim, G = gbs.fine || T, F = look(P, d, at, m, w + 2), c = F.L / 2, h = w / 2, k = deep, pts = [[c - h, 0], [c - h + k, k], [c + h - k, k], [c + h, 0]], q = (p, y, g = 1) => F.P(c + (p[0] - c) * g, p[1] * g, y);
  for (let i = 0; i < 3; i++) {
    const a = pts[i], b = pts[i + 1], f = new Face(F.xy(...a), F.xy(...b)), n = i === 1 ? front : 1, hs = rows.map(([s, e]) => win(f.L / 2, f.L - 0.34, s, e, { n, lead: 1, ring: 0, z: 0.16, ny: e - s > 1.9 ? [e - 0.55] : [] }));
    f.wall(T, 0, f.L, y0, y1, hs, 0, LIME, false); for (const x of hs) glaze(f, gbs, x, 0);
    for (const y of [y0 - 0.02, y1 - 0.12, ...rows.map((r) => r[1] + 0.1)]) f.box(T, -0.04, f.L + 0.04, 0, 0.07, y, y + 0.12, LIME);
    f.box(T, 0, f.L, -0.14, 0.02, y1, y1 + 0.55, LIME); for (let j = 0, N = Math.max(1, Math.round(f.L / 0.6)); j < N; j++) { const s = f.L * (j + 0.5) / N; f.flat(G, s - 0.2, s + 0.2, y1 + 0.08, y1 + 0.48, 0.024, LIME_D); leaf(f, G, s, y1 + 0.28, 0.2, 0.026); } // panels of the parapet
    f.box(G, -0.05, f.L + 0.05, 0, 0.08, y1 + 0.52, y1 + 0.6, LIME);
    for (let r = 0; r + 1 < rows.length; r++) for (let j = 0; j < n; j++) { const s = f.L * (j + 0.5) / n, y = (rows[r][1] + rows[r + 1][0]) / 2 + 0.08, t = (rows[r + 1][0] - rows[r][1]) * 0.5 - 0.17; f.flat(G, s - 0.33, s + 0.33, y - t, y + t, 0.022, LIME_D); shield(f, G, s, y - 0.06, Math.min(0.62, t * 1.35), 0.024); for (const e of [-1, 1]) { const p = [[e * 0.33, t], [e * 0.33, t - 0.26], [e * 0.2, t - 0.12], [0, t]].map(([a, b]) => f.P(s + a, 0.05, y + b)); G.quad(...(e < 0 ? p : p.reverse()), ...U, LIME); } }
    // the foot: two rolls and a hollow, then it runs down to a point
    const PR = [[0, 1], [0, 1.05], [0.08, 1.05], [0.12, 0.98], [0.2, 0.96], [0.24, 0.9], [0.32, 0.88], [corbel * 0.5, 0.66], [corbel * 0.75, 0.36], [corbel, 0.1]]; for (let j = 0; j + 1 < PR.length; j++) { const [h0, g0] = PR[j], [h1, g1] = PR[j + 1]; T.quad(q(a, y0 - h1, g1), q(b, y0 - h1, g1), q(b, y0 - h0, g0), q(a, y0 - h0, g0), ...U, j === 3 || j === 5 || j > 7 ? LIME_D : LIME); }
  }
  T.quad(q(pts[0], y1 + 0.4), q(pts[1], y1 + 0.4), q(pts[2], y1 + 0.4), q(pts[3], y1 + 0.4), ...U, LIME_D);
}
// a leader of brown copper under a green hopper; a foot of dressed stone with a splayed top
function pipe(F, gbs, s, y) { const G = gbs.fine || gbs.trim, BROWN = [0.115, 0.08, 0.065], GREEN = [0.15, 0.27, 0.22]; F.box(G, s - 0.055, s + 0.055, 0.05, 0.16, 0.1, y - 0.5, BROWN); F.box(G, s - 0.16, s + 0.16, 0.02, 0.27, y - 0.5, y - 0.12, GREEN); F.box(G, s - 0.2, s + 0.2, 0.0, 0.31, y - 0.12, y, GREEN); F.box(G, s - 0.1, s + 0.1, 0.03, 0.2, y - 0.68, y - 0.5, GREEN); for (let k = 1.6; k < y - 1; k += 2.4) F.box(G, s - 0.09, s + 0.09, 0, 0.18, k, k + 0.09, BROWN); }
function foot(F, gbs, a, b, y = 0.62, o = 0.11) { const T = gbs.trim; F.flat(T, a, b, -1.4, y, o, LIME); T.quad(F.P(a, o, y), F.P(b, o, y), F.P(b, 0.0, y + 0.13), F.P(a, 0.0, y + 0.13), ...U, LIME); for (const [s, p, q] of [[a, 0, o], [b, o, 0]]) T.quad(F.P(s, p, -1.4), F.P(s, q, -1.4), F.P(s, q, y), F.P(s, p, y), ...U, LIME_D); }
// a brick stack that climbs a wall and leaves it over a stone weathering. s0..s1 on the face, out o
function breast(F, gbs, m, w, o, y1, w2, top, tint) {
  const T = gbs.trim, g = gbs.plain; F.box(g, m - w / 2, m + w / 2, 0, o, -1.4, y1, tint, true); F.box(T, m - w / 2 - 0.05, m + w / 2 + 0.05, 0, o + 0.06, 3.7, 3.9, LIME);
  const a = [m - w / 2, m + w / 2], b = [m - w2 / 2, m + w2 / 2], q = (s, z, y) => F.P(s, z, y), y2 = y1 + 0.9, o2 = o - 0.25, i = -0.75; T.quad(q(a[0], o, y1), q(a[1], o, y1), q(b[1], o2, y2), q(b[0], o2, y2), ...U, LIME); T.quad(q(a[1], o, y1), q(a[1], 0, y1), q(b[1], 0, y2), q(b[1], o2, y2), ...U, LIME); T.quad(q(a[0], 0, y1), q(a[0], o, y1), q(b[0], o2, y2), q(b[0], 0, y2), ...U, LIME);
  F.box(g, b[0], b[1], i, o2, y1 - 0.5, top - 1.5, tint, true); F.flat(g, b[0], b[1], y1, top - 1.5, i, tint, true); F.box(T, b[0] - 0.05, b[1] + 0.05, i - 0.05, o2 + 0.05, y2 + 1.6, y2 + 1.8, LIME);
  const c = F.xy(m, (i + o2) / 2), r = Math.min(w2, o2 - i) / 2; for (const [k, p, y, col, gb] of [[1.0, top - 1.5, top - 0.55, tint, g], [1.16, top - 0.55, top - 0.25, tint, g], [1.26, top - 0.25, top, LIME, T]]) { const O = octagon(...c, r * k * 1.08); O.forEach((e, j) => { const f = new Face(e, O[(j + 1) % 8]); f.flat(gb, 0, f.L, p, y, 0, col, gb === g); }); if (gb === T) for (let j = 1; j < 7; j++) T.tri(W(O[0], y), W(O[j], y), W(O[j + 1], y), ...U.slice(0, 3), LIME_D); }
}
const bands = (F, gbs, m, h, e, r, ys) => { for (const y of ys) { const k = y > e ? h * (1 - (y - e) / r) : h; F.flat(gbs.trim, m - k + 0.02, m + k - 0.02, y, y + 0.32, 0.012, LIME); } }; // pale stone courses across a gable
const lamp = (F, gbs, s, y) => { F.box(gbs.trim, s - 0.09, s + 0.09, 0.08, 0.28, y, y + 0.42, [0.05, 0.045, 0.04]); };

const HALLS = {
  [ALUMNI](P, gbs, tint, b) {
    { const [x, y] = P(-22.9, -347.2), d = (b.portals || []).find((q) => q.kit === 'gothic' && Math.hypot(q.x - x, q.y - y) < 4.5); if (d) { // the north door: two leaves of light oak under one arch, a small pane in each (its page at tour.nd.edu), laid over the dark boards of the kit
      const k = d.hw / 1.25, F = new Face([d.x - d.t[0] * k, d.y - d.t[1] * k], [d.x + d.t[0] * k, d.y + d.t[1] * k]), T = gbs.trim, y0 = d.floor - baseOf(b) + 0.02, OAK = [0.42, 0.205, 0.075], z = 0.088, ys = 1.92, top = (s) => y0 + ys + 0.54 * Math.sqrt(Math.max(0, 1 - Math.abs(s) / 0.62));
      for (let i = 0; i < 12; i++) { const a = -0.61 + i * 1.22 / 12, c = a + 1.22 / 12, g = 0.004 / k, col = OAK.map((v) => v * [1, 0.92, 1.05, 0.96, 0.98, 1.06, 0.9, 1, 0.95, 1.04, 0.93, 1][i]), q = [[a + g, y0], [c - g, y0], [c - g, top(c - g)], [a + g, top(a + g)]]; T.quad(...q.map(([s, h]) => F.P((1 + s) * k, z, h)), ...q, col); }
      const at = (s) => (1 + s) * k; F.flat(T, at(0) - 0.006, at(0) + 0.006, y0, y0 + ys + 0.5, z + 0.002, [0.03, 0.015, 0.008]); F.flat(T, at(-0.61), at(0.61), y0 + ys - 0.03, y0 + ys + 0.02, z + 0.003, OAK.map((v) => v * 0.7)); for (const e of [-1, 1]) { F.flat(T, at(e * 0.32) - 0.09, at(e * 0.32) + 0.09, y0 + 1.25, y0 + 1.72, z + 0.003, [0.02, 0.022, 0.025]); F.box(T, at(0) + e * 0.06 - 0.012, at(0) + e * 0.06 + 0.012, z, z + 0.05, y0 + 0.9, y0 + 1.15, [0.12, 0.10, 0.07]); } } }
    const T = gbs.trim, N = look(P, 'N', -347.2, -22.9, 7.4), E = look(P, 'E', -14.4, -361, 8.4), up = look(P, 'N', -349.9, -22.7, 9.2), SG = look(P, 'S', -422.2, -57.5, 8.4);
    oriel(P, gbs, 'N', -347.2, -22.9, { w: 2.9, y0: 4.35, y1: 7.6, rows: [[5.5, 7.3]], corbel: 0.85 });
    // the porch gable as its two pages show it: no windows beside the oriel but a carved stone either side, a shield over the window, a tall stone foot, a stepped buttress on the east corner with the leader behind it
    { const G = gbs.fine || T; for (const s of [1.2, 6.2]) { N.box(G, s - 0.4, s + 0.4, 0, 0.04, 5.75, 6.95, LIME); N.flat(G, s - 0.32, s + 0.32, 5.84, 6.86, 0.045, LIME_D); shield(N, G, s, 6.36, 0.72, 0.05); } N.box(G, 3.42, 3.98, 0, 0.09, 10.6, 11.5, LIME); shield(N, G, 3.7, 11.05, 0.5, 0.095);
      foot(N, gbs, 0, 2.05, 0.95); foot(N, gbs, 5.35, 7.4, 0.95); pipe(look(P, 'N', -349.9, -18.4, 1.2), gbs, 0.62, 9.5);
      const S = look(P, 'E', -19.2, -347.75, 1.1); for (const [o, y0, y1] of [[0.62, -1.4, 3.6], [0.44, 3.6, 6.2], [0.26, 6.2, 8.2]]) { S.box(gbs.plain, 0, 1.1, 0, o, y0, y1, tint, true); const u = o - 0.18; T.quad(S.P(-0.03, o + 0.04, y1), S.P(1.13, o + 0.04, y1), S.P(1.13, u, y1 + 0.55), S.P(-0.03, u, y1 + 0.55), ...U, LIME); for (const [q, e] of [[-0.03, 0], [1.13, 1]]) { const p = [S.P(q, 0, y1), S.P(q, o + 0.04, y1), S.P(q, u, y1 + 0.55), S.P(q, 0, y1 + 0.55)]; T.quad(...(e ? p.reverse() : p), ...U, LIME); } S.box(T, -0.03, 1.13, 0, o + 0.04, y1 - 0.12, y1, LIME); } } glaze(N, gbs, win(3.7, 1.5, 8.7, 10.5, { n: 2 }), 0.02); bands(N, gbs, 3.7, 3.7, 9.2, 4.6, [11.3]); bands(up, gbs, 4.6, 4.6, 10, 6.2, [13.9]); pane(up, gbs, 4.6, 0.4, 14.4, 15.2, 0);
    // the east gable: a tall stone bay of three storeys, a window over it, the great chimney on its north side
    stoneBay(E, gbs, 4.2, 4, 0.7, 9.6, [[1.2, 3.4], [4.6, 6.4], [7.5, 9.1]], 4); pane(E, gbs, 4.2, 1.6, 11.3, 12.9, 0, 2); bands(E, gbs, 4.2, 4.2, 10.2, 6, [10.4, 14]);
    breast(look(P, 'N', -356.8, -16.4, 3.4), gbs, 1.7, 2, 0.9, 9.6, 1.5, 18, tint); // the top of the chimney: by eye against the gable beside it
    pane(SG, gbs, 4.2, 1.5, 10.6, 12.2, 0, 2); bands(SG, gbs, 4.2, 4.2, 9.6, 5.5, [9.7]); pane(look(P, 'W', -62.5, -354.5, 8.6), gbs, 4.3, 1.2, 10.6, 12, 0, 2);
    // the battlemented tower, a stair turret on one corner
    const t = [[-21.3, -408], [-12.4, -408], [-12.4, -396.6], [-21.3, -396.6]], ws = (i, L) => [1.3, 4.6, 7.9, 11.2].flatMap((y) => (i === 3 && y < 11 ? [] : [L / 2 - 1.9, L / 2 + 1.9].map((s) => win(s, 1.5, y, y + 1.9, { n: 2, flat: 1 })))).concat([L * 0.25, L * 0.75].map((s) => win(s, 0.55, 14.8, 16.4, { n: 1, ring: 0.14, flat: 1 })));
    prism(P, gbs, t, -1.4, 18.7, { tint, wins: ws, merlon: true, courses: [14, 17.9], roof: false }); prism(P, gbs, octagon(-12.9, -404.4, 1.35), -1.4, 20.2, { tint, merlon: false, courses: [14, 17.9], wins: (i) => (i < 3 || i > 6 ? [win(0.52, 0.3, 11, 12, { n: 1, ring: 0.08 })] : []) });
  },
  [DILLON](P, gbs, tint) {
    { const E = look(P, 'N', -350.2, -102.45, 3), D = gbs.fine || gbs.trim; for (let i = 0; i < 3; i++) { const h = { a: i + 0.05, b: i + 0.95, y0: 0.95, y1: 2.5, r: 0.5, pt: true }, c = arc(h, 8); for (let k = 0; k < 8; k++) D.quad(E.P(c[k][0], -0.12, c[k][1]), E.P(c[k + 1][0], -0.12, c[k + 1][1]), E.P(c[k + 1][0], -0.12, 3.1), E.P(c[k][0], -0.12, 3.1), ...U, LIME); }
      E.box(D, -0.45, 3.45, 0, 0.14, 3.42, 3.56, LIME); for (const s of [-0.45, 3.3]) E.box(D, s, s + 0.15, 0, 0.14, 2.9, 3.42, LIME); } // three pointed lights under a label, on the ground floor east of the porch
    const N = look(P, 'N', -348.3, -109.3, 8.6), G = look(P, 'N', -350.9, -139.7, 9);
    pipe(look(P, 'N', -350.2, -104.7, 0.8), gbs, 0.62, 9.45); // the leader in the corner beside the porch gable
    for (const [d, at, m, w] of [['N', -350.2, -97.55, 14.9], ['E', -105.1, -349.25, 1.9]]) foot(look(P, d, at, m, w), gbs, 0, w); foot(N, gbs, 0, 2.6); foot(N, gbs, 6, 8.6);
    oriel(P, gbs, 'N', -348.3, -109.3, { w: 3.6, deep: 1.05, y0: 3.95, y1: 9.75, rows: [[4.45, 6.3], [7.5, 9.35]], front: 2 }); pane(N, gbs, 4.3, 1.5, 11.5, 13.1, 0, 2); bands(N, gbs, 4.3, 4.3, 10, 6.3, [10.2, 14]);
    pane(G, gbs, 4.5, 1.5, 11.2, 12.9, 0, 2); bands(G, gbs, 4.5, 4.5, 10, 6.4, [14]); breast(look(P, 'N', -351.4, -134.25, 3), gbs, 1.5, 1.9, 0.8, 9.6, 1.4, 19.3, tint);
    for (const [d, at, m, w, e, r] of [['S', -423, -143.7, 8.6, 9.6, 5.5], ['S', -424.2, -91, 8.4, 9.6, 5.6], ['W', -153.8, -359.3, 8.2, 8.7, 5.6], ['S', -364.6, -139.7, 9, 10, 6.4], ['E', -83.8, -400.85, 8.9, 10, 6.2]]) { const F = look(P, d, at, m, w); pane(F, gbs, w / 2, 1.5, e + 1.1, e + 2.7, 0, 2); bands(F, gbs, w / 2, w / 2, e, r, [e + r * 0.62]); }
  },
  [ROCKNE]: rockne,
  [OSH](P, gbs, tint) {
    for (const [d, at] of [['N', -244.3], ['S', -347.3]]) { const E = look(P, d, at, 276.6, 18), g = gbs.plain, uv = (s, y) => [s / B, y / B], k = 4.58, q = [[0, 10.8], [18, 10.8], [18 - k, 16.5], [k, 16.5]]; g.quad(...q.map(([s, y]) => E.P(s, 0, y)), ...q.map((p) => uv(...p)), tint); }
    // the west door: a stone front with two flat-arched doorways, a lettered panel (left blank), leaded lights over it
    const T = gbs.trim, F = look(P, 'W', 266.2, -281.3, 8), m = 4, G = gbs.glass || gbs.units, IRON = [0.06, 0.063, 0.068];
    const hs = [-1.55, 1.55].map((s) => ({ a: m + s - 1.15, b: m + s + 1.15, y0: 0, y1: 2.55, r: 0.45 })); F.wall(T, m - 3.7, m + 3.7, -1, 4.95, hs, 0.35, LIME, false); F.box(T, m - 3.7, m - 3.68, 0, 0.35, -1, 4.95, LIME); F.box(T, m + 3.68, m + 3.7, 0, 0.35, -1, 4.95, LIME);
    const M = gbs.fine || T, hood = (h, o, d0, d1, t) => { const c = [d0, d1].map((d) => arc({ ...h, a: h.a - d, b: h.b + d, r: h.r + d })), q = (l, p, r, c0) => { for (let i = 0; i + 1 < l.length; i++) T.quad(F.P(l[i][0], p, l[i][1]), F.P(l[i + 1][0], p, l[i + 1][1]), F.P(l[i + 1][0], r, l[i + 1][1]), F.P(l[i][0], r, l[i][1]), ...U, c0); }; band(F, T, h, o + t, d0, d1, LIME); q(c[0], o, o + t, LIME_D); q(c[1], o + t, o, LIME); for (const [e, i] of [[-1, 0], [1, c[0].length - 1]]) F.box(T, ...[c[0][i][0], c[1][i][0]].sort((x, y) => x - y), o, o + t, h.y1 - 0.1, h.y1 + 0.02, LIME); };
    for (const h of hs) { // a moulding round each arch and a hood over it; dark leaves with one small light each and a single pull between them
      hollow(F, T, h, 0.35, 0.1, LIME_D); F.flat(T, h.a, h.b, 0, 3, 0.12, IRON); band(F, T, h, 0.39, 0.03, 0.13, LIME); hood(h, 0.35, 0.17, 0.3, 0.13); const c = (h.a + h.b) / 2; F.flat(M, c - 0.03, c + 0.03, 0, 3, 0.135, shade(IRON, 0.35)); F.box(M, h.a, h.b, 0.12, 0.16, 0.03, 0.08, [0.4, 0.4, 0.39]);
      for (const s of [-0.57, 0.57]) { F.box(M, c + s - 0.28, c + s + 0.28, 0.12, 0.15, 1.66, 2.4, shade(IRON, 0.4)); F.flat(G, c + s - 0.22, c + s + 0.22, 1.72, 2.34, 0.155, [1, 1, 1]); } F.box(M, c + 0.05, c + 0.13, 0.12, 0.14, 1.0, 1.55, [0.36, 0.36, 0.35]); F.box(M, c + 0.07, c + 0.11, 0.17, 0.19, 1.06, 1.36, [0.4, 0.4, 0.39]); }
    F.box(T, m - 3.05, m + 3.05, 0.35, 0.44, 3.38, 3.5, LIME); F.box(T, m - 3.05, m + 3.05, 0.35, 0.4, 3.5, 3.58, LIME_D); F.box(T, m - 2.45, m + 2.45, 0.35, 0.38, 3.66, 4.6, LIME); F.flat(T, m - 2.38, m + 2.38, 3.73, 4.53, 0.385, LIME_D); // the name in raised stone on its panel, in the campus' own capitals: the page shows an uncial
    for (const [w, H, W, y] of [["O'Shaughnessy Hall", 0.27, 4.1, 4.18], ['Liberal and Fine Arts', 0.2, 3.7, 3.83]]) nameOn(gbs.fine || T, F, w, m, y, 0.386, LIME, { H, W });
    F.box(T, m - 3.1, m + 3.1, 0.3, 0.66, 4.8, 4.95, LIME); F.box(T, m - 3.0, m + 3.0, 0.3, 0.5, 4.68, 4.8, LIME); for (const e of [-1, 1]) { const s = m + e * 2.95; F.box(T, s - 0.08, s + 0.08, 0.35, 0.5, 4.05, 4.7, LIME); F.box(T, s - 0.16, s + 0.16, 0.35, 0.58, 3.85, 4.07, LIME); F.box(T, s - 0.11, s + 0.11, 0.35, 0.5, 3.7, 3.85, LIME_D); } // the moulding turns down at the ends on small blocks
    for (const s of [m - 3.32, m + 3.32]) { cage(F, gbs, s, 0.62, 2.72, { w: 0.12, h: 0.44, top: 3.35 }); F.box(M, s - 0.015, s + 0.015, 0.35, 0.64, 3.33, 3.36, [0.04, 0.04, 0.04]); F.box(M, s - 0.05, s + 0.05, 0.35, 0.38, 2.9, 3.4, [0.04, 0.04, 0.04]); }
    { const h = win(m, 4.8, 5.3, 9.3, {}), w = 1.6; F.wall(T, m - 3.1, m + 3.1, 4.95, 9.9, [h], 0.42, LIME, false); hollow(F, T, h, 0.42, 0.06, LIME_D); F.flat(G, h.a, h.b, h.y0, h.y1, 0.17, [1, 1, 1]); // three lights with stone posts between them, leads in the glass
      for (const s of [h.a + w, h.a + 2 * w]) { F.box(T, s - 0.17, s + 0.17, 0.08, 0.22, h.y0, h.y1, LIME_D, false, false); F.box(T, s - 0.08, s + 0.08, 0.22, 0.34, h.y0, h.y1, LIME, false, false); } T.quad(F.P(h.a, 0.46, h.y0 - 0.05), F.P(h.b, 0.46, h.y0 - 0.05), F.P(h.b, 0.08, h.y0 + 0.22), F.P(h.a, 0.08, h.y0 + 0.22), ...U, LIME); F.box(T, h.a, h.b, 0.08, 0.28, 7.5, 7.68, LIME, false, true);
      for (let i = 0; i < 3; i++) { const a = h.a + i * w + (i ? 0.17 : 0), b = h.a + (i + 1) * w - (i < 2 ? 0.17 : 0); for (const [p, q] of [[a, a + 0.07], [b - 0.07, b]]) F.flat(M, p, q, h.y0 + 0.2, h.y1, 0.195, [0.13, 0.1, 0.07]); for (const s of [a + (b - a) / 3, a + (b - a) * 2 / 3]) F.flat(M, s - 0.012, s + 0.012, h.y0 + 0.2, h.y1, 0.185, [0.05, 0.05, 0.05]); for (let y = 5.9; y < 9.2; y += 0.55) if (Math.abs(y - 7.6) > 0.15) F.flat(M, a, b, y - 0.012, y + 0.012, 0.185, [0.05, 0.05, 0.05]); } }
    const t = [[264.3, -342.5], [275.4, -342.5], [275.4, -329.2], [264.3, -329.2]]; prism(P, gbs, t, -1.4, 23.8, { tint, merlon: true, courses: [16.9, 22.2], roof: false, skip: [0, 1], wins: (i, L) => [5, 8.6, 12.2, 18].flatMap((y) => [-3.6, 0, 3.6].map((s) => win(L / 2 + s, 1.7, y, y + 2.1, { n: 2 }))) });
    prism(P, gbs, t, 10, 23.8, { tint, merlon: true, courses: [16.9, 22.2], skip: [2, 3], wins: (i, L) => [18].flatMap((y) => [-3.6, 0, 3.6].map((s) => win(L / 2 + s, 1.7, y, y + 2.1, { n: 2 }))) });
  },
};
// jambs and soffit of an opening, no glass
function hollow(F, g, h, o, i, col, brick = false) {
  const c = arc(h), q = (a, b, u0, u1) => g.quad(F.P(a[0], i, a[1]), F.P(b[0], i, b[1]), F.P(b[0], o, b[1]), F.P(a[0], o, a[1]), ...(brick ? [[0, u0 / B], [0, u1 / B], [(o - i) / B, u1 / B], [(o - i) / B, u0 / B]] : U), col);
  q([h.a, h.y0], c[0], h.y0, h.y1); let l = h.y1; for (let k = 0; k + 1 < c.length; k++) { const n = l + Math.hypot(c[k + 1][0] - c[k][0], c[k + 1][1] - c[k][1]); q(c[k], c[k + 1], l, n); l = n; } q(c[c.length - 1], [h.b, h.y0], h.y1, h.y0);
}

// ---- Rockne Memorial: a loggia before the ground floor, a middle bay with one tall arch over the doors. Ground before it 2.5 m above the lowest corner
const RV = -314, RG = 2.5, RF = 3.75, AR = [6.45, 10.2, 14, 17.8, 21.6], RU = -380.3;
function rockneCuts(P, b) {
  b.cuts = [-1, 1].map((s) => { const F = look(P, 'E', -383.4, RV + s * 16.55, 23.6), at = (k) => 11.8 + s * (k - 16.55); return { F, hs: [...AR.slice(1).map((k) => win(at(k), 1.6, 8.3, 11.2, { n: 2, lead: 1, ny: [10.35], t: 0.07, w: 0.12, z: 0.18, ring: 0.14 })), win(at(6.6), 0.8, 9, 11, { n: 1 })] }; }); b.cuts.push({ F: look(P, 'E', -379.8, RV, 9.6), hs: [], own: true });
}
function rockne(P, gbs, tint) {
  const T = gbs.trim, g = gbs.plain, G = gbs.glass || gbs.units, D = 3.1;
  for (const s of [-1, 1]) {
    const F = look(P, 'E', RU, RV + s * 16.5, 23.4), at = (k) => 11.7 + s * (k - 16.5), hs = AR.map((k) => ({ a: at(k) - 1.35, b: at(k) + 1.35, y0: 1, y1: 4.85, r: 1.36, n: 14 })), R = new Face(F.xy(0, -0.5), F.xy(F.L, -0.5)), end = s > 0 ? F.L : 0, E = s > 0 ? new Face(F.xy(F.L, 0), F.xy(F.L, -D)) : new Face(F.xy(0, -D), F.xy(0, 0)), e = { a: 0.55, b: D - 0.35, y0: 1, y1: 5.85, r: 1.1 };
    F.wall(g, 0, F.L, 1, 7.9, hs, 0, tint, true); g.quad(F.P(F.L, -0.5, 1), F.P(0, -0.5, 1), F.P(0, -0.5, 2.4), F.P(F.L, -0.5, 2.4), ...U, tint);
    for (const h of hs) { hollow(F, h.r ? g : T, h, 0, -0.5, h.r ? tint : LIME_D, !!h.r); if (h.r) band(F, T, h, 0.03, 0, 0.2, LIME); }
    E.wall(g, 0, D, 1, 7.9, [e], 0, tint, true); hollow(E, g, e, 0, -0.5, tint, true);
    for (const k of [8.3, 12.1, 15.9, 19.7, 23.5]) { const c = at(k); F.box(g, c - 0.44, c + 0.44, 0, 0.34, 1, 6.1, tint, true); F.box(T, c - 0.46, c + 0.46, 0, 0.36, 6.1, 6.55, LIME); F.box(T, c - 0.455, c + 0.455, 0, 0.355, 4.35, 4.62, LIME); F.box(T, c - 0.48, c + 0.48, 0, 0.4, 1, 2.05, LIME); } F.box(T, 0, F.L, -3.2, -3.04, 11.36, 11.52, LIME)
    F.box(T, -0.06, F.L + 0.06, -0.5, 0.1, 7.9, 8.1, LIME); F.box(T, 0, F.L, 0, 0.06, 7.35, 7.5, LIME); E.box(T, 0, D, -0.4, 0.1, 7.9, 8.1, LIME);
    const q = (y, col, gb) => gb.quad(F.P(0, 0, y), F.P(F.L, 0, y), F.P(F.L, -D, y), F.P(0, -D, y), [0, 0], [6, 0], [6, 1], [0, 1], col); q(7.95, [0.8, 0.8, 0.8], gbs.roofs.flat); T.quad(F.P(0, -D, 7.4), F.P(F.L, -D, 7.4), F.P(F.L, 0, 7.4), F.P(0, 0, 7.4), ...U, shade(LIME_D, 0.45)); q(RG + 0.05, shade(LIME_D, 0.7), T);
    const K = look(P, 'E', -383.4, RV + s * 16.5, 23.4); for (const k of AR) pane(K, gbs, at(k), 1.7, 4, 6.3, 0, 2);
    K.wall(g, 0, K.L, RG, 7.4, AR.map((k) => ({ a: at(k) - 1, b: at(k) + 1, y0: 3.8, y1: 6.5, r: 0 })), 0.02, shade(tint, 0.5), true); // the back of the loggia lies in its own shade, which the baked light is too coarse to know
  }
  // the middle bay
  const F = look(P, 'E', -379.8, RV, 9.6), m = 4.8, h = { a: m - 2.3, b: m + 2.3, y0: RF, y1: 12.1, r: 1.75, tu: 1, n: 12 }, i = -1.1, ds = [-1, 1].map((s) => ({ a: m + s * 1.33 - 0.8, b: m + s * 1.33 + 0.8, y0: RF, y1: RF + 2.2, r: 0.78 })), w = Object.assign(win(m, 2.7, 8.5, 12.1, { r: 1.15, tu: 1, n: 3, ny: [10.0, 11.4], t: 0.06, w: 0.06, frame: [0.40, 0.385, 0.35], ring: 0.16, z: 0.2 }), { n: 12 });
  F.wall(g, 0, 9.6, 1, 15.85, [h], 0, tint, true); hollow(F, T, h, 0, i, LIME); band(F, T, h, 0.05, 0, 0.42, LIME); band(F, T, h, 0.1, 0.34, 0.46, LIME_D); for (const s of [-0.42, 0]) F.flat(T, s < 0 ? h.a - 0.42 : h.b, s < 0 ? h.a : h.b + 0.42, RF, 12.1, 0.05, LIME);
  F.wall(T, h.a, h.b, RF, 12.1, [...ds, { a: w.a, b: w.b, y0: 8.5, y1: 12.1 }], i, LIME, false); { const c = arc(h), e = arc(w); for (let k = 0; k + 1 < c.length; k++) T.quad(F.P(e[k][0], i, Math.max(12.1, e[k][1])), F.P(e[k + 1][0], i, Math.max(12.1, e[k + 1][1])), F.P(c[k + 1][0], i, c[k + 1][1]), F.P(c[k][0], i, c[k][1]), ...U, LIME); } glaze(F, gbs, w, i);
  for (const d of ds) { hollow(F, T, d, i, i - 0.4, LIME_D); band(F, T, d, i + 0.05, 0.03, 0.2, LIME_D); const c = arc(d), x = i - 0.4; F.flat(T, d.a, d.b, RF, d.y1, x, RED); for (let k = 0; k + 1 < c.length; k++) T.tri(F.P(c[k][0], x, c[k][1]), F.P((d.a + d.b) / 2, x, d.y1), F.P(c[k + 1][0], x, c[k + 1][1]), ...U.slice(0, 3), RED, RED, RED); const z = (d.a + d.b) / 2; F.flat(T, z - 0.02, z + 0.02, RF, d.y1 + 0.75, x + 0.02, shade(RED, 0.3)); for (const s of [-0.45, 0.45]) { F.flat(G, z + s * 0.8 - 0.11, z + s * 0.8 + 0.11, RF + 1.6, RF + 1.9, x + 0.02, [1, 1, 1]); for (const y of [0.3, 2.05]) F.box(T, z + s - 0.34, z + s + 0.34, x, x + 0.03, RF + y, RF + y + 0.07, [0.05, 0.05, 0.05]); F.flat(T, z + s * 0.25 - 0.03, z + s * 0.25 + 0.03, RF + 0.95, RF + 1.2, x + 0.04, [0.25, 0.2, 0.1]); } }
  { const N = gbs.fine || T, y = RF + 1.75; F.box(T, m - 0.17, m + 0.17, i, i + 0.34, y, y + 0.14, LIME); F.box(N, m - 0.12, m + 0.12, i, i + 0.26, y - 0.2, y, LIME); F.box(N, m - 0.06, m + 0.06, i, i + 0.14, y - 0.38, y - 0.2, LIME_D); F.box(T, m - 0.24, m + 0.24, i, i + 0.42, y + 1.85, y + 2.3, LIME); F.box(N, m - 0.18, m + 0.18, i, i + 0.32, y + 2.3, y + 2.5, LIME_D); // bracket and canopy between the doors; the statue on it is left out
    F.box(T, h.a, h.b, i, i + 0.16, RF + 3.95, RF + 4.12, LIME); F.box(T, m - 1.75, m + 1.75, i, i + 0.12, RF + 4.12, 8.42, LIME); F.box(N, m - 1.5, m + 1.5, i, i + 0.17, 8.3, 8.46, LIME); } // the moulding over the doors, the raised stone under the window
  for (const s of [-1, 1]) { const c = m + s * 3.95; F.box(g, c - 0.6, c + 0.6, 0, 0.7, 1, 8, tint, true); T.quad(F.P(c - 0.64, 0.75, 8), F.P(c + 0.64, 0.75, 8), F.P(c + 0.64, 0.4, 8.7), F.P(c - 0.64, 0.4, 8.7), ...U, LIME); F.box(g, c - 0.6, c + 0.6, 0, 0.4, 8, 14.2, tint, true); F.box(T, c - 0.64, c + 0.64, 0, 0.45, 14.2, 15.3, LIME); T.quad(F.P(c - 0.64, 0.45, 15.3), F.P(c + 0.64, 0.45, 15.3), F.P(c + 0.64, 0, 16), F.P(c - 0.64, 0, 16), ...U, LIME); }
  // unseen walls inside, which look away from the evening sun: without them it shines through the seams of the recess and of the corners
  F.flat(g, 0.02, 9.58, 1, 15.6, -1.6, tint, true); F.flat(g, 0.02, m - 2.75, 1, 15.6, -0.3, tint, true); F.flat(g, m + 2.75, 9.58, 1, 15.6, -0.3, tint, true); F.flat(g, m - 2.8, m + 2.8, 14.1, 15.6, -0.3, tint, true);
  F.box(T, 0, 9.6, -0.35, 0.12, 15.85, 16, LIME); for (let k = 0; k < 8; k++) F.box(T, m - 3.1, m + 3.1, -1.6, 0.4 + k * 0.33, 1.5, RF - k * 0.157, k % 2 ? LIME : shade(LIME, 0.94));
  for (const s of [-1, 1]) F.box(T, m + s * 3.35 - 0.25, m + s * 3.35 + 0.25, 0, 2.9, 1.5, RF + 0.1, LIME);
}

// ---- South Dining Hall: only the middle of the quad front is drawn anew; the two great halls get buttresses and battlements
const LW = -209.2, LE = -179.3, DU = 8.7, DZ = -357.9;
// the two great halls, the kitchens between them, the low buildings and the gabled roof at the back: lidar 2017
const DINING_BOXES = [['f', -230, LW, -412.6, -355.3, 11.2], ['f', LW, -207.6, -412.6, -370.4, 11.2], ['f', LE, -156, -412.6, -354.8, 11.2], ['f', -207.6, LE, -406, -370.4, 7.8], ['f', -207.6, LE, -418, -406, 4.9], ['f', -229.4, -206.6, -424.6, -412.6, 8.8], ['f', -180.8, -156.3, -422.5, -412.6, 8.8], ['u', -206.6, -180.8, -428.3, -417.6, 9.7, 5.1]];
function dining(data) {
  const b = data.buildings.find((q) => q.id === SDH); if (!b?.w) return; reworker(data)(SDH, (k) => layBoxes(k, data, DINING_BOXES, { rows: false })); const P = turn(b.ax), uv = turn(-b.ax), F = (d, at, p, q) => { const f = look(P, d, at, (p + q) / 2, q - p); return [...f.xy(0), ...f.xy(f.L)]; };
  for (const k of [-4.05, 4.05]) data.roads?.push({ t: 'footway', f: 1, w: 2.8, br: 0, n: '', p: [P(MID + k, DZ - 1.2), P(MID + k, DZ + 1.6)] }); // the side porches paved like the middle one
  const keep = b.m.map((m) => { const [u, v] = uv(m[0], m[1]); return !(v > -372.5 && Math.abs(u - MID) < 16.5 && m[2] < 13); }); b.m = b.m.filter((m, i) => keep[i]);
  b.w = b.w.filter((w) => { const p = uv(w[0], w[1]), q = uv(w[2], w[3]), u = (p[0] + q[0]) / 2, v = (p[1] + q[1]) / 2; return !(v > -372.6 && Math.abs(u - MID) < 19) || w[4] < 0 && Math.abs(u - MID) > 19; });
  const wings = [[MID - 11.6, MID + 11.5, -370.4, DZ, 10, 1, 6.3, 'u'], [MID - DU - 2.6, MID - DU + 2.6, -363, DZ + 0.6, 10.9, 1, 2.6, 'v'], [MID + DU - 2.6, MID + DU + 2.6, -363, DZ + 0.6, 10.9, 1, 2.6, 'v'], [LW, MID - 11.6, -370.4, -359.2, 8.9, 0], [MID + 11.5, LE, -370.4, -359.2, 8.9, 0]];
  b.m.push(...wings.map(([u0, u1, v0, v1, e, k, r = 0, al = 'u']) => { const t = al === 'v'; return [...P((u0 + u1) / 2, (v0 + v1) / 2), (t ? v1 - v0 : u1 - u0) / 2, (t ? u1 - u0 : v1 - v0) / 2, t ? 1 : 0, e, k, r, 0, k ? SLATE : '6a6e72']; }));
  const M0 = MID - 11.6, M1 = MID + 11.5; b.w.push([...F('W', M0, -370.4, DZ), 8.9, 10, 6.3], [...F('E', M1, -370.4, DZ), 8.9, 10, 6.3]);
  for (const s of [-1, 1]) for (const d of 'EW') b.w.push([...F(d, MID + s * DU + (d === 'E' ? 2.6 : -2.6), -359.2, DZ + 0.6), -1, 10.9, 0]);
  for (const [a, c, z] of [[-370.4, -359.2, 8.5], [-359.2, 0, -1]]) b.w.push([...F('E', LW, a, c || -355.3), z, 11.2, 0], [...F('W', LE, a, c || -354.8), z, 11.2, 0]);
  b.rf = [[2, b.m.length - 5, -11.1, 0, 1.1, 0.9, 18.2], [2, b.m.length - 5, 11, 0, 1.1, 0.9, 18.2]]; b.sq = true; b.splay = 0.09; b.lean = light; b.pipes = (p) => { const [u, v] = uv(p[0], p[1]); return v > -360 && Math.abs(u - MID) < 11; }; b.plan = (r) => (Math.hypot(r[2] - r[0], r[3] - r[1]) < 7.2 && r[5] > 9.5 ? { win: [] } : null);
  for (const m of b.m) if (m[5] === 11.6) m[5] = 11.2;
  for (const w of b.w) if (w[5] === 11.6) w[5] = 11.2;
}
// two pointed lights in a stone field
function twin(F, gbs, m, w, y0, y1, o, { t = 0.14 } = {}) {
  const T = gbs.trim, a = m - w / 2 - 0.25, c = m + w / 2 + 0.25, k = w / 2, hs = [-1, 1].map((s) => win(m + s * k / 2, k - t, y0, y1 - k * 0.8, { r: k * 0.8, pt: true, n: 1, ny: [y0 + (y1 - y0) * 0.45], ring: 0, z: 0.2 }));
  F.wall(T, a, c, y0 - 0.25, y1 + 0.18, hs, o, LIME, false); for (const h of hs) glaze(F, gbs, h, o); for (let y = y0 - 0.25, i = 0; y < y1 - 0.4; y += 0.5, i++) if (i % 2) for (const [p, q] of [[a - 0.22, a], [c, c + 0.22]]) F.flat(T, p, q, y, y + 0.5, o, LIME);
}
// pointed heads of n lights between s0 and s1, springing at y, and a ring in the crown over them
export function heads(f, gbs, s0, s1, n, y, o, ring = 0) {
  const G = gbs.fine || gbs.trim, w = (s1 - s0) / n, strip = (p, k) => { for (let i = 0; i + 1 < p.length; i++) { const [a, c] = [p[i], p[i + 1]], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, u = -(c[1] - a[1]) / l * k, v = (c[0] - a[0]) / l * k, Q = (q, e, d) => f.P(q[0] + u * e, d, q[1] + v * e); G.quad(Q(a, -1, o), Q(c, -1, o), Q(c, 1, o), Q(a, 1, o), ...U, LIME); G.quad(Q(a, -1, o - 0.07), Q(c, -1, o - 0.07), Q(c, -1, o), Q(a, -1, o), ...U, LIME_D); } };
  for (let i = 0; i < n; i++) { const a = s0 + i * w, m = a + w / 2, arc = (e) => Array.from({ length: 6 }, (_, k) => { const t = k / 5; return [m + e * w / 2 * Math.cos(t * Math.PI / 2), y + w * 0.62 * Math.sin(t * Math.PI / 2 * 0.98)]; }); strip(arc(1), 0.03); strip(arc(-1).reverse(), 0.03); }
  if (ring) { const c = (s0 + s1) / 2, Y = y + w * 0.62 + ring + 0.04, C = (r, x, z, m = 12) => strip(Array.from({ length: m + 1 }, (_, k) => [x + Math.cos(-k / m * Math.PI * 2) * r, z + Math.sin(-k / m * Math.PI * 2) * r]), 0.03); C(ring, c, Y); for (let k = 0; k < 4; k++) C(ring * 0.36, c + Math.cos(k * Math.PI / 2) * ring * 0.52, Y + Math.sin(k * Math.PI / 2) * ring * 0.52, 7); }
}
function diningFront(P, gbs, tint) {
  const T = gbs.trim, g = gbs.plain, F = look(P, 'N', DZ, MID, 2 * (DU - 2.6)), m = F.L / 2, xs = [-4.05, 0, 4.05].map((s) => m + s), ps = xs.map((s) => ({ a: s - 1.2, b: s + 1.2, y0: 0, y1: 2.35, r: 1.6, pt: true }));
  F.wall(g, 0, F.L, -1.4, 10, [...ps, ...xs.map((s) => ({ a: s - 1.05, b: s + 1.05, y0: 5.35, y1: 8.6 }))], 0, tint, true);
  for (const s of xs) { portal(F, gbs, s, 2.4, 0, { spring: 2.35, rise: 1.6, deep: 0.95, ring: 0.3, y0: 0.05, head: 2.25, oak: OAK }); twin(F, gbs, s, 1.6, 5.6, 8.42, 0.02); F.box(T, s - 1.3, s + 1.3, 0, 0.07, 4.45, 4.6, LIME); F.box(T, s - 0.09, s + 0.09, -0.6, -0.42, 2.75, 3.15, [0.5, 0.42, 0.26]); }
  for (const s of [-2.02, 2.02]) { const c = m + s; F.box(g, c - 0.4, c + 0.4, 0, 0.6, -1.4, 4.7, tint, true); F.box(T, c - 0.44, c + 0.44, 0, 0.64, 4.62, 4.74, LIME); for (const e of [-1, 1]) T.quad(...((q) => (e < 0 ? q : [q[1], q[0], q[3], q[2]]))([F.P(c + e * 0.44, 0.64, 4.74), F.P(c, 0.64, 5.6), F.P(c, 0, 5.6), F.P(c + e * 0.44, 0, 4.74)]), ...U, LIME); T.tri(F.P(c - 0.44, 0.64, 4.74), F.P(c + 0.44, 0.64, 4.74), F.P(c, 0.64, 5.6), ...U.slice(0, 3), LIME); F.box(T, c - 0.35, c + 0.35, 0, 0.05, 7.9, 8.4, LIME); F.box(g, c - 0.28, c + 0.28, 0, 0.12, 5.6, 7.9, tint, true); }
  for (const s of [-1, 1]) {
    const E = look(P, 'N', DZ + 0.6, MID + s * DU, 5.2), c = 2.6, big = { a: c - 0.95, b: c + 0.95, y0: 5.6, y1: 8.9, r: 1.25, pt: true };
    E.wall(g, 0, 5.2, -1.4, 10.9, [{ a: c - 1.3, b: c + 1.3, y0: 5.35, y1: 10.35 }], 0, tint, true); E.wall(T, c - 1.3, c + 1.3, 5.35, 10.35, [big], 0.02, LIME, false); glaze(E, gbs, win(c, 1.9, 5.6, 8.9, { r: 1.25, pt: true, n: 2, ny: [7.2], ring: 0, z: 0.25 }), 0.02); heads(E, gbs, c - 0.95, c + 0.95, 2, 8.55, -0.1, 0.3); heads(E, gbs, c - 0.95, c + 0.95, 2, 6.78, -0.1); // traceried heads over both rows of lights: a picture by day of the quad front
    for (let y = 5.35, i = 0; y < 9.4; y += 0.5, i++) if (i % 2) for (const q of [c - 1.55, c + 1.3]) E.flat(T, q, q + 0.25, y, y + 0.5, 0.02, LIME);
    g.tri(E.P(0, 0, 10.9), E.P(5.2, 0, 10.9), E.P(2.6, 0, 13.5), [0, 10.9 / B], [5.2 / B, 10.9 / B], [2.6 / B, 13.5 / B], tint); for (const e of [-1, 1]) { const a = 2.6 + e * 2.75, q = [E.P(a, 0.14, 10.85), E.P(2.6, 0.14, 13.6), E.P(2.6, -0.4, 13.6), E.P(a, -0.4, 10.85)], f = [E.P(a, 0.14, 10.6), E.P(2.6, 0.14, 13.35), E.P(2.6, 0.14, 13.6), E.P(a, 0.14, 10.85)]; for (const z of [q, f]) T.quad(...(e < 0 ? z : [z[1], z[0], z[3], z[2]]), ...U, LIME); E.box(T, Math.min(a, a - e * 0.6), Math.max(a, a - e * 0.6), -0.3, 0.16, 10.45, 10.75, LIME); }
    pane(E, gbs, c, 0.3, 11.3, 12.4, 0); E.box(T, 0, 5.2, 0, 0.07, 4.45, 4.6, LIME); E.box(T, c - 0.3, c + 0.3, 0, 0.05, 3.02, 3.82, LIME); shield(E, gbs.fine || T, c, 3.4, 0.5, 0.05); for (const [a, y] of [[-0.2, 3.72], [0.2, 3.72], [-0.2, 3.1], [0.2, 3.1]]) leaf(E, gbs.fine || T, c + a, y, 0.1, 0.05); for (const q of [-1.05, 1.05]) { const h = win(c + q, 0.42, 0.75, 1.75, { r: 0.35, pt: true, n: 1, ring: 0, z: 0.1 }); E.wall(T, h.a - 0.18, h.b + 0.18, 0.55, 2.3, [h], 0.13, LIME, false); glaze(E, gbs, h, 0.13); }
    // the low links: battlements, a traceried window below a square-headed one
    { const e = look(P, 'N', DZ, MID + s * 11.44, 0.34); e.wall(g, 0, 0.34, 8.4, 10, [], 0, tint, true); } const L = s < 0 ? [LW, MID - 11.28] : [MID + 11.28, LE], K = look(P, 'N', -359.2, (L[0] + L[1]) / 2, L[1] - L[0]); { const c = K.L / 2 + (K.L > 3.5 ? s * 0.3 : 0), ww = Math.min(2.5, K.L - 0.8), hs = [win(c, ww, 0.8, 2.9, { r: ww * 0.52, pt: true, n: ww > 2 ? 4 : 2, ny: [1.9], z: 0.25 }), win(c, ww - 0.1, 5.6, 7.6, { n: ww > 2 ? 3 : 2, ny: [6.6], z: 0.2 })]; K.wall(g, 0, K.L, -1.4, 10, hs, 0, tint, true); for (const h of hs) glaze(K, gbs, h, 0); if (ww > 2) { heads(K, gbs, c - ww / 2 + 0.03, c + ww / 2 - 0.03, 4, 2.62, -0.1); heads(K, gbs, c - ww / 4, c + ww / 4, 1, 3.05, -0.1); } K.box(T, 0, K.L, 0, 0.07, 4.45, 4.6, LIME); }
    merlons(K, gbs, 0.2, K.L - 0.2, 0.02, 10, tint, { w: 1, h: 0.5 });
  }
  // a copper lantern with a spire on the ridge
  const cop = [0.10, 0.12, 0.105], O = P(MID, -364.15), ring = (r, y) => octagon(...O, r).map((p) => W(p, y)), R = [[1.05, 15.6], [1.05, 17.3], [1.3, 17.4], [1.3, 17.6], [0.8, 17.9], [0.8, 20], [1.05, 20.1], [0.9, 20.4], [0.45, 23], [0.04, 27.5]]; for (let i = 0; i + 1 < R.length; i++) { const p = ring(...R[i]), q = ring(...R[i + 1]); for (let j = 0; j < 8; j++) { const k = (j + 1) % 8; T.quad(p[j], p[k], q[k], q[j], ...U, i === 4 && j % 2 === 0 ? [0.02, 0.02, 0.02] : cop); } }
}
Object.assign(HALLS, NEW_HALLS(oriel, look, breast));
HALLS[SDH] = (P, gbs, tint, b) => {
  diningFront(P, gbs, tint); const D = gbs.trim;
  for (const w of b.w) { if (w[5] !== 11.2 || w[4] > 0) continue; const F = new Face([w[0], w[1]], [w[2], w[3]]); if (F.L < 6) continue; merlons(F, gbs, 0.1, F.L - 0.1, 0.02, 12.2, tint, { w: 1.7, h: 0.53, lip: 0.015 }); /* they stand in the coping (12.15 to 12.27): from 12.28 a slit of light showed below them */ const n = Math.max(1, Math.round(F.L / 4.8)); for (let i = 0; i <= n; i++) { const s = Math.min(F.L - 0.42, Math.max(0.42, F.L * i / n)); if ([...(b.doors || []), ...(b.portals || []).map((q) => [q.x, q.y])].some((d) => Math.abs((d[0] - w[0]) * F.d[0] + (d[1] - w[1]) * F.d[1] - s) < 2.6 && Math.abs((d[0] - w[0]) * F.n[0] + (d[1] - w[1]) * F.n[1]) < 2)) continue;
    for (const [o, y0, y1] of [[0.85, -1.4, 4.6], [0.5, 4.6, 9.4]]) { F.box(gbs.plain, s - 0.4, s + 0.4, 0, o, y0, y1, tint, true); D.quad(F.P(s - 0.42, o + 0.03, y1), F.P(s + 0.42, o + 0.03, y1), F.P(s + 0.42, o > 0.6 ? 0.48 : 0, y1 + 0.6), F.P(s - 0.42, o > 0.6 ? 0.48 : 0, y1 + 0.6), ...U, LIME);
      { const i = o > 0.6 ? 0.48 : 0, V = [[0, y1 / B], [(o + 0.03) / B, y1 / B], [i / B, (y1 + 0.6) / B]]; gbs.plain.tri(F.P(s + 0.4, i, y1), F.P(s + 0.4, i, y1 + 0.6), F.P(s + 0.4, o + 0.03, y1), V[0], V[2], V[1], tint); gbs.plain.tri(F.P(s - 0.4, i, y1), F.P(s - 0.4, o + 0.03, y1), F.P(s - 0.4, i, y1 + 0.6), ...V, tint); } } } } // the last: cheeks of the slope
};

export function drawSouthQuad(b, gbs, tint) { if (!b.sq) return; for (const c of b.cuts || []) for (const h of c.hs) glaze(c.F, gbs, h, 0); (HALLS[b.id] || QUAD_HALLS[b.id])?.(turn(b.ax), gbs, tint, b); }

// ---- for walkers: what stands before the walls, as rings in plan
export function quadSolids(b) {
  const P = turn(b.ax), r = (u0, u1, v0, v1) => [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
  if (b.id === COYLE) return [r(-292.9, -289.9, -350.3, -349.2), r(-281.2, -280.3, -357.6, -355.2)];
  if (b.id === GROJEAN) return [r(-356.6, -355.7, -376, -366.4)];
  if (b.id === ALUMNI) return [r(-17.4, -15.4, -356.8, -355.9), r(-14.2, -11.6, -405.7, -403.1)]; if (b.id === DILLON) return [r(-134.6, -132.6, -351.4, -350.6)];
  if (b.id === ROCKNE) return [-1, 1].flatMap((s) => { const q = (k0, k1, u0 = RU - 0.5, u1 = RU + 0.45) => r(u0, u1, ...[RV + s * k0, RV + s * k1].sort((a, c) => a - c)); return [q(4.8, 5.1), ...AR.slice(0, 4).map((k) => q(k + 1.35, k + 2.4)), q(22.95, 28.2), q(27.7, 28.2, -383.4, -382.85), q(3.1, 3.6, -379.8, -376.9), q(3.6, 4.55, -379.8, -379.1)]; });
  return quadHallSolids(b);
}
// recesses before the doors, taken out of the solid boxes: rings whose ends lie on the front
export function quadBites(b) {
  const P = turn(b.ax), q = newBites(b.id); if (q) return q.map((r) => r.map((p) => P(...p))); if (b.id === ROCKNE) return [[[-379.8, RV - 2.3], [-380.85, RV - 2.3], [-380.85, RV + 2.3], [-379.8, RV + 2.3]].map((p) => P(...p))];
  return b.id === SDH ? [-4.05, 0, 4.05].map((k) => [[MID + k - 1.2, DZ], [MID + k - 1.2, DZ - 0.9], [MID + k + 1.2, DZ - 0.9], [MID + k + 1.2, DZ]].map((p) => P(...p))) : [];
}
const plate = (ax, u0, u1, v0, v1, h) => { const P = turn(ax), Q = turn(-ax), c = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map((p) => P(...p)), x = c.map((p) => p[0]), y = c.map((p) => p[1]); return { level: null, x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y), h: (px, py) => { const [u, v] = Q(px, py); return u < u0 || u > u1 || v < v0 || v > v1 ? null : h(u, v); } }; };
// the steps of the Rockne Memorial
export const quadGround = (data) => { const b = data.buildings.find((q) => q.id === ROCKNE); return b?.sq ? [plate(b.ax, -381.5, -377.05, RV - 3.1, RV + 3.1, (u) => baseOf(b) + RF - Math.max(0, Math.ceil((u + 379.4) / 0.33)) * 0.157), ...[-1, 1].map((e) => plate(b.ax, RU - 3.15, RU + 0.2, Math.min(RV + e * 4.8, RV + e * 28.3), Math.max(RV + e * 4.8, RV + e * 28.3), () => baseOf(b) + RG + 0.05))] : []; }; // and the floors of the two loggias
