// What people brought to the rock: racks of votive candles, the iron fence and its kneeler, the altar, lectern and bench, and the two white statues.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mulberry } from '../geo.js';
import { robedFigure, surface } from '../figures.js';
import { DAIS, lerp, ss, frame } from './plan.js';

const flat = (l) => mergeGeometries(l.map((q) => { const g = q.index ? q.toNonIndexed() : q; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }));
const B = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), C = (r, h, x, y, z, n = 6, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n).translate(x, y, z);

// ---------- candles ----------
export function buildCandles(g, lite) {
  const rng = mulberry(1896), iron = new THREE.MeshStandardMaterial({ color: 0x101010, metalness: 0.5, roughness: 0.55 }), steel = [], cands = [], V = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), solids = [], PITCH = 0.108;
  const rack = (cx, cz, ry, w, rows, y0 = 0.4, dy = 0.118, dz = 0.125) => { const n = Math.floor(w / PITCH), M = new THREE.Matrix4().makeRotationAxis(up, ry).setPosition(cx, 0, cz), add = (q) => steel.push(q.applyMatrix4(M)), deep = (rows - 1) * dz;
    for (let r = 0; r < rows; r++) { const y = y0 + r * dy, z = -r * dz; add(B(w, 0.012, dz * 0.96, 0, y - 0.006, z)); add(B(w, 0.03, 0.007, 0, y + 0.008, z + dz * 0.48)); for (let i = 0; i < n; i++) { V.set((i + 0.5 - n / 2) * PITCH, y, z).applyMatrix4(M); cands.push([V.x, V.y, V.z]); } }
    for (const s of [-1, 0, 1]) { add(B(0.032, y0, 0.032, s * (w / 2 - 0.02), y0 / 2, 0.03)); add(B(0.032, y0 + (rows - 1) * dy, 0.032, s * (w / 2 - 0.02), (y0 + (rows - 1) * dy) / 2, -deep)); add(new THREE.BoxGeometry(0.03, Math.hypot((rows - 1) * dy, deep), 0.03).rotateX(-Math.atan2(dz, dy)).translate(s * (w / 2 - 0.02), y0 + deep * dy / dz / 2 - 0.03, -deep / 2)); }
    solids.push([[-w / 2, 0.12], [w / 2, 0.12], [w / 2, -deep - 0.1], [-w / 2, -deep - 0.1]].map(([x, z]) => { V.set(x, 0, z).applyMatrix4(M); return [V.x, V.z]; })); };
  // four stands side by side across the cave, the outer ones turned in a little; a lower one in front; one more outside on the left
  rack(-2.3, -0.75, 0.2, 1.42, 9); rack(-0.78, -0.95, 0.05, 1.5, 9); rack(0.78, -0.95, -0.05, 1.5, 9); rack(2.26, -0.75, -0.2, 1.42, 9); rack(-6.35, 1.0, 0.1, 1.4, 5, 0.55);
  const lathe = (r, n) => new THREE.LatheGeometry(r.map(([a, b]) => new THREE.Vector2(a, b)), n), seg = lite ? 6 : 10, N = cands.length;
  const glassI = new THREE.InstancedMesh(lathe([[0.03, 0.002], [0.037, 0.012], [0.04, 0.088]], seg), new THREE.MeshStandardMaterial({ color: 0xaebcbc, roughness: 0.12, transparent: true, opacity: 0.2, emissive: 0xff7a28, emissiveIntensity: 0.55, envMapIntensity: 0.6, side: THREE.DoubleSide, depthWrite: false }), N);
  const waxI = new THREE.InstancedMesh(lathe([[0.031, 0.004], [0.034, 0.05], [0, 0.047]], seg), new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.55 }), N), flameI = new THREE.InstancedMesh(lathe([[0, 0], [0.0105, 0.013], [0.008, 0.03], [0, 0.052]], 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 4.6, 1.5) }), N);
  // wax lit from within: brightest at the top, under the flame
  waxI.material.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWax;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vWax = position.y / 0.05;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWax;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * vec3(1.0, 0.33, 0.07) * mix(0.6, 3.2, vWax * vWax) * step(0.8, vColor.r);'); };
  const lit = new Uint8Array(N), wax = new Float32Array(N), m = new THREE.Matrix4(), c = new THREE.Color(), LIT = [0.97, 0.86, 0.7];
  cands.forEach(([x, y, z], i) => { const w = wax[i] = 0.35 + rng() * 0.65; lit[i] = rng() < 0.74 ? 1 : 0; glassI.setMatrixAt(i, m.makeTranslation(x, y, z)); waxI.setMatrixAt(i, m.makeScale(1, w, 1).setPosition(x, y, z)); waxI.setColorAt(i, lit[i] ? c.setRGB(...LIT) : c.setRGB(0.62, 0.6, 0.56)); flameI.setMatrixAt(i, lit[i] ? m.makeScale(1, 0.75 + rng() * 0.5, 1).setPosition(x, y + 0.047 * w, z) : m.makeScale(0, 0, 0)); });
  const metal = new THREE.Mesh(flat(steel), iron); metal.castShadow = metal.receiveShadow = true; g.add(metal, waxI, glassI, flameI);
  // a soft glow round every flame, so the racks still read as points of warm light from across the court
  const S = 32, px = new Uint8Array(S * S * 4); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const r = Math.hypot(i - 15.5, j - 15.5) / 15.5, v = Math.max(0, 1 - r) ** 2.4 * 255; px.set([v, v, v, 255], (j * S + i) * 4); } const dot = new THREE.DataTexture(px, S, S); dot.magFilter = THREE.LinearFilter; dot.needsUpdate = true;
  const spot = new Float32Array(N * 3); cands.forEach(([x, y, z], i) => spot.set(lit[i] ? [x, y + 0.047 * wax[i] + 0.02, z + 0.03] : [x, -50, z], i * 3)); const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(spot, 3)); hg.boundingSphere = new THREE.Sphere(new THREE.Vector3(-1.5, 1, 0), 7);
  const halo = new THREE.Points(hg, new THREE.PointsMaterial({ map: dot, color: new THREE.Color(1.5, 0.5, 0.11), size: 0.17, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); g.add(halo);
  for (const [x, y, z, k] of [[-1.4, 1.7, -0.9, 3.6], [1.4, 1.7, -0.9, 3.6]]) { const p = new THREE.PointLight(0xff9d52, k, 8, 1.5); p.position.set(x, y, z); g.add(p); }
  return { cands, lit, solids, iron, light(i) { const [x, y, z] = cands[i]; lit[i] = 1; flameI.setMatrixAt(i, m.makeScale(1, 1.1, 1).setPosition(x, y + 0.047 * wax[i], z)); flameI.instanceMatrix.needsUpdate = true; spot.set([x, y + 0.047 * wax[i] + 0.02, z + 0.03], i * 3); hg.attributes.position.needsUpdate = true; waxI.setColorAt(i, c.setRGB(...LIT)); waxI.instanceColor.needsUpdate = true; } };
}

// ---------- fence and kneeler ----------
export const FZ = 3.75, FENCE = [[[-8.2, 0.9], [-8.2, FZ]], [[-8.2, FZ], [2.1, FZ]], [[2.1, FZ], [2.02, FZ - 1.0]], [[3.1, FZ], [3.95, FZ]], [[3.95, FZ], [3.95, 1.5]]]; // the third run is the gate, standing open
export function buildFence(g, iron) {
  const bars = [], H = 1.04;
  for (const [a, b] of FENCE) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), M = new THREE.Matrix4().makeRotationY(-Math.atan2(b[1] - a[1], b[0] - a[0])).setPosition(a[0], 0, a[1]), add = (q) => bars.push(q.applyMatrix4(M)), n = Math.round(L / 0.125);
    for (const [y, h, d] of [[0.13, 0.034, 0.016], [0.83, 0.034, 0.016], [0.97, 0.034, 0.016]]) add(B(L, h, d, L / 2, y, 0));
    for (let i = 0; i <= n; i++) { const x = L * i / n; if (i % 18 === 0 || i === n) { add(B(0.046, H + 0.06, 0.046, x, (H + 0.06) / 2, 0)); add(new THREE.SphereGeometry(0.036, 8, 6).translate(x, H + 0.09, 0)); continue; }
      add(B(0.0135, H - 0.06, 0.0135, x, (H + 0.06) / 2, 0)); add(new THREE.ConeGeometry(0.021, 0.095, 4).translate(x, H + 0.075, 0)); add(new THREE.SphereGeometry(0.0145, 5, 4).translate(x, H + 0.018, 0));
      if (i % 2) add(new THREE.TorusGeometry(0.046, 0.0055, 4, 12).translate(x, 0.9, 0)); }
  }
  // the long padded kneeler on its low irons
  const pads = [], red = new THREE.MeshStandardMaterial({ color: 0x4a1014, roughness: 0.42 }), x0 = -8.1, x1 = 1.85, n = 5, w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * w; pads.push(new RoundedBoxGeometry(w - 0.02, 0.085, 0.24, 3, 0.036).translate(x, 0.3, FZ + 0.36)); bars.push(B(w, 0.025, 0.2, x, 0.247, FZ + 0.36)); for (const s of [-0.42, 0, 0.42]) bars.push(B(0.03, 0.24, 0.03, x + s * w, 0.12, FZ + 0.42), B(0.03, 0.03, 0.4, x + s * w, 0.2, FZ + 0.2)); }
  const f = new THREE.Mesh(flat(bars), iron), p = new THREE.Mesh(flat(pads), red); for (const m of [f, p]) { m.castShadow = m.receiveShadow = true; g.add(m); }
  // the two black boxes for fresh candles, with pale tops
  const box = new THREE.Mesh(flat([[-3.05, 1.55, 0.95], [3.35, 1.1, 0.8]].map(([x, z, w]) => B(w, 0.76, 0.5, x, 0.38, z))), new THREE.MeshStandardMaterial({ color: 0x151617, roughness: 0.5, metalness: 0.3 })), top = new THREE.Mesh(flat([[-3.05, 1.55, 0.95], [3.35, 1.1, 0.8]].map(([x, z, w]) => new RoundedBoxGeometry(w + 0.05, 0.05, 0.55, 2, 0.012).translate(x, 0.78, z))), new THREE.MeshStandardMaterial({ color: 0x6d706f, roughness: 0.45 }));
  for (const m of [box, top]) { m.castShadow = m.receiveShadow = true; g.add(m); }
}

// ---------- altar, lectern, bench ----------
export const ALTAR = { x: 7.3, z: 2.35 }, LECTERN = { x: 5.6, z: 1.15, y: 0.62 }, BENCH = { x: 9.05, z: 0.85 };
export function buildAltar(g, tex, iron) {
  const Q = DAIS, red = new THREE.MeshStandardMaterial({ ...tex('granite', 1.6), color: 0x7a4f49, roughness: 0.42, normalScale: new THREE.Vector2(0.12, 0.12) }), dark = new THREE.MeshStandardMaterial({ ...tex('granite', 1), color: 0x7a7067, roughness: 1, normalScale: new THREE.Vector2(0.5, 0.5) }), rough = new THREE.MeshStandardMaterial({ ...tex('granite', 1.2), color: 0xa08c86, roughness: 0.9 }), pale = new THREE.MeshStandardMaterial({ color: 0x9b918c, roughness: 0.6 });
  const steps = [], top = Q.n * Q.rise; for (let i = 0; i < Q.n; i++) { const a = Q.a - i * Q.tread, b = Q.b - i * Q.tread, s = new THREE.Shape(), n = 40; s.moveTo(-a, -Q.back + Q.z); for (let k = 0; k <= n; k++) { const t = Math.PI - k / n * Math.PI, c = Math.cos(t), v = Math.sin(t); s.lineTo(Math.sign(c) * Math.abs(c) ** (2 / 2.6) * a, -(v ** (2 / 2.6)) * b); } s.lineTo(a, -Q.back + Q.z); s.closePath(); const e = new THREE.ExtrudeGeometry(s, { depth: Q.rise - 0.012 + (i ? 0 : 0.25), bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 }); e.rotateX(-Math.PI / 2).translate(Q.x, i * Q.rise - (i ? 0 : 0.25), Q.z); steps.push(e); }
  const put = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; }; put(flat(steps), dark);
  const { x, z } = ALTAR; put(flat([new RoundedBoxGeometry(1.14, 0.98, 0.62, 2, 0.012).translate(x, top + 0.49, z)]), red); put(new RoundedBoxGeometry(1.24, 0.07, 0.72, 2, 0.01).translate(x, top + 0.035, z), red);
  { const t = new RoundedBoxGeometry(1.92, 0.17, 0.92, 4, 0.03), p = t.attributes.position; for (let i = 0; i < p.count; i++) { const e = Math.max(Math.abs(p.getX(i)) / 0.96, Math.abs(p.getZ(i)) / 0.46); if (e > 0.98) { const h = Math.sin(p.getX(i) * 23 + p.getY(i) * 31) * Math.cos(p.getZ(i) * 27) * 0.012; p.setX(i, p.getX(i) + h); p.setZ(i, p.getZ(i) + h); } } t.computeVertexNormals(); t.translate(x, top + 1.065, z); put(t, rough); }
  const emblem = (cx, cy, cz, r) => [new THREE.TorusGeometry(r, r * 0.05, 6, 40).translate(cx, cy, cz), B(r * 0.16, r * 1.3, 0.008, cx, cy, cz), B(r * 0.8, r * 0.16, 0.008, cx, cy + r * 0.2, cz)]; // a plain cross in a ring
  const { x: lx, z: lz, y: ly } = LECTERN; put(flat([new RoundedBoxGeometry(0.44, 1.34, 0.36, 2, 0.012).translate(lx, ly + 0.67, lz), new RoundedBoxGeometry(0.54, 0.12, 0.46, 2, 0.012).translate(lx, ly + 0.03, lz)]), red); put(new RoundedBoxGeometry(0.6, 0.07, 0.52, 2, 0.015).rotateX(0.2).translate(lx, ly + 1.4, lz), rough);
  put(flat([...emblem(x, top + 0.56, z + 0.313, 0.17), ...emblem(lx, ly + 0.92, lz + 0.183, 0.1)]), pale);
  // slatted bench
  const wood = [], legs = [], { x: bx, z: bz } = BENCH, W = 1.5; for (let i = 0; i < 6; i++) wood.push(new RoundedBoxGeometry(W, 0.028, 0.062, 1, 0.006).translate(bx, top + 0.44, bz - 0.16 + i * 0.074)); for (let i = 0; i < 6; i++) wood.push(new RoundedBoxGeometry(W, 0.062, 0.024, 1, 0.006).rotateX(-0.16).translate(bx, top + 0.51 + i * 0.073, bz - 0.2 - i * 0.012));
  for (const s of [-1, 1]) { const X = bx + s * (W / 2 - 0.05); legs.push(B(0.05, 0.44, 0.05, X, top + 0.22, bz + 0.2), new THREE.BoxGeometry(0.05, 0.98, 0.04).rotateX(-0.12).translate(X, top + 0.47, bz - 0.23), B(0.05, 0.03, 0.46, X, top + 0.41, bz), B(0.05, 0.03, 0.46, X, top + 0.64, bz + 0.01), B(0.05, 0.22, 0.04, X, top + 0.53, bz + 0.21)); }
  put(flat(wood), new THREE.MeshStandardMaterial({ color: 0x8b7c6a, roughness: 0.8 })); put(flat(legs), iron); return top;
}

// ---------- statues ----------
export function buildStatues(g) {
  const white = new THREE.MeshStandardMaterial({ color: 0xd9d8d3, roughness: 0.5, side: THREE.DoubleSide }), blue = new THREE.MeshStandardMaterial({ color: 0x5b9bd0, roughness: 0.55, side: THREE.DoubleSide }), shade = (o) => o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  { // Our Lady of Lourdes: white, hands joined, a blue sash with two long ends
    const mary = robedFigure(white, { height: 1.62, arms: 'pray' }), k = 1.62 / 1.72, belt = new THREE.Mesh(new THREE.CylinderGeometry(0.186 * k, 0.192 * k, 0.075 * k, 36, 1, true).scale(1, 1, 0.86), blue); belt.position.y = 1.0 * k; mary.add(belt);
    for (const [x, len, w] of [[-0.035, 0.74, 0.085], [0.045, 0.64, 0.075]]) { const pg = new THREE.PlaneGeometry(w * k, len * k, 2, 14), q = pg.attributes.position; for (let i = 0; i < q.count; i++) { const t = 0.5 - q.getY(i) / (len * k); q.setZ(i, (0.188 + 0.07 * t + 0.05 * t * t + 0.006 * Math.sin(t * 9)) * k); q.setX(i, q.getX(i) * (0.8 + 0.5 * t) + x * k * (1 + t)); } pg.computeVertexNormals(); const rb = new THREE.Mesh(pg, blue); rb.position.y = (1.0 - len / 2) * k; mary.add(rb); }
    mary.scale.set(0.82, 1, 0.88); const F = frame(4.45, 4.1).p; mary.position.set(4.5, 4.04, F[2] - 0.12); mary.rotation.y = -0.12; shade(mary); g.add(mary); }
  { // Bernadette on her knees in the enclosure, looking up at the niche: an upright body on a skirt that spreads behind her
    const b = new THREE.Group(), f = robedFigure(white, { height: 1.55, arms: 'pray' }); f.position.y = -0.5; f.scale.set(0.94, 1, 0.94); b.add(f);
    const sk = surface(64, 18, (u, v) => { const a = u * 6.28318, y = 0.62 * v, r = 1 - v, fold = 1 + (0.05 * Math.sin(a * 9 + v * 3) + 0.035 * Math.sin(a * 15 + 1)) * r, back = Math.max(0, -Math.sin(a)), w = lerp(0.17, 0.3, r ** 0.8), l = lerp(0.145, 0.25 + 0.42 * back ** 1.5, r ** 0.9); return [Math.cos(a) * w * fold, y, Math.sin(a) * l * fold - 0.02]; });
    b.add(new THREE.Mesh(sk, white)); const F = new THREE.Vector2(4.45 + 0.4, 0 - 2.55); b.rotation.y = Math.atan2(F.x, F.y); b.position.set(-0.4, 0.07, 2.55); b.scale.setScalar(0.95); const pl = new THREE.Mesh(new RoundedBoxGeometry(0.72, 0.09, 1.12, 2, 0.015).translate(0, -0.03, -0.2), new THREE.MeshStandardMaterial({ color: 0x8c8980, roughness: 0.9 })); b.add(pl); shade(b); g.add(b); }
  { const F = frame(5.28, 4.0), p = new THREE.Mesh(new RoundedBoxGeometry(0.27, 0.46, 0.035, 2, 0.008), new THREE.MeshStandardMaterial({ color: 0xc9c8c0, roughness: 0.55 })); p.position.set(F.p[0], F.p[1], F.p[2] + 0.36); p.castShadow = p.receiveShadow = true; g.add(p); } void ss;
}
