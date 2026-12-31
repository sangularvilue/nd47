// Modelling kit for small animals: lofted bodies with up to three poses, single feathers, hair, and the materials that move and detail them.
// Local axes: +z forward, +y up. Colours are given in sRGB hex.
import * as THREE from 'three';
import { patch, installMaterial } from '../../materials.js';

const c0 = new THREE.Color();
export const rgb = (h) => { c0.set(h); return [c0.r, c0.g, c0.b]; };
export const mix = (a, b, t) => { t = Math.max(0, Math.min(1, t)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
export const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
// ring list -> smooth function of u in 0..1; a ring is [y, z, rx, ry, x = 0]
export function spline(r) { const n = r.length - 1; return (u) => { const f = Math.min(n - 1e-6, Math.max(0, u * n)), i = f | 0, t = f - i, k = (j) => r[Math.max(0, Math.min(n, j))], o = []; for (let c = 0; c < 5; c++) o.push(cr(k(i - 1)[c] || 0, k(i)[c] || 0, k(i + 1)[c] || 0, k(i + 2)[c] || 0, t)); o[2] = Math.max(5e-4, o[2]); o[3] = Math.max(5e-4, o[3]); return o; }; }
const T = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
export function onTube(f, u, a, k = 1) { // point on the skin; a = 0 is the back, +-pi the belly
  const e = 0.004, p = f(u), q0 = f(Math.max(0, u - e)), q1 = f(Math.min(1, u + e));
  T.set((q1[4] - q0[4]), q1[0] - q0[0], q1[1] - q0[1]).normalize(); R.copy(X).addScaledVector(T, -T.x).normalize(); U.crossVectors(T, R);
  const s = Math.sin(a) * p[2] * k, c = Math.cos(a) * p[3] * k; return [p[4] + R.x * s + U.x * c, p[0] + R.y * s + U.y * c, p[1] + R.z * s + U.z * c];
}

export class Skin {
  constructor(poses = 1) { this.n = poses; this.p = Array.from({ length: poses }, () => []); this.col = []; this.colB = []; this.det = []; this.part = []; this.idx = []; this.seams = []; }
  get count() { return this.p[0].length / 3; }
  vert(ps, c, cB, det, part) { for (let i = 0; i < this.n; i++) this.p[i].push(...(ps[i] || ps[0])); this.col.push(...c); this.colB.push(...(cB || c)); this.det.push(...det); this.part.push(...part); return this.count - 1; }
  // rings: one ring list per pose. col(u, a, p) -> [r, g, b] or [[male], [female]]; part: [id, weight] or a function of u; det: feather or fur strength
  tube(rings, nu, na, { col, part = [0, 0], det = 0 }) {
    const fs = rings.map(spline), base = this.count, len = [0]; let v = 0;
    for (let i = 1; i <= nu; i++) { const a = fs[0]((i - 1) / nu), b = fs[0](i / nu); len.push(v += Math.hypot(a[0] - b[0], a[1] - b[1], (a[4] || 0) - (b[4] || 0))); }
    for (let i = 0; i <= nu; i++) { const u = i / nu, r0 = fs[0](u), rad = Math.min(0.12, (r0[2] + r0[3]) / 2); for (let j = 0; j <= na; j++) { const a = (j / na * 2 - 1) * Math.PI, ps = fs.map((f) => onTube(f, u, a)), c = col(u, a, ps[0]), two = Array.isArray(c[0]);
      this.vert(ps, two ? c[0] : c, two ? c[1] : null, [len[i], a * rad, typeof det === 'function' ? det(u, a) : det, 0], typeof part === 'function' ? part(u) : part); } }
    const w = na + 1; for (let i = 0; i < nu; i++) for (let j = 0; j < na; j++) { const a = base + i * w + j; this.idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
    for (let i = 0; i <= nu; i++) this.seams.push([base + i * w, base + i * w + na]);
    for (const [u, r] of [[0, base], [1, base + nu * w]]) { const ps = fs.map((f) => { const p = f(u), q = f(u ? 0.985 : 0.015), k = Math.max(p[2], p[3]) * 0.55, d = [p[4] - q[4], p[0] - q[0], p[1] - q[1]], l = Math.hypot(...d) || 1; return [p[4] + d[0] / l * k, p[0] + d[1] / l * k, p[1] + d[2] / l * k]; }), c = col(u, 0, ps[0]), two = Array.isArray(c[0]); // rounded end
      const v = this.vert(ps, two ? c[0] : c, two ? c[1] : null, [len[u ? nu : 0], 0, 0, 0], typeof part === 'function' ? part(u) : part); for (let j = 0; j < na; j++) u ? this.idx.push(r + j, v, r + j + 1) : this.idx.push(r + j, r + j + 1, v); }
    return this;
  }
  ball(ps, r, c, part = [0, 0], n = 6) { this.tube(ps.map((p) => [0, 0.15, 0.5, 0.85, 1].map((t) => { const s = Math.sin(t * Math.PI) * r; return [p[1], p[2] - Math.cos(t * Math.PI) * r, s, s, p[0]]; })), n, n, { col: () => c, part }); return this; }
  // one feather: a narrow cambered blade from o along d (unit), lying across s (unit)
  feather(o, d, s, len, wid, col, { part = [0, 0], curl = 0, nu = 5, tip = 0.55, w1 = null } = {}) {
    const base = this.count, n = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]];
    for (let i = 0; i <= nu; i++) { const u = i / nu, w = wid * (0.55 + 0.45 * Math.min(1, u * 3)) * (u > tip ? Math.sqrt(Math.max(0, 1 - ((u - tip) / (1 - tip)) ** 2)) : 1) / 2; for (let j = -1; j <= 1; j++) { const l = u * len, y = curl * u * u * len + (j ? -0.12 * w : 0), c = col(u, j), two = Array.isArray(c[0]), sh = j ? 1 : 0.8, g = (q) => q.map((e) => e * sh);
      this.vert([[o[0] + d[0] * l + s[0] * w * j + n[0] * y, o[1] + d[1] * l + s[1] * w * j + n[1] * y, o[2] + d[2] * l + s[2] * w * j + n[2] * y]], two ? g(c[0]) : g(c), two ? g(c[1]) : null, [l, w * j, 0, 0], w1 == null ? part : [part[0], part[1] + (w1 - part[1]) * u]); } }
    for (let i = 0; i < nu; i++) for (let j = 0; j < 2; j++) { const a = base + i * 3 + j; this.idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    return this;
  }
  // an outspread wing. root [x, y, z], span to the tip, chord at the root; colours by part
  wing(side, root, span, chord, { arm, prim, cov, n = 9, id, nu = 5, rows = 8 }) {
    const at = (s) => [side * (root[0] + s * span), root[1] + 0.05 * span * Math.sin(s * 3), root[2] + (s < 0.45 ? s * 0.16 : 0.072 - (s - 0.45) * 0.22) * span], base = this.count, S = 0.62, m = 4;
    for (let i = 0; i <= rows; i++) { const s = i / rows * S, o = at(s), ch = chord * (1 - 0.18 * (s / S)); for (let j = 0; j <= m; j++) { const t = j / m, y = o[1] + 0.14 * ch * Math.sin(Math.min(1, t * 1.6) * Math.PI) * (1 - t * 0.6) * 0.5; this.vert([[o[0], y, o[2] - t * ch * (1 + (i % 2 ? 0.04 : -0.02) * (j === m))]], t < 0.45 ? cov : arm, null, [t * ch, s * span, t < 0.5 ? 0.8 : 0.35, 0], [id, s]); } }
    for (let i = 0; i < rows; i++) for (let j = 0; j < m; j++) { const a = base + i * (m + 1) + j, q = [a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1]; if (side > 0) q.reverse(); this.idx.push(...q); }
    for (let k = 0; k < n; k++) { const f = k / (n - 1), s = 0.42 + 0.2 * f, o = at(s), ang = 0.18 + f * 1.12, d = [side * Math.sin(ang), 0.02, -Math.cos(ang)], c = [Math.cos(ang) * side, 0, Math.sin(ang)], L = chord * 0.8 + (span * 0.44 - chord * 0.25) * Math.sin(0.35 + f * 1.25);
      this.feather([o[0], o[1] + 0.002 * k * span, o[2] - chord * 0.1 * (1 - f)], d, c.map((e) => -e), L, chord * 0.2, (u) => mix(cov, prim, u * 2.2), { part: [id, s], w1: 1, nu, tip: 0.6 }); }
    return this;
  }
  hairs(rings, count, rng, { col, w = 0.0012, back = 0.16, part }) { // long guard hairs standing off a tube, one triangle each
    const fs = rings.map(spline);
    for (let i = 0; i < count; i++) { const u = Math.min(0.97, rng() * 1.02), a = rng() * 6.283, k = 0.7 + rng() * 0.45, u1 = Math.min(1, u + back * (0.5 + rng())), da = (rng() - 0.5) * 0.5, e = w / 0.03, c = col(u, rng());
      const A = fs.map((f) => onTube(f, u, a - e, 0.25)), B = fs.map((f) => onTube(f, u, a + e, 0.25)), C = fs.map((f) => { const p = onTube(f, u1, a + da, 1.5 * k); if (u1 > 0.97) p[2] -= 0.02 * rng(); return p; }), pt = part(u);
      const b = this.count; this.vert(A, c.map((q) => q * 0.4), null, [0, 0, 0, 0], pt); this.vert(B, c.map((q) => q * 0.4), null, [0, 0, 0, 0], pt); this.vert(C, c, null, [0, 0, 0, 0], pt); this.idx.push(b, b + 1, b + 2); }
    return this;
  }
  normals(P) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(this.idx); g.computeVertexNormals(); const n = g.attributes.normal.array; for (const [a, b] of this.seams) for (let k = 0; k < 3; k++) n[a * 3 + k] = n[b * 3 + k] = n[a * 3 + k] + n[b * 3 + k]; return n; }
  build(shells = 0, furIdx = 0) { // shells: extra copies of the first furIdx indices, for fur
    const N = this.p.map((p) => this.normals(p)), nv = this.count, reps = 1 + shells, g = new THREE.BufferGeometry(), rep = (a) => { const o = new Float32Array(a.length * reps); for (let k = 0; k < reps; k++) o.set(a, k * a.length); return o; };
    const names = [['position', 'normal'], ['pB', 'nB'], ['pC', 'nC']]; this.p.forEach((p, i) => { g.setAttribute(names[i][0], new THREE.BufferAttribute(rep(p), 3)); g.setAttribute(names[i][1], new THREE.BufferAttribute(rep(N[i]), 3)); });
    const det = rep(this.det); if (furIdx && !shells) for (let i = 0; i < nv; i++) det[i * 4 + 3] = -0.6; for (let k = 1; k < reps; k++) for (let i = 0; i < nv; i++) det[(k * nv + i) * 4 + 3] = k / shells;
    g.setAttribute('color', new THREE.BufferAttribute(rep(this.col), 3)); if (this.n === 1) g.setAttribute('colB', new THREE.BufferAttribute(rep(this.colB), 3)); g.setAttribute('aDet', new THREE.BufferAttribute(det, 4)); g.setAttribute('aPart', new THREE.BufferAttribute(rep(this.part), 2));
    const idx = this.idx.slice(); for (let k = 1; k < reps; k++) for (let i = 0; i < furIdx; i++) idx.push(this.idx[i] + k * nv); g.setIndex(idx); return g;
  }
}

const HASH = 'float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }';
// pose: GLSL body of  void pose(inout vec3 p, inout vec3 n)  with iPose (vec4 per animal), aPart and aDet in reach.
// skin 'feather': overlapping feather rows, size in metres; 'fur': shell strands
export function animalMaterial(ctx, key, { pose, skin = 'feather', size = 0.02, rim = -0.25, second = false, fur = 0, side = THREE.DoubleSide, rough = 0.78 }) {
  const head = `#include <common>
    attribute vec4 iPose, aDet; attribute vec2 aPart; ${second ? 'attribute vec3 colB;' : ''} ${fur ? 'attribute vec3 pB, nB, pC, nC;' : ''}
    mat2 r2(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
    void pose(inout vec3 p, inout vec3 n) { ${pose} }`;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, side, envMapIntensity: 0.9 });
  patch(m, 'animal' + key, (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', head + '\n varying vec4 vDet; varying float vAlt;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(normal); vec3 aP = position; pose(aP, objectNormal); vDet = aDet; vAlt = iPose.w;')
      .replace('#include <begin_vertex>', `vec3 transformed = aP; ${fur ? `transformed += (objectNormal + vec3(0.0, -0.25, -0.6)) * aDet.z * ${fur.toFixed(4)} * abs(aDet.w);` : ''}`)
      .replace('#include <color_vertex>', '#include <color_vertex>' + (second ? '\n vColor.rgb *= mix(vec3(1.0), colB / max(color, vec3(1e-3)), iPose.w);' : ''));
    const feather = `
      float fH = 0.0; { vec2 g = vDet.xy / vec2(${size.toFixed(4)}, ${(size * 0.8).toFixed(4)}); float r = ceil(g.x), l = fract(g.y + 0.5 * mod(r, 2.0)) - 0.5, q = (r - g.x) * (r - g.x) + l * l * 3.4; float id = floor(g.y + 0.5 * mod(r, 2.0));
        if (q > 1.0) { r -= 1.0; l = fract(g.y + 0.5 * mod(r, 2.0)) - 0.5; q = (r - g.x) * (r - g.x) * 0.3 + l * l * 1.5; id = floor(g.y + 0.5 * mod(r, 2.0)); }
        float w = vDet.z * (1.0 - smoothstep(0.25, 0.8, max(fwidth(g.x), fwidth(g.y))));
        float rim = smoothstep(0.35, 0.95, q), quill = 1.0 - smoothstep(0.0, 0.06, abs(l)), v = h2(vec2(r, id));
        float barb = 0.5 + 0.5 * sin((l * 9.0 + g.x * 7.0 * sign(l)) * 3.0);
        diffuseColor.rgb *= 1.0 + w * (mix(${rim.toFixed(2)} * (rim - 0.4), (1.25 * rim - 0.62) * (0.7 + 0.6 * v), vAlt) + 0.08 * quill + (v - 0.5) * mix(0.16, 0.4, vAlt) + (barb - 0.5) * 0.12); fH = w * ${(size * 0.09).toFixed(5)} * (1.0 - q); }`;
    const furF = `
      { vec2 g = vDet.xy * 680.0; vec2 c = floor(g); float s = h2(c), d = length(fract(g) - 0.5); if (vDet.w > 0.0 && (s < vDet.w * 0.92 - 0.05 || d > 0.62 - vDet.w * 0.34)) discard;
        float band = h2(c * 1.7 + 3.0); diffuseColor.rgb *= vDet.z > 0.0 ? (vDet.w > 0.0 ? mix(0.5, 1.18, vDet.w) * (band > 0.75 ? 1.28 : band < 0.24 ? 0.62 : 1.0) : vDet.w < -0.5 ? 0.66 + 0.3 * h2(floor(vDet.xy * vec2(240.0, 520.0))) : 0.4) : 1.0; }`;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n varying vec4 vDet; varying float vAlt; ' + HASH)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (skin === 'fur' ? furF : feather))
      .replace('#include <normal_fragment_maps>', skin === 'fur' ? '#include <normal_fragment_maps>' : `{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), a = cross(py, normal), b = cross(normal, px); float dt = dot(px, a); vec3 gr = sign(dt) * (clamp(dFdx(fH), -2e-3, 2e-3) * a + clamp(dFdy(fH), -2e-3, 2e-3) * b); normal = normalize((abs(dt) + 1e-12) * normal - gr); }`);
  });
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side });
  d.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', head).replace('#include <begin_vertex>', 'vec3 aN = vec3(0.0, 1.0, 0.0), transformed = position; pose(transformed, aN); if (aDet.w > 0.0) transformed = vec3(0.0);'); }; d.customProgramCacheKey = () => 'animalD' + key;
  if (ctx.stage) installMaterial(m, null);
  return { m, d };
}

// the shells of a fur cast no shadow (the depth shader folds them away): left out of what the sun is given
function body(g) { const D = g.attributes.aDet, I = g.index.array, S = !D?.array.some((v, i) => i % 4 === 3 && v > 0) && g.userData.slim; if (S) { const P = g.attributes.aPart, b = new THREE.BufferAttribute(I.filter((v, i) => { const q = P.getX(I[i - i % 3]); return !(q > 1.5 && q < 2.5); }), 1); return { shadowIndex: b, farIndex: b }; } /* beyond the first shadow map a sparrow casts its body and open wings: legs and folded feathers are finer than a point there */ if (!D) return {}; const ix = I.filter((v) => !(D.getW(v) > 0)); if (ix.length === I.length || ix.length % 3) return {}; const b = new THREE.BufferAttribute(ix, 1); return { closed: b, shadowIndex: b, farIndex: b }; }

// Near and far versions of one kind of animal, refilled every frame without allocating.
export class Herd {
  constructor(scene, [near, far], { m, d }, max, maxNear, shadow = true) {
    const mk = (g, n) => { const geo = new THREE.BufferGeometry(); for (const k in g.attributes) geo.setAttribute(k, g.attributes[k]); geo.setIndex(g.index); geo.userData.slim = g.userData.slim; const pose = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); pose.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iPose', pose);
      const im = new THREE.InstancedMesh(geo, m, n); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.customDepthMaterial = d; im.frustumCulled = false; im.castShadow = shadow; im.receiveShadow = true; im.count = 0; im.visible = false; im.userData.pose = pose; im.userData.instances = { mirrorPixels: 3, ...body(g) }; scene.add(im); return im; };
    this.near = mk(near, maxNear); this.far = mk(far, max); this.tris = [near.index.count / 3, far.index.count / 3];
  }
  begin() { this.near.count = this.far.count = 0; }
  put(m4, a, b, c, d, close) { let im = close && this.near.count < this.near.instanceMatrix.count ? this.near : this.far; if (im.count >= im.instanceMatrix.count) return; const i = im.count++; m4.toArray(im.instanceMatrix.array, i * 16); const p = im.userData.pose.array; p[i * 4] = a; p[i * 4 + 1] = b; p[i * 4 + 2] = c; p[i * 4 + 3] = d; }
  end() { for (const im of [this.near, this.far]) { im.visible = im.count > 0; if (im.count) im.instanceMatrix.needsUpdate = im.userData.pose.needsUpdate = true; } }
}
