// Parts from which the halls of the east campus are drawn: a wall as a plane with holes, windows, gables, towers, doorways. All goes into the shared builders
import { W, GeoBuilder } from '../geo.js';
import { OPENINGS, doorHoles } from './openings.js';
import { TER, baseOf } from '../terrain.js';
import { leaf, lobby, sill } from './hardware.js';

export const LIME = [0.52, 0.475, 0.39], LIME_D = [0.42, 0.385, 0.32], U = [[0, 0], [1, 0], [1, 1], [0, 1]], B = 1.6, shade = (c, k) => c.map((v) => v * k);
export const turn = (ax) => { const c = Math.cos(ax), s = Math.sin(ax); return (u, v) => [u * c - v * s, u * s + v * c]; }, back = (ax) => turn(-ax);

// The plane of a wall from p to q, outside on the right hand: s along it, o outwards, y up. Everything drawn on it goes into the shared builders
const EL = [1, 0, 0, 0, 1], ER = [0, 1, 0, 0, 1], EB = [0, 0, 1, 0, 1], ET = [0, 0, 0, 1, 1], EJ = [1, 1, 0, 0, 1], EA = [1, 1, 1, 1, 1]; // which edges of a piece stand free and catch the light, see GeoBuilder.face
export class Face {
  constructor(p, q) { const L = this.L = Math.hypot(q[0] - p[0], q[1] - p[1]); this.p = p; this.d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; this.n = [this.d[1], -this.d[0]]; }
  xy(s, o = 0) { return [this.p[0] + this.d[0] * s + this.n[0] * o, this.p[1] + this.d[1] * s + this.n[1] * o]; }
  P(s, o, y) { return W(this.xy(s, o), y); }
  flat(gb, s0, s1, y0, y1, o, col, brick, fl) { if (fl) gb.face(this.P(s0, o, y0), this.P(s1, o, y0), this.P(s1, o, y1), this.P(s0, o, y1), col, fl); else gb.quad(this.P(s0, o, y0), this.P(s1, o, y0), this.P(s1, o, y1), this.P(s0, o, y1), ...(brick ? [[s0 / B, y0 / B], [s1 / B, y0 / B], [s1 / B, y1 / B], [s0 / B, y1 / B]] : U), col); }
  // a box standing out from the wall: front, ends, top, and the underside unless it stands on the ground
  box(gb, s0, s1, o0, o1, y0, y1, col, brick, under = !brick) {
    const q = (s, o, y) => this.P(s, o, y), f = (a, b, c, d, w, k = col) => (brick ? gb.quad(a, b, c, d, [0, y0 / B], [w / B, y0 / B], [w / B, y1 / B], [0, y1 / B], k) : gb.face(a, b, c, d, k));
    f(q(s0, o1, y0), q(s1, o1, y0), q(s1, o1, y1), q(s0, o1, y1), s1 - s0); f(q(s1, o1, y0), q(s1, o0, y0), q(s1, o0, y1), q(s1, o1, y1), o1 - o0); f(q(s0, o0, y0), q(s0, o1, y0), q(s0, o1, y1), q(s0, o0, y1), o1 - o0);
    f(q(s0, o1, y1), q(s1, o1, y1), q(s1, o0, y1), q(s0, o0, y1), s1 - s0); if (under) f(q(s0, o0, y0), q(s1, o0, y0), q(s1, o1, y0), q(s0, o1, y0), s1 - s0, shade(col, 0.8));
  }
  // a wall with holes in it: { a, b, y0, y1, r: rise of an arched head above y1 }
  wall(gb, s0, s1, y0, y1, holes, o, col, brick) {
    if (OPENINGS.length) for (const [a, lo, b, hi] of doorHoles(this.p, this.d, this.n, o, null, this.L)) if (!holes.some((h) => h.a < a + 0.3 && h.b > b - 0.3 && h.y1 > hi - 0.6)) holes = [...holes, { a, b, y0: Math.max(lo, y0), y1: hi }];
    const top = (h) => h.y1 + (h.r || 0), ys = [...new Set([y0, y1, ...holes.flatMap((h) => [h.y0, top(h)])].filter((y) => y >= y0 && y <= y1))].sort((a, b) => a - b);
    for (let i = 0; i + 1 < ys.length; i++) { const a = ys[i], b = ys[i + 1]; let s = s0; for (const h of holes.filter((h) => h.y0 < b - 1e-4 && top(h) > a + 1e-4).sort((p, q) => p.a - q.a)) { if (h.a > s + 1e-4) this.flat(gb, s, h.a, a, b, o, col, brick); s = Math.max(s, h.b); } if (s < s1 - 1e-4) this.flat(gb, s, s1, a, b, o, col, brick); }
    for (const h of holes) if (h.r) { const c = arc(h), t = top(h); for (let i = 0; i + 1 < c.length; i++) { const [p, q] = [c[i], c[i + 1]], v = [[p[0], p[1]], [q[0], q[1]], [q[0], t], [p[0], t]]; gb.quad(...v.map(([s, y]) => this.P(s, o, y)), ...v.map(([s, y]) => (brick ? [s / B, y / B] : [0, 0])), col); } }
  }
  // what fills a hole: reveal of depth z, glass, a frame of width t, bars at the shares nx of its width and heights ny
  fill(gbs, h, o, { z = 0.25, rev = LIME_D, gb = gbs.trim, frame = [0.05, 0.045, 0.04], t = 0.07, nx = [], ny = [], w = 0.05, sill = LIME, glass = [1, 1, 1], slim = false } = {}) { // slim: without the frame along the edges, for fronts seen from further off
    const c = h.r ? arc(h) : [[h.a, h.y1], [h.b, h.y1]], q = (a, b, d, e, k, g, fl) => (g !== gbs.plain && g.face) ? g.face(a, b, d, e, k, fl) : g.quad(a, b, d, e, ...(g === gbs.plain ? [[0, 0], [z / B, 0], [z / B, 1], [0, 1]] : U), k), i = o - z, P = (s, k, y) => this.P(s, k, y), G = gbs.glass || gbs.units;
    q(P(h.a, o, h.y0), P(h.a, i, h.y0), P(h.a, i, h.y1), P(h.a, o, h.y1), rev, gb, EL); q(P(h.b, i, h.y0), P(h.b, o, h.y0), P(h.b, o, h.y1), P(h.b, i, h.y1), rev, gb, ER); q(P(h.a, o, h.y0), P(h.b, o, h.y0), P(h.b, i, h.y0), P(h.a, i, h.y0), rev, gb, EB);
    for (let k = 0; k + 1 < c.length; k++) { const [a, b] = [c[k], c[k + 1]]; q(P(a[0], i, a[1]), P(b[0], i, b[1]), P(b[0], o, b[1]), P(a[0], o, a[1]), rev, gb, ET); if (h.r) { { const v = [P(a[0], i, h.y1), P(b[0], i, h.y1), P(b[0], i, b[1]), P(a[0], i, a[1])], m = a[1] - h.y1 < 1e-6 ? 3 : b[1] - h.y1 < 1e-6 ? 2 : -1; if (m < 0) G.quad(...v, ...U, glass); else { v.splice(m, 1); G.tri(...v, ...U.slice(0, 3), glass); } } if (slim) continue; const k2 = (p) => { const m = (h.a + h.b) / 2, f = 1 - t * 2 / (h.b - h.a); return [m + (p[0] - m) * f, h.y1 + (p[1] - h.y1) * f]; }, e = k2(a), g = k2(b); gbs.trim.quad(P(e[0], i + 0.05, e[1]), P(g[0], i + 0.05, g[1]), P(b[0], i + 0.05, b[1]), P(a[0], i + 0.05, a[1]), ...U, frame); } }
    this.flat(G, h.a, h.b, h.y0, h.y1, i, glass); const T = gbs.trim, e = i + 0.05, head = (s) => (h.r ? at(h, s) : h.y1);
    if (!slim) { this.flat(T, h.a, h.a + t, h.y0, h.y1, e, frame); this.flat(T, h.b - t, h.b, h.y0, h.y1, e, frame); this.flat(T, h.a, h.b, h.y0, h.y0 + t * 1.3, e, frame); if (!h.r) this.flat(T, h.a, h.b, h.y1 - t, h.y1, e, frame); }
    for (const f of nx) { const s = h.a + (h.b - h.a) * f; this.flat(T, s - w / 2, s + w / 2, h.y0, head(s), e + 0.005, frame); } for (const y of ny) this.flat(T, h.a, h.b, y - w / 2, y + w / 2, e + 0.002, frame);
    if (sill) this.box(gbs.trim, h.a - 0.1, h.b + 0.1, o - 0.02, o + 0.07, h.y0 - 0.16, h.y0, sill);
  }
}
const tudor = (x) => 0.42 * (1 - Math.abs(x)) + 0.58 * Math.sqrt(Math.max(0, 1 - x * x)); // tu: a four-centred arch
export const arc = (h, n = h.n || 8) => { if (h.pt) return pointed(h, n); if (h.tu) { const m = (h.a + h.b) / 2, R = (h.b - h.a) / 2; return Array.from({ length: n + 1 }, (_, i) => { const x = -Math.cos(Math.PI * i / n); return [m + x * R, h.y1 + h.r * tudor(x)]; }); } const m = (h.a + h.b) / 2, R = (h.b - h.a) / 2; return Array.from({ length: n + 1 }, (_, i) => { const t = Math.PI * (1 - i / n); return [m + Math.cos(t) * R, h.y1 + Math.sin(t) * h.r]; }); };
export const at = (h, s) => { const x = (s - (h.a + h.b) / 2) / ((h.b - h.a) / 2); if (h.tu) return h.y1 + h.r * tudor(x); if (h.pt) { const R = (h.b - h.a) / 2, q = (R * R + h.r * h.r) / (2 * R), d = Math.abs(x) * R + q - R; return h.y1 + Math.sqrt(Math.max(0, q * q - d * d)); } return h.y1 + h.r * Math.sqrt(Math.max(0, 1 - x * x)); };

// a two-centred pointed arch of the rise h.r
const pointed = (h, n) => { const R = (h.b - h.a) / 2, m = (h.a + h.b) / 2, q = (R * R + h.r * h.r) / (2 * R), k = n / 2, half = Array.from({ length: k + 1 }, (_, i) => { const t = Math.atan2(h.r, q - R) * i / k; return [R - q + Math.cos(t) * q, h.y1 + Math.sin(t) * q]; }); return [...half.map(([x, y]) => [m - x, y]), ...half.slice(0, -1).reverse().map(([x, y]) => [m + x, y])]; };

// ---- parts of the newer halls: s along a face, m a middle, w a width, o how far out
export const STONE_FRAME = [0.44, 0.405, 0.335], DARK = [0.035, 0.035, 0.038];
const B1 = B, uvb = (s, y) => [s / B1, y / B1];
// a window with its limestone surround and mullions; n lights, transoms at the heights ny; r, pt: head
export const win = (m, w, y0, y1, k = {}) => ({ a: m - w / 2, b: m + w / 2, y0, y1, r: k.r || 0, pt: k.pt, tu: k.tu, k });
export function glaze(F, gbs, h, o) {
  const { n = 2, ny = [], frame = STONE_FRAME, t = 0.11, w = 0.12, z = 0.28, ring = 0.22, glass, col = LIME, flat = 0 } = h.k || {}; // flat: head stone without depth, for windows high up
  F.fill(gbs, h, o, { z, rev: LIME_D, frame, t, w, nx: Array.from({ length: n - 1 }, (_, i) => (i + 1) / n), ny: h.r ? [h.y1, ...ny] : ny, sill: h.y0 > 0.5 && !flat ? LIME : null, glass }); if (flat) F.flat(gbs.trim, h.a - 0.1, h.b + 0.1, h.y0 - 0.16, h.y0, o + 0.03, LIME);
  if (h.k?.lead && !gbs.lite) { const g = gbs.fine || gbs.trim, D = [0.05, 0.046, 0.042], e = o - z + 0.058, W = (h.b - h.a) / n; for (let i = 0; i < n; i++) { const c = h.a + W * (i + 0.5), a = c - W / 2 + w / 2, b = c + W / 2 - w / 2, m = Math.max(2, Math.round((h.y1 - h.y0) / 0.46)); F.flat(g, a, a + 0.045, h.y0, h.y1, e, D); F.flat(g, b - 0.045, b, h.y0, h.y1, e, D); if (W > 0.5) F.flat(g, c - 0.012, c + 0.012, h.y0, h.y1, e, D); for (let j = 1; j < m; j++) { const y = h.y0 + (h.y1 - h.y0) * j / m; F.flat(g, a, b, y - 0.012, y + 0.012, e, D); } } } // dark casements with thin bars, drawn from near only
  if (h.k?.lead && ring && !h.r && !gbs.lite) { const g = gbs.fine || gbs.trim, H = h.y1 - h.y0 + 0.16, m = Math.max(2, Math.round(H / 0.31)); for (let j = 0; j < m; j += 2) { const y = h.y0 - 0.16 + H * j / m, q = y + H / m; F.flat(g, h.a - ring - 0.11, h.a - ring, y, q, o + 0.022, col); F.flat(g, h.b + ring, h.b + ring + 0.11, y, q, o + 0.022, col); } } // every other block of the jambs runs into the brick (dillon-hall at residentiallife.nd.edu)
  if (!ring) return; const T = gbs.trim, e = o + 0.03; F.flat(T, h.a - ring, h.a, h.y0, h.y1, e, col, false, EJ); F.flat(T, h.b, h.b + ring, h.y0, h.y1, e, col, false, EJ); if (h.r) band(F, T, h, e, 0, ring, col); else if (flat) F.flat(T, h.a - ring, h.b + ring, h.y1, h.y1 + ring, e, col); else F.box(T, h.a - ring, h.b + ring, o, o + 0.05, h.y1, h.y1 + ring, col);
}
// a band of stone round an arched head, from d0 to d1 outside it
export function band(F, g, h, o, d0, d1, col, n = 12) { const c = [d0, d1].map((d) => { const R = (h.b - h.a) / 2; return arc({ ...h, a: h.a - d, b: h.b + d, r: h.pt ? h.r * (R + d) / R : h.r + d }, n); }); for (let i = 0; i < n; i++) g.face(F.P(c[0][i][0], o, c[0][i][1]), F.P(c[0][i + 1][0], o, c[0][i + 1][1]), F.P(c[1][i + 1][0], o, c[1][i + 1][1]), F.P(c[1][i][0], o, c[1][i][1]), col, [0, 0, 1, 1, 1]); }
// a block standing forward: front with windows, its two ends, a coping
export function block(F, gbs, s0, s1, o0, o1, y0, y1, holes, { stone, tint, cap = 0.2, merlon = false } = {}) {
  const g = stone ? gbs.trim : gbs.plain, col = stone ? stone : tint, br = !stone; F.wall(g, s0, s1, y0, y1, holes, o1, col, br); for (const h of holes) if (h.k) (h.k.lite ? lite : glaze)(F, gbs, h, o1);
  const end = (s, a, b) => g.quad(F.P(s, a, y0), F.P(s, b, y0), F.P(s, b, y1), F.P(s, a, y1), ...(br ? [uvb(0, y0), uvb(o1 - o0, y0), uvb(o1 - o0, y1), uvb(0, y1)] : U), col); end(s1, o1, o0); end(s0, o0, o1);
  if (cap) F.box(gbs.trim, s0 - 0.08, s1 + 0.08, o0, o1 + 0.1, y1, y1 + cap, LIME); if (merlon) merlons(F, gbs, s0, s1, o1, y1 + cap, tint);
}
export function merlons(F, gbs, s0, s1, o, y, tint, { w = 1.3, h = 0.55, d = 0.35, lip = 0.05 } = {}) { const L = s1 - s0, n = Math.max(2, Math.round((L + 0.8) / (w + 0.8))), p = (L - w) / (n - 1); for (let i = 0; i < n; i++) { const a = s0 + i * p; F.box(gbs.plain, a, a + w, o - d, o, y, y + h, tint, true, false); F.box(gbs.trim, a - lip, a + w + lip, o - d - lip, o + lip, y + h, y + h + 0.14, LIME); } }
// a tower or bay on any outline (building frame, counter-clockwise): wins(i, L) gives the windows of each side
export function prism(P, gbs, pts, y0, y1, { tint, stone, wins = () => [], merlon, cap = 0.22, courses = [], roof = true, skip = [] }) {
  const n = pts.length, c = pts.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]);
  pts.forEach((p, i) => { if (skip.includes(i)) return; const F = new Face(P(...p), P(...pts[(i + 1) % n])), hs = wins(i, F.L), g = stone ? gbs.trim : gbs.plain; F.wall(g, 0, F.L, y0, y1, hs, 0, stone || tint, !stone); for (const h of hs) if (h.k) (h.k.lite ? lite : glaze)(F, gbs, h, 0);
    for (const y of courses) F.box(gbs.trim, -0.03, F.L + 0.03, 0, 0.08, y, y + 0.2, LIME); if (cap) F.box(gbs.trim, -0.06, F.L + 0.06, -0.35, 0.12, y1, y1 + cap, LIME); if (merlon) merlons(F, gbs, 0, F.L, 0, y1 + cap, tint); });
  if (roof) { const y = y1 - 0.4, m = W(P(...c), y), g = gbs.roofs.flat; pts.forEach((p, i) => g.tri(W(P(...p), y), W(P(...pts[(i + 1) % n]), y), m, [p[0] / 4, p[1] / 4], [pts[(i + 1) % n][0] / 4, pts[(i + 1) % n][1] / 4], [c[0] / 4, c[1] / 4], [0.8, 0.8, 0.8])); }
}
export const octagon = (u, v, r, a0 = Math.PI / 8) => Array.from({ length: 8 }, (_, i) => [u + Math.cos(a0 + i * Math.PI / 4) * r, v + Math.sin(a0 + i * Math.PI / 4) * r]);
// an eight-sided corner turret with a small stone cap
export function turret(P, gbs, u, v, r, y0, y1, tint) {
  prism(P, gbs, octagon(u, v, r), y0, y1, { tint, roof: false, courses: [y1 - 1.8] }); const T = gbs.trim, rs = [[r * 1.08, y1 + 0.2], [r * 0.95, y1 + 0.55], [r * 0.55, y1 + 0.95], [0.08, y1 + 1.25], [0.05, y1 + 1.8]];
  for (let k = 0; k + 1 < rs.length; k++) { const a = octagon(u, v, rs[k][0]), b = octagon(u, v, rs[k + 1][0]); for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; T.quad(W(P(...a[i]), rs[k][1]), W(P(...a[j]), rs[k][1]), W(P(...b[j]), rs[k + 1][1]), W(P(...b[i]), rs[k + 1][1]), ...U, LIME_D); } }
}
// a gable standing forward by o1: front with its windows up to the eave, the triangle over it, stone coping; a cross or a slit in the triangle; back: how far its small roof runs into the slope
export function gable(F, gbs, s0, s1, o0, o1, y0, eave, peak, holes, tint, { cross: sign, slit, back = 0, stone, kneel = true, edge = LIME, thick = 0.3 } = {}) {
  block(F, gbs, s0, s1, o0, o1, y0, eave, holes, { tint, cap: 0, stone }); const m = (s0 + s1) / 2, g = stone ? gbs.trim : gbs.plain, col = stone || tint, T = gbs.trim;
  g.tri(F.P(s0, o1, eave), F.P(s1, o1, eave), F.P(m, o1, peak), uvb(s0, eave), uvb(s1, eave), uvb(m, peak), col); g.tri(F.P(s1, o1 - 0.4, eave), F.P(s0, o1 - 0.4, eave), F.P(m, o1 - 0.4, peak), uvb(s0, eave), uvb(s1, eave), uvb(m, peak), col);
  for (const [a, k] of [[s0, 1], [s1, -1]]) { const t = thick, q = (s, o, y) => F.P(s, o, y), v = [[a - k * 0.12, eave - 0.05], [m, peak]], L = [q(v[0][0], o1 + 0.12, v[0][1]), q(m, o1 + 0.12, peak), q(m, o1 + 0.12, peak + t), q(v[0][0], o1 + 0.12, v[0][1] + t)], top = [q(v[0][0], o1 + 0.12, v[0][1] + t), q(m, o1 + 0.12, peak + t), q(m, o1 - 0.45, peak + t), q(v[0][0], o1 - 0.45, v[0][1] + t)], bot = [q(v[0][0], o1 - 0.45, v[0][1] + t), q(m, o1 - 0.45, peak + t), q(m, o1 - 0.45, peak - 0.05), q(v[0][0], o1 - 0.45, v[0][1] - 0.05)]; for (const f of [L, top, bot]) T.quad(...(k > 0 ? f : [f[1], f[0], f[3], f[2]]), ...U, edge); if (kneel) F.box(T, Math.min(a - k * 0.18, a + k * 0.55), Math.max(a - k * 0.18, a + k * 0.55), o1 - 0.45, o1 + 0.14, eave - 0.45, eave + 0.2, LIME); }
  if (back) { const rg = gbs.roofs.slate, w = Math.hypot((s1 - s0) / 2, peak - eave) / 4.6, l = back / 4.6, C = [0.95, 0.96, 0.98]; rg.quad(F.P(s1, o1 - 0.4, eave), F.P(s1, o1 - back, eave), F.P(m, o1 - back, peak), F.P(m, o1 - 0.4, peak), [0, 0], [l, 0], [l, w], [0, w], C); rg.quad(F.P(s0, o1 - back, eave), F.P(s0, o1 - 0.4, eave), F.P(m, o1 - 0.4, peak), F.P(m, o1 - back, peak), [0, 0], [l, 0], [l, w], [0, w], C); }
  const y = eave + (peak - eave) * 0.42; if (sign) cross(F, gbs, m, y, sign, o1);
  if (slit) pane(F, gbs, m, slit[0], y - slit[1] / 2, y + slit[1] / 2, o1, slit[2] || 1);
}
// a small window laid on the wall: stone, glass, mullions (for gables, where no hole is cut)
export function pane(F, gbs, m, w, y0, y1, o, n = 1) { const T = gbs.trim, G = gbs.glass || gbs.units; F.box(T, m - w / 2 - 0.16, m + w / 2 + 0.16, o, o + 0.04, y0 - 0.16, y1 + 0.16, LIME); F.flat(G, m - w / 2, m + w / 2, y0, y1, o + 0.05, [1, 1, 1]); for (let i = 1; i < n; i++) { const s = m - w / 2 + w * i / n; F.flat(T, s - 0.04, s + 0.04, y0, y1, o + 0.06, STONE_FRAME); }
  for (let i = 0; i < n; i++) { const a = m - w / 2 + w * i / n + (i ? 0.04 : 0), c = m - w / 2 + w * (i + 1) / n - (i < n - 1 ? 0.04 : 0), D = [0.05, 0.046, 0.042], b = (p, q, r, s) => F.flat(T, p, q, r, s, o + 0.055, D); b(a, a + 0.05, y0, y1); b(c - 0.05, c, y0, y1); b(a, c, y0, y0 + 0.05); b(a, c, y1 - 0.05, y1); if (c - a > 0.45) b((a + c) / 2 - 0.014, (a + c) / 2 + 0.014, y0, y1); if (y1 - y0 > 1) for (const f of [1 / 3, 2 / 3]) b(a, c, y0 + (y1 - y0) * f - 0.014, y0 + (y1 - y0) * f + 0.014); } } // dark casements with thin bars
// a pointed stone doorway: deep reveal, oak doors, a traceried light in the head
export function portal(F, gbs, m, w, o, { spring = 2.7, rise = w * 0.75, deep = 0.9, ring = 0.55, y0 = 0, oak = [0.17, 0.075, 0.035], head = 2.35, bead = true, board = false, opening = null } = {}) { // board: the head closed with oak boards instead of glass
  const T = gbs.trim, h = { a: m - w / 2, b: m + w / 2, y0, y1: spring, r: rise, pt: true }, i = o - deep, G = gbs.glass || gbs.units, c = arc(h, 12);
  T.quad(F.P(h.a, o, y0), F.P(h.a, i, y0), F.P(h.a, i, spring), F.P(h.a, o, spring), ...U, LIME_D); T.quad(F.P(h.b, i, y0), F.P(h.b, o, y0), F.P(h.b, o, spring), F.P(h.b, i, spring), ...U, LIME_D);
  for (let k = 0; k < 12; k++) { const [a, b] = [c[k], c[k + 1]]; T.quad(F.P(a[0], i, a[1]), F.P(b[0], i, b[1]), F.P(b[0], o, b[1]), F.P(a[0], o, a[1]), ...U, LIME_D); const l = board ? spring : Math.max(spring, y0 + head); /* no glass over leaves that rise into the arch */ if (Math.max(a[1], b[1]) > l) (board ? T : G).quad(F.P(a[0], i, l), F.P(b[0], i, l), F.P(b[0], i, Math.max(l, b[1])), F.P(a[0], i, Math.max(l, a[1])), ...U, board ? oak : [1, 1, 1]); }
  if (board) { F.flat(T, h.a, h.b, y0 + head, spring, i, oak); const n = Math.round(w / 0.17), D = shade(oak, 0.5), N = gbs.fine || T; for (let k = 1; k < n; k++) { const s = h.a + w * k / n; F.flat(N, s - 0.006, s + 0.006, y0 + head, at(h, s), i + 0.008, D); } } else if (spring > y0 + head) lobby(F, gbs, h.a, h.b, y0 + head, spring, i, y0); if (!opening) F.flat(T, h.a, h.b, y0, y0 + head, i, oak); F.box(T, h.a, h.b, i, i + (board ? 0.05 : 0.1), y0 + head, y0 + head + (board ? 0.09 : 0.14), board ? shade(oak, 0.7) : LIME_D); if (!board && spring > y0 + head - 0.02) F.box(T, h.a, h.b, i, i + 0.08, spring - 0.05, spring + 0.07, LIME_D); // where the arch springs below the door's head this bar would lie across the leaves
  const N = Math.max(2, Math.round(w / 1.05)); if (opening) opening.parts = looseLeaves(F, gbs, h, N, y0, head, i, oak, bead); else for (let k = 0; k <= N; k++) { const s = h.a + w * k / N; F.flat(T, s - 0.05, s + 0.05, y0, y0 + head, i + 0.03, shade(oak, 0.45)); if (k && k < N && !board) F.flat(T, s - 0.045, s + 0.045, y0 + head, at(h, s), i + 0.06, STONE_FRAME); if (k < N) { const e = s + w / N; lobby(F, gbs, s + 0.24, e - 0.24, y0 + 1.05, y0 + 2.05, i + 0.02, y0); F.flat(T, s + 0.2, e - 0.2, y0 + 0.2, y0 + 0.85, i + 0.02, shade(oak, 1.3)); } }
  T.quad(F.P(h.a, i, y0), F.P(h.a, o, y0), F.P(h.b, o, y0), F.P(h.b, i, y0), ...U, LIME_D); // threshold
  if (!opening) for (let k = 0; k < N; k++) { const s = h.a + w * k / N, e = s + w / N, c = shade(oak, 0.7); leaf(F, gbs, s + 0.03, e - 0.03, y0, y0 + head, i + 0.01, k % 2 ? -1 : 1, bead ? { pane: [s + 0.24, e - 0.24, y0 + 1.05, y0 + 2.05], panel: [s + 0.2, e - 0.2, y0 + 0.2, y0 + 0.85], bead: c, plate: null } : { plate: null }); } sill(F, gbs, h.a, h.b, y0, i, deep);
  F.flat(T, h.a - ring, h.a, y0 - 1, spring, o + 0.05, LIME); F.flat(T, h.b, h.b + ring, y0 - 1, spring, o + 0.05, LIME); band(F, T, h, o + 0.05, 0, ring, LIME); band(F, T, h, o + 0.12, ring - 0.14, ring, LIME); return h;
}
// the same leaves each in builders of its own, with a back and edges, for a door that opens (src/extras/doors/opening.js)
function looseLeaves(F, gbs, h, N, y0, head, i, oak, bead) {
  return Array.from({ length: N }, (_, k) => { const T = new GeoBuilder(true), G = { ...gbs, trim: T, fine: T, glass: new GeoBuilder() }, w = (h.b - h.a) / N, s = h.a + w * k, e = s + w, c = shade(oak, 0.7), D = shade(oak, 0.45), d = 0.045, y1 = y0 + head, pane = [s + 0.24, e - 0.24, y0 + 1.05, y0 + 2.05], panel = [s + 0.2, e - 0.2, y0 + 0.2, y0 + 0.85];
    const round = (o, c, turned) => { for (const [a, b, p, q] of [[s, e, y0, pane[2]], [s, e, pane[3], y1], [s, pane[0], pane[2], pane[3]], [pane[1], e, pane[2], pane[3]]]) F.flat(T, turned ? b : a, turned ? a : b, p, q, o, c); }; // the pane is an opening: from within one looks out through it
    round(i, oak); F.flat(T, s, s + 0.05, y0, y1, i + 0.03, D); F.flat(T, e - 0.05, e, y0, y1, i + 0.03, D); lobby(F, G, ...pane, i + 0.02, y0); F.flat(T, ...panel, i + 0.02, shade(oak, 1.3)); leaf(F, G, s + 0.03, e - 0.03, y0, y1, i + 0.01, k % 2 ? -1 : 1, bead ? { pane, panel, bead: c, plate: null } : { plate: null });
    round(i - d, oak, true); F.flat(T, panel[1], panel[0], panel[2], panel[3], i - d - 0.004, shade(oak, 0.8)); for (const [a, b] of [[pane[0], pane[2]], [pane[1], pane[2]]]) T.quad(F.P(a, i - d, b), F.P(a, i + 0.02, b), F.P(a, i + 0.02, pane[3]), F.P(a, i - d, pane[3]), ...U, D); for (const y of [pane[2], pane[3]]) T.quad(F.P(pane[0], i - d, y), F.P(pane[1], i - d, y), F.P(pane[1], i + 0.02, y), F.P(pane[0], i + 0.02, y), ...U, D); const x = k % 2 ? s + 0.1 : e - 0.1; F.flat(T, x + 0.04, x - 0.04, y0 + 0.9, y0 + 1.25, i - d - 0.006, [0.30, 0.205, 0.085]);
    for (const [p, a, b] of [[s, i - d, i + 0.03], [e, i + 0.03, i - d]]) T.quad(F.P(p, a, y0), F.P(p, b, y0), F.P(p, b, y1), F.P(p, a, y1), ...U, D); return { trim: T, glass: G.glass }; });
}
// a stone panel with rows of mullioned windows laid on a wall
export function stoneBay(F, gbs, m, w, y0, y1, rows, n, o = 0) {
  const T = gbs.trim, G = gbs.glass || gbs.units; F.box(T, m - w / 2, m + w / 2, o - 0.05, o + 0.16, y0, y1, LIME);
  const x0 = m - w / 2 + 0.3, l = (w - 0.6) / n, D = [0.06, 0.055, 0.05], M = gbs.fine || T;
  for (const [a, b] of rows) { F.flat(G, x0, m + w / 2 - 0.3, a, b, o + 0.165, [1, 1, 1]);
    for (let i = 0; i <= n; i++) { const s = x0 + l * i, e = i === 0 ? [0.12, 0] : i === n ? [0, 0.12] : [0.07, 0.07]; F.box(T, s - e[0], s + e[1], o + 0.16, o + 0.25, a, b, LIME); } F.box(T, x0 - 0.12, m + w / 2 - 0.18, o + 0.16, o + 0.27, b, b + 0.12, LIME); // jambs, mullions and head stand before the glass
    for (let i = 0; i < n; i++) { const p = x0 + l * i + (i ? 0.07 : 0), q = x0 + l * (i + 1) - (i < n - 1 ? 0.07 : 0), z = o + 0.18, f = 0.045; F.flat(M, p, p + f, a, b, z, D); F.flat(M, q - f, q, a, b, z, D); F.flat(M, p, q, a, a + f, z, D); F.flat(M, p, q, b - f, b, z, D); if (b - a > 2) F.flat(M, p, q, a + (b - a) * 0.7 - 0.025, a + (b - a) * 0.7 + 0.025, z, D); } // a dark metal frame to each light; the cross bar of tall lights is assumed
    F.box(T, m - w / 2 + 0.1, m + w / 2 - 0.1, o, o + 0.3, a - 0.16, a, LIME); }
}
// a bay of stone standing forward on canted sides, from the first floor up: rows of n lights set back in it, panels of yellow stone above and below them, a moulded foot, a sloping head
const OCHRE = [0.57, 0.455, 0.29];
export function oriel(F, gbs, m, w, y0, y1, rows, n, o = 0, { deep = 0.5, cant = 0.42 } = {}) {
  const T = gbs.trim, G = gbs.glass || gbs.units, e = o + deep, a = m - w / 2, b = m + w / 2, p = a + cant, q = b - cant, l = (q - p - 0.3) / n, k = 0.075, z = e - 0.13, L = Array.from({ length: n }, (_, i) => [p + 0.15 + l * i + k, p + 0.15 + l * (i + 1) - k]), M = gbs.detail || T;
  F.wall(T, p, q, y0, y1, rows.flatMap(([y, h]) => L.map(([s, t]) => ({ a: s, b: t, y0: y, y1: h }))), e, LIME);
  T.quad(F.P(a, o, y0), F.P(p, e, y0), F.P(p, e, y1), F.P(a, o, y1), ...U, LIME); T.quad(F.P(q, e, y0), F.P(b, o, y0), F.P(b, o, y1), F.P(q, e, y1), ...U, LIME);
  for (const [y, h] of rows) { F.flat(G, p + 0.1, q - 0.1, y, h, z, [1, 1, 1]); for (const [s, t] of L) { M.quad(F.P(s, e, y), F.P(s, z, y), F.P(s, z, h), F.P(s, e, h), ...U, LIME_D); M.quad(F.P(t, z, y), F.P(t, e, y), F.P(t, e, h), F.P(t, z, h), ...U, LIME_D); const c = (s + t) / 2, f = [0.07, 0.075, 0.065]; F.flat(M, c - 0.02, c + 0.02, y, h, z + 0.02, f); F.flat(M, s, t, y + (h - y) * 0.68 - 0.03, y + (h - y) * 0.68 + 0.03, z + 0.02, f); } M.quad(F.P(p, e, y), F.P(q, e, y), F.P(q, z, y), F.P(p, z, y), ...U, LIME); M.quad(F.P(p, z, h), F.P(q, z, h), F.P(q, e, h), F.P(p, e, h), ...U, LIME_D); }
  const ys = [y0, ...rows.flat(), y1]; for (let i = 0; i < ys.length; i += 2) { const s = ys[i] + 0.2, t = ys[i + 1] - 0.2; if (t - s > 0.12) for (const [c, d] of L) F.flat(T, c + 0.03, d - 0.03, s, t, e + 0.02, OCHRE); }
  const ring = (d, y, h, c) => { const P = [[a - d, o], [p - d * 0.5, e + d], [q + d * 0.5, e + d], [b + d, o]]; for (let i = 0; i < 3; i++) { const [u, v] = [P[i], P[i + 1]]; T.quad(F.P(u[0], u[1], y), F.P(v[0], v[1], y), F.P(v[0], v[1], h), F.P(u[0], u[1], h), ...U, c); } return P; };
  const lid = (P, y, dn) => { const v = P.map(([s, k2]) => F.P(s, k2, y)); T.quad(...(dn ? v.reverse() : v), ...U, dn ? LIME_D : LIME); }; lid(ring(0.1, y1 - 0.02, y1 + 0.16, LIME), y1 + 0.16); lid(ring(0.12, y0 - 0.1, y0 + 0.08, LIME), y0 + 0.08); lid(ring(-0.08, y0 - 0.34, y0 - 0.1, LIME_D), y0 - 0.34, true);
}
// a stone cross laid on a gable
export function cross(F, gbs, m, y, h, o) { const T = gbs.trim; F.box(T, m - 0.09 * h, m + 0.09 * h, o, o + 0.08, y - 0.85 * h, y + 0.65 * h, LIME); F.box(T, m - 0.42 * h, m + 0.42 * h, o, o + 0.075, y + 0.08 * h, y + 0.26 * h, LIME); }

// ---- lighter parts for long fronts and great windows
// a window in a hole of the wall with only what the eye needs: reveal, glass, n lights, bars at the heights ny, a flat stone surround, a sill. k as for win(); room: height of the floor behind it, for glass one sees into
export function lite(F, gbs, h, o = 0) {
  const { n = 2, ny = [], ring = 0.2, frame = STONE_FRAME, z = 0.2, col = LIME, glass = [1, 1, 1], slim, room } = h.k || {}, T = gbs.trim, D = gbs.detail || T, G = gbs.glass || gbs.units, i = o - z, P = (s, k, y) => F.P(s, k, y), top = (s) => (h.r ? at(h, s) : h.y1);
  D.face(P(h.a, o, h.y0), P(h.a, i, h.y0), P(h.a, i, h.y1), P(h.a, o, h.y1), LIME_D, EL); D.face(P(h.b, i, h.y0), P(h.b, o, h.y0), P(h.b, o, h.y1), P(h.b, i, h.y1), LIME_D, ER); D.face(P(h.a, i, h.y0), P(h.a, o, h.y0), P(h.b, o, h.y0), P(h.b, i, h.y0), LIME_D, ER);
  if (room != null) lobby(F, gbs, h.a, h.b, h.y0, h.y1, i, room, true); else F.flat(G, h.a, h.b, h.y0, h.y1, i, glass); if (h.r) { const N = 6, c = arc(h, N); for (let k = 0; k < N; k++) { const [a, b] = [c[k], c[k + 1]]; D.face(P(a[0], i, a[1]), P(b[0], i, b[1]), P(b[0], o, b[1]), P(a[0], o, a[1]), LIME_D, ET); G.quad(P(a[0], i, h.y1), P(b[0], i, h.y1), P(b[0], i, b[1]), P(a[0], i, a[1]), ...U, glass); } } else D.face(P(h.a, o, h.y1), P(h.a, i, h.y1), P(h.b, i, h.y1), P(h.b, o, h.y1), LIME_D, EL);
  for (let k = slim ? 1 : 0; k <= (slim ? n - 1 : n); k++) { const e = k === 0 || k === n, s = h.a + (h.b - h.a) * k / n + (k === 0 ? 0.04 : k === n ? -0.04 : 0); F.flat(D, s - 0.05, s + 0.05, h.y0, e ? h.y1 : top(s), i + 0.04, frame); } for (const y of slim ? ny : [h.y0 + 0.05, ...(h.r ? [] : [h.y1 - 0.05]), ...ny]) F.flat(D, h.a, h.b, y - 0.045, y + 0.045, i + 0.045, frame);
  if (!ring) return; const e = o + 0.035; F.flat(T, h.a - ring, h.a, h.y0, h.y1, e, col, false, EJ); F.flat(T, h.b, h.b + ring, h.y0, h.y1, e, col, false, EJ); if (h.r) band(F, T, h, e, 0, ring, col, 6); else F.flat(T, h.a - ring, h.b + ring, h.y1, h.y1 + ring, e, col, false, EA);
  if (h.y0 > 0.3) { F.flat(T, h.a - ring, h.b + ring, h.y0 - 0.17, h.y0, o + 0.08, col, false, EA); D.face(P(h.a - ring, o + 0.08, h.y0), P(h.b + ring, o + 0.08, h.y0), P(h.b + ring, i, h.y0 + 0.01), P(h.a - ring, i, h.y0 + 0.01), col, [1, 1, 1, 0, 1]); }
}
// a stretch of wall with such windows and the stone course at its foot
export function front(F, gbs, tint, s0, s1, y0, y1, wins, { o = 0, foot = y0 < 0, g = gbs.plain } = {}) { F.wall(g, s0, s1, y0, y1, wins, o, tint, true); for (const h of wins) if (h.k) lite(F, gbs, h, o); if (foot) F.box(gbs.trim, s0, s1, o, o + 0.08, 0.66, 0.8, LIME); }
// a great traceried window laid on the plane o (which may lie in a recess, or run up into a gable): glass, n lights, the mullions running on as arcs that cross in the head
export function laid(F, gbs, h, o, { n = 5, ny = [], frame = STONE_FRAME, w = 0.12, ring = 0.3, col = LIME, trace = true, glass = [1, 1, 1] } = {}) {
  const T = gbs.trim, G = gbs.glass || gbs.units, N = 10, c = arc(h, N), R = (h.b - h.a) / 2, q = h.pt ? (R * R + h.r * h.r) / (2 * R) : 0; F.flat(G, h.a, h.b, h.y0, h.y1, o, glass);
  for (let i = 0; i < N; i++) G.quad(F.P(c[i][0], o, h.y1), F.P(c[i + 1][0], o, h.y1), F.P(c[i + 1][0], o, c[i + 1][1]), F.P(c[i][0], o, c[i][1]), ...U, glass);
  for (let i = 1; i < n; i++) { const s = h.a + (h.b - h.a) * i / n; F.flat(T, s - w / 2, s + w / 2, h.y0, trace && h.pt ? h.y1 : at(h, s), o + 0.04, frame);
    if (trace && h.pt) for (const d of [-1, 1]) { let p = null; for (let j = 0; j <= 7; j++) { const t = j / 7 * Math.atan2(h.r, q - R), x = s + d * (q - Math.cos(t) * q), y = h.y1 + Math.sin(t) * q, inside = x > h.a && x < h.b && y < at(h, x); if (p && inside) { const v = [F.P(p[0] - w / 2, o + 0.05, p[1]), F.P(p[0] + w / 2, o + 0.05, p[1]), F.P(x + w / 2, o + 0.05, y), F.P(x - w / 2, o + 0.05, y)]; T.quad(...v, ...U, frame); } p = inside ? [x, y] : null; } } }
  for (const y of ny) F.flat(T, h.a, h.b, y - w / 2, y + w / 2, o + 0.045, frame); if (ring) { band(F, T, h, o + 0.07, -0.04, ring, col, N); F.flat(T, h.a - ring, h.a + 0.04, h.y0, h.y1, o + 0.07, col); F.flat(T, h.b - 0.04, h.b + ring, h.y0, h.y1, o + 0.07, col); }
}
// a deep pointed arch with doors at its foot and a great window over them; the wall needs the hole { a, b, y0, y1: spring, r, pt }. doors: [middle, width] each
export function greatArch(F, gbs, h, o, { deep = 1, ring = 0.7, sill = 3.3, n = 5, ny = [], doors = [], oak = [0.34, 0.13, 0.045], back = LIME_D, inset = 0.35, trace = true, bead = true } = {}) {
  const T = gbs.trim, G = gbs.glass || gbs.units, i = o - deep, c = arc(h, 12); T.quad(F.P(h.a, o, h.y0), F.P(h.a, i, h.y0), F.P(h.a, i, h.y1), F.P(h.a, o, h.y1), ...U, LIME); T.quad(F.P(h.b, i, h.y0), F.P(h.b, o, h.y0), F.P(h.b, o, h.y1), F.P(h.b, i, h.y1), ...U, LIME);
  for (let k = 0; k < 12; k++) { const [a, b] = [c[k], c[k + 1]]; T.quad(F.P(a[0], i, a[1]), F.P(b[0], i, b[1]), F.P(b[0], o, b[1]), F.P(a[0], o, a[1]), ...U, LIME); T.quad(F.P(a[0], i, h.y1), F.P(b[0], i, h.y1), F.P(b[0], i, b[1]), F.P(a[0], i, a[1]), ...U, back); } F.flat(T, h.a, h.b, h.y0, h.y1, i, back);
  const R = (h.b - h.a) / 2, w = { a: h.a + inset, b: h.b - inset, y0: sill, y1: h.y1, r: h.r * (R - inset) / R, pt: h.pt }; laid(F, gbs, w, i + 0.03, { n, ny, ring: 0, trace }); F.box(T, h.a, h.b, i, i + 0.2, sill - 0.35, sill, LIME); F.flat(G, w.a, w.b, 0, sill - 0.35, i + 0.02, [1, 1, 1]);
  for (const [m, k] of doors) oakDoor(F, gbs, m - k / 2, m + k / 2, 2.35, i + 0.06, oak, bead); T.quad(F.P(h.a, i, 0.03), F.P(h.a, o + 0.05, 0.03), F.P(h.b, o + 0.05, 0.03), F.P(h.b, i, 0.03), ...U, LIME_D);
  if (ring) { band(F, T, h, o + 0.06, 0, ring, LIME); band(F, T, h, o + 0.13, ring - 0.16, ring, LIME); for (const [a, b] of [[h.a - ring, h.a], [h.b, h.b + ring]]) F.flat(T, a, b, h.y0, h.y1, o + 0.06, LIME); }
}
// a pair of glazed oak leaves
export function oakDoor(F, gbs, a, b, y1, o, oak, bead = true) { const m = (a + b) / 2, w = (b - a) / 4; F.flat(gbs.trim, a, b, 0, y1, o, oak); F.flat(gbs.trim, m - 0.015, m + 0.015, 0, y1, o + 0.02, shade(oak, 0.3)); for (const e of [-1, 1]) { lobby(F, gbs, m + e * w - w * 0.62, m + e * w + w * 0.62, 0.45, y1 - 0.25, o + 0.015, 0); const [p, q] = e < 0 ? [a, m] : [m, b]; leaf(F, gbs, p + 0.02, q - 0.02, 0, y1, o, -e, bead ? { pane: [m + e * w - w * 0.62, m + e * w + w * 0.62, 0.45, y1 - 0.25], bead: shade(oak, 0.7) } : {}); } sill(F, gbs, a, b, 0.03, o, 0.7); }
// an eight-sided lantern with a cap: rings of [radius, height] over the shaft
export function lantern(P, gbs, u, v, r, y0, y1, cap, { stone = LIME, roof = LIME_D, open = [0.5, y0 + 0.4, y1 - 0.5] } = {}) {
  const T = gbs.trim, pts = octagon(u, v, r); pts.forEach((p, i) => { const F = new Face(P(...p), P(...pts[(i + 1) % 8])); F.flat(T, 0, F.L, y0, y1, 0, stone); if (open) F.flat(gbs.glass || gbs.units, F.L / 2 - open[0] * F.L / 2, F.L / 2 + open[0] * F.L / 2, open[1], open[2], 0.02, [0.5, 0.5, 0.5]); });
  let [q, h] = [r * 1.12, y1]; for (const [r1, h1] of cap) { const a = octagon(u, v, q), b = octagon(u, v, r1); for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; T.quad(W(P(...a[i]), h), W(P(...a[j]), h), W(P(...b[j]), h1), W(P(...b[i]), h1), ...U, roof); } [q, h] = [r1, h1]; }
}
// a pier against the wall in two steps with sloping stone caps
export function pier(F, gbs, s, w, steps, tint, o0 = 0) { const T = gbs.trim; let y = -1.5; steps.forEach(([o, h], i) => { const e = steps[i + 1]?.[0] || 0.02; F.box(gbs.plain, s - w / 2, s + w / 2, o0, o0 + o, y, h, tint, true); const q = (x, k, z) => F.P(x, o0 + k, z), a = s - w / 2 - 0.03, b = s + w / 2 + 0.03, d = Math.min(0.9, (o - e) * 1.5 + 0.2); T.quad(q(a, o + 0.04, h), q(b, o + 0.04, h), q(b, e, h + d), q(a, e, h + d), ...U, LIME); F.flat(T, a, b, h - 0.35, h, o0 + o + 0.04, LIME); T.tri(q(b, o + 0.04, h), q(b, e, h), q(b, e, h + d), ...U.slice(0, 3), LIME); T.tri(q(a, e, h), q(a, o + 0.04, h), q(a, e, h + d), ...U.slice(0, 3), LIME); y = h; }); }
// the triangle of a gable laid with a net of darker bricks
export function diaper(F, gbs, s0, s1, eave, peak, o, tint, { step = 1.15, from = eave } = {}) {
  const m = (s0 + s1) / 2, H = (s1 - s0) / 2, k = (peak - eave) / H, D = gbs.plain, c = shade(tint, 0.36), w = 0.055, lim = (s) => peak - Math.abs(s - m) * k - 0.35;
  for (const d of [-1, 1]) for (let x = s0 - (peak - eave); x < s1 + (peak - eave); x += step) { let a = null, b = null; for (let y = from + 0.1; y < peak; y += 0.12) { const s = x + d * (y - from); if (s > s0 + 0.2 && s < s1 - 0.2 && y < lim(s)) { a ??= [s, y]; b = [s, y]; } } if (a && b[1] - a[1] > 0.3) D.quad(F.P(a[0] - w, o, a[1]), F.P(a[0] + w, o, a[1]), F.P(b[0] + w, o, b[1]), F.P(b[0] - w, o, b[1]), ...[[a[0] - w, a[1]], [a[0] + w, a[1]], [b[0] + w, b[1]], [b[0] - w, b[1]]].map((v) => uvb(...v)), c); } // in the brick's own material: painted stone shone paler than the wall in the sun
}
// rows of seats rising from (u0, h0) to (u1, h1), along v0..v1
export function tiers(P, gbs, u0, h0, u1, h1, v0, v1, n, col = [0.5, 0.51, 0.52]) {
  const T = gbs.trim, d = Math.sign(u1 - u0), q = (u, v, y) => W(P(u, v), y), put = (a, b, c, e, k) => T.quad(...(d < 0 ? [a, b, c, e] : [b, a, e, c]), ...U, k);
  for (let i = 0; i < n; i++) { const a = u0 + (u1 - u0) * i / n, b = u0 + (u1 - u0) * (i + 1) / n, y = h0 + (h1 - h0) * (i + 1) / n, z = i ? h0 + (h1 - h0) * i / n : -1; put(q(a, v0, z), q(a, v1, z), q(a, v1, y), q(a, v0, y), shade(col, 0.7)); put(q(a, v0, y), q(a, v1, y), q(b, v1, y), q(b, v0, y), col); }
}
// the net of a volleyball court across the middle of p -> q, h to either side: two posts, pale tapes round a dark net of 10 cm (usual sizes; a strand is drawn 7 mm wide, or it would be lost)
export function courtNet(b, gbs, p, q, h) {
  const F0 = new Face(p, q), m = F0.xy(F0.L / 2), F = new Face(m, [m[0] + F0.d[0], m[1] + F0.d[1]]), fine = gbs.fine || gbs.trim, base = baseOf(b), y = TER.h(...m) - base, TAPE = [0.6, 0.6, 0.57], NET = [0.035, 0.035, 0.038], e = h - 0.55;
  for (const k of [-1, 1]) { const s = k * h, g = TER.h(...F.xy(s)) - base; F.box(gbs.trim, s - 0.05, s + 0.05, -0.05, 0.05, g - 0.2, y + 2.55, [0.2, 0.2, 0.2]); for (const v of [1.46, 2.4]) F.box(fine, Math.min(k * e, s), Math.max(k * e, s), -0.004, 0.004, y + v - 0.004, y + v + 0.004, NET); }
  const bar = (a, c, y0, y1, col, o = 0.006) => { F.flat(fine, a, c, y0, y1, o, col); fine.quad(F.P(c, -o, y0), F.P(a, -o, y0), F.P(a, -o, y1), F.P(c, -o, y1), ...U, col); };
  bar(-e, e, y + 2.36, y + 2.43, TAPE, 0.009); bar(-e, e, y + 1.43, y + 1.48, TAPE, 0.009); for (const k of [-1, 1]) bar(k * e - 0.025, k * e + 0.025, y + 1.43, y + 2.43, TAPE, 0.009);
  for (let v = 1.55; v < 2.35; v += 0.1) bar(-e, e, y + v, y + v + 0.007, NET); const n = Math.round(2 * e / 0.1); for (let i = 1; i < n; i++) { const s = -e + 2 * e * i / n; bar(s - 0.0035, s + 0.0035, y + 1.45, y + 2.38, NET); }
}
