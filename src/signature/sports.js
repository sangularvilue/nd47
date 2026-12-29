// The sports grounds east of the stadium: soccer, softball, track. Pages looked at (nothing of them is copied or shipped): tour.nd.edu/locations: alumni-stadium,
// melissa-cook-softball-stadium, harris-family-track-and-field. Lines, clay and outlines: public-domain aerial (USDA NAIP, 2022). No marks, no names, no boards.
// Assumed: the soccer press box toward the field (its windows, its roof); the back of the softball press box; the track's buildings north of the gate tower, their walls toward the track and the size of the press box behind it.
import { W, capPoly } from '../geo.js';
import { TER } from '../terrain.js';
import { Face, turn, shade, win, prism, front, lite, tiers, LIME, U } from './eastparts.js';
import { look, box } from './easthalls.js';

export const SOFTBALL = 962420163, SOCCER = 16058814, TRACK = 16066088;
const DARK = [0.035, 0.035, 0.038], METAL = [0.05, 0.048, 0.046], ALU = [0.62, 0.63, 0.64], DECK = [0.50, 0.50, 0.49], NAVY = [0.022, 0.034, 0.075], TAN = [0.52, 0.45, 0.345], YELLOW = [0.66, 0.5, 0.03], FROST = [0.55, 0.6, 0.64];
export const line = (P, d, at, a, c) => look(P, d, at, (a + c) / 2, c - a), PIN = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
const flat = (P, gbs, u0, u1, v0, v1, y, c = [0.8, 0.8, 0.8]) => gbs.roofs.flat.quad(...PIN(u0, u1, v0, v1).map((p) => W(P(...p), y)), [u0 / 4, v0 / 4], [u1 / 4, v0 / 4], [u1 / 4, v1 / 4], [u0 / 4, v1 / 4], c);
const near = (gbs) => gbs.detail || gbs.trim, turned = (P) => (a, b) => P(b, a);

// a railing between two points of the plan at heights y0, y1: posts, two rails; bars: upright ones as well
export function rail(P, gbs, a, c, y0, y1 = y0, { h = 1.05, col = METAL, step = 2, bars = false } = {}) {
  const D = near(gbs), F = new Face(P(...a), P(...c)), n = Math.max(1, Math.round(F.L / step)), y = (s) => y0 + (y1 - y0) * s / F.L, run = (z, t) => { for (const o of [-1, 1]) { const q = [F.P(0, o * 0.02, y0 + z), F.P(F.L, o * 0.02, y1 + z), F.P(F.L, o * 0.02, y1 + z + t), F.P(0, o * 0.02, y0 + z + t)]; D.quad(...(o > 0 ? q : [q[1], q[0], q[3], q[2]]), ...U, col); } };
  run(h - 0.05, 0.05); run(bars ? 0.1 : h * 0.5, 0.035); for (let i = 0; i <= n; i++) { const s = F.L * i / n; F.box(D, Math.max(0, s - 0.025), Math.min(F.L, s + 0.025), -0.025, 0.025, y(s), y(s) + h, col, false, false); }
  if (bars) for (let s = 0.14; s < F.L; s += 0.14) for (const o of [-1, 1]) { const q = [F.P(s - 0.01, 0, y(s) + 0.1), F.P(s + 0.01, 0, y(s) + 0.1), F.P(s + 0.01, 0, y(s) + h - 0.04), F.P(s - 0.01, 0, y(s) + h - 0.04)]; D.quad(...(o > 0 ? q : [q[1], q[0], q[3], q[2]]), ...U, col); }
}
// steps of a stand with planks to sit on, parted by aisles with half steps in them
export function stand(P, gbs, u0, h0, u1, h1, v0, v1, n, m, { deck = DECK } = {}) {
  tiers(P, gbs, u0, h0, u1, h1, v0, v1, n, deck); const D = near(gbs), d = Math.sign(u1 - u0), t = Math.abs(u1 - u0) / n, r = (h1 - h0) / n, A = 0.55, w = (v1 - v0) / m;
  const put = (a, c, u, y, wide, k, col) => { const q = (s, v, z) => W(P(u + d * s, v), z), f = (...p) => D.quad(...(d < 0 ? p : [p[1], p[0], p[3], p[2]]), ...U, col); f(q(0, a, y), q(0, c, y), q(0, c, y + k), q(0, a, y + k)); f(q(0, a, y + k), q(0, c, y + k), q(wide, c, y + k), q(wide, a, y + k)); };
  for (let i = 0; i < n; i++) { const u = u0 + d * t * i, y = h0 + r * (i + 1); for (let j = 0; j < m; j++) put(v0 + w * j + (j ? A : 0.1), v0 + w * (j + 1) - (j < m - 1 ? A : 0.1), u + d * t * 0.42, y + 0.36, 0.27, 0.05, ALU); if (i < n - 1) for (let j = 1; j < m; j++) put(v0 + w * j - A + 0.05, v0 + w * j + A - 0.05, u + d * t * 0.55, y, t * 0.45, r / 2, shade(deck, 0.9)); }
}
// a sloping side wall of a stand along u at v, seen from both sides
export function flank(P, gb, v, pts, y0, col, uv) { for (let i = 0; i + 1 < pts.length; i++) { const [a, c] = [pts[i], pts[i + 1]], q = [W(P(a[0], v), y0), W(P(c[0], v), y0), W(P(c[0], v), c[1]), W(P(a[0], v), a[1])], t = uv ? [[a[0] / uv, y0 / uv], [c[0] / uv, y0 / uv], [c[0] / uv, c[1] / uv], [a[0] / uv, a[1] / uv]] : U; gb.quad(...q, ...t, col); gb.quad(q[1], q[0], q[3], q[2], t[1], t[0], t[3], t[2], col); } }

// A gate tower: two pylons with stone heads, a strip of glass in the recess between them, a stone band over an open gateway with black leaves folded back. u: its face, v0..v1, depth to the east
function gateTower(P, gbs, u, v0, v1, depth, t, { top, head, band, glass, gap, gw, low = 0 }) {
  const T = gbs.trim, B = gbs.plain, G = gbs.glass || gbs.units, F = line(P, 'W', u, v0, v1), L = F.L, m = L / 2, a = m - gap / 2, c = m + gap / 2, g0 = m - gw / 2, g1 = m + gw / 2, [b0, b1] = band, [y0, y1] = glass;
  F.wall(B, a, c, b1, top - 0.3, [{ a: g0, b: g1, y0, y1 }], -0.4, t, true); lite(F, gbs, win(m, gw, y0, y1, { n: 2, ny: [1, 2, 3, 4].map((i) => y0 + (y1 - y0) * [0.3, 0.5, 0.64, 0.88][i - 1]), ring: 0, z: 0.15, frame: [0.55, 0.52, 0.42] }), -0.4); F.box(T, g0 - 0.12, g1 + 0.12, -0.4, -0.24, y1, y1 + 0.25, LIME); F.box(T, a, c, -0.9, -0.3, top - 0.3, top - 0.05, LIME);
  for (const [p, q, e] of [[0, a, 1], [c, L, -1]]) {
    F.box(B, p, q, -depth, 0, -1.5, b0, t, true); F.box(B, p, q, -depth, 0, b1, top, t, true); F.box(T, p - 0.1, q + 0.1, -depth - 0.1, 0.12, top, head, LIME);
    const w = (q - p), out = e > 0 ? p : q; F.box(B, ...[out + e * w * 0.32, out + e * w * 0.74].sort((x, y) => x - y), 0, 0.08, b1, top - 0.02, t, true); F.box(T, ...[out + e * w * 0.3, out + e * w * 0.72].sort((x, y) => x - y), 0, 0.12, b1 + 0.55, b1 + 0.7, LIME); // the joint of the brick, the short stone course
    F.box(T, p, q, 0, 0.05, 0.78, 0.95, LIME);
  }
  F.box(T, -0.12, L + 0.12, -0.2, 0.2, b0, b1, LIME); F.box(T, m - 1.9, m + 1.9, 0, 0.24, b1 - 0.02, b1 + 0.16, LIME);
  const o = -2.6, J = [[a, g0], [g1, c]]; for (const [p, q] of J) if (q - p > 0.05) F.flat(B, p, q, -1.5, b0, -0.35, t, true); for (const [s, e] of [[g0, 1], [g1, -1]]) { const v = [F.P(s, 0, -1.5), F.P(s, o, -1.5), F.P(s, o, b0), F.P(s, 0, b0)]; B.quad(...(e > 0 ? v : [v[1], v[0], v[3], v[2]]), [0, 0], [1.6, 0], [1.6, 2.9], [0, 2.9], shade(t, 0.8)); const h = Math.min(2.7, b0 - 0.4); F.box(T, ...[s + e * 0.04, s + e * 0.12].sort((x, y) => x - y), o + 0.4, 0.05, 0.05, h, DARK); }
  T.quad(F.P(g0, 0, b0), F.P(g0, o, b0), F.P(g1, o, b0), F.P(g1, 0, b0), ...U, DARK); F.flat(T, g0, g1, -0.2, b0 - 1.05, o, DARK); F.flat(G, g0, g1, b0 - 1.05, b0, o, FROST); const D = near(gbs); F.flat(D, g0, g1, b0 - 0.3, b0 - 0.24, o + 0.03, METAL); for (let s = g0 + 0.1; s < g1; s += 0.13) F.flat(D, s - 0.012, s + 0.012, b0 - 1.05, b0 - 0.28, o + 0.03, METAL);
  flat(P, gbs, u + 0.2, u + depth, v0, v1, top - 0.35);
  const E = line(P, 'E', u + depth, v0, v1); E.wall(B, 0, L, low, top, [], 0, t, true); return { F, E, m };
}
const slab = (F, T, m, w, y, h = 0.26, o = 0.09) => F.box(T, m - w / 2, m + w / 2, 0, o, y, y + h, LIME);
// brick piers with a stone cap standing before a wall
const piers = (F, gbs, xs, w, o, y, t) => { for (const s of xs) { const a = Math.max(0, s - w / 2), b = Math.min(F.L, s + w / 2); F.box(gbs.plain, a, b, 0, o, -1.5, y, t, true); F.box(gbs.trim, a - 0.05, b + 0.05, 0, o + 0.06, y, y + 0.22, LIME); F.box(gbs.trim, a - 0.02, b + 0.02, 0, o + 0.04, 0.78, 0.95, LIME); } };

function soccer(P, gbs) {
  const T = gbs.trim, B = gbs.plain, t = [1.0, 1.1, 0.95], M = { ring: 0, frame: METAL }, cap = (F, a, b, y, h = 0.28) => F.box(T, a - 0.08, b + 0.08, -0.5, 0.1, y, y + h, LIME);
  const { F, E, m } = gateTower(P, gbs, 913.1, -607.2, -595.6, 11.1, t, { top: 13.3, head: 14.2, band: [3.8, 4.55], glass: [4.7, 11.1], gap: 3.8, gw: 2.4, low: 7.4 });
  { const s = m + 1.9 + 1.95; lite(F, gbs, win(s, 1.56, 0.8, 2.35, { n: 2, ny: [1.6], ...M }), 0.12); slab(F, T, s, 2, 2.42, 0.28, 0.14); slab(F, T, F.L - s, 2, 2.42); } // a ticket window right of the gate, a blind one on the left
  for (const w of [win(m, 10, 9.4, 11.9, { n: 7, ...M })]) { E.flat(T, w.a - 0.15, w.b + 0.15, w.y0 - 0.15, w.y1 + 0.15, 0.03, METAL); E.flat(gbs.glass || gbs.units, w.a, w.b, w.y0, w.y1, 0.05, [1, 1, 1]); for (let i = 1; i < 7; i++) { const s = w.a + 10 * i / 7; E.flat(T, s - 0.04, s + 0.04, w.y0, w.y1, 0.07, METAL); } slab(E, T, m, 10.4, 12.05); slab(E, T, m, 10.4, 9.0, 0.24, 0.2); }
  for (const [a, b, e] of [[-612.9, -607.2, 0], [-595.6, -589.8, 1]]) { // e: north of the gate
    const H = line(P, 'W', 914.9, a, b), c = H.L / 2 + (e ? 0.5 : -0.5); front(H, gbs, t, 0, H.L, -1.5, 8.7, [win(c, 1.5, 4.35, 5.9, { n: 1, ...M, z: 0.5, glass: [0.25, 0.25, 0.28] }), ...(e ? [] : [win(c, 1.55, 0.95, 2.4, { n: 2, ny: [1.7], ...M })])], { foot: false }); slab(H, T, c, 1.8, 5.95, 0.24); slab(H, T, c, 1.75, 4.1, 0.24); slab(H, T, c, 2, 2.45, 0.28); H.box(T, 0, H.L, 0, 0.05, 0.78, 0.95, LIME); cap(H, 0, H.L, 8.7);
    const o = e ? 0.6 : H.L - 0.6, i = e ? H.L - 0.5 : 0.5; H.box(B, o - 0.6, o + 0.6, 0, 0.3, -1.5, 9.1, t, true); cap(H, o - 0.6, o + 0.6, 9.1, 0.35); H.box(B, o - 0.75, o + 0.75, 0, 0.48, -1.5, 7.7, t, true); H.box(T, o - 0.8, o + 0.8, 0, 0.54, 7.7, 7.92, LIME); H.box(B, i - 0.5, i + 0.5, 0, 0.25, -1.5, 9, t, true); cap(H, i - 0.5, i + 0.5, 9); slab(H, T, i, 0.9, 7.75, 0.2, 0.33);
    const K = line(P, e ? 'N' : 'S', e ? b : a, 914.9, 922.6); K.flat(B, 0, K.L, -1.5, 8.7, 0, t, true); cap(K, 0, K.L, 8.7); flat(P, gbs, 915, 924.3, a, b, 8.6); line(P, 'E', 924.3, a, b).flat(B, 0, b - a, 7.4, 8.7, 0, t, true); }
  for (const [a, b] of [[-639.3, -612.9], [-589.8, -563.4]]) {
    const H = line(P, 'W', 922.6, a, b), n = 4, p = H.L / n, w = []; for (let i = 0; i < n; i++) for (const e of [-0.62, 0.62]) w.push(win(p * (i + 0.5) + e, 0.72, 4.1, 5.5, { n: 1, ...M })); front(H, gbs, t, 0, H.L, -1.5, 8.9, w, { foot: false }); piers(H, gbs, Array.from({ length: n + 1 }, (_, i) => Math.min(H.L - 0.45, Math.max(0.45, p * i))), 0.95, 0.32, 7.1, t);
    H.box(T, 0, H.L, 0, 0.05, 0.78, 0.95, LIME); for (let i = 0; i < n; i++) { const c = p * (i + 0.5); slab(H, T, c, 2.1, 3.25, 0.25); H.flat(B, c - 0.75, c + 0.75, 0.95, 3.25, 0.012, shade(t, 0.9), true); } cap(H, 0, H.L, 8.9, 0.2); rail(P, gbs, [922.9, b], [922.9, a], 9.1, 9.1, { bars: true }); }
  for (const [a, b] of [[-645.5, -639.3], [-563.4, -556.9]]) { prism(P, gbs, PIN(917.8, 924.3, a, b), -1.5, 9.1, { tint: t, cap: 0.35 }); const H = line(P, 'W', 917.8, a, b); slab(H, T, H.L / 2, 3.6, 2.6, 0.4, 0.1); H.box(T, 0, H.L, 0, 0.05, 0.78, 0.95, LIME); }
  line(P, 'E', 924.3, -639.3, -563.4).flat(B, 0, 75.9, 7.4, 8.9, 0, t, true);
  stand(P, gbs, 936.7, 1.5, 924.3, 7.6, -643.7, -559.9, 14, 10); stand(P, gbs, 941, 0.6, 936.7, 2.4, -612.9, -589.8, 4, 3); for (const v of [-643.7, -559.9]) flank(P, B, v, [[924.3, 7.6], [936.7, 1.5]], -1.5, t, 1.6);
  for (const [a, b, u, y] of [[-643.7, -612.9, 936.8, 1.5], [-589.8, -559.9, 936.8, 1.5]]) rail(P, gbs, [u, a], [u, b], y); for (const v of [-643.6, -560]) rail(P, gbs, [936.7, v], [924.3, v], 1.9, 8);
}

// the frame of the corner behind home plate: u outward over the plate, v along the pad between the two dugouts
const corner = (P) => (u, v) => P(957 + 0.726 * u - 0.688 * v, -905 + 0.688 * u + 0.726 * v);
function softball(P, gbs) {
  const T = gbs.trim, G = gbs.glass || gbs.units, B = gbs.plain, q = corner(P), BR = [1.25, 1.22, 1.0];
  // on either side: a dugout, a walk on its roof, a wall, the upper rows. X turns the second stand onto the first
  for (const [X, u0, s, v0, v1, d0, d1] of [[P, 957, 1, -914, -890.1, -905, -890.6], [turned(P), -914.5, -1, 958, 979.5, 966, 981]]) {
    const R = X, at = u0, L = d1 - d0, mir = s < 0, K = (a, c, u) => (mir ? new Face(R(u, c), R(u, a)) : new Face(R(u, a), R(u, c)));
    const F = K(d0, d1, at), hole = { a: 0.35, b: L - 0.35, y0: 0.95, y1: 2.45 }; F.wall(T, 0, L, -1.5, 3, [hole], 0, NAVY); F.box(T, 0, L, -0.05, 0.12, 2.5, 3.05, shade(NAVY, 1.5)); F.flat(T, hole.a, hole.b, 0.1, 3, -2.3, shade(NAVY, 0.6)); T.quad(F.P(hole.a, 0, 2.5), F.P(hole.a, -2.3, 2.5), F.P(hole.b, -2.3, 2.5), F.P(hole.b, 0, 2.5), ...U, shade(NAVY, 0.7)); T.quad(F.P(hole.a, -2.3, 0.1), F.P(hole.a, 0, 0.1), F.P(hole.b, 0, 0.1), F.P(hole.b, -2.3, 0.1), ...U, DARK); F.box(near(gbs), hole.a + 0.4, hole.b - 0.4, -2.2, -1.75, 0.1, 0.62, shade(ALU, 0.7));
    for (const e of [hole.a, hole.b]) { const v = [F.P(e, -2.3, 0.1), F.P(e, 0, 0.1), F.P(e, 0, 2.45), F.P(e, -2.3, 2.45)]; T.quad(...v, ...U, shade(NAVY, 0.7)); T.quad(v[1], v[0], v[3], v[2], ...U, shade(NAVY, 0.7)); } for (let i = 0; i <= 6; i++) { const x = hole.a + (hole.b - hole.a) * i / 6; F.box(T, x - 0.05, x + 0.05, -0.12, -0.02, 0.9, 2.5, NAVY, false, false); } for (const y of [1.25, 1.6]) F.flat(near(gbs), hole.a, hole.b, y, y + 0.03, -0.05, ALU);
    for (const e of [d0, d1]) flank(R, T, e, [[at - 3.4, 3], [at, 3]], -1.5, NAVY);
    const top = (a, b, c, d, y, k) => { const v = [[a, c], [b, c], [b, d], [a, d]].map((p) => W(R(...p), y)); T.quad(...(mir ? v.reverse() : v), ...U, k); }; top(at - 5.7, at, v0, v1, 3.02, DECK); const H = K(v0, v1, at - 5.7), Lh = H.L; H.flat(T, 0, Lh, 3, 5.2, 0, TAN); H.box(T, 0, Lh, -0.12, 0.05, 5.15, 5.3, shade(TAN, 1.12));
    { const Q = mir ? (a, b) => R(-a, b) : R, k = mir ? -1 : 1; stand(Q, gbs, k * (at - 5.75), 5.1, k * (at - 12), 8.9, v0, v1, 7, 3); }
    for (const [u, y, a, b] of [[at - 0.1, 3.05, d0, d1], [at - 5.6, 5.3, v0, v1]]) rail(R, gbs, [u, a], [u, b], y, y, { col: shade(ALU, 0.75) });
    const V = v1, pr = [[at - 12.5, 9.55], [at - 12, 9.5], [at - 5.7, 5.7]]; flank(R, T, V, pr, 2.6, TAN); flank(R, B, V + 0.02, [[at - 12.5, 2.6], [at - 5.7, 2.6]], -1.5, BR, 1.6); for (const [a, b] of [[at - 11.6, at - 9.9], [at - 9.3, at - 7.6]]) flank(R, T, V + 0.04, [[a, 5.1], [b, 5.1]], a < at - 10 ? 3.5 : 4.2, [0.13, 0.085, 0.055]); flank(R, T, v0, pr, -1.5, TAN);
    const K2 = mir ? new Face(R(at - 12.5, v0), R(at - 12.5, v1)) : new Face(R(at - 12.5, v1), R(at - 12.5, v0)); K2.flat(B, 0, K2.L, -1.5, 2.6, 0, BR, true); K2.box(T, 0, K2.L, 0, 0.05, 2.6, 2.75, LIME); K2.flat(T, 0, K2.L, 2.6, 9.4, 0, TAN); K2.box(T, -0.05, K2.L + 0.05, -0.35, 0.08, 9.4, 9.62, LIME); for (let x = 4; x < K2.L - 1; x += 4.4) K2.flat(near(gbs), x - 0.02, x + 0.02, 2.75, 9.4, 0.012, shade(TAN, 0.6)); { const w = K2; w.flat(T, 0, w.L, 8.9, 9.4, -0.35, TAN); const v = [w.P(w.L, -0.35, 8.9), w.P(0, -0.35, 8.9), w.P(0, -0.35, 9.5), w.P(w.L, -0.35, 9.5)]; T.quad(...v, ...U, TAN); }
  }
  // between them: the padded wall behind the plate, a few rows, the walk, the middle rows running up to the press box
  { const F = new Face(q(0, -13.1), q(0, 0)); F.box(T, 0, F.L, -0.15, 0, -1.5, 1.7, NAVY); F.box(T, 0, F.L, -0.17, 0.02, 1.7, 1.8, ALU); stand(q, gbs, -0.2, 1.0, -3.6, 3.0, -13.1, 0, 4, 3);
    const S = [[951.3, -905], [954.4, -902.8], [963.8, -917.3], [966, -920.2], [958, -920.2], [957.6, -924.2], [948.2, -915.2], [951.3, -914]], g = (i) => W(P(...S[i]), 3.0); for (const [a, b, c] of [[0, 6, 7], [0, 5, 6], [0, 4, 5], [0, 2, 4], [2, 3, 4], [0, 2, 1]]) { const A = S[a], Bb = S[b], C = S[c], k = (Bb[0] - A[0]) * (C[1] - A[1]) - (Bb[1] - A[1]) * (C[0] - A[0]); T.tri(...(k > 0 ? [g(a), g(b), g(c)] : [g(a), g(c), g(b)]), ...U.slice(0, 3), DECK); }
    { const H = new Face(q(-8.4, -13.6), q(-8.4, -2.2)); H.flat(T, 0, H.L, 3, 4.6, 0, TAN); rail(q, gbs, [-8.3, -13.6], [-8.3, -2.2], 4.65, 4.65, { col: shade(ALU, 0.75) }); } stand(q, gbs, -8.4, 4.4, -13.1, 7.5, -13.6, -2.2, 5, 2);
    for (const v of [[-14.4, -13.6], [-2.2, -1.4]]) { const pts = [[-13.1, 9.2], [-11.6, 9.0], [-7.6, 5.6], [-7.6, 5.6]]; for (const e of v) flank(q, T, e, pts, 2.9, TAN); for (let i = 0; i < 2; i++) { const [a, b] = [pts[i], pts[i + 1]]; T.quad(W(q(a[0], v[0]), a[1]), W(q(b[0], v[0]), b[1]), W(q(b[0], v[1]), b[1]), W(q(a[0], v[1]), a[1]), ...U, shade(TAN, 1.12)); } const f = new Face(q(-7.6, v[0]), q(-7.6, v[1])); f.flat(T, 0, f.L, 2.9, 5.6, 0, TAN); } }
  { const M = { ring: 0, frame: METAL }, R = { a: 1.5, b: 11.5, y0: 7.9, y1: 11.4 }, z = 1.7; prism(q, gbs, PIN(-19.3, -13.1, -14.4, -1.4), -1.5, 14.1, { stone: TAN, cap: 0.22, skip: [1], wins: (i, L) => (i === 3 ? [win(L / 2, 2, 0, 2.6, { n: 2, ring: 0.15, frame: METAL })] : []) });
    const F = new Face(q(-13.1, -14.4), q(-13.1, -1.4)); F.wall(T, 0, F.L, 2.9, 14.1, [R], 0, TAN); F.box(T, -0.06, F.L + 0.06, -0.35, 0.12, 14.1, 14.32, LIME); const w = { a: R.a + 0.3, b: R.b - 0.3, y0: 8.7, y1: 10.7 }; F.wall(T, R.a, R.b, R.y0, R.y1, [w], -z, shade(TAN, 0.92)); lite(F, gbs, win((w.a + w.b) / 2, w.b - w.a, w.y0, w.y1, { n: 7, ny: [9.2], z: 0.12, ...M }), -z);
    for (const [s, e] of [[R.a, 1], [R.b, -1]]) { const v = [F.P(s, 0, R.y0), F.P(s, -z, R.y0), F.P(s, -z, R.y1), F.P(s, 0, R.y1)]; T.quad(...(e > 0 ? v : [v[1], v[0], v[3], v[2]]), ...U, TAN); } T.quad(F.P(R.a, 0, R.y1), F.P(R.a, -z, R.y1), F.P(R.b, -z, R.y1), F.P(R.b, 0, R.y1), ...U, shade(TAN, 0.7)); T.quad(F.P(R.a, -z, R.y0), F.P(R.a, 0, R.y0), F.P(R.b, 0, R.y0), F.P(R.b, -z, R.y0), ...U, DECK);
    for (const s of [2.2, 4.9, 8.1, 10.8]) F.box(near(gbs), s - 0.15, s + 0.15, 0, 0.35, 11.75, 11.95, METAL); }
}

// the track's house: a long brick wall on the street with piers and blind bays, a small tower at the corner, the gate tower before the stand
const TW = { u0: 781.4, s: -1001.9, x: 819.2, n: -989.5, c: 795.6, body: 5.9, g0: -947.3, g1: -934.6 };
function track(P, gbs, tint) {
  const T = gbs.trim, B = gbs.plain, t = tint, M = { ring: 0, frame: METAL, z: 0.22 }, Y = TW.body, cap = (F, a, b, y, h = 0.24, back = -0.4) => F.box(T, a - 0.07, b + 0.07, back, 0.1, y, y + h, LIME), belt = (F, a, b) => F.box(T, a, b, 0, 0.06, 0.75, 1.0, LIME);
  // the corner: s runs from the corner outward on both faces
  const S = line(P, 'S', TW.s, TW.u0, TW.x), Wl = line(P, 'W', TW.u0, TW.s, TW.g0), LW = Wl.L, w = (s) => LW - s; // s metres north of the corner
  { const hs = [win(2.95, 1.75, 0.35, 2.3, { n: 2, ny: [1.3], ...M }), win(2.95, 1.75, 3.85, 5.75, { n: 2, ny: [5.2], ...M })]; S.wall(B, 0, 6.2, -1.5, 7.5, hs, 0, t, true); for (const h of hs) lite(S, gbs, h, 0); for (const y of [2.33, 5.78]) slab(S, T, 2.95, 2.3, y, 0.3); slab(S, T, 2.95, 2.1, 3.62, 0.22);
    const d = win(w(3.05), 1.8, 0.45, 2.75, { n: 2, ny: [2.3], ...M }), u = win(w(3.05), 1.95, 3.95, 5.85, { n: 2, ny: [5.3], ...M }); Wl.wall(B, w(6.4), LW, -1.5, 7.5, [d, u], 0, t, true); for (const h of [d, u]) lite(Wl, gbs, h, 0); slab(Wl, T, w(3.05), 2.4, 2.78, 0.3); slab(Wl, T, w(3.05), 2.4, 5.88, 0.3); slab(Wl, T, w(3.05), 2.3, 3.72, 0.22);
    for (const [a, b] of [[1.4, 4.2]]) { cap(S, a, b, 7.5); cap(Wl, w(4.4), w(1.4), 7.5); } for (const F of [S, Wl]) for (const x of [2.3, 2.95, 3.6]) { const s = F === S ? x : w(x + 0.1); F.flat(near(gbs), s - 0.09, s + 0.09, 6.5, 7.2, 0.012, [0.13, 0.08, 0.055], true); }
    // piers: the one on the corner taller, each with a shoulder lower down
    const post = (u0, u1, v0, v1, y, sh, k) => { prism(P, gbs, PIN(u0, u1, v0, v1), -1.5, y, { tint: t, cap: 0.3 }); for (const [d2, at, a, b] of k) { const F = line(P, d2, at, a, b); F.box(B, -0.02, F.L + 0.02, 0, 0.14, -1.5, sh, t, true); F.box(T, -0.08, F.L + 0.08, 0, 0.2, sh, sh + 0.22, LIME); F.box(T, -0.05, F.L + 0.05, 0, 0.19, 0.75, 1, LIME); } };
    const a = TW.u0, b = TW.s; post(a - 0.35, a + 1.4, b - 0.35, b + 1.4, 8.55, 6.8, [['S', b - 0.35, a - 0.35, a + 1.4], ['W', a - 0.35, b - 0.35, b + 1.4]]); post(a + 4.2, a + 6.1, b - 0.3, b + 1.4, 7.75, 6.2, [['S', b - 0.3, a + 4.2, a + 6.1]]); post(a - 0.3, a + 1.4, b + 4.4, b + 6.3, 7.75, 6.2, [['W', a - 0.3, b + 4.4, b + 6.3]]); belt(S, 1.4, 4.2);
    line(P, 'E', a + 6.1, b, b + 6.3).flat(B, 0, 6.3, Y - 0.4, 7.5, 0, t, true); line(P, 'N', b + 6.3, a, a + 6.1).flat(B, 0, 6.1, Y - 0.4, 7.5, 0, t, true); cap(line(P, 'E', a + 6.1, b, b + 6.3), 0, 6.3, 7.5); cap(line(P, 'N', b + 6.3, a, a + 6.1), 0, 6.1, 7.5); flat(P, gbs, a, a + 6.1, b, b + 6.3, 7.2);
    // the stoop: a landing along the wall, three steps to the street side, railings
    const C = [0.42, 0.40, 0.355], y = 0.45, v0 = b + 1.8, v1 = b + 9.2, x0 = a - 1.9; for (const [p, q, h, c0, c1] of [[x0, a, y, v0, v1], [x0 - 0.36, x0, y * 2 / 3, v1 - 3, v1], [x0 - 0.72, x0 - 0.36, y / 3, v1 - 3, v1]]) { const F = line(P, 'W', p, c0, c1); F.box(T, 0, F.L, -(q - p), 0, -0.7, h, C, false, false); }
    rail(P, gbs, [x0 + 0.06, v0], [x0 + 0.06, v1 - 3.1], y); rail(P, gbs, [x0, v0 + 0.05], [a, v0 + 0.05], y); rail(P, gbs, [x0, v1 - 0.06], [a, v1 - 0.06], y); for (const v of [v1 - 3, v1 - 0.06]) rail(P, gbs, [x0 - 0.72, v], [x0, v], 0.1, y, { step: 0.9 }); }
  // south wall: seven piers, five windows, two blind bays with their lintels
  { const L = S.L, x = Array.from({ length: 7 }, (_, i) => 10.7 + 4.36 * i), hs = [0, 1, 2, 3, 4].map((i) => win(x[i] - 2.35, 1.35, 1.15, 3.0, { n: 2, ny: [2.5], ...M })); front(S, gbs, t, 6.1, L, -1.5, Y, hs, { foot: false }); for (let i = 0; i < 7; i++) slab(S, T, x[i] - 2.35, 1.8, 3.03, 0.27); for (const i of [5, 6]) S.flat(B, x[i] - 3, x[i] - 1.7, 1, 3.03, 0.012, shade(t, 0.9), true); piers(S, gbs, x, 1.05, 0.42, 4.95, t); belt(S, 6.1, L); cap(S, 6.1, L, Y); }
  // the wall on the street: blind bays between the piers, two pale doors near the gate
  { const x = Array.from({ length: 9 }, (_, i) => 10.6 + 4.3 * i).filter((v) => v < 44); Wl.wall(B, w(44.9), w(6.3), -1.5, Y, [], 0, t, true); piers(Wl, gbs, x.map(w), 1.0, 0.38, 4.95, t); belt(Wl, w(44.9), w(6.3)); cap(Wl, w(44.9), w(6.3), Y); x.forEach((v, i) => { const c = w(v - 2.15); slab(Wl, T, c, 2, 3.05, 0.27); if (i === 5 || i === 6) { Wl.flat(T, c - 0.5, c + 0.5, 0.1, 2.3, 0.075, [0.6, 0.585, 0.53]); Wl.box(near(gbs), c + 0.36, c + 0.42, 0.08, 0.14, 1.1, 1.24, METAL); } else Wl.flat(B, c - 0.75, c + 0.75, 1, 3.05, 0.012, shade(t, 0.88), true); }); }
  // toward the track, plain, a door in each wing (assumed)
  for (const [d, at, a, b, dr] of [['E', TW.c, TW.n, -957, 8], ['N', TW.n, TW.c, TW.x, 6], ['E', TW.x, TW.s, TW.n, 0]]) { const F = line(P, d, at, a, b); F.flat(B, 0, F.L, -1.5, Y, 0, t, true); belt(F, 0, F.L); cap(F, 0, F.L, Y); if (dr) { F.flat(T, dr - 0.95, dr + 0.95, 0, 2.3, 0.08, [0.2, 0.2, 0.2]); slab(F, T, dr, 2.4, 2.35, 0.27, 0.12); } }
  { const F = line(P, 'N', -957, TW.u0, TW.c); F.flat(B, 0, F.L, -1.5, Y, 0, t, true); cap(F, 0, F.L, Y); } flat(P, gbs, TW.u0, TW.c, TW.s, -957, Y - 0.25); flat(P, gbs, TW.c, TW.x, TW.s, TW.n, Y - 0.25);
  // the gate tower, a stepped wing on each side of it, the press box looking over the stand
  { const { F } = gateTower(P, gbs, 780.9, TW.g0, TW.g1, 4.5, t, { top: 12.7, head: 13.5, band: [3.6, 4.5], glass: [4.65, 10.4], gap: 3.4, gw: 2.1, low: 6 }); for (const s of [2.3, F.L - 2.3]) { slab(F, T, s, 1.8, 2.45); F.flat(B, s - 0.7, s + 0.7, 0.95, 2.45, 0.012, shade(t, 0.88), true); }
    for (const [a, b, e] of [[-957, TW.g0, 0], [TW.g1, -924.9, 1]]) { const H = line(P, 'W', TW.u0, a, b), c = H.L / 2 + (e ? 0.3 : -0.3), u = win(c, 1.5, 4.3, 5.9, { n: 2, ...M }); H.wall(B, 0, H.L, -1.5, 7.6, [u], 0, t, true); lite(H, gbs, u, 0); slab(H, T, c, 1.9, 5.93); slab(H, T, c, 1.8, 4.06, 0.22); slab(H, T, c, 1.9, 2.55); H.flat(B, c - 0.75, c + 0.75, 1, 2.55, 0.012, shade(t, 0.88), true); belt(H, 0, H.L); cap(H, 0, H.L, 7.6);
      const o = e ? 0.7 : H.L - 0.7, i = e ? H.L - 0.8 : 0.8; prism(P, gbs, PIN(TW.u0 - 0.35, TW.u0 + 3.7, b - o - 0.7, b - o + 0.7), -1.5, 8.5, { tint: t, cap: 0.25 }); prism(P, gbs, PIN(TW.u0 - 0.2, TW.u0 + 3.7, b - i - 0.8, b - i + 0.8), -1.5, 9.1, { tint: t, cap: 0.25 }); const K = line(P, e ? 'N' : 'S', e ? b : a, TW.u0, 785.2); K.flat(B, 0, K.L, 5, 7.6, 0, t, true); cap(K, 0, K.L, 7.6); flat(P, gbs, TW.u0, 785.2, a, b, 7.3); line(P, 'E', 785.2, a, b).flat(B, 0, b - a, 6, 7.6, 0, t, true); }
    prism(P, gbs, PIN(785.4, 788.8, -946.6, -935.4), 7.7, 11.6, { stone: [0.34, 0.335, 0.31], cap: 0.25, wins: (i, L) => (i === 1 ? [win(L / 2, L - 0.8, 8.9, 11, { n: 7, ...M })] : i !== 3 ? [win(L / 2, L - 0.8, 8.9, 11, { n: 2, ...M })] : []) }); { const F = line(P, 'E', 788.8, -946.6, -935.4); for (const s of [0.3, 5.6, 10.9]) F.box(T, s - 0.2, s + 0.2, -0.4, 0, 3, 7.7, shade(LIME, 0.9)); F.flat(T, 0, F.L, 7.7, 8.7, 0.015, NAVY); T.quad(W(P(785.4, -946.6), 7.7), W(P(785.4, -935.4), 7.7), W(P(788.8, -935.4), 7.7), W(P(788.8, -946.6), 7.7), ...U, shade(LIME, 0.6)); } }
  { const H = line(P, 'W', TW.u0, -924.9, -894.4), n = 7, p = H.L / n; H.flat(B, 0, H.L, -1.5, 7.2, 0, t, true); piers(H, gbs, Array.from({ length: n + 1 }, (_, i) => Math.min(H.L - 0.5, Math.max(0.5, p * i))), 1, 0.38, 5.6, t); belt(H, 0, H.L); cap(H, 0, H.L, 7.2); for (let i = 0; i < n; i++) { const c = p * (i + 0.5); slab(H, T, c, 2, 3.05, 0.27); H.flat(B, c - 0.75, c + 0.75, 1, 3.05, 0.012, shade(t, 0.88), true); }
    const N = line(P, 'N', -894.4, TW.u0, 785.2); N.flat(B, 0, N.L, -1.5, 7.2, 0, t, true); cap(N, 0, N.L, 7.2); line(P, 'E', 785.2, -924.9, -894.4).flat(B, 0, 30.5, 0, 7.2, 0, t, true); flat(P, gbs, TW.u0, 785.2, -924.9, -894.4, 7); }
  stand(P, gbs, 795.6, 0.9, 785.2, 6.4, -957, -900.5, 13, 7); for (const v of [-957, -900.5]) { flank(P, T, v, [[785.2, 6.4], [795.6, 0.9]], -1.5, DECK); rail(P, gbs, [795.6, v], [785.2, v], 1.3, 6.8); } rail(P, gbs, [795.7, -957], [795.7, -900.5], 0.9);
}
export const SPORTS = { [SOCCER]: (P, gbs) => soccer(P, gbs), [SOFTBALL]: (P, gbs) => softball(P, gbs), [TRACK]: (P, gbs, tint) => track(P, gbs, tint) };
const inner = (l) => l.map(([u, v]) => corner((a, b) => [a, b])(u, v));
export const SPORT_SOLID = {
  [SOFTBALL]: [inner(PIN(-19.3, -8.4, -14.4, -1.4)), box(944.5, 951.3, -914.6, -890.1), box(953.6, 957, -905, -890.6), box(957.9, 979.5, -926.9, -920.2), box(966, 981, -917.9, -914.5), inner(PIN(-0.4, 0, -13.1, 0))],
  [SOCCER]: [box(913.1, 924.3, -607.2, -602.6), box(913.1, 924.3, -600.2, -595.6), box(915.7, 924.3, -603.3, -599.5), box(914.9, 924.3, -612.9, -607.2), box(914.9, 924.3, -595.6, -589.8), box(922.6, 936.7, -643.7, -559.9), box(917.8, 924.3, -645.5, -639.3), box(917.8, 924.3, -563.4, -556.9), box(936.7, 941, -612.9, -589.8)],
  [TRACK]: [box(781.1, 795.6, -1001.9, -957), box(795.6, 819.2, -1001.9, -989.5), box(781, 785.4, -957, -942), box(783.5, 785.4, -942, -940), box(781, 785.4, -940, -894.4), box(785.2, 795.6, -957, -900.5), Object.assign(box(779.5, 781.4, -1000.1, -992.7), { low: true })],
};

// ---- the softball field and the lacrosse lines: plan points
const PLATE = [964.5, -905.4], CIRC = [973.8, -896.1], CLAY = 0x7a5747;
export function prepareSports(data, lay) {
  const f = data.areas.find((a) => a.t === 'pitch' && /Softball/.test(a.n || '')); if (!f) return;
  const cx = 973.6, cy = -896.1, r = 18.9, arc = Array.from({ length: 25 }, (_, i) => { const t = 2.767 + (-1.215 - 2.767) * i / 24; return [cx + Math.cos(t) * r, cy + Math.sin(t) * r]; }), G = [[959.3, -878], [959.3, -848.6], [976, -848.2], [987.2, -849.8], [996.8, -853.2], [1006.3, -858.2], [1012.6, -864.2], [1017, -870.8], [1020.6, -880.6], [1022.4, -890.4], [1022.9, -900.2], [1022.9, -910], [983, -910], [983, -906], [986, -892], [975, -880]];
  // clay and warning track in one: the outline less the lawn, the lawn bounded by the round edge of the clay
  const k0 = arc.findIndex((p) => p[0] > 959.4), k1 = arc.findLastIndex((p) => p[1] > -910), hole = [[959.3, -885], [959.3, -848.6], ...G.slice(2, 12), [arc[k1][0] + 0.4, -910], ...arc.slice(k0, k1 + 1).reverse()];
  lay([[956, -844.3], [956, -906], [964, -914.2], [1026.6, -914.2], ...f.o.slice(5)], CLAY, [hole], { grain: true }); data.softball = f.o;
}
export function sportsLines(gb, data, { stripe, loop, ring, field }) {
  if (data.softball) { const [x, y] = PLATE, b = 18.29; stripe(gb, [x, y + 1], [x, -845], 0.1); stripe(gb, [x + 1, y], [1026, y], 0.1); loop(gb, ring(CIRC, 2.44, 24), 0.08); stripe(gb, [CIRC[0] - 0.22, CIRC[1] + 0.22], [CIRC[0] + 0.22, CIRC[1] - 0.22], 0.15);
    for (const [u, v] of [[b, 0], [b, b], [0, b]]) stripe(gb, [x + u - 0.19, y + v], [x + u + 0.19, y + v], 0.38); const R = (a, c) => [x + (a + c) * 0.7071, y + (a - c) * 0.7071]; loop(gb, [R(-0.22, 0.22), R(0.1, 0.22), R(0.1, -0.22), R(-0.22, -0.22), R(-0.4, 0)], 0.12); for (const s of [-1, 1]) loop(gb, [R(-0.9, s * 0.45), R(1.2, s * 0.45), R(1.2, s * 1.36), R(-0.9, s * 1.36)], 0.07); loop(gb, [R(-0.9, -1.36), R(-3.6, -1.36), R(-3.6, 1.36), R(-0.9, 1.36)], 0.07, false); }
  // two fields in one, as the aerial shows it: end lines, restraining lines, the lines along the wings, the box before the stand, a circle round each goal
  const a = data.areas.find((q) => q.sp === 'lacrosse' && Math.abs((q.o[0][0] + q.o[1][0]) / 2 - 984) < 8); if (!a) return; const f = field(a.o), S = (s, t, s2, t2) => stripe(gb, f.P(s, t), f.P(s2, t2), 0.12);
  loop(gb, [f.P(0, 0), f.P(1, 0), f.P(1, 1), f.P(0, 1)], 0.12); for (const s of [0.318, 0.5, 0.682]) S(s, 0, s, 1); for (const t of [0.162, 0.838]) { S(0, t, 0.318, t); S(0.682, t, 1, t); S(0.409, t, 0.591, t); } loop(gb, [f.P(0.414, 0), f.P(0.414, -0.1), f.P(0.593, -0.1), f.P(0.593, 0)], 0.12, false); for (const s of [13.7 / f.L, 1 - 13.7 / f.L]) loop(gb, ring(f.P(s, 0.5), 2.8, 20), 0.1);
}
// what stands on the softball field: the padded fence with its yellow edge, the two foul poles
export function sportsParts(gbs, data, out) {
  if (!data.softball) return; const T = gbs.trim, D = near(gbs), o = data.softball, g = (p) => TER.h(...p), H = 1.85;
  const run = (l) => { for (let i = 0; i + 1 < l.length; i++) { const [a, b] = [l[i], l[i + 1]], F = new Face(a, b), [ga, gb] = [g(a), g(b)], L = F.L, q = (s, k, y) => F.P(s, k, (s ? gb : ga) + y), put = (k, y0, y1, col) => { T.quad(q(0, k, y0), q(L, k, y0), q(L, k, y1), q(0, k, y1), ...U, col); T.quad(q(L, -k, y0), q(0, -k, y0), q(0, -k, y1), q(L, -k, y1), ...U, col); }; put(0.03, -0.2, H, [0.03, 0.034, 0.045]); put(0.07, H - 0.06, H + 0.09, YELLOW); T.quad(q(0, 0.07, H + 0.09), q(L, 0.07, H + 0.09), q(L, -0.07, H + 0.09), q(0, -0.07, H + 0.09), ...U, YELLOW); const n = Math.max(1, Math.round(L / 3)); for (let k = 0; k < n; k++) { const s = L * k / n, y = ga + (gb - ga) * k / n; for (const e of [-1, 1]) F.box(D, s - 0.035, s + 0.035, ...(e < 0 ? [-0.1, -0.03] : [0.03, 0.1]), y - 0.1, y + H, METAL, false, false); } } out.colliders.push({ segs: l.slice(1).map((p, i) => [l[i], p]), n: '' }); };
  run([[956, -888.8], [956, -844.3], ...o.slice(5).reverse(), [1026.6, -914.4], [983.5, -914.4]]);
  for (const p of [[964.5, -844.6], [1026.4, -905.4]]) { const F = new Face([p[0] - 0.09, p[1]], [p[0] + 0.09, p[1]]), y = g(p); F.box(T, 0, 0.18, -0.09, 0.09, y - 0.2, y + 5.5, YELLOW, false, false); }
}
// paving read from the aerial of 2022: the court of the Hall of Architecture and the ground north of it, the broad walk to Compton's west door
export function preparePaving(data) {
  for (const d of data.doors || []) if (d[5] === SOCCER && Math.abs(d[1] + 590) < 3) d.own = true; // the open gateway of the soccer stadium
  const put = (o) => data.areas.push({ t: 'plaza', n: '', o, hl: [] }); put([[348.3, -899], [357.4, -899], [357.4, -914.6], [350.9, -914.6], [350.9, -917.6], [348.3, -917.6]]); put([[335, -892.2], [357.6, -892.2], [357.6, -897.3], [348, -897.6], [335, -901.6]]);
  put([[927.6, -898.4], [933, -897], [933, -889], [938, -889], [941.4, -896.4], [944, -897], [944, -918], [950, -925], [980, -927], [980, -929.6], [957.4, -930.5], [956.6, -934.5], [951.3, -938.8], [943.4, -940], [936.8, -934.3], [933.5, -918.5], [927.6, -916.5]]); // round the back of the softball stand
  data.roads.push({ t: 'footway', f: 1, w: 5, br: 0, n: '', p: [[643.7, -964.3], [643.8, -979]] });
}
