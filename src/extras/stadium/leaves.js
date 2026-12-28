// The iron gates of the stadium: two leaves to an opening, as tall as the opening itself, hung on a row of knuckles. Read by eye off photographs of the north gate and of
// gate D: square frame, flat rails about 0.72 m apart, thin upright bars, a row of slanted bars under the top rail and over the bottom one, a flat bowed plate two thirds up
// and one great thin ring drawn over both leaves, with the bars set twice as close in two opposite quarters of it. Sizes of the bars are assumed. No arch stands in the wall.
import * as THREE from 'three';

const TAU = Math.PI * 2, PITCH = 0.118; // bars, centre to centre
// a thin round bar without ends, which nobody sees
function stick(M, a, b, r, n) { if (M.nil) return; const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), z = d.map((v) => v / l), x = Math.abs(z[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], k = Math.hypot(...y), v = y.map((q) => q / k), u = [v[1] * z[2] - v[2] * z[1], v[2] * z[0] - v[0] * z[2], v[0] * z[1] - v[1] * z[0]], N = (i) => { const t = i / n * TAU; return [0, 1, 2].map((j) => u[j] * Math.cos(t) + v[j] * Math.sin(t)); }, P = (p, e) => [0, 1, 2].map((j) => p[j] + e[j] * r);
  for (let i = 0; i < n; i++) { const e = N(i), f = N(i + 1); M.soft(P(a, e), P(a, f), P(b, f), P(b, e), e, f, f, e, e, 1); } }
// a square bar without its ends
function flat(M, a, b, w, col, h) { if (M.nil) return; const n = M.i.length, k = M.p.length; M.beam(a, b, w, col, h); M.i.length = n + 24; M.p.length = k + 48; M.n.length = k + 48; M.u.length = (k + 48) / 3 * 2; M.c.length = k + 48; }
// tools: { bar, tube } of wall.js. S: { near: { iron }, far: { iron, bars } }. A(s, h, o): point of the stretch of wall. o: depth of the leaves. open: they stand swung into the building
export function hangLeaves({ bar, tube }, S, F, s0, s1, H, o, open, lite) {
  const I = S.near.iron, J = S.far.iron, A = F.P, yaw = Math.atan2(F.n[0], -F.n[1]), half = (s1 - s0) / 2, w = half - 0.085, top = H - 0.05, bot = 0.07, SL = 0.36, rows = Math.max(3, Math.round((top - bot - 2 * SL) / 0.72)), rh = (top - bot - 2 * SL) / rows;
  const yc = H * 0.455, ra = w * 0.985, rb = Math.min(H * 0.235, 1.75), yb = H * 0.675, ring = (x) => rb * Math.sqrt(Math.max(0, 1 - (x / ra) ** 2)); // x from the middle of the opening
  for (const [s, k] of [[s0, 1], [s1, -1]]) {
    // post on the jamb and the knuckles the leaf turns on
    for (const M of [I, J]) bar(M, A(s + k * 0.035, 0, o), A(s + k * 0.035, H, o), 0.07);
    const n = Math.round(H / 1.15); for (let i = 0; i < n; i++) { const h = 0.32 + (H - 0.75) * i / (n - 1); tube(I, A(s + k * 0.075, h, o + 0.045), A(s + k * 0.075, h + 0.17, o + 0.045), 0.03, 0.03, 6); I.box(A(s + k * 0.03, h + 0.02, o + 0.05), 0.1, 0.13, 0.016, yaw); }
    const L = open ? (q, h, d = 0) => A(s + k * (0.1 + d), h, o - 0.02 - q) : (q, h, d = 0) => A(s + k * (0.08 + q), h, o + d), rail = (M, h, t, d) => flat(M, L(0, h), L(w, h), d, 1, t);
    for (const M of [I, J]) { for (const q of [0.03, w - 0.03]) bar(M, L(q, bot - 0.03), L(q, top), 0.06); for (const h of [bot, top - 0.03]) rail(M, h, 0.06, 0.06); for (const h of [bot + SL, top - SL]) rail(M, h, 0.042, 0.02); }
    for (let i = 1; i < rows; i++) rail(I, bot + SL + rh * i, 0.036, 0.016);
    // slanted bars in the first and the last row
    const m = Math.round(w / 0.215); for (let i = 0; i < m; i++) for (const h of [bot + 0.02, top - SL + 0.02]) { const q = 0.06 + (w - 0.12) * i / m; stick(I, L(q, h + SL - 0.05), L(q + (w - 0.12) / m, h), 0.009, 3); }
    // upright bars, and between them a second set in the upper right and the lower left quarter of the ring
    const c = Math.round(w / PITCH), X = (q) => k * (q - w); for (let i = 1; i < c; i++) { const q = w * i / c; stick(I, L(q, bot), L(q, top - 0.03), 0.0095, lite ? 3 : 4); }
    for (let i = 0; i < c; i++) { const q = w * (i + 0.5) / c, r = ring(X(q)); if (r > 0.12) stick(I, L(q, k < 0 ? yc : yc - r), L(q, k < 0 ? yc + r : yc), 0.0075, 3); }
    for (const [M, n] of [[I, lite ? 8 : 15], [J, lite ? 4 : 6]]) for (const e of [1, -1]) for (let i = 0; i < n; i++) { const a = Math.PI / 2 * i / n, b = Math.PI / 2 * (i + 1) / n, P = (t) => L(w - Math.cos(t) * ra + 0.0, yc + e * Math.sin(t) * rb, 0.014); flat(M, P(a), P(b), M === I ? 0.014 : 0.03, 1, M === I ? 0.034 : 0.04); }
    // the bowed plate
    for (const [M, n] of [[I, lite ? 4 : 7], [J, 3]]) { const y = (q) => yb + 0.30 * Math.max(0, 1 - ((q - w) / (w * 0.62)) ** 2); const Q = [0.05, ...Array.from({ length: n + 1 }, (_, i) => w * 0.38 + (w * 0.62 - 0.05) * i / n)]; for (let i = 0; i + 1 < Q.length; i++) flat(M, L(Q[i], y(Q[i]), 0.022), L(Q[i + 1], y(Q[i + 1]), 0.022), 0.014, 1, 0.13); }
    // meeting stile: lock box, pull, bolt into the ground
    const q = w - 0.13; I.box(L(q, 1.0, 0.03), open ? 0.07 : 0.17, 0.28, open ? 0.17 : 0.07, yaw); if (k > 0) { tube(I, L(q, 1.04, 0.1), L(q, 1.24, 0.1), 0.011, 0.011, 6); for (const h of [1.04, 1.24]) tube(I, L(q, h, 0.03), L(q, h, 0.1), 0.011, 0.011, 5); } tube(I, L(w - 0.09, 0.005, 0.04), L(w - 0.09, 0.62, 0.04), 0.012, 0.012, 6);
    // from further away the bars are a picture: one bar wide, one row high
    S.far.bars.quad(L(0, bot), L(w, bot), L(w, top), L(0, top), open ? F.N(k, 0, 0) : F.N(0, 0, 1), 1, [0, 0, c, 0, c, (top - bot) / rh, 0, (top - bot) / rh]);
  }
  for (const s of [s0, s1]) for (const h of [0, H]) S.box.expandByPoint(new THREE.Vector3(...A(s, h, 0)));
}

// Right-hand opening of the north gate: a stair against the brick, its iron balustrade towards the way in (photograph of the gate at dusk). Steps, landing and door above are assumed.
// M: lit masonry, iron: ironwork; m: middle of the opening along the wall. Returns the outline that stops a visitor, in s and o
export function gateStair({ bar, tube }, M, iron, F, m, floor = 0) {
  const N = 17, R = 0.17, G = 0.29, a = m + 0.55, b = m + 2.35, o0 = -2.4, A = (s, h, o) => F.P(s, h + floor, o), H = N * R, o1 = o0 - N * G, STEP = [0.30, 0.285, 0.25], STONE = [0.42, 0.39, 0.33], BR = [0.33, 0.24, 0.16], up = [0, 1, 0], out = F.N(0, 0, 1), k = 1 / 2.4, Q0 = [0.21, 0.11, 0.21, 0.11, 0.21, 0.11, 0.21, 0.11], uv = (q) => q.map((v) => v * k);
  for (let i = 0; i < N; i++) { const o = o0 - i * G, h = i * R; M.quad(A(a, h, o), A(b, h, o), A(b, h + R, o), A(a, h + R, o), out, STEP.map((v) => v * 0.8), Q0); M.quad(A(a, h + R, o + 0.025), A(b, h + R, o + 0.025), A(b, h + R, o - G), A(a, h + R, o - G), up, STEP, Q0); }
  M.quad(A(a, H, o1), A(b, H, o1), A(b, H, o1 - 1.9), A(a, H, o1 - 1.9), up, STEP, Q0);
  // cheek of brick under a stone string, towards the way in, and its thickness
  const w = 0.24, y = (o) => Math.min(H, (o0 - o) * R / G) + 0.32, C = [o0 + 0.18, o1, o1 - 1.9]; for (let i = 0; i < 2; i++) { const p = C[i], q = C[i + 1], hp = Math.max(0.1, y(p)), hq = y(q); M.quad(A(a - w, 0, p), A(a - w, 0, q), A(a - w, hq, q), A(a - w, hp, p), F.N(-1, 0, 0), BR, uv([p, 0, q, 0, q, hq, p, hp])); M.quad(A(a, 0, p), A(a, 0, q), A(a, hq, q), A(a, hp, p), F.N(1, 0, 0), BR, uv([p, 0, q, 0, q, hq, p, hp]));
    M.quad(A(a - w - 0.03, hp, p), A(a + 0.03, hp, p), A(a + 0.03, hq, q), A(a - w - 0.03, hq, q), up, STONE, Q0); M.quad(A(a - w - 0.03, hp - 0.16, p), A(a - w - 0.03, hq - 0.16, q), A(a - w - 0.03, hq, q), A(a - w - 0.03, hp, p), F.N(-1, 0, 0), STONE, Q0); } M.quad(A(a - w, 0, C[0]), A(a, 0, C[0]), A(a, 0.32, C[0]), A(a - w, 0.32, C[0]), out, STONE);
  // wall on the other side and at the head, with a door
  M.quad(A(b, 0, o0 + 1.0), A(b, 0, o1 - 1.9), A(b, 6.2, o1 - 1.9), A(b, 6.2, o0 + 1.0), F.N(-1, 0, 0), BR, uv([0, 0, 7.9, 0, 7.9, 6.2, 0, 6.2])); M.quad(A(a - w, 0, o1 - 1.9), A(b, 0, o1 - 1.9), A(b, 6.2, o1 - 1.9), A(a - w, 6.2, o1 - 1.9), out, BR, uv([0, 0, 2, 0, 2, 6.2, 0, 6.2])); M.quad(A(a + 0.35, H, o1 - 1.87), A(b - 0.35, H, o1 - 1.87), A(b - 0.35, H + 2.2, o1 - 1.87), A(a + 0.35, H + 2.2, o1 - 1.87), out, [0.05, 0.05, 0.055]);
  // balustrade with lozenges, rail on the wall
  const z = a - w / 2, T = (o) => y(o); bar(iron, A(z, T(o0) + 0.92, o0), A(z, H + 0.32 + 0.92, o1), 0.05); bar(iron, A(z, T(o0) + 0.1, o0), A(z, H + 0.42, o1), 0.03); bar(iron, A(z, H + 1.24, o1), A(z, H + 1.24, o1 - 1.85), 0.05);
  for (let i = 0; i <= 26; i++) { const o = o0 - (N * G + 1.8) * i / 26; bar(iron, A(z, T(o), o), A(z, T(o) + 0.92, o), i % 6 ? 0.016 : 0.045); if (i % 6 === 3) for (const e of [-1, 1]) { bar(iron, A(z, T(o) + 0.5 + e * 0.34, o), A(z, T(o) + 0.5, o + 0.16), 0.014); bar(iron, A(z, T(o) + 0.5 + e * 0.34, o), A(z, T(o) + 0.5, o - 0.16), 0.014); } }
  tube(iron, A(b - 0.08, 0.95, o0 + 0.2), A(b - 0.08, H + 0.95, o1), 0.022, 0.022, 7); for (let i = 0; i < 5; i++) { const o = o0 - N * G * (i + 0.3) / 5; tube(iron, A(b, (o0 - o) * R / G + 0.9, o), A(b - 0.08, (o0 - o) * R / G + 1.0, o), 0.01, 0.01, 5); }
  return { a, b, w, o0, n: N, rise: R, run: G, foot: o0 + 0.2, head: o1 - 1.9, wall: o0 + 1.0 };
}
