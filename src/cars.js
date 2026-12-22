// Parked cars: lofted bodies with real glasshouses, wheels and lights. Every car has a light far shape in culled tiles;
// the detailed shape is laid over it for the ones around the camera.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TER } from './terrain.js';

const PAINT = [['#dfe1e2', 24], ['#111214', 20], ['#54585d', 17], ['#93979b', 14], ['#16264a', 8], ['#6d1414', 7], ['#26456f', 4], ['#8a8371', 3], ['#243a2c', 2], ['#8c3c14', 1]];
// lower body stations, front to back: z, half width, sill y, shoulder y, deck y
// cabin: z of windscreen foot, roof front, roof rear, rear-glass foot; half width at belt and roof; roof height; pillar splits
const SHAPES = {
  sedan: { p: 0.4, wheel: [0.33, 1.42, -1.38], body: [[2.36, 0.68, 0.3, 0.58, 0.63], [2.2, 0.83, 0.21, 0.67, 0.73], [1.6, 0.91, 0.19, 0.8, 0.86], [0.95, 0.92, 0.19, 0.88, 0.95], [-0.9, 0.92, 0.19, 0.92, 0.98], [-1.7, 0.91, 0.2, 0.95, 1.04], [-2.22, 0.86, 0.26, 0.93, 1.01], [-2.36, 0.76, 0.36, 0.84, 0.9]], cab: [1.0, 0.22, -0.82, -1.62, 0.83, 0.6, 1.45, [0.05]] },
  suv: { p: 0.36, wheel: [0.38, 1.46, -1.42], body: [[2.36, 0.74, 0.36, 0.74, 0.82], [2.24, 0.88, 0.28, 0.84, 0.93], [1.6, 0.95, 0.25, 0.95, 1.03], [1.05, 0.96, 0.25, 1.0, 1.08], [-1.6, 0.96, 0.25, 1.03, 1.1], [-2.2, 0.92, 0.3, 1.03, 1.1], [-2.36, 0.84, 0.42, 0.98, 1.04]], cab: [1.12, 0.48, -1.9, -2.24, 0.87, 0.68, 1.74, [0.02, -1.05]] },
  pickup: { p: 0.14, wheel: [0.4, 1.78, -1.78], body: [[2.86, 0.8, 0.42, 0.86, 0.95], [2.74, 0.93, 0.34, 0.98, 1.07], [2.0, 0.99, 0.31, 1.06, 1.14], [1.3, 1.0, 0.31, 1.09, 1.16], [-2.6, 1.0, 0.33, 1.11, 1.17], [-2.86, 0.97, 0.44, 1.09, 1.15]], cab: [1.38, 0.72, -0.72, -0.92, 0.9, 0.7, 1.88, [0.0]], bed: [-1.0, -2.76] },
  van: { p: 0.1, wheel: [0.35, 1.6, -1.45], body: [[2.5, 0.74, 0.32, 0.66, 0.76], [2.36, 0.9, 0.24, 0.8, 0.9], [1.7, 0.97, 0.21, 0.95, 1.02], [1.2, 0.98, 0.21, 0.98, 1.05], [-2.1, 0.98, 0.21, 1.02, 1.08], [-2.5, 0.92, 0.34, 0.98, 1.05]], cab: [1.62, 0.66, -2.16, -2.42, 0.89, 0.72, 1.76, [0.35, -0.9]] },
};
const colour = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; };
const poly = (...pts) => { const p = []; for (let i = 1; i + 1 < pts.length; i++) p.push(...pts[0], ...pts[i], ...pts[i + 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };
const both = (...pts) => [poly(...pts), poly(...pts.map(([x, y, z]) => [-x, y, z]).reverse())]; // mirrored pair
const slab = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.translate(x, y, z); return g; };

function loft(S, fine) {
  const ring = ([z, w, yb, ys, yt]) => { const h = fine ? [[w * 0.9, yb, z], [w * 0.985, yb + (ys - yb) * 0.3, z], [w, yb + (ys - yb) * 0.62, z], [w * 0.97, ys, z], [w * 0.88, yt, z], [w * 0.45, yt + 0.03, z]] : [[w * 0.93, yb, z], [w, ys, z], [w * 0.86, yt, z]]; return [...h, ...h.map(([x, y, q]) => [-x, y, q]).reverse()]; };
  const R = (fine ? S.body : S.body.filter((_, i, l) => !(i & 1) || i === l.length - 1 || i === 3)).map(ring), n = R[0].length, pos = R.flat(2), idx = [];
  for (let k = 0; k + 1 < R.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = k * n + i, b = k * n + j, c = a + n, d = b + n; idx.push(a, c, b, b, c, d); }
  for (const [k, flip] of [[0, 0], [R.length - 1, 1]]) for (let i = 1; i + 1 < n; i++) idx.push(k * n, k * n + (flip ? i + 1 : i), k * n + (flip ? i : i + 1));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g.toNonIndexed();
}
function cabin(S) {
  const [a, b, c, d, wb, wt, H] = S.cab, y = S.body[3][4] - 0.03;
  const F0 = [wb, y, a], F1 = [wt, H - 0.04, b], T1 = [wt, H - 0.05, c], B0 = [wb, y, d], m = ([x, q, z]) => [-x, q, z];
  return { paint: [...both(F0, B0, T1, F1), poly(m(F0), F0, F1, m(F1)), poly(B0, m(B0), m(T1), T1), poly(F1, T1, [0, H, c], [0, H, b]), poly([0, H, b], [0, H, c], m(T1), m(F1))], F0, F1, T1, B0, y, H };
}
const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
function glassPanels(S, C, out, lift = 0.012) {
  const { F0, F1, T1, B0 } = C, bot = (z) => mix(F0, B0, (F0[2] - z) / (F0[2] - B0[2])), top = (z) => { const t = Math.max(0, Math.min(1, (F1[2] - z) / (F1[2] - T1[2]))); return mix(F1, T1, t); };
  // side windows between the pillars
  const cut = [null, ...S.cab[7], null];
  for (let i = 0; i + 1 < cut.length; i++) {
    const L = (z, e) => { const lo = z == null ? mix(e ? B0 : F0, e ? T1 : F1, 0.12) : mix(bot(z), top(z), 0.12), hi = z == null ? mix(e ? B0 : F0, e ? T1 : F1, 0.88) : mix(bot(z), top(z), 0.88), s = (e ? 1 : -1) * 0.05; return [[lo[0] + lift, lo[1], lo[2] + s * 1.4], [hi[0] + lift, hi[1], hi[2] + s]]; };
    const [p, q] = L(cut[i], 0), [r, s] = L(cut[i + 1], 1); out.push(...both(p, r, s, q));
  }
  const screen = (A, B, dz) => { const x = 0.9, l = mix(A, B, 0.06), h = mix(A, B, 0.92), P = [l[0] * x, l[1] + 0.01, l[2] + dz], Q = [h[0] * x, h[1] + 0.01, h[2] + dz], m = ([u, v, w]) => [-u, v, w]; out.push(dz > 0 ? poly(m(P), P, Q, m(Q)) : poly(P, m(P), m(Q), Q)); };
  screen(F0, F1, lift); screen(B0, T1, -lift);
}
function build(S, fine) {
  const C = cabin(S), paint = [loft(S, fine), ...C.paint], glass = [], black = [], metal = [], lamp = [], tail = [];
  glassPanels(S, C, glass);
  const [r, zf, zr] = S.wheel, w = S.body[3][1], zF = S.body[0][0], zB = S.body.at(-1)[0], yF = S.body[1][3];
  for (const z of [zf, zr]) for (const s of [-1, 1]) {
    const tyre = new THREE.CylinderGeometry(r, r, 0.22, fine ? 18 : 6, 1, !fine).toNonIndexed(); tyre.rotateZ(Math.PI / 2); tyre.translate(s * (w - 0.1), r, z); black.push(tyre);
    if (!fine) continue;
    const arch = new THREE.CircleGeometry(r + 0.06, 20, 0, Math.PI).toNonIndexed(); arch.rotateY(s * Math.PI / 2); arch.translate(s * (w + 0.004), r + 0.01, z); black.push(arch);
    for (let k = 0; k < 5; k++) { const sp = slab(0.02, r * 1.2, r * 0.24, 0, 0, 0); sp.rotateX(k / 5 * Math.PI); sp.translate(s * (w + 0.018), r, z); metal.push(sp); }
    const hub = new THREE.RingGeometry(r * 0.56, r * 0.7, 18).toNonIndexed(); hub.rotateY(s * Math.PI / 2); hub.translate(s * (w + 0.026), r, z); metal.push(hub);
  }
  const wF = S.body[0][1], wB = S.body.at(-1)[1], yB = S.body.at(-1)[3];
  if (fine) {
    for (const s of [-1, 1]) {
      lamp.push(slab(0.34, 0.13, 0.22, s * (wF - 0.1), yF - 0.06, zF - 0.1)); tail.push(slab(0.26, S === SHAPES.sedan ? 0.15 : 0.3, 0.14, s * (wB - 0.06), yB - 0.08, zB + 0.06));
      paint.push(slab(0.2, 0.13, 0.11, s * (S.cab[4] + 0.18), C.y + 0.1, S.cab[0] - 0.35));
    }
    black.push(slab(wF * 1.15, 0.2, 0.06, 0, yF - 0.24, zF + 0.005), slab(wF * 1.7, 0.1, 0.1, 0, S.body[0][2] + 0.03, zF - 0.02), slab(wB * 1.7, 0.14, 0.1, 0, S.body.at(-1)[2] + 0.05, zB + 0.02));
    for (const s of [-1, 1]) black.push(slab(0.04, 0.09, zf - zr - 2 * r - 0.1, s * (w * 0.93), S.body[3][2] + 0.02, (zf + zr) / 2));
    metal.push(slab(0.32, 0.16, 0.03, 0, yB - 0.28, zB - 0.012));
    if (S === SHAPES.suv || S === SHAPES.van) for (const s of [-1, 1]) black.push(slab(0.04, 0.04, 1.9, s * S.cab[5] * 0.86, C.H + 0.03, -0.75));
  }
  if (S.bed) black.push(poly([0.8, C.y + 0.055, S.bed[0]], [0.8, C.y + 0.055, S.bed[1]], [-0.8, C.y + 0.055, S.bed[1]], [-0.8, C.y + 0.055, S.bed[0]]).applyMatrix4(new THREE.Matrix4()));
  const tint = (l, c) => l.map((g) => colour(g, c));
  return { paint: tint(paint, [1, 1, 1]), parts: [...tint(glass, [0.018, 0.022, 0.026]), ...tint(black, [0.02, 0.02, 0.022]), ...tint(metal, [0.42, 0.43, 0.45]), ...tint(lamp, [0.8, 0.84, 0.88]), ...tint(tail, [0.35, 0.01, 0.012])] };
}

// cars: [x, y, heading, r0, r1] with two random numbers for colour and shape
export function buildCars(cars, scene, { near = 160, radius = 75 } = {}) {
  const tot = PAINT.reduce((s, p) => s + p[1], 0), pick = (r, list, w) => { let v = r * w; for (const q of list) if ((v -= q[1]) <= 0) return q[0]; return list[0][0]; };
  const kinds = Object.entries(SHAPES).map(([k, S]) => [k, S.p]);
  const paintM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.35, envMapIntensity: 1.25, side: THREE.DoubleSide });
  const partM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.2, envMapIntensity: 1.3, side: THREE.DoubleSide });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qs = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), n = new THREE.Vector3(), small = new THREE.Matrix4().makeScale(0.965, 0.965, 0.965);
  const all = cars.map(([x, y, h, r0, r1]) => {
    const g = TER.h(x, y); n.set(TER.h(x - 1, y) - TER.h(x + 1, y), 2, TER.h(x, y + 1) - TER.h(x, y - 1)).normalize();          // sit on the slope
    q.setFromUnitVectors(up, n).multiply(qs.setFromAxisAngle(up, h + Math.PI / 2)); m4.compose(p.set(x, g + 0.05, -y), q, one);
    return { x, y, k: pick(r1, kinds, 1), m: m4.clone(), c: new THREE.Color(pick(r0, PAINT, tot)) };
  });
  const D = {};
  for (const [k, S] of Object.entries(SHAPES)) {
    const f = build(S, true), l = build(S, false), low = mergeGeometries([...l.paint, ...l.parts]), mk = (g, mat, cnt) => { const im = new THREE.InstancedMesh(g, mat, cnt); im.castShadow = im.receiveShadow = true; scene.add(im); return im; };
    const tiles = new Map(); for (const c of all) if (c.k === k) { const t = Math.floor(c.x / 400) + ',' + Math.floor(c.y / 400); (tiles.get(t) || tiles.set(t, []).get(t)).push(c); }
    for (const list of tiles.values()) { const im = mk(low, paintM, list.length); list.forEach((c, i) => { im.setMatrixAt(i, m4.multiplyMatrices(c.m, small)); im.setColorAt(i, c.c); }); im.computeBoundingSphere(); }
    const a = mk(mergeGeometries(f.paint), paintM, near), b = mk(mergeGeometries(f.parts), partM, near); b.instanceMatrix = a.instanceMatrix; a.setColorAt(0, new THREE.Color(1, 1, 1)); a.frustumCulled = b.frustumCulled = false; a.count = b.count = 0;
    D[k] = { a, b };
  }
  const last = new THREE.Vector3(1e9, 0, 0);
  return { count: all.length, update(cam) {
    if (last.distanceToSquared(cam) < 9) return; last.copy(cam);
    const cnt = {}; for (const k in D) cnt[k] = 0;
    for (const c of all) { const d = (c.x - cam.x) ** 2 + (c.y + cam.z) ** 2; if (d > radius * radius || cnt[c.k] >= near) continue; const { a } = D[c.k]; a.setMatrixAt(cnt[c.k], c.m); a.setColorAt(cnt[c.k]++, c.c); }
    for (const k in D) { D[k].a.count = D[k].b.count = cnt[k]; D[k].a.instanceMatrix.needsUpdate = true; D[k].a.instanceColor.needsUpdate = true; }
  } };
}
