// Main Building: what stands on and in its roof, built after the roof itself (mainroof.js): iron cresting, dormers, the pointed gables of the front and of the two bays, the storey under the Dome.
// Sizes from the lidar (USGS 3DEP 2017, heights over 223 m): gables 26.4 and 24.4 high at 1.1 to 1; dormers 24.2 to 24.6; under the Dome a square base to 28.2 and 16.5 m wide, a storey with a pair of columns
// at both ends of every main side to 34.6, urns to 36.6. Shapes and counts by eye from photographs of the south front. Assumed: the back is like the front, the base is plain.
// Frame of the hero models: a east, b south, y up. M: Mesh of extras/doors/halls.js
import { face } from '../extras/doors/masses.js';

const root = (c) => c.map((x) => Math.sqrt(x / 4)), UV = [0.41667, 0.41667];
export const DARK = root([0.034, 0.030, 0.028]), STONE = root([0.31, 0.262, 0.20]), BROWN = root([0.301, 0.200, 0.114]), DRUM = root([0.285, 0.216, 0.163]), GREY = root([0.105, 0.110, 0.125]), PALE = root([0.44, 0.42, 0.37]), WHITE = root([1, 1, 1]), SASH = root([0.275, 0.215, 0.175]);
const NICHE = root([0.235, 0.180, 0.140]), ROSE = root([0.415, 0.312, 0.240]);
const BRICK = [0.57, 0.55, 0.52];

// four corners in any order round the face, seen from the side `out` points to
export function put(M, V, out, col, r = 0.7, k = null) {
  const u = V[1].map((x, i) => x - V[0][i]), v = V[3].map((x, i) => x - V[0][i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (Math.hypot(...n) < 1e-7) return;
  face(M, n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0 ? [V[1], V[0], V[3], V[2]] : V, col, r, k);
}
// a wall frame: s along it, d out of it, y up
const frame = (a, b, na, nb) => ({ P: (s, d, y) => [a - nb * s + na * d, b + na * s + nb * d, y], N: (s, d, y) => [-nb * s + na * d, na * s + nb * d, y] });
// box against a wall, its back open
function box(M, F, s0, s1, d0, d1, y0, y1, col, r = 0.7, ends = true) {
  const { P, N } = F; put(M, [P(s0, d1, y0), P(s1, d1, y0), P(s1, d1, y1), P(s0, d1, y1)], N(0, 1, 0), col, r); if (!ends) return;
  for (const [s, e] of [[s0, -1], [s1, 1]]) put(M, [P(s, d0, y0), P(s, d1, y0), P(s, d1, y1), P(s, d0, y1)], N(e, 0, 0), col, r);
  put(M, [P(s0, d0, y1), P(s1, d0, y1), P(s1, d1, y1), P(s0, d1, y1)], [0, 0, 1], col, r); put(M, [P(s0, d0, y0), P(s1, d0, y0), P(s1, d1, y0), P(s0, d1, y0)], [0, 0, -1], col, r);
}
// turned piece on a vertical axis
function turn(M, a, b, prof, col, n, r = 0.65) {
  const at = (q, i) => [a + Math.cos(i / n * 6.2832) * q[0], b + Math.sin(i / n * 6.2832) * q[0], q[1]];
  for (let k = 0; k + 1 < prof.length; k++) for (let i = 0; i < n; i++) { const m = (i + 0.5) / n * 6.2832, up = prof[k][0] - prof[k + 1][0], h = Math.max(0.001, prof[k + 1][1] - prof[k][1]); put(M, [at(prof[k], i), at(prof[k], i + 1), at([Math.max(prof[k + 1][0], 0.001), prof[k + 1][1]], i + 1), at([Math.max(prof[k + 1][0], 0.001), prof[k + 1][1]], i)], [Math.cos(m) * h, Math.sin(m) * h, up], col, r); }
}

/** The ten columns of the porch: [a, either side, b] */
export const COLUMNS = [[2.07, 5.63], [2.69, 5.63], [6.565, 5.63], [7.185, 5.63], [7.185, 4.38]];
/** Pinkish tan, in pairs, with a ring a third up, on square pedestals; floor: the porch */
export function columns(L, l, floor) {
  if (l < 2) for (const e of [-1, 1]) box(L, frame(0, 0, 0, 1), e < 0 ? -3.65 : 1.85, e < 0 ? -1.85 : 3.65, 2.99, 3.06, 4.85, 5.03, root([0.55, 0.515, 0.45])); // sill course beside the great door, not across it
  if (l < 2) return; // from close by: mainfront.js
  const n = l < 2 ? 14 : 6, F = frame(0, 0, 0, 1);
  for (const e of [-1, 1]) for (const [a, b] of COLUMNS) { const s = e * a, sq = (w, y0, y1) => box(L, F, s - w, s + w, b - w, b + w, y0, y1, ROSE, 0.62);
    sq(0.29, floor, floor + 0.12); sq(0.265, floor + 0.12, floor + 0.72); sq(0.29, floor + 0.72, floor + 0.82); sq(0.29, 8.44, 8.56); const y = floor + 0.82;
    turn(L, s, b, l < 2 ? [[0.27, y], [0.27, y + 0.06], [0.215, y + 0.14], [0.205, 6.12], [0.25, 6.16], [0.25, 6.32], [0.2, 6.36], [0.185, 8.14], [0.225, 8.17], [0.225, 8.22], [0.19, 8.25], [0.27, 8.44]] : [[0.21, y], [0.19, 8.44]], ROSE, n, 0.6); }
}

/** The two lamp posts in the beds either side of the porch: a grey fluted post, one lantern on top, four on curved arms below it. Places and height (4.3 m) lidar, shape by eye */
export const LAMPS = [[-8.35, 7.9], [8.7, 8.0]];
const POST = root([0.23, 0.225, 0.21]), PANE = root([0.60, 0.60, 0.56]);
export function lamps(L, l) {
  const fine = l < 2, n = fine ? 10 : 5, G0 = 0.9;
  const lantern = (a, b, y) => { turn(L, a, b, fine ? [[0.02, y - 0.12], [0.05, y - 0.06], [0.03, y - 0.02], [0.085, y + 0.02], [0.09, y + 0.05]] : [[0.02, y - 0.1], [0.09, y + 0.05]], POST, fine ? 8 : 4); turn(L, a, b, [[0.082, y + 0.05], [0.135, y + 0.38]], PANE, fine ? 8 : 4, 0.35); turn(L, a, b, fine ? [[0.155, y + 0.37], [0.155, y + 0.40], [0.06, y + 0.52], [0.045, y + 0.56], [0.015, y + 0.6], [0.001, y + 0.68]] : [[0.155, y + 0.38], [0.001, y + 0.62]], POST, fine ? 8 : 4); };
  for (const [a, b] of LAMPS) {
    turn(L, a, b, fine ? [[0.2, G0 - 0.1], [0.2, G0 + 0.12], [0.15, G0 + 0.2], [0.13, G0 + 0.62], [0.1, G0 + 0.72], [0.085, G0 + 0.78], [0.062, G0 + 3.2], [0.085, G0 + 3.24], [0.05, G0 + 3.32], [0.04, G0 + 3.58]] : [[0.15, G0 - 0.1], [0.06, G0 + 3.55]], POST, n); lantern(a, b, G0 + 3.62); if (l > 2) continue;
    for (let k = 0; k < 4; k++) { const t = Math.PI / 4 + k * Math.PI / 2, F = frame(a, b, Math.cos(t), Math.sin(t)), C = fine ? [[0.05, 2.78], [0.14, 2.76], [0.25, 2.82], [0.34, 2.94], [0.36, 3.04]] : [[0.05, 2.78], [0.36, 3.04]];
      for (let i = 0; i + 1 < C.length; i++) { const [d0, y0] = C[i], [d1, y1] = C[i + 1], w = 0.018, Q = (s, u, v) => F.P(s, u, G0 + v); put(L, [Q(-w, d0, y0 + 0.02), Q(w, d0, y0 + 0.02), Q(w, d1, y1 + 0.02), Q(-w, d1, y1 + 0.02)], F.N(0, y0 - y1, d1 - d0), POST); put(L, [Q(-w, d0, y0 - 0.02), Q(w, d0, y0 - 0.02), Q(w, d1, y1 - 0.02), Q(-w, d1, y1 - 0.02)], F.N(0, y1 - y0, d0 - d1), POST); for (const e of [-1, 1]) put(L, [Q(e * w, d0, y0 - 0.02), Q(e * w, d1, y1 - 0.02), Q(e * w, d1, y1 + 0.02), Q(e * w, d0, y0 + 0.02)], F.N(e, 0, 0), POST); }
      const q = F.P(0, 0.36, 0); lantern(q[0], q[1], G0 + 3.06); }
  }
}

/** Iron cresting from p to q, half a metre high: a rail on the roof, a rail above it, lily heads on spikes and small lozenges between */
export function crest(L, p, q, l) {
  const len = Math.hypot(q[0] - p[0], q[1] - p[1]), t = [(q[0] - p[0]) / len, (q[1] - p[1]) / len], out = [t[1], -t[0], 0], P = (s, h) => [p[0] + t[0] * s, p[1] + t[1] * s, p[2] + (q[2] - p[2]) * s / len + h], Q = (...v) => put(L, v.map((x) => P(...x)), out, DARK, 0.55); if (len < 0.5) return;
  Q([0, 0], [len, 0], [len, 0.06], [0, 0.06]); if (l < 2) Q([0, 0.21], [len, 0.21], [len, 0.235], [0, 0.235]);
  const step = l < 2 ? 0.32 : 0.8, n = Math.max(1, Math.round(len / step)), w = len / n;
  for (let i = 0; i < n; i++) { const s = (i + 0.5) * w; if (l > 1) { Q([s - 0.09, 0.05], [s + 0.09, 0.05], [s + 0.02, 0.5], [s - 0.02, 0.5]); continue; }
    Q([s - 0.014, 0.05], [s + 0.014, 0.05], [s + 0.011, 0.42], [s - 0.011, 0.42]); Q([s, 0.35], [s + 0.05, 0.43], [s, 0.54], [s - 0.05, 0.43]); Q([s - 0.09, 0.335], [s + 0.09, 0.335], [s + 0.07, 0.375], [s - 0.07, 0.375]); if (l < 2) Q([s + w / 2, 0.07], [s + w / 2 + 0.075, 0.14], [s + w / 2, 0.30], [s + w / 2 - 0.075, 0.14]); }
}
/** A cross on a stem */
export function cross(L, a, b, y, h = 1.1) {
  for (const [u, v] of [[1, 0], [0, 1]]) { put(L, [[a - u * 0.025, b - v * 0.025, y], [a + u * 0.025, b + v * 0.025, y], [a + u * 0.018, b + v * 0.018, y + h], [a - u * 0.018, b - v * 0.018, y + h]], [v, -u, 0], DARK, 0.5); }
  put(L, [[a - h * 0.24, b, y + h * 0.68], [a + h * 0.24, b, y + h * 0.68], [a + h * 0.24, b, y + h * 0.74], [a - h * 0.24, b, y + h * 0.74]], [0, 1, 0], DARK, 0.5); turn(L, a, b, [[0.03, y + h * 0.1], [0.075, y + h * 0.17], [0.03, y + h * 0.24]], DARK, 6);
}

/** A dormer: stone piers spread at the foot, a tall sash of two over two (`lights` side by side), a bracketed eave with a little gablet, a four-sided slate cap. roofTop: height of the slope behind */
export function dormer(R, L, G, l, [a, b, na, nb, w, top, lights], roofTop) {
  const F = frame(a, b, na, nb), { P, N } = F, back = (y) => { let o = 0; while (o < 9 && roofTop(...P(0, -o, 0)) < y + 0.04) o += 0.1; return o + 0.15; };
  const foot = Math.min(20.35, Math.max(20.05, roofTop(a, b))), eave = top - 1.42, head = eave - 0.34, sill = foot + 0.2, be = back(eave), fine = l < 2, pier = 0.3, W = w + 0.16, out = [0, 1, 0], slab = (s0, s1, d0, d1, y0, y1, col, ends) => box(L, F, s0, s1, d0, d1, y0, y1, col, 0.75, ends);
  for (const e of [-1, 1]) {
    slab(e < 0 ? -w : w - pier, e < 0 ? pier - w : w, -0.4, 0, foot - 0.1, eave - 0.16, STONE, fine);
    put(R, [P(e * w, -0.38, foot - 0.1), P(e * w, -be, eave), P(e * w, -be - 0.01, eave), P(e * w, -0.38, eave)], N(e, 0, 0), WHITE, 0.7, UV);                                      // slate cheek
    if (fine) { put(L, [P(e * w, 0.012, foot - 0.1), P(e * (w + 0.2), 0.012, foot - 0.1), P(e * (w + 0.05), 0.012, foot + 0.42), P(e * w, 0.012, foot + 0.55)], N(0, 1, 0), STONE); put(L, [P(e * (w + 0.2), 0.012, foot - 0.1), P(e * (w + 0.2), -0.4, foot - 0.1), P(e * (w + 0.05), -0.4, foot + 0.42), P(e * (w + 0.05), 0.012, foot + 0.42)], N(e, 0, 0.3), STONE); }
  }
  slab(pier - w, w - pier, -0.4, 0, head, eave - 0.16, STONE, fine); slab(pier - w - 0.06, w - pier + 0.06, -0.3, 0.07, sill - 0.1, sill, STONE, fine); slab(-W, W, -be, 0.17, eave - 0.14, eave + 0.03, BROWN, true);
  if (fine) { const n = Math.round(W * 2 / 0.27); for (let i = 0; i < n; i++) { const s = -W + (i + 0.5) * W * 2 / n; box(L, F, s - 0.045, s + 0.045, 0, 0.13, eave - 0.27, eave - 0.14, BROWN); } }
  const m = lights > 1 ? 0.14 : 0, g = w - pier, open = lights > 1 ? [[-g, -m], [m, g]] : [[-g, g]]; if (m) slab(-m, m, -0.2, -0.02, sill, head, STONE, fine);
  for (const [s0, s1] of open) {
    put(G, [P(s0, -0.17, sill), P(s1, -0.17, sill), P(s1, -0.17, head), P(s0, -0.17, head)], N(0, 1, 0), WHITE, 0.1, [1, 1]); if (!fine) continue; const c = (s0 + s1) / 2, h = (sill + head) / 2;
    for (const [q0, q1, y0, y1, d] of [[s0, s0 + 0.07, sill, head, -0.1], [s1 - 0.07, s1, sill, head, -0.1], [s0, s1, sill, sill + 0.09, -0.1], [s0, s1, head - 0.07, head, -0.1], [s0, s1, h - 0.035, h + 0.035, -0.11], [c - 0.018, c + 0.018, sill, head, -0.13]]) put(L, [P(q0, d, y0), P(q1, d, y0), P(q1, d, y1), P(q0, d, y1)], N(0, 1, 0), SASH, 0.6);
    for (const [s, e] of [[s0, 1], [s1, -1]]) put(L, [P(s, 0, sill), P(s, -0.17, sill), P(s, -0.17, head), P(s, 0, head)], N(e, 0, 0), STONE); }
  // the cap: its back runs into the slope behind
  const D = 0.2, mid = -Math.min(be * 0.5, w + 0.15), y = eave + 0.03, c = [[-W - 0.05, D], [W + 0.05, D], [W + 0.05, -be], [-W - 0.05, -be]], X = [0, mid], yb = Math.max(y, Math.min(top, roofTop(...P(0, -be, 0))));
  c.forEach(([s, d], i) => { const [s1, d1] = c[(i + 1) % 4]; put(R, [P(s, d, i > 1 ? yb : y), P(s1, d1, i === 1 || i === 2 ? yb : y), P(0.005, X[1], top), P(-0.005, X[1], top)], N((s + s1) / 2, (d + d1) / 2 - mid, 1), WHITE, 0.7, UV); });
  if (fine) for (const [s, d] of c.slice(0, 2)) put(L, [P(s - 0.05, d + 0.01, y), P(s + 0.05, d + 0.01, y), P(0.03, mid, top + 0.05), P(-0.03, mid, top + 0.05)], N(s, 1, 1), DARK, 0.6);
  // the gablet on its front
  const gw = Math.min(0.42, w * 0.45), gh = 0.5; put(L, [P(-gw, D + 0.02, y), P(gw, D + 0.02, y), P(0.005, D + 0.02, y + gh), P(-0.005, D + 0.02, y + gh)], N(0, 1, 0), DARK, 0.7); put(L, [P(-gw * 0.55, D + 0.03, y), P(gw * 0.55, D + 0.03, y), P(0.005, D + 0.03, y + gh * 0.58), P(-0.005, D + 0.03, y + gh * 0.58)], N(0, 1, 0), BROWN, 0.7);
  if (fine) { for (const e of [-1, 1]) put(L, [P(e * gw, D + 0.02, y), P(0, D + 0.02, y + gh), P(0, mid * 0.4, y + gh), P(e * gw, D - 0.05, y)], N(e, 0, 1), DARK, 0.6); put(L, [P(-0.02, mid, top), P(0.02, mid, top), P(0.008, mid, top + 0.4), P(-0.008, mid, top + 0.4)], N(0, 1, 0), DARK); }
}

// The two kinds of gable: middle, plane of the wall, half its width, top of the slope at the middle, fall to the metre, out to; arch over the window below: half width, springing, point; corbels under it; windows
export const GABLES = [
  { a: 0, b: 3.0, w: 3.6, top: 26.45, k: 1.09, x: 4.05, arch: [2.95, 18.85, 20.7], corbel: 17.45, pair: [0.2, 0.8, 21.72, 23.05], bands: [21.5, 24.5], eave: 21.25, ridge: -2.4, back: 20.05 },
  ...[-1, 1].map((e) => ({ a: e * 26.95, b: -18.7, w: 2.85, top: 24.5, k: 1.12, x: 3.25, arch: [2.4, 19.0, 19.95], corbel: 18.25, one: [0.42, 20.35, 21.55, 22.35], bands: [20.32], eave: 20.0, ridge: -24.0, back: 19.35 })),
];
/** B 'brick', R 'slate', L 'plain', G 'glass'; roof(a, b): height of the slope the gable runs into */
export function gable(B, R, L, G, l, g) {
  const F = frame(g.a, g.b, 0, 1), { P, N } = F, fine = l < 2, D = 0.13, line = (s) => g.top - g.k * Math.abs(s), brickTop = (s) => line(s) - 0.52, [ah, ay, at] = g.arch;
  const bow = (h, ys, top) => { const H = top - ys, c = Math.hypot(h, H), R = c * 1.15, k = Math.sqrt(R * R - c * c / 4), x0 = h / 2 - H / c * k, y0 = H / 2 - h / c * k; return (s) => ys + y0 + Math.sqrt(Math.max(0, R * R - (Math.min(h, Math.abs(s)) - x0) ** 2)); }; // pointed arch of two flat curves: height over s
  const big = bow(ah, ay, at), win = g.pair ? [[-g.pair[1], -g.pair[0], g.pair[2], () => g.pair[3]], [g.pair[0], g.pair[1], g.pair[2], () => g.pair[3]]] : [[-g.one[0], g.one[0], g.one[1], bow(g.one[0], g.one[2], g.one[3])]];
  const wallPut = (s0, s1, y00, y01, y10, y11) => { if (y10 - y00 < 0.004 && y11 - y01 < 0.004) return; put(B, [P(s0, D, y00), P(s1, D, y01), P(s1, D, y11), P(s0, D, y10)], N(0, 1, 0), BRICK, 0.88); };
  put(B, [P(-ah, 0.01, g.back), P(ah, 0.01, g.back), P(ah, 0.01, at), P(-ah, 0.01, at)], N(0, 1, 0), BRICK, 0.88); // the wall in the recess
  const n = fine ? 12 : 5, S = [...new Set([-g.w, g.w, 0, ...Array.from({ length: n * 2 + 1 }, (_, i) => (i / n - 1) * ah), ...win.flatMap(([a, b]) => (g.one ? Array.from({ length: fine ? 9 : 5 }, (_, i) => a + (b - a) * i / (fine ? 8 : 4)) : [a, b]))].map((x) => Math.round(x * 1e4) / 1e4))].sort((p, q) => p - q);
  for (let i = 0; i + 1 < S.length; i++) { const s0 = S[i], s1 = S[i + 1], m = (s0 + s1) / 2, W = win.find(([a, b]) => m > a && m < b), z = (s) => (Math.abs(m) < ah ? big(s) : g.corbel + 0.75);
    if (!W) wallPut(s0, s1, z(s0), z(s1), brickTop(s0), brickTop(s1)); else { wallPut(s0, s1, z(s0), z(s1), W[2], W[2]); wallPut(s0, s1, W[3](s0), W[3](s1), brickTop(s0), brickTop(s1)); }
    if (W) put(G, [P(s0, -0.06, W[2]), P(s1, -0.06, W[2]), P(s1, -0.06, W[3](s1)), P(s0, -0.06, W[3](s0))], N(0, 1, 0), WHITE, 0.1, [1, 1]);
    if (Math.abs(m) < ah && fine) { put(B, [P(s0, 0, z(s0)), P(s1, 0, z(s1)), P(s1, D, z(s1)), P(s0, D, z(s0))], [0, 0, -1], BRICK, 0.88); put(L, [P(s0, D + 0.03, z(s0)), P(s1, D + 0.03, z(s1)), P(s1, D + 0.03, z(s1) + 0.075), P(s0, D + 0.03, z(s0) + 0.075)], N(0, 1, 0), BROWN, 0.85); } }
  for (const e of [-1, 1]) {
    put(B, [P(e * ah, 0, g.corbel + 0.75), P(e * ah, D, g.corbel + 0.75), P(e * ah, D, ay), P(e * ah, 0, ay)], N(-e, 0, 0), BRICK, 0.88);
    put(B, [P(e * g.w, 0, g.corbel + 0.75), P(e * g.w, D, g.corbel + 0.75), P(e * g.w, D, g.eave), P(e * g.w, 0, g.eave)], N(e, 0, 0), BRICK, 0.88); put(B, [P(e * g.w, -2.4, g.eave - 0.6), P(e * g.w, D, g.eave - 0.6), P(e * g.w, D, brickTop(g.w) + 0.3), P(e * g.w, -2.4, brickTop(g.w) + 0.3)], N(e, 0, 0), BRICK, 0.88);
    const c0 = e < 0 ? -g.w - 0.03 : ah, c1 = e < 0 ? -ah : g.w + 0.03; box(L, F, c0, c1, -0.02, 0.24, g.corbel + 0.5, g.corbel + 0.75, PALE); box(L, F, c0 + 0.04, c1 - 0.04, -0.02, 0.17, g.corbel, g.corbel + 0.5, PALE); // corbel
    // slope: dark metal on a band of stone, ending on a kneeler
    const x = g.x, A = (s, d, h) => P(e * s, d, line(s) + h), strip = (d0, h0, d1, h1, out, col) => put(L, [A(x, d0, h0), A(0, d0, h0), A(0, d1, h1), A(x, d1, h1)], N(...out), col, 0.65);
    strip(0.34, 0.02, 0.34, -0.24, [0, 1, 0], DARK); strip(0.34, -0.24, 0.18, -0.24, [0, 0, -1], DARK); strip(0.34, 0.02, -0.3, 0.02, [0, 0, 1], DARK); strip(0.18, -0.2, 0.18, -0.6, [0, 1, 0], STONE); strip(0.18, -0.6, 0, -0.6, [0, 0, -1], STONE); strip(-0.3, 0.02, -0.3, -0.16, [0, -1, 0], DARK);
    const yk = line(x), y0 = yk - 0.95, K = (s, d, y) => P(e * s, d, y); put(L, [K(g.w - 0.06, 0.2, y0), K(g.w + 0.06, 0.2, y0), K(x, 0.2, yk - 0.42), K(x, 0.2, yk - 0.2)], N(0, 1, 0), STONE); put(L, [K(g.w - 0.06, 0.2, y0), K(x, 0.2, yk - 0.2), K(x - 0.1, 0.2, yk - 0.05), K(g.w - 0.06, 0.2, line(g.w - 0.06) - 0.5)], N(0, 1, 0), STONE);
    put(L, [K(x, 0.2, yk - 0.42), K(x, -0.6, yk - 0.42), K(x, -0.6, yk), K(x, 0.2, yk)], N(e, 0, 0), STONE); put(L, [K(g.w + 0.06, 0.2, y0), K(g.w + 0.06, -0.6, y0), K(x, -0.6, yk - 0.42), K(x, 0.2, yk - 0.42)], N(e, 0, -1), STONE); put(L, [K(x, 0.34, yk + 0.02), K(x, -0.3, yk + 0.02), K(x, -0.3, yk - 0.24), K(x, 0.34, yk - 0.24)], N(e, 0, 0), DARK);
    // its own roof, back to where the slope behind takes over
    const bk = g.ridge - g.b, yr = g.top - 0.08; put(R, [P(e * x, -0.2, yk - 0.08), P(e * x, -1.0, yk - 0.08), P(0, bk, yr), P(0, -0.2, yr)], N(e, 0, 1), WHITE, 0.7, UV);
  }
  if (fine) { for (const y of g.bands) { const h = Math.min(g.w, (g.top - 0.6 - y) / g.k); for (const [a, b] of g.one && y > g.one[1] - 0.2 ? [[-h, -g.one[0] - 0.1], [g.one[0] + 0.1, h]] : [[-h, h]]) box(L, F, a, b, D - 0.02, D + 0.025, y - 0.07, y + 0.07, PALE, 0.85, false); } put(L, [P(-0.07, 0.3, g.top), P(0.07, 0.3, g.top), P(0.05, 0.3, g.top + 0.42), P(-0.05, 0.3, g.top + 0.42)], N(0, 1, 0), DARK); }
  if (g.pair) { put(L, [P(0, 0.09, 18.22), P(0.52, 0.09, 18.86), P(0, 0.09, 19.12), P(-0.52, 0.09, 18.86)], N(0, 1, 0), PALE, 0.85); /* date panel, plain */ const [i, o, y0, y1] = g.pair; box(L, F, -o - 0.28, o + 0.28, 0, D + 0.07, y1, y1 + 0.34, BROWN); for (const [a, b] of [[-o - 0.28, -o], [o, o + 0.28]]) box(L, F, a, b, 0, D + 0.07, y1 - 0.28, y1, BROWN); for (const e of [-1, 1]) { const a = e < 0 ? -o - 0.08 : i - 0.08, b = e < 0 ? -i + 0.08 : o + 0.08; box(L, F, a, b, 0, D + 0.1, y0 - 0.13, y0, PALE); } }
  else { const [w, y0] = g.one; box(L, F, -w - 0.12, w + 0.12, 0, D + 0.1, y0 - 0.13, y0, PALE); }
  if (fine) for (const [a, b, y0, f] of win) { const y1 = f(a + 0.01), t = f((a + b) / 2), c = (a + b) / 2, h = (y0 + t) / 2, bars = [[a, a + 0.07, y0, y1], [b - 0.07, b, y0, y1], [a, b, y0, y0 + 0.08], [a, b, h - 0.035, h + 0.035], [c - 0.018, c + 0.018, y0, t]]; if (g.pair) bars.push([a, b, y1 - 0.07, y1]);
    for (const [s0, s1, v0, v1] of bars) put(L, [P(s0, -0.01, v0), P(s1, -0.01, v0), P(s1, -0.01, v1), P(s0, -0.01, v1)], N(0, 1, 0), SASH, 0.6); for (const [s, e] of [[a, 1], [b, -1]]) put(L, [P(s, D, y0), P(s, -0.06, y0), P(s, -0.06, y1), P(s, D, y1)], N(e, 0, 0), SASH, 0.7); }
}
/** The hood over the window of each bay, as a row of hoods.json */
export const HOODS = GABLES.filter((g) => g.one).map((g) => { const t = 0.0412241, b = g.b + 0.13, [w, , sp, ap] = g.one; return [19.4 + g.a * Math.cos(t) + b * Math.sin(t), -28.5 + g.a * Math.sin(t) - b * Math.cos(t), t * 180 / Math.PI - 90, w, sp - 0.7, sp, ap, w + 0.3, ap + 0.62].map((x, i) => Math.round(x * (i === 2 ? 10 : 100))); });

/** The storey under the drum of the Dome */
export function drum(L, G, l) {
  const A = 0, B = -32.8, fine = l < 2, T = Math.tan(Math.PI / 8), col = DRUM;
  const side = (i) => { const t = i * Math.PI / 4; return [Math.sin(t), Math.cos(t)]; }, ring = (r0, y0, r1, y1, c, rough = 0.7) => { for (let i = 0; i < 8; i++) { const [na, nb] = side(i), F = frame(A, B, na, nb); put(L, [F.P(-r0 * T, r0, y0), F.P(r0 * T, r0, y0), F.P(r1 * T, r1, y1), F.P(-r1 * T, r1, y1)], F.N(0, y1 - y0 + 1e-3, r0 - r1), c, rough); } };
  const four = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([na, nb]) => frame(A, B, na, nb));
  for (const F of four) { // square base with a moulded edge
    const sq = (d0, y0, d1, y1, c, out) => put(L, [F.P(-d0, d0, y0), F.P(d0, d0, y0), F.P(d1, d1, y1), F.P(-d1, d1, y1)], F.N(...out), c); sq(7.95, 23.5, 7.95, 27.6, col, [0, 1, 0]); sq(7.95, 27.6, 8.3, 27.75, col, [0, 0.3, -1]); sq(8.3, 27.75, 8.3, 28.1, col, [0, 1, 0]); sq(8.3, 28.1, 6, 28.35, GREY, [0, 0, 1]);
  }
  ring(7.2, 28.1, 7.2, 29.0, col); ring(7.2, 29.0, 6.8, 29.1, col); ring(6.8, 29.0, 6.8, 33.75, GREY, 0.8);
  // entablature round it, a plinth with balusters up to the drum that was there; the attic between the drum's cornice and the gutter of the Dome
  ring(6.97, 33.5, 6.97, 33.95, col); ring(6.97, 33.95, 7.35, 34.2, col); ring(7.35, 34.2, 7.45, 34.55, col); ring(7.45, 34.55, 7.15, 34.66, GREY); ring(7.15, 34.6, 7.15, 35.4, col); ring(7.15, 35.4, 7.3, 35.45, col); ring(7.3, 35.45, 7.3, 35.62, col);
  ring(6.58, 43.3, 6.58, 45.0, GREY); ring(6.58, 44.9, 6.72, 44.98, col); ring(6.72, 44.98, 6.72, 45.3, col); ring(6.72, 45.3, 6.3, 45.48, DARK, 0.5);
  for (let i = 0; i < 8; i++) { const [na, nb] = side(i), F = frame(A, B, na, nb), h = 6.8 * T;
    for (const e of [-1, 1]) box(L, F, e < 0 ? -h - 0.03 : h - 0.52, e < 0 ? 0.52 - h : h + 0.03, 6.75, 6.98, 29.0, 33.6, col, 0.7, fine); // corner pilasters
    for (const e of [-1, 1]) box(L, F, e < 0 ? -2.62 : 1.5, e < 0 ? -1.5 : 2.62, 6.4, 6.68, 43.6, 44.95, col, 0.7, fine);
    if (fine) for (let k = 0; k < 9; k++) { const s = (k - 4) * 0.42; if (i % 2 || Math.abs(s) < 1.7) box(L, F, s - 0.09, s + 0.09, 7.13, 7.24, 34.75, 35.36, col); }
    if (i % 2) { // blind niche in the drum: tan boards in the stone frame
      const w = 0.42, ys = 39.9, N8 = fine ? 8 : 3, d = 6.36, p = (t) => [Math.cos(t) * w, ys + Math.sin(t) * w]; put(L, [F.P(-w, d, 36.8), F.P(w, d, 36.8), F.P(w, d, ys), F.P(-w, d, ys)], F.N(0, 1, 0), NICHE, 0.8);
      for (let k = 0; k < N8; k++) { const [s0, y0] = p(k / N8 * Math.PI), [s1, y1] = p((k + 1) / N8 * Math.PI); put(L, [F.P(s0, d, ys), F.P(s1, d, ys), F.P(s1, d, y1), F.P(s0, d, y0)], F.N(0, 1, 0), NICHE, 0.8); }
    }
    if (i % 2) { // round window under a dark hood on the four oblique sides
      const y = 32.35, n = fine ? 16 : 8, C = (r, k, d) => F.P(Math.cos(k / n * 6.2832) * r, d, y + Math.sin(k / n * 6.2832) * r); for (let k = 0; k < n; k++) { const mid = (k + 0.5) / n * 6.2832; put(L, [C(0.42, k, 6.97), C(0.42, k + 1, 6.97), C(0.8, k + 1, 6.97), C(0.8, k, 6.97)], F.N(0, 1, 0), DARK); if (fine) { put(L, [C(0.8, k, 6.75), C(0.8, k + 1, 6.75), C(0.8, k + 1, 6.97), C(0.8, k, 6.97)], F.N(Math.cos(mid), 0, Math.sin(mid)), DARK); put(L, [C(0.3, k, 6.9), C(0.3, k + 1, 6.9), C(0.42, k + 1, 6.97), C(0.42, k, 6.97)], F.N(-Math.cos(mid), 1, -Math.sin(mid)), col); } }
      put(G, [[-0.32, -0.32], [0.32, -0.32], [0.32, 0.32], [-0.32, 0.32]].map(([s, q]) => F.P(s, 6.85, y + q)), F.N(0, 1, 0), WHITE, 0.1, [1, 1]); box(L, F, -0.95, 0.95, 6.75, 7.07, y - 1.0, y - 0.82, DARK);
    }
    { if (fine) for (let q = 0; q < 6; q++) put(L, [F.P(-2.1, 6.812, 29.75 + q * 0.62), F.P(2.1, 6.812, 29.75 + q * 0.62), F.P(2.1, 6.812, 29.775 + q * 0.62), F.P(-2.1, 6.812, 29.775 + q * 0.62)], F.N(0, 1, 0), DARK); // joints of the panels
    }
  }
  for (const F of four) for (const e of [-1, 1]) { // a pair of columns at both ends of the main sides, an entablature and two urns on them
    const m = e * 3.0; box(L, F, m - 0.98, m + 0.98, 6.0, 8.0, 28.1, 29.05, col); box(L, F, m - 0.95, m + 0.95, 6.0, 7.95, 33.6, 34.1, col); box(L, F, m - 1.12, m + 1.12, 6.0, 8.15, 34.1, 34.3, col); box(L, F, m - 1.2, m + 1.2, 6.0, 8.25, 34.3, 34.62, col); box(L, F, m - 0.85, m + 0.85, 6.9, 7.85, 34.62, 35.55, col); if (fine) box(L, F, m - 0.92, m + 0.92, 6.9, 7.92, 35.5, 35.66, col);
    for (const s of [-0.48, 0.48]) { const p = F.P(m + s, 7.45, 0); turn(L, p[0], p[1], fine ? [[0.36, 29.05], [0.36, 29.25], [0.27, 29.4], [0.255, 30.4], [0.3, 30.45], [0.3, 30.6], [0.25, 30.65], [0.225, 33.1], [0.3, 33.2], [0.27, 33.28], [0.36, 33.6]] : [[0.27, 29.05], [0.24, 33.6]], col, fine ? 10 : 5); if (fine) { const u = F.P(m + s, 7.45, 0); turn(L, u[0], u[1], [[0.24, 35.66], [0.13, 35.75], [0.3, 36.0], [0.31, 36.12], [0.12, 36.3], [0.1, 36.42], [0.001, 36.66]], col, 8); }
      box(L, F, m + s - 0.2, m + s + 0.2, 6.75, 7.0, 29.05, 33.6, col, 0.7, false); }
    if (!fine) { const u = F.P(m, 7.45, 0); turn(L, u[0], u[1], [[0.3, 35.55], [0.001, 36.6]], col, 4); }
  }
}
