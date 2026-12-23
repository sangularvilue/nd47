// The Basilica interior itself: nave of five bays, transept, chancel with polygonal apse and ambulatory, four side chapels, Lady Chapel,
// organ gallery, high altar with its tabernacle tower, pews, lamps and candles. Everything is generated; nothing here is loaded.
import * as THREE from 'three';
import { K, M, Mesher, V, T, box, sweep, lathe, prism, arch, prof, cell, rib, ribLine, halfRib, Wall, outline, halfAt, raw, rolls, stack } from './kit.js';
import { P, FLOOR as F, NAVE, WIN, AISLE_WINDOWS, CHOIR, PEWS, chapelRing, ladyEnd, DOOR, RUNNER } from './plan.js';
import { robedFigure } from '../../figures.js';

const CAP = (r, h) => [[r, 0], [r * 1.25, h * 0.04], [r * 1.25, h * 0.1], [r, h * 0.14], [r * 1.05, h * 0.35], [r * 1.3, h * 0.65], [r * 1.75, h * 0.84], [r * 1.8, h * 0.86], [r * 2, h * 0.9], [r * 2, h], [0, h]];
const BASE = (r) => [[r * 2, 0], [r * 2, r * 1.1], [r * 1.9, r * 1.25], [r * 1.55, r * 1.45], [r * 1.35, r * 1.8], [r * 1.5, r * 2.1], [r * 1.45, r * 2.4], [r * 1.05, r * 2.6], [r, r * 2.8]];

function acanthus(w, h, out, m = 6) { // a deeply cut leaf: lobed edge, raised midrib, tip rolled over. uv: across -1..1, up 0..1 (the shader darkens the cuts)
  const p = [], uv = [], ix = [], n = 4; for (let i = 0; i <= m; i++) { const t = i / m, lobe = i % 2 ? 1 : 0.6, hw = w * 0.5 * (0.6 + 0.62 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.08))) * (i === m ? 0.35 : lobe), curl = t * t; for (let j = 0; j <= n; j++) { const x = j / n * 2 - 1, a = Math.abs(x); p.push(x * hw, h * (t - 0.14 * curl * t * t) + (i % 2 ? a * h * 0.05 : 0), out * (0.22 + 0.95 * curl) - a * a * w * 0.22 + (a === 0.5 ? w * 0.06 : 0) + (j === 2 ? w * 0.05 : 0)); uv.push(x, t); } }
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const q = i * (n + 1) + j; ix.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } return raw(p, uv, ix);
}
function leafGeo(w, h, out) { // one curled capital leaf, foot at the origin, growing up and out along +z
  const p = [], ix = [], nu = 4, nv = 6;
  for (let j = 0; j <= nv; j++) { const t = j / nv, ww = w * (0.55 + 0.75 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.8)) * (1 - 0.35 * t) / 2, z = out * t ** 2.2 * (1 - 0.1 * t) + 0.004, y = h * (Math.sin(t * Math.PI * 0.62) / Math.sin(Math.PI * 0.62) * (t < 0.62 / 0.62 ? 1 : 1)); for (let i = 0; i <= nu; i++) { const s = i / nu * 2 - 1; p.push(s * ww, y - (t > 0.8 ? (t - 0.8) * h * 0.9 : 0), z + 0.12 * w * (1 - s * s) + (i % 2 ? 0.05 * w : 0)); } }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; ix.push(a, a + 1, c, a + 1, c + 1, c); }
  return raw(p, null, ix);
}
function scroll(kind, turns = 1, n = 44) { // [x, y] points of a volute drawn upright, one unit tall, with a spiral at each end: 'S' turns opposite ways, 'C' the same way
  const p = [], k = Math.round(n * 0.38), w = 2.5 * Math.PI * turns, sp = (cx, cy, a, d, r0, inward) => { for (let i = 0; i <= k; i++) { const t = i / k, q = inward ? t : 1 - t, r = r0 * (1 - 0.8 * q ** 0.8), g = a + d * w * q; p.push([cx + r * Math.cos(g), cy + r * Math.sin(g)]); } };
  sp(0.17, 0.17, Math.PI, 1, 0.17, false); const m = n - 2 * k; for (let i = 1; i < m; i++) { const t = i / m; p.push([(kind === 'S' ? -0.05 * Math.sin(t * Math.PI * 2) : -0.07 * Math.sin(t * Math.PI)), 0.17 + 0.69 * t]); }
  if (kind === 'S') sp(-0.13, 0.86, 0, 1, 0.13, true); else sp(0.14, 0.86, Math.PI, -1, 0.14, true); return p;
}
function baroque(b, st, W, z, Y, lite) { // the gilt upper part: a stepped base, piers with volutes, an arched glory of separate rays, a scrolled crest. Own design
  const g = Y + 1.0, B = lite ? 24 : 44, pr = (t) => [[-t, -t * 1.1], [-t, t * 0.8], [-t * 0.35, t * 1.3], [t * 0.35, t * 1.3], [t, t * 0.8], [t, -t * 1.1]];
  const vol = (kind, h, x, y, rot, mir, zz, t, turns = 1) => { const c = Math.cos(rot), s = Math.sin(rot); b.add(sweep(scroll(kind, turns, B).map(([u, v]) => { const X = u * h * mir, W2 = v * h; return V(x + X * c - W2 * s, y + X * s + W2 * c, zz); }), V(0, 0, 1), pr(t), true), M.gold); };
  const f = W([-1, z - 0.02], [1, z - 0.02]), c = z - 0.05;
  b.add(box(1.96, 0.05, 0.5), M.gold, T(0, g + 0.045, z - 0.06)); b.add(box(1.84, 0.2, 0.42), M.gild, T(0, g + 0.17, z - 0.06)); b.add(box(1.96, 0.04, 0.5), M.gold, T(0, g + 0.29, z - 0.06)); const t0 = g + 0.31;
  b.add(box(0.44, 0.36, 0.2), M.gold, T(0, t0 + 0.18, z)); b.add(box(0.5, 0.04, 0.26), M.gold, T(0, t0 + 0.37, z)); b.add(box(0.26, 0.26, 0.02), M.gild, T(0, t0 + 0.17, z + 0.105)); b.add(box(0.03, 0.2, 0.02), M.gold, T(0, t0 + 0.17, z + 0.12)); b.add(box(0.12, 0.03, 0.02), M.gold, T(0, t0 + 0.21, z + 0.12));
  b.add(f.sweepArch(1, 0.5, t0 + 0.72, 0.5, [[-0.02, -0.08], [-0.02, 0.04], [0.015, 0.07], [0.05, 0.03], [0.1, 0.03], [0.13, 0.07], [0.17, 0.03], [0.17, -0.08]], 0, t0, lite ? 8 : 16), M.gold);
  b.add(f.sweepArch(1, 0.72, t0 + 0.98, 0.56, [[-0.02, -0.08], [-0.02, 0.05], [0.03, 0.09], [0.08, 0.05], [0.1, -0.08]], 0, null, lite ? 8 : 16), M.gold);
  if (!lite) { const lf = acanthus(0.09, 0.13, 0.035, 3); for (let i = 0; i <= 18; i++) { const a = Math.PI * i / 18, x = Math.cos(a), h = Math.sin(a); b.add(lf, M.foliage, new THREE.Matrix4().multiplyMatrices(T(x * 0.775, t0 + 0.98 + h * 0.61, z + 0.075), new THREE.Matrix4().makeRotationZ(a - Math.PI / 2))); b.add(new THREE.OctahedronGeometry(0.02, 0), M.gold, T(x * 0.565, t0 + 0.72 + h * 0.565, z + 0.06)); } }
  { const y = t0 + 0.72, n = 32; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, l = i % 2 ? 0.25 : 0.33, r = new THREE.ConeGeometry(0.021, l, 4); r.rotateY(Math.PI / 4).scale(1, 1, 0.45).translate(0, 0.14 + l / 2, 0); b.add(r, M.gold, new THREE.Matrix4().multiplyMatrices(T(0, y, c), new THREE.Matrix4().makeRotationZ(a))); }
    b.add(new THREE.TorusGeometry(0.13, 0.022, 6, lite ? 14 : 26), M.gold, T(0, y, c + 0.01)); b.add(new THREE.CylinderGeometry(0.115, 0.115, 0.02, 24).rotateX(Math.PI / 2), M.ivory, T(0, y, c + 0.01)); }
  for (const s of [-1, 1]) {
    b.add(box(0.15, 0.96, 0.17), M.gild, T(s * 0.74, t0 + 0.5, z - 0.05)); b.add(box(0.21, 0.07, 0.23), M.gold, T(s * 0.74, t0 + 0.035, z - 0.05)); b.add(box(0.21, 0.05, 0.23), M.gold, T(s * 0.74, t0 + 0.98, z - 0.05)); b.add(box(0.25, 0.035, 0.27), M.gold, T(s * 0.74, t0 + 1.02, z - 0.05));
    st.push([s * 0.76, t0 + 1.04, z - 0.05, -s * 0.35, 0.44, 1]); vol('S', 0.98, s * 0.93, t0 + 0.02, 0, s, z - 0.04, 0.03); vol('C', 0.5, s * 1.03, t0 + 0.0, 0, -s, z + 0.03, 0.022);
    vol('S', 0.52, s * 0.62, t0 + 1.2, s * 0.62, -s, z + 0.02, 0.026); vol('C', 0.34, s * 0.09, t0 + 1.52, s * 0.35, s, z + 0.03, 0.022); vol('C', 0.3, s * 0.33, t0 + 1.02, s * 1.0, s, z + 0.05, 0.016, 0.9);
    vol('S', 0.6, s * 0.84, Y + 0.16, 0, s, z + 0.43, 0.036); vol('C', 0.3, s * 0.4, Y + 0.3, s * 0.9, s, z + 0.42, 0.016, 0.9); vol('C', 0.3, s * 0.68, Y + 0.3, -s * 0.2, -s, z + 0.42, 0.014, 0.9);
  }
  { const y = Y + 0.45; b.add(new THREE.TorusGeometry(0.15, 0.018, 6, 24), M.gold, T(0, y, z + 0.42)); for (let i = 0; i < 16; i++) { const r = new THREE.ConeGeometry(0.014, 0.13, 4); r.scale(1, 1, 0.5).translate(0, 0.095, 0); b.add(r, M.gold, new THREE.Matrix4().multiplyMatrices(T(0, y, z + 0.42), new THREE.Matrix4().makeRotationZ(i / 16 * Math.PI * 2))); } }
  const y = t0 + 1.62; for (let i = -2; i <= 2; i++) b.add(acanthus(0.15, 0.34 - Math.abs(i) * 0.05, 0.05, 5), M.foliage, new THREE.Matrix4().multiplyMatrices(T(0, y, z + 0.02), new THREE.Matrix4().makeRotationZ(-i * 0.5))); 
}
function motherAndChild(b, m, h, lite) { // a crowned Mary with the Child on her left arm, sculpted here from a few lofted rings: weight on one leg, folds deepening towards the hem
  const s = lite ? 24 : 48, put = (g, mat, q = new THREE.Matrix4()) => b.add(g, mat, new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeScale(h, h, h).multiply(q)));
  const loft = (rows, a0 = 0, a1 = Math.PI * 2, n = s) => { const p = [], ix = []; for (const [y, rx, rz, cx, cz, f, k, ph = 0, op = a0] of rows) for (let i = 0; i <= n; i++) { const a = op + (a1 - a0 + 2 * (a0 - op)) * i / n, d = 1 + f * (Math.sin(a * k + ph) + 0.45 * Math.sin(a * (k * 2 - 3) + ph * 2)); p.push(cx + Math.sin(a) * rx * d, y, cz + Math.cos(a) * rz * d); } for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) { const q = j * (n + 1) + i; ix.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } return raw(p, null, ix); };
  const tube = (pts, r) => { const c = new THREE.CatmullRomCurve3(pts.map((q) => V(...q))), n = 10, g = new THREE.TubeGeometry(c, n, 1, 8), P2 = g.attributes.position; for (let i = 0; i <= n; i++) { const o = c.getPointAt(i / n), R = r[0] + (r[1] - r[0]) * i / n; for (let j = 0; j <= 8; j++) { const q = i * 9 + j; P2.setXYZ(q, o.x + (P2.getX(q) - o.x) * R, o.y + (P2.getY(q) - o.y) * R, o.z + (P2.getZ(q) - o.z) * R); } } g.computeVertexNormals(); return g; };
  const ball = (x, y, z, r, sy = 1) => { const g = new THREE.SphereGeometry(r, 16, 12); g.scale(1, sy, 1).translate(x, y, z); return g; };
  put(loft([[0, 0.15, 0.13, 0, 0, 0.09, 9], [0.03, 0.155, 0.135, 0, 0, 0.1, 9], [0.2, 0.125, 0.11, 0.008, 0, 0.08, 9, 0.3], [0.4, 0.105, 0.09, 0.02, 0.005, 0.045, 9, 0.6], [0.53, 0.083, 0.068, 0.012, 0.005, 0.02, 9, 0.8], [0.6, 0.088, 0.07, 0.004, 0.008, 0.012, 9, 1], [0.7, 0.092, 0.066, -0.002, 0.004, 0.006, 9, 1], [0.76, 0.075, 0.05, -0.002, 0, 0, 9], [0.79, 0.034, 0.032, 0, 0.002, 0, 9], [0.84, 0.028, 0.028, 0.002, 0.006, 0, 9]]), M.ivory);
  put(loft([[0.04, 0.18, 0.155, 0, -0.012, 0.1, 8, 1, 0.8], [0.2, 0.16, 0.14, 0.006, -0.012, 0.09, 8, 1.3, 0.75], [0.4, 0.146, 0.125, 0.012, -0.01, 0.06, 8, 1.7, 0.6], [0.55, 0.146, 0.112, 0.008, -0.004, 0.035, 8, 2, 0.6], [0.66, 0.142, 0.1, 0, 0, 0.02, 8, 2.2, 0.55], [0.735, 0.118, 0.082, 0, 0, 0.01, 8, 2.2, 0.45], [0.785, 0.076, 0.066, 0, 0, 0.005, 8, 2.2, 0.5], [0.83, 0.06, 0.06, 0.002, 0, 0, 8, 0, 0.62], [0.88, 0.06, 0.062, 0.002, 0.002, 0, 8, 0, 0.66], [0.925, 0.056, 0.06, 0.002, 0.004, 0, 8, 0, 0.5], [0.95, 0.044, 0.05, 0.002, 0.002, 0, 8, 0, 0.2], [0.968, 0.004, 0.004, 0.002, 0, 0, 8, 0, 0.1]], 0.75, Math.PI * 2 - 0.75), M.mantle); // the mantle, open in front, drawn up over the head
  { const g = new THREE.SphereGeometry(0.05, 18, 12); g.scale(1, 1.2, 0.95).translate(0.002, 0.897, -0.002); put(g, M.honey); } // hair
  { const g = new THREE.SphereGeometry(0.043, 24, 20), q = g.attributes.position, e2 = (x, y, a, b2) => Math.exp(-((x / a) ** 2) - (y / b2) ** 2); for (let i = 0; i < q.count; i++) { let x = q.getX(i), y = q.getY(i), z = q.getZ(i); if (z > 0) z += 0.011 * e2(x, y + 0.001, 0.006, 0.011) - 0.006 * (e2(x - 0.016, y - 0.009, 0.009, 0.005) + e2(x + 0.016, y - 0.009, 0.009, 0.005)) + 0.003 * e2(x, y + 0.02, 0.01, 0.004) - 0.002 * e2(x, y + 0.0225, 0.012, 0.0015) + 0.003 * e2(x, y + 0.034, 0.012, 0.008); q.setXYZ(i, x * (y < 0 ? 1 + y * 5 : 1), y * 1.28, z); } g.computeVertexNormals(); g.rotateX(0.12).rotateY(0.18).translate(0.002, 0.887, 0.014); put(g, M.skin); }
  const hand = (x, y, z, ry, rz) => { const g = new THREE.SphereGeometry(0.02, 10, 8); g.scale(1.5, 0.6, 0.9).rotateZ(rz).rotateY(ry).translate(x, y, z); put(g, M.skin); };
  put(tube([[-0.1, 0.735, 0.005], [-0.142, 0.63, 0.05], [-0.1, 0.545, 0.115], [0.0, 0.535, 0.15]], [0.043, 0.022]), M.mantle); hand(0.03, 0.536, 0.155, -0.2, 0.05);
  put(tube([[0.1, 0.735, 0.005], [0.152, 0.63, 0.04], [0.142, 0.545, 0.1], [0.115, 0.53, 0.135]], [0.043, 0.024]), M.mantle); hand(0.095, 0.53, 0.15, 0.5, 0);
  const cx = 0.105, cz = 0.085; put(loft([[0.53, 0.045, 0.05, cx - 0.01, cz + 0.02, 0.07, 7], [0.6, 0.05, 0.046, cx, cz + 0.008, 0.05, 7], [0.68, 0.04, 0.034, cx + 0.002, cz, 0.02, 7], [0.735, 0.034, 0.026, cx + 0.002, cz - 0.002, 0, 7], [0.752, 0.014, 0.014, cx, cz, 0, 7]], 0, Math.PI * 2, 24), M.ivory); put(ball(cx - 0.002, 0.785, cz + 0.002, 0.031, 1.15), M.skin);
  put(tube([[cx - 0.03, 0.725, cz], [cx - 0.05, 0.735, cz + 0.045], [cx - 0.052, 0.775, cz + 0.06]], [0.013, 0.009]), M.ivory); put(tube([[cx + 0.03, 0.72, cz], [cx + 0.045, 0.68, cz + 0.035], [cx + 0.02, 0.665, cz + 0.06]], [0.013, 0.009]), M.ivory); for (const e of [-0.018, 0.016]) put(tube([[cx + e, 0.555, cz + 0.055], [cx + e, 0.5, cz + 0.06], [cx + e, 0.475, cz + 0.075]], [0.015, 0.01]), M.skin);
  const crown = (x, y, z, r, k) => { put(lathe([[r, 0], [r * 1.12, k * 0.12], [r * 1.05, k * 0.25], [r * 1.18, k * 0.5]], 16), M.gold, T(x, y, z)); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, g = new THREE.ConeGeometry(k * 0.15, k * 0.6, 4); g.translate(Math.sin(a) * r * 1.2, k * 0.72, Math.cos(a) * r * 1.2); put(g, M.gold, T(x, y, z)); put(ball(x + Math.sin(a) * r * 1.2, y + k * 1.04, z + Math.cos(a) * r * 1.2, k * 0.09), M.gold); } };
  crown(0.002, 0.945, -0.002, 0.046, 0.075); crown(cx - 0.002, 0.808, cz, 0.024, 0.04);
}
function shaft(b, x, z, r, y0, y1, { seg = 12, mat = M.shaft, cap = true, base = true, ch = 0.6, leaves = 6, a0 = 0, lite = false } = {}) { // slim painted shaft: gilded leaf capital under a mauve-grey block
  const wood = base && y0 === F, yb = wood ? y0 + 1.3 : base ? y0 + r * 1.6 : y0, yc = cap ? y1 - ch : y1, hb = ch * 0.7;
  b.add(lathe([[r, yb - 0.02], [r, yc]], seg), mat, T(x, 0, z));
  if (wood) b.add(lathe([[r * 1.75, 0], [r * 1.75, 0.16], [r * 1.5, 0.2], [r * 1.5, 1.16], [r * 1.75, 1.2], [r * 1.75, 1.27], [r * 1.1, 1.32]], seg), M.honey, T(x, y0, z)); else if (base) b.add(lathe([[0, -r * 2.6], [r * 0.5, -r * 2.2], [r * 1.5, -r * 0.5], [r * 1.7, 0], [r * 1.7, r * 0.5], [r, r * 1.6]], seg), M.gold, T(x, y0, z)); // a gilded corbel where it does not reach the floor
  if (!cap) return;
  b.add(lathe([[r, 0], [r * 1.2, 0.012], [r * 1.2, 0.04], [r, 0.055], [r * 1.02, hb * 0.5], [r * 1.35, hb]], seg), M.cut, T(x, yc, z)); b.add(lathe([[r * 1.35, hb], [r * 1.62, hb + 0.015], [r * 1.62, ch * 0.8], [r * 1.85, ch * 0.86], [r * 1.85, ch], [0, ch]], seg), M.block, T(x, yc, z)); for (let t = 0; t < 2; t++) { if (lite) { leaves = 4; if (!t) continue; } const g = acanthus(r * 1.35, hb * (t ? 0.95 : 0.6), r * (t ? 1.1 : 0.7), 4); for (let i = 0; i < leaves; i++) { const a = a0 + (i + t * 0.5) / leaves * Math.PI * 2; b.add(g, M.foliage, new THREE.Matrix4().multiplyMatrices(T(x, yc + hb * 0.06, z, a), T(0, 0, r * 0.95))); } }
}
const octa = (r, h) => prism(8, r / Math.cos(Math.PI / 8), r / Math.cos(Math.PI / 8), h);

function pierGeo(R, top, lite, n = 8) { // a cluster of slim shafts on a tall wooden base, under a leafy capital and a moulded block
  const b = new Mesher(), r1 = R * Math.sin(Math.PI / n) * 0.62, r2 = r1 * 0.42, sg = lite ? 5 : 8, A = rolls(R, n, r1, r2, sg, lite ? 3 : 4), B = rolls(R * 1.07, n, r1 * 1.22, r2, 3, 2), flat = (g) => { const q = g.toNonIndexed(); q.computeVertexNormals(); q.setIndex([...Array(q.attributes.position.count).keys()]); return q; }, ch = 1.0, y = top - ch, all = [...A.big, ...A.little];
  const bs = [...B.big, ...B.little], base = (l, m) => b.add(flat(stack(bs, l)), m); // straight boarded panels round every shaft, moulded at foot and rim
  base([[F, 1.05], [F + 0.16, 1.05], [F + 0.19, 1.0]], M.darkv); base([[F + 0.19, 1.0], [F + 1.1, 1.0]], M.honey); base([[F + 1.1, 1.0], [F + 1.12, 1.035], [F + 1.16, 1.035], [F + 1.19, 1.07], [F + 1.25, 1.07], [F + 1.3, 0.9]], M.darkv);
  b.add(stack(A.big, [[F + 1.25, 1], [y, 1]]), M.shaft); b.add(stack(A.little, [[F + 1.25, 1], [y, 1]]), M.core);
  b.add(stack(all, [[y - 0.03, 1], [y - 0.02, 1.05], [y + 0.03, 1.05], [y + 0.04, 1]]), M.gold); b.add(stack(all, [[y, 1], [y + 0.3, 1.02], [y + 0.52, 1.1], [y + 0.62, 1.16]]), M.cut);
  b.add(stack(all, [[y + 0.62, 1.2], [y + 0.63, 1.27], [y + 0.67, 1.27]]), M.gold); b.add(stack(all, [[y + 0.67, 1.24], [y + 0.69, 1.29], [y + 0.86, 1.29], [y + 0.9, 1.37], [top, 1.37]]), M.block);
  const m = lite ? 3 : 6, L1 = acanthus(r1 * 1.5, 0.3, 0.1, m), L2 = acanthus(r1 * 1.7, 0.42, 0.15, m), L3 = acanthus(r1 * 1.25, 0.34, 0.2, m);
  for (let i = 0; i < n; i++) for (const [da, g, y1, q] of [[-0.55, L1, 0.02, 0.96], [0.55, L1, 0.02, 0.96], [0, L2, 0.13, 1.0], [-0.95, L2, 0.17, 0.98], [-0.42, L3, 0.31, 1.12], [0.42, L3, 0.31, 1.12], [1.0, L3, 0.33, 1.1]]) { const a = i / n * Math.PI * 2, x = Math.cos(a) * (R - r1), z = Math.sin(a) * (R - r1); b.add(g, M.foliage, new THREE.Matrix4().multiplyMatrices(T(x, y + y1, z, Math.PI / 2 - a + da), T(0, 0, r1 * q))); }
  return b.geometry();
}

function pewGeo(L, lite) { // honey oak: plain square ends with a small carved panel, sloped back, kneeler, books in the rack; faces north (-z)
  const b = new Mesher(), end = new THREE.Shape(), Q = (x, y) => end.lineTo(x, y);
  end.moveTo(-0.27, 0); Q(0.3, 0); Q(0.3, 0.98); end.quadraticCurveTo(0.3, 1.02, 0.26, 1.02); Q(0.05, 1.02); end.quadraticCurveTo(0.01, 1.02, 0, 0.97); end.quadraticCurveTo(-0.03, 0.72, -0.21, 0.66); end.quadraticCurveTo(-0.27, 0.64, -0.27, 0.58); end.closePath();
  const g = new THREE.ExtrudeGeometry(end, { depth: 0.065, bevelEnabled: !lite, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 4 }); g.rotateY(-Math.PI / 2);
  const slab = (w, h, d, x, y, z, rx = 0, m = M.oak) => b.add(box(w, h, d), m, new THREE.Matrix4().multiplyMatrices(T(x, y, z), new THREE.Matrix4().makeRotationX(rx)));
  for (const s of [-1, 1]) { b.add(g, M.honey, T(s * L / 2 + 0.0325, 0, 0)); const X = s * (L / 2 + 0.042); slab(0.02, 0.1, 0.6, X, 0.05, 0.015, 0, M.dark);
    if (!lite) for (const z of [0.1, 0.2]) { const o = new THREE.ShapeGeometry(new THREE.Shape(outline(0.036, 0.7, 0.86, 0.07, 4).map(([x, y]) => new THREE.Vector2(x, y)))); o.rotateY(s * Math.PI / 2); b.add(o, M.dark, T(X + s * 0.0015, 0, z)); } }
  slab(L, 0.035, 0.42, 0, 0.44, -0.03, 0.05); slab(L, 0.5, 0.025, 0, 0.68, 0.19, 0.16); slab(L, 0.06, 0.075, 0, 0.955, 0.235); slab(L, 0.32, 0.02, 0, 0.26, 0.16);
  slab(L - 0.1, 0.1, 0.02, 0, 0.7, 0.31); slab(L - 0.1, 0.014, 0.1, 0, 0.65, 0.265); // book rack on the back
  slab(L - 0.16, 0.05, 0.13, 0, 0.17, 0.42, 0, M.dark); for (const x of [-0.35, 0.35]) slab(0.05, 0.15, 0.09, x * L, 0.075, 0.42, 0, M.dark);
  if (!lite) for (let i = 0; i < Math.floor(L * 1.6); i++) { const x = -L / 2 + 0.35 + i * 0.6 + Math.sin(i * 7.3 + L) * 0.12; if (Math.abs(x) < L / 2 - 0.1) slab(0.15, 0.2, 0.032, x, 0.765, 0.272, 0.1, i % 3 ? M.book : M.linen); }
  return b.geometry();
}

function lampGeo() { // slim lantern: a tube of white glass between two bands of pierced metal; origin at the bottom finial
  const b = new Mesher(), n = 8, r = 0.078;
  b.add(lathe([[0, 0], [0.018, 0.015], [0.03, 0.04], [0.014, 0.06], [0.055, 0.09], [r + 0.012, 0.13], [r + 0.012, 0.17], [r, 0.18]], 12), M.tin); b.add(lathe([[r, 0.86], [r + 0.014, 0.87], [r + 0.014, 0.92], [r * 0.8, 0.95], [0.03, 1.03], [0.012, 1.1], [0, 1.1]], 12), M.tin);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = (i + 1) / n * Math.PI * 2, w = new Wall([Math.cos(c) * (r + 0.006), Math.sin(c) * (r + 0.006)], [Math.cos(a) * (r + 0.006), Math.sin(a) * (r + 0.006)]), pr = [[-0.005, 0], [0, 0.007], [0.005, 0]]; b.add(box(0.008, 0.7, 0.008), M.tin, T(Math.cos(a) * (r + 0.004), 0.52, Math.sin(a) * (r + 0.004)));
    b.add(sweep(w.archLine(w.L / 2, w.L / 2, 0.72, 0.07, 0, 3), w.side, pr), M.tin); b.add(new THREE.OctahedronGeometry(0.014, 0), M.tin, T(Math.cos(a) * (r + 0.014), 0.94, Math.sin(a) * (r + 0.014), 0, [1, 2, 1])); }
  return { solid: b.geometry(), glow: prism(12, r - 0.004, r - 0.004, 0.7, 0.17) };
}

// Gothic micro-architecture for altars and organ
function pinnacle(b, x, y, z, w, h, m = M.gold, crockets = 4) {
  b.add(box(w, h * 0.42, w), m, T(x, y + h * 0.21, z)); b.add(box(w * 1.3, w * 0.22, w * 1.3), m, T(x, y + h * 0.42, z));
  const sp = prism(4, w * 0.72, 0.004, h * 0.52, 0); b.add(sp, m, T(x, y + h * 0.43, z));
  for (const s of [0, 1, 2, 3]) b.add(raw([-w * 0.5, 0, 0, w * 0.5, 0, 0, 0, w * 1.1, 0], null, [0, 1, 2]), m, new THREE.Matrix4().multiplyMatrices(T(x, y + h * 0.42, z, s * Math.PI / 2), T(0, 0, w * 0.6)));
  for (let i = 0; i < crockets; i++) { const t = (i + 0.6) / (crockets + 0.8), q = w * 0.55 * (1 - t); for (const s of [0, 1, 2, 3]) { const a = s * Math.PI / 2 + Math.PI / 4; b.add(new THREE.OctahedronGeometry(w * 0.13, 0), m, T(x + Math.cos(a) * q * 1.35, y + h * (0.43 + 0.52 * t), z + Math.sin(a) * q * 1.35)); } }
  b.add(new THREE.OctahedronGeometry(w * 0.2, 0), m, T(x, y + h * 0.97, z, 0, [1, 1.5, 1]));
}
function gable(b, wall, s, w, y, h, d, m = M.gold) { // steep crocketed gable over an arch
  const A = wall.at(s - w / 2, y, d), C = wall.at(s, y + h, d), B = wall.at(s + w / 2, y, d); b.add(sweep([A, V().lerpVectors(A, C, 0.5), C], wall.side, [[-0.03, -0.025], [-0.03, 0.02], [0.03, 0.02], [0.03, -0.025]], true), m); b.add(sweep([C, V().lerpVectors(C, B, 0.5), B], wall.side, [[-0.03, -0.025], [-0.03, 0.02], [0.03, 0.02], [0.03, -0.025]], true), m);
  for (let i = 1; i < 5; i++) for (const e of [A, B]) { const q = V().lerpVectors(e, C, i / 5); b.add(new THREE.OctahedronGeometry(w * 0.045, 0), m, T(q.x, q.y + w * 0.04, q.z)); }
  b.add(new THREE.OctahedronGeometry(w * 0.08, 0), m, T(C.x, C.y + w * 0.08, C.z, 0, [1, 1.7, 1]));
}
function candle(b, fl, x, y, z, h, r = 0.022, stick = 0) {
  if (stick) b.add(lathe([[r * 4, 0], [r * 4, 0.015], [r * 1.6, 0.06], [r * 0.7, 0.1], [r * 0.6, stick * 0.45], [r * 1.5, stick * 0.5], [r * 0.6, stick * 0.55], [r * 0.7, stick * 0.88], [r * 2.2, stick * 0.96], [r * 2.2, stick], [0, stick]], 12), M.gold, T(x, y, z));
  b.add(lathe([[r, 0], [r, h - 0.004], [r * 0.7, h], [0, h - 0.006]], 10), M.wax, T(x, y + stick, z)); fl.push([x, y + stick + h + 0.028, z, 1]);
}

export async function buildModel(atlas, { lite = false, tick = async () => {} } = {}) { // tick: a chance to give the frame back
  const b = new Mesher(), st = [], glass = { p: [], n: [], u: [], a: [], i: [] }, flames = [], lamps = [], chairs = [], black = [], pools = [], sides = [-1, 1], n0 = lite ? 0.6 : 1;
  const Vlt = (a, k) => b.add(a, k), nr = Math.round(12 * n0), nq = Math.round(16 * n0) & ~1;
  let webs = 0; const web = (C, A, B, S, H, m) => Vlt(cell(C, A, B, S, H, nr, nq), { ...m, c: [Math.hypot((A[0] + B[0]) / 2 - C[0], (A[1] + B[1]) / 2 - C[1]) / 10, Math.hypot(B[0] - A[0], B[1] - A[1]) / 20, S > 9 ? 0.55 + 0.1 * (webs++ * 2 % 5) : 0] }); // size of the web, and whether angels are painted on it
  const bay = (cu, cv, hu, hv, S, H, m, rk = 1, rm = M.rib, boss = 1) => {
    const C = [cu, cv], q = [[cu - hu, cv - hv], [cu + hu, cv - hv], [cu + hu, cv + hv], [cu - hu, cv + hv]];
    for (let i = 0; i < 4; i++) { web(C, q[i], q[(i + 1) % 4], S, H, m); b.add(halfRib(q[i], C, S, H, rk, nr), rm); }
    b.add(ribLine([cu - hu, cv], [cu + hu, cv], S, H, rk * 0.6, 2, true), rm); b.add(ribLine([cu, cv - hv], [cu, cv + hv], S, H, rk * 0.6, 2, true), rm);
    if (boss) { b.add(lathe([[0, -0.3 * rk], [0.12 * rk, -0.27 * rk], [0.26 * rk, -0.16 * rk], [0.3 * rk, -0.1 * rk], [0.3 * rk, 0]], 16), M.gold, T(cu, S + H, cv)); for (let i = 0; i < 8; i++) b.add(leafGeo(0.13 * rk, 0.2 * rk, 0.12 * rk), M.gold, new THREE.Matrix4().multiplyMatrices(T(cu, S + H - 0.16 * rk, cv, i * Math.PI / 4), new THREE.Matrix4().makeRotationX(1.75).setPosition(0, 0, 0.12 * rk))); }
  };
  const polyVault = (C, ring, S, H, m, rk = 0.8, close = false) => { const n = ring.length; for (let i = 0; i < (close ? n : n - 1); i++) web(C, ring[i], ring[(i + 1) % n], S, H, m); for (const q of ring) b.add(halfRib(q, C, S, H, rk, nr), M.rib); b.add(lathe([[0, -0.3 * rk], [0.2 * rk, -0.2 * rk], [0.3 * rk, 0]], 14), M.gold, T(C[0], S + H, C[1])); };

  // ---- glass
  const quad = (w, s0, s1, y0, y1, d, r, tone, sun, hw0, hw1, sc) => { // a strip of glazing, optionally narrowing to half-widths hw0 (foot) and hw1 (head) about sc
    const k = glass.p.length / 3, L = hw0 == null ? [s0, s1, s0, s1] : [Math.max(s0, sc - hw0), Math.min(s1, sc + hw0), Math.max(s0, sc - hw1), Math.min(s1, sc + hw1)], Y = [y0, y0, y1, y1];
    for (let i = 0; i < 4; i++) { const q = w.at(L[i], Y[i], d), fx = Math.max(0, Math.min(1, (L[i] - s0) / (s1 - s0))); glass.p.push(q.x, q.y, q.z); glass.n.push(w.side.x, 0, w.side.z); glass.u.push(r[0] + (r[2] - r[0]) * fx, r[1] + (r[3] - r[1]) * (i > 1 ? 1 : 0)); glass.a.push(tone, sun ? 1 : 0); }
    glass.i.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  };
  const sub = (r, x0, y0, x1, y1) => [r[0] + (r[2] - r[0]) * x0, r[1] + (r[3] - r[1]) * y0, r[0] + (r[2] - r[0]) * x1, r[1] + (r[3] - r[1]) * y1];
  const strips = (w, s, hw, y0, S, H, top, d, r, tone, sun, m = 6) => { for (let y = y0; y < top - 0.01;) { const e = Math.min(top, y + (y < S ? S - y : (top - S) / m)); quad(w, s - hw, s + hw, y, e, d, sub(r, 0, 0, 1, 1), tone, sun, halfAt(hw, S, H, y), halfAt(hw, S, H, e), s); y = e; } };
  const bar = (path, w, r = 0.045, m = M.stone) => b.add(sweep(path, w.side, [[-r, 0.02], [-r * 1.1, -r * 0.5], [0, -r * 1.1], [r * 1.6, -r * 0.6], [r * 1.9, 0], [r * 1.6, r * 0.6], [0, r * 1.1], [-r * 1.1, r * 0.5], [-r, -0.02]]), m);
  const ring = (w, s, y, r, d, t = 0.05) => { const p = []; for (let i = 0; i <= 24; i++) { const a = -i / 24 * Math.PI * 2; p.push(w.at(s + Math.cos(a) * r, y + Math.sin(a) * r, d)); } bar(p, w, t); };
  // splayed opening: outline at the wall face to a smaller one at the glass
  const splay = (w, s, hw, y0, S, H, e, d, m = M.shaft, sill = true) => {
    const A = outline(hw + e, y0 - e * 0.9, S, H + e, 10), C = outline(hw, y0, S, H, 10), p = [], ix = [], n = A.length;
    A.push(A[0]); C.push(C[0]); for (let i = 0; i <= n; i++) { const q = w.at(s + A[i][0], A[i][1], 0), t = w.at(s + C[i][0], C[i][1], d); p.push(q.x, q.y, q.z, t.x, t.y, t.z); }
    for (let i = 0; i < n; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    let g = raw(p, null, ix).toNonIndexed(); const f = (g2) => { g2.computeVertexNormals(); g2.setIndex([...Array(g2.attributes.position.count).keys()]); return g2; }; g = f(g);
    const c = w.at(s, (y0 + S) / 2, 0), N = g.attributes.normal, Q = g.attributes.position; let t = 0; for (let i = 0; i < N.count; i++) t += (c.x - Q.getX(i)) * N.getX(i) + (c.y - Q.getY(i)) * N.getY(i) + (c.z - Q.getZ(i)) * N.getZ(i);
    if (t < 0) { const a = Q.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const x = a[i + k]; a[i + k] = a[i + 3 + k]; a[i + 3 + k] = x; } f(g); }
    b.add(g, m); b.add(w.sweepArch(s, hw + e, S, H + e, [[-0.02, -0.07], [0.05, -0.07], [0.06, -0.02], [0.02, 0.03], [-0.03, 0.02]], 0, y0 - e * 0.9, 10), M.rib);
    if (sill) b.add(box(hw * 2 + e * 2 + 0.3, 0.1, 0.34), M.shaft, new THREE.Matrix4().multiplyMatrices(w.m, T(s, y0 - e * 0.9 - 0.05, 0.05))); if (sill) b.add(box(hw * 2 + e * 2 + 0.2, 0.09, 0.2), M.stone, new THREE.Matrix4().multiplyMatrices(w.m, T(s, y0 - e * 0.9 - 0.14, 0.03)));
    return { s, w: (hw + e) * 2, y0: y0 - e * 0.9, S, H: H + e };
  };
  const bo = atlas.fo, qu = atlas.qu;
  const sid = [0, 4]; // windows counted along each side, so that neighbours never share a figure
  const twoLight = (w, s, y0, S, H, hw, sun, d = -0.28) => { // four saints: two lights of two tiers under a quatrefoil
    const h = splay(w, s, hw, y0, S, H, 0.24, d), ym = (y0 + S) / 2, g = d + 0.02, sd = w.at(s, 0, 0).x > 0 ? 1 : 0, k = sid[sd]++;
    for (const [i, x] of [[0, -1], [1, 1]]) for (let t = 0; t < 2; t++) { const a = s + (x < 0 ? -hw : 0.03), c = s + (x < 0 ? -0.03 : hw); const lo = t ? ym : y0, hi = t ? S : ym, h = hi - lo, turn = Math.floor((k * 2 + i) / 6) % 2, B = atlas['b' + (k * 2 + i) % 6], flip = (r) => (turn ? [r[2], r[1], r[0], r[3]] : r);
      if (i === t) quad(w, a, c, lo, hi, g, flip(sub(B, 0, 0, 1, 0.84)), 1, sun); // a tall saint under a white canopy
      else { const A = flip(atlas['a' + (k * 2 + t) % 9]), y1 = lo + h * 0.145, y2 = y1 + (c - a) * 1.86; quad(w, a, c, lo, y1, g, flip(sub(atlas['b' + (k * 2 + i + 3) % 6], 0, 0, 1, 0.165)), 1, sun); quad(w, a, c, y1, y2, g, A, 0.95, sun); quad(w, a, c, y2, hi, g, flip(sub(atlas['b' + (k * 2 + i + 1) % 6], 0, 0.7, 1, 0.7 + 0.3 * Math.min(1, (hi - y2) / 1.25))), 1.05, sun); } } // a smaller one in strong colour, with shields below and canopies above
    strips(w, s, hw, S, S, H, S + H, g, bo, 0.9, sun, 8); quad(w, s - 0.32, s + 0.32, S + H * 0.52 - 0.32, S + H * 0.52 + 0.32, g + 0.012, sub(atlas.st, 0.18, 0.1, 0.82, 1), 1.1, sun);
    bar([w.at(s, y0, d + 0.05), w.at(s, (y0 + S) / 2, d + 0.05), w.at(s, S + 0.35, d + 0.05)], w, 0.05); for (const x of [-1, 1]) bar(w.archLine(s + x * hw / 2, hw / 2, S, hw * 0.85, d + 0.05, 7), w); ring(w, s, S + H * 0.52, 0.36, d + 0.05);
    bar(w.archLine(s, hw - 0.03, S, H, d + 0.05, 10, y0), w); b.add(box(hw * 2, 0.05, 0.04), M.iron, new THREE.Matrix4().multiplyMatrices(w.m, T(s, ym, d + 0.05)));
    pools.push({ w, s, y: (y0 + S) / 2 }); return h;
  };
  const oneLight = (w, s, y0, S, H, hw, panels, sun, d = -0.25, e = 0.17) => {
    const h = splay(w, s, hw, y0, S, H, e, d, M.shaft, e > 0.1), g = d + 0.02; let y = y0;
    for (const [n, ph, crop = 1] of panels) { quad(w, s - hw, s + hw, y, y + ph, g, sub(atlas[n], 0, 0, 1, crop), 1, sun); y += ph; if (y < S + H - 0.2) b.add(box(hw * 2, 0.04, 0.04), M.iron, new THREE.Matrix4().multiplyMatrices(w.m, T(s, y, d + 0.04))); }
    if (y < S) quad(w, s - hw, s + hw, y, S, g, sub(qu, 0, 0, 0.32, 1), 0.9, sun); strips(w, s, hw, Math.max(y, S), S, H, S + H, g, bo, 0.95, sun, 6);
    bar(w.archLine(s, hw - 0.03, S, H, d + 0.05, 9, y0), w, 0.04); return h;
  };
  // ---- walls
  const LV = [0, 0.02]; void LV;
  const TOP = P.vS + P.vH + 0.15;
  // a wall down to the floor, with the rail and skirting of its wainscot stopping at the doorways
  const wall = (w, y1, o = {}, m = M.wall, x = 0) => { const g = w.panel(F, y1, o); if (o.pic) frameUV(g, w, ...o.pic); b.add(g, m, null, x); const cuts = (o.notch || []).filter((h) => !h.up).map((h) => [h.s - h.w / 2, h.s + h.w / 2]).sort((p, q) => p[0] - q[0]); let a = 0; for (const [p, q] of [...cuts, [w.L, w.L]]) { if (p - a > 0.05) for (const [h, d, y] of [[0.1, 0.09, F + 1.2], [0.17, 0.05, F + 0.085]]) b.add(box(p - a, h, d), M.dark, new THREE.Matrix4().multiplyMatrices(w.m, T((a + p) / 2, y, d / 2 - 0.005))); a = Math.max(a, q); } };
  const frameUV = (g, w, s, y, pw, ph) => { const U = g.attributes.uv, Q = g.attributes.position, v = V(), im = w.m.clone().invert(); for (let i = 0; i < U.count; i++) { v.fromBufferAttribute(Q, i).applyMatrix4(im); U.setXY(i, (v.x - s) / pw + 0.5, (v.y - y) / ph + 0.5); } return g; };
  const ORDER = [[-0.44, -0.12], [-0.44, 0.02], [-0.38, 0.08], [-0.32, 0.1], [-0.3, 0.06], [-0.27, 0.06], [-0.27, 0.17], [-0.21, 0.24], [-0.13, 0.27], [-0.1, 0.22], [-0.06, 0.25], [0.06, 0.25], [0.1, 0.22], [0.13, 0.27], [0.21, 0.24], [0.27, 0.17], [0.27, 0.06], [0.3, 0.06], [0.32, 0.1], [0.38, 0.08], [0.44, 0.02], [0.44, -0.12]];
  const arcade = (w, s, hw, S, H, foot = null, k = 1) => b.add(w.sweepArch(s, hw, S, H, ORDER.map(([x, y]) => [x * k, y * k]), -0.4 * k, foot, 14), M.rib);
  const W = (a, c) => new Wall(a, c);
  const face = (s, A, B) => (s < 0 ? W(B, A) : W(A, B)); // helper: walls of the west side run the other way round
  const wIdx = { n: 0 };
  for (const s of sides) {
    // arcade between nave and aisle: both faces, drawn north to south
    const U = P.w * s, O = P.wo * s;
    for (let i = 0; i < 5; i++) {
      const v0 = NAVE[i], v1 = NAVE[i + 1], L = v1 - v0, vc = (v0 + v1) / 2, hw = L / 2 - 0.46;
      // the wall must face the nave (towards -s u) and, on its back, the aisle
      const wi = s > 0 ? W([U, v0], [U, v1]) : W([U, v1], [U, v0]), wo = s > 0 ? W([O, v1], [O, v0]) : W([O, v0], [O, v1]), notch = [{ s: L / 2, w: hw * 2, S: P.arcS, H: P.arcH }];
      const cl = [-0.8, 0, 0.8].map((x, q) => oneLight(wi, L / 2 + x, 12.95, 14.1 + (q === 1 ? 0.45 : 0), 0.55, 0.29, [['a' + (i * 3 + q + (s > 0 ? 4 : 0)) % 9, 1.1]], s < 0, -0.2, 0.08)); // the clerestory: three small lancets under a gilt gable
      b.add(frameUV(wi.panel(P.arcS, TOP, { notch, holes: cl }), wi, L / 2, 0, 1, 1), { ...M.frieze, c: [L / 20, 0, 0] }); b.add(wi.sweepArch(L / 2, 1.32, 14.0, 2.1, [[-0.02, -0.07], [0.05, -0.06], [0.08, 0], [0.05, 0.06], [-0.02, 0.07]], 0, 12.66, 8), M.gold); for (const y of [11.98, 12.62]) b.add(box(0.12, 0.07, L), M.shaft, T(U - s * 0.03, y, vc)); b.add(wo.panel(P.arcS, P.arcS + P.ailH + 0.1, { notch }), M.wall); arcade(wi, L / 2, hw, P.arcS, P.arcH);
      // aisle wall and window
      const wa = s > 0 ? W([P.aisle, v0], [P.aisle, v1]) : W([-P.aisle, v1], [-P.aisle, v0]), sw = s > 0 ? WIN[i] - v0 : v1 - WIN[i];
      const lit = i < AISLE_WINDOWS; wall(wa, P.arcS + P.ailH + 0.1, { holes: lit ? [twoLight(wa, sw, 2.95, 9.85, 2.15, 0.98, s < 0)] : [] }, M.wall); if (!lit) sid[s > 0 ? 1 : 0]++; // the figures of the windows beyond stay as they are
      bay(s * (P.wo + P.aisle) / 2, vc, (P.aisle - P.wo) / 2, L / 2, P.arcS, P.ailH, M.sky, 0.75);
      await tick();
    }
    for (let i = 1; i < 5; i++) for (const d of [-0.48, 0.48]) if (wIdx.n < 14) station(s > 0 ? W([P.aisle, NAVE[i] - 1], [P.aisle, NAVE[i] + 1]) : W([-P.aisle, NAVE[i] + 1], [-P.aisle, NAVE[i] - 1]), 1 + d, wIdx.n++); // two by two between the windows
    for (let i = 1; i < 5; i++) { b.add(ribLine([O, NAVE[i]], [s * P.aisle, NAVE[i]], P.arcS, P.ailH, 1.1, nq), M.rib); for (const d of [-0.2, 0, 0.2]) shaft(b, s * (P.aisle - 0.02 - (d ? 0 : 0.1)), NAVE[i] + d, 0.09, 6.9, P.arcS, { ch: 0.7, lite: lite || !!d }); for (const d of [-0.16, 0, 0.16]) { shaft(b, s * (P.w - (d ? 0 : 0.1)), NAVE[i] + d, 0.075, P.arcS + 0.02, P.vS, { ch: 0.62, lite: lite || !!d }); } b.add(box(0.3, 0.08, 0.62), M.block, T(s * (P.w - 0.1), P.vS, NAVE[i])); }
    // aisle ends against the organ front
    wall(s > 0 ? W([P.aisle, 42.2], [P.wo, 42.2]) : W([-P.wo, 42.2], [-P.aisle, 42.2]), 12.7, {}, M.wall); wall(s > 0 ? W([P.aisle, 42.2], [P.w, 42.2]) : W([-P.w, 42.2], [-P.aisle, 42.2]), 9, {}, M.wall);
    door(s > 0 ? W([8.35, 42.15], [6.65, 42.15]) : W([-6.65, 42.15], [-8.35, 42.15]), 1.5, 3.2);
    // ---- transept arm
    await tick();
    const SKY = M.sky, E = s * P.tr, len = P.tr - P.w, hv = (P.tv1 - P.tv0) / 2;
    for (const c of [0, 1]) bay(s * (P.w + len * (c * 2 + 1) / 4), P.tc, len / 4, hv, P.vS, P.vH, M.sky, 1.05);
    b.add(ribLine([s * (P.w + len / 2), P.tv0], [s * (P.w + len / 2), P.tv1], P.vS, P.vH, 1.4, 24), M.rib);
    for (const v of [P.tv0, P.tv1]) for (const u of [P.w + len / 2, P.tr - 0.1]) for (const d of [-0.16, 0, 0.16]) shaft(b, s * (u + d * (u > 16 ? 0.7 : 1)), v + (v > 12 ? -1 : 1) * (d ? 0.02 : 0.12), 0.1, F, P.vS, { ch: 0.7, lite: lite || !!d });
    for (const south of [true, false]) { // side walls of the arm: arch into the aisle, then a tall lancet
      const v = south ? P.tv1 : P.tv0, w = (s > 0) === south ? W([s * P.tr, v], [s * P.w, v]) : W([s * P.w, v], [s * P.tr, v]); const at = (u) => Math.abs(u - w.A[0] * s), ac = at((P.wo + P.aisle) / 2), hw = (P.aisle - P.wo) / 2 - 0.12;
      const h = twoLight(w, at(12.95), 2.95, 9.85, 2.15, 0.98, south && s < 0);
      wall(w, TOP, { notch: [{ s: ac, w: hw * 2, S: P.arcS, H: P.ailH - 0.35 }], holes: [h], pic: [ac, 13.55, 3.5, 4.0] }, M.wall, (south ? 3 : 4) / 255); arcade(w, ac, hw, P.arcS, P.ailH - 0.35, F, 0.6);
      const bk = (s > 0) === south ? W([O, v + (south ? 0.45 : -0.45)], [s * P.aisle, v + (south ? 0.45 : -0.45)]) : W([s * P.aisle, v + (south ? 0.45 : -0.45)], [O, v + (south ? 0.45 : -0.45)]); wall(bk, 12.7, { notch: [{ s: bk.L / 2, w: hw * 2, S: P.arcS, H: P.ailH - 0.35 }] }, M.wall);
    }
    await tick();
    { // the great window
      const w = s > 0 ? W([E, P.tv0], [E, P.tv1]) : W([E, P.tv1], [E, P.tv0]), c = w.L / 2, hw = 2.75, y0 = 7.7, S = 12.3, H = 3.75, d = -0.3, sun = s < 0, g = d + 0.02, h = splay(w, c, hw, y0, S, H, 0.24, d), lw = hw / 2;
      for (let i = 0; i < 4; i++) { const a = c - hw + i * lw; for (let t = 0; t < 2; t++) quad(w, a, a + lw, y0 + t * 2.3, y0 + t * 2.3 + 2.3, g, atlas['a' + (i + t * 4 + (s > 0 ? 3 : 0)) % 9], 1, sun); }
      for (let y = S, k = 0; y < S + H - 0.02; k++) { const e = Math.min(S + H, y + 0.55); quad(w, c - hw, c + hw, y, e, g, sub(qu, 0, (k % 2) * 0.5, 1, (k % 2) * 0.5 + 0.5), 0.9, sun, halfAt(hw, S, H, y), halfAt(hw, S, H, e), c); y = e; }
      const disc = (x, y, r, name, crop) => { const k = glass.p.length / 3, m = 24, R = sub(atlas[name], ...crop); for (let i = 0; i <= m; i++) { const a = i / m * Math.PI * 2, q = i ? w.at(c + x + Math.cos(a) * r, y + Math.sin(a) * r, g + 0.012) : w.at(c + x, y, g + 0.012), fx = i ? 0.5 + Math.cos(a) / 2 : 0.5, fy = i ? 0.5 + Math.sin(a) / 2 : 0.5; glass.p.push(q.x, q.y, q.z); glass.n.push(w.side.x, 0, w.side.z); glass.u.push(R[0] + (R[2] - R[0]) * fx, R[1] + (R[3] - R[1]) * fy); glass.a.push(1.05, sun ? 1 : 0); } for (let i = 1; i <= m; i++) glass.i.push(k, k + i, k + (i % m) + 1); ring(w, c + x, y, r, d + 0.05, 0.055); };
      disc(0, 14.45, 0.92, 'a7', [0, 0.32, 1, 0.86]); disc(-1.4, 13.55, 0.42, 'st', [0.18, 0.1, 0.82, 1]); disc(1.4, 13.55, 0.42, 'fo', [0.1, 0, 0.9, 1]);
      for (let i = 1; i < 4; i++) bar([w.at(c - hw + i * lw, y0, d + 0.05), w.at(c - hw + i * lw, 10, d + 0.05), w.at(c - hw + i * lw, S + (i === 2 ? 0.9 : 0.5), d + 0.05)], w, 0.06);
      for (let i = 0; i < 4; i++) bar(w.archLine(c - hw + (i + 0.5) * lw, lw / 2, S, 0.62, d + 0.05, 6), w, 0.05); for (const x of [-1, 1]) bar(w.archLine(c + x * lw, lw, S, 2.1, d + 0.05, 9), w, 0.055);
      bar(w.archLine(c, hw - 0.03, S, H, d + 0.05, 12, y0), w, 0.06); b.add(box(hw * 2, 0.06, 0.05), M.iron, new THREE.Matrix4().multiplyMatrices(w.m, T(c, y0 + 2.3, d + 0.05)));
      const low = [-1, 1].map((x, i) => oneLight(w, c + x * 3.9, 3.3, 5.9, 0.95, 0.55, [['a' + (i + (s > 0 ? 4 : 1)), 2.05], ['fo', 0.55]], sun));
      wall(w, TOP, { holes: [h, ...low] }, M.wall); door(new Wall([w.at(c - 0.95, 0, 0.05).x, w.at(c - 0.95, 0, 0.05).z], [w.at(c + 0.95, 0, 0.05).x, w.at(c + 0.95, 0, 0.05).z]), 1.9, 3.1, true);
      // painted saints either side of the door
      for (const [x, n] of [[-2.25, s > 0 ? 'paul' : 'dominic'], [2.25, s > 0 ? 'george' : 'anthony']]) picture(w, c + x, 4.6, 1.05, 1.9, n, true);
    }
    await tick();
    // ---- chancel aisle: solid bay, two chapel arches, corner altar
    const cu = s * (P.wo + P.aisle) / 2, hu = (P.aisle - P.wo) / 2;
    for (let i = 0; i < 4; i++) { const v1 = CHOIR[i], v0 = CHOIR[i + 1]; bay(cu, (v0 + v1) / 2, hu, (v1 - v0) / 2, P.arcS, P.ailH, M.sky, 0.75); if (i) b.add(ribLine([O, v1], [s * P.aisle, v1], P.arcS, P.ailH, 1.1, nq), M.rib); if (i) for (const d of [-0.2, 0, 0.2]) shaft(b, s * (P.aisle - 0.02 - (d ? 0 : 0.1)), v1 + d, 0.09, F, P.arcS, { ch: 0.62, lite: lite || !!d }); }
    { const w = s > 0 ? W([P.aisle, P.amb], [P.aisle, P.tv0]) : W([-P.aisle, P.tv0], [-P.aisle, P.amb]), at = (v) => (s > 0 ? v - P.amb : P.tv0 - v);
      const h1 = twoLight(w, at(3.35), 2.95, 9.85, 2.15, 0.9, false), h2 = oneLight(w, at(-14.6), 3.4, 8, 1.6, 0.62, [['b' + (s > 0 ? 1 : 4), 4.6, 0.86]], false), notch = P.chapV.map((v) => ({ s: at(v), w: P.chap.w * 2, S: P.chap.S, H: 3.1 }));
      wall(w, 12.7, { notch, holes: [h1, h2] }, M.wall); for (const v of P.chapV) { arcade(w, at(v), P.chap.w, P.chap.S, 3.1, F, 0.7); for (const x of [-1, 1]) shaft(b, s * (P.aisle + 0.16), v + x * (P.chap.w - 0.1), 0.1, F, P.chap.S + 0.02, { ch: 0.4, lite }); }
      const e = s > 0 ? W([P.wo - 0.1, P.amb], [P.aisle, P.amb]) : W([-P.aisle, P.amb], [-P.wo + 0.1, P.amb]);
      if (s > 0) { const h3 = oneLight(e, e.L / 2, 3.9, 8.2, 1.5, 0.62, [['a5', 2.2], ['a0', 2.1]], false); wall(e, 12.7, { holes: [h3] }, M.chapel); sideAltar(cu, P.amb + 0.1, 0, 2.2, 'mad', s); }
      else { wall(e, 12.7, {}, M.chapel); const c = e.L / 2, sh = new THREE.ShapeGeometry(new THREE.Shape(outline(1.45, 3.7, 7.0, 2.3, 10).map(([x, y]) => new THREE.Vector2(x + c, y)))), r = atlas.vision; sh.applyMatrix4(e.m); frameUV(sh, e, c, 6.55, 3.0, 5.7); const u = sh.attributes.uv; for (let q = 0; q < u.count; q++) u.setXY(q, r[0] + (r[2] - r[0]) * u.getX(q), r[1] + (r[3] - r[1]) * u.getY(q)); sh.translate(0, 0, 0.03); b.add(sh, { ...M.paint, r: 0.85 }, null, 1 / 255); // on the second sheet
        b.add(e.sweepArch(c, 1.45, 7.0, 2.3, [[-0.05, -0.09], [0.06, -0.09], [0.09, -0.03], [0.04, 0.02], [-0.04, 0.02]], 0.02, 3.7, 10), M.darkv); b.add(box(3.1, 0.12, 0.16), M.shaft, T(cu, 3.62, P.amb + 0.06)); for (let q = 0; q < 6; q++) b.add(e.sweepArch(c + (q - 2.5) * 0.5, 0.2, 3.05, 0.28, [[-0.02, -0.025], [0, 0.025], [0.025, -0.025]], 0.01, 2.2, 5), M.shaft); }}
    for (const [ci, vc] of P.chapV.entries()) {
      await tick();
      const r = chapelRing(s, vc), C = [s * 11.9, vc], cw = s > 0 ? [5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5], q = cw.map((i) => r[i]); // north to south on the east side: walls face the chapel
      polyVault(C, r, P.chap.S, P.chap.H, M.sky, 0.7, true);
      for (let i = 0; i < 5; i++) { const w = W(q[i], q[i + 1]), back = i === 2, diag = i === 1 || i === 3, holes = []; if (back || diag) { const south = (w.A[1] + w.B[1]) / 2 > vc; holes.push(oneLight(w, w.L / 2, back ? 4.3 : 3.2, back ? 7.4 : 7.2, back ? 1.3 : 1.2, back ? 0.62 : 0.52, [['a' + (ci * 3 + i + (s > 0 ? 4 : 0)) % 9, back ? 2.2 : 1.95], back ? ['fo', 0.9] : ['a' + (ci * 3 + i + (s > 0 ? 4 : 0) + 5) % 9, 1.95]], s < 0 && (back || south))); } wall(w, 10.2, { holes }, M.chapel); if (i) shaft(b, q[i][0] * 0.997, q[i][1] + Math.sign(vc - q[i][1]) * 0.05, 0.08, F, P.chap.S, { ch: 0.34, lite }); }
      sideAltar(s * 14.25, vc, -s * Math.PI / 2, 2.0, ['p1', 'p5', 'mad', 'p2'][ci * 2 + (s > 0 ? 1 : 0)], s + ci);
      b.add(octa(1, 0.02), M.white, T(C[0], F, C[1])); lamps.push([C[0], P.chap.S + P.chap.H - 2.6, C[1], 2.2, 0.6]);
    }
    // chancel arcade between vessel and aisle
    for (const [v0, v1] of [[P.apV, 0.6], [0.6, P.tv0]]) { const L = v1 - v0, hw = L / 2 - 0.46, a = s > 0 ? W([U, v0], [U, v1]) : W([U, v1], [U, v0]), o = s > 0 ? W([O, v1], [O, v0]) : W([O, v0], [O, v1]), notch = [{ s: L / 2, w: hw * 2, S: P.arcS - 1, H: P.arcH + 0.6 }]; b.add(a.panel(P.arcS - 1, TOP, { notch }), M.mural); b.add(o.panel(P.arcS - 1, 12.7, { notch }), M.wall); arcade(a, L / 2, hw, P.arcS - 1, P.arcH + 0.6); }
    for (const v of [0.6, P.apV]) for (const d of [-0.16, 0, 0.16]) shaft(b, s * (P.w - (d ? 0 : 0.1)), v + d, 0.075, P.arcS - 0.98, P.vS, { ch: 0.62, lite: lite || !!d });
  }
  await tick();
  // ---- nave and crossing vaults
  for (let i = 0; i < 5; i++) { bay(0, (NAVE[i] + NAVE[i + 1]) / 2, P.w, (NAVE[i + 1] - NAVE[i]) / 2, P.vS, P.vH, M.sky, 1); if (i) b.add(ribLine([-P.w, NAVE[i]], [P.w, NAVE[i]], P.vS, P.vH, 1.45, 26), M.rib); }
  const painted = (cu, cv, hu, hv, pics, rk) => { // a bay painted as one open sky, with a scene in some of its webs
    const C = [cu, cv], q = [[cu - hu, cv - hv], [cu + hu, cv - hv], [cu + hu, cv + hv], [cu - hu, cv + hv]]; for (let i = 0; i < 4; i++) { const A = q[i], B = q[(i + 1) % 4], g = cell(C, A, B, P.vS, P.vH, nr, nq), lr = Math.hypot((A[0] + B[0]) / 2 - cu, (A[1] + B[1]) / 2 - cv), u = g.attributes.uv, id = pics[i], pw = id === 3 ? 3.0 : 3.7, ph = 4.4, cy = lr * 0.66; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) / pw + 0.5, 0.5 - (u.getY(k) - cy) / (ph * 0.75)); g.deleteAttribute('ax'); b.add(g, M.mural, null, id / 255); b.add(halfRib(A, C, P.vS, P.vH, rk, nr), M.rib); }
    b.add(lathe([[0, -0.3 * rk], [0.12 * rk, -0.27 * rk], [0.26 * rk, -0.16 * rk], [0.3 * rk, -0.1 * rk], [0.3 * rk, 0]], 16), M.gold, T(cu, P.vS + P.vH, cv));
  };
  bay(0, P.tc, P.w, (P.tv1 - P.tv0) / 2, P.vS, P.vH, M.golden, 1.3);
  for (const v of [P.tv0, P.tv1]) b.add(ribLine([-P.w, v], [P.w, v], P.vS, P.vH, 2.4, 28), M.rib); for (const u of [-P.w - 0.15, P.w + 0.15]) b.add(ribLine([u, P.tv0], [u, P.tv1], P.vS, P.vH, 2.4, 28), M.rib);
  for (const [v0, v1] of [[P.apV, 0.6], [0.6, P.tv0]]) { painted(0, (v0 + v1) / 2, P.w, (v1 - v0) / 2, [0, 0, 0, 0], 1); if (v0 > P.apV) b.add(ribLine([-P.w, v0], [P.w, v0], P.vS, P.vH, 1.45, 26), M.rib); }
  await tick();
  { // apse: a closed curved wall with two narrow lights, a cornice, and the half-dome painted as one scene behind a gilded arch
    const at = (R, d) => { const a = d * Math.PI / 180; return [Math.cos(a) * R, P.apV - Math.sin(a) * R]; }, D = [0, 11, 22, 54, 66, 78, 90, 102, 114, 126, 158, 169, 180], R = P.w, S = 9.7, DH = 5.5, AS = 8.5;
    for (let i = 0; i + 1 < D.length; i++) { const w = W(at(R, D[i + 1]), at(R, D[i])), o = {}; if (D[i + 1] - D[i] > 20) o.holes = [oneLight(w, w.L / 2, 3.0, 7.1, 1.15, 0.52, [['b' + (i < 6 ? 1 : 4), 4.1, 0.86]], false)];
      const g = w.panel(F, S + 0.05, o), N = g.attributes.normal, Q = g.attributes.position; for (let k = 0; k < N.count; k++) { const x = -Q.getX(k), z = P.apV - Q.getZ(k), l = Math.hypot(x, z); N.setXYZ(k, x / l, 0, z / l); } b.add(g, M.apse); const bk = W(at(5.75, D[i]), at(5.75, D[i + 1])); b.add(bk.panel(F, 12.7), M.wall); }
    const turn = (prof, m, n = 36) => { const p = [], ix = [], k = prof.length; for (let i = 0; i <= n; i++) for (const [r, y] of prof) { const [x, z] = at(r, i / n * 180); p.push(x, y, z); } for (let i = 0; i < n; i++) for (let j = 0; j + 1 < k; j++) { const q = i * k + j; ix.push(q, q + 1, q + k, q + 1, q + k + 1, q + k); } b.add(raw(p, null, ix), m); };
    turn([[R - 0.02, S - 0.64], [R - 0.24, S - 0.62], [R - 0.24, S - 0.22]], { ...M.gild, r: 0.6 }); turn([[R - 0.2, S - 0.24], [R - 0.28, S - 0.22], [R - 0.31, S - 0.13], [R - 0.39, S - 0.07], [R - 0.39, S + 0.03], [R - 0.02, S + 0.08]], M.shaft); turn([[R - 0.02, S - 0.74], [R - 0.28, S - 0.7], [R - 0.3, S - 0.64], [R - 0.22, S - 0.6]], M.shaft); turn([[R - 0.03, F + 1.14], [R - 0.26, F + 1.16], [R - 0.26, F + 1.24], [R - 0.02, F + 1.26]], M.dark);
    if (!lite) { const g = leafGeo(0.15, 0.3, 0.05); for (let i = 0; i < 76; i++) { const d = (i + 0.5) / 76 * 180, [x, z] = at(R - 0.25, d); b.add(g, M.gold, new THREE.Matrix4().multiplyMatrices(T(x, S - (i & 1 ? 0.28 : 0.57), z, (d - 90) * Math.PI / 180), new THREE.Matrix4().makeRotationZ(i & 1 ? Math.PI : 0))); } }
    { const p = [], uv = [], ix = [], n = 40, m = 20; for (let j = 0; j <= m; j++) { const t = Math.sin(j / m * Math.PI / 2), r = 1 - t; for (let i = 0; i <= n; i++) { const [x, z] = at(R * r, i / n * 180), y = S + DH * prof(r); p.push(x, y, z); uv.push(x / (R * 1.56) + 0.5, (y - S) / (DH * 0.9) + 0.04); } } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = j * (n + 1) + i; ix.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } b.add(raw(p, uv, ix), M.mural, null, 2 / 255); }
    const f = W([-P.w, P.apV], [P.w, P.apV]), hw = 4.25, H = 6.1; b.add(f.panel(AS, TOP, { notch: [{ s: P.w, w: hw * 2 + 0.14, S: AS, H: H + 0.08 }] }), M.mural); for (const e of sides) for (const d of [0, 1, 2]) shaft(b, e * (4.42 + d * 0.2), P.apV + 0.14 - d * 0.04, 0.095, F, AS, { ch: 0.85, lite: lite || d === 1 });
    b.add(f.sweepArch(P.w, hw, AS, H, [[-0.3, -0.3], [-0.3, 0], [0.12, 0], [0.24, -0.03], [0.29, -0.09], [0.25, -0.15], [0.29, -0.2], [0.2, -0.23], [0.16, -0.24], [0.16, -0.63], [0.2, -0.64], [0.29, -0.68], [0.33, -0.75], [0.28, -0.82], [0.1, -0.86], [0, -0.9]], 0, null, 26), M.band);
    if (!lite) { const ln = f.archLine(P.w, hw + 0.44, AS, H + 0.44, 0.17, 26), lf = [leafGeo(0.17, 0.27, 0.07), leafGeo(0.13, 0.2, 0.09)]; for (let i = 0; i + 1 < ln.length; i++) for (const e of [0, 0.5]) { const q = V().lerpVectors(ln[i], ln[i + 1], e), a = Math.atan2(ln[i + 1].y - ln[i].y, ln[i + 1].x - ln[i].x); for (const [k, da, o] of [[0, 0.75, -0.04], [0, 2.4, 0.04], [1, 1.57, -0.12], [1, -1.57, 0.12]]) b.add(lf[k], M.gold, new THREE.Matrix4().multiplyMatrices(T(q.x - Math.sin(a) * o, q.y + Math.cos(a) * o, q.z), new THREE.Matrix4().makeRotationZ(a + da - 1.57))); } }
    bay(0, (P.apV - 5.85 + P.amb) / 2, P.wo, (P.apV - 5.85 - P.amb) / 2, P.arcS, P.ailH, M.sky, 0.8); { const sh = new THREE.Shape([new THREE.Vector2(-5.8, 0), new THREE.Vector2(-5.8, 5.9), new THREE.Vector2(5.8, 5.9), new THREE.Vector2(5.8, 0)]); for (let i = 0; i <= 16; i++) sh.lineTo(Math.cos(i / 16 * Math.PI) * 5.75, Math.sin(i / 16 * Math.PI) * 5.75); b.add(new THREE.ShapeGeometry(sh).rotateX(Math.PI / 2), M.wall, new THREE.Matrix4().makeScale(1, 1, -1).setPosition(0, 11.9, P.apV)); }
    const w = W([-P.wo - 0.1, P.amb], [P.wo + 0.1, P.amb]), c = w.L / 2; wall(w, 12.7, { notch: [{ s: c, w: P.lady.open * 2, S: 7.2, H: 3.9 }] }, M.wall); arcade(w, c, P.lady.open, 7.2, 3.9, F, 0.9); for (const s of sides) shaft(b, s * (P.lady.open - 0.12), P.amb + 0.1, 0.13, F, 7.25, { ch: 0.45, lite });
  }
  await tick();
  { // ---- Lady Chapel: rounded end, stencilled walls, one painted ceiling inside a gilt cornice
    const L = P.lady, S = 9.0, H = 3.0, R = L.w, at = (r, d) => { const a = d * Math.PI / 180; return [Math.cos(a) * r, L.vc - Math.sin(a) * r]; }, D = [0, 5, 11, 29, 37.5, 46, 64, 73, 82, 98, 107, 116, 134, 142.5, 151, 169, 175, 180];
    const front = W([L.w, L.v0], [-L.w, L.v0]); wall(front, S + 0.1, { notch: [{ s: L.w, w: L.open * 2, S: 6.2, H: 2.5 }] }, M.stencil); b.add(new THREE.PlaneGeometry(L.w * 2, 3.2).rotateY(Math.PI), M.shaft, T(0, S + 1.6, L.v0 - 0.02));
    for (const s of sides) { const w = s > 0 ? W([L.w, L.vc], [L.w, L.v0]) : W([-L.w, L.v0], [-L.w, L.vc]); wall(w, S + 0.1, { holes: [oneLight(w, w.L / 2, 3.2, 6.7, 1.3, 0.62, [['b' + (s > 0 ? 5 : 0), 3.9, 0.86]], s < 0)] }, M.stencil); }
    for (let i = 0; i + 1 < D.length; i++) { const w = W(at(R, D[i + 1]), at(R, D[i])), dg = D[i + 1] - D[i], o = {}, c = w.L / 2; if (dg > 17) o.holes = [oneLight(w, c, 3.2, 6.7, 1.0, 0.44, [['b' + { 11: 2, 46: 4, 116: 1, 151: 3 }[D[i]], 3.9, 0.86]], D[i] > 100)];
      if (dg === 16) { o.holes = [splay(w, c, 0.46, 4.75, 6.75, 0.95, 0.08, -0.45, M.azure, false)]; b.add(box(1.1, 3.3, 0.02), M.azure, new THREE.Matrix4().multiplyMatrices(w.m, T(c, 6.3, -0.46))); b.add(w.sweepArch(c, 0.55, 6.75, 1.04, [[-0.03, -0.1], [-0.03, 0.05], [0.0, 0.08], [0.03, 0.05], [0.05, 0.03], [0.14, 0.03], [0.16, 0.06], [0.19, 0.08], [0.22, 0.05], [0.22, -0.1]], 0, 4.62, 12), M.gold); if (!lite) { for (const q of w.archLine(c, 0.645, 6.75, 1.14, 0.07, 26, 4.7)) b.add(new THREE.OctahedronGeometry(0.036, 0), M.gold, T(q.x, q.y, q.z)); b.add(box(1.5, 0.12, 0.2), M.gold, T(0, 4.58, L.vc - R + 0.05)); } if (!lite) for (const q of w.archLine(c, 0.63, 6.75, 1.14, 0.06, 9, 4.7)) b.add(new THREE.OctahedronGeometry(0.05, 0), M.gold, T(q.x, q.y, q.z)); }
      const g = w.panel(F, S + 0.1, o), N = g.attributes.normal, Q = g.attributes.position; for (let k = 0; k < N.count; k++) { const x = -Q.getX(k), z = L.vc - Q.getZ(k), l = Math.hypot(x, z); N.setXYZ(k, x / l, 0, z / l); } b.add(g, M.stencil); }
    // rail, cornice and ceiling all follow the same line: up the west side, round the end, back down the east side
    const line = []; for (let i = 0; i < 5; i++) line.push([-R, L.v0 - 0.02 + (L.vc - L.v0) * i / 5, 0]); for (let i = 0; i <= 24; i++) { const a = Math.PI - Math.PI * i / 24; line.push([Math.cos(a), Math.sin(a), 1]); } for (let i = 1; i <= 5; i++) line.push([R, L.vc + (L.v0 - 0.02 - L.vc) * i / 5, 0]);
    const pt = ([x, z, c], r) => (c ? [x * r, L.vc - z * r] : [Math.sign(x) * r, z]), run = (prof2, m) => { const p = [], ix = [], k = prof2.length; for (const q of line) for (const [r, y] of prof2) { const [x, z] = pt(q, r); p.push(x, y, z); } for (let i = 0; i + 1 < line.length; i++) for (let j = 0; j + 1 < k; j++) { const a = i * k + j; ix.push(a, a + k, a + 1, a + 1, a + k, a + k + 1); } b.add(raw(p, null, ix), m); };
    run([[R - 0.01, S - 0.42], [R - 0.12, S - 0.38], [R - 0.12, S - 0.3]], M.shaft); run([[R - 0.1, S - 0.3], [R - 0.13, S - 0.3], [R - 0.13, S - 0.08], [R - 0.1, S - 0.08]], M.cut); run([[R - 0.11, S - 0.08], [R - 0.24, S - 0.02], [R - 0.24, S + 0.05], [R - 0.02, S + 0.09]], M.gold); run([[R - 0.02, F + 1.14], [R - 0.14, F + 1.16], [R - 0.14, F + 1.24], [R - 0.01, F + 1.26]], M.dark);
    { const p = [], uv = [], ix = [], m = 12; let q0 = 0, last = null; for (const q of line) { const e = pt(q, R); if (last) q0 += Math.hypot(e[0] - last[0], e[1] - last[1]); last = e; for (let j = 0; j <= m; j++) { const t = j / m, r = 1 - t, [x, z] = pt(q, R * r); p.push(x, S + 0.05 + H * (1 - r ** 2.3), z); uv.push(q0, t * R * 1.18); } } for (let i = 0; i + 1 < line.length; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j; ix.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2); } const g = raw(p, uv, ix); let up = 0; for (let i = 0; i < g.attributes.normal.count; i++) up += g.attributes.normal.getY(i); if (up > 0) { const I = g.index.array; for (let k = 0; k < I.length; k += 3) { const a = I[k]; I[k] = I[k + 1]; I[k + 1] = a; } g.computeVertexNormals(); } b.add(g, M.heaven); }
    if (!lite) { const g = acanthus(0.17, 0.2, 0.05, 3); for (let i = 0, a = 0; i + 1 < line.length; i++) { const A = pt(line[i], R - 0.13), B = pt(line[i + 1], R - 0.13), l = Math.hypot(B[0] - A[0], B[1] - A[1]), w = W(B, A); for (; a < l; a += 0.2) b.add(g, M.foliage, new THREE.Matrix4().multiplyMatrices(w.m, T(l - a, S - 0.29, 0))); a -= l; } }
    // the crowned Madonna in her niche
    const zn = L.vc - R; { const pz = zn - 0.1, y0 = 4.72; b.add(prism(8, 0.27, 0.27, 0.07), M.gold, T(0, y0, pz)); b.add(prism(8, 0.22, 0.2, 0.3), M.white, T(0, y0 + 0.07, pz)); b.add(prism(8, 0.25, 0.27, 0.05), M.gold, T(0, y0 + 0.37, pz)); motherAndChild(b, T(0, y0 + 0.42, pz), 1.5, lite); }
    // gilt baroque altar with a sunburst, on dark round steps, blue drapery behind it
    const z = zn + 1.3, y = F; for (let i = 0; i < 2; i++) b.add(lathe([[2.5 - i * 0.45, 0], [2.5 - i * 0.45, 0.13], [2.54 - i * 0.45, 0.14], [2.54 - i * 0.45, 0.17], [0, 0.17]], 36), M.step, T(0, y + i * 0.17, z + 0.1)); const Y = y + 0.34;
    b.add(box(2.0, 0.95, 0.75), M.white, T(0, Y + 0.475, z)); b.add(box(1.8, 0.66, 0.05), M.gold, T(0, Y + 0.45, z + 0.375)); b.add(box(1.62, 0.5, 0.05), M.gild, T(0, Y + 0.45, z + 0.385)); b.add(box(2.3, 0.05, 0.9), M.linen, T(0, Y + 0.975, z)); b.add(box(2.3, 0.16, 0.012), M.linen, T(0, Y + 0.89, z + 0.452));
    baroque(b, st, W, z, Y, lite); for (const s of sides) {
      for (const u of [0.42, 0.98]) candle(b, flames, s * u, Y + 1.0, z + 0.27, 0.24, 0.018, 0.4); // angels with lights on tall posts, holding the drapery
      const px = s * 1.95, pz = z + 0.15; b.add(lathe([[0.13, 0], [0.13, 0.08], [0.045, 0.16], [0.04, 2.0], [0.09, 2.1], [0.13, 2.18]], 10), M.gold, T(px, F, pz)); st.push([px, F + 2.18, pz, -s * 0.3, 0.62, 1]); for (const e of [-0.14, 0, 0.14]) candle(b, flames, px + e, F + 2.72 + (e ? 0 : 0.08), pz, 0.16, 0.014, 0.12);
      const p = [], ix = [], n = lite ? 24 : 48, m = 12; for (let j = 0; j <= m; j++) { const t = j / m, top = V(s * 0.4, Y + 2.75, z - 0.5), out = V(s * 1.9, F + 2.75, z - 0.1); for (let i = 0; i <= n; i++) { const u = i / n, x = top.x + (out.x - top.x) * u, y0 = top.y + (out.y - top.y) * u - Math.sin(u * Math.PI) * 0.18, w = Math.sin(u * 46 + t * 1.5) * 0.045 * (0.4 + t), pull = Math.sin(t * Math.PI) * 0.25 * u; p.push(x - s * pull, y0 + (F + 0.05 - y0) * t, top.z + (out.z - top.z) * u + w); } } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = j * (n + 1) + i; if (s > 0) ix.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); else ix.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } b.add(raw(p, null, ix), M.drape); }
    // lanterns on scrolled iron brackets between the windows
    for (const d of [37.5, 73, 107, 142.5]) { const [x, q] = at(R, d), n = V(-x, 0, L.vc - q).normalize(), y1 = 6.9; b.add(sweep([V(x, y1 - 0.42, q), V(x + n.x * 0.16, y1 - 0.2, q + n.z * 0.16), V(x + n.x * 0.5, y1 - 0.06, q + n.z * 0.5)], V(-n.z, 0, n.x), [[-0.012, -0.012], [-0.012, 0.012], [0.012, 0.012], [0.012, -0.012]], true), M.iron); b.add(box(0.03, 0.03, 0.62), M.iron, T(x + n.x * 0.3, y1, q + n.z * 0.3, Math.atan2(n.x, n.z))); b.add(box(0.03, 0.6, 0.03), M.iron, T(x + n.x * 0.02, y1 - 0.24, q + n.z * 0.02)); lamps.push([x + n.x * 0.58, y1 - 1.65, q + n.z * 0.58, 0.55, 0.6]); }
    // carved stalls down both sides, a desk rail in front, black chairs, and a small carved table before the altar
    for (const s of sides) { const v0 = -23.0, v1 = -18.0, n = 7, e = (v1 - v0) / n, bk = s > 0 ? W([4.42, v0], [4.42, v1]) : W([-4.42, v1], [-4.42, v0]), rl = s > 0 ? W([3.15, v0], [3.15, v1]) : W([-3.15, v1], [-3.15, v0]); b.add(box(0.08, 1.55, v1 - v0), M.carved, T(s * 4.47, F + 0.78, (v0 + v1) / 2)); b.add(box(0.5, 0.1, v1 - v0), M.carved, T(s * 4.12, F + 0.45, (v0 + v1) / 2)); b.add(box(0.06, 0.45, v1 - v0), M.carved, T(s * 3.9, F + 0.22, (v0 + v1) / 2)); b.add(box(0.16, 0.06, v1 - v0), M.carved, T(s * 4.42, F + 1.57, (v0 + v1) / 2));
      for (let i = 0; i <= n; i++) { b.add(box(0.55, 0.95, 0.05), M.carved, T(s * 4.15, F + 0.48, v0 + i * e)); pinnacle(b, s * 4.42, F + 1.58, v0 + i * e, 0.07, 0.4, M.carved, lite ? 0 : 2); if (i < n) { b.add(bk.sweepArch((i + 0.5) * e, e / 2 - 0.07, F + 1.05, 0.25, [[-0.02, -0.02], [0, 0.025], [0.025, -0.02]], 0.01, F + 0.6, 5), M.carved); gable(b, bk, (i + 0.5) * e, e * 0.8, F + 1.6, 0.26, 0, M.carved); } }
      b.add(box(0.09, 0.09, v1 - v0), M.carved, T(s * 3.15, F + 0.92, (v0 + v1) / 2)); b.add(box(0.07, 0.12, v1 - v0), M.carved, T(s * 3.15, F + 0.1, (v0 + v1) / 2)); for (let i = 0; i < 16; i++) { const x = (i + 0.5) * (v1 - v0) / 16; b.add(rl.sweepArch(x, 0.115, F + 0.6, 0.18, [[-0.02, -0.025], [-0.02, 0.025], [0.03, 0.025], [0.03, -0.025]], 0, F + 0.14, 4), M.carved); }
      for (let i = 0; i < 6; i++) black.push(T(s * (0.95 + (i % 3) * 0.62), F, -18.5 - Math.floor(i / 3) * 0.95, Math.PI)); }
    b.add(box(1.25, 0.1, 0.65), M.carved, T(0, F + 0.05, -21.4)); b.add(box(1.0, 0.7, 0.42), M.darkv, T(0, F + 0.45, -21.4)); b.add(box(1.3, 0.09, 0.7), M.carved, T(0, F + 0.86, -21.4)); for (const f of [W([-0.55, -21.12], [0.55, -21.12]), W([0.55, -21.68], [-0.55, -21.68])]) for (let i = 0; i < 5; i++) b.add(f.sweepArch(0.11 + i * 0.22, 0.09, F + 0.6, 0.15, [[-0.02, -0.02], [-0.02, 0.02], [0.02, 0.02], [0.02, -0.02]], 0, F + 0.12, 4), M.carved);
  }
  await tick();
  { // ---- south front: organ gallery, vestibule
    const w = W([P.w, 42.2], [-P.w, 42.2]), G = P.gal; wall(w, TOP, { notch: [{ s: P.w, w: 3.2, S: 4.4, H: 1.3 }] }, M.wall); arcade(w, P.w, 1.6, 4.4, 1.3, F, 0.5);
    b.add(box(P.w * 2, 0.3, 42.2 - G.v), M.darkv, T(0, G.y + 0.15, (42.2 + G.v) / 2)); for (let i = 0; i < 9; i++) b.add(box(0.16, 0.22, 42.2 - G.v), M.dark, T(-4.4 + i * 1.1, G.y - 0.1, (42.2 + G.v) / 2)); b.add(box(P.w * 2, 0.42, 0.3), M.dark, T(0, G.y - 0.05, G.v + 0.15));
    const f = W([P.w, G.v], [-P.w, G.v]); b.add(box(P.w * 2, 0.14, 0.24), M.darkv, T(0, G.y + 1.42, G.v)); b.add(box(P.w * 2, 0.12, 0.2), M.darkv, T(0, G.y + 0.36, G.v)); b.add(box(P.w * 2, 1.0, 0.05), M.dark, T(0, G.y + 0.9, G.v + 0.06));
    for (let i = 0; i < 20; i++) { const s = 0.245 + i * 0.49; b.add(f.sweepArch(s, 0.2, G.y + 0.95, 0.3, [[-0.035, -0.02], [-0.02, 0.03], [0.03, 0.03], [0.045, -0.02]], 0.02, G.y + 0.42, 5), M.darkv); b.add(new THREE.OctahedronGeometry(0.05, 0), M.gold, T(4.9 - s, G.y + 1.3, G.v - 0.05)); }
    for (const s of sides) { b.add(ribLine([s * P.w, G.v + 0.2], [s * 1.7, G.v + 0.2], 4.2, 1.5, 0.9, 12), M.darkv); shaft(b, s * 1.75, G.v + 0.25, 0.1, F, G.y - 0.2, { ch: 0.35, lite, mat: M.darkv }); }
    organ(b);
    const q = P.vest, c = (q.v0 + q.v1) / 2, hv = (q.v1 - q.v0) / 2, S = 6.5, H = 2.9; bay(0, c, q.w, hv, S, H, M.sky, 0.8);
    for (const s of sides) { const sw = s > 0 ? W([q.w, q.v0], [q.w, q.v1]) : W([-q.w, q.v1], [-q.w, q.v0]); wall(sw, 9.5); for (const v of [q.v0 + 0.12, q.v1 - 0.12]) shaft(b, s * (q.w - 0.1), v, 0.09, F, S, { ch: 0.75, lite });
      // gabled cupboards against the side walls
      const m = sw.L / 2; b.add(sw.sweepArch(m, 0.62, F + 1.75, 0.85, [[-0.06, -0.1], [0.12, -0.1], [0.16, -0.04], [0.1, 0.04], [-0.06, 0.03]], 0.03, F, 6), M.darkv); b.add(new THREE.ShapeGeometry(new THREE.Shape(outline(0.62, F, F + 1.75, 0.85, 6).map(([x, y]) => new THREE.Vector2(x + m, y)))).translate(0, 0, 0.06).applyMatrix4(sw.m), M.honey); for (const x of [-0.45, -0.15, 0.15, 0.45]) b.add(sw.sweepArch(m + x, 0.12, F + 1.65, 0.2, [[-0.02, -0.02], [0, 0.03], [0.025, -0.02]], 0.07, F + 0.95, 5), M.darkv); b.add(box(0.6, 0.95, 1.3), M.darkv, T(s * (q.w - 0.32), F + 0.475, c)); b.add(box(0.68, 0.05, 1.38), M.dark, T(s * (q.w - 0.32), F + 0.97, c)); }
    wall(W([-q.w, q.v0], [q.w, q.v0]), 9.5, { notch: [{ s: q.w, w: 3.2, S: 4.4, H: 1.3 }] }); // and the wall of the doors: a wide pointed frame of dark wood
    const dw = W([q.w, q.v1], [-q.w, q.v1]); wall(dw, 9.5, { notch: [{ s: q.w, w: DOOR.hw * 2 + 0.06, S: DOOR.spring, H: DOOR.rise + 0.05 }] });
    b.add(dw.sweepArch(q.w, DOOR.hw, DOOR.spring, DOOR.rise, [[-0.12, 0], [0.1, 0], [0.1, -0.05], [0.14, -0.07], [0.17, -0.12], [0.13, -0.15], [0.19, -0.17], [0.22, -0.22], [0.17, -0.26], [0.2, -0.29], [0.18, -0.34], [0.1, -0.37], [0.0, -0.38]], 0, F, 14), { ...M.darkv, c: [0.055, 0.026, 0.016] }); b.add(box(3.0, 0.05, 0.2), M.brass, T(0, F + 0.02, 47.72));
    for (const u of sides) for (let i = 0; i < 2; i++) { const z = 45 + i * 1.6; b.add(box(0.36, 0.008, 0.14), M.iron, T(u * 2.1, F, z)); for (let k = 0; k < 9; k++) b.add(box(0.014, 0.004, 0.10), M.brass, T(u * 2.1 - 0.144 + k * 0.036, F + 0.004, z)); } // floor registers: grilles let into the slate
    for (const [u, z] of [[-1.55, 42.55], [1.55, 42.55]]) b.add(box(0.12, 5.2, 0.6), M.wall, T(u * 1.06, F + 2.6, z)); // the depth of the arch, clear of the wall's face
    lamps.push([0, 7.0, 44.2, 1.3, 0.5]);
    // the font, just inside
    b.add(octa(0.75, 0.14), M.white, T(-3.45, F, 40.4)); b.add(octa(0.5, 0.1), M.white, T(-3.45, F + 0.14, 40.4)); b.add(lathe([[0.26, 0.24], [0.2, 0.3], [0.12, 0.38], [0.12, 0.62], [0.24, 0.72], [0.38, 0.82], [0.4, 0.96], [0.35, 0.98], [0.32, 0.9], [0, 0.88]], 24), M.white, T(-3.45, F, 40.4)); b.add(lathe([[0.34, 0.97], [0.31, 1.03], [0.1, 1.12], [0.035, 1.19], [0.05, 1.23], [0, 1.28]], 20), M.brass, T(-3.45, F, 40.4));
  }
  await tick();
  { // ---- sanctuary: three polished wooden steps to a floor of red-brown marble
    for (const [i, u, v0, v1] of [[0, 4.3, 5.6, 10.2], [1, 4.0, 5.2, 9.7], [2, 3.7, 4.8, 9.2]]) { const z = (v1 + v0) / 2 - 5, d = v1 - v0 + 10; b.add(box(u * 2, 0.115, d), M.step, T(0, F + 0.0575 + i * 0.15, z)); b.add(box(u * 2 + 0.05, 0.035, d + 0.05), M.step, T(0, F + 0.1325 + i * 0.15, z)); }
    const y = F + 0.455, cz = 7.55; b.add(box(6.9, 0.01, 13.9), M.red2, T(0, F + 0.452, 1.95));
    b.add(box(2.6, 0.8, 0.86), M.darkv, T(0, y + 0.4, cz)); b.add(box(2.72, 0.12, 0.98), M.dark, T(0, y + 0.06, cz)); b.add(box(2.72, 0.05, 0.98), M.dark, T(0, y + 0.8, cz)); b.add(box(3.05, 0.17, 1.22), M.brown, T(0, y + 0.91, cz)); b.add(box(1.9, 0.008, 0.6), M.linen, T(0, y + 1.0, cz));
    const foilPanel = (m, w) => { const at = (x, q, d) => new THREE.Matrix4().multiplyMatrices(m, T(x, q, d)); b.add(box(w, w, 0.02), M.gild, at(0, 0, 0)); for (const e of [-1, 1]) { b.add(box(w + 0.05, 0.035, 0.05), M.gold, at(0, e * w / 2, 0.01)); b.add(box(0.035, w + 0.05, 0.05), M.gold, at(e * w / 2, 0, 0.01)); }
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, t = new THREE.TorusGeometry(w * 0.17, w * 0.032, 5, lite ? 8 : 14, Math.PI * 1.35); t.rotateZ(-Math.PI * 0.675); b.add(t, M.gold, new THREE.Matrix4().multiplyMatrices(at(Math.cos(a) * w * 0.19, Math.sin(a) * w * 0.19, 0.02), new THREE.Matrix4().makeRotationZ(a))); b.add(box(w * 0.3, w * 0.07, 0.03), M.gold, new THREE.Matrix4().multiplyMatrices(at(Math.cos(a) * w * 0.13, Math.sin(a) * w * 0.13, 0.015), new THREE.Matrix4().makeRotationZ(a))); for (const e of [-0.42, 0, 0.42]) { const t = a + 0.785 + e * 0.8, g = new THREE.OctahedronGeometry(w * 0.05, 0); b.add(g, M.gold, new THREE.Matrix4().multiplyMatrices(at(Math.cos(t) * w * (e ? 0.47 : 0.53), Math.sin(t) * w * (e ? 0.47 : 0.53), 0.012), new THREE.Matrix4().makeRotationZ(t).scale(V(1.9, 0.8, 0.5)))); } } };
    for (let i = 0; i < 4; i++) { foilPanel(T(-0.96 + i * 0.64, y + 0.43, cz + 0.445), 0.52); foilPanel(T(-0.96 + i * 0.64, y + 0.43, cz - 0.445, Math.PI), 0.52); } for (const e of sides) foilPanel(T(e * 1.315, y + 0.43, cz, e * Math.PI / 2), 0.52);
    for (const e of sides) { const x = e * 1.92; b.add(box(0.42, 0.1, 0.42), M.step, T(x, y + 0.05, cz + 0.2)); b.add(box(0.34, 0.1, 0.34), M.step, T(x, y + 0.15, cz + 0.2)); b.add(box(0.22, 0.86, 0.22), M.darkv, T(x, y + 0.63, cz + 0.2)); b.add(box(0.32, 0.07, 0.32), M.dark, T(x, y + 1.09, cz + 0.2)); for (const d of [-0.075, 0.075]) candle(b, flames, x + d, y + 1.125, cz + 0.2 + d * 0.7, 0.26 + d, 0.034, 0.12); }
    { // sanctuary lamp: red glass over a gilded bowl, on a long chain
      const x = 0, z = -2.2, h = 6.7; b.add(lathe([[0, 0], [0.03, 0.03], [0.05, 0.1], [0.03, 0.14], [0.12, 0.2], [0.27, 0.32], [0.3, 0.4], [0.27, 0.42], [0.2, 0.36], [0, 0.34]], 18), M.gold, T(x, h, z)); b.add(lathe([[0.05, 0.34], [0.07, 0.36], [0.07, 0.4], [0.1, 0.46], [0.1, 0.5]], 12), M.gold, T(x, h, z)); b.add(lathe([[0.085, 0.5], [0.095, 0.56], [0.095, 0.88], [0.1, 0.92]], 14), M.ember, T(x, h, z));
      for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + 0.5, A = V(x + Math.cos(a) * 0.29, h + 0.4, z + Math.sin(a) * 0.29), B = V(x, h + 2.7, z); b.add(new THREE.TorusGeometry(0.05, 0.012, 5, 10), M.gold, T(A.x, A.y + 0.05, A.z, -a)); for (let q = 0; q < 14; q++) { const t = V().lerpVectors(A, B, (q + 0.5) / 14); b.add(new THREE.OctahedronGeometry(0.018, 0), q % 3 ? M.tin : M.gold, T(t.x, t.y, t.z, 0, [1, 3.4, 1])); } } b.add(lathe([[0, 2.6], [0.05, 2.66], [0.1, 2.72], [0.03, 2.8], [0.008, 2.85], [0.008, 9.6]], 8), M.gold, T(x, h, z)); }
    // ambo, chairs, umbraculum
    b.add(box(0.8, 1.1, 0.6), M.darkv, T(-2.7, y + 0.55, 3.65)); b.add(box(0.9, 0.05, 0.6), M.dark, new THREE.Matrix4().multiplyMatrices(T(-2.7, y + 1.2, 3.62), new THREE.Matrix4().makeRotationX(-0.35)));
    for (const e of sides) for (let i = 0; i < 12; i++) chairs.push(T(e * (1.3 + (i % 4) * 0.64), y, -2.5 + Math.floor(i / 4) * 1.05, Math.PI)); // cream chairs in rows, turned to the altar table
    b.add(lathe([[0.03, 0], [0.03, 2.5]], 8), M.gold, T(6.7, F, -4.2)); { const p = [], ix = [], uv = [], n = 24; for (let j = 0; j <= 6; j++) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, t = j / 6, r = 0.62 * Math.sin(t * 1.35) * (1 - 0.04 * Math.cos(a * 12) * t); p.push(Math.cos(a) * r, 2.75 - t * t * 0.75, Math.sin(a) * r); uv.push(i / n * 12, t); } for (let j = 0; j < 6; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, c = a + n + 1; ix.push(a, a + 1, c, a + 1, c + 1, c); } b.add(raw(p, uv, ix), M.umbra, T(6.7, F, -4.2)); }
    highAltar(b, st, flames);
  }
  await tick();
  // ---- slate floor, and the runner inside the doors
  // the floor keeps inside the outer walls: seen from the front, anything wider would show beside the tower
  for (const [u0, u1, v0, v1] of [[-3.45, 3.45, 42.3, 47.9], [-9.6, 9.6, 18, 42.3], [-16.6, 16.6, 5.9, 18], [-14.6, 14.6, -12.3, 5.9], [-9.6, 9.6, -17.3, -12.3], [-4.9, 4.9, -28.2, -17.3]]) b.add(new THREE.PlaneGeometry(u1 - u0, v1 - v0).rotateX(-Math.PI / 2), M.tile, T((u0 + u1) / 2, F, (v0 + v1) / 2)); b.add(box(RUNNER.w, 0.012, RUNNER.v1 - RUNNER.v0), M.mat, T(0, F + 0.006, (RUNNER.v0 + RUNNER.v1) / 2));
  // votive stands at the transept corners and before the Lady Chapel
  const cups = [];
  for (const [u, v, r] of [[-8.6, 7.0, Math.PI / 2], [8.6, 7.0, -Math.PI / 2], [-6.6, -15.0, 0], [6.6, -15.0, 0]]) { const m = T(u, F, v, r); for (let t = 0; t < 4; t++) { b.add(box(1.5, 0.025, 0.14), M.iron, new THREE.Matrix4().multiplyMatrices(m, T(0, 0.72 + t * 0.1, 0.2 - t * 0.15))); for (let i = 0; i < 12; i++) { const q = V(-0.66 + i * 0.12, 0.735 + t * 0.1, 0.2 - t * 0.15).applyMatrix4(m), h = Math.sin(i * 12.9 + t * 78.2 + u) * 43758.5; cups.push([q.x, q.y, q.z, (h - Math.floor(h)) < 0.66 ? 1 : 0]); } } for (const x of [-0.7, 0.7]) b.add(box(0.035, 0.75, 0.4), M.iron, new THREE.Matrix4().multiplyMatrices(m, T(x, 0.375, 0))); }
  for (const v of WIN) for (const s of sides) if (v < P.gal.v) lamps.push([s * 5.3, 6.9, v, 3.7, 1]); // one lantern in every arch of the nave
  const hang = (u, y, v, l, k) => { for (const [e, h, d] of [[0, 0, 0], [0.3, 0.5, 0.24], [-0.1, 0.95, -0.3]]) lamps.push([u + e, y + h, v + d, l - h, k * 0.42]); };
  for (const s of sides) { hang(s * 6.9, 7.0, 15.6, 6.6, 1); hang(s * 13.4, 7.6, 12, 6, 1); lamps.push([s * 7.45, 6.8, 3.35, 4.2, 0.6], [s * 7.45, 6.8, -9.1, 4.2, 0.6]); hang(s * 3.9, 6.6, 3.4, 6.6, 1); for (const v of [-8.6, -10.2]) lamps.push([s * 2.0, 6.0, v, 4.5, 0.2]); }

  function picture(w, s, y, pw, ph, name, archd = false) { // gilt frame round a painting; (s, y) is its middle
    const g = new THREE.PlaneGeometry(pw, ph), u = g.attributes.uv, r = atlas[name]; for (let i = 0; i < 4; i++) u.setXY(i, r[0] + (r[2] - r[0]) * u.getX(i), r[1] + (r[3] - r[1]) * u.getY(i));
    b.add(g, M.paint, new THREE.Matrix4().multiplyMatrices(w.m, T(s, y, 0.05))); const f = [[-pw / 2, -ph / 2], [-pw / 2, ph / 2], [pw / 2, ph / 2], [pw / 2, -ph / 2]], m = archd ? M.gold : M.oak;
    for (const x of [-1, 1]) b.add(box(0.09, ph + 0.18, 0.12), m, new THREE.Matrix4().multiplyMatrices(w.m, T(s + x * (pw / 2 + 0.045), y, 0.05))); for (const q of [-1, 1]) b.add(box(pw + 0.18, 0.09, 0.12), m, new THREE.Matrix4().multiplyMatrices(w.m, T(s, y + q * (ph / 2 + 0.045), 0.05))); void f;
    if (archd) { gable(b, w, s, pw + 0.3, y + ph / 2 + 0.1, pw * 0.7, 0.05); for (const x of [-1, 1]) { const q = w.at(s + x * (pw / 2 + 0.12), y - ph / 2, 0.06); pinnacle(b, q.x, q.y, q.z, 0.09, ph + 0.75, M.gold, 2); } }
  }
  function station(w, s, i) { // dark gabled frame between two small buttresses, a cross on every point
    const n = ['p1', 'p3', 'p2', 'p5', 'p4'][i % 5], r = atlas[n], y = 3.35, at = (x, q, d) => new THREE.Matrix4().multiplyMatrices(w.m, T(s + x, q, d)), add = (g, m, x, q, d) => b.add(g, m, at(x, q, d));
    const g = new THREE.ShapeGeometry(new THREE.Shape(outline(0.29, y - 0.6, y + 0.28, 0.34, 5).map(([x, q]) => new THREE.Vector2(x, q)))), u = g.attributes.uv, Q = g.attributes.position; for (let k = 0; k < u.count; k++) u.setXY(k, r[0] + (r[2] - r[0]) * (Q.getX(k) / 0.6 + 0.5), r[1] + (r[3] - r[1]) * ((Q.getY(k) - y + 0.6) / 1.22)); add(g, M.paint, 0, 0, 0.075);
    add(box(0.76, 1.5, 0.06), M.darkv, 0, y - 0.05, 0.03); { const a = new THREE.Shape([[-0.38, y + 0.68], [0.38, y + 0.68], [0, y + 1.12]].map(([x, q]) => new THREE.Vector2(x, q))); add(new THREE.ShapeGeometry(a), M.darkv, 0, 0, 0.06); }
    b.add(w.sweepArch(s, 0.3, y + 0.28, 0.35, [[-0.02, -0.05], [0.04, -0.04], [0.05, 0], [0.02, 0.02], [-0.02, 0.02]], 0.07, y - 0.62, 5), M.dark); gable(b, w, s, 0.8, y + 0.62, 0.5, 0.1, M.dark); add(box(0.84, 0.09, 0.17), M.dark, 0, y - 0.72, 0.07); add(box(0.7, 0.1, 0.1), M.dark, 0, y - 0.82, 0.05);
    const cross = (x, q, k) => { add(box(0.028 * k, 0.3 * k, 0.028 * k), M.dark, x, q + 0.15 * k, 0.1); add(box(0.16 * k, 0.028 * k, 0.028 * k), M.dark, x, q + 0.2 * k, 0.1); };
    for (const x of [-0.41, 0.41]) { add(box(0.085, 1.42, 0.13), M.darkv, x, y - 0.03, 0.065); add(prism(4, 0.075, 0.004, 0.3, 0), M.dark, x, y + 0.68, 0.07); for (const q of [-0.35, 0.2]) add(box(0.1, 0.02, 0.145), M.gold, x, y + q, 0.066); } cross(0, y + 1.1, 1);
  }
  function door(w, dw, dh, big = false) { const s = w.L / 2; b.add(w.sweepArch(s, dw / 2 + 0.05, F + dh - 0.5, dw * 0.55, [[-0.05, -0.12], [0.1, -0.12], [0.12, 0], [0.05, 0.06], [-0.05, 0.05]], 0, F, 8), M.rib); const n = big ? 2 : 1, sh = new THREE.Shape(outline(dw / 2, F, F + dh - 0.5, dw * 0.55, 8).map(([x, y]) => new THREE.Vector2(x + s, y))); b.add(new THREE.ShapeGeometry(sh).applyMatrix4(w.m), M.dark, null); for (let q = 0; q < n * 2; q++) b.add(w.sweepArch(s + (q - n + 0.5) * dw / (n * 2), dw / (n * 4) - 0.06, F + dh - 0.95, 0.25, [[-0.02, -0.02], [0, 0.03], [0.02, -0.02]], 0.02, F + 0.25, 5), M.oak); }
  function sideAltar(u, v, ry, wd, name, k) { const m = T(u, F, v, ry), at = (x, y, z) => new THREE.Matrix4().multiplyMatrices(m, T(x, y, z)), d = 0.45; b.add(box(wd + 0.8, 0.14, 1.7), M.white, at(0, 0.07, 0.85)); b.add(box(wd, 0.9, 0.6), M.white, at(0, 0.59, d)); b.add(box(wd + 0.16, 0.07, 0.75), M.white, at(0, 1.07, d)); b.add(box(wd + 0.1, 0.02, 0.5), M.linen, at(0, 1.115, d + 0.05)); b.add(box(wd, 0.35, 0.28), M.white, at(0, 1.28, 0.2));
    const A = V(-wd / 2, 0, 0.2).applyMatrix4(m), B = V(wd / 2, 0, 0.2).applyMatrix4(m), w = new Wall([A.x, A.z], [B.x, B.z]); picture(w, wd / 2, F + 2.35, 0.95, 1.4, name, true); for (const x of [-1, 1]) { const q = V(x * wd * 0.38, 0, 0.2).applyMatrix4(m); if (!lite) st.push([q.x, F + 1.52, q.z, ry, 1.0, (k + x + 3) % 2 ? 1 : 0]); for (const e of [0.2, 0.42]) { const c = V(x * wd * e, 0, 0.52).applyMatrix4(m); candle(b, flames, c.x, F + 1.12, c.z, 0.22, 0.016, 0.3); } } }
  function highAltar(b, st, fl) {
    const z = P.apV - 0.3, y = F + 0.455; for (let i = 0; i < 3; i++) { b.add(lathe([[3.35 - i * 0.42, 0], [3.35 - i * 0.42, 0.11], [3.39 - i * 0.42, 0.12], [3.39 - i * 0.42, 0.15], [0, 0.15]], 40), M.step, T(0, y + i * 0.15, z + 0.5)); } const Y = y + 0.45, zc = z + 0.3, wd = 3.3, dp = 1.3;
    // a gilded table on an open arcade of small columns, with figures at its corners
    b.add(box(wd - 0.35, 0.9, dp - 0.4), M.darkv, T(0, Y + 0.5, zc)); b.add(box(wd + 0.1, 0.09, dp + 0.1), M.gold, T(0, Y + 0.045, zc)); b.add(box(wd + 0.04, 0.12, dp + 0.04), M.gild, T(0, Y + 0.92, zc)); b.add(box(wd + 0.22, 0.09, dp + 0.22), M.gold, T(0, Y + 1.02, zc)); b.add(box(wd + 0.12, 0.03, dp + 0.12), M.gold, T(0, Y + 0.865, zc));
    const col = lathe([[0.045, 0], [0.045, 0.03], [0.026, 0.06], [0.024, 0.42], [0.04, 0.45], [0.055, 0.52], [0.055, 0.54]], lite ? 5 : 8);
    for (const w of [W([-wd / 2, zc + dp / 2], [wd / 2, zc + dp / 2]), W([wd / 2, zc + dp / 2], [wd / 2, zc - dp / 2]), W([wd / 2, zc - dp / 2], [-wd / 2, zc - dp / 2]), W([-wd / 2, zc - dp / 2], [-wd / 2, zc + dp / 2])]) { const n = Math.round(w.L / 0.33), e = w.L / n; for (let i = 0; i < n; i++) { b.add(w.sweepArch((i + 0.5) * e, e / 2 - 0.02, Y + 0.62, 0.2, [[-0.03, -0.02], [-0.015, 0.03], [0.02, 0.03], [0.03, -0.02]], 0, null, 6), M.gold); const q = w.at(i * e, Y + 0.09, i ? -0.02 : 0); b.add(col, M.gold, T(q.x, q.y, q.z)); if (!lite) b.add(leafGeo(0.1, 0.12, 0.03), M.gold, new THREE.Matrix4().multiplyMatrices(w.m, T(i * e, Y + 0.72, 0.01))); } }
    for (const s of [-1, 1]) st.push([s * (wd / 2 - 0.36), Y + 0.1, zc + dp / 2 - 0.07, 0, 0.58, 1]);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; b.add(lathe([[0.13, 0], [0.13, 0.05], [0.075, 0.1], [0.07, 0.34], [0.1, 0.38], [0.17, 0.56], [0.17, 0.6]], 10), M.gold, T(Math.cos(a) * 0.52, Y + 1.06, z + Math.sin(a) * 0.52)); } b.add(lathe([[0.2, 0], [0.2, 0.6]], 12), M.gild, T(0, Y + 1.06, z)); b.add(lathe([[0.7, 0], [0.95, 0.06], [0.97, 0.12], [0, 0.12]], 12), M.gold, T(0, Y + 1.6, z)); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; st.push([Math.cos(a) * 0.93, Y + 3.15, z + Math.sin(a) * 0.93, Math.PI / 2 - a, 0.62, 1]); b.add(lathe([[0.02, -0.2], [0.13, 0]], 8), M.gold, T(Math.cos(a) * 0.93, Y + 3.15, z + Math.sin(a) * 0.93)); }
    const tier = (r, y0, h, n, m) => { b.add(prism(n, r * 0.86, r * 0.86, h, y0, Math.PI / n), M.gild, T(0, 0, z)); for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2, wl = new Wall([Math.cos(a1) * r, z + Math.sin(a1) * r], [Math.cos(a0) * r, z + Math.sin(a0) * r]); b.add(lathe([[0.022, 0], [0.022, h * 0.62], [0.035, h * 0.66], [0.02, h * 0.7]], 7), m, T(Math.cos(a0) * r, y0, z + Math.sin(a0) * r)); b.add(wl.sweepArch(wl.L / 2, wl.L / 2 - 0.02, y0 + h * 0.62, wl.L * 0.55, [[-0.018, -0.02], [-0.01, 0.018], [0.02, 0.018], [0.03, -0.02]], 0, null, 5), m); gable(b, wl, wl.L / 2, wl.L, y0 + h * 0.74, wl.L * 0.95, 0.01, m); pinnacle(b, Math.cos(a0) * r, y0 + h * 0.7, z + Math.sin(a0) * r, 0.035 + r * 0.03, h * 0.75, m, 2); } b.add(prism(n, r * 1.1, r * 1.1, 0.05, y0 - 0.05, Math.PI / n), m, T(0, 0, z)); };
    tier(0.9, Y + 1.74, 2.0, 12, M.gold); for (const [n, r, y0, h2] of [[12, 0.83, Y + 1.8, 0.66], [12, 0.55, Y + 4.05, 0.62], [6, 0.33, Y + 6.0, 0.5]]) for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2; if (n < 12 || Math.abs(a - Math.PI / 2) > 0.4 || y0 > Y + 2) st.push([Math.cos(a) * r, y0, z + Math.sin(a) * r, Math.PI / 2 - a, h2, 1]); } tier(0.6, Y + 4.0, 1.7, 12, M.gold); tier(0.37, Y + 5.95, 1.3, 6, M.gold); const sy = Y + 7.35; b.add(prism(6, 0.26, 0.012, 1.9, sy, 0), M.gold, T(0, 0, z)); for (let i = 1; i < 10; i++) for (let a = 0; a < 6; a++) b.add(new THREE.OctahedronGeometry(0.045, 0), M.gold, T(Math.cos(a * Math.PI / 3) * 0.27 * (1 - i / 10.5), sy + i * 0.18, z + Math.sin(a * Math.PI / 3) * 0.27 * (1 - i / 10.5)));
    b.add(new THREE.SphereGeometry(0.06, 10, 8), M.gold, T(0, sy + 1.93, z)); b.add(box(0.024, 0.42, 0.024), M.gold, T(0, sy + 2.15, z)); b.add(box(0.22, 0.024, 0.024), M.gold, T(0, sy + 2.2, z));
    b.add(box(0.4, 0.78, 0.05), M.night, T(0, Y + 2.28, z + 0.82)); b.add(box(0.03, 0.4, 0.02), M.gold, T(0, Y + 2.3, z + 0.85)); b.add(box(0.2, 0.03, 0.02), M.gold, T(0, Y + 2.38, z + 0.85));
    for (const s of [-1, 1]) for (const x of [0.72, 1.12, 1.52]) candle(b, fl, s * (x + 0.38), Y + 1.06, z + 0.35, 0.3, 0.03, 1.15);
  }
  function organ(b) { // a white case with gilt carving: round towers of tin pipes, flats in two storeys between them, and a small copy on the gallery front
    const C = M.ivory, lf = [acanthus(0.2, 0.34, 0.09, 4), acanthus(0.13, 0.22, 0.06, 3)], seg = lite ? 12 : 20, ps = lite ? 6 : 9;
    const pipe = (x, y, z, r, l) => { b.add(lathe([[r * 0.25, 0], [r, r * 6], [r, l], [r * 0.88, l], [r * 0.88, l - 0.08]], ps), M.tin, T(x, y, z)); if (!lite) b.add(box(r * 1.2, r * 0.6, 0.012), M.iron, T(x, y + r * 6.9, z - r)); };
    const crest = (x, y, z, w, h) => { const g = acanthus(w * 0.42, h, 0.1, 4); for (let i = -2; i <= 2; i++) b.add(g, M.foliage, new THREE.Matrix4().multiplyMatrices(T(x + i * w * 0.18, y, z, Math.PI), new THREE.Matrix4().makeRotationZ(-i * 0.4))); };
    const tower = (x, z, r, y0, y1, n, k = 1) => { // z is the front plane; the tower bows out of it
      const H = y1 - y0; b.add(lathe([[0, -0.62 * k], [r * 0.3, -0.56 * k], [r * 0.42, -0.42 * k], [r * 0.8, -0.24 * k], [r * 1.08, -0.1 * k], [r * 1.14, -0.05 * k], [r * 1.14, 0.03 * k], [r * 0.6, 0.04 * k]], seg), C, T(x, y0, z)); b.add(lathe([[r * 1.15, -0.06 * k], [r * 1.18, -0.035 * k], [r * 1.15, -0.01 * k]], seg), M.gold, T(x, y0, z));
      b.add(lathe([[r * 0.7, -0.3 * k], [r * 1.06, -0.2 * k], [r * 1.08, 0], [r * 1.2, 0.1 * k], [r * 1.32, 0.16 * k], [r * 1.32, 0.24 * k], [r * 1.16, 0.3 * k], [r * 1.16, 0.36 * k], [0, 0.42 * k]], seg), C, T(x, y1, z)); for (const [q, y] of [[1.09, -0.22], [1.34, 0.2]]) b.add(lathe([[r * q, (y - 0.025) * k], [r * q + 0.025 * k, y * k], [r * q, (y + 0.025) * k]], seg), M.gold, T(x, y1, z));
      b.add(prism(8, r * 0.62, r * 0.62, H, y0, Math.PI / 8), M.dark, T(x, 0, z)); for (const e of [-1, 1]) { b.add(box(0.13 * k, H, 0.4), C, T(x + e * r * 1.06, y0 + H / 2, z + 0.14)); b.add(box(0.03 * k, H * 0.96, 0.02), M.gold, T(x + e * r * 1.06, y0 + H / 2, z - 0.065)); }
      for (let i = 0; i < n; i++) { const a = Math.PI * (i + 0.5) / n, t = Math.abs(i - (n - 1) / 2) / ((n - 1) / 2), pr = r * Math.PI / n * 0.44, X = x + Math.cos(a) * r * 0.86, Z = z - Math.sin(a) * r * 0.86; pipe(X, y0 + 0.04, Z, pr, H * (0.9 - 0.08 * (1 - t))); const o = (h, g, f) => b.add(g, M.foliage, new THREE.Matrix4().multiplyMatrices(T(x + Math.cos(a) * r * 1.02, h, z - Math.sin(a) * r * 1.02, Math.PI / 2 + a), new THREE.Matrix4().makeRotationZ(f))); if (!lite || i % 2) { o(y1 - 0.22 * k, lf[k < 0.7 ? 1 : 0], Math.PI); if (k > 0.7) o(y0 - 0.28, lf[1], 0); } }
      crest(x, y1 + 0.38 * k, z - r * 0.75, r * 1.3, 0.34 * k);
    };
    const flat = (x0, x1, z, y0, y1, n, up) => { const w = x1 - x0, m = (x0 + x1) / 2; b.add(box(w, y1 - y0, 0.06), M.dark, T(m, (y0 + y1) / 2, z + 0.24)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, pr = w / n * 0.44; pipe(x0 + t * w, y0 + 0.05, z + 0.06, pr, (y1 - y0) * (0.66 + 0.24 * (up > 0 ? t : 1 - t))); if (!lite || i % 2) b.add(lf[1], M.foliage, new THREE.Matrix4().multiplyMatrices(T(x0 + t * w, y1 - 0.02, z - 0.03, Math.PI), new THREE.Matrix4().makeRotationZ(Math.PI))); } b.add(box(w + 0.06, 0.2, 0.5), C, T(m, y1 + 0.08, z + 0.12)); b.add(box(w + 0.06, 0.03, 0.03), M.gold, T(m, y1 + 0.0, z - 0.14)); b.add(box(w + 0.06, 0.03, 0.03), M.gold, T(m, y1 + 0.16, z - 0.14)); };
    const y0 = P.gal.y + 0.3, z = 39.75, roof = (x) => P.vS + P.vH * prof(Math.min(1, x / P.w)) - 0.75;
    b.add(box(9.7, 11.6, 0.03), M.night, T(0, y0 + 5.8, 42.14)); // deep blue wall behind the case
    b.add(box(5.6, 2.3, 1.7), C, T(0, y0 + 1.15, z + 1.05)); b.add(box(6.9, 0.5, 1.9), C, T(0, y0 + 2.4, z + 1.0)); b.add(box(8.3, 0.36, 2.0), C, T(0, y0 + 2.8, z + 0.95)); for (const [w, y, q] of [[5.62, 2.12, 0.19], [6.92, 2.62, 0.04], [8.32, 2.95, -0.06]]) b.add(box(w, 0.04, 0.03), M.gold, T(0, y0 + y, z + q)); for (const s of sides) for (let i = 0; i < 4; i++) crest(s * (0.55 + i * 0.68), y0 + 1.0, z + 0.18, 0.5, 0.7); b.add(box(8.0, 5.0, 1.0), C, T(0, y0 + 5.2, z + 1.0));
    const yb = y0 + 3.15, f = [15.9, 15.0, 13.7]; tower(0, z, 0.66, yb + 0.35, Math.min(f[0], roof(0.9)), 9); for (const s of sides) { tower(s * 1.78, z, 0.5, yb + 0.1, Math.min(f[1], roof(2.4)), 7); tower(s * 3.5, z, 0.62, yb - 0.1, Math.min(f[2], roof(4.2)), 9);
      const a = [s * 0.72, s * 1.22].sort((p, q) => p - q), c = [s * 2.33, s * 2.82].sort((p, q) => p - q); flat(...a, z, yb + 0.2, yb + 2.6, 6, s); flat(...a, z, yb + 2.85, yb + 5.0, 6, -s); flat(...c, z, yb, yb + 2.2, 5, -s); flat(...c, z, yb + 2.45, yb + 4.2, 5, s); }
    const g = P.gal.v - 0.12, h = P.gal.y; b.add(box(2.3, 2.3, 0.7), C, T(0, h + 1.55, g + 0.36)); b.add(box(2.5, 0.16, 0.8), C, T(0, h + 0.35, g + 0.36)); tower(0, g, 0.36, h + 0.45, h + 2.85, 7, 0.6); for (const s of sides) { tower(s * 0.98, g, 0.3, h + 0.45, h + 2.5, 7, 0.55); const a = [s * 0.4, s * 0.66].sort((p, q) => p - q); flat(...a, g, h + 0.45, h + 2.1, 4, s); }
    b.add(box(1.7, 1.15, 0.7), M.dark, T(0, y0 + 0.6, z - 0.75)); // console between the two
  }
  await tick();
  // ---- repeated furniture
  const inst = [];
  const m4 = (l) => l.map((a) => (a.isMatrix4 ? a : T(...a)));
  inst.push({ name: 'pier', geo: pierGeo(0.52, P.arcS, lite), m: m4([-1, 1].flatMap((s) => NAVE.slice(1, 5).map((v) => [s * 5.3, 0, v]))) });
  inst.push({ name: 'pierX', geo: pierGeo(0.82, P.vS, lite, 12), m: m4([-1, 1].flatMap((s) => [17.45, 6.5].map((v) => [s * 5.3, 0, v]))) });
  inst.push({ name: 'pierC', geo: pierGeo(0.6, P.arcS - 1, lite), m: m4([-1, 1].flatMap((s) => [0.6, P.apV].map((v) => [s * 5.3, 0, v]))) });
  for (const L of new Set(PEWS.map((q) => q[2]))) inst.push({ name: 'pew' + L, geo: pewGeo(L, lite), m: PEWS.filter((p) => p[2] === L).map(([u, v, , r]) => T(u, F, v, -r)) });
  { const c = new Mesher(); for (const e of [-1, 1]) { for (const q of [-0.2, 0.2]) c.add(box(0.032, q < 0 ? 0.92 : 0.44, 0.032), M.darkv, T(e * 0.235, q < 0 ? 0.46 : 0.22, q)); c.add(box(0.03, 0.03, 0.4), M.darkv, T(e * 0.235, 0.2, 0)); } c.add(lathe([[0, 0], [0.3, 0], [0.33, 0.03], [0.32, 0.08], [0, 0.1]], 4), M.cloth, new THREE.Matrix4().makeRotationY(Math.PI / 4).setPosition(0, 0.42, 0)); c.add(box(0.47, 0.42, 0.06), M.cloth, T(0, 0.72, -0.19)); inst.push({ name: 'chair', geo: c.geometry(), m: chairs }); const k = new Mesher(); for (const e of [-1, 1]) for (const q of [-0.19, 0.19]) k.add(box(0.02, q < 0 ? 0.82 : 0.44, 0.02), M.tin, T(e * 0.23, q < 0 ? 0.41 : 0.22, q)); k.add(box(0.46, 0.04, 0.44), M.vinyl, T(0, 0.45, 0)); k.add(box(0.46, 0.34, 0.03), M.vinyl, T(0, 0.68, -0.2)); inst.push({ name: 'black', geo: k.geometry(), m: black }); }
  await tick(); const lg = lampGeo(); inst.push({ name: 'lamp', geo: lg.solid, m: m4(lamps.map(([x, y, z, , k]) => [x, y, z, 0, 0.85 + k * 0.5])) });
  await tick(); const statues = []; { const g = new Mesher(), small = st.filter((q) => q[4] < 0.7); g.add(lathe([[0.17, 0], [0.18, 0.03], [0.135, 0.3], [0.11, 0.52], [0.135, 0.72], [0.12, 0.8], [0.04, 0.84], [0.04, 0.86]], 9), M.gold); const h = new THREE.SphereGeometry(0.068, 8, 6); h.translate(0, 0.92, 0); g.add(h, M.gold); for (const e of [-1, 1]) { const l = new THREE.CylinderGeometry(0.03, 0.04, 0.3, 5); l.rotateX(-0.95).rotateY(-e * 0.45).translate(e * 0.1, 0.62, 0.1); g.add(l, M.gold); const w = acanthus(0.17, 0.62, 0.03, 4); w.rotateY(Math.PI).rotateZ(-e * 0.28).translate(e * 0.09, 0.34, -0.08); g.add(w, M.foliage); const w2 = acanthus(0.17, 0.62, 0.03, 4); w2.rotateZ(-e * 0.28).translate(e * 0.09, 0.34, -0.08); g.add(w2, M.foliage); } inst.push({ name: 'figurine', geo: g.geometry(), m: small.map(([x, y, z, r, h2]) => T(x, y, z, r, h2)) }); } { const mat = new THREE.MeshStandardMaterial(); for (const a of [0, 1]) { const l = st.filter((q) => q[5] === a && q[4] >= 0.7); if (l.length) { const g = robedFigure(mat, { height: 1, arms: a ? 'pray' : 'open' }).children[0].geometry, q = new Mesher().add(g.index ? g : (g.setIndex([...Array(g.attributes.position.count).keys()]), g), a ? M.gold : M.white); statues.push({ geo: q.geometry(), m: l.map(([x, y, z, r, h]) => T(x, y, z, r, h)) }); } } }
  const chains = new Mesher(); for (const [x, y, z, l] of lamps) chains.add(lathe([[0.008, 0], [0.008, l]], 5), M.iron, T(x, y + 1.1, z));
  const gg = raw(glass.p, glass.u, glass.i, glass.n); gg.setAttribute('aG', new THREE.Float32BufferAttribute(glass.a, 2));
  return { solid: b.geometry(), chains: chains.geometry(), glass: gg, inst, statues, lampGlow: { geo: lg.glow, m: m4(lamps.map(([x, y, z, , k]) => [x, y, z, 0, 0.85 + k * 0.5])) }, lamps, flames, cups };
}
