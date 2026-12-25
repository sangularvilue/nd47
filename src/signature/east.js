// Halls east and south of the quads as photographs show them, and Bond Hall. Pages looked at (nothing of them is copied or shipped): tour.nd.edu/locations: irish-athletic-center, debartolo-hall, bond-hall.
// Sizes and places: lidar 2017 and OpenStreetMap; the Irish Athletic Center is younger than the lidar, its ridge is measured from its shadow in NAIP 2022 (eave about 21 m, ridge about 30 m, +-2 m).
// Assumed: the sides of Bond Hall no picture shows repeat the windows of its front; the south end of the Irish Athletic Center repeats the north one.
import { W } from '../geo.js';

const DEBARTOLO = 43656200, IRISH = 16058808, BOND = 198930069;
const LIME = [0.52, 0.475, 0.39], LIME_D = [0.42, 0.385, 0.32], U = [[0, 0], [1, 0], [1, 1], [0, 1]], B = 1.6, shade = (c, k) => c.map((v) => v * k);
const turn = (ax) => { const c = Math.cos(ax), s = Math.sin(ax); return (u, v) => [u * c - v * s, u * s + v * c]; }, back = (ax) => turn(-ax);

// The plane of a wall from p to q, outside on the right hand: s along it, o outwards, y up. Everything drawn on it goes into the shared builders
class Face {
  constructor(p, q) { const L = this.L = Math.hypot(q[0] - p[0], q[1] - p[1]); this.p = p; this.d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; this.n = [this.d[1], -this.d[0]]; }
  xy(s, o = 0) { return [this.p[0] + this.d[0] * s + this.n[0] * o, this.p[1] + this.d[1] * s + this.n[1] * o]; }
  P(s, o, y) { return W(this.xy(s, o), y); }
  flat(gb, s0, s1, y0, y1, o, col, brick) { gb.quad(this.P(s0, o, y0), this.P(s1, o, y0), this.P(s1, o, y1), this.P(s0, o, y1), ...(brick ? [[s0 / B, y0 / B], [s1 / B, y0 / B], [s1 / B, y1 / B], [s0 / B, y1 / B]] : U), col); }
  // a box standing out from the wall: front, ends, top, and the underside unless it stands on the ground
  box(gb, s0, s1, o0, o1, y0, y1, col, brick, under = !brick) {
    const q = (s, o, y) => this.P(s, o, y), f = (a, b, c, d, w, k = col) => (brick ? gb.quad(a, b, c, d, [0, y0 / B], [w / B, y0 / B], [w / B, y1 / B], [0, y1 / B], k) : gb.face(a, b, c, d, k));
    f(q(s0, o1, y0), q(s1, o1, y0), q(s1, o1, y1), q(s0, o1, y1), s1 - s0); f(q(s1, o1, y0), q(s1, o0, y0), q(s1, o0, y1), q(s1, o1, y1), o1 - o0); f(q(s0, o0, y0), q(s0, o1, y0), q(s0, o1, y1), q(s0, o0, y1), o1 - o0);
    f(q(s0, o1, y1), q(s1, o1, y1), q(s1, o0, y1), q(s0, o0, y1), s1 - s0); if (under) f(q(s0, o0, y0), q(s1, o0, y0), q(s1, o1, y0), q(s0, o1, y0), s1 - s0, shade(col, 0.8));
  }
  // a wall with holes in it: { a, b, y0, y1, r: rise of an arched head above y1 }
  wall(gb, s0, s1, y0, y1, holes, o, col, brick) {
    const top = (h) => h.y1 + (h.r || 0), ys = [...new Set([y0, y1, ...holes.flatMap((h) => [h.y0, top(h)])].filter((y) => y >= y0 && y <= y1))].sort((a, b) => a - b);
    for (let i = 0; i + 1 < ys.length; i++) { const a = ys[i], b = ys[i + 1]; let s = s0; for (const h of holes.filter((h) => h.y0 < b - 1e-4 && top(h) > a + 1e-4).sort((p, q) => p.a - q.a)) { if (h.a > s + 1e-4) this.flat(gb, s, h.a, a, b, o, col, brick); s = Math.max(s, h.b); } if (s < s1 - 1e-4) this.flat(gb, s, s1, a, b, o, col, brick); }
    for (const h of holes) if (h.r) { const c = arc(h), t = top(h); for (let i = 0; i + 1 < c.length; i++) { const [p, q] = [c[i], c[i + 1]], v = [[p[0], p[1]], [q[0], q[1]], [q[0], t], [p[0], t]]; gb.quad(...v.map(([s, y]) => this.P(s, o, y)), ...v.map(([s, y]) => (brick ? [s / B, y / B] : [0, 0])), col); } }
  }
  // what fills a hole: reveal of depth z, glass, a frame of width t, bars at the shares nx of its width and heights ny
  fill(gbs, h, o, { z = 0.25, rev = LIME_D, gb = gbs.trim, frame = [0.05, 0.045, 0.04], t = 0.07, nx = [], ny = [], w = 0.05, sill = LIME, glass = [1, 1, 1] } = {}) {
    const c = h.r ? arc(h) : [[h.a, h.y1], [h.b, h.y1]], q = (a, b, d, e, k, g) => g.quad(a, b, d, e, ...(g === gbs.plain ? [[0, 0], [z / B, 0], [z / B, 1], [0, 1]] : U), k), i = o - z, P = (s, k, y) => this.P(s, k, y), G = gbs.glass || gbs.units;
    q(P(h.a, o, h.y0), P(h.a, i, h.y0), P(h.a, i, h.y1), P(h.a, o, h.y1), rev, gb); q(P(h.b, i, h.y0), P(h.b, o, h.y0), P(h.b, o, h.y1), P(h.b, i, h.y1), rev, gb); q(P(h.a, o, h.y0), P(h.b, o, h.y0), P(h.b, i, h.y0), P(h.a, i, h.y0), rev, gb);
    for (let k = 0; k + 1 < c.length; k++) { const [a, b] = [c[k], c[k + 1]]; q(P(a[0], i, a[1]), P(b[0], i, b[1]), P(b[0], o, b[1]), P(a[0], o, a[1]), rev, gb); if (h.r) { G.quad(P(a[0], i, h.y1), P(b[0], i, h.y1), P(b[0], i, b[1]), P(a[0], i, a[1]), ...U, glass); const k2 = (p) => { const m = (h.a + h.b) / 2, f = 1 - t * 2 / (h.b - h.a); return [m + (p[0] - m) * f, h.y1 + (p[1] - h.y1) * f]; }, e = k2(a), g = k2(b); gbs.trim.quad(P(e[0], i + 0.05, e[1]), P(g[0], i + 0.05, g[1]), P(b[0], i + 0.05, b[1]), P(a[0], i + 0.05, a[1]), ...U, frame); } }
    this.flat(G, h.a, h.b, h.y0, h.y1, i, glass); const T = gbs.trim, e = i + 0.05, head = (s) => (h.r ? at(h, s) : h.y1);
    this.flat(T, h.a, h.a + t, h.y0, h.y1, e, frame); this.flat(T, h.b - t, h.b, h.y0, h.y1, e, frame); this.flat(T, h.a, h.b, h.y0, h.y0 + t * 1.3, e, frame); if (!h.r) this.flat(T, h.a, h.b, h.y1 - t, h.y1, e, frame);
    for (const f of nx) { const s = h.a + (h.b - h.a) * f; this.flat(T, s - w / 2, s + w / 2, h.y0, head(s), e + 0.005, frame); } for (const y of ny) this.flat(T, h.a, h.b, y - w / 2, y + w / 2, e + 0.002, frame);
    if (sill) this.box(gbs.trim, h.a - 0.1, h.b + 0.1, o - 0.02, o + 0.07, h.y0 - 0.16, h.y0, sill);
  }
}
const arc = (h, n = 10) => { const m = (h.a + h.b) / 2, R = (h.b - h.a) / 2; return Array.from({ length: n + 1 }, (_, i) => { const t = Math.PI * (1 - i / n); return [m + Math.cos(t) * R, h.y1 + Math.sin(t) * h.r]; }); };
const at = (h, s) => { const x = (s - (h.a + h.b) / 2) / ((h.b - h.a) / 2); return h.y1 + h.r * Math.sqrt(Math.max(0, 1 - x * x)); };

// Before the walls are raised: take out what is drawn here, and lay the wings of the roofs as they are
export function prepareEast(data) {
  const get = (id) => data.buildings.find((b) => b.id === id), wing = (b, u, v, hu, hv, ...r) => [...turn(b.ax)(u, v), hu, hv, 0, ...r];
  { const b = get(DEBARTOLO); if (b) { // five slate roofs in a row on the west block, each with a copper gable riding on it; flat between them
    const uv = back(b.ax), S = '7a7f83'; b.w = b.w.filter((w) => !(w[4] > 10 && w[5] > 12.5 || w[4] > 12.2) && !(w[4] < 0 && w[5] > 12.5)).map((w) => { const q = [...w]; if (Math.abs(q[5] - 11.6) < 0.1) q[5] = 12.4; return q; }).filter((w) => !(w[4] > 11 && uv(w[0], w[1])[1] < -578));
    b.m = [...ROWS.map(([v, h]) => wing(b, 206.2, v, 9.9, h, 12.4, 2, 9.9 * 0.356, 15.0, S)), ...b.m.filter((m) => m[5] < 6 || uv(m[0], m[1])[0] > 220), wing(b, 206.2, -522.3, 9.9, 62.2, 12.4, 0, 0, 0, '7a8284')]; } }
  { const b = get(IRISH); if (b) { b.w = b.w.filter((w) => w[5] < 12); b.m[0][5] = 21; } }
  { const b = get(BOND); if (b) { b.fronts = b.w.filter((w) => w[4] <= 0 && w[5] < 15); b.w = []; b.m = b.m.filter((m) => m[5] < 14.5); b.m.push(wing(b, -231.5, -166.6, 9.5, 8.6, 16.3, 0, 0, 0, 'c9c8c2')); if (data.doors) data.doors = data.doors.filter((d) => !(d[5] === BOND && d[2] > 0.9)); } }
}
const ROWS = [[-474.6, 10.1], [-498.8, 9.4], [-524.2, 9.5], [-549.6, 10.0], [-574.7, 9.8]]; // middle and half length, along the block

export function east(b, gbs, tint) { ({ [DEBARTOLO]: debartolo, [IRISH]: irish, [BOND]: bond })[b.id]?.(b, gbs, tint); }

// ---------------------------------------------------------------- DeBartolo Hall: the copper gables and the glazed end of each
function debartolo(b, gbs) {
  const P = turn(b.ax), CU = [0.225, 0.285, 0.265], BROWN = [0.07, 0.046, 0.034], um = 206.2, hw = 2.7, y0 = 15.0, y1 = 18.5;
  for (const [v, h] of ROWS) for (const e of [-1, 1]) {
    const v1 = v + e * (h - 2.1), F = e < 0 ? new Face(P(um - hw, v1), P(um + hw, v1)) : new Face(P(um + hw, v1), P(um - hw, v1)), T = gbs.trim, L = hw * 2;
    // one slope of the copper roof each time round, with its standing seams; it hangs over the end a little
    const a = P(um + e * (hw + 0.2), v - h + 1.85), c = P(um + e * (hw + 0.2), v + h - 1.85), r0 = P(um, v - h + 1.85), r1 = P(um, v + h - 1.85), q = [W(a, y0 - 0.2), W(c, y0 - 0.2), W(r1, y1), W(r0, y1)], len = 2 * h - 3.7; if (e < 0) { [q[0], q[1], q[2], q[3]] = [q[1], q[0], q[3], q[2]]; }
    T.quad(...q, ...U, CU); { const n = Math.round(len / 0.6), l = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), g = 0.03 / len; for (let i = 1; i < n; i++) { const t = i / n, lift = (p) => [p[0], p[1] + 0.03, p[2]]; T.quad(lift(l(q[0], q[1], t - g)), lift(l(q[0], q[1], t + g)), lift(l(q[3], q[2], t + g)), lift(l(q[3], q[2], t - g)), ...U, shade(CU, 0.72)); } }
    { const A = P(um + e * hw, v - h + 2.1), C = P(um + e * hw, v + h - 2.1), k = [W(A, 12.5), W(C, 12.5), W(C, y0), W(A, y0)]; T.quad(...(e < 0 ? [k[1], k[0], k[3], k[2]] : k), ...U, BROWN); } // boards under its edge, down to the slate
    // the end: a copper-brown frame, glass, a wheel in it
    T.tri(F.P(0, 0, y0), F.P(L, 0, y0), F.P(L / 2, 0, y1 - 0.05), ...U.slice(0, 3), BROWN); F.flat(T, 0, L, 12.6, y0, 0, BROWN); const cy = y0 + 0.35, R = 1.7, N = 20, ring = (r, o) => Array.from({ length: N }, (_, i) => { const t = i / N * 2 * Math.PI; return F.P(L / 2 + Math.cos(t) * r, o, cy + Math.sin(t) * r); }), g0 = ring(R, 0.03), g1 = ring(R * 0.9, 0.06), g2 = ring(R, 0.06), hub = F.P(L / 2, 0.03, cy);
    for (let i = 0; i < N; i++) { const k = (i + 1) % N; (gbs.glass || gbs.units).tri(hub, g0[i], g0[k], ...U.slice(0, 3), [1, 1, 1]); T.quad(g1[i], g2[i], g2[k], g1[k], ...U, shade(BROWN, 0.7)); }
    for (let i = 0; i < 4; i++) { const t = i / 4 * Math.PI, x = Math.cos(t), y = Math.sin(t), w = 0.05, p = (s, k) => F.P(L / 2 + x * s * R - y * k, 0.065, cy + y * s * R + x * k); T.quad(p(-1, -w), p(1, -w), p(1, w), p(-1, w), ...U, shade(BROWN, 0.7)); }
    for (const s of [-1, 1]) F.box(T, s < 0 ? 0 : L - 0.3, s < 0 ? 0.3 : L, -0.1, 0.1, 12.6, y0, shade(BROWN, 1.3)); { const q = (o, a, y0b, y1b) => F.flat(T, a, a + 0.12, y0b, y1b, o, shade(BROWN, 1.3)); q(0.05, L / 2 - 0.06, 12.6, cy - R); }
    for (const s of [-1, 1]) { const A = [L / 2 + s * hw, y0 - 0.25], C = [L / 2, y1]; for (const [d, o] of [[0.34, 0.22]]) { const v2 = [F.P(A[0], o, A[1] - d), F.P(C[0], o, C[1] - d), F.P(C[0], o, C[1]), F.P(A[0], o, A[1])]; T.quad(...(s < 0 ? v2 : [v2[1], v2[0], v2[3], v2[2]]), ...U, shade(BROWN, 1.3)); } }
  }
}

// ---------------------------------------------------------------- Irish Athletic Center: brick piers, tall glass between them, a glass gable at either end
function irish(b, gbs, tint) {
  const P = turn(b.ax), u0 = 809.6, u1 = 874.5, v0 = -532.1, v1 = -406.6, top = 21.0, RIDGE = 30, { plain, trim } = gbs, STEEL = [0.10, 0.115, 0.13], um = (u0 + u1) / 2, GLASS = [1.35, 1.6, 1.9];
  const sides = [[P(u1, v0), P(u1, v1), 0], [P(u1, v1), P(u0, v1), 1], [P(u0, v1), P(u0, v0), 2], [P(u0, v0), P(u1, v0), 1]];
  for (const [p, q, k] of sides) {
    const F = new Face(p, q), L = F.L, n = k === 1 ? 7 : 15, c = 4.6, w = (L - 2 * c) / n, holes = [], G = (s) => c + w * s;
    for (let i = 0; i < n; i++) { const m = G(i + 0.5), hw = (w - 2.6) / 2, hid = k === 2 && inWing(F.xy(m), b); if (hid) continue; holes.push({ a: m - hw, b: m + hw, y0: 3.0, y1: 15.6 }); }
    F.wall(plain, 0, L, 2.1, top, holes, 0, tint, true); F.box(trim, 0, L, -0.2, 0.16, -1.5, 2.1, LIME, false, false);
    for (const h of holes) { const ny = []; for (let y = h.y0 + 1.8; y < h.y1 - 0.5; y += 1.8) ny.push(y); F.fill(gbs, h, 0, { z: 0.35, rev: tint, gb: plain, frame: STEEL, t: 0.1, nx: w > 7 ? [0.25, 0.5, 0.75] : [1 / 3, 2 / 3], ny, w: 0.09, sill: LIME, glass: GLASS }); F.box(trim, h.a - 0.15, h.b + 0.15, -0.02, 0.06, h.y1, h.y1 + 0.35, LIME); }
    for (let i = 0; i <= n; i++) { const s = G(i); F.box(plain, s - 0.75, s + 0.75, 0, 0.75, -1.5, 17.6, tint, true); F.box(trim, s - 0.82, s + 0.82, 0, 0.82, 17.6, 17.85, LIME); F.box(trim, s - 0.8, s + 0.8, 0.1, 0.85, -1.5, 2.1, LIME, false, false); }
    for (const s of [0.9, L - 0.9]) { F.box(plain, s - 0.9, s + 0.9, 0, 0.75, -1.5, 22.4, tint, true); F.box(trim, s - 1, s + 1, -1.8, 0.85, 22.4, 22.7, LIME); }
    // a frieze of narrow niches between two courses
    for (let i = 0; i < n; i++) for (let j = 0; j < 7; j++) { const s = G(i) + 1.05 + (w - 2.1) * (j + 0.5) / 7; F.flat(trim, s - 0.13, s + 0.13, 18.2, 19.7, 0.015, shade(tint, 0.10)); }
    F.box(trim, 0, L, -0.1, 0.12, top - 0.75, top - 0.5, LIME); F.box(trim, 0, L, -0.35, 0.16, top, top + 0.25, LIME);
    if (k !== 1) continue;
    // the glass gable: set back behind the parapet, under the white edge of the roof
    const hw = L / 2 - 0.4, y = (s) => top + 0.25 + (RIDGE - top - 0.6) * (1 - Math.abs(s - L / 2) / hw), g = gbs.glass || gbs.units, o = -0.6;
    for (const s of [-1, 1]) { const t = [F.P(L / 2 + s * hw, o, top), F.P(L / 2, o, top), F.P(L / 2, o, RIDGE - 0.35)]; g.tri(...(s < 0 ? t : [t[1], t[0], t[2]]), ...U.slice(0, 3), GLASS); }
    for (let s = L / 2 - Math.floor(hw / 1.6) * 1.6; s < L - 0.6; s += 1.6) F.flat(trim, s - 0.045, s + 0.045, top, y(s), o + 0.06, STEEL);
    for (let h = top + 1.6; h < RIDGE - 1; h += 1.6) { const r = hw * (1 - (h - top - 0.25) / (RIDGE - top - 0.6)); F.flat(trim, L / 2 - r, L / 2 + r, h - 0.045, h + 0.045, o + 0.07, STEEL); }
    for (const s of [-1, 1]) { const v = [F.P(L / 2 + s * L / 2, 0, top + 0.1), F.P(L / 2, 0, RIDGE - 0.35), F.P(L / 2, 0, RIDGE + 0.1), F.P(L / 2 + s * L / 2, 0, top + 0.55)]; trim.quad(...(s < 0 ? v : [v[1], v[0], v[3], v[2]]), ...U, [0.62, 0.62, 0.6]); }
  }
  const WHITE = [1.25, 1.24, 1.2], f = gbs.roofs.flat, e = top + 0.5, r0 = P(um, v0), r1 = P(um, v1), t = (p) => [p[0] / 4, p[1] / 4];
  { const a = P(u1, v0), c = P(u1, v1); f.quad(W(a, e), W(c, e), W(r1, RIDGE), W(r0, RIDGE), ...[a, c, r1, r0].map(t), WHITE); } { const a = P(u0, v0), c = P(u0, v1); f.quad(W(c, e), W(a, e), W(r0, RIDGE), W(r1, RIDGE), ...[c, a, r0, r1].map(t), WHITE); }
}
const inWing = (p, b) => { const [, v] = back(b.ax)(...p); return v > -454.5 || v < -494.8; }; // the low wings along the west side cover these bays

// ---------------------------------------------------------------- Bond Hall: limestone, three rows of windows, the arched entrance over its granite stair
function bond(b, gbs) {
  const { trim } = gbs, LS = [0.535, 0.50, 0.42], FR = [0.13, 0.045, 0.03], Pt = turn(b.ax);
  const front = (w) => { const m = back(b.ax)((w[0] + w[2]) / 2, (w[1] + w[3]) / 2); return m[0] > -218; };
  for (const w of b.fronts || []) {
    const F = new Face([w[0], w[1]], [w[2], w[3]]), L = F.L, y1 = w[5], main = front(w), mid = L / 2, pitch = 3.07, holes = [], kinds = []; if (L < 0.5) continue;
    const add = (k, a, b2, lo, hi, r) => { holes.push({ a, b: b2, y0: lo, y1: hi, r }); kinds.push(k); }, xs = [];
    if (main) for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) xs.push(mid + s * (8.6 + pitch * i)); for (const [lo, hi] of [[11.5, 13.3], [5.7, 7.6]]) add('small', mid + s * 6.1 - 0.45, mid + s * 6.1 + 0.45, lo, hi); }
    else { const n = Math.floor((L - 1.2) / pitch); for (let i = 0; i < n; i++) xs.push(mid + (i - (n - 1) / 2) * pitch); }
    for (const x of xs) { add('top', x - 1.05, x + 1.05, 11.5, 13.3); add('arch', x - 0.86, x + 0.86, 6.4, 9.1, 0.86); for (const s of [-1, 1]) add('pair', x + s * 0.55 - 0.4, x + s * 0.55 + 0.4, 4.35, 5.55); add('low', x - 0.8, x + 0.8, 1.35, 3.0); }
    if (main) { F.wall(trim, 0, mid - 5.1, 3.7, y1, holes.filter((h) => h.b < mid), 0, LS); F.wall(trim, mid + 5.1, L, 3.7, y1, holes.filter((h) => h.a > mid), 0, LS); F.wall(trim, 0, mid - 5.1, -1.5, 3.7, holes.filter((h) => h.b < mid), 0.12, LS); F.wall(trim, mid + 5.1, L, -1.5, 3.7, holes.filter((h) => h.a > mid), 0.12, LS); }
    else { F.wall(trim, 0, L, 3.7, y1, holes, 0, LS); F.wall(trim, 0, L, -1.5, 3.7, holes, 0.12, LS); }
    holes.forEach((h, i) => { const k = kinds[i]; F.fill(gbs, h, k === 'low' ? 0.12 : 0, { z: 0.32, rev: LIME_D, frame: FR, t: 0.09, nx: k === 'top' ? [0.3, 0.7] : k === 'arch' ? [0.27, 0.73] : [0.5], ny: k === 'top' ? [12.75] : k === 'arch' ? [7.7, 9.1] : k === 'low' ? [2.3] : [], w: 0.07, sill: k === 'pair' ? null : LS });
      if (k === 'arch') { const c = arc(h, 12), m = (h.a + h.b) / 2, g = (p) => [m + (p[0] - m) * 1.26, h.y1 + (p[1] - h.y1) * 1.26]; for (let j = 0; j < 12; j++) { const [p, q] = [c[j], c[j + 1]], [r, s] = [g(p), g(q)]; trim.quad(F.P(p[0], 0.05, p[1]), F.P(q[0], 0.05, q[1]), F.P(s[0], 0.05, s[1]), F.P(r[0], 0.05, r[1]), ...U, shade(LS, 1.04)); } F.box(trim, m - 0.13, m + 0.13, 0, 0.12, h.y1 + h.r - 0.02, h.y1 + h.r + 0.36, LS); } });
    const run = (o, lo, hi, col) => { for (const [a, c] of main ? [[0, mid - 5.1], [mid + 5.1, L]] : [[0, L]]) F.box(trim, a, c, 0, o, lo, hi, col); };
    run(0.2, 3.62, 3.85, LS); run(0.1, 10.55, 10.8, LS); run(0.14, 13.75, 13.95, LS); run(0.34, y1 - 0.32, y1 - 0.06, LS); run(0.42, y1 - 0.06, y1 + 0.06, LS);
    if (main) portico(F, mid, gbs, LS);
  }
  { // the lantern over the stair hall: plain stone, no picture of its walls
    const c = [[-241, -175.2], [-222, -175.2], [-222, -158], [-241, -158]]; for (let i = 0; i < 4; i++) { const F = new Face(Pt(...c[i]), Pt(...c[(i + 1) % 4])); F.flat(trim, 0, F.L, 14, 16.3, 0, shade(LS, 0.9)); F.box(trim, 0, F.L, -0.1, 0.1, 16.2, 16.4, LS); } }
}

function portico(F, m, gbs, LS) {
  const { trim } = gbs, FLOOR = 3.42, o1 = 1.5, half = 5.1, OAK = [0.33, 0.10, 0.04], FR = [0.13, 0.045, 0.03], GRANITE = [0.36, 0.235, 0.20], arch = { a: m - 1.95, b: m + 1.95, y0: FLOOR, y1: 10.95, r: 1.95 };
  // the block that stands forward, with its deep arched recess; entablature, attic
  F.wall(trim, m - half, m + half, -1.5, 14.7, [{ ...arch, a: m - 1.95, b: m + 1.95 }], o1, LS);
  for (const s of [-1, 1]) { const x = m + s * half, q = [F.P(x, 0, -1.5), F.P(x, o1, -1.5), F.P(x, o1, 14.7), F.P(x, 0, 14.7)]; trim.quad(...(s < 0 ? q : [q[1], q[0], q[3], q[2]]), ...U, LS); }
  const deep = -0.9, c = arc(arch, 16), q = (...p) => trim.quad(...p, ...U, shade(LS, 0.92));
  q(F.P(arch.a, o1, FLOOR), F.P(arch.a, deep, FLOOR), F.P(arch.a, deep, arch.y1), F.P(arch.a, o1, arch.y1)); q(F.P(arch.b, deep, FLOOR), F.P(arch.b, o1, FLOOR), F.P(arch.b, o1, arch.y1), F.P(arch.b, deep, arch.y1));
  for (let i = 0; i < 16; i++) { const [a, d] = [c[i], c[i + 1]]; q(F.P(a[0], deep, a[1]), F.P(d[0], deep, d[1]), F.P(d[0], o1, d[1]), F.P(a[0], o1, a[1])); const g = (p, k) => [m + (p[0] - m) * k, arch.y1 + (p[1] - arch.y1) * k]; for (const [k0, k1, o] of [[1, 1.16, 0.10], [1.16, 1.32, 0.17], [1.32, 1.4, 0.24]]) { const v = [g(a, k0), g(d, k0), g(d, k1), g(a, k1)]; trim.quad(...v.map((p) => F.P(p[0], o1 + o, p[1])), ...U, shade(LS, 1.03)); } }
  F.box(trim, m - 0.22, m + 0.22, o1, o1 + 0.4, arch.y1 + arch.r - 0.05, arch.y1 + arch.r + 0.75, LS); // keystone
  // back of the recess: lunette, architrave, the oak doors with a light over them
  const lun = { a: m - 1.35, b: m + 1.35, y0: 10.95, y1: 11.0, r: 1.35 }, door = { a: m - 1.1, b: m + 1.1, y0: FLOOR, y1: 8.6 };
  F.wall(trim, arch.a, arch.b, FLOOR, 13, [lun, door], deep, LS); F.fill(gbs, lun, deep, { z: 0.2, frame: FR, t: 0.08, nx: [0.33, 0.67], sill: null }); F.box(trim, m - 1.7, m + 1.7, deep, deep + 0.3, 9.1, 9.35, LS); for (const s of [-1, 1]) F.box(trim, m + s * 1.32 - 0.2, m + s * 1.32 + 0.2, deep, deep + 0.12, FLOOR, 8.95, LS);
  F.fill(gbs, { ...door, y0: 6.75 }, deep, { z: 0.25, frame: FR, t: 0.1, nx: [0.5], ny: [7.7], sill: null });
  F.flat(trim, door.a, door.b, FLOOR, 6.75, deep - 0.2, OAK); for (const s of [-1, 1]) for (const [lo, hi] of [[0.25, 1.05], [1.2, 1.95], [2.1, 3.0]]) F.box(trim, m + s * 0.55 - 0.36, m + s * 0.55 + 0.36, deep - 0.2, deep - 0.15, FLOOR + lo, FLOOR + hi, shade(OAK, 1.25)); F.flat(trim, m - 0.02, m + 0.02, FLOOR, 6.75, deep - 0.13, shade(OAK, 0.3)); F.box(trim, door.a, door.b, deep - 0.2, deep - 0.05, 6.65, 6.85, FR);
  { const P = (s, o) => F.P(s, o, FLOOR); trim.quad(P(arch.a, deep - 0.2), P(arch.a, o1), P(arch.b, o1), P(arch.b, deep - 0.2), ...U, shade(LS, 0.9)); }
  // four columns on plinths and what they carry
  for (const x of [-3.75, -2.75, 2.75, 3.75]) { const tube = (r0, y0, r1, y1, n = 14) => { const z = o1 + 0.62, p = (r, i) => { const t = i / n * 2 * Math.PI; return [Math.cos(t) * r, Math.sin(t) * r]; }; for (let i = 0; i < n; i++) { const a = p(r0, i), d = p(r0, i + 1), e = p(r1, i + 1), f = p(r1, i), v = [[a, y0], [d, y0], [e, y1], [f, y1]].map(([k, y]) => F.P(m + x + k[0], z + k[1], y)), nn = [a, d, e, f].map((k) => { const w = F.P(k[0], k[1], 0), w0 = F.P(0, 0, 0), l = Math.hypot(w[0] - w0[0], w[2] - w0[2]) || 1; return [(w[0] - w0[0]) / l, 0, (w[2] - w0[2]) / l]; }); trim.smooth([v[1], v[0], v[3], v[2]], [nn[1], nn[0], nn[3], nn[2]], LS); } };
    F.box(trim, m + x - 0.46, m + x + 0.46, o1 + 0.16, o1 + 1.08, FLOOR - 0.6, FLOOR + 0.22, LS); tube(0.42, FLOOR + 0.22, 0.42, FLOOR + 0.36); tube(0.36, FLOOR + 0.36, 0.31, 9.75); tube(0.31, 9.75, 0.42, 9.95); F.box(trim, m + x - 0.44, m + x + 0.44, o1 + 0.18, o1 + 1.06, 9.95, 10.1, LS); }
  for (const s of [-1, 1]) { const a = m + s * 3.25; F.box(trim, a - 1.1, a + 1.1, o1, o1 + 1.05, 10.1, 10.62, LS); F.box(trim, a - 1.22, a + 1.22, o1, o1 + 1.2, 10.62, 10.86, LS); }
  F.box(trim, m - half - 0.1, m + half + 0.1, 0, o1 + 0.12, 14.0, 14.45, LS); F.box(trim, m - half - 0.35, m + half + 0.35, 0, o1 + 0.42, 14.45, 14.75, LS); F.box(trim, m - half + 0.1, m + half - 0.1, -3.2, o1, 14.75, 16.0, LS); F.box(trim, m - half, m + half, -3.3, o1 + 0.12, 16.0, 16.2, LS);
  // seventeen granite steps, spreading as they come down, between stepped cheeks with planters
  const N = 17, y0 = 0.82, rise = (FLOOR - y0) / N, tread = 0.52, out = (i) => o1 + 2.0 + i * tread, wide = (i) => 5.6 + 0.24 * i;
  for (let i = N; i >= 0; i--) { const y = FLOOR - i * rise, w = wide(i); F.box(trim, m - w, m + w, i ? out(i) - tread - 0.1 : 0, out(i), y - rise - 0.3, y, shade(GRANITE, 0.94 + (i * 7 % 5) * 0.03), false, false); }
  for (const s of [-1, 1]) for (const [i0, i1, h] of [[0, 4, 0.95], [5, 11, 0.8], [12, 17, 0.75]]) { const y = FLOOR - i0 * rise + h - 0.5, x = m + s * (wide(i1) + 0.55); F.box(trim, x - 0.6, x + 0.6, out(i0) - tread, out(i1) + 0.15, -1, y, LS, false, false); if (i0 === 12) { const n = 10, z = out(16), cyl = (r0, a, r1, d) => { for (let k = 0; k < n; k++) { const t0 = k / n * 6.2832, t1 = (k + 1) / n * 6.2832; trim.quad(F.P(x + Math.cos(t1) * r0, z + Math.sin(t1) * r0, a), F.P(x + Math.cos(t0) * r0, z + Math.sin(t0) * r0, a), F.P(x + Math.cos(t0) * r1, z + Math.sin(t0) * r1, d), F.P(x + Math.cos(t1) * r1, z + Math.sin(t1) * r1, d), ...U, LS); } }; cyl(0.28, y, 0.2, y + 0.15); cyl(0.2, y + 0.15, 0.45, y + 0.6); cyl(0.45, y + 0.6, 0.5, y + 0.68); cyl(0.5, y + 0.68, 0.05, y + 0.66); } }
}
