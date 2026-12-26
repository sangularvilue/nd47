// Keough, O'Neill Family, McGlinn and Welsh Family: four halls of one plan on the West Quad, 1996 and 1997.
// Pages looked at, nothing of them copied: tour.nd.edu/locations and residentiallife.nd.edu, the four halls; all show the north side. From them: upright two-light windows with a cross bar, small square ones
// between them, tall dark lounge windows on the ground floor of the western wing, a stone band at the lower third of the ground floor windows, thin stone lines over the window heads, a gable hung with slates that stands
// back behind a pale coping and is split by a dark slot, pale gutters and leaders. Walls, eaves, ridges and the four storeys: lidar 2017 and the survey.
// Assumed: spacing along the long sides, everything on the south sides (as on the north), the same gable on every end.
import { Face, LIME, U, turn, win, shade } from './eastparts.js';
import { TER, baseOf } from '../terrain.js';

export const WEST = [76245802, 76245842, 76245786, 76245815];
const ROWS = [[1.03, 2.05], [4.75, 1.65], [8.0, 1.65], [11.25, 1.65]], WIDE = 1.35, PITCH = 3.45, CROSS = 12; // sill and height of each storey
const BELTS = [[0.62, 0.74], [1.35, 1.75], [3.42, 3.47], [6.66, 6.71], [9.92, 9.97]], PALE = [0.60, 0.575, 0.52], WHITE = [0.66, 0.65, 0.62], SLOT = [0.03, 0.03, 0.032], METAL = [0.035, 0.034, 0.034];

// outlines of the wings: the surveyed outline lies up to three metres off their walls, and the paving under it showed as strips beside the lawn
const feet = (b) => { const P = turn(b.ax), uv = turn(-b.ax); return b.m.map(([x, y, p, q, t]) => { const [u, v] = uv(x, y), hu = t ? q : p, hv = t ? p : q; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => P(u + i * hu, v + j * hv)); }); };

export function prepareWestQuad(data) {
  for (const b of data.buildings) {
    if (!WEST.includes(b.id) || !b.w) continue; const uv = turn(-b.ax), doors = (data.doors || []).filter((d) => d[5] === b.id), vmax = Math.max(...b.w.map((w) => uv(w[0], w[1])[1]));
    const west = { tall: [], gables: [] }; b.west = west; b.foot = feet(b); b.flush = true; b.fascia = b.pale = WHITE; /* eaves boards, gutters and leaders are painted white in the pictures */ b.lean = (g) => ({ ...g, plain: g.blend || g.plain }); // light, dark and grey bricks laid at random
    for (const w of b.w) if (w[6] > 0) { west.gables.push([[w[0], w[1]], [w[2], w[3]], w[5], w[6]]); w[6] = 0; }
    b.plan = ([x0, y0, x1, y1, z0, z1]) => {
      const L = Math.hypot(x1 - x0, y1 - y0), lo = Math.max(z0, 0), out = [], tall = []; if (z1 - lo < 2.6 || L < 2.2) return { win: [], belts: z0 <= 0 && z1 > 13 ? BELTS : null };
      const p = uv(x0, y0), q = uv(x1, y1), d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], north = -d[0] > 0.9, east = d[1] > 0.9 || d[1] < -0.9 ? d[1] > 0.9 : false; // outside is on the right hand: a north wall runs west, an east wall north
      const free = (s, w) => !doors.some((e) => { const x = uv(e[0], e[1]), a = (x[0] - p[0]) * d[0] + (x[1] - p[1]) * d[1], o = Math.abs((x[0] - p[0]) * d[1] - (x[1] - p[1]) * d[0]); return o < 0.9 && Math.abs(a - s) < w / 2 + 1.7; });
      const put = (s, y, w, h) => { if (s - w / 2 < 0.35 || s + w / 2 > L - 0.35 || y < lo + 0.3 || y + h > z1 - 0.35 || (y < 3 && !free(s, w))) return; out.push([s, y, w, h, CROSS]); };
      const lounge = (s, w, y, h) => { if (s - w / 2 > 0.3 && s + w / 2 < L - 0.3 && free(s, w)) tall.push([s - w / 2, y, s + w / 2, y + h]); }, up = ROWS.slice(1), front = north && Math.abs(p[1] - vmax) < 1.2;
      if (L > 10.8 && L < 11.6 && z1 > 13) {
        if (front) { for (const [y, h] of up) for (const s of [1.6, 6.3]) put(s, y, WIDE, h); lounge(1.6, 1.4, 0.45, 3.0); lounge(3.85, 1.6, 0.45, 3.0); lounge(6.45, 1.9, 0.45, 3.0); } // the western wing: three tall windows, a bare pier to the right of them
        else for (const [y, h] of ROWS) { put(3.6, y, WIDE, h); put(5.4, y + h - 0.95, 0.6, 0.75); put(8.1, y, WIDE, h); }
      } else {
        const N = Math.max(1, Math.round(L / PITCH)), B = L / N, side = east && z0 <= 0 && z1 > 13 && Math.abs(q[1] - vmax) < 1.2; // the side of the western wing towards the entrance
        for (const [y, h] of side ? up : ROWS) { for (let i = 0; i < N; i++) put((i + 0.5) * B, y, WIDE, h); for (let i = 0; i + 1 < N; i += 2) put((i + 1) * B, y + h - 0.95, 0.6, 0.75); }
        if (side) for (let i = 0; i < N; i++) lounge((i + 0.5) * B, i > N - 3 ? 1.9 : 1.6, 0.6, 2.6);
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
    const F = new Face(p, q), L = F.L, m = L / 2, o = -0.27, top = e + r + 0.02, C = [0.085, 0.100, 0.135];
    T.tri(F.P(0, o, e), F.P(L, o, e), F.P(m, o, top), ...U.slice(0, 3), C); // blue grey slate as the pictures show it; the tile of the roofs has green and purple ones
    if (gbs.fine && !gbs.lite) { const G = gbs.fine, h = 0.21, w = 0.62, n = Math.floor((top - e) / h), rnd = (i, s, j) => Math.abs(Math.sin(i * 7.13 + s * 31.7 + j * 17.9) * 9341.7) % 1; for (let i = 0; i < n; i++) { const y = e + i * h, a = (y + h - e) / (top - e) * m + 0.1, a0 = (y - e) / (top - e) * m + 0.1; if (L - a - a < 0.2) break; G.quad(F.P(a0, o + 0.014, y), F.P(L - a0, o + 0.014, y), F.P(L - a, o + 0.014, y + h), F.P(a, o + 0.014, y + h), ...U, C.map((v) => v * 0.6)); // close by every slate by itself: its lower edge stands out over the row below, none lies quite like the next
        const c0 = a + (i % 2) * w / 2, u = w / 2; for (let s = c0 + Math.floor((a0 - c0) / u) * u; s < L - a0; s += u) { const p0 = Math.max(s + 0.005, a0), p1 = Math.min(s + u - 0.005, L - a0), q0 = Math.max(p0, a), q1 = Math.min(p1, L - a); if (q1 - q0 < 0.04) continue; // two of them to a patch of colour
          const g = Math.abs(Math.sin(i * 12.99 + (c0 + Math.floor((s - c0) / w + 0.01) * w) * 78.23) * 43758.5) % 1, k = (g < 0.24 ? 1.4 + g * 1.6 : g < 0.34 ? 0.72 : 1) * (0.8 + 0.4 * rnd(i, s, 1)), z = o + 0.024 + 0.006 * rnd(i, s, 2), d = 0.008 * (rnd(i, s, 3) - 0.5), l = 0.014 * (rnd(i, s, 4) - 0.3); G.quad(F.P(p0, z - d, y - 0.012 + l), F.P(p1, z + d, y - 0.012 + l), F.P(q1, o + 0.017, y + h), F.P(q0, o + 0.017, y + h), ...U, C.map((v) => v * k)); } } }
    { const h = 0.21, w = 0.62, n = Math.floor((top - e) / h); for (let i = 1; i < n; i++) { const y = e + i * h, a = (y + h - e) / (top - e) * m + 0.1; for (let s = a + (i % 2) * w / 2; s + w < L - a; s += w) { const k = Math.abs(Math.sin(i * 12.99 + s * 78.23) * 43758.5) % 1; if (k < 0.34) T.quad(F.P(s, o + 0.012, y), F.P(s + w, o + 0.012, y), F.P(s + w, o + 0.012, y + h), F.P(s, o + 0.012, y + h), ...U, C.map((v) => v * (k < 0.24 ? 1.4 + k * 1.6 : 0.72))); } } } // paler and darker slates among the others, a patchwork in the pictures
    F.box(T, -0.05, L + 0.05, -0.34, 0.07, e - 0.12, e + 0.1, PALE); // coping of the wall before it
    for (const k of [1, -1]) { const s = (t, d) => m - k * m * (1 - t) - k * d, v = [F.P(s(0, 0.12), o + 0.05, e), F.P(m, o + 0.05, top - 0.02), F.P(m, o + 0.05, top + 0.16), F.P(s(0, 0.12), o + 0.05, e + 0.16)]; T.quad(...(k > 0 ? v : [v[1], v[0], v[3], v[2]]), ...U, [0.12, 0.125, 0.135]); } // lead along the two edges
    F.box(T, m - 0.15, m + 0.15, o - 0.3, 0.085, e - 0.75, e + 0.13, SLOT); F.flat(T, m - 0.15, m + 0.15, e + 0.1, top - 0.1, o + 0.03, SLOT);
  }
  // two pale leaders down the side of the western wing
  for (const w of b.w) { const L = Math.hypot(w[2] - w[0], w[3] - w[1]); if (L < 25 || w[4] > 0 || w[5] < 13) continue; const F = new Face([w[0], w[1]], [w[2], w[3]]), a = L / Math.round(L / PITCH); for (const s of [a * Math.round(L * 0.25 / a), L - 0.35]) F.box(T, s - 0.055, s + 0.055, 0.03, 0.14, 0.1, w[5] - 0.2, WHITE); }
}

// Things that stand by themselves before two halls. McGlinn: a low block of brown stone with a pale round post beside it on a concrete slab, in the lawn before the entrance (what it is, the page does not say; place: NAIP 2022).
// Ryan: the black iron fence of the bed before the bicycles (residentiallife.nd.edu, tour.nd.edu, Ryan Hall). Its line: a camera fitted to eight edges of the hall in the page's view (off by 3 pixels in 2000) puts the posts on the pale kerb
// in NAIP 2022, 2.0 to 2.5 m apart and 1.05 m high all along; both ends of the line are the last posts seen there.
const MCGLINN = 76245786, RYAN = 152173957, BLOCK = [-249.2, -526.2, 0.55], FENCE = [[[-45.6, -603.7], [-45.7, -607], [-45.1, -613], [-42.7, -619.5], [-39.8, -625.3], [-38, -629]]], HIGH = 0.95, IRON = [0.012, 0.012, 0.013];
const slab = () => { const [x, y, a] = BLOCK, d = [Math.cos(a), Math.sin(a)]; return new Face([x, y], [x + d[0], y + d[1]]); };
const ring4 = (F, s0, s1, o0, o1) => [F.xy(s0, o0), F.xy(s1, o0), F.xy(s1, o1), F.xy(s0, o1)];
export function looseSolids(b) {
  if (b.id === MCGLINN) return [Object.assign(ring4(slab(), -1.0, 1.0, -0.6, 0.6), { low: true }), Object.assign(ring4(slab(), 1.1, 1.8, -0.35, 0.35), { low: true })];
  if (b.id === RYAN) return FENCE.flatMap((l) => l.slice(1).map((q, i) => { const F = new Face(l[i], q); return Object.assign(ring4(F, 0, F.L, -0.06, 0.06), { low: true }); }));
  return [];
}
export function drawLoose(b, gbs) {
  if (b.id === MCGLINN) {
    const F = slab(), T = gbs.trim, y = TER.h(BLOCK[0], BLOCK[1]) - baseOf(b), S = [[0.20, 0.155, 0.105], [0.235, 0.185, 0.13], [0.17, 0.13, 0.09]], C = [0.50, 0.485, 0.45]; F.box(T, -1.5, 2.1, -1.0, 1.0, y - 0.3, y + 0.05, C, false, false);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const a = -1 + k * 0.5 + (i % 2 && k ? -0.18 : 0), e = k === 3 ? 1 : -1 + (k + 1) * 0.5 + (i % 2 ? -0.18 : 0); F.box(T, a + 0.006, e - 0.006, -0.6, 0.6, y + 0.05 + i * 0.24, y + 0.284 + i * 0.24, S[(i * 5 + k * 7) % 3], false, false); } // courses of rough stones
    F.box(T, -1.0, 1.0, -0.6, -0.595, y + 0.05, y + 1.0, S[0], false, false); const N = 14, at = (i, r) => [1.45 + Math.cos(i / N * 6.2832) * r, Math.sin(i / N * 6.2832) * r], P = ([s, o], h) => F.P(s, o, h);
    for (let i = 0; i < N; i++) { const a = at(i, 0.33), c = at(i + 1, 0.33), l = 0.5; T.quad(P(c, y), P(a, y), P(a, y + 0.85), P(c, y + 0.85), ...U, C); T.tri(P(a, y + 0.85), F.P(1.45, 0, y + 0.88), P(c, y + 0.85), ...U.slice(0, 3), shade(C, 1 + l * 0.1)); }
  }
  if (b.id === RYAN) for (const l of FENCE) for (let i = 0; i + 1 < l.length; i++) {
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
