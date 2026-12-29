// What stands at the foot of the north halls, drawn only close by: condensers on their slabs, a standpipe, cellar windows, field stones, names cut over two doors; and two low iron fences.
// Looked at, nothing of them is copied: tour.nd.edu zahm-hall, cavanaugh-hall, breen-phillips-hall, saint-edwards-hall, keenan-hall; residentiallife.nd.edu. Places of condensers, stones and fences: Indiana imagery 2022.
// Assumed: the make of the condensers, the place of Breen-Phillips' one and of the cellar windows between the seen ones, the height of the fences (that of Ryan's).
import { TER, baseOf } from '../terrain.js';
import { hash1 } from '../geo.js';
import { Face, LIME, LIME_D } from './sash.js';
import { rock } from './outdoors2.js';

const CAVANAUGH = 152170415, ZAHM = 16214779, BP = 152170417, FARLEY = 152173979;
export const ZAHM_FENCE = [[151.95, 26.9], [152.7, 11.1]], EDWARD_FENCE = [[77.3, 24.3], [84.3, 25.4], [91.2, 25.9], [98.7, 25.8], [101.9, 25.2]];
// wall in the hall's own axes, then what stands before it: ac [along, out, half width], pipe [along], cellar [along, ...]; rocks in plan [x, y, radius]
const FOOT = {
  [CAVANAUGH]: [{ a: [169.3, -22.9], b: [169.3, -13], ac: [[2.7, 0.85, 0.42], [4.35, 0.85, 0.42], [6.6, 0.85, 0.42]] }, { a: [156.9, -58.9], b: [172.2, -58.9], pipe: [14.35] }, { a: [157, -31.1], b: [157, -50.9], ac: [[8.2, 0.8, 0.4]] }],
  [ZAHM]: [{ a: [157.2, 12.6], b: [171.4, 12.6], ac: [[1.0, 0.75, 0.42], [2.5, 0.75, 0.42]] }, { a: [169.65, 20.9], b: [169.65, 58.6], ac: [[14.6, 0.85, 0.48]] }, { rocks: [[170, 36.1, 0.42], [169.4, 30.6, 0.5], [168.1, 46.4, 0.3], [171.2, 26.9, 0.34], [175.4, 18.4, 0.3]] }],
  [BP]: [{ a: [250, -14.1], b: [250, -50], cellar: [5.6, 9.2, 16.9, 20.5, 24.6, 28.2, 32.2], ac: [[18.7, 0.9, 0.45]] }, { rocks: [[269.7, 21.4, 0.42], [291.2, 4.3, 0.36], [292.6, 3.4, 0.4]] }],
  [FARLEY]: [{ a: [262.6, 17.6], b: [262.6, 49], ac: [[5, 4.3, 0.85]] }],
};
const turn = (ax) => { const c = Math.cos(ax), s = Math.sin(ax); return (u, v) => [u * c - v * s, u * s + v * c]; };
const faces = (b) => { const P = turn(b.ax); return (FOOT[b.id] || []).map((w) => (w.a ? { ...w, F: new Face(P(...w.a), P(...w.b)) } : w)); };
/** what a walker goes round */
export const footSolids = (b) => faces(b).flatMap(({ F, ac = [] }) => ac.map(([s, o, r]) => [F.xy(s - r, o - r), F.xy(s + r, o - r), F.xy(s + r, o + r), F.xy(s - r, o + r)]));

const CASE = [0.44, 0.435, 0.40], SLOT = [0.10, 0.10, 0.095], SLAB = [0.40, 0.39, 0.36], RED = [0.24, 0.016, 0.012], IRON = [0.03, 0.03, 0.03], U = [[0, 0], [1, 0], [1, 1], [0, 1]];
export function drawFoot(b, gbs) {
  if (!FOOT[b.id]) return; const D = gbs.fine || gbs.detail || gbs.trim, base = baseOf(b);
  for (const { F, ac = [], pipe = [], cellar = [], rocks = [] } of faces(b)) {
    const g = (s, o) => TER.h(...F.xy(s, o)) - base, B = (...q) => F.box(D, ...q);
    for (const [s, o, r] of ac) { const y = g(s, o) + 0.06, h = r * 1.9, t = y + h; B(s - r - 0.12, s + r + 0.12, o - r - 0.12, o + r + 0.12, y - 0.3, y, SLAB); B(s - r, s + r, o - r, o + r, y + 0.04, t, CASE);
      for (let k = 0, n = 7; k < n; k++) { const q = y + 0.14 + (h - 0.32) * k / n, e = q + (h - 0.32) / n * 0.55; F.flat(D, s - r + 0.06, s + r - 0.06, q, e, o + r + 0.004, SLOT); for (const [x, d] of [[s + r + 0.004, 1], [s - r - 0.004, -1]]) { const w = [F.P(x, o + r - 0.06, q), F.P(x, o - r + 0.06, q), F.P(x, o - r + 0.06, e), F.P(x, o + r - 0.06, e)]; D.quad(...(d > 0 ? w : [w[1], w[0], w[3], w[2]]), ...U, SLOT); } }
      const n = 14, at = (i, q, z) => F.P(s + Math.cos(i / n * 6.2832) * q, o - Math.sin(i / n * 6.2832) * q, z); for (let i = 0; i < n; i++) { D.tri(at(0, 0, t + 0.004), at(i + 1, r * 0.78, t + 0.004), at(i, r * 0.78, t + 0.004), U[0], U[1], U[2], SLOT); if (i % 2) D.quad(at(i, r * 0.12, t + 0.02), at(i, r * 0.78, t + 0.02), at(i + 0.35, r * 0.78, t + 0.02), at(i + 0.35, r * 0.12, t + 0.02), ...U, CASE); } // grille over the fan
      B(s - 0.03, s + 0.03, 0, o - r, y + 0.2, y + 0.26, SLOT); B(s - 0.14, s + 0.02, 0, 0.1, y + 0.5, y + 0.8, CASE); } // its line and switch at the wall
    for (const s of pipe) { const y = g(s, 0.35), o = 0.36, n = 8, tube = (r, y0, y1, c) => { for (let i = 0; i < n; i++) { const p = (k, h) => F.P(s + Math.cos(k / n * 6.2832) * r, o - Math.sin(k / n * 6.2832) * r, h); D.quad(p(i, y0), p(i + 1, y0), p(i + 1, y1), p(i, y1), ...U, c); } }; tube(0.07, y - 0.1, y + 0.62, RED); tube(0.1, y + 0.62, y + 0.76, RED); tube(0.05, y + 0.76, y + 0.82, RED); for (const e of [-1, 1]) B(...[s + e * 0.08, s + e * 0.2].sort((p, q) => p - q), o - 0.045, o + 0.045, y + 0.645, y + 0.735, [0.36, 0.25, 0.1]); }
    for (const s of cellar) { const y = Math.max(g(s, 0.3) + 0.1, 0.02), t = Math.min(y + 0.52, 0.9); if (t - y < 0.25) continue; B(s - 0.52, s + 0.52, 0, 0.05, y - 0.08, y, LIME); F.flat(D, s - 0.45, s + 0.45, y, t, 0.004, [0.03, 0.034, 0.04]); for (const e of [-0.45, 0, 0.45]) B(s + e - 0.02, s + e + 0.02, 0, 0.025, y, t, IRON); B(s - 0.47, s + 0.47, 0, 0.025, t - 0.03, t + 0.01, LIME_D); }
    for (const [x, y, r] of rocks) rock(D, [x, y], r, TER.h(x, y) - base, [0.40, 0.37, 0.33].map((v) => v * (0.75 + 0.45 * hash1(x * 1.9))), x);
  }
}
