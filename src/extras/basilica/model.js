// The Basilica interior itself: nave of five bays, transept, chancel with polygonal apse and ambulatory, four side chapels, Lady Chapel,
// organ gallery, high altar with its tabernacle tower, pews, lamps and candles. Everything is generated; nothing here is loaded.
import * as THREE from 'three';
import { K, M, Mesher, V, T, box, sweep, lathe, prism, arch, prof, cell, rib, ribLine, halfRib, Wall, outline, halfAt, raw } from './kit.js';
import { P, FLOOR as F, NAVE, WIN, CHOIR, PEWS, chapelRing, ladyEnd, apse } from './plan.js';
import { robedFigure } from '../../figures.js';

const CAP = (r, h) => [[r, 0], [r * 1.25, h * 0.04], [r * 1.25, h * 0.1], [r, h * 0.14], [r * 1.05, h * 0.35], [r * 1.3, h * 0.65], [r * 1.75, h * 0.84], [r * 1.8, h * 0.86], [r * 2, h * 0.9], [r * 2, h], [0, h]];
const BASE = (r) => [[r * 2, 0], [r * 2, r * 1.1], [r * 1.9, r * 1.25], [r * 1.55, r * 1.45], [r * 1.35, r * 1.8], [r * 1.5, r * 2.1], [r * 1.45, r * 2.4], [r * 1.05, r * 2.6], [r, r * 2.8]];

function leafGeo(w, h, out) { // one curled capital leaf, foot at the origin, growing up and out along +z
  const p = [], ix = [], nu = 4, nv = 6;
  for (let j = 0; j <= nv; j++) { const t = j / nv, ww = w * (0.55 + 0.75 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.8)) * (1 - 0.35 * t) / 2, z = out * t ** 2.2 * (1 - 0.1 * t) + 0.004, y = h * (Math.sin(t * Math.PI * 0.62) / Math.sin(Math.PI * 0.62) * (t < 0.62 / 0.62 ? 1 : 1)); for (let i = 0; i <= nu; i++) { const s = i / nu * 2 - 1; p.push(s * ww, y - (t > 0.8 ? (t - 0.8) * h * 0.9 : 0), z + 0.12 * w * (1 - s * s) + (i % 2 ? 0.05 * w : 0)); } }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; ix.push(a, a + 1, c, a + 1, c + 1, c); }
  return raw(p, null, ix);
}
function shaft(b, x, z, r, y0, y1, { seg = 12, mat = M.shaft, cap = true, base = true, ch = 0.42, leaves = 6, a0 = 0, lite = false } = {}) {
  const yb = base ? y0 + r * 2.8 : y0, yc = cap ? y1 - ch : y1;
  b.add(lathe([[r, yb], [r, yc]], seg), mat, T(x, 0, z)); if (base) b.add(lathe(BASE(r), seg), M.stone, T(x, y0, z));
  const mid = (yb + yc) / 2; if (y1 - y0 > 5) b.add(lathe([[r, -0.07], [r * 1.35, -0.045], [r * 1.35, 0.045], [r, 0.07]], seg), M.gold, T(x, mid, z));
  if (!cap) return;
  b.add(lathe(CAP(r, ch), seg), M.rib, T(x, yc, z)); if (lite) return;
  for (let t = 0; t < 2; t++) { const g = leafGeo(r * 1.15, ch * (t ? 0.72 : 0.5), r * (t ? 1.05 : 0.7)); for (let i = 0; i < leaves; i++) { const a = a0 + (i + t * 0.5) / leaves * Math.PI * 2; b.add(g, M.gold, new THREE.Matrix4().multiplyMatrices(T(x, yc + ch * 0.13, z, a), T(0, 0, r * 1.0))); } }
}
const octa = (r, h) => prism(8, r / Math.cos(Math.PI / 8), r / Math.cos(Math.PI / 8), h);

function pierGeo(R, top, lite, k = 1) { // clustered pier: octagonal core, eight shafts, leafy capitals under one abacus
  const b = new Mesher(), r = 0.115 * k, rr = R * 0.72;
  b.add(octa(R * 1.12, 0.32), M.stone, T(0, F, 0)); b.add(lathe([[R * 1.04, 0.32], [R * 1.0, 0.38], [R * 0.9, 0.42]], 24), M.stone, T(0, F, 0));
  b.add(octa(rr, top - F - 0.9), M.core, T(0, F + 0.4, 0));
  b.add(lathe([[rr, 0], [rr * 1.08, 0.1], [rr * 1.28, 0.36], [rr * 1.34, 0.4]], 16), M.core, T(0, top - 0.6, 0));
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; shaft(b, Math.cos(a) * rr, Math.sin(a) * rr, r, F + 0.4, top - 0.16, { ch: 0.5 * k, a0: a, lite, seg: lite ? 8 : 12 }); }
  b.add(octa(R * 1.02, 0.07), M.rib, T(0, top - 0.17, 0)); b.add(octa(R * 1.1, 0.1), M.stone, T(0, top - 0.1, 0));
  return b.geometry();
}

function pewGeo(L, lite) { // solid oak: pierced Gothic ends, sloped back, kneeler, rack with books; faces north (-z), origin on the floor
  const b = new Mesher(), end = new THREE.Shape(), Q = (x, y) => end.lineTo(x, y);
  end.moveTo(-0.29, 0); Q(0.31, 0); Q(0.31, 0.1); Q(0.25, 0.14); Q(0.27, 0.78); end.quadraticCurveTo(0.27, 0.9, 0.19, 0.93); end.quadraticCurveTo(0.13, 0.98, 0.1, 1.04); end.quadraticCurveTo(0.02, 0.98, -0.03, 0.9); end.quadraticCurveTo(-0.08, 0.68, -0.22, 0.62); end.quadraticCurveTo(-0.29, 0.6, -0.27, 0.5); Q(-0.23, 0.14); Q(-0.29, 0.1); end.closePath();
  const hole = new THREE.Path(); outline(0.085, 0.24, 0.5, 0.14, 5).forEach(([x, y], i) => (i ? hole.lineTo(x + 0.02, y) : hole.moveTo(x + 0.02, y)));
  const g = new THREE.ExtrudeGeometry(end, { depth: 0.055, bevelEnabled: !lite, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1, curveSegments: 5 }); g.rotateY(-Math.PI / 2);
  const ins = new THREE.ShapeGeometry(new THREE.Shape(hole.getPoints())); ins.rotateY(-Math.PI / 2);
  for (const s of [-1, 1]) { b.add(g, M.oak, T(s * L / 2 + 0.0275, 0, 0)); if (!lite) { const q = ins.clone(); b.add(q, M.dark, T(-L / 2 - 0.036, 0, 0)); const q2 = ins.clone(); q2.rotateY(Math.PI); b.add(q2, M.dark, T(L / 2 + 0.036, 0, 0.04)); } }
  const slab = (w, h, d, x, y, z, rx = 0, m = M.oak) => b.add(box(w, h, d), m, new THREE.Matrix4().multiplyMatrices(T(x, y, z), new THREE.Matrix4().makeRotationX(rx)));
  slab(L, 0.035, 0.42, 0, 0.44, -0.03, 0.05); slab(L, 0.5, 0.025, 0, 0.68, 0.19, 0.16); slab(L, 0.05, 0.06, 0, 0.945, 0.235); slab(L, 0.32, 0.02, 0, 0.26, 0.16);
  slab(L - 0.1, 0.09, 0.02, 0, 0.72, 0.3); slab(L - 0.1, 0.012, 0.1, 0, 0.67, 0.26); // book rack on the back
  slab(L - 0.16, 0.05, 0.13, 0, 0.17, 0.42, 0, M.red); for (const x of [-0.35, 0.35]) slab(0.05, 0.15, 0.09, x * L, 0.075, 0.42, 0, M.dark);
  if (!lite) for (let i = 0; i < Math.floor(L * 1.6); i++) { const x = -L / 2 + 0.35 + i * 0.6 + Math.sin(i * 7.3 + L) * 0.12; if (Math.abs(x) < L / 2 - 0.1) slab(0.15, 0.2, 0.032, x, 0.785, 0.268, 0.1, i % 3 ? M.book : { ...M.book, c: [0.02, 0.05, 0.09] }); }
  return b.geometry();
}

function lampGeo() { // six-sided brass lantern with amber glass; origin at the bottom finial
  const b = new Mesher(), g = [];
  b.add(lathe([[0, 0], [0.03, 0.02], [0.05, 0.07], [0.02, 0.1], [0.06, 0.13], [0.16, 0.2], [0.19, 0.21], [0.19, 0.25], [0.15, 0.26]], 12), M.brass);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; b.add(lathe([[0.013, 0.25], [0.013, 0.72], [0.02, 0.73], [0.0, 0.84]], 6), M.brass, T(Math.cos(a) * 0.165, 0, Math.sin(a) * 0.165)); const m = a + Math.PI / 6, w = new Wall([Math.cos(a) * 0.165, Math.sin(a) * 0.165], [Math.cos(a + Math.PI / 3) * 0.165, Math.sin(a + Math.PI / 3) * 0.165]); b.add(sweep(w.archLine(w.L / 2, 0.075, 0.6, 0.12, 0, 5, 0.26), w.side, [[-0.008, 0], [0, 0.012], [0.008, 0]]), M.brass); void m; }
  b.add(prism(6, 0.2, 0.2, 0.035, 0.7), M.brass); b.add(prism(6, 0.18, 0.03, 0.34, 0.735), M.brass); b.add(lathe([[0.03, 1.07], [0.055, 1.1], [0.02, 1.14], [0.035, 1.17], [0, 1.2]], 10), M.brass);
  g.push(prism(6, 0.142, 0.142, 0.44, 0.26)); return { solid: b.geometry(), glow: g[0] };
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
  if (stick) b.add(lathe([[r * 4, 0], [r * 4, 0.015], [r * 1.6, 0.06], [r * 0.7, 0.1], [r * 0.6, stick * 0.45], [r * 1.5, stick * 0.5], [r * 0.6, stick * 0.55], [r * 0.7, stick * 0.88], [r * 2.2, stick * 0.96], [r * 2.2, stick], [0, stick]], 12), M.brass, T(x, y, z));
  b.add(lathe([[r, 0], [r, h - 0.004], [r * 0.7, h], [0, h - 0.006]], 10), M.wax, T(x, y + stick, z)); fl.push([x, y + stick + h + 0.028, z, 1]);
}

export async function buildModel(atlas, { lite = false, tick = async () => {} } = {}) { // tick: a chance to give the frame back
  const b = new Mesher(), st = [], glass = { p: [], n: [], u: [], a: [], i: [] }, flames = [], lamps = [], pools = [], sides = [-1, 1], n0 = lite ? 0.6 : 1;
  const Vlt = (a, k) => b.add(a, k), nr = Math.round(12 * n0), nq = Math.round(16 * n0) & ~1;
  const web = (C, A, B, S, H, m) => Vlt(cell(C, A, B, S, H, nr, nq), { ...m, c: [Math.hypot((A[0] + B[0]) / 2 - C[0], (A[1] + B[1]) / 2 - C[1]) / 10, Math.hypot(B[0] - A[0], B[1] - A[1]) / 20, S > 9 ? 1 : 0] }); // size of the web, and whether angels are painted on it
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
  const splay = (w, s, hw, y0, S, H, e, d, m = M.wall) => {
    const A = outline(hw + e, y0 - e * 0.9, S, H + e, 10), C = outline(hw, y0, S, H, 10), p = [], ix = [], n = A.length;
    A.push(A[0]); C.push(C[0]); for (let i = 0; i <= n; i++) { const q = w.at(s + A[i][0], A[i][1], 0), t = w.at(s + C[i][0], C[i][1], d); p.push(q.x, q.y, q.z, t.x, t.y, t.z); }
    for (let i = 0; i < n; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    let g = raw(p, null, ix).toNonIndexed(); const f = (g2) => { g2.computeVertexNormals(); g2.setIndex([...Array(g2.attributes.position.count).keys()]); return g2; }; g = f(g);
    const c = w.at(s, (y0 + S) / 2, 0), N = g.attributes.normal, Q = g.attributes.position; let t = 0; for (let i = 0; i < N.count; i++) t += (c.x - Q.getX(i)) * N.getX(i) + (c.y - Q.getY(i)) * N.getY(i) + (c.z - Q.getZ(i)) * N.getZ(i);
    if (t < 0) { const a = Q.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const x = a[i + k]; a[i + k] = a[i + 3 + k]; a[i + 3 + k] = x; } f(g); }
    b.add(g, m); b.add(w.sweepArch(s, hw + e, S, H + e, [[-0.02, -0.07], [0.05, -0.07], [0.06, -0.02], [0.02, 0.03], [-0.03, 0.02]], 0, y0 - e * 0.9, 10), M.rib);
    b.add(box(hw * 2 + e * 2 + 0.24, 0.09, 0.2), M.rib, new THREE.Matrix4().multiplyMatrices(w.m, T(s, y0 - e * 0.9 - 0.045, 0.03)));
    return { s, w: (hw + e) * 2, y0: y0 - e * 0.9, S, H: H + e };
  };
  const bo = atlas.fo, qu = atlas.qu;
  let sid = 0;
  const twoLight = (w, s, y0, S, H, hw, sun, d = -0.28) => { // four saints: two lights of two tiers under a quatrefoil
    const h = splay(w, s, hw, y0, S, H, 0.24, d), ym = (y0 + S) / 2, g = d + 0.02, k = sid++;
    for (const [i, x] of [[0, -1], [1, 1]]) for (let t = 0; t < 2; t++) { const a = s + (x < 0 ? -hw : 0.03), c = s + (x < 0 ? -0.03 : hw); quad(w, a, c, t ? ym : y0, t ? S : ym, g, sub(atlas['b' + (k * 2 + i * 3 + t * 5 + (k >> 1)) % 6], 0, 0, 1, 0.84), 1, sun); }
    strips(w, s, hw, S, S, H, S + H, g, bo, 0.9, sun, 8); quad(w, s - 0.32, s + 0.32, S + H * 0.52 - 0.32, S + H * 0.52 + 0.32, g + 0.012, sub(atlas.st, 0.18, 0.1, 0.82, 1), 1.1, sun);
    bar([w.at(s, y0, d + 0.05), w.at(s, (y0 + S) / 2, d + 0.05), w.at(s, S + 0.35, d + 0.05)], w, 0.05); for (const x of [-1, 1]) bar(w.archLine(s + x * hw / 2, hw / 2, S, hw * 0.85, d + 0.05, 7), w); ring(w, s, S + H * 0.52, 0.36, d + 0.05);
    bar(w.archLine(s, hw - 0.03, S, H, d + 0.05, 10, y0), w); b.add(box(hw * 2, 0.05, 0.04), M.iron, new THREE.Matrix4().multiplyMatrices(w.m, T(s, ym, d + 0.05)));
    pools.push({ w, s, y: (y0 + S) / 2 }); return h;
  };
  const oneLight = (w, s, y0, S, H, hw, panels, sun, d = -0.25) => {
    const h = splay(w, s, hw, y0, S, H, 0.17, d), g = d + 0.02; let y = y0;
    for (const [n, ph, crop = 1] of panels) { quad(w, s - hw, s + hw, y, y + ph, g, sub(atlas[n], 0, 0, 1, crop), 1, sun); y += ph; if (y < S + H - 0.2) b.add(box(hw * 2, 0.04, 0.04), M.iron, new THREE.Matrix4().multiplyMatrices(w.m, T(s, y, d + 0.04))); }
    if (y < S) quad(w, s - hw, s + hw, y, S, g, sub(qu, 0, 0, 0.32, 1), 0.9, sun); strips(w, s, hw, Math.max(y, S), S, H, S + H, g, bo, 0.95, sun, 6);
    bar(w.archLine(s, hw - 0.03, S, H, d + 0.05, 9, y0), w, 0.04); return h;
  };
  // ---- walls
  const LV = [0, 0.02]; void LV;
  const TOP = P.vS + P.vH + 0.15;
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
      b.add(wi.panel(P.arcS, TOP, { notch }), M.wall); b.add(wo.panel(P.arcS, P.arcS + P.ailH + 0.1, { notch }), M.wall); arcade(wi, L / 2, hw, P.arcS, P.arcH);
      // aisle wall and window
      const wa = s > 0 ? W([P.aisle, v0], [P.aisle, v1]) : W([-P.aisle, v1], [-P.aisle, v0]), sw = s > 0 ? WIN[i] - v0 : v1 - WIN[i];
      const h = twoLight(wa, sw, 3.45, 9.85, 2.15, 0.98, s < 0); b.add(wa.panel(F, P.arcS + P.ailH + 0.1, { holes: [h] }), M.wall);
      bay(s * (P.wo + P.aisle) / 2, vc, (P.aisle - P.wo) / 2, L / 2, P.arcS, P.ailH, M.sky, 0.75);
      station(wa, sw, wIdx.n++); await tick();
    }
    for (let i = 1; i < 5; i++) { b.add(ribLine([O, NAVE[i]], [s * P.aisle, NAVE[i]], P.arcS, P.ailH, 1.1, nq), M.rib); for (const d of [-0.2, 0, 0.2]) shaft(b, s * (P.aisle - 0.02 - (d ? 0 : 0.1)), NAVE[i] + d, 0.09, F, P.arcS, { ch: 0.4, lite: lite || !!d }); for (const d of [-0.16, 0, 0.16]) { shaft(b, s * (P.w - (d ? 0 : 0.1)), NAVE[i] + d, 0.075, P.arcS + 0.02, P.vS, { ch: 0.4, lite: lite || !!d }); } b.add(box(0.3, 0.08, 0.62), M.rib, T(s * (P.w - 0.1), P.vS, NAVE[i])); }
    // aisle ends against the organ front
    b.add((s > 0 ? W([P.aisle, 42.2], [P.wo, 42.2]) : W([-P.wo, 42.2], [-P.aisle, 42.2])).panel(F, 12.7), M.wall); b.add((s > 0 ? W([P.aisle, 42.2], [P.w, 42.2]) : W([-P.w, 42.2], [-P.aisle, 42.2])).panel(F, 9), M.wall);
    door(s > 0 ? W([8.35, 42.15], [6.65, 42.15]) : W([-6.65, 42.15], [-8.35, 42.15]), 1.5, 3.2);
    // ---- transept arm
    await tick();
    const E = s * P.tr, len = P.tr - P.w, hv = (P.tv1 - P.tv0) / 2;
    for (const c of [0, 1]) bay(s * (P.w + len * (c * 2 + 1) / 4), P.tc, len / 4, hv, P.vS, P.vH, M.sky, 1.05);
    b.add(ribLine([s * (P.w + len / 2), P.tv0], [s * (P.w + len / 2), P.tv1], P.vS, P.vH, 1.4, 24), M.rib);
    for (const v of [P.tv0, P.tv1]) for (const u of [P.w + len / 2, P.tr - 0.1]) for (const d of [-0.16, 0, 0.16]) shaft(b, s * (u + d * (u > 16 ? 0.7 : 1)), v + (v > 12 ? -1 : 1) * (d ? 0.02 : 0.12), 0.1, F, P.vS, { ch: 0.45, lite: lite || !!d });
    for (const south of [true, false]) { // side walls of the arm: arch into the aisle, then a tall lancet
      const v = south ? P.tv1 : P.tv0, w = (s > 0) === south ? W([s * P.tr, v], [s * P.w, v]) : W([s * P.w, v], [s * P.tr, v]); const at = (u) => Math.abs(u - w.A[0] * s), ac = at((P.wo + P.aisle) / 2), hw = (P.aisle - P.wo) / 2 - 0.12;
      const h = twoLight(w, at(12.95), 3.45, 9.85, 2.15, 0.98, south && s < 0);
      b.add(w.panel(F, TOP, { notch: [{ s: ac, w: hw * 2, S: P.arcS, H: P.ailH - 0.35 }], holes: [h] }), M.wall); arcade(w, ac, hw, P.arcS, P.ailH - 0.35, F, 0.6); station(w, at(12.95), wIdx.n++);
      const bk = (s > 0) === south ? W([O, v + (south ? 0.45 : -0.45)], [s * P.aisle, v + (south ? 0.45 : -0.45)]) : W([s * P.aisle, v + (south ? 0.45 : -0.45)], [O, v + (south ? 0.45 : -0.45)]); b.add(bk.panel(F, 12.7, { notch: [{ s: bk.L / 2, w: hw * 2, S: P.arcS, H: P.ailH - 0.35 }] }), M.wall);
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
      b.add(w.panel(F, TOP, { holes: [h, ...low] }), M.wall); door(new Wall([w.at(c - 0.95, 0, 0.05).x, w.at(c - 0.95, 0, 0.05).z], [w.at(c + 0.95, 0, 0.05).x, w.at(c + 0.95, 0, 0.05).z]), 1.9, 3.1, true);
      // painted saints either side of the door
      for (const [x, n] of [[-2.25, s > 0 ? 'paul' : 'dominic'], [2.25, s > 0 ? 'george' : 'anthony']]) picture(w, c + x, 4.6, 1.05, 1.9, n, true);
    }
    await tick();
    // ---- chancel aisle: solid bay, two chapel arches, corner altar
    const cu = s * (P.wo + P.aisle) / 2, hu = (P.aisle - P.wo) / 2;
    for (let i = 0; i < 4; i++) { const v1 = CHOIR[i], v0 = CHOIR[i + 1]; bay(cu, (v0 + v1) / 2, hu, (v1 - v0) / 2, P.arcS, P.ailH, M.sky, 0.75); if (i) b.add(ribLine([O, v1], [s * P.aisle, v1], P.arcS, P.ailH, 1.1, nq), M.rib); if (i) for (const d of [-0.2, 0, 0.2]) shaft(b, s * (P.aisle - 0.02 - (d ? 0 : 0.1)), v1 + d, 0.09, F, P.arcS, { ch: 0.4, lite: lite || !!d }); }
    { const w = s > 0 ? W([P.aisle, P.amb], [P.aisle, P.tv0]) : W([-P.aisle, P.tv0], [-P.aisle, P.amb]), at = (v) => (s > 0 ? v - P.amb : P.tv0 - v);
      const h1 = twoLight(w, at(3.35), 3.45, 9.85, 2.15, 0.9, false), h2 = oneLight(w, at(-14.6), 3.4, 8, 1.6, 0.62, [['b' + (s > 0 ? 1 : 4), 4.6, 0.86]], false), notch = P.chapV.map((v) => ({ s: at(v), w: P.chap.w * 2, S: P.chap.S, H: 3.1 }));
      b.add(w.panel(F, 12.7, { notch, holes: [h1, h2] }), M.wall); for (const v of P.chapV) { arcade(w, at(v), P.chap.w, P.chap.S, 3.1, F, 0.7); for (const x of [-1, 1]) shaft(b, s * (P.aisle + 0.16), v + x * (P.chap.w - 0.1), 0.1, F, P.chap.S + 0.02, { ch: 0.4, lite }); }
      const e = s > 0 ? W([P.wo - 0.1, P.amb], [P.aisle, P.amb]) : W([-P.aisle, P.amb], [-P.wo + 0.1, P.amb]), h3 = oneLight(e, e.L / 2, 3.9, 8.2, 1.5, 0.62, [['a' + (s > 0 ? 5 : 2), 2.2], ['a' + (s > 0 ? 0 : 6), 2.1]], false); b.add(e.panel(F, 12.7, { holes: [h3] }), M.chapel); sideAltar(cu, P.amb + 0.1, 0, 2.2, s > 0 ? 'mad' : 'p4', s); }
    for (const [ci, vc] of P.chapV.entries()) {
      await tick();
      const r = chapelRing(s, vc), C = [s * 11.9, vc], cw = s > 0 ? [5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5], q = cw.map((i) => r[i]); // north to south on the east side: walls face the chapel
      polyVault(C, r, P.chap.S, P.chap.H, M.goldsky, 0.7, true);
      for (let i = 0; i < 5; i++) { const w = W(q[i], q[i + 1]), back = i === 2, diag = i === 1 || i === 3, holes = []; if (back || diag) { const south = (w.A[1] + w.B[1]) / 2 > vc; holes.push(oneLight(w, w.L / 2, back ? 4.3 : 3.2, back ? 7.4 : 7.2, back ? 1.3 : 1.2, back ? 0.62 : 0.52, [['a' + (ci * 3 + i + (s > 0 ? 4 : 0)) % 9, back ? 2.2 : 1.95], back ? ['fo', 0.9] : ['a' + (ci * 3 + i + (s > 0 ? 4 : 0) + 5) % 9, 1.95]], s < 0 && (back || south))); } b.add(w.panel(F, 10.2, { holes }), M.chapel); if (i) shaft(b, q[i][0] * 0.997, q[i][1] + Math.sign(vc - q[i][1]) * 0.05, 0.08, F, P.chap.S, { ch: 0.34, lite }); }
      sideAltar(s * 14.25, vc, -s * Math.PI / 2, 2.0, ['p1', 'p5', 'mad', 'p2'][ci * 2 + (s > 0 ? 1 : 0)], s + ci);
      b.add(octa(1, 0.02), M.white, T(C[0], F, C[1])); lamps.push([C[0], P.chap.S + P.chap.H - 2.6, C[1], 2.2, 0.6]);
    }
    // chancel arcade between vessel and aisle
    for (const [v0, v1] of [[P.apV, 0.6], [0.6, P.tv0]]) { const L = v1 - v0, hw = L / 2 - 0.46, a = s > 0 ? W([U, v0], [U, v1]) : W([U, v1], [U, v0]), o = s > 0 ? W([O, v1], [O, v0]) : W([O, v0], [O, v1]), notch = [{ s: L / 2, w: hw * 2, S: P.arcS - 1, H: P.arcH + 0.6 }]; b.add(a.panel(P.arcS - 1, TOP, { notch }), M.sanct); b.add(o.panel(P.arcS - 1, 12.7, { notch }), M.wall); arcade(a, L / 2, hw, P.arcS - 1, P.arcH + 0.6); }
    for (const v of [0.6, P.apV]) for (const d of [-0.16, 0, 0.16]) shaft(b, s * (P.w - (d ? 0 : 0.1)), v + d, 0.075, P.arcS - 0.98, P.vS, { ch: 0.4, lite: lite || !!d });
  }
  await tick();
  // ---- nave and crossing vaults
  for (let i = 0; i < 5; i++) { bay(0, (NAVE[i] + NAVE[i + 1]) / 2, P.w, (NAVE[i + 1] - NAVE[i]) / 2, P.vS, P.vH, M.sky, 1); if (i) b.add(ribLine([-P.w, NAVE[i]], [P.w, NAVE[i]], P.vS, P.vH, 1.45, 26), M.rib); }
  bay(0, P.tc, P.w, (P.tv1 - P.tv0) / 2, P.vS, P.vH, M.goldsky, 1.3, M.ribGold, 2);
  for (const v of [P.tv0, P.tv1]) b.add(ribLine([-P.w, v], [P.w, v], P.vS, P.vH, 2.7, 28), M.ribGold); for (const u of [-P.w - 0.15, P.w + 0.15]) b.add(ribLine([u, P.tv0], [u, P.tv1], P.vS, P.vH, 2.7, 28), M.ribGold);
  for (const [v0, v1] of [[P.apV, 0.6], [0.6, P.tv0]]) { bay(0, (v0 + v1) / 2, P.w, (v1 - v0) / 2, P.vS, P.vH, M.goldsky, 1, M.ribGold); b.add(ribLine([-P.w, v0], [P.w, v0], P.vS, P.vH, 1.45, 26), M.ribGold); }
  await tick();
  { // apse: five painted sides over an open arcade, ambulatory behind
    const r = apse(P.w), o = apse(5.75), C = [0, P.apV + 0.01]; polyVault(C, r, P.vS, P.vH, M.goldsky, 1);
    const names = ['paul', 'dominic', 'mad', 'anthony', 'george'];
    for (let i = 0; i < 5; i++) { const w = W(r[i + 1], r[i]), hw = w.L / 2 - 0.4, notch = [{ s: w.L / 2, w: hw * 2, S: 5.9, H: 2.1 }]; b.add(w.panel(5.9, TOP, { notch }), M.sanct); arcade(w, w.L / 2, hw, 5.9, 2.1, null, 0.62); const bk = W(o[i], o[i + 1]); b.add(bk.panel(5.9, 12.7, { notch: [{ s: bk.L / 2, w: hw * 2, S: 5.9, H: 2.1 }] }), M.wall); picture(w, w.L / 2, 10.1, 1.5, 2.6, names[i], true); shaft(b, r[i][0] * 0.98, P.apV + (r[i][1] - P.apV) * 0.98, 0.09, 5.95, P.vS, { ch: 0.4, lite }); }
    bay(0, (P.apV + P.amb) / 2, P.wo, (P.apV - P.amb) / 2, P.arcS, P.ailH, M.sky, 0.8);
    const w = W([-P.wo - 0.1, P.amb], [P.wo + 0.1, P.amb]), c = w.L / 2; b.add(w.panel(F, 12.7, { notch: [{ s: c, w: P.lady.open * 2, S: 7.2, H: 3.9 }] }), M.wall); arcade(w, c, P.lady.open, 7.2, 3.9, F, 0.9); for (const s of sides) shaft(b, s * (P.lady.open - 0.12), P.amb + 0.1, 0.13, F, 7.25, { ch: 0.45, lite });
  }
  await tick();
  { // ---- Lady Chapel
    const L = P.lady, r = ladyEnd(), vm = (L.v0 + L.vc) / 2; bay(0, vm, L.w, (L.v0 - L.vc) / 2, L.S, L.H, M.sky, 0.9); polyVault([0, L.vc + 0.01], r, L.S, L.H, M.sky, 0.9); b.add(ribLine([-L.w, L.vc], [L.w, L.vc], L.S, L.H, 1.2, 22), M.ribGold);
    const front = W([L.w, L.v0], [-L.w, L.v0]); b.add(front.panel(F, 12.4, { notch: [{ s: L.w, w: L.open * 2, S: 7.2, H: 3.9 }] }), M.chapel);
    for (const s of sides) { const w = s > 0 ? W([L.w, L.vc], [L.w, L.v0]) : W([-L.w, L.v0], [-L.w, L.vc]); b.add(w.panel(F, 12.4, { holes: [oneLight(w, w.L / 2, 3.4, 8.2, 2.1, 0.68, [['b' + (s > 0 ? 5 : 0), 5.0, 0.92]], s < 0)] }), M.chapel); }
    for (let i = 0; i < 5; i++) { const w = W(r[i + 1], r[i]); b.add(w.panel(F, 12.4, { holes: [oneLight(w, w.L / 2, i === 2 ? 5.2 : 3.4, 8.2, 2.0, 0.66, [['b' + [2, 4, 1, 3, 0][i], i === 2 ? 3.4 : 5.0, i === 2 ? 0.66 : 0.92]], i >= 3)] }), M.chapel); if (i) shaft(b, r[i][0] * 0.985, L.vc + (r[i][1] - L.vc) * 0.985, 0.09, F, L.S, { ch: 0.4, lite }); }
    // baroque altar: twisted columns, broken pediment, the Madonna between them
    const z = -26.6, y = F; b.add(box(4.4, 0.16, 2.6), M.white, T(0, y + 0.08, z + 0.1)); b.add(box(3.8, 0.16, 2.0), M.white, T(0, y + 0.24, z)); b.add(box(2.9, 0.95, 0.8), M.white, T(0, y + 0.8, z + 0.1)); b.add(box(3.1, 0.07, 0.95), M.white, T(0, y + 1.3, z + 0.1)); b.add(box(3.4, 1.4, 0.4), M.white, T(0, y + 1.0, z - 0.45));
    for (const s of sides) { const p = [], ix = [], n = 40, m = 14; for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const t = j / n, a = i / m * Math.PI * 2, tw = t * Math.PI * 7, e = 0.035; p.push(Math.cos(tw) * e + Math.cos(a) * 0.1, t * 1.9, Math.sin(tw) * e + Math.sin(a) * 0.1); } for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = j * (m + 1) + i, c = a + m + 1; ix.push(a, c, a + 1, a + 1, c, c + 1); }
      for (const q of [1.05, 1.5]) { b.add(raw(p, null, ix), q > 1.2 ? M.gold : M.shaft, T(s * q, y + 1.85, z - 0.3)); b.add(lathe(CAP(0.1, 0.26), 12), M.gold, T(s * q, y + 3.72, z - 0.3)); b.add(lathe([[0.17, 0], [0.17, 0.06], [0.13, 0.1], [0.14, 0.14], [0.1, 0.17]], 14), M.gold, T(s * q, y + 1.7, z - 0.3)); }
      b.add(sweep([V(s * 0.75, y + 4.55, z - 0.3), V(s * 1.0, y + 4.72, z - 0.3), V(s * 1.35, y + 4.6, z - 0.3), V(s * 1.8, y + 4.2, z - 0.3)], V(0, 0, 1), [[-0.2, -0.05], [-0.25, 0.06], [0.25, 0.06], [0.2, -0.05]], true), M.gold); for (const u of [0.45, 0.8, 1.15]) candle(b, flames, s * u, y + 1.335, z + 0.12, 0.3, 0.02, 0.42); }
    b.add(box(3.6, 0.22, 0.5), M.gold, T(0, y + 4.1, z - 0.3)); picture(W([-1, z - 0.42], [1, z - 0.42]), 1, y + 2.85, 1.35, 2.0, 'mad', true); st.push([0, y + 4.25, z - 0.3, 0, 0.9, 0]); lamps.push([0, 8.6, -20.4, 3.4, 1]);
    for (const s of sides) for (let i = 0; i < 3; i++) b.add(box(0.55, 0.9, 1.7), M.dark, T(s * 4.15, F + 0.45, -18.5 - i * 1.8)), b.add(box(0.12, 1.9, 1.7), M.dark, T(s * 4.45, F + 0.95, -18.5 - i * 1.8)); // choir stalls
  }
  await tick();
  { // ---- south front: organ gallery, vestibule
    const w = W([P.w, 42.2], [-P.w, 42.2]), G = P.gal; b.add(w.panel(F, TOP, { notch: [{ s: P.w, w: 3.2, S: 4.4, H: 1.3 }] }), M.wall); arcade(w, P.w, 1.6, 4.4, 1.3, F, 0.5);
    b.add(box(P.w * 2, 0.3, 42.2 - G.v), M.oak, T(0, G.y + 0.15, (42.2 + G.v) / 2)); for (let i = 0; i < 9; i++) b.add(box(0.16, 0.22, 42.2 - G.v), M.dark, T(-4.4 + i * 1.1, G.y - 0.1, (42.2 + G.v) / 2)); b.add(box(P.w * 2, 0.42, 0.3), M.dark, T(0, G.y - 0.05, G.v + 0.15));
    const f = W([P.w, G.v], [-P.w, G.v]); b.add(box(P.w * 2, 0.14, 0.24), M.oak, T(0, G.y + 1.42, G.v)); b.add(box(P.w * 2, 0.12, 0.2), M.oak, T(0, G.y + 0.36, G.v)); b.add(box(P.w * 2, 1.0, 0.05), M.dark, T(0, G.y + 0.9, G.v + 0.06));
    for (let i = 0; i < 20; i++) { const s = 0.245 + i * 0.49; b.add(f.sweepArch(s, 0.2, G.y + 0.95, 0.3, [[-0.035, -0.02], [-0.02, 0.03], [0.03, 0.03], [0.045, -0.02]], 0.02, G.y + 0.42, 5), M.oak); b.add(new THREE.OctahedronGeometry(0.05, 0), M.gold, T(4.9 - s, G.y + 1.3, G.v - 0.05)); }
    for (const s of sides) { b.add(ribLine([s * P.w, G.v + 0.2], [s * 1.7, G.v + 0.2], 4.2, 1.5, 0.9, 12), M.oak); shaft(b, s * 1.75, G.v + 0.25, 0.1, F, G.y - 0.2, { ch: 0.35, lite, mat: M.oak }); }
    organ(b);
    const q = P.vest, c = (q.v0 + q.v1) / 2, hv = (q.v1 - q.v0) / 2; bay(0, c, q.w, hv, 4.6, 2.4, M.sky, 0.8);
    for (const s of sides) b.add((s > 0 ? W([q.w, q.v0], [q.w, q.v1]) : W([-q.w, q.v1], [-q.w, q.v0])).panel(F, 7.1), M.wall); b.add(W([-q.w, q.v0], [q.w, q.v0]).panel(F, 7.1, { notch: [{ s: q.w, w: 3.2, S: 4.4, H: 1.3 }] }), M.wall); b.add(W([q.w, q.v1], [-q.w, q.v1]).panel(F, 7.1, { notch: [{ s: q.w, w: P.door.w * 2, S: P.door.top, H: 0 }] }), M.wall);
    for (const [u, z] of [[-1.55, 42.55], [1.55, 42.55]]) b.add(box(0.12, 5.2, 0.8), M.wall, T(u * 1.06, F + 2.6, z)); lamps.push([0, 4.5, 45.3, 2.2, 0.8]);
    // the font, just inside
    b.add(octa(0.75, 0.16), M.white, T(0, F, 37.2)); b.add(lathe([[0.36, 0.16], [0.3, 0.24], [0.16, 0.34], [0.15, 0.66], [0.3, 0.78], [0.46, 0.9], [0.48, 1.08], [0.42, 1.1], [0.38, 1.0], [0, 0.96]], 24), M.white, T(0, F, 37.2)); b.add(lathe([[0.4, 1.09], [0.36, 1.2], [0.12, 1.42], [0.05, 1.6], [0.08, 1.66], [0, 1.74]], 16), M.brass, T(0, F, 37.2));
  }
  await tick();
  { // ---- sanctuary
    for (const [i, u, v0, v1] of [[0, 4.3, 5.6, 10.2], [1, 4.0, 5.2, 9.7], [2, 3.7, 4.8, 9.2]]) b.add(box(u * 2, 0.15, v1 - v0 + 10), M.white, T(0, F + 0.075 + i * 0.15, (v1 + v0) / 2 - 5));
    const y = F + 0.45; b.add(box(2.5, 0.1, 1.15), M.oak, T(0, y + 0.95, 7.75)); b.add(box(2.55, 0.012, 0.7), M.linen, T(0, y + 1.007, 7.75)); b.add(box(0.7, 0.45, 0.012), M.linen, T(0, y + 0.78, 8.33)); // the altar of sacrifice, of carved oak
    for (const v of [7.3, 8.2]) { const w = v > 8 ? W([-1.12, v], [1.12, v]) : W([1.12, v], [-1.12, v]); b.add(w.panel(y, y + 0.9), M.oak); for (let i = 0; i < 4; i++) { b.add(w.sweepArch(0.28 + i * 0.56, 0.22, y + 0.5, 0.26, [[-0.03, -0.03], [-0.02, 0.035], [0.03, 0.035], [0.05, -0.03]], 0.02, y + 0.1, 6), M.blond); } }
    for (const s of sides) { b.add((s > 0 ? W([1.12, 7.3], [1.12, 8.2]) : W([-1.12, 8.2], [-1.12, 7.3])).panel(y, y + 0.9), M.oak); for (const u of [0.85, 1.6]) candle(b, flames, s * u, u > 1 ? y : y + 1.01, 7.75, 0.34, 0.03, u > 1 ? 1.15 : 0.16); }
    // ambo, chairs, umbraculum
    b.add(box(0.8, 1.1, 0.6), M.oak, T(-2.7, y + 0.55, 3.65)); b.add(box(0.9, 0.05, 0.6), M.oak, new THREE.Matrix4().multiplyMatrices(T(-2.7, y + 1.2, 3.62), new THREE.Matrix4().makeRotationX(-0.35)));
    for (const x of [2.2, 2.95, 3.0]) { const v = x > 2.96 ? 0.4 : 1.6; b.add(box(0.6, 0.45, 0.55), M.oak, T(x, y + 0.23, v)); b.add(box(0.6, 1.0, 0.08), M.dark, T(x, y + 0.95, v - 0.27)); b.add(box(0.54, 0.05, 0.5), M.red, T(x, y + 0.48, v)); }
    b.add(lathe([[0.03, 0], [0.03, 2.5]], 8), M.gold, T(-3.0, y, -1.5)); { const p = [], ix = [], uv = [], n = 24; for (let j = 0; j <= 6; j++) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, t = j / 6, r = 0.62 * Math.sin(t * 1.35) * (1 - 0.04 * Math.cos(a * 12) * t); p.push(Math.cos(a) * r, 2.75 - t * t * 0.75, Math.sin(a) * r); uv.push(i / n * 12, t); } for (let j = 0; j < 6; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, c = a + n + 1; ix.push(a, a + 1, c, a + 1, c + 1, c); } b.add(raw(p, uv, ix), M.umbra, T(-3.0, y, -1.5)); }
    highAltar(b, st, flames);
  }
  await tick();
  // ---- floor (tile), with the walks of a church marked in darker bands by the shader
  b.add(new THREE.PlaneGeometry(36, 78.25).rotateX(-Math.PI / 2), M.tile, T(0, F, 8.625));
  // votive stands at the transept corners and before the Lady Chapel
  const cups = [];
  for (const [u, v, r] of [[-8.6, 7.0, Math.PI / 2], [8.6, 7.0, -Math.PI / 2], [-6.6, -15.0, 0], [6.6, -15.0, 0]]) { const m = T(u, F, v, r); for (let t = 0; t < 4; t++) { b.add(box(1.5, 0.025, 0.14), M.iron, new THREE.Matrix4().multiplyMatrices(m, T(0, 0.72 + t * 0.1, 0.2 - t * 0.15))); for (let i = 0; i < 12; i++) { const q = V(-0.66 + i * 0.12, 0.735 + t * 0.1, 0.2 - t * 0.15).applyMatrix4(m), h = Math.sin(i * 12.9 + t * 78.2 + u) * 43758.5; cups.push([q.x, q.y, q.z, (h - Math.floor(h)) < 0.66 ? 1 : 0]); } } for (const x of [-0.7, 0.7]) b.add(box(0.035, 0.75, 0.4), M.iron, new THREE.Matrix4().multiplyMatrices(m, T(x, 0.375, 0))); }
  for (const [i, v] of WIN.entries()) for (const s of sides) if (i < 4) lamps.push([s * 3.6, 7.4, v, 5.2, 1]);
  for (const s of sides) { lamps.push([s * 8.2, 7.6, 12, 6, 1], [s * 13.4, 7.6, 12, 6, 1], [s * 7.45, 6.8, 3.35, 4.2, 0.8], [s * 7.45, 6.8, -9.1, 4.2, 0.8], [s * 3.4, 8.2, -2.6, 5.0, 1]); }

  function picture(w, s, y, pw, ph, name, archd = false) { // gilt frame round a painting; (s, y) is its middle
    const g = new THREE.PlaneGeometry(pw, ph), u = g.attributes.uv, r = atlas[name]; for (let i = 0; i < 4; i++) u.setXY(i, r[0] + (r[2] - r[0]) * u.getX(i), r[1] + (r[3] - r[1]) * u.getY(i));
    b.add(g, M.paint, new THREE.Matrix4().multiplyMatrices(w.m, T(s, y, 0.05))); const f = [[-pw / 2, -ph / 2], [-pw / 2, ph / 2], [pw / 2, ph / 2], [pw / 2, -ph / 2]], m = archd ? M.gold : M.oak;
    for (const x of [-1, 1]) b.add(box(0.09, ph + 0.18, 0.12), m, new THREE.Matrix4().multiplyMatrices(w.m, T(s + x * (pw / 2 + 0.045), y, 0.05))); for (const q of [-1, 1]) b.add(box(pw + 0.18, 0.09, 0.12), m, new THREE.Matrix4().multiplyMatrices(w.m, T(s, y + q * (ph / 2 + 0.045), 0.05))); void f;
    if (archd) { gable(b, w, s, pw + 0.3, y + ph / 2 + 0.1, pw * 0.7, 0.05); for (const x of [-1, 1]) { const q = w.at(s + x * (pw / 2 + 0.12), y - ph / 2, 0.06); pinnacle(b, q.x, q.y, q.z, 0.09, ph + 0.75, M.gold, 2); } }
  }
  function station(w, s, i) { const n = ['p1', 'p3', 'p2', 'p5', 'p4'][i % 5]; picture(w, s, 2.42, n === 'p4' ? 0.72 : 0.78, 1.12, n); gable(b, w, s, 1.0, 3.0, 0.32, 0.07, M.oak); }
  function door(w, dw, dh, big = false) { const s = w.L / 2; b.add(w.sweepArch(s, dw / 2 + 0.05, F + dh - 0.5, dw * 0.55, [[-0.05, -0.12], [0.1, -0.12], [0.12, 0], [0.05, 0.06], [-0.05, 0.05]], 0, F, 8), M.rib); const n = big ? 2 : 1, sh = new THREE.Shape(outline(dw / 2, F, F + dh - 0.5, dw * 0.55, 8).map(([x, y]) => new THREE.Vector2(x + s, y))); b.add(new THREE.ShapeGeometry(sh).applyMatrix4(w.m), M.dark, null); for (let q = 0; q < n * 2; q++) b.add(w.sweepArch(s + (q - n + 0.5) * dw / (n * 2), dw / (n * 4) - 0.06, F + dh - 0.95, 0.25, [[-0.02, -0.02], [0, 0.03], [0.02, -0.02]], 0.02, F + 0.25, 5), M.oak); }
  function sideAltar(u, v, ry, wd, name, k) { const m = T(u, F, v, ry), at = (x, y, z) => new THREE.Matrix4().multiplyMatrices(m, T(x, y, z)), d = 0.45; b.add(box(wd + 0.8, 0.14, 1.7), M.white, at(0, 0.07, 0.85)); b.add(box(wd, 0.9, 0.6), M.white, at(0, 0.59, d)); b.add(box(wd + 0.16, 0.07, 0.75), M.white, at(0, 1.07, d)); b.add(box(wd + 0.1, 0.02, 0.5), M.linen, at(0, 1.115, d + 0.05)); b.add(box(wd, 0.35, 0.28), M.white, at(0, 1.28, 0.2));
    const A = V(-wd / 2, 0, 0.2).applyMatrix4(m), B = V(wd / 2, 0, 0.2).applyMatrix4(m), w = new Wall([A.x, A.z], [B.x, B.z]); picture(w, wd / 2, F + 2.35, 0.95, 1.4, name, true); for (const x of [-1, 1]) { const q = V(x * wd * 0.38, 0, 0.2).applyMatrix4(m); if (!lite) st.push([q.x, F + 1.52, q.z, ry, 1.0, (k + x + 3) % 2 ? 1 : 0]); for (const e of [0.2, 0.42]) { const c = V(x * wd * e, 0, 0.52).applyMatrix4(m); candle(b, flames, c.x, F + 1.12, c.z, 0.22, 0.016, 0.3); } } }
  function highAltar(b, st, fl) {
    const z = P.apV - 0.3, y = F + 0.45; for (let i = 0; i < 3; i++) b.add(box(5.4 - i * 0.6, 0.15, 3.4 - i * 0.6), M.white, T(0, y + 0.075 + i * 0.15, z + 0.3)); const Y = y + 0.45;
    b.add(box(3.1, 0.95, 0.85), M.white, T(0, Y + 0.475, z + 0.3)); b.add(box(3.3, 0.08, 1.0), M.white, T(0, Y + 0.99, z + 0.3)); const f = W([-1.55, z + 0.73], [1.55, z + 0.73]); for (let i = 0; i < 5; i++) { b.add(f.sweepArch(0.31 + i * 0.62, 0.23, Y + 0.55, 0.26, [[-0.03, -0.03], [-0.02, 0.04], [0.03, 0.04], [0.05, -0.03]], 0.02, Y + 0.08, 6), M.gold); if (i !== 2) b.add(new THREE.PlaneGeometry(0.4, 0.62), { ...M.metal, k: K.goldsky, c: [1, 1, 1], r: 0.4, m: 0.6 }, T(-1.24 + i * 0.62, Y + 0.42, z + 0.735)); }
    for (const [h, d] of [[0.28, 0.5], [0.52, 0.32]]) b.add(box(3.6, h, d), M.white, T(0, Y + 1.03 + h / 2, z - 0.05)); b.add(box(3.8, 2.6, 0.3), M.white, T(0, Y + 1.3, z - 0.35));
    // reredos: gilt arcade with angels, then the twelve-sided tabernacle tower
    const w = W([-1.95, z - 0.18], [1.95, z - 0.18]); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = 1.95 + s * (0.78 + i * 0.44), hh = 1.95 - i * 0.22; b.add(w.sweepArch(x, 0.17, Y + 1.6 + hh * 0.42, 0.24, [[-0.03, -0.035], [-0.02, 0.03], [0.03, 0.03], [0.05, -0.035]], 0.05, Y + 1.56, 6), M.gold); b.add(new THREE.PlaneGeometry(0.36, hh * 0.55), { ...M.sky, r: 0.5 }, T(x - 1.95, Y + 1.56 + hh * 0.275, z - 0.175)); gable(b, w, x, 0.44, Y + 1.62 + hh * 0.5, 0.42, 0.07); pinnacle(b, x - 1.95 + s * 0.22, Y + 1.55, z - 0.12, 0.09, hh * 1.05, M.gold, 3); st.push([x - 1.95, Y + 1.57, z - 0.04, 0, 0.78, 1]); }
    b.add(box(3.9, 0.06, 0.36), M.gold, T(0, Y + 1.56, z - 0.15));
    const tier = (r, y0, h, n, m) => { b.add(prism(n, r * 0.86, r * 0.86, h, y0, Math.PI / n), M.bronze, T(0, 0, z)); for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2, wl = new Wall([Math.cos(a1) * r, z + Math.sin(a1) * r], [Math.cos(a0) * r, z + Math.sin(a0) * r]); b.add(lathe([[0.022, 0], [0.022, h * 0.62], [0.035, h * 0.66], [0.02, h * 0.7]], 7), m, T(Math.cos(a0) * r, y0, z + Math.sin(a0) * r)); b.add(wl.sweepArch(wl.L / 2, wl.L / 2 - 0.02, y0 + h * 0.62, wl.L * 0.55, [[-0.018, -0.02], [-0.01, 0.018], [0.02, 0.018], [0.03, -0.02]], 0, null, 5), m); gable(b, wl, wl.L / 2, wl.L, y0 + h * 0.74, wl.L * 0.95, 0.01, m); pinnacle(b, Math.cos(a0) * r, y0 + h * 0.7, z + Math.sin(a0) * r, 0.035 + r * 0.03, h * 0.75, m, 2); } b.add(prism(n, r * 1.1, r * 1.1, 0.05, y0 - 0.05, Math.PI / n), m, T(0, 0, z)); };
    tier(0.62, Y + 1.62, 1.35, 12, M.gold); tier(0.42, Y + 3.15, 1.05, 12, M.gold); tier(0.25, Y + 4.35, 0.75, 6, M.gold); b.add(prism(6, 0.2, 0.01, 1.25, Y + 5.2, 0), M.gold, T(0, 0, z)); for (let i = 1; i < 7; i++) for (let a = 0; a < 6; a++) b.add(new THREE.OctahedronGeometry(0.03, 0), M.gold, T(Math.cos(a * Math.PI / 3) * 0.2 * (1 - i / 7.5), Y + 5.2 + i * 0.17, z + Math.sin(a * Math.PI / 3) * 0.2 * (1 - i / 7.5)));
    b.add(new THREE.SphereGeometry(0.075, 14, 10), M.gold, T(0, Y + 6.5, z, 0, [1.7, 1, 0.9])); b.add(new THREE.SphereGeometry(0.045, 10, 8), M.gold, T(0.12, Y + 6.57, z)); b.add(box(0.018, 0.5, 0.018), M.gold, T(-0.02, Y + 6.75, z)); b.add(box(0.2, 0.018, 0.018), M.gold, T(-0.02, Y + 6.88, z)); // the Lamb with the cross
    b.add(box(0.42, 0.7, 0.05), M.gold, T(0, Y + 1.95, z + 0.56)); b.add(box(0.03, 0.4, 0.03), M.bronze, T(0, Y + 1.98, z + 0.6)); b.add(box(0.22, 0.03, 0.03), M.bronze, T(0, Y + 2.05, z + 0.6));
    for (const s of [-1, 1]) for (const x of [0.72, 1.12, 1.52]) candle(b, fl, s * x, Y + 1.3, z + 0.08, 0.42, 0.024, 0.62);
  }
  function organ(b) { // Gothic oak case in five towers, tin front pipes, gilt pipe shades
    const y0 = P.gal.y + 0.3, zf = 39.6, w = W([P.w, zf], [-P.w, zf]); b.add(box(8.6, 2.5, 2.3), M.blond, T(0, y0 + 1.25, zf + 1.25)); for (let i = 0; i < 11; i++) b.add(w.sweepArch(0.95 + i * 0.8, 0.31, y0 + 1.6, 0.4, [[-0.03, -0.02], [-0.02, 0.04], [0.03, 0.04], [0.05, -0.02]], 0.12, y0 + 0.35, 6), M.oak); b.add(box(8.9, 0.16, 2.5), M.oak, T(0, y0 + 2.5, zf + 1.2)); b.add(box(1.7, 1.15, 0.7), M.oak, T(0, y0 + 0.6, zf - 0.35)); for (let i = 0; i < 4; i++) b.add(box(0.8, 0.02, 0.14), M.linen, T(0, y0 + 0.86 + i * 0.07, zf - 0.68 + i * 0.09));
    const yb = y0 + 2.6, tw = [[-3.55, 1.35, 3.9, 7], [-2.05, 1.5, 4.6, 9], [0, 2.3, 7.1, 9], [2.05, 1.5, 4.6, 9], [3.55, 1.35, 3.9, 7]];
    for (const [x, ww, h, n] of tw) {
      const top = Math.min(yb + h, P.vS + P.vH * prof(Math.min(1, (Math.abs(x) + ww / 2) / P.w)) - 0.5), H = top - yb, tall = n === 9 && ww > 2 || ww < 1.4; b.add(box(ww, H * 0.98, 1.5), M.dark, T(x, yb + H * 0.49, zf + 1.3));
      for (const s of [-1, 1]) { b.add(box(0.13, H, 0.3), M.oak, T(x + s * ww / 2, yb + H / 2, zf + 0.1)); pinnacle(b, x + s * ww / 2, top - 0.05, zf + 0.1, 0.13, 1.05, M.oak, 3); } b.add(box(ww + 0.25, 0.16, 0.5), M.oak, T(x, top, zf + 0.15)); gable(b, w, P.w - x, ww, top + 0.08, ww * 0.42, -0.1, M.oak);
      for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2) / ((n - 1) / 2), pw = (ww - 0.2) / n, r = pw * 0.47, sh = tall ? 1 - 0.3 * Math.abs(t) : 0.72 + 0.28 * Math.abs(t) ** 1.2, l = (H - 0.35) * sh, bow = tall ? 0.28 * (1 - t * t) : 0, X = x + t * (ww / 2 - 0.1 - pw / 2), Z = zf + 0.05 - bow; b.add(lathe([[r * 0.25, 0], [r, 0.55], [r, 0.62], [r, l], [r * 0.9, l], [r * 0.9, l - 0.1]], lite ? 10 : 16), M.tin, T(X, yb + 0.05, Z)); b.add(box(r * 1.25, r * 0.55, 0.02), M.iron, T(X, yb + 0.05 + 0.6 + r * 0.3, Z - r * 0.98)); b.add(box(r * 1.35, 0.018, 0.05), M.tin, T(X, yb + 0.05 + 0.585, Z - r * 0.97));
        b.add(leafGeo(pw * 1.1, 0.42, 0.1), M.gold, new THREE.Matrix4().multiplyMatrices(T(X, yb + l + 0.36, Z - 0.02, Math.PI), new THREE.Matrix4().makeRotationX(Math.PI))); }
    }
  }
  await tick();
  // ---- repeated furniture
  const inst = [];
  const m4 = (l) => l.map((a) => (a.isMatrix4 ? a : T(...a)));
  inst.push({ name: 'pier', geo: pierGeo(0.62, P.arcS, lite), m: m4([-1, 1].flatMap((s) => NAVE.slice(1, 5).map((v) => [s * 5.3, 0, v]))) });
  inst.push({ name: 'pierX', geo: pierGeo(0.86, P.vS, lite, 1.25), m: m4([-1, 1].flatMap((s) => [17.45, 6.5].map((v) => [s * 5.3, 0, v]))) });
  inst.push({ name: 'pierC', geo: pierGeo(0.62, P.arcS - 1, lite), m: m4([-1, 1].flatMap((s) => [0.6, P.apV].map((v) => [s * 5.3, 0, v]))) });
  inst.push({ name: 'pierA', geo: pierGeo(0.42, 5.9, true, 0.7), m: m4(apse(5.3).slice(1, 5).map(([u, v]) => [u, 0, v])) });
  for (const L of [3.3, 1.9, 4.0]) inst.push({ name: 'pew' + L, geo: pewGeo(L, lite), m: PEWS.filter((p) => p[2] === L).map(([u, v, , r]) => T(u, F, v, -r)) });
  await tick(); const lg = lampGeo(); inst.push({ name: 'lamp', geo: lg.solid, m: m4(lamps.map(([x, y, z, , k]) => [x, y, z, 0, 0.9 + k * 0.5])) });
  await tick(); const statues = []; { const mat = new THREE.MeshStandardMaterial(); for (const a of [0, 1]) { const l = st.filter((q) => q[5] === a); if (l.length) { const g = robedFigure(mat, { height: 1, arms: a ? 'pray' : 'open' }).children[0].geometry, q = new Mesher().add(g.index ? g : (g.setIndex([...Array(g.attributes.position.count).keys()]), g), a ? M.gold : M.white); statues.push({ geo: q.geometry(), m: l.map(([x, y, z, r, h]) => T(x, y, z, r, h)) }); } } }
  const chains = new Mesher(); for (const [x, y, z, l] of lamps) chains.add(lathe([[0.008, 0], [0.008, l]], 5), M.iron, T(x, y + 1.1, z));
  const gg = raw(glass.p, glass.u, glass.i, glass.n); gg.setAttribute('aG', new THREE.Float32BufferAttribute(glass.a, 2));
  return { solid: b.geometry(), chains: chains.geometry(), glass: gg, inst, statues, lampGlow: { geo: lg.glow, m: m4(lamps.map(([x, y, z, , k]) => [x, y, z, 0, 0.9 + k * 0.5])) }, lamps, flames, cups };
}
