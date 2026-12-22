// Window units for the last few metres: a leaded steel casement in moulded limestone (facade family 0) and a double-hung sash under a
// segmental head (family 8), cut to the openings of src/windows.js so they drop into its instancing.
//   parts(kind, rect)            -> Geo parts for these materials (stone, metal, glass); rect = { x0, x1, y0, y1, rise }
//   unit(kind, cell, open, PX)   -> { stone, frame, glass } BufferGeometries with exactly the attributes src/windows.js makeKit() returns
import * as THREE from 'three';
import { Geo, circle } from './geo.js';
import { LIME, PAINT } from './kits.js';
const stone = { c: LIME, arris: 1.07 }, LEAD = { c: [0.032, 0.033, 0.034], e: [0.2, 0.5, 0, 0] }, WOOD = { c: PAINT, e: [0, 0.4, 0, 0] }, BRASS = { c: [0.40, 0.28, 0.12], e: [1, 0.35, 0, 0] }, tint = (k) => ({ ...stone, c: LIME.map((v) => v * k) });
const hollow = (a, z, r, n) => Array.from({ length: n + 1 }, (_, i) => { const t = (i / n - 1) * Math.PI / 2; return [a + r * Math.cos(t), z + r + r * Math.sin(t)]; });
const cw = (x0, x1, y0, y1) => [[x0, y0], [x0, y1], [x1, y1], [x1, y0]];

function sill(g, x0, x1, y, Z, out = 0.085) { g.sweep([[x1, y], [x0, y]], [[-0.15, -0.01], [-0.15, 0.035], [-0.135, out], [-0.13, out], [-0.13, out - 0.014], [-0.118, out - 0.014], [-0.118, out], [-0.045, out + 0.004], [-0.036, out - 0.006], [0.018, Z]], stone, { L: 9, caps: true }); }
function casement({ x0, x1, y0, y1 }) {
  const K = { stone: new Geo(), metal: new Geo(), glass: new Geo() }, S = K.stone, Z = -0.2, w = x1 - x0, cols = 3, ty = y0 + (y1 - y0) * 0.665;
  S.sweep([[x1, y0], [x1, y1], [x0, y1], [x0, y0]], [[0, Z - 0.02], [0, -0.115], [0.012, -0.108], ...hollow(0.012, -0.108, 0.068, 5), [0.092, -0.034], [0.098, 0.012], [0.106, 0.02], [0.20, 0.02], [0.205, 0.014], [0.205, -0.01]], stone, { L: 0.42 });
  for (let i = 0, y = y0 - 0.1; y < y1 + 0.1; i++) { const h = 0.33; if (i % 2) for (const s of [0, 1]) S.box(s ? x1 + 0.2 : x0 - 0.33, s ? x1 + 0.33 : x0 - 0.2, y + 0.002, Math.min(y + h - 0.002, y1 + 0.2), -0.01, 0.0185, tint(0.97 + (i % 3) * 0.02), 0.004, 'b'); y += h; }
  sill(S, x0 - 0.24, x1 + 0.24, y0, Z);
  S.sweep([[x1 + 0.27, y1 - 0.03], [x1 + 0.27, y1 + 0.20], [x0 - 0.27, y1 + 0.20], [x0 - 0.27, y1 - 0.03]], [[-0.005, 0.0], [0.0, 0.03], ...hollow(0.0, 0.03, 0.024, 3), [0.028, 0.076], [0.048, 0.084], [0.09, 0.0]], stone, { L: 0.7 }); for (const x of [x0 - 0.312, x1 + 0.312]) S.box(x - 0.05, x + 0.05, y1 - 0.13, y1 - 0.028, 0, 0.085, stone, 0.026);
  const h = 0.055, mull = [[-h, Z - 0.02], [-h, -0.135], [-h + 0.006, -0.128], ...hollow(-h + 0.006, -0.128, 0.034, 3), [-0.012, -0.045], [0.012, -0.045], ...hollow(-h + 0.006, -0.128, 0.034, 3).reverse().map(([a, z]) => [-a, z]), [h - 0.006, -0.128], [h, -0.135], [h, Z - 0.02]];
  for (let i = 1; i < cols; i++) S.sweep([[x0 + w * i / cols, y0 - 0.02], [x0 + w * i / cols, y1 + 0.02]], mull, stone, { L: 0.9 }); S.sweep([[x1, ty], [x0, ty]], mull, stone, { L: 9 });
  for (let i = 0; i < cols; i++) for (const [a, b, low] of [[y0, ty - h, 1], [ty + h, y1, 0]]) {
    const l = x0 + w * i / cols + (i ? h : 0), r = x0 + w * (i + 1) / cols - (i < cols - 1 ? h : 0), z = Z + 0.012, f = K.metal, opens = low && i !== 1;
    f.sweep(cw(l, r, a, b), [[0, z + 0.028], [0.016, z + 0.028], [0.018, z + 0.012], [0.030, z + 0.012], [0.032, z]], LEAD, { closed: true }); K.glass.quad([l + 0.03, a + 0.03, z], [r - 0.03, a + 0.03, z], [r - 0.03, b - 0.03, z], [l + 0.03, b - 0.03, z], { c: [1, 1, 1], e: [1, (r - l - 0.06) / 3, (b - a - 0.06) / Math.round((b - a) / 0.24), 1] });
    for (let k = 1, n = Math.round((b - a) / 0.48); k < n; k++) f.tube([[l + 0.02, a + (b - a) * k / n, z - 0.012], [r - 0.02, a + (b - a) * k / n, z - 0.012]], 0.0045, LEAD, 5); // saddle bars
    if (opens) { const hx = i ? l : r, s = i ? 1 : -1; f.sweep(cw(l + 0.018, r - 0.018, a + 0.018, b - 0.018), [[0, z + 0.012], [0, z + 0.022], [0.016, z + 0.022], [0.018, z + 0.004]], LEAD, { closed: true }); for (const q of [0.18, 0.82]) f.box(i ? r - 0.012 : l - 0.004, i ? r + 0.004 : l + 0.012, a + (b - a) * q - 0.045, a + (b - a) * q + 0.045, z, z + 0.036, LEAD, 0.004);
      f.box(hx + s * 0.018 - 0.008, hx + s * 0.018 + 0.008, a + (b - a) * 0.45, a + (b - a) * 0.45 + 0.06, z + 0.02, z + 0.027, BRASS, 0.002); }
  }
  return K;
}
function doubleHung({ x0, x1, y0, y1, rise }) {
  const K = { stone: new Geo(), metal: new Geo(), glass: new Geo() }, S = K.stone, F = K.metal, w = x1 - x0, c = (x0 + x1) / 2, Z = -0.17, n = 14, top = (x, o = 0) => { const t = (x - x0 + o) / (w + 2 * o); return y1 + (rise + o * 0.6) * 4 * t * (1 - t) + o * 0.35; };
  const P = [[x1, y0], ...Array.from({ length: n + 1 }, (_, i) => { const x = x1 - w * i / n; return [x, top(x)]; }), [x0, y0]]; S.sweep(P.slice(1, -1), [[0, Z], [0, 0.012], [0.01, 0.022], [0.25, 0.022], [0.26, 0.012], [0.26, -0.01]], stone, { L: w * 1.08 / 7 }); for (const s of [0, 1]) { const x = s ? x1 : x0; !s ? S.quad([x, y0, 0], [x, y0, Z], [x, y1, Z], [x, y1, 0], { c: [0.36, 0.28, 0.18] }) : S.quad([x, y0, Z], [x, y0, 0], [x, y1, 0], [x, y1, Z], { c: [0.36, 0.28, 0.18] }); }
  sill(S, x0 - 0.15, x1 + 0.15, y0, Z, 0.09);
  F.sweep(P, [[-0.055, Z - 0.03], [-0.055, Z + 0.05], [-0.042, Z + 0.052], [-0.038, Z + 0.068], [-0.026, Z + 0.080], [-0.012, Z + 0.082], [0, Z + 0.082]], WOOD); F.box(x0 + 0.05, x1 - 0.05, y0, y0 + 0.022, Z - 0.03, Z + 0.055, WOOD, 0.004); // brick mould, sub-sill
  const my = (y0 + y1) / 2 + 0.08, a = x0 + 0.055, b = x1 - 0.055, st = 0.048, bead = (z) => [[0, z + 0.03], [0.004, z + 0.028], [0.010, z + 0.016], [0.012, z + 0.004]];
  const sash = (ya, yb, z, arched) => { const by = ya === y0 ? 0.085 : 0.034, ty = arched ? 0.052 : 0.034; F.box(a, a + st, ya, yb, z - 0.01, z + 0.03, WOOD, 0.002); F.box(b - st, b, ya, yb, z - 0.01, z + 0.03, WOOD, 0.002); F.box(a + st, b - st, ya, ya + by, z - 0.01, z + 0.03, WOOD, 0.002);
    const g0 = a + st, g1 = b - st, m = arched ? 10 : 1; for (let i = 0; i < m; i++) { const p = g0 + (g1 - g0) * i / m, q = g0 + (g1 - g0) * (i + 1) / m, tp = arched ? top(p) - 0.055 : yb, tq = arched ? top(q) - 0.055 : yb; F.quad([p, tp - ty, z + 0.03], [q, tq - ty, z + 0.03], [q, tq, z + 0.03], [p, tp, z + 0.03], WOOD); F.quad([p, tp - ty, z], [q, tq - ty, z], [q, tq - ty, z + 0.03], [p, tp - ty, z + 0.03], { ...WOOD, c: PAINT.map((v) => v * 0.6) }); K.glass.quad([p, ya + by, z], [q, ya + by, z], [q, tq - ty, z], [p, tp - ty, z], { c: [1, 1, 1], e: [0, 1, 1, 0.45] }); }
    const yt = (arched ? top(c) - 0.055 : yb) - ty; F.sweep([[c, ya + by], [c, yt]], [[-0.013, z], [-0.012, z + 0.012], [-0.005, z + 0.026], [0.005, z + 0.026], [0.012, z + 0.012], [0.013, z]], WOOD); if (!arched) F.sweep(cw(g0, g1, ya + by, yb - ty), bead(z), WOOD, { closed: true });
    if (arched) for (const x of [a, b - st]) F.box(x + 0.004, x + st - 0.004, ya - 0.055, ya, z - 0.005, z + 0.026, WOOD, 0.008); }; // horns
  sash(y0, my + 0.017, Z - 0.012, false); sash(my - 0.017, y1 + 0.0, Z + 0.026, true);
  F.tube(circle(c, my + 0.03, 0.016, 10).map(([x, y]) => [x, y, Z + 0.01]), 0.004, BRASS, 5, true);
  return K;
}
export const parts = (kind, r) => (kind === 0 ? casement(r) : doubleHung(r));

export function unit(kind, [bw, fh], [px0, py0, px1, py1, rise], PX = 512) {
  const K = parts(kind, { x0: px0 / PX * bw, x1: px1 / PX * bw, y0: (1 - py1 / PX) * fh, y1: (1 - py0 / PX) * fh, rise: rise / PX * fh }), G = K.glass, p = [], uv = [], qd = [], tl = [];
  for (let i = 0, k = 0; i < G.p.length; i += 18, k++) { const x0 = G.p[i], y0 = G.p[i + 1], z = G.p[i + 2], x1 = G.p[i + 3], ya = G.p[i + 7], yb = G.p[i + 16], e = G.e.slice(i / 3 * 4, i / 3 * 4 + 4), nx = e[0] ? Math.round((x1 - x0) / e[1]) : 1, ny = e[0] ? Math.round((ya - y0) / e[2]) : 1;
    for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) { const X = (t) => x0 + (x1 - x0) * t / nx, L = (t, s) => { const h = yb + (ya - yb) * s / nx; return y0 + (h - y0) * t / ny; }, q = [[X(a), L(b, a)], [X(a + 1), L(b, a + 1)], [X(a + 1), L(b + 1, a + 1)], [X(a), L(b + 1, a)]], j = [Math.sin((k * 31 + a * 7 + b) * 12.9) * (e[0] ? 1 : 0.5), Math.sin((k * 17 + a * 5 + b) * 78.2) * (e[0] ? 1 : 0.5)];
      for (const v of [0, 1, 2, 0, 2, 3]) { p.push(...q[v], z); uv.push(q[v][0] / bw, q[v][1] / fh); qd.push(q[v][0] - q[0][0], q[v][1] - q[0][1], q[1][0] - q[0][0], e[0] ? q[3][1] - q[0][1] : 0); tl.push(...j); } } }
  const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(p, 3)); g.setAttribute('uv', f(uv, 2)); g.setAttribute('aQuarry', f(qd, 4)); g.setAttribute('aTilt', f(tl, 2)); g.computeVertexNormals();
  return { stone: K.stone.build(false), frame: K.metal.build(false), glass: g };
}
