// A wall with its windows where a photograph has them, instead of a repeating bay: brick with real openings, each filled by the plain sash (kind 10 of windows.js)
// near by and by the painted sash of facade 8 far away. And the flat-topped slate dormer that goes with it. Everything lands in the shared builders of buildFitted.
import { W } from '../geo.js';
import { CELL, openRect } from '../windows.js';
import { OPENINGS, doorHoles } from './openings.js';

export const LIME = [0.52, 0.475, 0.39], LIME_D = [0.42, 0.385, 0.32], COPPER = [0.30, 0.15, 0.085], DARK = [0.05, 0.045, 0.04];
export const WARM = [0.41, 0.35, 0.265], WARM_D = [0.335, 0.285, 0.215]; // the same stone where the sun stands full on it all day: Morrissey, Howard, Walsh
const U = [[0, 0], [1, 0], [1, 1], [0, 1]], B = 1.6; // a brick texture is 1.6 m wide

// The plane of a wall from p0 to p1, outside on the right: s along it from s0 of the origin, o outwards, y up
export class Face {
  constructor(p0, p1) { const L = this.L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); this.p = p0; this.d = [(p1[0] - p0[0]) / L, (p1[1] - p0[1]) / L]; this.n = [this.d[1], -this.d[0]]; }
  static at(c, d) { return new Face(c, [c[0] + d[0], c[1] + d[1]]); }           // origin and direction
  xy(s, o = 0) { return [this.p[0] + this.d[0] * s + this.n[0] * o, this.p[1] + this.d[1] * s + this.n[1] * o]; }
  P(s, o, y) { return W(this.xy(s, o), y); }
  // a flat piece at o; brick: laid out in metres
  flat(gb, s0, s1, y0, y1, o, col, brick = false) { gb.quad(this.P(s0, o, y0), this.P(s1, o, y0), this.P(s1, o, y1), this.P(s0, o, y1), ...(brick ? [[s0 / B, y0 / B], [s1 / B, y0 / B], [s1 / B, y1 / B], [s0 / B, y1 / B]] : U), col); }
  box(gb, s0, s1, o0, o1, y0, y1, col, brick = false, back = !brick && o0 < -0.02) { // back: also the side towards the wall, for what stands free above a roof
    const f = (a, b, c, d, k, w) => (brick ? gb.quad(a, b, c, d, [0, y0 / B], [w / B, y0 / B], [w / B, y1 / B], [0, y1 / B], k) : gb.face ? gb.face(a, b, c, d, k) : gb.quad(a, b, c, d, ...U, k)), q = (s, o, y) => this.P(s, o, y);
    f(q(s0, o1, y0), q(s1, o1, y0), q(s1, o1, y1), q(s0, o1, y1), col, s1 - s0); f(q(s1, o1, y0), q(s1, o0, y0), q(s1, o0, y1), q(s1, o1, y1), col, o1 - o0); f(q(s0, o0, y0), q(s0, o1, y0), q(s0, o1, y1), q(s0, o0, y1), col, o1 - o0);
    f(q(s0, o1, y1), q(s1, o1, y1), q(s1, o0, y1), q(s0, o0, y1), col, s1 - s0); if (!brick) f(q(s0, o0, y0), q(s1, o0, y0), q(s1, o1, y0), q(s0, o1, y0), col.map((v) => v * 0.8), s1 - s0);
    if (back) f(q(s1, o0, y0), q(s0, o0, y0), q(s0, o0, y1), q(s1, o0, y1), col, s1 - s0);
  }
  // a wall [s0, s1] x [y0, y1] with rectangles [s from, y from, s to, y to] left out
  pierce(gb, s0, s1, y0, y1, holes, o, col, brick = false) {
    if (OPENINGS.length) holes = [...holes, ...doorHoles(this.p, this.d, this.n, o, null, this.L)];
    const ys = [...new Set([y0, y1, ...holes.flatMap((h) => [h[1], h[3]])].filter((y) => y >= y0 && y <= y1))].sort((a, b) => a - b);
    for (let i = 0; i + 1 < ys.length; i++) { const a = ys[i], b = ys[i + 1]; if (b - a < 1e-4) continue; let s = s0; for (const h of holes.filter((q) => q[1] < b - 1e-4 && q[3] > a + 1e-4).sort((p, q) => p[0] - q[0])) { if (h[0] > s + 1e-4) this.flat(gb, s, Math.min(h[0], s1), a, b, o, col, brick); s = Math.max(s, h[2]); } if (s < s1 - 1e-4) this.flat(gb, s, s1, a, b, o, col, brick); }
  }
  // the head of a wall: upright edges from y0 to the eave E, then the two slopes to top in the middle; holes as in pierce
  gable(gb, s0, s1, y0, E, top, holes, col, o = 0) {
    const ys = [...new Set([y0, E, top, ...holes.flatMap((h) => [h[1], h[3]])].filter((y) => y >= y0 && y <= top))].sort((a, b) => a - b), half = (s1 - s0) / 2, inn = (y) => (y <= E ? 0 : (y - E) / (top - E) * half);
    for (let i = 0; i + 1 < ys.length; i++) { const a = ys[i], b = ys[i + 1]; if (b - a < 1e-4) continue; let l = [s0 + inn(a), s0 + inn(b)]; const piece = (r) => { if (r[0] - l[0] > 1e-4 || r[1] - l[1] > 1e-4) gb.quad(this.P(l[0], o, a), this.P(r[0], o, a), this.P(r[1], o, b), this.P(l[1], o, b), [l[0] / B, a / B], [r[0] / B, a / B], [r[1] / B, b / B], [l[1] / B, b / B], col); };
      for (const h of holes.filter((q) => q[1] < b - 1e-4 && q[3] > a + 1e-4).sort((p, q) => p[0] - q[0])) { piece([h[0], h[0]]); l = [h[2], h[2]]; } piece([s1 - inn(a), s1 - inn(b)]); }
  }
  // one window: [s of its middle, sill, width, height]
  sash(gbs, [s, y, w, h, k = 10], o = 0) { // k: unit near by, 10 small panes, 12 two lights and a cross bar, 13 small panes in pale bars
    const [x0, r0, x1, r1] = openRect(10), bw = w / (x1 - x0), fh = h / (r1 - r0), a = s - w / 2, c = this.xy(a - x0 * bw, o), g = gbs.walls[8], by = gbs.base, y0 = y - r0 * fh, m = this.xy(a - x0 * bw + bw / 2, o);
    g.frame([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); g.quad(this.P(a, o, y), this.P(a + w, o, y), this.P(a + w, o, y + h), this.P(a, o, y + h), [x0, r0], [x1, r0], [x1, r1], [x0, r1], [1, 1, 1]);
    g.frame([c[0], by + y0, -c[1], bw, this.d[0], -this.d[1], 0, fh, -1e4, 1e4]);
    gbs.cells?.push({ k, x: c[0], y: by + y0, z: -c[1], dx: this.d[0], dz: -this.d[1], sx: bw / CELL[10][0], sy: fh / CELL[10][1], cx: m[0], cy: by + y0 + fh / 2, cz: -m[1] });
  }
}
export const rect = ([s, y, w, h]) => [s - w / 2, y, s + w / 2, y + h];

// plan: { win: [[s, sill, width, height], ...], holes: [[s0, y0, s1, y1], ...], belt: [y0, y1], or belts: several }. gaps: portals of extras/doors.js, as buildFitted lists them
export function sashWall(gbs, tint, p0, p1, y0, y1, plan, gaps = [], stone = LIME) {
  const F = new Face(p0, p1), win = plan.win.filter((w) => !gaps.some((g) => w[0] + w[2] / 2 > g[0] - 0.1 && w[0] - w[2] / 2 < g[1] + 0.1 && w[1] < g[5] + 0.2)), holes = plan.holes || [];
  F.pierce(gbs.plain, 0, F.L, y0, y1, [...win.map(rect), ...holes], 0, tint, true); for (const w of win) F.sash(gbs, w);
  for (const belt of plan.belts || [plan.belt]) if (belt && y0 < belt[0]) { let s = 0; const cut = [...[...holes, ...(plan.belts ? win.map(rect) : [])].filter((h) => h[1] < belt[1] && h[3] > belt[0]).map((h) => [h[0], h[2]]), ...gaps.filter((g) => belt[1] > g[4] && belt[0] < g[5]).map((g) => [g[2] - g[3], g[2] + g[3]]), ...doorHoles(F.p, F.d, F.n, 0, null, F.L).filter((h) => h[1] < belt[1] && h[3] > belt[0] && h[2] > 0 && h[0] < F.L /* a door of another hall may stand in the same line */).map((h) => [h[0], h[2]])].sort((a, b) => a[0] - b[0]);
    for (const [a, b] of [...cut, [F.L, F.L]]) { if (Math.min(a, F.L) - s > 0.05) F.box(gbs.trim, s, Math.min(a, F.L), 0, 0.055, ...belt, stone); s = Math.max(s, b); } }
  return F;
}

// Parts too thin to see from afar (under 14 cm) go into the builder drawn within 120 m only, as signature/east.js does
export function lean(gbs, least = 0.14) {
  const T = gbs.trim, D = gbs.detail; if (!D) return gbs; const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const thin = (a, b, c, e) => { const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [e[0] - b[0], e[1] - b[1], e[2] - b[2]], A = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; return A / Math.max(d(a, b), d(b, c), d(c, e), d(e, a)) < least; };
  return { ...gbs, fine: gbs.fine || T, trim: { quad: (...q) => (thin(...q) ? D : T).quad(...q), face: (...q) => (thin(...q) ? D : T).face(...q), tri: (...q) => T.tri(...q) } };
}

// Flat-topped dormer: slate front and cheeks, a thin copper-edged roof, n sashes side by side. m: wing frame of buildFitted, l along the ridge, c across it (the front), top: of its roof at the front
export function flatDormer(gbs, m, slope, back, [, , l, c, wide, top, n = 1], rc, edge = COPPER, board = null) {
  const sd = Math.sign(c), rg = gbs.roofs.slate, h = wide / 2, y0 = slope(c), ctr = [m.x + m.u[0] * l + m.v[0] * c, m.y + m.u[1] * l + m.v[1] * c], F = Face.at(ctr, [-m.u[0] * sd, -m.u[1] * sd]), T = 4.6, rise = top + 0.22;
  const deep = (y) => -Math.max(0, Math.abs(c) - Math.abs(back(y))), w = Math.min(0.78, (wide - 0.3) / n - 0.08), sill = y0 + 0.2, high = top - 0.2 - sill, win = Array.from({ length: n }, (_, i) => [(i - (n - 1) / 2) * (w + 0.16), sill, w, high]);
  const quad = (a, b, c2, d, w1, h1) => (board ? gbs.trim.quad(a, b, c2, d, ...U, board) : rg.quad(a, b, c2, d, [0, 0], [w1 / T, 0], [w1 / T, h1 / T], [0, h1 / T], rc)), holes = win.map(rect), ys = [y0 - 0.25, sill, sill + high, top];
  for (let i = 0; i < 3; i++) { let s = -h; for (const q of [...(i === 1 ? holes : []), [h, 0, h, 0]]) { if (q[0] - s > 0.01) quad(F.P(s, 0, ys[i]), F.P(q[0], 0, ys[i]), F.P(q[0], 0, ys[i + 1]), F.P(s, 0, ys[i + 1]), q[0] - s, ys[i + 1] - ys[i]); s = q[2]; } }
  for (const q of win) F.sash(gbs, q);
  for (const e of [-1, 1]) { const A = F.P(e * h, 0, y0 - 0.25), C = F.P(e * h, 0, top), D = F.P(e * h, deep(rise), rise), E = F.P(e * h, deep(y0 - 0.25) , y0 - 0.25), L = -deep(rise) / T, q = [A, E, D, C], uv = [[0, 0], [0, 0], [L, (rise - y0) / T], [0, (top - y0) / T]]; if (e < 0) { q.reverse(); uv.reverse(); } rg.quad(...q, ...uv, rc); }
  const g = gbs.trim, o = 0.14, a = [F.P(-h - o, o, top), F.P(h + o, o, top), F.P(h + o, deep(rise), rise), F.P(-h - o, deep(rise), rise)], up = a.map(([x, y, z]) => [x, y + 0.09, z]);
  g.quad(...up, ...U, [0.15, 0.145, 0.155]); g.quad(a[0], a[1], up[1], up[0], ...U, edge); g.quad(a[1], a[2], up[2], up[1], ...U, edge); g.quad(a[3], a[0], up[0], up[3], ...U, edge); g.quad(a[3], a[2], a[1], a[0], ...U, DARK);
}

// A bay of the wall that runs up through the eave into a coped gable: brick from y0, its windows, slate cheeks and roof back to the slope of the roof behind (k: rise of that roof per metre, E: height at which it leaves the wall)
export function gableBay(gbs, F, s, half, o, y0, E, te, top, k, win, tint, rc, edge = LIME) {
  const G = Face.at(F.xy(s, o), F.d), rg = gbs.roofs.slate, T = 4.6, d = (y) => -o - Math.max(0, (y - E) / k); G.gable(gbs.plain, -half, half, y0, te, top, win.map(rect), tint); for (const q of win) G.sash(gbs, q);
  for (const e of [-1, 1]) {
    const q = [G.P(e * half, 0, y0), G.P(e * half, -o, y0), G.P(e * half, -o, E), G.P(e * half, 0, E)], uv = [[0, y0 / B], [o / B, y0 / B], [o / B, E / B], [0, E / B]]; if (e < 0) { q.reverse(); uv.reverse(); } gbs.plain.quad(...q, ...uv, tint);
    const c = [G.P(e * half, 0, E), G.P(e * half, d(E), E), G.P(e * half, d(te), te), G.P(e * half, 0, te)], w = [[0, 0], [o / T, 0], [-d(te) / T, (te - E) / T], [0, (te - E) / T]]; if (e < 0) { c.reverse(); w.reverse(); } rg.quad(...c, ...w, rc);
    const l = Math.hypot(half, top - te) / T, r = [G.P(e * half, -0.02, te), G.P(e * half, d(te), te), G.P(0, d(top), top), G.P(0, -0.02, top)], x = [[0, 0], [-d(te) / T, 0], [-d(top) / T, l], [0, l]]; if (e < 0) { r.reverse(); x.reverse(); } rg.quad(...r, ...x, rc);
    // coping with a kneeler
    const g = gbs.trim, A = (u, y) => G.P(e * (half + 0.04), u, te - 0.04 + y), C = (u, y) => G.P(0, u, top + y); for (const p of [[A(0.07, 0), C(0.07, 0), C(0.07, 0.15), A(0.07, 0.15)], [A(0.07, 0.15), C(0.07, 0.15), C(-0.28, 0.15), A(-0.28, 0.15)]]) g.quad(...(e > 0 ? p.reverse() : p), ...U, edge);
    G.box(g, ...[e * (half - 0.2), e * (half + 0.12)].sort((m, n) => m - n), -0.28, 0.09, te - 0.22, te + 0.1, edge);
  }
}

// a robed figure on its feet at y, h high, of the same stone; n sides. A shape of our own: robe, sleeves, head, near by only
export function robed(gb, F, s, o, y, h, col, n = 8) {
  const R = [[0, 0.17], [0.03, 0.175], [0.3, 0.14], [0.55, 0.15], [0.74, 0.165], [0.8, 0.14], [0.84, 0.055], [0.87, 0.075], [0.93, 0.085], [0.98, 0.06], [1, 0.01]], at = (i, j) => { const a = j / n * Math.PI * 2; return F.P(s + Math.cos(a) * R[i][1] * h * 0.95, o + Math.sin(a) * R[i][1] * h * 0.72, y + R[i][0] * h); };
  for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < n; j++) gb.quad(at(i, j + 1), at(i, j), at(i + 1, j), at(i + 1, j + 1), ...U, col.map((v) => v * (0.86 + 0.14 * ((i * 3 + j) % 2))));
  for (const e of [-1, 1]) F.box(gb, ...[s + e * h * 0.03, s + e * h * 0.13].sort((p, q) => p - q), o + h * 0.05, o + h * 0.15, y + h * 0.56, y + h * 0.63, col);
}

// one wall where two wings of the same height stand in one line, so that a window can lie across the joint
export function joinWalls(b, eave) {
  const flat = (w) => w[4] <= 0 && w[5] === eave && !w[6], len = (w) => Math.hypot(w[2] - w[0], w[3] - w[1]);
  for (let go = true; go;) { go = false; for (const p of b.w) { const q = flat(p) && b.w.find((r) => r !== p && flat(r) && Math.hypot(p[2] - r[0], p[3] - r[1]) < 0.12 && Math.abs((p[2] - p[0]) * (r[3] - r[1]) - (p[3] - p[1]) * (r[2] - r[0])) < 0.02 * len(p) * len(r)); if (q) { p[2] = q[2]; p[3] = q[3]; b.w.splice(b.w.indexOf(q), 1); go = true; break; } } }
}
