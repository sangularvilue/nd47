// Moreau Seminary, 1958: a slab bent to an arc, the chapel that widens towards the lake before its middle, gymnasium wing behind, a low block set askew at the east end. All sizes: lidar survey of 2017 and the
// OpenStreetMap outline. Windows are the plain bands of the other sides; the posts of the covered walk and the look of the four stair towers are assumed.
import { reworker, look } from './easthalls.js';
import { Face, LIME, U, block, front, prism, shade, turn, win } from './eastparts.js';
import { W } from '../geo.js';

export const MOREAU = 3184211;
const C = [144.75, 363], R0 = 166.5, R1 = 177.6, RC = 162.7, at = (r, deg) => [C[0] + r * Math.sin(deg * Math.PI / 180), C[1] + r * Math.cos(deg * Math.PI / 180)];
const TOP = 14.75, A0 = -24.8, A1 = 23.2, N = 16, OUTER = [[A0, -1, -1], [-1, 3.3, 7.3], [3.3, 18.6, -1], [18.6, A1, 6.8]], INNER = [[A0, -22, 6.7], [-22, -6.5, -1], [-6.5, -3.1, 6.8], [-3.1, 3.4, 10], [3.4, 15, 6.8], [15, A1, 7.2]]; // angle from, to, what stands before it
const CHAPEL = [[133.3, 492.8], [156.2, 492.8], [154.6, 530], [135.5, 530]], EAST = [[207.9, 483.3], [223.6, 492.4], [210.2, 516.2], at(R0, 19), at(R0, 15), [186.7, 520]], LODGE = [at(R1 - 2, 18.4), at(R1 - 2, 23.2), [215, 535.4], [202.8, 539.4]], WEST = [[70.8, 506.6], [78.5, 503.4], at(R0, -22), at(R0, A0)];
const steps = (a, b) => { const n = Math.max(1, Math.round((b - a) / (A1 - A0) * N)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); }, ribbon = (r, s, a, b) => steps(a, b).slice(1).map((t, i, l) => { const p = i ? l[i - 1] : a; return [at(r, p), at(r, t), at(s, t), at(s, p)]; });
const SLAB = ribbon(R0, R1, A0, A1), PASSAGE = ribbon(RC, R0, 3.4, 15), PORCH = ribbon(RC, R0, -6.5, -3.1), WALK = [[172.6, 498.6], [207.6, 485.6]], HOUSES = [[149, 154.2, 535.5, 541.8, 17], [128.8, 133.8, 526.8, 534.3, 16.7], [192.4, 198, 528.8, 535.3, 16.7], [81.4, 87, 515.8, 522.4, 16.7]];

export function prepareMoreau(data) {
  reworker(data)(MOREAU, (k) => {
    const b = k.b, w = k.wall, ring = (p, h, z) => p.forEach((q, i) => { const n = p[(i + 1) % p.length]; if (z[i] != null) w(...q, ...n, h, 0, z[i]); }); b.m = []; b.w = []; b.rf = []; b.par = 0.25;
    // two lights in a pale frame, one to a room, as the picture from the lake shows them (tour.nd.edu); the heights of the floors by even parts
    b.plan = ([x0, y0, x1, y1, z0, z1]) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.round((L - 0.8) / 2.95), win = []; if (L < 2.4) return { win }; for (let i = 0; i < Math.max(1, n); i++) for (const y of [1.2, 4.6, 8, 11.4]) if (y > z0 + 0.3 && y + 1.5 < z1 - 0.3) win.push([0.4 + (L - 0.8) * (i + 0.5) / Math.max(1, n), y, 1.6, 1.5, 12]); return { win }; };
    for (const [u0, u1, v0, v1, h] of [[154.6, 189.6, 566.6, 591.2, 6.3], [135.6, 141.4, 561.2, 587, 5.25], [141.4, 154.6, 574.3, 587, 5.25], [141.4, 154.8, 539, 574.3, 7.3], [155.8, 171.8, 492.9, 507.6, 6.75], [154.9, 160.2, 507.6, 526.5, 6.75]]) k.wing((u0 + u1) / 2, (v0 + v1) / 2, (u1 - u0) / 2, (v1 - v0) / 2, h);
    for (const [a, c, z] of OUTER) { const l = steps(a, c); for (let i = l.length - 1; i > 0; i--) w(...at(R1, l[i]), ...at(R1, l[i - 1]), TOP, 0, z); } for (const [a, c, z] of INNER) { const l = steps(a, c); for (let i = 1; i < l.length; i++) w(...at(R0, l[i - 1]), ...at(R0, l[i]), TOP, 0, z); }
    w(...at(R1, A0), ...at(R0, A0), TOP); w(...at(R0, A1), ...at(R1, A1), TOP); ring(CHAPEL, 9.9, [null, 6.75, null, -1]); ring(EAST, 7.2, [-1, -1]); ring(LODGE, 6.8, [null, -1, -1, -1]); ring(WEST, 6.75, [-1, -1, null, -1]);
    w(...at(R0, -6.5), ...at(RC, -6.5), 6.8); w(...at(RC, -6.5), ...at(RC, -3.1), 6.8);
    w(189.6, 566.6, 189.6, 591.2, 6.3); w(189.6, 591.2, 154.6, 591.2, 6.3); w(154.6, 591.2, 154.6, 587, 6.3); w(154.6, 587, 154.6, 574.3, 6.3, 0, 5.25); w(154.8, 566.6, 189.6, 566.6, 6.3); w(154.6, 587, 135.6, 587, 5.25); w(135.6, 587, 135.6, 561.2, 5.25); w(135.6, 561.2, 141.4, 561.2, 5.25);
    w(141.4, 574.3, 141.4, 561.2, 7.3, 0, 5.25); w(141.4, 561.2, 141.4, 539.9, 7.3); w(154.8, 539.6, 154.8, 566.6, 7.3); w(154.8, 566.6, 154.8, 574.3, 7.3, 0, 6.3); w(154.8, 574.3, 141.4, 574.3, 7.3, 0, 5.25);
    w(156.2, 492.9, 171.8, 492.9, 6.75); w(171.8, 492.9, 171.8, 507.6, 6.75); w(171.8, 507.6, 160.2, 507.6, 6.75); w(160.2, 507.6, 160.2, 525.2, 6.75);
    const P = turn(b.ax); b.foot = [...SLAB, ...PASSAGE, ...PORCH, CHAPEL, EAST, LODGE, WEST, [[154.6, 566.6], [189.6, 566.6], [189.6, 591.2], [154.6, 591.2]], [[135.6, 561.2], [154.8, 561.2], [154.8, 587], [135.6, 587]], [[141.4, 539], [154.8, 539], [154.8, 574], [141.4, 574]], [[155, 492.9], [171.8, 492.9], [171.8, 507.6], [155, 507.6]], [[154, 507], [160.2, 507], [160.2, 526], [154, 526]]].map((p) => p.map((q) => P(...q)));
  });
}

const PIN = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], WHITE = [0.62, 0.61, 0.57];
const posts = () => { const [a, c] = WALK, L = Math.hypot(c[0] - a[0], c[1] - a[1]), d = [(c[0] - a[0]) / L, (c[1] - a[1]) / L]; return Array.from({ length: 9 }, (_, i) => 1 + (L - 2) * i / 8).flatMap((s) => [-1.7, 1.7].map((o) => [a[0] + d[0] * s - d[1] * o, a[1] + d[1] * s + d[0] * o])); };
export const moreauSolids = () => [...SLAB, ...PASSAGE, ...PORCH, CHAPEL, EAST, LODGE, WEST, ...HOUSES.map((h) => PIN(...h.slice(0, 4))), ...posts().map(([u, v]) => PIN(u - 0.12, u + 0.12, v - 0.12, v + 0.12)), PIN(144.7, 145.3, 475, 475.6)];

export function drawMoreau(P, gbs, tint) {
  const T = gbs.trim, D = gbs.fine || T, g = gbs.roofs.flat, F = look(P, 'S', 492.8, 144.75, 22.9), L = F.L, C2 = [0.62, 0.58, 0.46], n = 20, v = (s) => 10.35 + 1.15 * Math.cos(Math.PI * 1.3 * (s - L / 2) / (L / 2 + 1.1)); // up in the middle, down, and up again at the ends
  const lid = (p, y) => { const c = p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]), t = (q) => [q[0] / 4, q[1] / 4]; p.forEach((q, i) => { const e = p[(i + 1) % p.length]; g.tri(W(P(...q), y), W(P(...e), y), W(P(...c), y), t(q), t(e), t(c), [0.8, 0.8, 0.79]); }); };
  for (const q of SLAB) lid(q, TOP); for (const q of [...PASSAGE, ...PORCH, LODGE]) lid(q, 6.8); lid(EAST, 7.2); lid(WEST, 6.75);
  for (const [a, c, d, f, h] of HOUSES) prism(P, gbs, PIN(a, c, d, f), -1.5, h, { tint, cap: 0.1 }); // stair towers: they stand a little before the walls
  { const [a, c] = WALK, S = new Face(P(...a), P(...c)); block(S, gbs, 0, S.L, -2.1, 2.1, 2.3, 2.55, [], { stone: WHITE, cap: 0 }); T.quad(S.P(0, -2.1, 2.3), S.P(S.L, -2.1, 2.3), S.P(S.L, 2.1, 2.3), S.P(0, 2.1, 2.3), ...U, shade(WHITE, 0.7)); for (const [u, w] of posts()) prism(P, gbs, PIN(u - 0.07, u + 0.07, w - 0.07, w + 0.07), -1.5, 2.3, { stone: WHITE, roof: false, cap: 0 }); }
  // the front of the chapel: strips of pale cast panels, pierced ones and plain ones, thin ribs between; a thin dark roof edge that swings up at both ends (its page at tour.nd.edu, seen from the lake)
  { const METAL = [0.13, 0.135, 0.15], q = (i) => -1.1 + (L + 2.2) * i / n, k = (s) => L / 2 + (s - L / 2) * 0.84, N = 18, w = L / N, rnd = (a) => { const x = Math.sin(a * 127.1) * 43758.5453; return x - Math.floor(x); };
    for (let i = 0; i < n; i++) { const a = q(i), b = q(i + 1), lo = -0.02; T.quad(F.P(a, 1.3, v(a)), F.P(b, 1.3, v(b)), F.P(b, 1.3, v(b) + 0.32), F.P(a, 1.3, v(a) + 0.32), ...U, METAL); T.quad(F.P(b, 1.3, v(b)), F.P(a, 1.3, v(a)), F.P(a, lo, v(a)), F.P(b, lo, v(b)), ...U, shade(WHITE, 0.55)); T.quad(F.P(a, 1.3, v(a) + 0.32), F.P(b, 1.3, v(b) + 0.32), F.P(k(b), -36.6, 10.3), F.P(k(a), -36.6, 10.3), ...U, [0.45, 0.45, 0.43]); }
    for (let i = 0; i < N; i++) { const a = w * i, b = a + w, top = (s) => v(s) + 0.02; let y = -1.5, j = Math.floor(rnd(i + 1) * 2); while (y < Math.min(v(a), v(b)) - 0.05) { const end = Math.min(v(a), v(b)), h = j % 2 ? 0.75 + 0.3 * rnd(i * 7 + j) : 1.7 + 0.5 * rnd(i * 5 + j), t = end - y - h < 0.5 ? 9e9 : y + h, last = t > end, c = shade(j % 2 ? [0.50, 0.40, 0.275] : [0.52, 0.475, 0.385], 0.9 + 0.2 * rnd(i * 3 + j * 11));
        T.quad(F.P(a, 0, y), F.P(b, 0, y), F.P(b, 0, last ? top(b) : t), F.P(a, 0, last ? top(a) : t), ...U, c);
        if (j % 2 === 0) { const H = (last ? end : t) - y; for (let m = 0; m < 22; m++) { const r = (z) => rnd(i * 97 + j * 31 + m * 7 + z), x = a + 0.12 + (w - 0.32) * r(1), z = y + 0.06 + (H - 0.3) * r(2), d = 0.05 + 0.07 * r(3), e = 0.05 + 0.1 * r(4), k2 = 0.05 * (r(5) - 0.5); D.quad(F.P(x, 0.012, z), F.P(x + d, 0.012, z + k2), F.P(x + d * 0.8, 0.012, z + e), F.P(x - k2, 0.012, z + e * 0.8), ...U, r(6) > 0.4 ? [0.13, 0.125, 0.12] : [0.26, 0.24, 0.205]); } }
        y = last ? 9e9 : t; j++; } }
    for (let i = 0; i <= N; i++) { const s = Math.min(L - 0.06, Math.max(0.06, w * i)); F.box(T, s - 0.045, s + 0.045, 0, 0.16, -1.5, v(s), shade(C2, 0.85), false, false); } }
  { // the askew block: brick piers, tall narrow lights between them under blue panels; the glazed passage beside it
    const G = new Face(P(...EAST[5]), P(...EAST[0])), m = 9, p = G.L / m, PALE = [0.40, 0.395, 0.37], hs = Array.from({ length: m }, (_, i) => win(p * (i + 0.5), 2.75, 0.5, 6.5, { n: 4, ny: [2.6], ring: 0, frame: PALE, z: 0.3 })); front(G, gbs, tint, 0, G.L, -1.5, 7.2, hs, { foot: false }); G.box(T, 0, G.L, 0, 0.06, 7.0, 7.3, WHITE);
    for (let i = 0; i <= m; i++) { const s = Math.min(G.L - 0.7, Math.max(0.7, p * i)); G.box(gbs.plain, s - 0.7, s + 0.7, 0, 0.5, -1.5, 7.35, tint, true); } for (const h of hs) for (let j = 0; j < 4; j++) { const a = h.a + (h.b - h.a) * j / 4 + 0.05; G.flat(T, a, a + (h.b - h.a) / 4 - 0.1, 5.5, 6.45, -0.2, [0.045, 0.115, 0.235]); }
    for (const q of PASSAGE) { const K = new Face(P(...q[0]), P(...q[1])), k = (y0, y1) => win(K.L / 2, K.L - 0.3, y0, y1, { n: 4, ny: [y0 + 0.8], ring: 0, frame: PALE, z: 0.2 }); front(K, gbs, tint, 0, K.L, -1.5, 6.8, [k(0.3, 2.4), k(3.5, 6.3)], { foot: false }); K.box(T, 0, K.L, 0, 0.7, 6.5, 6.85, WHITE); } }
  for (const [a, c] of [[CHAPEL[1], CHAPEL[2]], [CHAPEL[3], CHAPEL[0]]]) { const G = new Face(P(...a), P(...c)); G.flat(T, 0, G.L, 9.75, 10.15, 0.13, WHITE); }
  prism(P, gbs, PIN(144.8, 145.2, 475.1, 475.5), -9, 23.5, { stone: WHITE, roof: false, cap: 0 }); prism(P, gbs, PIN(142.4, 147.6, 475.12, 475.48), 19.4, 19.8, { stone: WHITE, roof: false, cap: 0 }); T.quad(...PIN(142.4, 147.6, 475.12, 475.48).map((p) => W(P(...p), 19.8)), ...U, WHITE); T.quad(...PIN(142.4, 147.6, 475.12, 475.48).reverse().map((p) => W(P(...p), 19.4)), ...U, shade(WHITE, 0.7));
}
