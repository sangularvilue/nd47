// South entrance of the Basilica: recessed sandstone arch, oak frame with leaded fanlight, gable, gabled buttresses, steps, rails, lantern and flags.
// portal(lod) -> { stone, wood, metal, glass, brick, cloth } Geo objects in the building frame. The door leaves are in basilica_leaf.js.
import * as THREE from 'three';
import { Geo, foil, circle, extrude } from './geo.js';
import { BLACK, HONEY, LEAF, lancet, lobed, plate, mould, board } from './basilica_leaf.js';
import { BUFF, ORDER, BROWN, COPE, PALE, IRONK, kits, mulc, T, slab, rect, loft, archRow, lathe, prism, brickBox, jointed } from './basilica_shapes.js';

export const YS = 5.45, FL = LEAF.floor, FACE = 50.02, WALL = 49.4; // springing, floor, front of the arch ring, face of the tower wall
const FR = 1.66, FA = 8.5, DW = [0.25, 0.142, 0.064], DWD = [0.14, 0.076, 0.036]; // oak frame: half width and apex; its browns
const o = (c) => ({ c }), arc = (cx, cz, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const t = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + r * Math.cos(t), cz + r * Math.sin(t)]; });
const apexAt = (d) => (d < 0.85 ? FA + (9.15 - FA) * d / 0.85 : 9.15 + (10.3 - 9.15) * (d - 0.85) / 0.85), rowAt = (d, z, y0, n) => archRow(FR + d, apexAt(d) - YS, y0, YS, z, n);
export const ringApex = apexAt(1.69), KNEEL = 8.95, GAPEX = 12.55;

// height of a pointed arch over x
const over = (path, x) => { x = Math.abs(x); for (let i = 0; i + 1 < path.length; i++) { const a = path[i], b = path[i + 1]; if ((x - a[0]) * (x - b[0]) <= 0 && a[0] !== b[0]) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return path[0][1]; };

function capital(g, x, z, lod) { // bell under a thick round abacus; two rows of leaves stand up it and roll over at the tip
  const y = 4.92, seg = lod ? 10 : 20; lathe(g, x, z, [[0.135, y - 0.07], [0.175, y - 0.055], [0.185, y - 0.03], [0.17, y - 0.005], [0.14, y + 0.005]], o(BUFF), seg); lathe(g, x, z, [[0.137, y], [0.142, y + 0.16], [0.175, y + 0.31], [0.19, y + 0.35]], o(mulc(BUFF, lod ? 0.8 : 0.42)), lod ? 10 : 16);
  lathe(g, x, z, [[0.16, y + 0.34], [0.205, y + 0.36], [0.225, y + 0.39], [0.225, y + 0.42], [0.21, y + 0.435], [0.25, y + 0.455], [0.255, y + 0.50], [0.10, y + 0.505]], o(mulc(BUFF, 0.92)), lod ? 10 : 24); if (lod) return;
  // [radius, height, half width, shade] from the foot of the leaf to its tip
  const low = [[0.146, 0.0, 0.040, 0.55], [0.158, 0.09, 0.052, 0.8], [0.188, 0.155, 0.046, 1.0], [0.218, 0.172, 0.030, 1.12], [0.226, 0.145, 0.012, 0.85]], high = [[0.150, 0.13, 0.030, 0.45], [0.166, 0.22, 0.044, 0.7], [0.198, 0.29, 0.046, 0.95], [0.236, 0.325, 0.036, 1.12], [0.252, 0.30, 0.016, 0.85]];
  for (const [L, a0] of [[low, 0], [high, Math.PI / 8]]) for (let k = 0; k < 8; k++) { const a = a0 + k * Math.PI / 4, S = Math.sin(a), C = Math.cos(a), P = ([r, h, w], q) => { const d = r - (q ? 0.022 : 0) , e = q * w; return [x + S * d + C * e, y + h, z + C * d - S * e]; };
    for (let i = 0; i + 1 < L.length; i++) for (const q of [-1, 0]) { const A = L[i], B = L[i + 1]; g.quad(P(A, q), P(A, q + 1), P(B, q + 1), P(B, q), { c: BUFF, k: q ? [A[3] * 0.6, A[3], B[3], B[3] * 0.6] : [A[3], A[3] * 0.6, B[3] * 0.6, B[3]] }); } }
}
const D3 = 0.383, Z3 = 0.60, shaft = (k) => [FR + 0.205 + k * D3, 48.12 + 0.33 + k * Z3];

function stonework(K, lod) {
  const g = K.stone, n = lod ? 6 : 16, prof = [[-0.005, 47.75], [-0.005, 48.12]], ao = [0.5, 0.62];
  for (let k = 0; k < 3; k++) { const d = k * D3, z = 48.12 + k * Z3, add = (l, a) => l.forEach((p, i) => { prof.push(p); ao.push(Array.isArray(a) ? a[0] + (a[1] - a[0]) * i / (l.length - 1) : a); });
    if (lod) { add([[d, z + 0.10], [d + 0.06, z + 0.30], [d + 0.21, z + 0.45], [d + D3 - 0.01, z + 0.44], [d + D3, z + Z3]], [0.55, 0.9]); continue; }
    add([[d, z + 0.03], [d + 0.018, z + 0.03]], 0.8); add(arc(d + 0.075, z + 0.115, 0.06, 215, 100, 4), [0.42, 0.62]); add(arc(d + 0.205, z + 0.33, 0.145, 212, 42, 10), [0.55, 1.0]); add(arc(d + 0.345, z + 0.47, 0.055, 235, 120, 4), [0.6, 0.5]); add([[d + D3 - 0.03, z + Z3 - 0.03], [d + D3 - 0.004, z + Z3 - 0.03]], 0.92); }
  const RI = 3 * D3 + 0.0; prof.push([RI, 48.12 + 3 * Z3], [RI, FACE - 0.035], [RI + 0.035, FACE], [1.69, FACE]); ao.push(0.8, 0.95, 1.04, 1);
  // the photograph has open joints at uneven heights straight through shafts and orders; eleven to a side, by eye
  const cuts = (half, side) => side.flatMap((v) => [v, 2 * half - v]), len = (r) => r.reduce((q, p, i) => (i ? q + Math.hypot(p[0] - r[i - 1][0], p[1] - r[i - 1][1]) : 0), 0);
  { const R = prof.map(([d, z]) => rowAt(d, z, 1.55, n)); if (lod) loft(g, R, prof, ORDER, { ao, L: 0.92 }); else { const mid = prof.length >> 1, J = jointed(R, mid, cuts(len(R[mid]) / 2, [0.62, 1.72, 2.74, 4.62, 5.38, 6.02, 6.85, 7.52, 8.3])); loft(g, J.rows, prof, ORDER, { ao, dark: J.dark, half: J.half }); } }
  // plain ring lighter than the orders: a skin a hair in front of the profile's last strip
  { const r0 = rowAt(RI + 0.035, FACE + 0.004, YS, n), r1 = rowAt(1.69, FACE + 0.004, YS, n); const c = [0.56, 0.485, 0.385], pr = [[RI, 0], [1.69, 0]]; if (lod) loft(g, [r0, r1], pr, c, { L: 0.86 }); else { const H = len(r1) / 2, J = jointed([r0, r1], 1, cuts(H, [0.02, 1.02, 1.98, 3.02, 4.0, 5.06].filter((v) => v < H - 0.5)), 0.011); loft(g, J.rows, pr, c, { dark: J.dark, half: J.half }); } }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) { const [x, z] = shaft(k); capital(g, s * x, z, lod); if (!lod) lathe(g, s * x, z, [[0.21, 1.55], [0.21, 1.66], [0.195, 1.70], [0.165, 1.73], [0.185, 1.77], [0.18, 1.81], [0.146, 1.84]], o(ORDER), 20); }
    // sandstone foot and rough limestone plinth, both splayed with the jamb
    const A = [s * 1.67, 48.0], B = [s * 2.86, FACE + 0.10], E = [s * 3.36, FACE + 0.10], wall = (y0, y1, off, c, L, H) => { const P = [A, B, E].map(([x, z]) => [x - s * off * 0.7, z + off]); for (let i = 0; i < 2; i++) { const p = P[i], q = P[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]), e = (t, y) => [t / L, L, y / H, H], f = [[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], E4 = [e(0, y0), e(l, y0), e(l, y1), e(0, y1)]; s > 0 ? g.quad(...f, { c, e: E4 }) : g.quad(f[1], f[0], f[3], f[2], { c, e: [E4[1], E4[0], E4[3], E4[2]] }); }
      const t = [[P[0][0], y1, P[0][1]], [P[1][0], y1, P[1][1]], [P[2][0], y1, P[2][1]], [P[2][0], y1, 47.9], [P[0][0], y1, 47.9]]; for (let i = 1; i < 4; i++) s > 0 ? g.quad(t[0], t[i], t[i + 1], t[i + 1], { c }) : g.quad(t[0], t[i + 1], t[i], t[i], { c }); };
    wall(1.02, 1.56, 0.0, ORDER, 1.1, 0.6); wall(-0.6, 1.02, 0.05, PALE, 1.3, 0.8);
    // outer pier: impost band with two moulded strings
    for (const [y, p] of [[4.90, 0.06], [5.42, 0.09]]) for (const [a, b] of [[2.80, 3.36]]) g.sweep(s > 0 ? [[b, y], [a, y]] : [[-a, y], [-b, y]], [[-0.07, FACE], [-0.06, FACE + p * 0.5], [-0.02, FACE + p], [0.03, FACE + p], [0.05, FACE + p * 0.6], [0.07, FACE]], o(BUFF), { L: 1.4, caps: true });
  }
  // brown ashlar between the ring and the gable
  { const ring = rowAt(1.60, 0, YS, n).map(([x, y]) => [x, y]), hx = 2.92; slab(g, [...ring, [-3.36, YS], [-3.36, KNEEL], [-hx, KNEEL], [0, GAPEX - 0.25], [hx, KNEEL], [3.36, KNEEL], [3.36, YS]], [], FACE - 0.07, BROWN, 0.95, 0.52); }
  // gable coping, kneelers and the pale blocks behind them
  { const P = [[3.36, KNEEL + 0.02], [2.86, KNEEL + 0.02], [0, GAPEX], [-2.86, KNEEL + 0.02], [-3.36, KNEEL + 0.02]], z = FACE - 0.07; g.sweep(P, lod ? [[-0.16, z], [-0.14, z + 0.2], [0.14, z + 0.22], [0.2, WALL]] : [[-0.17, z], [-0.165, z + 0.05], [-0.12, z + 0.075], [-0.10, z + 0.14], [-0.03, z + 0.17], [-0.01, z + 0.22], [0.09, z + 0.235], [0.12, z + 0.21], [0.19, WALL]], o(COPE), { L: 1.15, caps: true });
    for (const s of [-1, 1]) g.box(s > 0 ? 2.62 : -3.36, s > 0 ? 3.36 : -2.62, KNEEL + 0.1, KNEEL + 0.42, WALL, WALL + 0.10, o(BUFF), 0.02); }
  // band of small blind arches over the gable, between two strings
  { const holes = [], z = WALL + 0.32; for (let i = 0; i < 12; i++) { const x = -3.07 + i * 6.14 / 11; holes.push(lancet(x, 0.125, 12.38, 12.68, 0.21, 4)); } slab(g, rect(-3.36, 3.36, 12.18, 13.12), holes, z, BUFF, 0.56 * 2, 0); slab(g, rect(-3.36, 3.36, 12.2, 13.1), [], z - 0.11, mulc(BROWN, 0.55)); if (!lod) for (const h of holes) g.sweep(h.slice().reverse(), [[0, z - 0.11], [0, z]], o(mulc(BUFF, 0.7)), { closed: true });
    for (const [y, h] of [[12.10, 0.10], [13.22, 0.13]]) g.sweep([[3.36, y], [-3.36, y]], [[-h, WALL], [-h, z + 0.03], [-h * 0.5, z + 0.11], [h * 0.4, z + 0.11], [h, z + 0.02], [h + 0.05, WALL]], o(COPE), { L: 1.3 }); }
}

function crest(K) { // dark cast metal: a triple crown over two crossed keys
  const g = K.metal, z = FACE + 0.02, y = 10.55, M = { c: [0.035, 0.033, 0.031], e: [0.55, 0.5, 0, 0] }, G = new Geo();
  G.add(new THREE.LatheGeometry([[0.17, 0], [0.20, 0.03], [0.185, 0.06], [0.205, 0.17], [0.225, 0.19], [0.20, 0.22], [0.20, 0.33], [0.215, 0.35], [0.185, 0.38], [0.16, 0.47], [0.17, 0.49], [0.13, 0.53], [0.07, 0.60], [0.02, 0.62], [0.035, 0.655], [0.005, 0.70]].map((p) => new THREE.Vector2(...p)), 18), M, new THREE.Matrix4().makeScale(1, 1, 0.45).setPosition(0, y + 0.28, z + 0.02));
  for (const s of [-1, 1]) { G.tube([[s * 0.36, y - 0.42, z + 0.05], [-s * 0.05, y + 0.12, z + 0.07 + s * 0.012], [-s * 0.36, y + 0.50, z + 0.05]], 0.032, M, 8); G.tube(circle(s * 0.40, y - 0.52, 0.115, 16).map(([a, b]) => [a, b, z + 0.05]), 0.028, M, 7, true); G.tube(circle(s * 0.40, y - 0.52, 0.05, 10).map(([a, b]) => [a, b, z + 0.05]), 0.016, M, 6, true);
    const w = [[0, 0], [0.24, 0], [0.24, 0.09], [0.17, 0.09], [0.17, 0.05], [0.13, 0.05], [0.13, 0.09], [0.06, 0.09], [0.06, 0.20], [0.24, 0.20], [0.24, 0.27], [0, 0.27]].map(([a, b]) => [a - 0.02, b - 0.05]); G.add(extrude(new THREE.Shape(w.map(([a, b]) => new THREE.Vector2(a, b))), 0.05, 0.008), M, new THREE.Matrix4().makeRotationZ(s * 0.72).multiply(new THREE.Matrix4().makeScale(-s, 1, 1)).setPosition(-s * 0.30, y + 0.36, z + 0.03));
    G.tube([[s * 0.02, y + 0.26, z + 0.06], [s * 0.20, y + 0.10, z + 0.08], [s * 0.10, y - 0.10, z + 0.06], [s * 0.24, y - 0.24, z + 0.05]], 0.018, M, 6); }
  g.merge(G, new THREE.Matrix4());
}

const GY0 = 5.62, GH = 1.41, GA = 7.98; // glass of the fanlight: sill, half width at the sill, apex
// joinery seen from both sides: side +1 faces out of the church, -1 into it
function joinery(K, lod) {
  const W = K.wood, B = K.metal, n = lod ? 6 : 14, front = new Geo(), fm = new Geo(), z = 47.93, gp = lancet(0, GH, YS, YS, GA - YS, n);
  // frame: moulded oak from the stone to the glass, jambs down to the floor
  const F = [[0.02, 48.10], [-0.01, 48.16], [-0.05, 48.165], [-0.075, 48.13], [-0.085, 48.09], [-0.12, 48.085], [-0.135, 48.03], [-0.145, 47.99], [-0.17, 47.96], [-0.17, 47.75]], rise = (d) => FA + (d < 0 ? d * 2.0 : 0) - YS;
  loft(front, F.map(([d, q]) => archRow(FR + d, rise(d), FL, YS, q, n)).reverse(), F.slice().reverse(), DW, { ao: [0.5, 0.6, 0.8, 0.7, 0.9, 0.75, 0.6, 0.9, 1.25, 1.1] }); // ends at half width 1.49
  slab(front, [...lancet(0, 1.50, GY0 - 0.02, YS + 0.2, FA - 0.36 - YS - 0.2, n)], [gp.map(([x, y]) => [x, Math.max(y, GY0 + 0.0)])], z - 0.02, DWD); // blind head around the glass
  // beam: sill, seven quatrefoils, lower moulding
  const bar = (y, h, p, c) => front.sweep([[1.50, y], [-1.50, y]], [[-h, z - 0.04], [-h, z + p * 0.45], [-h * 0.55, z + p * 0.8], [-h * 0.1, z + p], [h * 0.55, z + p], [h * 0.7, z + p * 0.6], [h, z - 0.04]], o(c));
  board(front, rect(-1.50, 1.50, 4.98, 5.60), z - 0.02, DW, true); bar(5.56, 0.065, 0.12, mulc(DW, 1.15)); bar(5.05, 0.06, 0.10, mulc(DW, 1.05));
  const holes = [], xs = Array.from({ length: 7 }, (_, i) => -1.14 + i * 0.38); for (const x of xs) holes.push(foil(x, 5.30, 0.155, 4, lod ? 4 : 8)); board(front, rect(-1.48, 1.48, 5.11, 5.49), z - 0.012, mulc(HONEY, 0.34), true, 3); plate(front, rect(-1.44, 1.44, 5.115, 5.485), holes, z - 0.008, 0.035, o(mulc(DW, 0.95)), 0.006);
  for (let i = 0; i < 8; i++) for (const y of [5.155, 5.445]) { const x = -1.33 + i * 0.38; plate(fm, [[x - 0.075, y + (y > 5.3 ? 0.03 : -0.03)], [x, y + (y > 5.3 ? -0.045 : 0.045)], [x + 0.075, y + (y > 5.3 ? 0.03 : -0.03)]].sort((a, b) => (y > 5.3 ? b[0] - a[0] : a[0] - b[0])), [], z + 0.025, 0.012, BLACK, 0.003); }
  // carved spandrels between the raking door heads and the beam: a stop 3 cm in front of the leaves
  { const h0 = FL + LEAF.h0 - 0.02, h1 = FL + LEAF.h1 - 0.02, q = z - 0.03, S = [[-1.50, h0], [0, h1], [1.50, h0], [1.50, 5.0], [-1.50, 5.0]]; slab(front, S, [], q, mulc(DW, 0.9)); front.sweep([[1.50, h0 + 0.03], [0, h1 + 0.03], [-1.50, h0 + 0.03]], [[-0.032, q - 0.04], [-0.032, q + 0.035], [0.02, q + 0.045], [0.032, q]], o(mulc(DW, 1.1)));
    for (const s of [-1, 1]) { const x = s * 1.34; front.sweep([[s * 1.17 + 0.02, 4.62 + 0.06], [s * 1.17 + 0.02, 5.0]].map((p) => p).reverse(), [[0, q], [0, q + 0.03], [0.04, q + 0.03], [0.04, q]], o(DW)); plate(fm, [[x, 4.70], [x + 0.10, 4.80], [x, 4.90], [x - 0.10, 4.80]], [], q, 0.03, BLACK, 0.012);
      if (!lod) { const V = []; for (let i = 0; i <= 26; i++) { const t = i / 26; V.push([s * (1.08 - 0.94 * t), 4.79 + 0.10 * t + 0.045 * Math.sin(t * 15) * (1 - t * 0.75), q + 0.012]); } fm.tube(V, V.map((_, i) => 0.012 * (1 - i / 40)), BLACK, 5); for (let i = 0; i < 6; i++) { const t = i / 6, a = V[Math.round(t * 26)], r = 0.05 * (1 - t * 0.7), sg = i % 2 ? 1 : -1; fm.tube(Array.from({ length: 9 }, (_, k) => { const u = k / 8 * 4.4; return [a[0] - s * Math.sin(u) * r * (1 - k * 0.07), a[1] + sg * (1 - Math.cos(u)) * r * (1 - k * 0.07) * 0.8, q + 0.012]; }), 0.009, BLACK, 4); } } } }
  // tracery of the fanlight
  const yb = GY0 + 0.02, cl = lancet(0, 0.45, yb, yb + 0.06, 0.95, n), sl = (s) => lancet(s * 0.92, 0.465, yb, yb + 0.06, 0.95, n).filter(([x, y]) => Math.abs(x) < GH && y < over(gp, x) + 0.02), curve = (p) => new THREE.CatmullRomCurve3(p.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getPoints(lod ? 5 : 14).map((v) => [v.x, v.y]);
  const paths = [cl, sl(1), sl(-1)]; for (const s of [-1, 1]) { paths.push(curve([[0, yb + 1.0], [s * 0.24, yb + 1.16], [s * 0.50, yb + 1.46], [s * 0.595, yb + 1.78], [s * 0.50, yb + 2.02]])); paths.push(curve([[s * 0.92, yb + 1.0], [s * 0.72, yb + 1.14], [s * 0.51, yb + 1.46]])); }
  for (const p of paths) front.sweep(p, lod ? [[-0.028, z - 0.03], [0, z + 0.03], [0.028, z - 0.03]] : [[-0.032, z - 0.035], [-0.032, z - 0.005], [-0.014, z + 0.022], [0, z + 0.03], [0.014, z + 0.022], [0.032, z - 0.005], [0.032, z - 0.035]], o(mulc(DW, 0.9)));
  mould(front, gp.map(([x, y]) => [x, Math.max(y, GY0)]), 0.045, 0.05, z - 0.02, o(DW)); front.sweep([[GH, GY0], [-GH, GY0]], [[-0.04, z - 0.03], [-0.03, z + 0.03], [0.02, z + 0.03], [0.03, z - 0.03]], o(DW));
  // both faces: the inner one is the same work, turned round and darker
  const Z = 47.80, copy = (to, from, k) => { const m = from.p.length / 9; for (let i = 0; i < m; i++) for (const q of [0, 2, 1]) { const j = i * 3 + q; to.vert([from.p[j * 3], from.p[j * 3 + 1], Math.max(47.70, 2 * Z - 0.02 - (from.p[j * 3 + 2]))], [from.n[j * 3], from.n[j * 3 + 1], -from.n[j * 3 + 2]], from.c.slice(j * 3, j * 3 + 3).map((v) => v * k), from.u.slice(j * 2, j * 2 + 2), from.e.slice(j * 4, j * 4 + 4)); } };
  W.merge(front, new THREE.Matrix4()); B.merge(fm, new THREE.Matrix4()); if (!lod) { copy(W, front, 0.8); copy(B, fm, 1); }
  { const y = (h) => FL + h + 0.01; W.sweep([[1.50, y(LEAF.h0)], [0, y(LEAF.h1)], [-1.50, y(LEAF.h0)]], [[-0.034, 47.70], [-0.034, 47.705], [-0.004, 47.705], [-0.004, 47.90]], o(mulc(DW, 0.7))); } // soffit over the leaves: the beam is not hollow from below
  // panes: leaded and dim outside, coloured and lit from behind inside
  const gl = lancet(0, GH + 0.02, YS, YS, GA + 0.02 - YS, n).map(([x, y]) => [x, Math.max(y, GY0)]), s = new THREE.ShapeGeometry(new THREE.Shape(gl.map(([x, y]) => new THREE.Vector2(x, y)))); s.translate(0, 0, z - 0.045); K.glass.add(s, { c: [1, 1, 1], e: [1, 0.115, 0.15, 1] });
  if (!lod) { // small stained quarries behind lead, seen from the vestibule
    const c = 0.075, zi = z - 0.075, R = (a, b) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return q - Math.floor(q); };
    for (let x = -GH; x < GH - 0.01; x += c) for (let y = GY0; y < GA; y += c) { const x1 = Math.min(GH, x + c), t = Math.min(over(gp, x), over(gp, x1)); if (y > t) continue; const y1 = Math.min(y + c, t), d = paths.reduce((m, p) => p.reduce((q, [a, b]) => Math.min(q, Math.hypot(a - x - c / 2, b - y - c / 2)), m), 9), r = R(x, y), edge = d < 0.11 || t - y < 0.12, col = edge ? (r < 0.6 ? [1.0, 0.50, 0.10] : [1.0, 0.72, 0.30]) : r < 0.68 ? [0.95, 0.93, 0.84] : r < 0.76 ? [0.35, 0.55, 0.85] : r < 0.84 ? [0.35, 0.62, 0.35] : r < 0.9 ? [0.80, 0.20, 0.18] : [0.98, 0.84, 0.55], e = 0.005;
      B.quad([x1 - e, y + e, zi], [x + e, y + e, zi], [x + e, y1 - e, zi], [x1 - e, y1 - e, zi], { c: col, e: [0, 0.3, 0.9 + 0.5 * R(y, x), 0] }); }
    slab(B, gl, [], zi + 0.004, [0.01, 0.01, 0.01], 0, 0, true); }
}

function lantern(K, lod) { // six-sided pierced metal lantern on a chain from the soffit of the arch
  const g = K.metal, z = 49.0, M = { c: [0.030, 0.027, 0.024], e: [0.45, 0.45, 0, 0] }, R = 0.20, y0 = 6.62, y1 = 7.42;
  prism(g, 0, z, [[0.02, y0 - 0.16], [0.10, y0 - 0.10], [R * 0.92, y0 - 0.05], [R * 1.12, y0 - 0.02], [R * 1.12, y0 + 0.02], [R, y0 + 0.03]], 6, M); prism(g, 0, z, [[R, y1], [R * 1.14, y1 + 0.01], [R * 1.14, y1 + 0.05], [R * 0.8, y1 + 0.10], [0.07, y1 + 0.18], [0.03, y1 + 0.24]], 6, M);
  prism(g, 0, z, [[R * 0.90, y0], [R * 0.90, y1]], 6, { c: [0.85, 0.80, 0.70], e: [0, 0.6, 0.55, 0] });
  const w = R * 0.5, ap = R * Math.cos(Math.PI / 6); for (let k = 0; k < 6; k++) { const f = new Geo(), holes = []; for (let r = 0; r < 6; r++) for (const s of [-1, 1]) holes.push(foil(s * 0.046, y0 + 0.085 + r * 0.126, 0.054, 4, 4)); if (!lod) plate(f, rect(-w, w, y0 + 0.02, y1), holes, ap - 0.008, 0.01, M, 0.002); const a = k / 6 * Math.PI * 2; g.merge(f, T(0, 0, z, a));
    const c = [Math.sin(a + Math.PI / 6) * R, Math.cos(a + Math.PI / 6) * R]; g.tube([[c[0], y0 - 0.01, z + c[1]], [c[0], y1 + 0.02, z + c[1]], [c[0] * 1.15, y1 + 0.15, z + c[1] * 1.15]], [0.013, 0.013, 0.004], M, 5); }
  g.tube([[0, y1 + 0.2, z], [0, apexAt(D3 * 1.3) + 0.12, z]], 0.007, M, 5); if (!lod) for (let i = 0; i < 13; i++) g.tube(circle(0, y1 + 0.27 + i * 0.075, 0.026, 8).map(([a, b]) => (i % 2 ? [a * 0.7, b, z] : [0, b, z + a * 0.7])), 0.006, M, 4, true);
}

const BX = [3.34, 5.38], BZ = 52.25, EY = 6.0, AY = 7.55; // gabled buttresses: u range, front, eave, apex
function rough(g, x0, x1, y0, y1, z, axis, c) { // rock-faced stone: a crumpled sheet, chamfered at the top
  const nx = Math.max(2, Math.round(Math.abs(x1 - x0) / 0.11)), ny = 10, H = (a, b) => { const q = Math.sin(a * 91.7 + b * 47.3 + z * 7.7) * 43758.5; return q - Math.floor(q); }, P = (i, j) => { const x = x0 + (x1 - x0) * i / nx, y = y0 + (y1 - y0) * j / ny, d = i === 0 || i === nx ? 0 : (H(i, j) * 0.6 + H(i >> 1, j >> 1) * 0.4 - 0.45) * 0.12, zz = z + d - (j === ny ? 0.09 : 0); return axis ? [zz, y, x] : [x, y, zz]; };
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], k = 0.95 + 0.09 * H(i + 9, j); g.quad(...q, { c: mulc(c, j === 0 ? k * 0.8 : k) }); }
}
function buttress(K, s, lod) {
  const g = new Geo(), b = new Geo(), m = new Geo(), [x0, x1] = BX, c = (x0 + x1) / 2, h = (x1 - x0) / 2;
  // front face in strips, so that the run-off below the flag bracket can stain it (photograph of the portal)
  const yb = s > 0 ? 1.62 : 1.03; brickBox(b, x0, x1, yb, EY, WALL, BZ, lod ? 'n' : 'nf');
  if (!lod) { const X = [x0, c - 0.42, c - 0.24, c - 0.13, c - 0.05, c + 0.03, c + 0.11, c + 0.22, c + 0.4, x1], ny = 30, W = [0, 0.05, 0.3, 0.6, 0.95, 0.85, 0.6, 0.28, 0.04, 0], D = (i, j) => { const t = 1 - j / ny, h = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5, q = h - Math.floor(h); return 1 - 0.72 * W[i] * (0.12 + 0.88 * q * q) * (1 - t ** 1.6) * (t < 0.04 ? 0.5 : 1) - (j === 0 ? 0.12 : 0) - (j === ny ? 0.16 : 0); }, y = (j) => yb + (EY - yb) * j / ny, uv = (a, h) => [a * 0.46875, h * 0.49213];
    for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j < ny; j++) { const P = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], [p0, p1, p2, p3] = P.map(([a, h]) => [X[a], y(h), BZ]); b.quad(p0, p1, p2, p3, { c: [1, 1, 1], k: P.map(([a, h]) => D(a, h)), u: P.map(([a, h]) => uv(X[a], y(h))) }); }
    const zz = BZ - 0.016, N = [[c - 0.09, 0.2], [c - 0.03, 0.75], [c + 0.05, 0.7], [c + 0.1, 0.2]]; for (let i = 0; i < 3; i++) g.quad([N[i][0], EY + 0.02, zz], [N[i + 1][0], EY + 0.02, zz], [N[i + 1][0], 6.6, zz], [N[i][0], 6.6, zz], { c: mulc(BUFF, 0.86), k: [1 - N[i][1], 1 - N[i + 1][1], 1 - N[i + 1][1] * 0.9, 1 - N[i][1] * 0.9] }); }
  // roof of the gable, limestone tympanum, coping with a rounded cap
  slab(g, [[x0, EY], [x1, EY], [c, AY - 0.12]], [], BZ - 0.02, mulc(BUFF, 0.86), 0.78, 0.44); g.sweep([[x1 + 0.06, EY + 0.02], [c, AY], [x0 - 0.06, EY + 0.02]], [[-0.16, BZ - 0.02], [-0.15, BZ + 0.09], [-0.03, BZ + 0.13], [0.07, BZ + 0.13], [0.10, BZ + 0.06], [0.10, WALL]], o(COPE), { L: 1.2, caps: true }); g.sweep([[x1 + 0.10, EY - 0.08], [x0 - 0.10, EY - 0.08]], [[-0.08, BZ - 0.02], [0.0, BZ + 0.0], [0.05, BZ + 0.0], [0.08, BZ - 0.02]], o(COPE), {});
  for (const q of [-1, 1]) { const x = c + q * (h + 0.03); g.box(x - 0.09, x + 0.09, EY - 0.14, EY + 0.1, WALL, BZ + 0.10, o(COPE), 0.02); } g.add(new THREE.CylinderGeometry(0.13, 0.13, 0.95, lod ? 8 : 16).rotateX(Math.PI / 2), o(COPE), T(c, AY + 0.12, BZ - 0.32));
  // the slopes: overlapping slabs in three courses, two to a course, where a blank sheet showed from the east and west walks
  for (const q of [-1, 1]) { const A = [c + q * (h + 0.06), EY + 0.02], B = [c, AY], l = Math.hypot(B[0] - A[0], B[1] - A[1]), d = [(B[0] - A[0]) / l, (B[1] - A[1]) / l], nn = [q * d[1], Math.abs(d[0])], P = (s, off, z) => [A[0] + d[0] * s + nn[0] * off, A[1] + d[1] * s + nn[1] * off, z];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const s0 = -0.05 + (l - 0.1) * i / 3, s1 = -0.05 + (l - 0.1) * (i + 1) / 3 + 0.03, sp = (BZ - 0.02 - WALL), z0 = WALL + sp * (j ? 0.5 + (i % 2 ? 0.08 : -0.08) : 0) + (j ? 0.006 : 0), z1 = WALL + (j ? sp : sp * (0.5 + (i % 2 ? 0.08 : -0.08))), t = 0.62 + 0.12 * ((i * 2 + j * 3 + (q > 0)) % 4) / 3, C = { c: mulc(BUFF, t) }, F = [P(s0, 0.15, z1), P(s0, 0.15, z0), P(s1, 0.112, z0), P(s1, 0.112, z1)], E4 = [P(s0, 0.09, z1), P(s0, 0.09, z0), P(s0, 0.15, z0), P(s0, 0.15, z1)]; for (const Q of [F, E4]) g.quad(...(q > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]]), Q === F ? C : { c: mulc(BUFF, 0.35) }); } }
  // inscribed course: plain relief only
  if (s > 0) { g.box(x0 - 0.01, x1 + 0.01, 1.02, 1.63, WALL, BZ + 0.015, o(ORDER), 0.012); const z = BZ + 0.015, y = 1.325, S = o(BUFF); g.sweep(circle(c + 0.12, y, 0.24, lod ? 10 : 28), [[-0.03, z], [-0.02, z + 0.025], [0.01, z + 0.03], [0.03, z]], S, { closed: true }); g.box(c + 0.09, c + 0.15, y - 0.19, y + 0.19, z, z + 0.035, S, 0.008); g.box(c - 0.0, c + 0.24, y + 0.03, y + 0.09, z, z + 0.035, S, 0.008); for (const q of [-1, 1]) if (!lod) g.tube([[c + 0.12 - q * 0.13, y - 0.14, z + 0.012], [c + 0.12 + q * 0.12, y + 0.10, z + 0.012]], 0.02, S, 6); g.box(c - 0.55, c - 0.38, y - 0.13, y + 0.13, z, z + 0.02, S, 0.01); g.box(c + 0.60, c + 0.76, y - 0.11, y + 0.11, z, z + 0.016, S, 0.008); }
  rough(g, x0 - 0.05, x1 + 0.05, -0.5, 1.04, BZ + 0.09, 0, PALE); { const side = new Geo(); rough(side, -(BZ + 0.09), -WALL, -0.5, 1.04, 0, 0, PALE); g.merge(side, new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x1 + 0.05, 0, 0)); const in_ = new Geo(); rough(in_, WALL, BZ + 0.09, -0.5, 1.04, 0, 0, PALE); g.merge(in_, new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(x0 - 0.05, 0, 0)); }
  g.quad([x0 - 0.05, 1.03, BZ + 0.0], [x1 + 0.05, 1.03, BZ + 0.0], [x1 + 0.05, 1.03, WALL], [x0 - 0.05, 1.03, WALL], o(PALE));
  // bronze plaques with abstract relief
  const br = { c: [0.17, 0.115, 0.062], e: [0.7, 0.48, 0, 0] }, bd = { c: [0.055, 0.047, 0.036], e: [0.6, 0.5, 0, 0] }; m.box(c - 0.31, c + 0.31, 2.02, 2.50, BZ - 0.02, BZ + 0.03, br, 0); m.sweep(rect(c - 0.31, c + 0.31, 2.02, 2.50), [[-0.035, BZ + 0.028], [-0.028, BZ + 0.042], [0, BZ + 0.048], [0.018, BZ + 0.036], [0.022, BZ - 0.02]], bd, { closed: true }); if (!lod) { for (let i = 0; i < 6; i++) m.box(c - 0.06, c + 0.10 + (i * 37 % 13) * 0.012, 2.10 + i * 0.055, 2.115 + i * 0.055, BZ + 0.028, BZ + 0.036, bd); m.add(new THREE.ConeGeometry(0.05, 0.30, 4), bd, T(c - 0.20, 2.26, BZ + 0.024)); }
  if (s < 0) { const sh = [[c, 1.06], [c + 0.16, 1.12], [c + 0.245, 1.23], [c + 0.25, 1.68], [c + 0.19, 1.74], [c + 0.10, 1.75], [c, 1.86], [c - 0.10, 1.75], [c - 0.19, 1.74], [c - 0.25, 1.68], [c - 0.245, 1.23], [c - 0.16, 1.12]]; plate(m, sh, [], BZ - 0.01, 0.055, bd, 0); m.sweep(sh, [[-0.035, BZ + 0.043], [-0.026, BZ + 0.060], [0, BZ + 0.066], [0.018, BZ + 0.052], [0.022, BZ - 0.01]], { c: mulc(bd.c, 1.5), e: bd.e }, { closed: true }); }
  // flagpole on a round plate, leaning out and away from the door
  const P0 = [c, 6.72, BZ + 0.0], d = new THREE.Vector3(0.36, 0.80, 0.48).normalize(), at = (t) => [P0[0] + d.x * t, P0[1] + d.y * t, P0[2] + 0.05 + d.z * t]; m.add(new THREE.CylinderGeometry(0.22, 0.24, 0.05, 20).rotateX(Math.PI / 2), { c: IRONK.c, e: [0, 0.8, 0, 0] }, T(c, 6.70, BZ + 0.01)); m.tube([at(0), at(0.42)], 0.065, IRONK, 10); m.tube([at(0.3), at(3.1)], 0.036, IRONK, 8); m.add(new THREE.SphereGeometry(0.06, 10, 8), { c: [0.5, 0.34, 0.12], e: [1, 0.35, 0, 0] }, T(...at(3.14)));
  const mir = new THREE.Matrix4().makeScale(s, 1, 1); for (const [k, q] of [['stone', g], ['brick', b], ['metal', m]]) flipInto(K[k], q, mir, s < 0);
  // cloth: hoist along the pole, fly blown away from it with soft folds
  const L = 1.95, Hh = 1.15, nx = lod ? 8 : 39, ny = lod ? 7 : 13, F = (i, j) => { const u = i / nx, v = j / ny, p = at(3.0 - v * Hh), w = Math.sin(u * 7.5 + v * 1.3) * 0.16 * u, sag = u * u * 0.55 + u * 0.12; return [s * (p[0] + s * u * L * 0.86), p[1] - sag, p[2] + w + u * 0.35]; };
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const u = (i + 0.5) / nx, v = (j + 0.5) / ny, col = s < 0 ? (u < 0.4 && v < 7 / 13 ? [0.025, 0.035, 0.12] : Math.floor(v * 13) % 2 ? [0.50, 0.485, 0.45] : [0.36, 0.016, 0.026]) : u < 0.5 ? [0.52, 0.33, 0.025] : [0.48, 0.465, 0.425], q = [F(i, j + 1), F(i + 1, j + 1), F(i + 1, j), F(i, j)]; K.cloth.quad(...(s < 0 ? [q[1], q[0], q[3], q[2]] : q), { c: col }); }
  if (s < 0 && !lod) for (let r = 0; r < 9; r++) for (let k = 0; k < (r % 2 ? 5 : 6); k++) { const u = 0.035 + (k + (r % 2 ? 0.5 : 0)) * 0.0655, v = (r + 0.85) * 0.0565, lerp = (uu, vv) => { const x = uu * nx, y = vv * ny, i = Math.floor(x), j = Math.floor(y), a = F(i, j), b = F(i + 1, j), c2 = F(i, j + 1); return a.map((q, w) => q + (b[w] - q) * (x - i) + (c2[w] - q) * (y - j)); }, C = lerp(u, v), st = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2, q = i % 2 ? 0.0085 : 0.021; return lerp(u + Math.sin(a) * q * 0.6, v - Math.cos(a) * q); }); for (const e of [0.006, -0.006]) for (let i = 0; i < 10; i++) { const p = [C, st[i], st[(i + 1) % 10]].map(([x, y, z]) => [x, y, z + e]); for (const q of e > 0 ? [0, 2, 1] : [0, 1, 2]) K.cloth.vert(p[q], [0, 0, Math.sign(e)], [0.52, 0.52, 0.50], [0, 0], [0, 0, 0, 0]); } }
}
export function flipInto(to, from, m, flip) { if (!flip) return to.merge(from, m); const k = new Geo(); for (let i = 0; i < from.p.length / 9; i++) for (const q of [0, 2, 1]) { const j = i * 3 + q; k.vert(from.p.slice(j * 3, j * 3 + 3), from.n.slice(j * 3, j * 3 + 3), from.c.slice(j * 3, j * 3 + 3), from.u.slice(j * 2, j * 2 + 2), from.e.slice(j * 4, j * 4 + 4)); } to.merge(k, m); }

export const STEP = { r: 6.2, nose: [50.0, 50.38, 50.76, 51.14, 51.52] }; // curved flight: noses on the centre line
function steps(K, lod, ground) {
  const g = K.stone, n = lod ? 6 : 24, c = [0.44, 0.395, 0.32], X = 3.36, R = STEP.r, drop = (FL - ground) / 5, pt = (nose, i) => { const x = -X + 2 * X * i / n; return [x, nose - R + Math.sqrt(R * R - x * x)]; };
  STEP.nose.forEach((v, k) => { const y = FL - k * drop; for (let i = 0; i < n; i++) { const a = pt(v, i), b = pt(v, i + 1), p = k ? [pt(STEP.nose[k - 1], i), pt(STEP.nose[k - 1], i + 1)] : [[a[0], 47.6], [b[0], 47.6]], q = 0.018;
    g.quad([a[0], y, a[1] - q], [b[0], y, b[1] - q], [b[0], y, p[1][1] - 0.02], [a[0], y, p[0][1] - 0.02], { c, k: [1.05, 1.05, 0.7, 0.7] }); g.quad([a[0], y - q, a[1]], [b[0], y - q, b[1]], [b[0], y, b[1] - q], [a[0], y, a[1] - q], { c: mulc(c, 1.1) }); g.quad([a[0], y - drop - (k === 4 ? 0.3 : 0), a[1]], [b[0], y - drop - (k === 4 ? 0.3 : 0), b[1]], [b[0], y - q, b[1]], [a[0], y - q, a[1]], { c: mulc(c, 0.85), k: [0.7, 0.7, 1, 1] }); } });
}
export const RAIL = [[1.78, 49.25], [1.86, 49.55], [2.72, 51.62]];
function rail(K, s, lod, ground) {
  const g = K.metal, I = IRONK, [a, b, c] = RAIL, yT = FL + 0.94, yB = ground + 0.96, P = ([x, z], y) => [s * x, y, z], seg = (t) => [b[0] + (c[0] - b[0]) * t, b[1] + (c[1] - b[1]) * t], top = (t) => yT + (yB - yT) * t, low = (t) => FL + 0.10 + (ground + 0.14 - FL - 0.10) * t;
  const dx = (c[0] - b[0]) / 2.24, dz = (c[1] - b[1]) / 2.24, e = (k) => [c[0] + dx * k, c[1] + dz * k]; g.tube([P(a, yT), P(b, yT), P(c, yB), P(e(0.20), yB - 0.015), P(e(0.29), yB - 0.09), P(e(0.30), yB - 0.28), P(e(0.22), yB - 0.36), P(c, yB - 0.37)], 0.024, I, lod ? 4 : 8); g.tube([P(a, FL + 0.10), P(b, FL + 0.10), P(c, ground + 0.14)], 0.013, I, 5);
  g.tube([P(a, FL), P(a, yT)], 0.02, I, 6); g.tube([P(b, FL - 0.02), P(b, yT)], 0.02, I, 6); g.tube([P(c, ground - 0.1), P(c, yB)], 0.022, I, 6); prism(g, s * c[0], c[1], [[0.06, ground], [0.06, ground + 0.015], [0.022, ground + 0.03]], 10, I); if (lod) return;
  for (const t of [0.33, 0.66]) { const q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; g.tube([P(q, FL + 0.1), P(q, yT)], 0.008, I, 5); }
  for (let i = 1; i < 16; i++) { const t = i / 16; if (i > 6 && i < 10) continue; g.tube([P(seg(t), low(t)), P(seg(t), top(t))], 0.0085, I, 5); }
  const m = 0.5, H = top(m) - low(m), C = (k, y) => { const t = m + k / 2.24; return P(seg(t), low(t) + y); }; // pair of C-scrolls
  for (const [q, y0, y1] of [[1, 0.04, 0.44], [-1, 0.38, 0.80]]) { const L = [], h = (y1 - y0) * H / 0.8; for (let i = 0; i <= 30; i++) { const t = i / 30, a2 = (t - 0.5) * Math.PI * 3.1, r = 0.085 + 0.02 * Math.cos(a2); void r; const k = Math.abs(t - 0.5) * 2, cy = (y0 * H / 0.8) + h * 0.5 + Math.sign(t - 0.5) * h * 0.30 * Math.min(1, k * 1.8), rr = h * 0.22 * (1 - 0.75 * Math.max(0, k - 0.25)); L.push(C(q * (0.03 - Math.cos(a2) * rr * 0.9), cy + Math.sin(a2) * rr)); } g.tube(L, 0.0075, I, 5); }
}

export function portal(lod = 0, ground = 0.1) {
  const K = kits(); stonework(K, lod); crest(K); joinery(K, lod); lantern(K, lod); steps(K, lod, ground); for (const s of [-1, 1]) { buttress(K, s, lod); rail(K, s, lod, ground); } return K;
}
void lobed;
