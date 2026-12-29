// LaFortune, Washington Hall, Crowley and Sorin from three to fifteen metres: what the pictures show at their doors and feet and the baked models lack or have wrong.
// Pages looked at (nothing of them is copied): tour.nd.edu lafortune-student-center, washington-hall, sorin-hall; residentiallife.nd.edu sorin-hall; science.nd.edu about/facilities (Crowley's west front).
// Called from extras/doors/halls.js after the older corrections: gqOut drops baked triangles, gqAdd draws. Frame of the hero models: a east, b south, y up over 223 m; colours linear.
import { edit, face as face0 } from '../extras/doors/masses.js';
const root = (c) => c.map((x) => Math.sqrt(x / 4)), enc = (c) => root(c).map((x) => Math.round(x * 255)), mul = (c, k) => c.map((x) => x * k);
const face = (M, P, c, r = 0.6) => face0(M, P, root(c), r);
const frame = (at, dir) => (s, o, y) => [at[0] + dir[1] * s + dir[0] * o, at[1] - dir[0] * s + dir[1] * o, y]; // s to the right as seen from outside, o out of the wall
function slab(M, F, s0, s1, o0, o1, y0, y1, col, r = 0.6) { // a box without its back
  if (s0 > s1) [s0, s1] = [s1, s0]; const q = (...P) => face(M, P.map((p) => F(...p)), col, r);
  q([s0, o1, y0], [s1, o1, y0], [s1, o1, y1], [s0, o1, y1]); q([s0, o0, y0], [s0, o1, y0], [s0, o1, y1], [s0, o0, y1]); q([s1, o1, y0], [s1, o0, y0], [s1, o0, y1], [s1, o1, y1]); q([s0, o1, y1], [s1, o1, y1], [s1, o0, y1], [s0, o0, y1]); q([s0, o0, y0], [s1, o0, y0], [s1, o1, y0], [s0, o1, y0]);
}
// half a round order: a profile [radius, out] swept round the arch; tone(i) colours stone by stone
function order(M, F, c, y, prof, n, tone, r = 0.8) {
  const at = (i, [q, o]) => { const t = i / n * Math.PI; return F(c - Math.cos(t) * q, o, y + Math.sin(t) * q); };
  for (let i = 0; i < n; i++) for (let k = 0; k + 1 < prof.length; k++) face(M, [at(i, prof[k]), at(i, prof[k + 1]), at(i + 1, prof[k + 1]), at(i + 1, prof[k])].reverse(), tone(i), r);
}
// a straight rail of iron between two points [s, o, y]
function rail(M, F, p, q, w = 0.022, c = IRON) {
  const W = [[-w, -w], [w, -w], [w, w], [-w, w]], flat = Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1]), at = (e, [i, j]) => (flat ? F(e[0], e[1] + i, e[2] + j) : F(e[0] + i, e[1], e[2] + j));
  for (let k = 0; k < 4; k++) { const a = W[k], b = W[(k + 1) % 4], P = [at(p, a), at(q, a), at(q, b), at(p, b)]; face(M, (flat ? q[0] < p[0] : q[1] > p[1]) ? P : P.reverse(), c, 0.5); }
}
const IRON = [0.028, 0.028, 0.03], OAK = [0.36, 0.16, 0.055], OAK_D = [0.22, 0.092, 0.032], PANE = [0.018, 0.022, 0.026], BRASS = [0.42, 0.33, 0.17], GLOW = [1.6, 1.2, 0.7], PINK = [0.50, 0.405, 0.35], PIPE = [0.12, 0.075, 0.055];

// ---- Crowley: the arch of the west front stands on two tall blocks of dressed stone with a moulded cap; two orders of brick in it, a roll of stone round them. One flat lintel of stone to each pair of windows; tall lights under a heavy rail
const PAIRS = [-3, -2, -1, 1, 2, 3].map((k) => k * 4.64), lime = (c) => /^lime/.test(c);
function crowOut(P, c) {
  if (lime(c) && P.every((p) => p[0] > 79.9 && p[0] < 81.2 && p[1] > 163.2 && p[1] < 167.7 && p[2] > 0.84 && p[2] < 5.3) && P.some((p) => p[2] > 0.95)) return true; // ring, imposts and loose blocks
  if (P.every((p) => p[0] > 80.6 && p[0] < 81.06 && p[1] > 149.2 && p[1] < 181.8)) { if (lime(c) && P.every((p) => p[2] > 4.05 && p[2] < 4.7)) return true; }
  if (c === 'd66') return true; // the white plate
  return c === 'plain' && P.every((p) => p[0] > 81.1 && p[0] < 81.2 && p[1] > 149.2 && p[1] < 181.8 && p[2] > 2.8 && p[2] < 3.0); // the bar in the middle
}
// block letters of flat strokes on a grid of 2 by 4, for the name over the door
const GLYPH = { A: '00 03 14 23 20|02 22', C: '24 04 00 20', E: '24 04 00 20|02 12', F: '24 04 00|02 12', H: '04 00|24 20|02 22', I: '14 10', L: '04 00 20', M: '00 04 12 24 20', O: '04 24 20 00 04', R: '00 04 24 22 02|12 20', S: '24 04 02 22 20 00', U: '04 00 20 24', W: '04 00 12 20 24', Y: '04 12 24|12 10' };
function sign(M, F, text, o, y, h, col, wide) { // wide: of the whole line
  const step = wide / text.length, w = step * 0.68, gap = step * 0.32, t = Math.min(h * 0.08, w * 0.17), L = text.length * (w + gap) - gap; let s = -L / 2; const q = (a, b) => { const [x, z] = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(x, z) || 1, [u, v] = [x / l * t, z / l * t]; face(M, [[a[0] - u + v, a[1] - v - u], [b[0] + u + v, b[1] + v - u], [b[0] + u - v, b[1] + v + u], [a[0] - u - v, a[1] - v + u]].map((p) => F(p[0], o, p[1])), col, 0.5); };
  for (const c of text) { for (const run of (GLYPH[c] || '').split('|')) { const P = run.split(' ').filter(Boolean).map((k) => [s + +k[0] / 2 * w, y + +k[1] / 4 * h]); for (let i = 0; i + 1 < P.length; i++) q(P[i], P[i + 1]); } s += w + gap; }
}
function crowley(l, Mesh) {
  const T = new Mesh(), L = new Mesh(), F = frame([81, 165.45], [-1, 0]), n = l ? 14 : 30, brick = (i) => mul([0.56, 0.44, 0.255], 0.9 + 0.2 * ((i * 0.618) % 1)), S = [0.98, 0.83, 0.74], WOOD = [0.15, 0.118, 0.092];
  order(T, F, 0, 3.26, [[1.1, -0.02], [1.1, 0.035], [1.30, 0.035], [1.30, 0.09], [1.52, 0.09], [1.52, 0]], n, brick, 0.88);
  order(L, F, 0, 3.26, l ? [[1.52, 0], [1.52, 0.15], [1.70, 0.15], [1.70, 0]] : [[1.52, 0], [1.52, 0.12], [1.55, 0.16], [1.61, 0.18], [1.67, 0.16], [1.70, 0.11], [1.70, 0]], n, () => S, 0.8);
  for (const k of [-1, 1]) for (const [p, q, o, y0, y1] of [[1.1, 2.1, 0.16, 0.2, 2.94], [1.09, 2.14, 0.20, 2.94, 3.02], [1.07, 2.19, 0.26, 3.02, 3.17], [1.09, 2.15, 0.21, 3.17, 3.26]]) slab(L, F, k * p, k * q, -0.3, o, y0, y1, S, 0.8);
  for (const s of PAIRS) { slab(L, F, s - 1.0, s + 1.0, -0.12, 0.012, 4.15, 4.56, S, 0.8); if (l < 2) for (const e of [-0.5, 0.5]) { const bar = (y, h, o) => slab(T, F, s + e - 0.4, s + e + 0.4, -0.18, o, y - h / 2, y + h / 2, WOOD, 0.55); bar(3.54, 0.11, -0.095); bar(2.62, 0.055, -0.11); if (!l) { bar(2.14, 0.022, -0.125); bar(3.08, 0.022, -0.125); } } }
  slab(L, F, -0.88, 0.88, -0.05, 0.075, 5.15, 5.51, S, 0.8); if (l < 2) sign(T, F, 'CROWLEY HALL OF MUSIC', 0.09, 5.235, 0.19, [0.10, 0.075, 0.06], 1.62); // a stone plate between arch and sill with dark letters set on it
  return [['plain', T.build()], ['lime', L.build()]];
}

// ---- LaFortune: the west portico. Small dentils in place of the big blocks, a boarded ceiling with a lantern, oak leaves with two narrow panes each under a plain oak panel and one clear light
const lafOut2 = (P, c, v, i) => c === 'plain' && P.every((p) => p[2] > 0.3 && p[2] < 1.79) && (v[i] === 91 && v[i + 1] === 75 || Math.abs(v[i] - 86) < 2 && Math.abs(v[i + 1] - 75) < 2 && Math.abs(v[i + 2] - 66) < 2) /* as baked, as north.js paints it */ /* a plinth of stone: the picture has brick down to the ground, the brick stands behind it */ || c === 'plain' && P.every((p) => p[0] > 68.6 && p[0] < 71.8 && p[1] > 92.7 && p[1] < 97.7 && p[2] > 6.285 && p[2] < 6.55) && [0, 1].every((i) => Math.max(...P.map((p) => p[i])) - Math.min(...P.map((p) => p[i])) < 0.9);
function lafortune(l, Mesh) {
  const T = new Mesh(), PAINT = [0.42, 0.365, 0.28], F = frame([68.86, 95.2], [-1, 0]), D = frame([72.1, 95.2], [-1, 0]), sides = [[F, 2.24], [frame([70.37, 97.44], [0, 1]), 1.5], [frame([70.37, 92.96], [0, -1]), 1.5]];
  for (const [G, h] of sides) { slab(T, G, -h, h, -0.05, 0.0, 6.29, 6.55, PAINT, 0.6); slab(T, G, -h - 0.02, h + 0.02, 0, 0.05, 6.30, 6.35, PAINT); if (l < 2) { const n = Math.round(2 * h / 0.23); for (let i = 0; i < n; i++) { const s = -h + (i + 0.5) * 2 * h / n; slab(T, G, s - 0.06, s + 0.06, 0, 0.15, 6.38, 6.54, PAINT, 0.6); } } }
  if (l < 2) { // ceiling: boards along the wall between a border; lantern on a rod (its glow stands in the transom of the picture; its shape is assumed)
    for (let i = 1; i < 12; i++) face(T, [[69.05 + i * 0.23, 93.1, 5.703], [69.05 + i * 0.23 + 0.012, 93.1, 5.703], [69.05 + i * 0.23 + 0.012, 97.3, 5.703], [69.05 + i * 0.23, 97.3, 5.703]], [0.12, 0.105, 0.085], 0.7);
    const C = frame([70.3, 95.2], [-1, 0]), y = 4.72; slab(T, C, -0.008, 0.008, -0.008, 0.008, y + 0.52, 5.71, IRON); for (const [w, a, b] of [[0.12, 0, 0.03], [0.14, 0.38, 0.41], [0.09, 0.41, 0.47], [0.04, 0.47, 0.53]]) { slab(T, C, -w, w, -w, w, y + a, y + b, IRON); } for (const s of [-1, 1]) for (const o of [-1, 1]) slab(T, C, s * 0.1 - 0.009, s * 0.1 + 0.009, o * 0.1 - 0.009, o * 0.1 + 0.009, y, y + 0.4, IRON);
    slab(T, C, -0.085, 0.085, -0.085, 0.085, y + 0.03, y + 0.38, GLOW, 0.4); face(T, [C(0.085, -0.085, y + 0.03), C(-0.085, -0.085, y + 0.03), C(-0.085, -0.085, y + 0.38), C(0.085, -0.085, y + 0.38)], GLOW, 0.4);
  }
  for (const [at, dir, h] of [[[71.8, 95.2], [-1, 0], 5.85], [[72.4, 87], [-1, 0], 2.45], [[72.4, 103.4], [-1, 0], 2.45], [[80.3, 81.6], [-1, 0], 3.05], [[80.3, 108.8], [-1, 0], 3.05], [[76.3, 84.6], [0, -1], 3.95], [[76.3, 105.8], [0, 1], 3.95], [[90.4, 78.6], [0, -1], 10.15], [[90.4, 111.8], [0, 1], 10.15]]) slab(T, frame(at, dir), -h, h, 0, 0.07, 1.86, 2.10, PINK, 0.75); // the band of stone runs on over the heads of the cellar windows, a good metre under the sills (tour.nd.edu lafortune-student-center)
  const y0 = 1.93, top = 3.98, up = 5.16; slab(T, D, -1, 1, 0, 0.006, y0, up, OAK, 0.42); slab(T, D, -0.98, 0.98, 0, 0.012, up + 0.08, 6.33, PANE, 0.08); for (const [p, q] of [[top, top + 0.1], [up, up + 0.1]]) slab(T, D, -1, 1, 0, 0.055, p, q, OAK_D, 0.45); for (const k of [-1, 1]) slab(T, D, k * 0.93, k * 1.0, 0, 0.07, y0, 5.75, OAK_D, 0.45);
  if (l < 2) { slab(T, D, -0.9, 0.9, 0, 0.022, top + 0.16, up - 0.06, OAK, 0.4); slab(T, D, -0.007, 0.007, 0, 0.03, y0, top, [0.03, 0.02, 0.012]);
    for (const k of [-1, 1]) for (const e of [0.27, 0.66]) { const m = k * e, w = 0.125; slab(T, D, m - w - 0.025, m + w + 0.025, 0, 0.022, y0 + 1.1, y0 + 1.86, OAK_D, 0.45); slab(T, D, m - w, m + w, 0, 0.026, y0 + 1.125, y0 + 1.835, PANE, 0.08); slab(T, D, m - w - 0.02, m + w + 0.02, 0, 0.018, y0 + 0.3, y0 + 0.92, OAK_D, 0.45); slab(T, D, m - w + 0.02, m + w - 0.02, 0, 0.03, y0 + 0.34, y0 + 0.88, OAK, 0.4); } }
  if (!l) for (const k of [-1, 1]) { slab(T, D, k * 0.06, k * 0.12, 0, 0.016, y0 + 0.9, y0 + 1.28, BRASS, 0.35); slab(T, D, k * 0.08, k * 0.1, 0.05, 0.075, y0 + 0.94, y0 + 1.24, BRASS, 0.3); slab(T, D, k * 0.08, k * 0.1, 0, 0.06, y0 + 0.94, y0 + 0.96, BRASS); slab(T, D, k * 0.08, k * 0.1, 0, 0.06, y0 + 1.22, y0 + 1.24, BRASS); slab(T, D, k * 0.05, k * 0.92, 0, 0.012, y0 + 0.02, y0 + 0.2, [0.25, 0.18, 0.09], 0.4); }
  return [['plain', T.build()]];
}

// ---- Sorin: the windows of the cellar are plain rectangles under a broad smooth band of pinkish stone, no hoods; oak leaves with a dark pane above and panels below; balusters and a second bar in the rails of the steps; the dark edge of the porch roof
const CELL = [88.8, 91.55, 93.15, 95.9, 110.1, 112.85, 114.45, 117.2], ENDS = [-80.6, -83.85, -87.1, -90.35, -93.6, -96.85, -100.1];
const SPOTS = [...CELL.map((b) => [[-77, b], [1, 0]]), ...ENDS.flatMap((a) => [[[a, 121.6], [0, 1]], [[a, 82.8], [0, -1]]])];
const stone = (P, y0, y1) => P.every((p) => p[2] > y0 && p[2] < y1);
function sorinOut(P, c) {
  if (c !== 'plain') return false;
  if (stone(P, 0.28, 1.362)) for (const [[a, b], [da, db]] of SPOTS) if (P.every((p) => { const o = (p[0] - a) * da + (p[1] - b) * db, s = (p[0] - a) * db - (p[1] - b) * da; return o > -0.03 && o < 0.2 && Math.abs(s) < 0.85; })) return true;
  return P.every((p) => p[0] > -72.75 && p[0] < -70.4 && p[2] > 0.1 && p[2] < 2.1 && Math.abs(p[1] - 101.45) < 0.05) || P.every((p) => p[0] > -72.75 && p[0] < -70.4 && p[2] > 0.1 && p[2] < 2.1 && Math.abs(p[1] - 104.55) < 0.05); // its thin rails
}
function sorin(l, Mesh) {
  const T = new Mesh(), W = new Mesh(), WOOD = [0.115, 0.105, 0.095], ROSE = [0.34, 0.295, 0.26];
  for (const [at, dir] of SPOTS) { const F = frame(at, dir); slab(T, F, -0.57, 0.57, 0, 0.012, 0.24, 1.36, WOOD, 0.6); if (l > 1) { slab(T, F, -0.46, 0.46, 0, 0.02, 0.36, 1.26, PANE, 0.1); continue; }
    slab(T, F, -0.62, 0.62, 0, 0.09, 0.14, 0.25, ROSE, 0.75); for (const [p, q, y, z, o] of [[-0.57, -0.47, 0.25, 1.36, 0.05], [0.47, 0.57, 0.25, 1.36, 0.05], [-0.57, 0.57, 1.27, 1.36, 0.05], [-0.57, 0.57, 0.25, 0.33, 0.05], [-0.022, 0.022, 0.33, 1.27, 0.03], [-0.47, 0.47, 0.785, 0.815, 0.03]]) slab(T, F, p, q, 0, o, y, z, WOOD, 0.55); slab(W, F, -0.47, 0.47, 0, 0.016, 0.33, 1.27, [0.05, 0.058, 0.068], 0.08); } // the panes mirror like the hall's others
  for (const [at, dir, h] of [[[-77, 90.2], [1, 0], 7.4], [[-77, 115.6], [1, 0], 5.9], [[-90.4, 121.6], [0, 1], 10.7], [[-90.4, 82.8], [0, -1], 10.7]]) slab(T, frame(at, dir), -h, h, 0, 0.135, 1.34, 1.64, ROSE, 0.75); // the band over them
  { const D = frame([-75.23, 103], [1, 0]), y0 = 1.07, top = 3.67; slab(T, D, -0.95, 0.95, 0, 0.052, y0, top, OAK, 0.42); if (l < 2) { slab(T, D, -0.008, 0.008, 0, 0.075, y0, top, [0.03, 0.02, 0.012]);
    for (const k of [-1, 1]) { const m = k * 0.475; slab(T, D, m - 0.35, m + 0.35, 0, 0.066, 2.42, 3.52, OAK_D, 0.45); slab(T, D, m - 0.315, m + 0.315, 0, 0.07, 2.455, 3.485, PANE, 0.08); for (const e of [-0.18, 0.18]) for (const [p, q] of [[1.25, 1.62], [1.72, 2.28]]) { slab(T, D, m + e - 0.155, m + e + 0.155, 0, 0.06, p, q, OAK_D, 0.45); slab(T, D, m + e - 0.115, m + e + 0.115, 0, 0.072, p + 0.04, q - 0.04, OAK, 0.4); }
      if (!l) { slab(T, D, k * 0.06, k * 0.11, 0, 0.08, 1.98, 2.36, BRASS, 0.35); slab(T, D, k * 0.075, k * 0.095, 0.11, 0.13, 2.0, 2.34, BRASS, 0.3); slab(T, D, k * 0.075, k * 0.095, 0, 0.12, 2.0, 2.02, BRASS); slab(T, D, k * 0.075, k * 0.095, 0, 0.12, 2.32, 2.34, BRASS); } } } }
  if (l < 2) { const F = frame([-72.6, 103], [1, 0]), f0 = 1.07, e0 = 0.15, len = 1.85, y = (o) => (o < 0.35 ? f0 : f0 - (o - 0.35) * 0.525); // rails: two bars above, one below, balusters between, a post at either end and a turned end
    for (const s of [-1.55, 1.55]) { for (const h of [0.95, 0.83, 0.12]) { rail(T, F, [s, 0.02, f0 + h], [s, 0.35, f0 + h], 0.019); rail(T, F, [s, 0.35, f0 + h], [s, len + 0.25, y(len + 0.25) + h], 0.019); } const n = l ? 8 : 17; for (let i = 0; i <= n; i++) { const o = 0.06 + i * (len + 0.15) / n; slab(T, F, s - 0.008, s + 0.008, o - 0.008, o + 0.008, y(o) + 0.12, y(o) + 0.83, IRON); }
      for (const o of [0.04, len + 0.23]) slab(T, F, s - 0.024, s + 0.024, o - 0.024, o + 0.024, y(o) - 0.15, y(o) + 1.0, IRON); const k = Math.sign(s), E = y(len + 0.23); for (const h of [0.95, 0.12]) rail(T, F, [s, len + 0.23, E + h], [s + k * 0.55, len + 0.23, E + h], 0.019); slab(T, F, s + k * 0.55 - 0.024, s + k * 0.55 + 0.024, len + 0.206, len + 0.254, E - 0.15, E + 1.0, IRON); for (let i = 1; i < 5; i++) slab(T, F, s + k * i * 0.11 - 0.008, s + k * i * 0.11 + 0.008, len + 0.222, len + 0.238, E + 0.12, E + 0.95, IRON); }
    for (let i = 1; i < 11; i++) face(T, [[-75.4 + i * 0.25, 97.15, 5.122], [-75.4 + i * 0.25 + 0.012, 97.15, 5.122], [-75.4 + i * 0.25 + 0.012, 108.85, 5.122], [-75.4 + i * 0.25, 108.85, 5.122]], [0.10, 0.09, 0.075], 0.7); }
  { const R = frame([-72.32, 103], [1, 0]), LEAD = [0.055, 0.056, 0.062]; slab(T, R, -6.28, 6.28, -0.05, 0.10, 5.90, 6.12, LEAD, 0.5); for (const [b, d] of [[109.23, 1], [96.77, -1]]) slab(T, frame([-73.9, b], [0, d]), -1.68, 1.68, -0.05, 0.10, 5.90, 6.12, LEAD, 0.5); }
  return l > 1 ? [['plain', T.build()]] : [['plain', T.build()], ['glass', W.build()]];
}

// ---- Washington Hall: iron rain pipes in the inner corners, as the picture of the west side shows two of them; the other two assumed
function washington(l, Mesh) {
  if (l > 2) return []; const T = new Mesh();
  for (const [a, b, da] of [[51.8, 39.98, -1], [53.98, 45.2, -1], [75.1, 39.98, 1], [72.22, 45.2, 1]]) { const F = frame([a, b], b > 45 ? [0, 1] : [da, 0]), s = b > 45 ? da * 0.16 : da * -0.16 * 1, top = 16.6, o = 0.03; if (b < 45) { for (const [w, p, q, d] of [[0.05, 0.35, top, 0.13]]) slab(T, F, s - w, s + w, o, d, p, q, PIPE, 0.5); } else slab(T, F, s - 0.05, s + 0.05, o, 0.13, 0.35, top, PIPE, 0.5);
    slab(T, F, s - 0.13, s + 0.13, 0.0, 0.24, top, top + 0.34, PIPE, 0.5); if (l < 2) for (let y = 1.4; y < top; y += 2.9) slab(T, F, s - 0.075, s + 0.075, 0, 0.145, y, y + 0.07, PIPE, 0.5); slab(T, F, s - 0.05, s + 0.05, o, 0.28, 0.28, 0.40, PIPE, 0.5); }
  if (l < 2) for (const a of [62.3, 64.7]) { const F = frame([a, 50.85], [0, 1]), K = [0.03, 0.032, 0.034]; for (const [s, o] of [[-0.085, 0.07], [0.085, 0.07], [-0.085, -0.07], [0.085, -0.07]]) slab(T, F, s - 0.012, s + 0.012, o - 0.012, o + 0.012, 4.04, 4.44, K, 0.5); slab(T, F, -0.1, 0.1, -0.1, 0.1, 4.02, 4.06, K, 0.5); slab(T, F, -0.065, 0.065, -0.065, 0.065, 4.5, 4.56, K, 0.5); } // the lanterns are glass in an iron cage
  return [['plain', T.build()]];
}

const HUE = { Washington4: [[[61, 33, 17], [0.115, 0.042, 0.022]], [[120, 118, 113], [0.55, 0.47, 0.34]]], LaFortune6: [[[17, 15, 13], [0.36, 0.315, 0.245]]], Sorin3: [[[17, 15, 13], [0.33, 0.29, 0.225]], [[83, 77, 67], [0.40, 0.38, 0.335]], [[73, 69, 60], [0.31, 0.295, 0.26]]] }; // doors and lanterns; the porch ceilings, black in the bake; Sorin's porch a greyer white
const OUTS = { Crowley8: crowOut, LaFortune6: lafOut2, Sorin3: sorinOut }, ADDS = { Crowley8: crowley, LaFortune6: lafortune, Sorin3: sorin, Washington4: washington };
export function gqOut(hall, m, v, ix) {
  if (m.c === 'plain') { const L = (HUE[hall] || []).map(([k, c]) => [k, enc(c)]); for (let o = 16; L.length && o < v.length; o += 20) for (const [k, c] of L) if (v[o] === k[0] && v[o + 1] === k[1] && v[o + 2] === k[2]) { v.set(c, o); break; } }
  if (hall === 'Washington4' && m.c === 'ashlar') for (let o = 16; o < v.length; o += 20) for (let i = 0; i < 3; i++) v[o + i] = Math.round(v[o + i] * [0.93, 0.915, 0.90][i]); // the portal is greyer than the bake's white
  return OUTS[hall] ? edit(m, v, ix, () => false, OUTS[hall]) : ix;
}
export const gqAdd = (hall, l, Mesh) => (ADDS[hall] ? ADDS[hall](l, Mesh) : []);
