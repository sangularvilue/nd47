// Main Building: roof and eaves of the baked model put where the lidar has them (USGS 3DEP 2017; heights over 223 m, 0.1 to 0.2 m). Applied to every level as it arrives, called from extras/doors/halls.js.
// The gutter lies at 20.0 (bake 21.2), the slate starts 1.9 m behind the edge of the cornice and climbs at 45 degrees to the deck at 24.8 (bake: from the very edge, steep, to 25.4), 1.2 m lower over the front block.
// The 1.2 m come out of the plain brick between the rows of windows, 0.4 m each (assumed: no source gives the heights of the window rows). Drum, dome and statue stay; the walls of the drum reach down to the new roof.
import { edit, face, W } from '../extras/doors/masses.js';

const PTS = [[9.4, 0], [10.9, -0.4], [14.4, -0.4], [15.7, -0.8], [19.0, -0.8], [19.8, -1.2], [21.4, -1.2], [25.4, -0.6], [28.0, 0]];
export function shiftY(y) { if (y <= PTS[0][0]) return y; for (let i = 1; i < PTS.length; i++) if (y < PTS[i][0]) { const [a, p] = PTS[i - 1], [b, q] = PTS[i]; return y + p + (q - p) * (y - a) / (b - a); } return y; }
const height = (b, y) => { const s = shiftY(y), k = Math.min(1, Math.max(0, (b + 16) / 4)); return y > 21.4 ? s + (y - 1.2 - s) * k : s; }; // the front block is lower as a whole

// Eaves of the bake: from, to (a east, b south), then 1 = inner corner; the rest of a row is kept from the fit and not used. They give the baked dormers their walls, and the gutter floor its outline
const D = 3, KEEP = 99, EDGE = [
  [-49.1, -38.7, -49.1, -26.9, 0, 0, 0.8], [-49.1, -26.9, -46.2, -23.8, 0, 0, 0.8], [-46.2, -23.8, -36.1, -23.8, 0, 1, 0.8], [-36.1, -23.8, -36.1, -18.9, 1, 0], [-36.1, -18.9, -32.1, -18.9, 0, 1], [-32.1, -18.9, -32.1, -17.8, 1, 0, KEEP], [-32.1, -17.8, -21.8, -17.8], [-21.8, -17.8, -21.8, -18.9, 0, 1, KEEP], [-21.8, -18.9, -16.1, -18.9, 1, 0], [-16.1, -18.9, -16.1, -22.5, 0, 1, KEEP], [-16.1, -22.5, -9.9, -22.5, 1, 1, 0.8],
  [-9.9, -22.5, -9.9, -15.7, 1, 1, 1.4, 0.9], [-9.9, -15.7, -17.8, -15.7, 1, 0], [-17.8, -15.7, -17.8, 0.9], [-17.8, 0.9, 17.8, 0.9, 0, 0, 1.2], [17.8, 0.9, 17.8, -15.7], [17.8, -15.7, 9.9, -15.7, 0, 1], [9.9, -15.7, 9.9, -22.5, 1, 1, 1.4, 0.9], [9.9, -22.5, 16.1, -22.5, 1, 1, 0.8],
  [16.1, -22.5, 16.1, -18.9, 1, 0, KEEP], [16.1, -18.9, 21.8, -18.9, 0, 1], [21.8, -18.9, 21.8, -17.8, 1, 0, KEEP], [21.8, -17.8, 32.1, -17.8], [32.1, -17.8, 32.1, -18.9, 0, 1, KEEP], [32.1, -18.9, 36.1, -18.9, 1, 0], [36.1, -18.9, 36.1, -23.8, 0, 1], [36.1, -23.8, 46.2, -23.8, 1, 0, 0.8], [46.2, -23.8, 49.1, -26.9, 0, 0, 0.8], [49.1, -26.9, 49.1, -38.7, 0, 0, 0.8],
  [49.1, -38.7, 45.7, -42.1], [45.7, -42.1, 35.7, -42.1, 0, 1], [35.7, -42.1, 35.7, -46.7, 1, 0], [35.7, -46.7, 11.3, -46.7, 0, 1], [11.3, -46.7, 11.3, -58.3, 1, 0, 1.3], [11.3, -58.3, -12.7, -58.3], [-12.7, -58.3, -12.7, -46.7, 0, 1], [-12.7, -46.7, -40.4, -46.7, 1, 0], [-40.4, -46.7, -40.4, -42.1, 0, 1, 6.1], [-40.4, -42.1, -45.7, -42.1, 1, 0], [-45.7, -42.1, -49.1, -38.7],
].map(([a, b, c, d, i = 0, j = 0, f = 1.9, w = D]) => { const l = Math.hypot(c - a, d - b), t = [(c - a) / l, (d - b) / l]; return { a, b, l, t, n: [-t[1], t[0]], lo: i ? -11 : -0.25, hi: l + (j ? 11 : 0.25), w, f }; });
// dormers of the bake: middle, on which wall ('a' = a wall across the east axis). They all go; the lidar's are in SET
const DORMER = [...[-6.6, 1.25, 9.1].map((x) => ['b', -58.3, x]), ...[-12.7, 11.3].flatMap((w) => [-55.5, -47.75].map((x) => ['a', w, x])), ...[-37.4, -29.6, -21.75, -13.9, 16.75, 24.6, 32.3].map((x) => ['b', -46.7, x]), ...[36.1, 43.9].map((x) => ['b', -42.1, x]),
  ...[-49.1, 49.1].flatMap((w) => [-36.75, -28.9].map((x) => ['a', w, x])), ...[-44.25, -37.9, 37.9, 44.25].map((x) => ['b', -23.8, x]), ...[-15, 11.1].map((x) => ['b', -22.5, x]), ...[-12.6, 12.6].map((x) => ['b', 0.9, x])]
  .map(([k, w, x]) => { const q = k === 'a' ? [w, x] : [x, w]; return [k === 'a' ? 1 : 0, x, EDGE.filter((e) => Math.abs((q[0] - e.a) * e.n[0] + (q[1] - e.b) * e.n[1]) < 0.05 && Math.abs(e.n[k === 'a' ? 0 : 1]) > 0.9)[0]]; });

const TURRET = (a, b) => Math.abs(Math.abs(a) - 20) < 1.95 && b > -24.7 && b < -20.5;
const BAY = (a, b, y) => Math.abs(Math.abs(a) - 26.9) < 5 && b > -22.7 && b < -17.9 && Math.abs(y - (24.55 - Math.abs(Math.abs(a) - 26.9) * 0.8)) < 0.22; // the small gable roofs over the two front bays
const behind = (e, a, b) => (e.a - a) * e.n[0] + (e.b - b) * e.n[1];
const inDrum = (a, b) => Math.abs(a + 0.6) < 10.6 && b > -43.35 && b < -23.4, inGable = (a, b) => Math.abs(a) < 9.05 && b > -1.9, sideBay = (a, b) => Math.abs(a) > 16.4 && b > -11.2 && b < -4.4, frontBay = (a, b) => Math.abs(Math.abs(a) - 26.9) < 5.3 && b > -19.7;
const baked = (a, b) => DORMER.some(([k, x, e]) => { const o = behind(e, a, b); return Math.abs((k ? b : a) - x) < 1.3 && o > -0.5 && o < 4; });
// the hipped roof over the front stem, whose eave stood 0.9 m clear of its cornice: its faces, rolls and side boards (heights as baked)
const stem = (P, slate) => P.every(([a, b]) => Math.abs(a) < 9.3 && b > -13.2 && b < 3.1) && (P.some(([a, b, y]) => Math.abs(a) < 0.25 && Math.abs(b + 6.5) < 0.3 && y > 30.6) || (slate ? P.some(([a, b, y]) => Math.abs(Math.abs(a) - 6.1) < 0.2 && Math.abs(b + 0.2) < 0.4 && y > 25) : P.every(([a, b, y]) => Math.abs(Math.abs(a) - 9) < 0.2 && b > -1.2 && y > 20.8 && y < 25.6)));
// the slate, the deck and their edges in the bake: rebuilt below
function gone(P, c) {
  const y0 = Math.min(P[0][2], P[1][2], P[2][2]), y1 = Math.max(P[0][2], P[1][2], P[2][2]), slate = /^slate/.test(c); if ((slate || c === 'plain') && y0 > 20.8 && stem(P, slate)) return true; if (y0 > 21.25 && y1 < 27 && !P.some(([a, b, y]) => TURRET(a, b) || BAY(a, b, y)) && P.every(([a, b]) => baked(a, b) && !inGable(a, b))) return true; if (y0 < 20.9 || y1 > (slate ? 25.75 : 26.6) || !(slate || c === 'plain')) return false;
  if (!slate && y0 > 25.2 && y1 - y0 < 0.03 && y1 < 25.7) return true;                                                           // the deck
  if (!slate && y0 > 25.15 && y1 - y0 < 0.95 && !P.every(([a, b]) => inDrum(a, b) || inGable(a, b)) && Math.max(...[0, 1].map((k) => Math.max(P[0][k], P[1][k], P[2][k]) - Math.min(P[0][k], P[1][k], P[2][k]))) > 3) return true; // its rails
  if (P.every(([a, b]) => sideBay(a, b))) return y1 > 21.45;
  if (!slate && P.every(([a, b]) => frontBay(a, b) || b > -22.4 && Math.abs(Math.abs(a) - 26.9) < 5.6) && P.some(([a, b, y]) => y > 25.3 && Math.abs(Math.abs(a) - 26.9) > 1.5)) return true;       // rolls of the hips that went
  if (P.every(([a, b]) => TURRET(a, b)) || P.some(([a, b, y]) => BAY(a, b, y)) || P.every(([a, b]) => inGable(a, b))) return false; if (slate) return true;
  return !P.some(([a, b]) => inDrum(a, b) || frontBay(a, b));
}
function move(p, n, c) {
  const [a, b, y] = p; if (y < 9.4 || y > 34) return; const slate = c === 'slate';
  if (!slate && inDrum(a, b) && y > 24.9 && !(c === 'plain' && y < 25.8 && Math.abs(Math.abs(a) - 9) < 0.4 && b > -25.9)) { if (y < 25.3 && c === 'brick') p[2] = 20.1; return; } // the drum
  p[2] = height(b, y);
}

// ---- the new roof: blocks with sloping sides that run into each other. Sides: point on the eave, way out, where the slope starts behind the edge; `off`: how far a side inside the building reaches, not drawn
const SLOPE = 0.92, FOOT = 20.02, DECK = 24.8, S2 = Math.SQRT1_2, side = (a, b, na, nb, f, open = true) => ({ a, b, n: [na, nb], f, open });
const rect = (a0, a1, b0, b1, w, e, n, s) => [side(a0, 0, -1, 0, w ?? 0, w !== null), side(a1, 0, 1, 0, e ?? 0, e !== null), side(0, b0, 0, -1, n ?? 0, n !== null), side(0, b1, 0, 1, s ?? 0, s !== null)];
const BLOCKS = [
  [...rect(-49.1, 49.1, -42.1, -23.8, 0.8, 0.8, 1.9, 0.8), ...[-1, 1].flatMap((e) => [side(e * 47.4, -40.4, e * S2, -S2, 1.9), side(e * 47.65, -25.35, e * S2, S2, 0.8)])],
  rect(-40.4, 35.7, -46.7, -34, 6.1, 1.9, 1.9, null),
  rect(-36.1, -16.1, -35, -18.9, 1.9, 1.9, null, 1.9), rect(16.1, 36.1, -35, -18.9, 1.9, 1.9, null, 1.9),
  rect(-20, 20, -35, -22.5, null, null, null, 0.8), rect(-9.9, 9.9, -35, -10, 1.4, 1.4, null, null),
  rect(-17.8, 17.8, -15.7, 0.9, 1.9, 1.9, 1.9, 1.2), rect(-12.7, 11.3, -58.3, -38, 1.9, 1.3, 1.9, null),
];
const rise = (s, a, b) => (s.open ? FOOT + ((s.a - a) * s.n[0] + (s.b - b) * s.n[1] - s.f) / SLOPE : (s.a - a) * s.n[0] + (s.b - b) * s.n[1] < 0 ? -99 : 99), top = (B, a, b) => B.reduce((h, s) => Math.min(h, rise(s, a, b)), DECK);
const clip = (P, f) => P.flatMap((p, i) => { const q = P[(i + 1) % P.length], u = f(p), v = f(q), r = u >= 0 ? [p] : []; if ((u >= 0) !== (v >= 0)) { const t = u / (u - v); r.push(p.map((x, k) => x + (q[k] - x) * t)); } return r; });
const within = (P, B, not) => { for (const s of B) if (s !== not) P = clip(P, ([a, b, y]) => (s.open ? (s.a - a) * s.n[0] + (s.b - b) * s.n[1] - s.f - (y - FOOT) * SLOPE : (s.a - a) * s.n[0] + (s.b - b) * s.n[1])); return P; };
const fan = (M, P, col, r, k) => { for (let i = 1; i + 1 < P.length; i += 2) face(M, [P[0], P[i], P[i + 1], P[Math.min(i + 2, P.length - 1)]], col, r, k); };
/** The slate and the lead, zinc and iron on it. R, L: Meshes of halls.js for 'slate' and 'plain'; l: level of detail */
export function roofs(R, L, l) {
  const root = (c) => c.map((x) => Math.sqrt(x / 4)), WHITE = root([1, 1, 1]), LEAD = root([0.111, 0.118, 0.138]), DARK = root([0.06, 0.058, 0.056]), UV = [0.41667, 0.41667];
  BLOCKS.forEach((B, n) => {
    const rest = BLOCKS.filter((q) => q !== B), seen = (p) => rest.every((q) => top(q, p[0], p[1]) < p[2] - 0.03), edges = [];
    for (const s of B) if (s.open) { const t = [s.n[1], -s.n[0]], at = (x, y) => { const d = s.f + (y - FOOT) * SLOPE; return [(s.n[0] ? s.a : 0) + t[0] * x - s.n[0] * d, (s.n[1] ? s.b : 0) + t[1] * x - s.n[1] * d, y]; }, o = Math.abs(s.n[0] * s.n[1]) > 0.1; // walls run along an axis: only the bevelled corners keep both numbers of their point
      const P = within([at(o ? -9 : -99, FOOT), at(o ? 9 : 99, FOOT), at(o ? 9 : 99, DECK), at(o ? -9 : -99, DECK)], B, s); if (P.length < 3) continue; fan(R, P, WHITE, 0.7, UV);
      P.forEach((p, i) => { const q = P[(i + 1) % P.length]; if (p[2] + q[2] > FOOT * 2 + 0.1 && Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.3 && (p[2] > DECK - 0.01 && q[2] > DECK - 0.01 ? 1 : p[0] * 7 + p[1] < q[0] * 7 + q[1])) edges.push([p, q]); }); }
    fan(L, within([[-99, 99, DECK], [99, 99, DECK], [99, -99, DECK], [-99, -99, DECK]], B, null), LEAD, 0.8, UV);
    if (l > 1) return;
    for (const [p, q] of edges) { // rolls on hips and round the deck, only where no other roof covers them; iron cresting round the front block
      const len = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), N = Math.ceil(len / 0.4), at = (i) => p.map((x, k) => x + (q[k] - x) * i / N), t = [(q[0] - p[0]) / len, (q[1] - p[1]) / len], w = [-t[1] * 0.09, t[0] * 0.09]; let from = -1;
      for (let i = 0; i <= N; i++) { const on = i < N && seen(at(i + 0.5)); if (on && from < 0) from = i; if (!on && from >= 0) { const A = at(from), Z = at(i), k = Math.hypot(...w) ? [w[0] / Math.hypot(...w) * 0.09, w[1] / Math.hypot(...w) * 0.09] : w, c = (P, e, h) => [P[0] + k[0] * e, P[1] + k[1] * e, P[2] + h]; for (const [e0, h0, e1, h1] of [[1, -0.06, 0, 0.08], [0, 0.08, -1, -0.06]]) { const V = [c(A, e0, h0), c(Z, e0, h0), c(Z, e1, h1), c(A, e1, h1)], u = [0, 1].map((x) => V[1][x] - V[0][x]), v = [0, 1].map((x) => V[3][x] - V[0][x]); face(L, u[0] * v[1] - u[1] * v[0] < 0 ? V : [V[1], V[0], V[3], V[2]], DARK, 0.6); } from = -1; }
        if (l < 1 && on && n === 6 && p[2] > DECK - 0.01 && q[2] > DECK - 0.01) { const m = at(i + 0.5), h = 0.42, V = [[m[0] - t[0] * 0.13, m[1] - t[1] * 0.13, DECK], [m[0] + t[0] * 0.13, m[1] + t[1] * 0.13, DECK], [m[0] + t[0] * 0.02, m[1] + t[1] * 0.02, DECK + h], [m[0] - t[0] * 0.02, m[1] - t[1] * 0.02, DECK + h]]; face(L, V, DARK, 0.6); face(L, [V[1], V[0], V[3], V[2]], DARK, 0.6); } }
    }
  });
}
// Dormers where the lidar shows them (18, ridge 23.1 to 25.5): middle of the front (a, b), way out, half width, ridge. Their fronts follow the bake: a sash in a painted frame under a small gable (assumed: no source close enough)
const SET = [...[-1, 1].flatMap((e) => [[e * 48.15, -32.3, e, 0, 1.05, 24.2], [e * 40.2, -24.5, 0, 1, 1.05, 24.3], [e * 13.85, -23.2, 0, 1, 1.05, 24.2], [e * 11.6, -13.6, 0, -1, 1.05, 24.2], [e * 9.25, -18.25, e, 0, 1.05, 23.2], [e * 11.45, -0.4, 0, 1, 1.05, 24.3], [e * 27.45, -44.75, 0, -1, 1.6, 25.5], [e * 17.6, -44.2, 0, -1, 1.05, 24.2]]), [40.1, -39.9, 0, -1, 1.05, 24.1], [-40.4, -39.9, 0, -1, 1.05, 24.1], [5.3, -55.4, 0, -1, 1.05, 23.9], [-5.4, -55.5, 0, -1, 1.05, 23.9]];
/** R 'slate', L 'plain', G 'glass' */
export function dormers(R, L, G, l) {
  const root = (c) => c.map((x) => Math.sqrt(x / 4)), PAINT = root([0.50, 0.44, 0.33]), CHEEK = root([0.17, 0.185, 0.20]), WHITE = root([1, 1, 1]), DARK = root([0.06, 0.058, 0.056]), UV = [0.41667, 0.41667];
  { // over the front stem: ridge point 29.8, eave on the cornice at 20.9
    const X = [0, -6.5, 29.8], A = 9.15, E = [3.05, -16.05], y = 20.9, c = [[-A, E[0], y], [A, E[0], y], [A, E[1], y], [-A, E[1], y]], x1 = [0.01, -6.5, 29.8], x0 = [-0.01, -6.5, 29.8], f = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    c.forEach((p, i) => { const n = c[(i + 1) % 4], t = i === 0 ? [x1, x0] : i === 2 ? [x0, x1] : [X, X]; face(R, [p, n, t[0], t[1]], WHITE, 0.7, UV); });
    face(L, [[-A, 3.05, 20.5], [A, 3.05, 20.5], [A, 3.05, 20.95], [-A, 3.05, 20.95]], DARK, 0.6); for (const e of [-1, 1]) { const V = [[e * A, 3.05, 20.5], [e * A, -2, 20.5], [e * A, -2, 20.95], [e * A, 3.05, 20.95]]; face(L, e > 0 ? V : [V[1], V[0], V[3], V[2]], DARK, 0.6); }
    face(L, [[-A, -2, 20.5], [A, -2, 20.5], [A, 3.05, 20.5], [-A, 3.05, 20.5]], DARK, 0.7);
    for (const p of c) { const d = [X[0] - p[0], X[1] - p[1]], l = Math.hypot(...d), k = [-d[1] / l * 0.09, d[0] / l * 0.09], q = (P, e, h) => [P[0] + k[0] * e, P[1] + k[1] * e, P[2] + h]; for (const e of [1, -1]) { const V = [q(p, e, -0.05), q(X, e, -0.05), q(X, 0, 0.09), q(p, 0, 0.09)]; face(L, e > 0 ? V : [V[1], V[0], V[3], V[2]], DARK, 0.6); } }
  }
  for (const e of [-1, 1]) { // hipped roofs over the bays on the sides of the front block (lidar: ridge 23.1)
    const p = (o, s, y) => [e * (17.8 - o), -7.4 + s, y], S = (V) => face(R, e > 0 ? V : [...V].reverse(), WHITE, 0.7, UV);
    S([p(0.1, 2.4, 20.05), p(0.1, -2.4, 20.05), p(1.5, -0.02, 23.1), p(1.5, 0.02, 23.1)]); S([p(5.2, 2.4, 20.05), p(0.1, 2.4, 20.05), p(1.5, 0, 23.1), p(5.2, 0, 23.1)]); S([p(0.1, -2.4, 20.05), p(5.2, -2.4, 20.05), p(5.2, 0, 23.1), p(1.5, 0, 23.1)]);
  }
  for (const [a, b, na, nb, w, top0] of SET) {
    const P = (s, o, y) => [a - nb * s - na * o, b + na * s - nb * o, y], eave = top0 - w * 1.32, foot = Math.min(20.3, roofTop(a, b) || 99), back = (y) => { let o = 0; while (o < 9 && roofTop(...P(0, o, 0)) < y + 0.05) o += 0.1; return o + 0.15; };
    const q = (M, V, out, col, r = 0.7, k = null) => { const [A, B, , D] = V, u = B.map((x, i) => x - A[i]), v = D.map((x, i) => x - A[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], w0 = [-nb * out[0] - na * out[1], na * out[0] - nb * out[1], out[2]]; face(M, n[0] * w0[0] + n[1] * w0[1] + n[2] * w0[2] > 0 ? [V[1], V[0], V[3], V[2]] : V, col, r, k); };
    const board = (s0, s1, y0, y1, o0, o1) => { q(L, [P(s0, o0, y0), P(s1, o0, y0), P(s1, o0, y1), P(s0, o0, y1)], [0, -1, 0], PAINT); if (l > 1) return; for (const [s, e] of [[s0, -1], [s1, 1]]) q(L, [P(s, o0, y0), P(s, o1, y0), P(s, o1, y1), P(s, o0, y1)], [e, 0, 0], PAINT); q(L, [P(s0, o0, y1), P(s1, o0, y1), P(s1, o1, y1), P(s0, o1, y1)], [0, 0, 1], PAINT); q(L, [P(s0, o0, y0), P(s1, o0, y0), P(s1, o1, y0), P(s0, o1, y0)], [0, 0, -1], PAINT); };
    const c = w - 0.2, g = c - 0.2, sill = foot + 0.55, head = eave - 0.12, be = back(eave), bt = back(top0);
    for (const e of [-1, 1]) {
      q(L, [P(e * c, 0, foot), P(e * c, be, eave), P(e * c, be - 0.01, eave), P(e * c, 0, eave)], [e, 0, 0], CHEEK, 0.75, UV);
      const lo = eave - 0.02, ov = -0.16; q(R, [P(e * (w + 0.02), ov, lo), P(e * (w + 0.02), be, lo), P(0, bt, top0), P(0, ov, top0)], [e, 0, 1], WHITE, 0.7, UV);
      q(L, [P(e * (w + 0.02), ov, lo - 0.14), P(e * (w + 0.02), ov, lo + 0.03), P(0, ov, top0 + 0.03), P(0, ov, top0 - 0.18)], [0, -1, 0], PAINT);                              // raking board
      if (l < 2) { q(L, [P(e * (w + 0.02), ov, lo - 0.14), P(0, ov, top0 - 0.18), P(0, 0.02, top0 - 0.18), P(e * (w + 0.02), 0.02, lo - 0.14)], [-e, 0, -1], PAINT); q(L, [P(e * (w + 0.02), ov, lo - 0.14), P(e * (w + 0.02), be, lo - 0.14), P(e * (w + 0.02), be, lo + 0.02), P(e * (w + 0.02), ov, lo + 0.02)], [e, 0, 0], PAINT); }
    }
    q(L, [P(-c, 0, head + 0.05), P(c, 0, head + 0.05), P(0.01, 0, top0 - 0.1), P(-0.01, 0, top0 - 0.1)], [0, -1, 0], CHEEK, 0.75, UV);                                              // the little gable
    for (const e of [-1, 1]) board(e < 0 ? -c : g, e < 0 ? -g : c, foot, head, -0.02, 0.12); board(-c - 0.04, c + 0.04, head, head + 0.16, -0.06, 0.12); board(-g, g, foot, sill, 0, 0.12); board(-c - 0.03, c + 0.03, sill - 0.09, sill, -0.08, 0.12);
    q(G, [P(-g, 0.12, sill), P(g, 0.12, sill), P(g, 0.12, head), P(-g, 0.12, head)], [0, -1, 0], WHITE, 0.1, [1, 1]); if (l > 1) continue;
    const m = (sill + head) / 2; for (const [s0, s1, y0, y1, o] of [[-g, g, m - 0.035, m + 0.035, 0.05], [-0.022, 0.022, sill, head, 0.08], ...(w > 1.5 ? [[-g / 2 - 0.02, -g / 2 + 0.02, sill, head, 0.08], [g / 2 - 0.02, g / 2 + 0.02, sill, head, 0.08]] : []), [-g, -g + 0.06, sill, head, 0.07], [g - 0.06, g, sill, head, 0.07], [-g, g, sill, sill + 0.08, 0.07], [-g, g, head - 0.06, head, 0.07]]) q(L, [P(s0, o, y0), P(s1, o, y0), P(s1, o, y1), P(s0, o, y1)], [0, -1, 0], PAINT);
    for (const [s, o] of [[1, 0], [0, 1]]) for (const d of [-1, 1]) q(L, [P(-0.035 * s, -0.14 - 0.035 * o, top0), P(0.035 * s, -0.14 + 0.035 * o, top0), P(0.012 * s, -0.14 + 0.012 * o, top0 + 0.42), P(-0.012 * s, -0.14 - 0.012 * o, top0 + 0.42)], [d * o, d * s, 0], DARK);  // finial
  }
}
/** Tells the panes of the dormers which window they are, as hallwindows.js does for the baked ones: rooms and blinds behind them */
export function furnish(g, THREE) {
  const p = g.attributes.position, n = p.count, A = new Float32Array(n * 4), S = new Float32Array(n * 2);
  for (let i = 0; i < n; i += 4) {
    const x = [0, 1, 2, 3].map((k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]), e = [0, 1, 2].map((k) => x[1][k] - x[0][k]), f = [0, 1, 2].map((k) => x[3][k] - x[0][k]), nx = e[1] * f[2] - e[2] * f[1], nz = e[0] * f[1] - e[1] * f[0], h = Math.hypot(nx, nz) || 1, us = x.map((q) => (q[0] * nz - q[2] * nx) / h), ys = x.map((q) => q[1]), u0 = Math.min(...us), y0 = Math.min(...ys), w = Math.max(...us) - u0, t = Math.max(...ys) - y0;
    for (let k = 0; k < 4; k++) { A.set([us[k] - u0, ys[k] - y0, w, t], (i + k) * 4); S.set([(i * 37 + 11) % 3989, 2], (i + k) * 2); }
  }
  g.setAttribute('aWin', new THREE.BufferAttribute(A, 4)); g.setAttribute('aWinS', new THREE.BufferAttribute(S, 2)); return g;
}
// a fitting that stood on the baked deck (plan x, y, height): its new height, or null where the deck no longer reaches
export function onDeck(x, y, h) {
  if (h < 25) return h; const c = Math.cos(0.0412241), s = Math.sin(0.0412241), a = (x - 19.4) * c + (y + 28.5) * s, b = (x - 19.4) * s - (y + 28.5) * c, room = [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]];
  return h > 26.5 || room.every(([p, q]) => BLOCKS.some((B) => top(B, a + p, b + q) > DECK - 0.02)) ? (h > 26.5 ? height(b, h) : DECK) : null;
}
export const mainRoof = (m, v, ix) => edit(m, v, ix, move, gone);

// the gutter floor behind the cornice: one sheet under the whole roof (S: Mesh of halls.js, THREE's triangulation)
export function gutter(S, triangulate) {
  const P = EDGE.map((e) => [e.a - e.n[0] * 0.3, e.b - e.n[1] * 0.3]), n = [0, 1, 0], col = [0.075, 0.072, 0.070].map((x) => Math.sqrt(x / 4));
  for (const t of triangulate(P)) { const q = t.map((i) => P[i]), up = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) < 0, r = up ? q : [q[0], q[2], q[1]]; S.tri(r.map(([a, b]) => W([a, b, 20.02])), [n, n, n], r, col, 0.9); }
}
export const roofTop = (a, b) => BLOCKS.reduce((h, B) => Math.max(h, top(B, a, b)), 0); // for checks against the lidar
