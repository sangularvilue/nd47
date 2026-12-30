// Keough, O'Neill Family, McGlinn and Welsh Family: four halls of one plan on the West Quad, 1996 and 1997.
// Pages looked at, nothing of them copied: tour.nd.edu/locations and residentiallife.nd.edu, the four halls; all show the north side. From them: upright two-light windows with a cross bar, small square ones
// between them, tall dark lounge windows on the ground floor of the western wing, a stone band at the lower third of the ground floor windows, thin stone lines over the window heads, a gable hung with slates that stands
// back behind a pale coping and is split by a dark slot, pale gutters and leaders. Walls, eaves, ridges and the four storeys: lidar 2017 and the survey.
// Assumed: spacing along the long sides, everything on the south sides (as on the north), the same gable on every end.
import { EDWARD_FENCE, ZAHM_FENCE } from './northfoot.js';
import { Face, LIME, LIME_D, U, octagon, prism, turn, win, shade } from './eastparts.js';
import { TER, baseOf } from '../terrain.js';
import { nameOn } from './names.js';

const WELSH = 76245815;
export const WEST = [76245802, 76245842, 76245786, 76245815];
export const LINKS = { 76245802: { bay: [-151.0, -539.0], top: 15.5, link: [-168.3, -161.8, -539.9], n: 14.2, name: 'MARILYN M KEOUGH HALL' }, 76245842: { bay: [-220.6, -535.4], top: 15.6, link: [-238.3, -231.3, -537.3], n: 14.2, name: 'O\'NEILL FAMILY HALL' }, 76245786: { bay: [-269.9, -540.5], top: 15.5, link: [-287.1, -280.6, -541.9], n: 14.2, name: 'MCGLINN HALL' }, 76245815: { bay: [-99.3, -534.4], top: 15.6, link: [-117.2, -110.1, -535.5], n: 14.2, name: 'WELSH FAMILY HALL' } }; // places and heights: lidar 2017 // of the corner bay, its top; the link from, to, its front
const ROWS = [[1.03, 2.05], [4.75, 1.65], [8.0, 1.65], [11.25, 1.65]], WIDE = 1.35, PITCH = 3.45, CROSS = 12; // sill and height of each storey
const BELTS = [[0.62, 0.74], [1.35, 1.75], [3.42, 3.47], [6.66, 6.71], [9.92, 9.97]], PALE = [0.60, 0.575, 0.52], WHITE = [0.66, 0.65, 0.62], SLOT = [0.03, 0.03, 0.032], METAL = [0.035, 0.034, 0.034];

// walks to the entrances that the map lacks, seen in NAIP 2022 beside the wings (their distance from the wall by eye from the pages)
const WALKS = { 76245802: [[-165, -539.4], [-165.4, -534], [-165.6, -512], [-165.4, -495]], 76245842: [[-234.8, -536.8], [-234.4, -531.6], [-229.8, -527.2]], 76245786: [[-283.9, -541.4], [-283.5, -535.5], [-283.6, -522.6]] };

// from the south doors in the corner of McGlinn, O'Neill Family and Keough down to the surveyed walks, plan metres: NAIP 2022
const BACK = { 76245786: [[-264.6, -560.6], [-264.7, -573.5]], 76245842: [[-217, -554.4], [-216.9, -565]], 76245802: [[-144.6, -554.8], [-141.7, -558.2], [-141.8, -565.6], [-144.7, -567.2]] };

// outlines of the wings: the surveyed outline lies up to three metres off their walls, and the paving under it showed as strips beside the lawn
const feet = (b) => { const P = turn(b.ax), uv = turn(-b.ax); return b.m.map(([x, y, p, q, t]) => { const [u, v] = uv(x, y), hu = t ? q : p, hv = t ? p : q; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => P(u + i * hu, v + j * hv)); }); };

// South Dining Hall, the quad front: before the doors the ground is paved; a low brick wall with a pale cap shuts it off from the lawn on both sides of a walk about seven metres wide (tour.nd.edu, dining.nd.edu, day and night pictures of the front).
// Height by the people beside it; the walls stand behind the two rows of shrubs of planting/yards.js. The black rails at the outer ends are seen only over the wall's top: left out.
const DINING = 76245835, LOW_WALL = { v: -353.35, u: -194.2, from: 4.3, to: 12.2, h: 0.72 };
export function prepareWestQuad(data) {
  { const b = data.buildings.find((q) => q.id === DINING), W = LOW_WALL; if (b && data.roads) { const P = turn(b.ax), way = (w, ...p) => data.roads.push({ t: 'footway', f: 1, w, br: 0, n: '', p: p.map((q) => P(...q)) }); way(4.4, [W.u - 8.6, -355.6], [W.u + 8.6, -355.6]); way(7, [W.u, -356], [W.u, -347.4]); } }
  if (data.roads) data.roads.push({ t: 'footway', f: 1, w: 3, br: 0, n: '', p: [[-24.37, -42.32], [-19.57, -42.12]] }); // from the Basilica's east porch to the walk before it: no photograph, assumed
  for (const b of data.buildings) {
    if (!WEST.includes(b.id) || !b.w) continue; const uv = turn(-b.ax), doors = (data.doors || []).filter((d) => d[5] === b.id), vmax = Math.max(...b.w.map((w) => uv(w[0], w[1])[1]));
    const K = LINKS[b.id].link, P = turn(b.ax); if (data.doors) { const [x, y] = P((K[0] + K[1]) / 2, K[2] + 0.25), n = P(0, 1), own = [x, y, n[0], n[1], 0, b.id]; own.own = true; data.doors = data.doors.filter((d) => d[5] !== b.id || Math.hypot(d[0] - x, d[1] - y) > 2).concat([own]); doors.length = 0; doors.push(...data.doors.filter((d) => d[5] === b.id && !d.own)); } // the entrance under the canopy, drawn by links()
    if (WALKS[b.id] && data.roads) data.roads.push({ t: 'footway', f: 1, w: 2.9, br: 0, n: '', p: WALKS[b.id].map((q) => P(...q)) }); if (data.roads) { const m = (K[0] + K[1]) / 2; data.roads.push({ t: 'footway', f: 1, w: K[1] - K[0] - 1, br: 0, n: '', p: [P(m, K[2] - 0.4), P(m, K[2] + 3.7)] }); } // paved the whole width before the doors
    if (BACK[b.id] && data.roads) data.roads.push({ t: 'footway', f: 1, w: 2.4, br: 0, n: '', p: BACK[b.id] });
    const west = { tall: [], gables: [] }; b.west = west; b.foot = feet(b); b.flush = true; b.fascia = b.pale = WHITE; /* eaves boards, gutters and leaders are painted white in the pictures */ b.lean = (g) => ({ ...g, plain: g.blend || g.plain }); // light, dark and grey bricks laid at random
    for (const w of b.w) if (w[6] > 0) { west.gables.push([[w[0], w[1]], [w[2], w[3]], w[5], w[6]]); w[6] = 0; }
    b.plan = ([x0, y0, x1, y1, z0, z1]) => {
      const L = Math.hypot(x1 - x0, y1 - y0), lo = Math.max(z0, 0), out = [], tall = []; if (z1 - lo < 2.6 || L < 2.2) return { win: [], belts: z0 <= 0 && z1 > 13 ? BELTS : null };
      const p = uv(x0, y0), q = uv(x1, y1), d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], north = -d[0] > 0.9, east = d[1] > 0.9; // outside is on the right hand: a north wall runs west, an east wall north
      const free = (s, w) => !doors.some((e) => { const x = uv(e[0], e[1]), a = (x[0] - p[0]) * d[0] + (x[1] - p[1]) * d[1], o = Math.abs((x[0] - p[0]) * d[1] - (x[1] - p[1]) * d[0]); return o < 0.9 && Math.abs(a - s) < w / 2 + 1.7; });
      const put = (s, y, w, h) => { if (s - w / 2 < 0.35 || s + w / 2 > L - 0.35 || y < lo + 0.3 || y + h > z1 - 0.35 || (y < 3 && !free(s, w))) return; out.push([s, y, w, h, CROSS]); };
      const lounge = (s, w, y, h) => { if (s - w / 2 > 0.3 && s + w / 2 < L - 0.3 && free(s, w)) tall.push([s - w / 2, y, s + w / 2, y + h]); }, up = ROWS.slice(1), front = b.id === WELSH ? east && L < 12 : north && Math.abs(p[1] - vmax) < 1.2;
      if (north && !front && z0 <= 0 && z1 > 13 && L > 6 && L < 7.4) return { win: [], holes: [[DOORWAY.m, -0.5, L - DOORWAY.m, DOORWAY.top + DOORWAY.rise]] }; // the link: glass and entrance are drawn by links()
      if (L > 10.8 && L < 11.6 && z1 > 13) {
        if (front) { for (const [y, h] of up) for (const s of [1.6, 6.3]) put(s, y, WIDE, h); lounge(1.6, 1.4, 0.45, 3.0); lounge(3.85, 1.6, 0.45, 3.0); lounge(6.45, 1.9, 0.45, 3.0); } // the western wing: three tall windows, a bare pier to the right of them
        else for (const [y, h] of ROWS) { put(3.6, y, WIDE, h); put(5.4, y + h - 0.95, 0.6, 0.75); put(8.1, y, WIDE, h); }
      } else {
        const N = Math.max(1, Math.round(L / PITCH)), B = L / N, side = east && z0 <= 0 && z1 > 13 && Math.abs(p[0] - K[0]) < 0.3 && Math.abs(p[1] - K[2]) < 0.5; // the side of the western wing towards the entrance
        for (const [y, h] of side ? up : ROWS) { for (let i = 0; i < N; i++) put((i + 0.5) * B, y, WIDE, h); for (let i = 0; i + 1 < N && !side; i += 2) put((i + 1) * B, y + h - 0.95, 0.6, 0.75); }
        if (side) for (let i = 0; i < N; i++) lounge((i + 0.5) * B, i ? 2.1 : 1.5, 0.6, 2.6);
      }
      if (tall.length) west.tall.push([[x0, y0], [x1, y1], tall]);
      return { win: out, holes: tall, belts: z0 > 0 ? null : z1 > 5 ? BELTS : BELTS.slice(0, 2) };
    };
  }
}

export function drawWestQuad(b, gbs) {
  const T = gbs.trim, west = b.west;
  for (const [p, q, hs] of west.tall) { const F = new Face(p, q); for (const [a, y0, c, y1] of hs) F.fill(gbs, win((a + c) / 2, c - a, y0, y1), 0, { z: 0.18, rev: shade(LIME, 0.6), frame: METAL, t: 0.07, w: 0.06, nx: c - a > 1.7 ? [1 / 3, 2 / 3] : [0.5], ny: [y0 + 0.42, y0 + (y1 - y0) * 0.55] }); }
  west.tall.length = 0;
  for (const [p, q, e, r] of west.gables) {
    const F = new Face(p, q), L = F.L, m = L / 2, o = -0.27, top = e + r + 0.02, C = [0.115, 0.130, 0.162];
    T.tri(F.P(0, o, e), F.P(L, o, e), F.P(m, o, top), ...U.slice(0, 3), C); // blue grey slate as the pictures show it; the tile of the roofs has green and purple ones
    if (gbs.fine && !gbs.lite) { const G = gbs.fine, h = 0.21, w = 0.62, n = Math.floor((top - e) / h), rnd = (i, s, j) => Math.abs(Math.sin(i * 7.13 + s * 31.7 + j * 17.9) * 9341.7) % 1; for (let i = 0; i < n; i++) { const y = e + i * h, a = (y + h - e) / (top - e) * m + 0.1, a0 = (y - e) / (top - e) * m + 0.1; if (L - a - a < 0.2) break; G.quad(F.P(a0, o + 0.014, y), F.P(L - a0, o + 0.014, y), F.P(L - a, o + 0.014, y + h), F.P(a, o + 0.014, y + h), ...U, C.map((v) => v * 0.6)); // close by every slate by itself: its lower edge stands out over the row below, none lies quite like the next
        const c0 = a + (i % 2) * w / 2, u = w / 2; for (let s = c0 + Math.floor((a0 - c0) / u) * u; s < L - a0; s += u) { const p0 = Math.max(s + 0.005, a0), p1 = Math.min(s + u - 0.005, L - a0), q0 = Math.max(p0, a), q1 = Math.min(p1, L - a); if (q1 - q0 < 0.04) continue; // two of them to a patch of colour
          const g = Math.abs(Math.sin(i * 12.99 + (c0 + Math.floor((s - c0) / w + 0.01) * w) * 78.23) * 43758.5) % 1, k = (g < 0.24 ? 1.7 + g * 2 : g < 0.34 ? 0.72 : 1) * (0.8 + 0.4 * rnd(i, s, 1)), z = o + 0.024 + 0.006 * rnd(i, s, 2), d = 0.008 * (rnd(i, s, 3) - 0.5), l = 0.014 * (rnd(i, s, 4) - 0.3); G.quad(F.P(p0, z - d, y - 0.012 + l), F.P(p1, z + d, y - 0.012 + l), F.P(q1, o + 0.017, y + h), F.P(q0, o + 0.017, y + h), ...U, C.map((v) => v * k)); } } }
    { const h = 0.21, w = 0.62, n = Math.floor((top - e) / h); for (let i = 1; i < n; i++) { const y = e + i * h, a = (y + h - e) / (top - e) * m + 0.1; for (let s = a + (i % 2) * w / 2; s + w < L - a; s += w) { const k = Math.abs(Math.sin(i * 12.99 + s * 78.23) * 43758.5) % 1; if (k < 0.34) T.quad(F.P(s, o + 0.012, y), F.P(s + w, o + 0.012, y), F.P(s + w, o + 0.012, y + h), F.P(s, o + 0.012, y + h), ...U, C.map((v) => v * (k < 0.24 ? 1.7 + k * 2 : 0.72))); } } } // paler and darker slates among the others, a patchwork in the pictures
    F.box(T, -0.05, L + 0.05, -0.34, 0.07, e - 0.12, e + 0.1, PALE); // coping of the wall before it
    for (const k of [1, -1]) { const s = (t, d) => m - k * m * (1 - t) - k * d, v = [F.P(s(0, 0.12), o + 0.05, e), F.P(m, o + 0.05, top - 0.02), F.P(m, o + 0.05, top + 0.16), F.P(s(0, 0.12), o + 0.05, e + 0.16)]; T.quad(...(k > 0 ? v : [v[1], v[0], v[3], v[2]]), ...U, [0.12, 0.125, 0.135]); } // lead along the two edges
    F.box(T, m - 0.15, m + 0.15, o - 0.3, 0.085, e - 0.75, e + 0.13, SLOT); F.flat(T, m - 0.15, m + 0.15, e + 0.1, top - 0.1, o + 0.03, SLOT);
  }
  // two pale leaders down the side of the western wing
  for (const w of b.w) { const L = Math.hypot(w[2] - w[0], w[3] - w[1]); if (L < 25 || w[4] > 0 || w[5] < 13) continue; const F = new Face([w[0], w[1]], [w[2], w[3]]), a = L / Math.round(L / PITCH); for (const s of [a * Math.round(L * 0.25 / a), L - 0.35]) F.box(T, s - 0.045, s + 0.045, 0.03, 0.12, 0.1, w[5] - 0.2, WHITE); }
}

// Things that stand by themselves before two halls. McGlinn: a low block of brown stone with a pale round post beside it on a concrete slab, in the lawn before the entrance (what it is, the page does not say; place: NAIP 2022).
// Ryan: the black iron fence of the bed before the bicycles (residentiallife.nd.edu, tour.nd.edu, Ryan Hall). Its line: a camera fitted to eight edges of the hall in the page's view (off by 3 pixels in 2000) puts the posts on the pale kerb
// in NAIP 2022, 2.0 to 2.5 m apart and 1.05 m high all along; both ends of the line are the last posts seen there.
const MCGLINN = 76245786, RYAN = 152173957, BLOCK = [-249.2, -526.2, 0.55], FENCE = [[[-45.6, -603.7], [-45.7, -607], [-45.1, -613], [-42.7, -619.5], [-39.8, -625.3], [-38, -629]]], HIGH = 0.95, IRON = [0.012, 0.012, 0.013];
const FENCES = { [RYAN]: FENCE, 16214779: [ZAHM_FENCE, EDWARD_FENCE] }; // the last two: before Zahm and Saint Edward's, see northfoot.js
const slab = () => { const [x, y, a] = BLOCK, d = [Math.cos(a), Math.sin(a)]; return new Face([x, y], [x + d[0], y + d[1]]); };
const ring4 = (F, s0, s1, o0, o1) => [F.xy(s0, o0), F.xy(s1, o0), F.xy(s1, o1), F.xy(s0, o1)];
const lowWalls = (b) => { const P = turn(b.ax), W = LOW_WALL; return [-1, 1].map((s) => { const e = [W.u + s * W.from, W.u + s * W.to].sort((p, q) => q - p); return new Face(P(e[0], W.v), P(e[1], W.v)); }); };
export function looseSolids(b) {
  if (b.id === DINING) return lowWalls(b).map((F) => Object.assign(ring4(F, 0, F.L, -0.18, 0.18), { low: true }));
  if (b.id === MCGLINN) return [Object.assign(ring4(slab(), -1.0, 1.0, -0.6, 0.6), { low: true }), Object.assign(ring4(slab(), 1.1, 1.8, -0.35, 0.35), { low: true })];
  if (FENCES[b.id]) return FENCES[b.id].flatMap((l) => l.slice(1).map((q, i) => { const F = new Face(l[i], q); return Object.assign(ring4(F, 0, F.L, -0.06, 0.06), { low: true }); }));
  return [];
}
export function drawLoose(b, gbs, tint) {
  if (b.id === DINING) for (const F of lowWalls(b)) { const T = gbs.trim, base = baseOf(b), hs = [0, F.L / 2, F.L].map((s) => TER.h(...F.xy(s)) - base), y = Math.max(...hs) + LOW_WALL.h, lo = Math.min(...hs) - 0.2, R = new Face(F.xy(F.L), F.xy(0)); // both faces of brick, the cap in lengths of 1.3 m
    F.box(gbs.plain, 0, F.L, -0.1, 0.16, lo, y, tint, true); R.box(gbs.plain, 0, F.L, -0.1, 0.16, lo, y, tint, true); const n = Math.round(F.L / 1.3); for (let i = 0; i < n; i++) { const s0 = i * F.L / n - (i ? -0.004 : 0.05), s1 = (i + 1) * F.L / n + (i === n - 1 ? 0.05 : -0.004), c = shade(LIME, 0.95 + 0.1 * ((i * 0.618) % 1)); F.box(T, s0, s1, 0, 0.22, y, y + 0.12, c); R.box(T, F.L - s1, F.L - s0, 0, 0.22, y, y + 0.12, c); } }
  if (b.id === MCGLINN) {
    const F = slab(), T = gbs.trim, y = TER.h(BLOCK[0], BLOCK[1]) - baseOf(b), S = [[0.20, 0.155, 0.105], [0.235, 0.185, 0.13], [0.17, 0.13, 0.09]], C = [0.50, 0.485, 0.45]; F.box(T, -1.5, 2.1, -1.0, 1.0, y - 0.3, y + 0.05, C, false, false);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const a = -1 + k * 0.5 + (i % 2 && k ? -0.18 : 0), e = k === 3 ? 1 : -1 + (k + 1) * 0.5 + (i % 2 ? -0.18 : 0); F.box(T, a + 0.006, e - 0.006, -0.6, 0.6, y + 0.05 + i * 0.24, y + 0.284 + i * 0.24, S[(i * 5 + k * 7) % 3], false, false); } // courses of rough stones
    F.box(T, -1.0, 1.0, -0.6, -0.595, y + 0.05, y + 1.0, S[0], false, false); const N = 14, at = (i, r) => [1.45 + Math.cos(i / N * 6.2832) * r, Math.sin(i / N * 6.2832) * r], P = ([s, o], h) => F.P(s, o, h);
    for (let i = 0; i < N; i++) { const a = at(i, 0.33), c = at(i + 1, 0.33), l = 0.5; T.quad(P(c, y), P(a, y), P(a, y + 0.85), P(c, y + 0.85), ...U, C); T.tri(P(a, y + 0.85), F.P(1.45, 0, y + 0.88), P(c, y + 0.85), ...U.slice(0, 3), shade(C, 1 + l * 0.1)); }
  }
  if (FENCES[b.id]) for (const l of FENCES[b.id]) for (let i = 0; i + 1 < l.length; i++) {
    const F = new Face(l[i], l[i + 1]), D = gbs.detail || gbs.trim, T = gbs.trim, base = baseOf(b), g = (s) => TER.h(...F.xy(s)) - base, n = Math.round(F.L / 2.1), step = F.L / n;
    const post = (s) => { const y = g(s); F.box(T, s - 0.035, s + 0.035, -0.035, 0.035, y - 0.1, y + HIGH + 0.12, IRON, false, false); F.box(D, s - 0.05, s + 0.05, -0.05, 0.05, y + HIGH + 0.12, y + HIGH + 0.18, IRON, false, false); D.quad(F.P(s - 0.035, -0.036, y + HIGH + 0.12), F.P(s - 0.035, -0.036, y - 0.1), F.P(s + 0.035, -0.036, y - 0.1), F.P(s + 0.035, -0.036, y + HIGH + 0.12), ...U, IRON); };
    for (let k = i ? 1 : 0; k <= n; k++) post(k * step);
    for (let k = 0; k < n; k++) { const a = k * step, e = a + step, y0 = g(a), y1 = g(e), bar = (o, h, d, s) => { const q = [F.P(a, o, y0 + h), F.P(e, o, y1 + h), F.P(e, o, y1 + h + d), F.P(a, o, y0 + h + d)]; T.quad(...(s > 0 ? q : [q[1], q[0], q[3], q[2]]), ...U, IRON); }; for (const h of [0.14, HIGH - 0.16]) { bar(0.02, h, 0.045, 1); bar(-0.02, h, 0.045, -1); T.quad(F.P(a, 0.02, y0 + h + 0.045), F.P(e, 0.02, y1 + h + 0.045), F.P(e, -0.02, y1 + h + 0.045), F.P(a, -0.02, y0 + h + 0.045), ...U, IRON); }
      // hoops: every two pickets joined by a half round over the upper rail, a shorter picket within each
      const m = Math.round(step / 0.24), w = step / m, r = 0.009, yy = (s) => y0 + (y1 - y0) * (s - a) / step, rod = (s, h) => { const y = yy(s); F.flat(D, s - r, s + r, y + 0.06, y + h, r, IRON); D.quad(F.P(s + r, -r, y + 0.06), F.P(s - r, -r, y + 0.06), F.P(s - r, -r, y + h), F.P(s + r, -r, y + h), ...U, IRON); for (const k of [-1, 1]) D.quad(F.P(s + k * r, k * r, y + 0.06), F.P(s + k * r, -k * r, y + 0.06), F.P(s + k * r, -k * r, y + h), F.P(s + k * r, k * r, y + h), ...U, IRON); };
      for (let j = 0; j < m; j++) { const c = a + (j + 0.5) * w, R = w * 0.36, top = HIGH - R, y = yy(c); rod(c - R, top); rod(c + R, top); rod(c, HIGH - 0.2);
        for (let i = 0; i < 4; i++) { const Q = (t, q, o) => F.P(c - Math.cos(t) * q, o, y + top + Math.sin(t) * q), t0 = i * Math.PI / 4, t1 = t0 + Math.PI / 4, A = R - r, B = R + r; for (const o of [r, -r]) { const v = [Q(t0, A, o), Q(t1, A, o), Q(t1, B, o), Q(t0, B, o)]; D.quad(...(o < 0 ? v.reverse() : v), ...U, IRON); } D.quad(Q(t0, B, r), Q(t1, B, r), Q(t1, B, -r), Q(t0, B, -r), ...U, IRON); } } }
  }
}

// The corner bay and the glazed link with the entrance, one design for the four halls; places and heights come from LINKS in easthalls.js (lidar 2017). By eye from the pages named at the top:
// every storey of the bay is a belt of pale stone, folded round the corners, with one upright window to a side and brick between the belts; the link has two fields of glass to a storey between a pier and two jambs,
// a plain fascia, and below it three pairs of dark leaves deep under a flat arch and a thin white canopy with a rounded front. The depth of the entrance is a guess.
const BELT = [[0.62, 3.2], [4.55, 6.62], [7.8, 9.87], [11.05, 13.12]], DOORWAY = { m: 0.62, top: 2.62, rise: 0.55, deep: 0.5 }; // [m]: jamb on either side
// The names stand over the arch in the pictures of Keough, O'Neill Family and Welsh Family; at McGlinn a tree hides the place: assumed
export function links(P, gbs, tint, { bay: [u, v], top, link: [u0, u1, at], n, name }) {
  const T = gbs.trim, G = gbs.plain, pts = octagon(u, v, 2.3);
  prism(P, gbs, pts, top - 0.45, top, { tint, cap: 0.1 });
  pts.forEach((p, i) => { const F = new Face(P(...p), P(...pts[(i + 1) % 8])), L = F.L; let y = -1.5;
    if (i > 2 && i < 6) { F.wall(G, 0, L, y, top - 0.4, [], 0, tint, true); return; } // inside the wing
    for (const [a, e] of BELT) { F.wall(G, 0, L, y, a, [], 0, tint, true); y = e; const h = { a: 0.35, b: L - 0.35, y0: a + 0.2, y1: e - 0.2 }; F.wall(T, -0.02, L + 0.02, a, e, [h], 0.05, PALE);
      F.fill(gbs, h, 0.05, { z: 0.17, rev: shade(PALE, 0.8), frame: METAL, t: 0.055, w: 0.055, ny: [h.y0 + (h.y1 - h.y0) * 0.36], sill: null }); F.box(T, -0.045, L + 0.045, 0, 0.11, a - 0.02, a + 0.12, PALE); F.box(T, -0.035, L + 0.035, 0, 0.09, e - 0.06, e + 0.04, PALE); }
    F.wall(G, 0, L, y, top - 0.4, [], 0, tint, true); });
  const F = new Face(P(u1, at), P(u0, at)), L = F.L, c = L / 2, o = 0.22, D = DOORWAY, CON = [0.43, 0.365, 0.275], TAUPE = [0.135, 0.12, 0.10], N = gbs.fine || T, one = [1, 1, 1], h = { a: D.m, b: L - D.m, y0: -0.5, y1: D.top, r: D.rise };
  const hs = [0, 1, 2].flatMap((i) => [0, 1].map((k) => ({ a: k ? c + 0.1 : 0.22, b: k ? L - 0.22 : c - 0.1, y0: 3.95 + i * 3.05, y1: 6.5 + i * 3.05 })));
  F.wall(T, 0, L, -1.5, n + 0.5, [h, ...hs], o, CON); F.box(T, 0, L, -0.6, o + 0.06, n + 0.5, n + 0.6, METAL, false, false); F.box(T, 0, L, o, o + 0.05, n - 1.2, n - 1.12, LIME_D);
  for (const q of hs) F.fill(gbs, q, o, { z: 0.16, rev: shade(CON, 0.8), frame: METAL, t: 0.07, w: 0.06, nx: [0.5], ny: [q.y0 + 0.62, q.y0 + 1.9], sill: null });
  // doors in taupe metal: two leaves with glazing bars between side lights; a ledge and the hall's name over the arch
  F.fill(gbs, h, o, { z: D.deep, rev: shade(CON, 0.8), frame: TAUPE, t: 0.1, w: 0.1, nx: [0.3, 0.7], ny: [2.2], sill: null, glass: [0.7, 0.7, 0.72] }); const z = o - D.deep + 0.05, w = h.b - h.a; F.flat(T, h.a, h.b, 0, 0.26, z + 0.004, TAUPE); T.quad(F.P(h.a, o, 0.015), F.P(h.b, o, 0.015), F.P(h.b, z - 0.05, 0.015), F.P(h.a, z - 0.05, 0.015), ...U, [0.40, 0.38, 0.34]);
  for (const e of [-1, 1]) { const m = c + e * w * 0.1, k = w * 0.1; for (const [p, r] of [[m - k, m - k + 0.13], [m + k - 0.13, m + k]]) F.box(T, p, r, z, z + 0.05, 0.02, 2.16, TAUPE); F.box(T, m - k, m + k, z, z + 0.05, 0.02, 0.32, TAUPE); F.box(T, m - k, m + k, z, z + 0.05, 2.03, 2.16, TAUPE); F.box(N, m - 0.02, m + 0.02, z, z + 0.04, 0.3, 2.04, TAUPE); F.box(N, m - k, m + k, z, z + 0.04, 1.2, 1.25, TAUPE); F.box(N, c + e * 0.08 - 0.015, c + e * 0.08 + 0.015, z + 0.05, z + 0.12, 0.95, 1.3, [0.5, 0.49, 0.46]);
    const f = c + e * w * 0.35; F.box(N, f - 0.03, f + 0.03, z, z + 0.04, 0.26, 2.2, TAUPE); F.box(N, f - w * 0.15, f + w * 0.15, z, z + 0.04, 1.2, 1.25, TAUPE); }
  F.box(T, 0, L, o, o + 0.1, 3.7, 3.84, shade(CON, 1.06)); if (name) nameOn(N, F, name, c, 3.36, o + 0.004, shade(CON, 0.42), { H: 0.2, W: Math.min(L - 0.9, name.length * 0.235), depth: 0.008, bevel: 0.002 });
  { // the white canopy: a deep fascia broken once in the middle, a lip along its top, a spout over the break
    const y = 2.27, d = 0.4, WH = [0.66, 0.65, 0.61], E = [[0.02, 0.95], [L * 0.5, 1.75], [L - 0.02, 1.75]]; for (let i = 0; i < 2; i++) { const [a, r] = E[i], [e, t] = E[i + 1], at = (s, x, v) => F.P(s, o + x, v);
      T.quad(at(a, r, y), at(e, t, y), at(e, t, y + d), at(a, r, y + d), ...U, WH); T.quad(at(a, r + 0.04, y + d - 0.07), at(e, t + 0.04, y + d - 0.07), at(e, t + 0.04, y + d + 0.02), at(a, r + 0.04, y + d + 0.02), ...U, shade(WH, 1.05)); T.quad(at(a, r + 0.04, y + d + 0.02), at(e, t + 0.04, y + d + 0.02), at(e, 0, y + d + 0.02), at(a, 0, y + d + 0.02), ...U, WH); T.quad(at(a, 0, y), at(e, 0, y), at(e, t, y), at(a, r, y), ...U, shade(WH, 0.85)); T.quad(at(a, r, y + d - 0.07), at(e, t, y + d - 0.07), at(e, t + 0.04, y + d - 0.07), at(a, r + 0.04, y + d - 0.07), ...U, shade(WH, 0.6)); }
    F.box(N, L * 0.5 - 0.1, L * 0.5 + 0.1, o + 1.7, o + 1.98, y + d - 0.12, y + d - 0.02, WH); }
}
