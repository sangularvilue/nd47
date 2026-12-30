// Coleman-Morse Center, 2001. Page looked at (nothing of it is copied): tour.nd.edu coleman-morse-center, one picture of a front.
// Roofs, gables and the two entrance bays: lidar (USGS 2017). The picture is taken as the south front, where the walk leads to the bay; the north bay, which the lidar shows alike, is given the same parts: assumed.
import { TER, baseOf } from '../terrain.js';
import { GLOW } from './south.js';
import { DARK, lean } from './sash.js';
import { leads } from './panes.js';
import { Face, LIME, LIME_D, U, arc, band, gable, glaze, pane, portal, prism, shade, stoneBay, turn, win } from './eastparts.js';

export const COLEMAN = 152173981;
const X = -129.7, OUT = 1.4, HALF = 3.7, K = 6.9 / 6.0, EAVE = 10.4, PEAK = 14.3; // the bay: middle, how far out, half width; slope and eave of the range behind
const ROWS = [[1.1, 3.15], [4.8, 6.7], [8.1, 9.8]];
const fronts = (b) => { const P = turn(b.ax); return [[new Face(P(-143.1, -278.3), P(-110.7, -278.3)), (u) => u + 143.1, 1], [new Face(P(-110.7, -225.7), P(-143.1, -225.7)), (u) => -110.7 - u, -1]]; };
const side = (u) => [win(u, 1.5, ...ROWS[0], { n: 2, ring: 0.2, z: 0.2 }), win(u, 1.3, ...ROWS[1], { n: 2, ring: 0.2, z: 0.2 }), win(u, 1.3, ...ROWS[2], { n: 2, ring: 0.2, z: 0.2 })];
const HOLES = [-140.3, -136.4]; // columns of windows left of the bay

export function prepareColeman(data) {
  const b = data.buildings.find((q) => q.id === COLEMAN); if (!b?.w) return; b.coleman = true; b.noGear = true; /* none in the west court (aerial) */ b.signAt = [...turn(b.ax)(-145.6, -283.6), 0, -1]; // clear of the bicycle racks
  const P = turn(-b.ax), F = fronts(b);
  b.plan = (w) => {
    const p = P(w[0], w[1]), q = P(w[2], w[3]), k = Math.abs(p[1] + 278.3) < 0.3 && Math.abs(q[1] + 278.3) < 0.3 ? 0 : Math.abs(p[1] + 225.7) < 0.3 && Math.abs(q[1] + 225.7) < 0.3 ? 1 : -1, [a, c] = [p[0], q[0]].sort((m, n) => m - n);
    if (w[6] > 0 && Math.abs(p[0] - q[0]) < 0.1 && [-121.1, -116].some((u) => Math.abs(p[0] - u) < 0.1)) return 'own'; // the ranges run on here in one plane: no gable, no coping
    if (k < 0 || a < -143.3 || c > -110.5) return null; const at = (u) => (k ? p[0] - u : u - p[0]);
    return { win: [], holes: HOLES.filter((u) => u > a && u < c).flatMap((u) => side(at(u)).map((h) => [h.a, h.y0, h.b, h.y1])), gable: w[6] > 0 ? [] : undefined, belt: [0.6, 0.76] };
  };
  b.rf = (b.rf || []).filter((f) => { const m = b.m[f[1]]; return !(f[0] === 1 && f[4] > 4.2 && Math.abs(P(m[0] + Math.cos(b.ax) * f[2], m[1] + Math.sin(b.ax) * f[2])[0] + 129.7) < 2.5); }); // the bays, which the survey tool reads as wide dormers
  b.pipes = ([x, y]) => { const [u, v] = P(x, y); return (Math.abs(v + 278.3) < 1.2 || Math.abs(v + 225.7) < 1.2) && Math.abs(u + 125.4) > 0.4 && u > -143; };
  for (const [[f, s], v] of [[F[0], 6.6], [F[1], 4.6]]) data.roads.push({ t: 'footway', f: 1, w: 4, br: 0, n: '', p: [f.xy(s(X), OUT + 0.3), f.xy(s(X), v + 1.2)] }); // from the surveyed walks to the doors
}
export const colemanSolids = (b) => fronts(b).map(([F, s]) => { const m = s(X), h = HALF + 0.3; return [F.xy(m - h, 0), F.xy(m + h, 0), F.xy(m + h, OUT + 0.3), F.xy(m - h, OUT + 0.3)]; });

const G0 = (F, s, o, y) => F.P(s, o, y);
const lozenge = (F, T, s, y, r, o, col = LIME_D) => { T.quad(F.P(s, o, y - r), F.P(s + r, o, y), F.P(s, o, y + r), F.P(s - r, o, y), ...U, col); const q = r * 0.55; T.quad(F.P(s, o + 0.004, y - q), F.P(s + q, o + 0.004, y), F.P(s, o + 0.004, y + q), F.P(s - q, o + 0.004, y), ...U, LIME); };

export function drawColeman(b, gbs, tint) {
  if (!b.coleman) return; gbs = lean(gbs); const T = gbs.trim, fine = gbs.fine || T, base = baseOf(b);
  for (const [F, S, d] of fronts(b)) {
    for (const u of HOLES) for (const h of side(S(u))) { glaze(F, gbs, h, 0); const c = (h.a + h.b) / 2, ty = h.y1 - 0.62; F.flat(fine, h.a, h.b, ty - 0.05, ty + 0.05, -0.135, [0.44, 0.405, 0.335]); for (const [a, e] of [[h.a, c - 0.06], [c + 0.06, h.b]]) { leads(F, gbs, a, e, h.y0, ty, -0.2, 2, 3); leads(F, gbs, a, e, ty, h.y1, -0.2, 2, 2); } }
    { const s = S(-143.1); F.box(gbs.plain, ...(d > 0 ? [s - 0.25, s + 0.02] : [s - 0.02, s + 0.25]), -0.9, -0.03, 6.5, 7.6, tint, true, false); } // the low range's roof stopped short of this corner: a slit of sky
    // stone fields with three lights over three and lozenges between them, on the wall beside the bay and on the gable of the east range
    for (const [u, y0, rows, y1] of [[-123.3, 2.2, [[2.7, 4.75], [6.6, 8.8]], 9.2], [-116.1, 0.76, [[1.2, 3.2], [4.9, 7.0], [8.8, 10.9]], 11.5]]) { const s = S(u); stoneBay(F, gbs, s, 3.1, y0, y1, rows, 3, 0); for (const [a, e] of rows) for (let i = 0; i < 3; i++) leads(F, gbs, s - 1.25 + i * 0.8333 + 0.07, s - 1.25 + (i + 1) * 0.8333 - 0.07, a, e, 0.17, 2, 5); for (let i = 1; i < rows.length; i++) { const y = (rows[i - 1][1] + rows[i][0]) / 2; for (const e of [-0.62, 0.62]) { F.box(fine, s + e - 0.5, s + e + 0.5, 0.16, 0.2, y - 0.52, y + 0.52, LIME); lozenge(F, T, s + e, y, 0.34, 0.21); } } }
    pane(F, gbs, S(-116.1), 0.7, 13.2, 14.6, 0, 1);
    // ---- the entrance bay
    const m = S(X), G = new Face(F.xy(m, OUT), F.xy(m + 1, OUT)), h = { a: m - 0.95, b: m + 0.95, y0: -1.5, y1: 2.05, r: 1.4, pt: true }, g = Math.max(TER.h(...G.xy(-1, 0.2)), TER.h(...G.xy(1, 0.2))) - base + 0.06;
    gable(F, gbs, m - HALF, m + HALF, 0, OUT, -1.5, 10.1, PEAK, [h, win(m, 1.3, 9.3, 10.05, { n: 2, ring: 0, z: 0.15 })], tint, { back: OUT + (PEAK - EAVE) / K + 0.2, slit: [0.35, 1.1, 1] });
    portal(F, gbs, m, 1.9, OUT, { spring: 2.05, rise: 1.4, deep: 0.55, ring: 0.42, y0: g, oak: [0.21, 0.08, 0.035], head: 1.98 }); { const c = arc(h, 8), o = OUT - 0.55 + 0.03; for (let i = 0; i < 8; i++) T.quad(G0(F, c[i][0], o, 1.95), G0(F, c[i + 1][0], o, 1.95), G0(F, c[i + 1][0], o, c[i + 1][1]), G0(F, c[i][0], o, c[i][1]), ...U, [0.21, 0.08, 0.035]); F.flat(fine, m - 0.03, m + 0.03, g, 3.42, OUT - 0.5, DARK); } // the leaves go up into the arch F.box(T, m - 1.5, m + 1.5, OUT - 0.5, OUT + 0.55, g - 0.6, g, LIME_D);
    for (const e of [-1, 1]) { // panels beside the arch, lanterns, buttresses with sloping stone tops
      F.box(T, ...[m + e * 1.0, m + e * 1.42].sort((p, q) => p - q), OUT, OUT + 0.1, 3.1, 4.15, LIME); lozenge(F, fine, m + e * 1.2, 3.65, 0.17, OUT + 0.105);
      const L = m + e * 2.25; F.box(T, L - 0.13, L + 0.13, OUT + 0.08, OUT + 0.32, 2.3, 2.72, GLOW); F.box(T, L - 0.17, L + 0.17, OUT, OUT + 0.36, 2.72, 2.82, DARK); F.box(fine, L - 0.15, L + 0.15, OUT + 0.06, OUT + 0.34, 2.24, 2.3, DARK); for (const k of [-0.13, 0.11]) F.box(fine, L + k, L + k + 0.02, OUT + 0.08, OUT + 0.34, 2.3, 2.72, DARK);
      const [a, c] = [m + e * (HALF - 0.75), m + e * (HALF + 0.05)].sort((p, q) => p - q);
      for (const [o, y0, y1, up] of [[0.62, -1.5, 3.9, 0.55], [0.32, 3.9, 7.4, 0.6]]) { F.box(gbs.plain, a, c, OUT, OUT + o, y0, y1, tint, true, false); T.quad(F.P(a - 0.04, OUT + o + 0.05, y1), F.P(c + 0.04, OUT + o + 0.05, y1), F.P(c + 0.04, OUT, y1 + up), F.P(a - 0.04, OUT, y1 + up), ...U, LIME); F.box(T, a - 0.04, c + 0.04, OUT, OUT + o + 0.05, y1 - 0.14, y1, LIME); T.tri(F.P(c + 0.04, OUT + o + 0.05, y1), F.P(c + 0.04, OUT, y1), F.P(c + 0.04, OUT, y1 + up), ...U.slice(0, 3), LIME_D); T.tri(F.P(a - 0.04, OUT, y1), F.P(a - 0.04, OUT + o + 0.05, y1), F.P(a - 0.04, OUT, y1 + up), ...U.slice(0, 3), LIME_D); }
    }
    band(F, T, { ...h, y1: 2.05 }, OUT + 0.17, 0.5, 0.62, LIME);
    // the oriel on its corbel: two lights in front, one on either cant, panels with lozenges over them
    for (let i = 0; i < 4; i++) { const k = i / 4; F.box(T, m - 0.55 - 0.75 * k, m + 0.55 + 0.75 * k, OUT, OUT + 0.2 + 0.42 * k, 4.15 + i * 0.2, 4.35 + i * 0.2, i % 2 ? LIME_D : LIME); }
    const Q = (s, o) => G.xy(s, o), pts = [[-1.4, 0], [-0.82, 0.68], [0.82, 0.68], [1.4, 0]];
    prism(Q, gbs, pts, 4.95, 8.75, { stone: LIME, tint, skip: [3], cap: 0.2, wins: (i, L) => [win(L / 2, i === 1 ? 1.3 : 0.58, 5.2, 7.2, { n: i === 1 ? 2 : 1, ring: 0, z: 0.12 })] });
    for (let i = 0; i < 3; i++) { const E = new Face(Q(...pts[i]), Q(...pts[i + 1])); E.box(T, -0.03, E.L + 0.03, 0, 0.07, 7.42, 7.54, LIME); for (const s of i === 1 ? [E.L / 2 - 0.4, E.L / 2 + 0.4] : [E.L / 2]) lozenge(E, T, s, 8.1, 0.32, 0.012); }
  }
}
