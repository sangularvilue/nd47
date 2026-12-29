// The bushes round the two lakes: honeysuckle, dogwood, buckthorn and sandbar willow in late October. Every leaf is a leaf (3 to 8 cm, two triangles folded along the midrib) on a twig that has grown
// out of a branch; stems arch, fork three times and thin out. Leaves and wood keep their size in metres whatever the size of the bush. Which of the four stands where is a guess; where thicket stands is from the aerial.
import * as THREE from 'three';
import { patch, G } from './materials.js';
import { mulberry } from './geo.js';
import { LEAF_LIGHT, LEAF_AO, TRANS } from './eztrees.js';

const lin = (h) => new THREE.Color(h).toArray();
// h, w: height and spread of the big and the small one as grown; stems; rise: how steeply they start; arch; leaf: length, breadth to length; per: leaves on 10 cm of twig; bare: share of twigs without; leaves and wood in colours with their shares
export const KINDS = [
  { name: 'honeysuckle', stems: 14, rise: 1.45, arch: 0.6, twig: 0.18, leaf: [0.058, 0.48], per: 6.4, bare: 0.2, cols: [['#535c34', 5], ['#66673b', 4], ['#827444', 2], ['#434e2c', 3], ['#664e33', 1]], old: '#6b6152', young: '#7d6a52' },
  { name: 'dogwood', stems: 16, rise: 1.4, arch: 0.45, twig: 0.2, leaf: [0.06, 0.48], per: 4.4, bare: 0.42, cols: [['#5e3d31', 4], ['#6d4b36', 3], ['#4d352f', 3], ['#6b6040', 3]], old: '#594038', young: '#6b3029' },
  { name: 'buckthorn', stems: 8, rise: 1.4, arch: 0.3, twig: 0.18, leaf: [0.05, 0.6], per: 6.8, bare: 0.12, cols: [['#48522b', 5], ['#5a602f', 4], ['#6d6a36', 2]], old: '#55504a', young: '#655646' },
  { name: 'willow', stems: 15, rise: 1.45, arch: 0.22, twig: 0.24, leaf: [0.085, 0.16], per: 6.5, bare: 0.3, cols: [['#6c663b', 4], ['#5f623c', 4], ['#525a38', 3], ['#6e5838', 2]], old: '#6f665a', young: '#8a6d45' },
  { name: 'goldenrod', herb: 19, leaf: [0.055, 0.2], cols: [['#9c7c38', 5], ['#ad9148', 3], ['#a4957a', 4], ['#8a6e44', 2]], foliage: ['#5d5a34', '#6b5535', '#4f5230', '#7a6238'], old: '#5c4a35', young: '#6b5236' }, // and asters gone over: straight stems, a plume turning from gold to tan fluff
];
export const KIND_MEAN = KINDS.map((k) => { const s = k.cols.reduce((m, c) => m + c[1], 0), o = [0, 0, 0]; for (const [h, w] of k.cols) lin(h).forEach((v, i) => { o[i] += v * w / s; }); return o; });

const V = THREE.Vector3, Y = new V(0, 1, 0);
// The wood as a list of branches { p: points, r: radius at the foot, tip, lvl }, the leaves as { p, d, n, s, c }
function grow(K, rng, H) {
  const wood = [], leaves = [], tot = K.cols.reduce((m, c) => m + c[1], 0), pick = () => { let r = rng() * tot; for (const [h, w] of K.cols) if ((r -= w) < 0) return lin(h); return lin(K.cols[0][0]); }, big = H > 1.3;
  const q = new THREE.Quaternion(), axis = new V(), rnd = () => rng() * 2 - 1;
  if (K.herb) { const S = big ? K.herb : Math.ceil(K.herb * 0.6), dry = K.foliage.map(lin), put = (p, d, s, c) => { const n = new V(rnd() * 0.6, 1, rnd() * 0.6); n.addScaledVector(d, -n.dot(d)).normalize(); leaves.push({ p, d, n, s, c }); };
    for (let i = 0; i < S; i++) { const a = i * 2.4 + rnd() * 0.6, u = Math.sqrt((i + 0.5) / S), e = 0.05 + 0.24 * u * rng(), h = H * 0.62 * (0.72 + 0.4 * rng()), foot = new V(Math.cos(a) * 0.24 * u, -0.03, Math.sin(a) * 0.24 * u), dir = new V(Math.cos(a) * e, 1, Math.sin(a) * e).normalize(), pts = [], hang = 0.05 + 0.1 * rng();
      for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push(foot.clone().addScaledVector(dir, h * t).add(new V(Math.cos(a) * hang * t ** 4, -0.3 * hang * t ** 4, Math.sin(a) * hang * t ** 4))); } wood.push({ p: pts, r: 0.0036, tip: 0.0012, lvl: 0 });
      const at = (t) => { const g = Math.min(5.999, t * 6), k = g | 0; return pts[k].clone().lerp(pts[k + 1], g - k); }, c0 = pick(), spent = rng() < 0.12;
      for (let k = 0; k < 10; k++) { const t = 0.12 + 0.55 * (k + rng()) / 10, b = k * 2.4 + rnd() * 0.4; put(at(t), new V(Math.cos(b), 0.35 - 1.1 * (1 - t) * rng(), Math.sin(b)).normalize(), 0.032 + 0.024 * rng(), dry[rng() * 4 | 0]); }
      if (!spent) for (let k = 0; k < 9; k++) { const t = 0.7 + 0.29 * k / 9, b = a + k * 2.4 + rnd() * 0.3, len = (0.19 - 0.015 * k) * (0.7 + 0.5 * rng()), P = [0, 1, 2, 3].map((j) => { const w = j / 3; return at(t).add(new V(Math.cos(b) * len * w, len * (0.55 * w - 0.6 * w * w), Math.sin(b) * len * w)); }); wood.push({ p: P, r: 0.0014, tip: 0.0006, lvl: 2 });
        for (let j = 0; j < 15; j++) { const w = 0.12 + 0.88 * j / 15, g = w * 2.999, m = g | 0; put(P[m].clone().lerp(P[m + 1], g - m), new V(rnd() * 0.5 + Math.cos(b) * 0.4, 0.9, rnd() * 0.5 + Math.sin(b) * 0.4).normalize(), 0.02 + 0.012 * rng(), rng() < 0.75 ? c0 : pick()); } } } }
  const leafAt = (p, d, side) => { const n = new V(rnd() * 0.5, 1, rnd() * 0.5), a = new V().crossVectors(d, Y); if (a.lengthSq() < 0.01) a.set(1, 0, 0); a.normalize(); const o = new V().copy(d).multiplyScalar(0.55 + 0.5 * rng()).addScaledVector(a, side * (0.6 + 0.5 * rng())).addScaledVector(Y, 0.15 - 0.75 * rng()).normalize(); n.addScaledVector(o, -n.dot(o)).normalize(); leaves.push({ p: p.clone(), d: o, n, s: K.leaf[0] * (0.6 + 0.7 * rng()), c: pick() }); };
  const branch = (p0, d0, len, r, lvl) => {
    const n = [8, 6, 4, 3][lvl], step = len / n, p = p0.clone(), d = d0.clone().normalize(), pts = [p.clone()], dirs = [d.clone()];
    for (let i = 0; i < n; i++) { const t = i / n; d.x += rnd() * 0.17; d.z += rnd() * 0.17; d.y += rnd() * 0.1 + (lvl === 0 ? -K.arch * (0.05 + 0.3 * t) * (big ? 1 : 0.7) : lvl === 1 ? 0.05 - K.arch * 0.16 * t : 0.06); if (p.y < 0.12 && d.y < 0) d.y = 0.1; d.normalize(); p.addScaledVector(d, step); pts.push(p.clone()); dirs.push(d.clone()); }
    wood.push({ p: pts, r, tip: Math.max(0.0008, r * (lvl === 3 ? 0.4 : 0.3)), lvl }); const at = (t) => { const f = Math.min(n - 0.001, t * n), i = f | 0; return pts[i].clone().lerp(pts[i + 1], f - i); }, dir = (t) => dirs[Math.min(n, Math.round(t * n))];
    const dead = rng() < K.bare * (lvl >= 2 ? 1 : 0);
    if (lvl < 3) { const kids = [5, 4, 3][lvl], t0 = [0.3, 0.2, 0.15][lvl]; for (let k = 0; k < kids; k++) { const t = t0 + (1 - t0) * (k + 0.3 + 0.7 * rng()) / kids, b = dir(t); axis.set(rnd(), rnd() * 0.6, rnd()).cross(b).normalize(); const e = b.clone().applyQuaternion(q.setFromAxisAngle(axis, 0.45 + 0.6 * rng())); if (lvl < 2) { e.y += 0.12; const o = Math.hypot(pts[n].x, pts[n].z) || 1; e.x += 0.25 * pts[n].x / o; e.z += 0.25 * pts[n].z / o; }
      branch(at(Math.min(1, t)), e, (lvl === 2 ? K.twig * (big ? 1 : 0.75) * (0.55 + 0.7 * rng()) : len * (0.3 + 0.2 * rng()) * (1.2 - 0.5 * t)), Math.max([0, 0.0038, 0.0021][lvl], r * (1 - 0.7 * t) * 0.62), lvl + 1); } }
    if (lvl >= 2 && !dead) { const m = len * 10 * K.per * (lvl === 3 ? 1 : 0.6) * (0.5 + 0.8 * rng()); for (let k = 0; k < m; k++) { const t = 0.12 + 0.9 * (k + rng() * 0.6) / m; leafAt(at(Math.min(1, t)), dir(Math.min(1, t)), k % 2 ? 1 : -1); } }
  };
  const foot = big ? 0.2 : 0.1, S = K.herb ? 0 : big ? K.stems : Math.ceil(K.stems * 0.5); for (let i = 0; i < S; i++) { const a = i * 2.4 + rnd() * 0.5, u = Math.sqrt((i + 0.5) / S), el = K.rise - u * (0.45 + 0.3 * rng()) * (K.arch > 0.4 ? 1.1 : 0.8); branch(new V(Math.cos(a) * foot * u, -0.04, Math.sin(a) * foot * u), new V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), H * (0.95 - 0.28 * u) * (0.75 + 0.35 * rng()), (big ? 0.0125 : 0.0065) * (0.7 + 0.6 * rng()), 0); }
  // to its height, then who is inside: light falls off with the leaves above and around
  let top = 0, wide = 0; for (const l of leaves) { top = Math.max(top, l.p.y); wide = Math.max(wide, Math.hypot(l.p.x, l.p.z)); }
  const ao = (p) => 0.36 + 0.64 * Math.min(1, Math.max(0, 1.5 * Math.max(p.y / top, 0) ** 1.4 * 0.62 + 0.75 * (Math.hypot(p.x, p.z) / wide) ** 1.5)); for (let i = leaves.length - 1; i > 0; i--) { const j = rng() * (i + 1) | 0; [leaves[i], leaves[j]] = [leaves[j], leaves[i]]; }
  return { K, wood, leaves, top, wide, ao };
}
// aOff: from the axis point outwards in metres (leaf corner, bark), or the direction of a twig that turns its breadth to the eye; aQ: across, along, what (0 leaf, 1 bark, 2 twig), number; aK: leaf enlarged how many times, breadth of a twig
function geometry({ K, wood, leaves, top, wide, ao }, tier, neutral) {
  const pos = [], off = [], nor = [], q = [], k2 = [], col = [], idx = [], [share, big, lv, seg] = [[1, 1, 3, 1], [0.55, 1.28, 3, 2], [0.13, 2.2, 1, 3], [0.022, 5.2, 0, 4]][tier], a = new V(), b = new V(), n2 = new V(), old = lin(K.old), young = lin(K.young), mean = KIND_MEAN[KINDS.indexOf(K)], tint = (c) => (neutral ? c.map((v, i) => v / mean[i]) : c), grey = (c) => (neutral ? [0.62, 0.62, 0.62] : c); // the far wood takes its hue from the kind: divided by a green it came out pink
  const push = (p, o, n, u, t, what, h, k, c) => { pos.push(p.x, p.y, p.z); off.push(o.x, o.y, o.z); nor.push(n.x * 127, n.y * 127, n.z * 127, 0); q.push(u, t, what, h); k2.push(k, ao(p)); col.push(...c); };
  const N = Math.ceil(leaves.length * share); for (let i = 0; i < N; i++) { const l = leaves[i], s = l.s * big, w = s * Math.max(K.leaf[1], tier > 1 ? 0.55 : 0) * (tier ? 0.85 : 0.86), v = pos.length / 3, h = (i * 0.618034) % 1, out = n2.set(l.p.x / wide, (l.p.y / top - 0.4) * 1.3, l.p.z / wide).normalize().clone(), c = tint(l.c); a.crossVectors(l.d, l.n);
    push(l.p, b.set(0, 0, 0), out, 0, 0, 0, h, big, c); push(l.p, b.copy(l.d).multiplyScalar(s).addScaledVector(l.n, -0.13 * s), out, 0, 1, 0, h, big, c); for (const e of [-1, 1]) push(l.p, b.copy(l.d).multiplyScalar(s * 0.42).addScaledVector(a, e * w).addScaledVector(l.n, 0.22 * w), out, e, 0.42, 0, h, big, c); idx.push(v, v + 1, v + 2, v, v + 3, v + 1); }
  let no = 0; for (const w of wood) { if (w.lvl > lv || (tier === 1 && w.lvl === 3 && no++ % 5) || (tier === 2 && w.lvl === 1 && no++ % 3)) continue; const P = [], L = w.p.length - 1; for (let i = 0; i <= L; i += Math.min(seg, 2 + w.lvl)) P.push([w.p[i], i / L]); if (P[P.length - 1][1] < 1) P.push([w.p[L], 1]);
    const tube = w.lvl === 0 && tier === 0, base = pos.length / 3, h = (w.r * 7919) % 1, sides = tube ? 6 : 1; P.forEach(([p, t], i) => { const x = P[Math.max(0, i - 1)][0], y = P[Math.min(P.length - 1, i + 1)][0], d = new V().subVectors(y, x).normalize(), r = w.r + (w.tip - w.r) * t, c = grey(old.map((v, j) => v + (young[j] - v) * Math.min(1, (w.lvl + t) / 2.2)));
      if (tube) { a.crossVectors(d, Math.abs(d.y) > 0.9 ? new V(1, 0, 0) : Y).normalize(); b.crossVectors(d, a); for (let s = 0; s <= 6; s++) { const e = s / 6 * 6.28319, o = new V().addScaledVector(a, Math.cos(e)).addScaledVector(b, Math.sin(e)); push(p, o.clone().multiplyScalar(r), o, s / 3 - 1, t * 6, 1, h, 0, c); } } else for (const e of [-1, 1]) push(p, d, d, e, t * 6, 2, h, r * (tier > 1 ? 1.6 : 1), c); });
    const m = sides + 1; for (let i = 0; i + 1 < P.length; i++) for (let s = 0; s < sides; s++) { const v = base + i * m + s; idx.push(v, v + 1, v + m + 1, v, v + m + 1, v + m); } }
  const g = new THREE.BufferGeometry(), F = (x, n) => new THREE.BufferAttribute(new Float32Array(x), n), H = (x, n) => new THREE.Float16BufferAttribute(Uint16Array.from(x, THREE.DataUtils.toHalfFloat), n); g.setAttribute('position', F(pos, 3)); g.setAttribute('aOff', H(off, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(nor), 4, true)); g.setAttribute('aQ', H(q, 4)); g.setAttribute('aK', H(k2, 2)); g.setAttribute('color', H(col, 3)); g.setIndex(new THREE.BufferAttribute(pos.length / 3 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
  g.boundingSphere = new THREE.Sphere(new V(0, top / 2, 0), Math.hypot(wide, top / 2)); return g;
}

export const uEye = { value: new THREE.Vector3(1e9, 1e9, 0) }, uCut = { value: 1 }; // x, z of the eye when the near lists were filled, and how far they reach; 0: everything is drawn in the simple form (mirror)
const VERT = (cut, depth) => `{ mat3 im = mat3(instanceMatrix); vec3 sc = vec3(length(im[0]), length(im[1]), length(im[2])), ip = instanceMatrix[3].xyz; float hy = position.y * sc.y, by = ${depth ? '1.0' : 'smoothstep(0.12, 0.35, distance(cameraPosition, (instanceMatrix * vec4(position, 1.0)).xyz))'}, /* leaves and twigs right before the lens draw back into the wood */ sw = hy * hy * 0.006 + (aQ.z < 0.5 ? 0.003 * aQ.y : 0.0);
    vec3 eye = normalize(${depth ? 'vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])' : 'cameraPosition - (instanceMatrix * vec4(position, 1.0)).xyz'}), eyeL = (eye * im) / (sc * sc);
    if (aQ.z > 1.5) { vec3 s = cross(aOff, eyeL * sc), e = normalize(s + vec3(1e-6)); float r = max(aK.x, ${depth ? '0.0012' : '0.0005 * distance(cameraPosition, ip)'}); transformed += e * r * by * aQ.x / sc; ${depth ? '' : 'vTw = normalize(mat3(viewMatrix) * im * (e / sc));'} } else transformed += by * aOff / sc;
    transformed.xz += sw * vec2(sin(uTime * 1.5 + ip.x + hy * 2.0 + aQ.w * 5.0), cos(uTime * 1.2 + ip.z + aQ.w * 6.0));
    ${cut ? `if (uCut > 0.5 && distance(ip.xz, uEye.xy) < uEye.z) transformed = vec3(0.0);` : ''} }`;
const HEAD = 'uniform float uTime, uCut; uniform vec3 uEye; attribute vec3 aOff; attribute vec4 aQ; attribute vec2 aK;';
const SHAPE = `if (vQ.z < 0.5) { float u = abs(vQ.x), t = clamp(vQ.y, 0.0, 1.0);
      if (vK.x < 1.2) { if (u > 0.62 * pow(sin(3.14159 * pow(t, 0.8)), 0.75) + 0.02) discard; }
      else { vec2 c = floor(vec2(vQ.x * vK.x * 0.9 + 9.0, vQ.y * vK.x * 1.3)); if (th(c + vQ.w * 57.0) < 0.12 + 0.07 * min(vK.x, 5.0)) discard; } }`;
const HASH = 'varying vec4 vQ; varying vec2 vK; float th(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }';
function material(cut) {
  const share = (sh) => Object.assign(sh.uniforms, { uTime: G.time, uEye, uCut });
  const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.62, envMapIntensity: 0.7 }), cut ? 'thicketFar' : 'thicketNear', (sh) => { share(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${HEAD} varying vec4 vQ; varying vec2 vK; varying vec3 vTw;`).replace('#include <begin_vertex>', `#include <begin_vertex>\n vQ = aQ; vK = aK; vTw = vec3(0.0); ${VERT(cut, false)}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${HASH} varying vec3 vTw;`)
      .replace('#include <color_fragment>', `${SHAPE}\n#include <color_fragment>
        float leafy = step(vQ.z, 0.5); if (leafy > 0.5) { vec2 c = floor(vec2(vQ.x * vK.x * 0.9 + 9.0, vQ.y * vK.x * 1.3)); float h = th(c * step(1.2, vK.x) + vQ.w * 91.0), px = fwidth(vQ.y); diffuseColor.rgb *= 0.72 + 0.56 * h;
          float vein = 1.0 - smoothstep(0.0, 0.07, abs(vQ.x)), rib = smoothstep(0.35, 0.5, abs(fract(vQ.y * 6.0 - abs(vQ.x) * 1.2) - 0.5)); diffuseColor.rgb *= 1.0 + (0.22 * vein - 0.1 * rib) * (1.0 - smoothstep(0.02, 0.08, px)) * step(vK.x, 1.2); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.10, 0.05), 0.55 * smoothstep(0.72, 1.0, h * 0.55 + 0.5 * max(vQ.y, abs(vQ.x) * 1.4))); }  // edges and tips turn brown first
        else diffuseColor.rgb *= 0.72 + 0.5 * th(floor(vec2(vQ.x * 3.0, vQ.y * 14.0)) + vQ.w);`)
      .replace('#include <lights_physical_pars_fragment>', LEAF_LIGHT + '\n#define LEAFY\n#define leafShade 0.75\n#define uThin 1.0\n#define DEEP(f) 1.0\n')
      .replace('#include <normal_fragment_begin>', `float faceDirection = gl_FrontFacing ? 1.0 : -1.0; vec3 eyeV = normalize(vViewPosition), faceN = cross(dFdx(vViewPosition), dFdy(vViewPosition)); { float l = length(faceN); faceN = l > 1e-12 ? faceN / l : eyeV; } if (dot(faceN, eyeV) < 0.0) faceN = -faceN;
        vec3 vCr = vec3(1.0, 0.0, vK.y), base = normalize(vNormal); gLeafN = faceN; vec3 normal = normalize(base * 0.55 + faceN), nonPerturbedNormal = normal; ${TRANS} gTrans *= vec3(0.78, 0.82, 0.8);
        if (leafy < 0.5) { normal = vQ.z > 1.5 ? normalize(vTw * vQ.x * 0.95 + eyeV * sqrt(max(0.05, 1.0 - vQ.x * vQ.x))) : base * (dot(base, eyeV) < 0.0 ? -1.0 : 1.0); gLeafN = normal; gTrans = vec3(0.0); } gAtt = 1.0;`)
      .replace('#include <normal_fragment_maps>', '').replace('#include <aomap_fragment>', LEAF_AO + '\n reflectedLight.indirectDiffuse *= 1.55; // a bush stands open to the sky on all sides, thin as it is: the baked light, on squares of a metre, takes it for ground'); });
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); d.onBeforeCompile = (sh) => { share(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${HEAD} varying vec4 vQ; varying vec2 vK;`).replace('#include <begin_vertex>', `#include <begin_vertex>\n vQ = aQ; vK = aK; ${VERT(cut, true)}`); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${HASH}`).replace('#include <map_fragment>', SHAPE); }; d.customProgramCacheKey = () => 'thicketD' + cut;
  return { m, d };
}
export class Bushes { // forms: kind x (big, small); tiers 0 to 2 close to far, the far one is one plant for all kinds, coloured by the instance
  constructor() { this.near = material(false); this.far = material(true); this.far0 = this.near; this.shape = {}; const rng = mulberry(4471); this.plants = KINDS.flatMap((K) => [grow(K, rng, 1.9), grow(K, rng, 0.8)]); }
  size(f) { return this.plants[f]; }
  geo(f, tier) { return this.shape[f + '|' + tier] ||= geometry(this.plants[f], tier, tier > 1); }
}
