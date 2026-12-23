// Upper parts of the Basilica's tower: louvred belfry windows, gable bands, corner piers with pinnacles, the clock stage, the spire's collar, cap and cross.
// tower(lod) -> { stone, metal, brick, gold, clock } Geo objects in the building frame.
import * as THREE from 'three';
import { Geo, foil, circle } from './geo.js';
import { lancet, lobed, plate } from './basilica_leaf.js';
import { BUFF, COPE, CREAM, TAN, TANDK, VOID, kits, mulc, T, slab, rect, prism, finial, brickBox } from './basilica_shapes.js';

export const VC = 45.2, SPIRE = (y) => 2.40 - (y - 50.8) * 0.118; // tower axis (v), radius of the baked spire at height y
const o = (c) => ({ c }), box = (g, x0, x1, y0, y1, z0, z1, m = TAN, b = 0, skip = '') => g.box(x0, x1, y0, y1, z0, z1, m, b, skip);

// one belfry window; x = 0 on its axis, z = 0 on the wall face. head: 'flow' (lower stage) or 'round' (upper stage)
function belfry({ hw, y0, ys, rise, head }, lod) {
  const K = kits(), M = K.metal, S = K.stone, n = lod ? 5 : 12, A = lancet(0, hw, y0, ys, rise, n), zi = -0.34, arc = lancet(0, hw, ys, ys, rise, n);
  slab(M, lancet(0, hw + 0.06, y0 - 0.02, ys, rise + 0.08, n), [], -0.62, VOID.c); for (let i = M.e.length / 4 - (M.p.length / 3); i < M.e.length / 4; i++) { M.e[i * 4 + 1] = 0.95; }
  M.sweep(A, lod ? [[0.08, -0.60], [0.08, -0.12], [-0.12, -0.22], [-0.12, -0.60]].reverse() : [[-0.13, -0.60], [-0.13, -0.33], [-0.10, -0.27], [-0.05, -0.24], [-0.04, -0.17], [0.02, -0.13], [0.10, -0.12]], TAN, {}); box(M, -hw, hw, y0 - 0.02, y0 + 0.10, -0.60, -0.16, TAN, 0.02);
  const mx = hw * 0.36, tr = y0 + (ys - y0) * 0.46, lights = [[-hw + 0.10, -mx - 0.055], [-mx + 0.055, mx - 0.055], [mx + 0.055, hw - 0.10]]; for (const s of [-1, 1]) { box(M, s * mx - 0.055, s * mx + 0.055, y0, ys + 0.1, -0.58, -0.22, TAN, 0.03); if (!lod) M.tube([[s * mx, y0 + 0.1, -0.22], [s * mx, ys + 0.1, -0.22]], 0.035, TAN, 7); } box(M, -hw + 0.05, hw - 0.05, tr - 0.07, tr + 0.07, -0.58, -0.17, TAN, 0.03);
  // louvre boards: scalloped lower edge, a hole over every scallop
  const pitch = lod ? 0.62 : 0.315; for (const [a, b] of lights) for (const [y1, y2] of [[y0 + 0.10, tr - 0.07], [tr + 0.07, ys + 0.02]]) { const k = Math.max(1, Math.round((y2 - y1) / pitch)), h = (y2 - y1) / k; for (let i = 0; i < k; i++) { const yb = y1 + i * h + 0.02, len = h * 1.24, m = Math.round((b - a) / 0.165), w = (b - a) / m;
    if (lod) { M.quad([a, yb, -0.28], [b, yb, -0.28], [b, yb + h * 0.86, -0.42], [a, yb + h * 0.86, -0.42], { ...TAN, k: [1, 1, 0.45, 0.45] }); continue; }
    const p = [[a, len]], holes = []; for (let q = 0; q < m; q++) { for (let e = 0; e <= 6; e++) { const t = Math.PI * e / 6; p.push([a + w * (q + 0.5) - Math.cos(t) * w * 0.5, 0.095 - Math.sin(t) * 0.095]); } holes.push(circle(a + w * (q + 0.5), 0.082, 0.026, 7)); } p.push([b, len]);
    const g = new Geo(); slab(g, p, holes, 0, TAN.c); for (let e = 0; e < g.p.length / 3; e++) { const t = g.p[e * 3 + 1] / len, sh = 1 - 0.65 * Math.max(0, t - 0.42) / 0.58; for (let c = 0; c < 3; c++) g.c[e * 3 + c] *= sh; g.e[e * 4] = 0; g.e[e * 4 + 1] = 0.62; } M.merge(g, new THREE.Matrix4().makeRotationX(-0.52).setPosition(0, yb, -0.27)); } }
  // boarded head with raised tracery
  slab(M, arc, [], zi - 0.04, mulc(TAN.c, 0.8)); for (let e = 0; e < M.e.length; e += 4) if (M.e[e + 1] === 0) M.e[e + 1] = 0.7;
  const R = lod ? [[-0.05, zi - 0.03], [-0.04, zi + 0.08], [0.04, zi + 0.08], [0.05, zi - 0.03]] : [[-0.055, zi - 0.04], [-0.055, zi + 0.02], [-0.03, zi + 0.08], [0, zi + 0.10], [0.03, zi + 0.08], [0.055, zi + 0.02], [0.055, zi - 0.04]], bar = (p) => M.sweep(p, R, TAN, {}), up = (x) => { for (let i = 0; i + 1 < arc.length; i++) if ((x - arc[i][0]) * (x - arc[i + 1][0]) <= 0) return Math.min(arc[i][1], arc[i + 1][1]) + 0.02; return ys; };
  const cs = [-(hw + mx) / 2, 0, (hw + mx) / 2], ws = [(hw - mx) / 2, mx, (hw - mx) / 2]; cs.forEach((c, i) => { const w = ws[i], L = lancet(c, w, ys, ys, w * 1.75, lod ? 4 : 8); bar(L.filter(([x, y]) => Math.abs(x) < hw - 0.02 && y < up(x) + 0.05)); if (!lod) { const h = lobed(lancet(c, w - 0.07, ys - 0.02, ys, w * 1.6, 8), 5, 0.085); plate(M, [...lancet(c, w, ys - 0.02, ys, w * 1.75, 8).map(([x, y]) => [x, Math.min(y, up(x) - 0.04)]), ...h.slice().reverse()], [], zi - 0.03, 0.06, TAN, 0.008); } });
  const cv = (p) => new THREE.CatmullRomCurve3(p.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getPoints(lod ? 5 : 12).map((v) => [v.x, v.y]), top = ys + rise, f = (y) => ys + rise * y;
  if (head === 'round') {
    const r = hw * 0.37, cy = top - r * 1.62; M.sweep(circle(0, cy, r + 0.03, lod ? 12 : 28), R.map(([a, z]) => [a * 1.3, z + 0.02]), TAN, { closed: true }); plate(M, circle(0, cy, r, lod ? 12 : 28), [], zi - 0.02, 0.02, { c: [0.045, 0.012, 0.012], e: [0, 0.12, 0, 0] }, 0.002); for (const t of [-0.34, 0.34]) { const k = r * Math.sqrt(1 - t * t); box(M, t * r - 0.014, t * r + 0.014, cy - k, cy + k, zi - 0.01, zi + 0.03); box(M, -k, k, cy + t * r - 0.014, cy + t * r + 0.014, zi - 0.01, zi + 0.03); }
    for (const s of [-1, 1]) M.sweep(circle(s * hw * 0.53, cy - r * 0.86, hw * 0.165, lod ? 8 : 18), R.map(([a, z]) => [a * 0.8, z]), TAN, { closed: true });
  } else for (const s of [-1, 1]) { // flowing bars: daggers over the side lights, a pointed bulb at the top
    bar(cv([[0, f(0.40)], [s * hw * 0.17, f(0.47)], [s * hw * 0.27, f(0.60)], [s * hw * 0.20, f(0.73)], [0, f(0.84)]])); bar(cv([[s * (hw + mx) / 2, f(0.36)], [s * hw * 0.52, f(0.46)], [s * hw * 0.29, f(0.56)]])); bar(cv([[s * hw * 0.20, f(0.73)], [s * hw * 0.38, f(0.68)], [s * hw * 0.60, f(0.66)]]));
    if (!lod) { bar(lobed(cv([[s * hw * 0.52, f(0.46)], [s * hw * 0.66, f(0.56)], [s * hw * 0.60, f(0.66)]]), 2, 0.05)); bar(lobed(cv([[0, f(0.44)], [s * hw * 0.2, f(0.6)], [0, f(0.78)]]), 3, s * 0.05)); } }
  // three rings of bricks on end, flush in the wall, and a moulded brick edge to the opening
  { const r0 = lancet(0, hw + 0.04, ys, ys, rise + 0.05, n), r1 = lancet(0, hw + 0.66, ys, ys, rise + 0.60, n); let s = 0; for (let i = 0; i + 1 < r0.length; i++) { const l = Math.hypot(r1[i + 1][0] - r1[i][0], r1[i + 1][1] - r1[i][1]); if (l < 1e-3) continue; const u = (d, t) => [d * 0.46875, t * 0.49213]; K.brick.quad([...r1[i], 0.012], [...r1[i + 1], 0.012], [...r0[i + 1], 0.012], [...r0[i], 0.012], { c: [1, 1, 1], u: [u(0.62, s), u(0.62, s + l), u(0, s + l), u(0, s)] }); s += l; }
    S.sweep(A, lod ? [[-0.05, -0.12], [-0.05, 0.02], [0.05, 0.02]] : [[-0.05, -0.14], [-0.05, -0.05], [-0.035, -0.02], [-0.012, -0.012], [-0.01, 0.018], [0.012, 0.032], [0.036, 0.028], [0.046, 0.010]], o([0.44, 0.34, 0.20]), {}); }
  // the few stones the brick arch has: key, two pairs of blocks, sill
  const st = (x0, x1, a, b, c) => S.box(x0, x1, a, b, -0.05, 0.06, o(c), 0.03, 'b'); plate(S, [[-0.16, 0], [0.16, 0], [0.33, 0.38], [0, 0.54], [-0.33, 0.38]].map((p) => [p[0], p[1] + top - (head === 'flow' ? 0.45 : 0.15)]), [], -0.02, 0.10, o(COPE), lod ? 0 : 0.028);
  for (const s of [-1, 1]) for (const y of [ys - 0.12, tr - 0.14]) st(s > 0 ? hw - 0.02 : -hw - 0.66, s > 0 ? hw + 0.66 : -hw + 0.02, y, y + 0.32, BUFF); S.sweep([[hw + 0.35, y0 - 0.05], [-hw - 0.35, y0 - 0.05]], [[-0.13, 0], [-0.12, 0.08], [-0.02, 0.15], [0.05, 0.13], [0.13, -0.35]], o(COPE), { L: 1.1, caps: true });
  return K;
}

// steep gable on each face: weathered coping, broad cream band, thin inner moulding, level feet
function gable(lod) {
  const K = kits(), S = K.stone, M = K.metal, X = 3.36, foot = 38.0, ap = 43.05, P = (d) => { const q = d * 1.68; return [[X, foot - d], [2.62 - d * 0.42, foot - d], [0, ap - q], [-2.62 + d * 0.42, foot - d], [-X, foot - d]]; };
  S.sweep(P(0), lod ? [[-0.16, 0.0], [-0.15, 0.17], [-0.06, 0.21], [0.05, 0.27], [0.10, 0.25], [0.16, -0.55]] : [[-0.16, 0.0], [-0.165, 0.10], [-0.15, 0.155], [-0.115, 0.185], [-0.05, 0.205], [0.0, 0.245], [0.045, 0.268], [0.085, 0.262], [0.112, 0.235], [0.125, 0.19], [0.16, -0.55]], o(mulc(COPE, 0.82)), { L: 1.2 }); const a = P(0.12), b = P(0.72); { const q = S.p.length / 3; slab(S, [...a, ...b.slice().reverse()], [], 0.045, CREAM, 0, 0); for (let i = q; i < S.p.length / 3; i++) if (a.some(([x, y]) => Math.hypot(x - S.p[i * 3], y - S.p[i * 3 + 1]) < 1e-3)) for (let c = 0; c < 3; c++) S.c[i * 3 + c] *= 0.5; } S.sweep(P(0.76), [[-0.07, 0], [-0.06, 0.08], [0.02, 0.11], [0.07, 0.05], [0.07, 0]], o(BUFF), { L: 1.0 });
  // small raking windows beside the gable
  for (const s of [-1, 1]) { const w = [[s * 1.72, 41.35], [s * 2.62, 41.35], [s * 2.62, 39.7]], c = w.reduce((q, p) => [q[0] + p[0] / 3, q[1] + p[1] / 3], [0, 0]), i = w.map(([x, y]) => [x + (c[0] - x) * 0.32, y + (c[1] - y) * 0.32]), O = s > 0 ? w.slice().reverse() : w; plate(M, O, [i], 0.0, 0.09, TANDK, 0.015); slab(M, i.slice().reverse().sort(() => 0), [], 0.03, VOID.c); }
  M.sweep([[4.5, 42.02], [-4.5, 42.02]], [[-0.16, 0], [-0.14, 0.06], [-0.02, 0.09], [0.04, 0.14], [0.14, 0.15], [0.18, -0.6]], TANDK, {});
  // pierced parapet on the cornice, either side of the gable's point, up to the corner pinnacles
  for (const s of [-1, 1]) { const x0 = 0.34, x1 = 3.50, n = 9, w = (x1 - x0) / n, X2 = [s * x0, s * x1].sort((q, p) => q - p), H = []; if (!lod) for (let i = 0; i < n; i++) { const c = s * (x0 + (i + 0.5) * w); H.push([[c + 0.105, 42.40], ...lancet(c, 0.105, 42.66, 42.68, 0.17, 4), [c - 0.105, 42.40]]); }
    if (lod) { slab(M, rect(X2[0], X2[1], 42.12, 43.0), [], 0.05, mulc(TANDK.c, 0.8)); slab(M, rect(X2[0], X2[1], 42.12, 43.0), [], -0.09, mulc(TANDK.c, 0.8), 0, 0, true); } else plate(M, rect(X2[0], X2[1], 42.12, 43.0), H, -0.08, 0.13, TANDK, 0.012);
    box(M, X2[0], X2[1], 42.94, 43.08, -0.13, 0.12, TANDK, 0.03, ''); M.quad([X2[1], 42.94, -0.13], [X2[0], 42.94, -0.13], [X2[0], 43.08, -0.13], [X2[1], 43.08, -0.13], TANDK); }
  return K;
}

// octagonal pinnacle: gablets round the foot, slim tapering shaft, finial
function pinnacle(M, x, z, y0, y1, r, lod, n = 8) {
  const h = y1 - y0, yb = y0 + h * 0.16; prism(M, x, z, [[r, y0], [r * 0.86, yb], [r * 0.68, y0 + h * 0.5], [r * 0.66, y0 + h * 0.502], [r * 0.34, y1]], n, TAN);
  if (!lod) { prism(M, x, z, [[r * 0.66, y0 + h * 0.49], [r * 0.76, y0 + h * 0.495], [r * 0.76, y0 + h * 0.51], [r * 0.64, y0 + h * 0.515]], n, TAN); for (let k = 0; k < 4; k++) { const g = new Geo(), w = r * 0.62, d = r * 0.98; g.sweep([[w, y0], [0, yb + h * 0.03], [-w, y0]], [[-0.05, d - 0.15], [-0.05, d + 0.02], [0.03, d + 0.03], [0.05, d - 0.3]], TAN, {}); slab(g, [[-w, y0], [w, y0], [0, yb + h * 0.03]], [], d - 0.03, TANDK.c); for (let e = 1; e < g.e.length; e += 4) if (!g.e[e]) g.e[e] = 0.7; M.merge(g, T(x, 0, z, k * Math.PI / 2)); } }
  finial(M, x, y1 - 0.05, z, Math.max(1.0, r * 1.9), TAN, lod);
}

// the sloped stones where the buttresses step back: a rolled nose along the lower edge and a round roll up each side instead of knife edges
function caps(S, lod) {
  const q = lod ? 5 : 9, m = o([0.42, 0.34, 0.235]); for (const [z1, y0, z0, y1, low] of [[5.62, 31.58, 4.97, 32.575], [6.77, 11.58, 6.02, 12.72, 1]]) for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const turn of [0, 1]) {
    if (low && sz < 0) continue; const P = (x, y, z) => (turn ? [sx * z, y, VC + sz * x] : [sx * x, y, VC + sz * z]), a = 3.31, b = 4.34, e = 0.045;
    S.tube([P(a, y0, z0 - 0.1), P(a, y0, z0), P(a, y0, z1 - e), P(a + e * 0.3, y0, z1 - e * 0.3), P(a + e, y0, z1), P(b - e, y0, z1), P(b - e * 0.3, y0, z1 - e * 0.3), P(b, y0, z1 - e), P(b, y0, z0), P(b, y0, z0 - 0.1)], [0.004, 0.074, 0.074, 0.074, 0.074, 0.074, 0.074, 0.074, 0.074, 0.004], m, q);
    for (const x of [a + 0.02, b - 0.02]) S.tube([P(x, y0 + 0.03, z1 - 0.01), P(x, y0 + 0.09, z1 - 0.03), P(x, y1, z0), P(x, y1 + 0.06, z0 - 0.04)], [0.045, 0.045, 0.045, 0.004], m, q);
  }
}

function corners(K, lod) {
  const M = K.metal, a = 3.36, w = 0.93, b = 5.02;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const B = (x0, x1, z0, z1) => { const p = [sx * x0, sx * x1].sort((q, r) => q - r), q = [sz * z0, sz * z1].sort((r, t) => r - t); brickBox(K.brick, p[0], p[1], 38.45, 41.42, VC + q[0], VC + q[1]); return [p, q]; }; B(a, b, a, a + w); B(a, a + w, a, b); M.box(Math.min(sx * a, sx * b), Math.max(sx * a, sx * b), 41.40, 41.52, VC + Math.min(sz * a, sz * (a + w)), VC + Math.max(sz * a, sz * (a + w)), TANDK); M.box(Math.min(sx * a, sx * (a + w)), Math.max(sx * a, sx * (a + w)), 41.40, 41.52, VC + Math.min(sz * a, sz * b), VC + Math.max(sz * a, sz * b), TANDK);
    // little trefoiled gables on the outer ends of the two arms
    for (const [ry, cx, cz, d] of [[sx > 0 ? Math.PI / 2 : -Math.PI / 2, 0, sz * (a + w / 2), b], [sz > 0 ? 0 : Math.PI, sx * (a + w / 2), 0, b]]) { const g = new Geo(), h = w / 2 + 0.05, tri = [[-h, 41.40], [h, 41.40], [0, 42.72]]; if (lod) slab(g, tri, [], d + 0.04, TAN.c); else { slab(g, tri, [], d, VOID.c); plate(g, tri, [foil(0, 41.78, 0.21, 3, 6, Math.PI / 2)], d, 0.06, TAN, 0.008); } g.sweep([[h + 0.04, 41.36], [0, 42.80], [-h - 0.04, 41.36]], [[-0.07, d], [-0.06, d + 0.12], [0.04, d + 0.13], [0.07, d - 1.0]], TAN, {}); for (let e = 1; e < g.e.length; e += 4) if (!g.e[e]) g.e[e] = 0.75; M.merge(g, T(cx, 0, VC + cz, ry)); }
    const x = sx * 4.0, z = VC + sz * 4.0, r = 0.60; for (let k = 0; k < 8; k++) { const h = r * Math.sin(Math.PI / 8), g = new Geo(), f = r * Math.cos(Math.PI / 8); g.quad([-h, 41.3, f], [h, 41.3, f], [h, 44.05, f], [-h, 44.05, f], { c: [1, 1, 1], u: rect(k * 0.6, k * 0.6 + 2 * h, 41.3, 44.05).map(([s, t]) => [s * 0.46875, t * 0.49213]) }); K.brick.merge(g, T(x, 0, z, k * Math.PI / 4)); }
    prism(M, x, z, [[r, 43.95], [r + 0.05, 44.0], [r + 0.05, 44.12], [r + 0.02, 44.2], [r + 0.22, 44.42], [r + 0.24, 44.62], [r - 0.02, 44.70]], 8, TAN); pinnacle(M, x, z, 44.66, 49.0, r - 0.02, lod); }
}

// a clock: white dial, minute track, Roman hours, blue-black hands at twenty-five to two
function clock(C, M, y, z, r, lod) {
  const n = lod ? 16 : 48, W = { c: [0.78, 0.77, 0.73], e: [0, 0.35, 0.10, 0] }, B = { c: [0.012, 0.013, 0.02], e: [0, 0.5, 0, 0] }; plate(C, circle(0, y, r, n).reverse(), [], z, 0.03, W, 0.003); const zz = z + 0.033; M.sweep(circle(0, y, r + 0.05, n), [[-0.08, z - 0.05], [-0.06, z + 0.09], [0.02, z + 0.10], [0.06, z + 0.02]], TAN, { closed: true });
  const q = (a, r0, r1, w, k = 0) => { const s = Math.sin(a), c = Math.cos(a), P = (d, e) => [s * d + c * e, y + c * d - s * e, zz + k]; C.quad(P(r0, -w), P(r0, w), P(r1, w), P(r1, -w), B); C.quad(P(r0, w), P(r0, -w), P(r1, -w), P(r1, w), B); }, hand = (h, len, w) => { q(h, -0.16 * r, len, w, 0.02); };
  if (!lod) { for (let i = 0; i < 60; i++) q(i * Math.PI / 30, r * 0.92, r * (i % 5 ? 0.955 : 0.975), i % 5 ? 0.006 : 0.012); const num = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'], wd = { I: 0.075, V: 0.14, X: 0.14 };
    num.forEach((s, i) => { const a = i * Math.PI / 6, S = Math.sin(a), Co = Math.cos(a), L = (e0, d0, e1, d1, w) => { const P = (e, d) => [S * d + Co * e, y + Co * d - S * e, zz + 0.002], p = [P(e0 - w, d0), P(e0 + w, d0), P(e1 + w, d1), P(e1 - w, d1)]; C.quad(...p, B); C.quad(p[1], p[0], p[3], p[2], B); }, tot = [...s].reduce((q2, c) => q2 + wd[c] * r, 0); let e = -tot / 2; const d0 = r * 0.63, d1 = r * 0.86; for (const c of s) { const w = wd[c] * r, m = e + w / 2; if (c === 'I') L(m, d0, m, d1, r * 0.017); else if (c === 'V') { L(m, d0, m - w * 0.36, d1, r * 0.018); L(m, d0, m + w * 0.36, d1, r * 0.010); } else { L(m + w * 0.36, d0, m - w * 0.36, d1, r * 0.018); L(m - w * 0.36, d0, m + w * 0.36, d1, r * 0.010); } e += w; } }); }
  hand((1 + 35 / 60) * Math.PI / 6, r * 0.52, r * 0.035); hand(35 * Math.PI / 30, r * 0.80, r * 0.024); plate(C, circle(0, y, r * 0.06, 10).reverse(), [], zz + 0.02, 0.012, B, 0.002);
}

function stage(K, C, lod) { // the octagonal clock stage, sheet metal painted tan
  const M = K.metal, a = 2.62, oct = (r) => r / Math.cos(Math.PI / 8); prism(M, 0, VC, [[oct(3.45), 42.1], [oct(3.40), 42.55], [oct(3.15), 42.62], [oct(3.10), 43.02], [oct(2.92), 43.1], [oct(2.85), 43.5], [oct(a), 43.7], [oct(a), 50.55], [oct(a + 0.16), 50.62], [oct(a + 0.16), 50.82], [oct(2.0), 50.95]], 8, TAN);
  const F = new Geo(), D = new Geo(), w = 1.32, d = 3.02, yk = 49.55, ap = 53.05;
  // cardinal face: panel with a pointed opening, clock, two louvred lights, quatrefoils
  const hw = 0.94, y0 = 43.95, ys = 47.9, rise = 1.72, op = lancet(0, hw, y0, ys, rise, lod ? 5 : 12), pane = [[-w, 43.5], [w, 43.5], [w, yk], [0, ap - 0.1], [-w, yk]]; slab(F, pane, [op], d, TAN.c); for (const s of [-1, 1]) { const x = s * w; F.quad(...(s > 0 ? [[x, 43.5, d], [x, 43.5, 2.0], [x, yk, 2.0], [x, yk, d]] : [[x, 43.5, 2.0], [x, 43.5, d], [x, yk, d], [x, yk, 2.0]]), TAN); }
  F.sweep(op, [[-0.10, d - 0.5], [-0.10, d - 0.15], [-0.03, d - 0.06], [0, d]], TAN, {}); F.sweep(lancet(0, hw + 0.16, ys - 0.12, ys, rise + 0.26, lod ? 5 : 12), [[-0.07, d], [-0.06, d + 0.10], [0.03, d + 0.12], [0.07, d + 0.02]], TAN, { caps: true }); for (const s of [-1, 1]) box(F, s * 1.19 - 0.13, s * 1.19 + 0.13, ys - 0.26, ys - 0.12, d, d + 0.12, TAN, 0.02);
  F.sweep([[w + 0.10, yk - 0.08], [0, ap], [-w - 0.10, yk - 0.08]], [[-0.12, d], [-0.11, d + 0.14], [0.04, d + 0.18], [0.09, d + 0.10], [0.10, 1.6]], TAN, {}); F.sweep([[w, 43.62], [-w, 43.62]], [[-0.14, d], [-0.12, d + 0.10], [0, d + 0.16], [0.12, d + 0.02]], TAN, { caps: true });
  slab(F, op, [], d - 0.42, VOID.c); const cy = 48.02, cr = 0.76; box(F, -hw, hw, 46.95, 47.07, d - 0.4, d - 0.1, TAN, 0.02); box(F, -hw, hw, 45.05, 45.17, d - 0.4, d - 0.1, TAN, 0.02); box(F, -0.06, 0.06, y0, 47.0, d - 0.4, d - 0.08, TAN, 0.02); slab(F, lancet(0, hw, 47.05, ys, rise, lod ? 5 : 12), [], d - 0.24, mulc(TANDK.c, 0.8)); const dial = new Geo(); clock(dial, F, cy, d - 0.22, cr, lod);
  for (const s of [-1, 1]) { const c = s * 0.48, h = 0.36; if (!lod) { plate(F, rect(c - 0.42, c + 0.42, 45.15, 46.97), [[[c + h, 45.2], ...lobed(lancet(c, h, 46.1, 46.32, 0.50, 6), 3, 0.12), [c - h, 45.2]]], d - 0.24, 0.10, TAN, 0.01); plate(F, rect(c - 0.42, c + 0.42, y0, 45.07), [foil(c, 44.5, 0.36, 4, 7, 0)], d - 0.24, 0.10, TAN, 0.01); }
    for (let i = 0; i < (lod ? 4 : 8); i++) { const yb = 45.22 + i * (lod ? 0.42 : 0.21); if (lod) { F.quad([c - h, yb, d - 0.26], [c + h, yb, d - 0.26], [c + h, yb + 0.3, d - 0.36], [c - h, yb + 0.3, d - 0.36], TAN); continue; } const p = [[c - h, 0.2]]; for (let q = 0; q < 6; q++) for (let e = 0; e <= 3; e++) p.push([c - h + (q + 0.5) * h / 3 - Math.cos(Math.PI * e / 3) * h / 6, 0.05 - Math.sin(Math.PI * e / 3) * 0.05]); p.push([c + h, 0.2]); const g = new Geo(); slab(g, p, [], 0, TAN.c); F.merge(g, new THREE.Matrix4().makeRotationX(-0.5).setPosition(0, yb, d - 0.27)); } }
  // diagonal face: slim louvred lancet under its own small gable, crenellated eaves
  { const L = lancet(0, 0.36, 44.5, 47.2, 0.62, lod ? 4 : 8), q = a; slab(D, L, [], q + 0.03, VOID.c); D.sweep(L, [[-0.02, q], [0, q + 0.10], [0.08, q + 0.14], [0.12, q]], TAN, {}); box(D, -0.52, 0.52, 44.34, 44.5, q, q + 0.18, TAN, 0.03); D.sweep([[0.68, 47.35], [0.56, 47.35], [0, 48.75], [-0.56, 47.35], [-0.68, 47.35]], [[-0.07, q], [-0.06, q + 0.14], [0.05, q + 0.16], [0.08, q]], TAN, {}); for (let i = 0; i < 6; i++) { const y = 44.62 + i * 0.44; D.quad([-0.34, y, q + 0.10], [0.34, y, q + 0.10], [0.34, y + 0.34, q + 0.04], [-0.34, y + 0.34, q + 0.04], TANDK); } for (let i = 0; i < 5; i++) box(D, -0.95 + i * 0.4, -0.67 + i * 0.4, 50.8, 51.08, q - 0.05, q + 0.22, TAN, 0.03); }
  for (let k = 0; k < 4; k++) { const m = T(0, 0, VC, k * Math.PI / 2); for (let e = 1; e < F.e.length; e += 4) if (!F.e[e]) F.e[e] = 0.65; for (let e = 1; e < D.e.length; e += 4) if (!D.e[e]) D.e[e] = 0.65; M.merge(F, m); C.merge(dial, m); M.merge(D, T(0, 0, VC, k * Math.PI / 2 + Math.PI / 4));
    for (const s of [-1, 1]) { const g = new Geo(), x = s * 1.60, b = (y0_, y1_, z1, h) => { g.box(x - h, x + h, y0_, y1_, 1.9, z1, TAN, 0.02); g.quad([x - h, y1_, z1], [x + h, y1_, z1], [x + h, y1_ + 0.34, z1 - 0.18], [x - h, y1_ + 0.34, z1 - 0.18], TAN); }; b(42.6, 45.5, 3.62, 0.27); b(45.5, 47.7, 3.46, 0.255); b(47.7, 50.5, 3.32, 0.24); g.box(x - 0.33, x + 0.33, 50.5, 51.0, 2.5, 3.31, TAN, 0.02); pinnacle(g, x, 2.98, 50.95, 54.3, 0.37, lod, lod ? 4 : 8); M.merge(g, m); } }
}

function spire(K, G, lod) {
  const M = K.metal, C = Math.cos(Math.PI / 8), R = (y) => SPIRE(y) + 0.06; // baked spire: corners on the axes' octants
  const y0 = 58.35, y1 = 59.95, r = R(59) + 0.42, ph = 0; prism(M, 0, VC, [[R(y0), y0 - 0.32], [r + 0.10, y0 - 0.10], [r + 0.16, y0 + 0.02], [r + 0.02, y0 + 0.14], [r, y0 + 0.2], [r, y1 - 0.2], [r + 0.06, y1 - 0.12], [r + 0.16, y1], [r + 0.10, y1 + 0.1], [R(y1), y1 + 0.38]], 8, TAN, ph);
  const w = r * Math.sin(Math.PI / 8), ap = r * C; for (let k = 0; k < 8; k++) { const g = new Geo(), op = [[w * 0.62, y0 + 0.24], ...lancet(0, w * 0.62, y0 + 0.55, y0 + 0.62, 0.56, lod ? 3 : 7), [-w * 0.62, y0 + 0.24]]; plate(g, rect(-w, w, y0 + 0.14, y1 - 0.14), [op], ap + 0.005, 0.09, TAN, 0.008); slab(g, op, [], ap + 0.012, VOID.c); if (!lod) { g.tube([[0, y0 + 0.24, ap + 0.05], [0, y0 + 0.72, ap + 0.05]], 0.03, TAN, 5); for (const s of [-1, 1]) g.tube([[0, y0 + 0.68, ap + 0.05], [s * w * 0.3, y0 + 0.92, ap + 0.05], [s * w * 0.45, y0 + 0.9, ap + 0.05]], 0.025, TAN, 5); } M.merge(g, T(0, 0, VC, (k + 0.5) * Math.PI / 4 + ph)); }
  // flared cap, tiny arcade, dome, gilded cross
  prism(M, 0, VC, [[R(65.6), 65.55], [0.80, 65.75], [0.76, 65.95], [1.12, 66.45], [1.18, 66.6], [1.18, 66.85], [0.62, 66.98], [0.60, 67.55], [0.70, 67.62], [0.70, 67.74], [0.50, 67.95], [0.34, 68.3], [0.30, 68.5], [0.36, 68.56], [0.36, 68.66], [0.10, 68.7]], 8, TAN, ph); if (!lod) for (let k = 0; k < 8; k++) { const g = new Geo(); slab(g, lancet(0, 0.12, 67.05, 67.28, 0.18, 4), [], 0.60 * C + 0.012, VOID.c); M.merge(g, T(0, 0, VC, (k + 0.5) * Math.PI / 4)); }
  const g = G, A = { c: [0.95, 0.62, 0.17], e: [1, 0.24, 0, 0] }; for (const [x0, x1, a, b] of [[-0.15, 0.15, 68.6, 71.75], [-0.98, 0.98, 70.35, 70.65]]) { g.box(x0, x1, a, b, VC, VC + 0.14, A, 0.03); const q = new Geo(); q.box(x0, x1, a, b, 0, 0.14, A, 0.03); g.merge(q, T(0, 0, VC, Math.PI)); }
}

export const WINDOWS = [ // face angle, distance of the wall from the axis, opening
  [0, 4.2, { hw: 1.86, y0: 13.85, ys: 20.95, rise: 3.02, head: 'flow' }], [Math.PI / 2, 4.2, { hw: 1.66, y0: 13.85, ys: 21.2, rise: 2.77, head: 'flow' }], [-Math.PI / 2, 4.2, { hw: 1.66, y0: 13.85, ys: 21.2, rise: 2.77, head: 'flow' }],
  [0, 4.2, { hw: 1.70, y0: 27.25, ys: 34.05, rise: 2.93, head: 'round' }], [Math.PI / 2, 4.2, { hw: 1.52, y0: 27.25, ys: 34.3, rise: 2.68, head: 'round' }], [-Math.PI / 2, 4.2, { hw: 1.52, y0: 27.25, ys: 34.3, rise: 2.68, head: 'round' }], [Math.PI, 4.2, { hw: 1.20, y0: 27.84, ys: 34.8, rise: 2.18, head: 'round' }]];
export function tower(lod = 0) {
  // relief, band: mouldings only 5 to 25 cm deep and never nearer than 40 m to the ground cascades: the sun's shadow map cannot hold their shadows (they broke up into speckle), so they cast none and carry their shade in the vertex colours
  const K = kits(), G = new Geo(), C = new Geo(), relief = new Geo(), band = new Geo(), into = { stone: band, metal: relief, brick: K.brick }; for (const [a, d, w] of WINDOWS) { const b = belfry(w, lod), m = T(Math.sin(a) * d, 0, VC + Math.cos(a) * d, a); for (const k in into) into[k].merge(b[k], m); }
  for (let k = 0; k < 4; k++) { const b = gable(lod), a = k * Math.PI / 2, m = T(Math.sin(a) * 4.3, 0, VC + Math.cos(a) * 4.3, a); for (const q in into) into[q].merge(b[q], m); }
  // Sunlight leaks into the inner corners of the buttresses: right at the corner the wall that gives the shade is nearer to the shaded one than the depth bias of the shadow
  // map, which draws a bright broken line up the tower. Panels inside the brickwork, a good way behind its face, cast the shadow there. Nobody can see them.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const t of [0, 1]) for (const a of [3.66, 3.99]) for (const [y0, y1, z1] of [[12.8, 22, 5.6], [22, 31, 5.2], [31, 41.2, 4.7]]) {
    const P = (z, y) => (t ? [sx * z, y, VC + sz * a] : [sx * a, y, VC + sz * z]), q = [P(3.6, y0), P(z1, y0), P(z1, y1), P(3.6, y1)], m = { c: [1, 1, 1], u: [[0, 0], [0, 0], [0, 0], [0, 0]] }; K.brick.quad(...q, m); K.brick.quad(...q.reverse(), m); }
  corners(K, lod); caps(K.stone, lod); stage(K, C, lod); spire(K, G, lod); const M = K.metal; for (const g of [M, relief]) for (let e = 0; e < g.e.length; e += 4) if (g.e[e] === 0 && g.e[e + 1] === 0) g.e[e + 1] = 0.7;
  return { stone: K.stone, relief, band, metal: M, brick: K.brick, gold: G, clock: C };
}
