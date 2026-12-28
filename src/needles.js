// Conifers close by: within some ten metres every flat spray of a spruce, pine, hemlock or arborvitae gives way to one with real twigs, and every twig to a brush of needles.
// A brush is a few blades standing out from the twig, on which single needles are drawn line by line in the shader: 1.7 cm on Norway spruce, 2.6 cm and stiff on Colorado spruce,
// 1.2 cm in two flat rows on hemlock, soft bundles of five on white pine; arborvitae has flat fans of scales. How far this reaches follows from how many sprays there are to draw.
import * as THREE from 'three';
import { patch, G } from './materials.js';
import { mulberry } from './geo.js';

// uReach: x inner ring, w middle ring, y outer ring, z width of the cross-fade. uOn 0: the water's mirror sees the flat sprays only
export const uReach = { value: new THREE.Vector4(0, 0, 0.5, 0) }, uOn = { value: 1 };
// How near a spray counts: those on the far side of their tree, hidden by the near ones, count as farther off. The same in the shader of the flat sprays (NEARNESS) and in fill()
export const NEARNESS = 'float nearness(vec3 eye, vec3 c, vec3 foot) { vec2 a = foot.xz - eye.xz; return distance(eye, c) + 1.5 * max(0.0, dot(c.xz - foot.xz, a / max(length(a), 0.01))); }';
export const needleMeshes = []; // for the mirror
const R1 = 17, R0 = 3.4, RM = 7.5, CAP = [75, 500, 3600]; // rings: brushes of three blades, of two, of one

// ln needle length, lean of the needle to the twig (radians), gap between needles along the twig, half breadth, blades [close, farther], form
export const KIND = {
  spruce: { ln: 0.0195, lean: 0.95, gap: 0.0017, w: 0.00055, fins: [3, 2, 1], form: 0, droop: 0.32, sub: 1 },
  bspruce: { ln: 0.025, lean: 1.05, gap: 0.0022, w: 0.0007, fins: [3, 2, 1], form: 0, droop: 0.06, sub: 1 },
  hemlock: { ln: 0.0125, lean: 1.2, gap: 0.0019, w: 0.0008, fins: [2, 1, 1], form: 0, flat: 1, droop: 0.35, sub: 1.25 },
  pine: { ln: 0.098, lean: 0.62, gap: 0.0075, w: 0.00042, fins: [8, 4, 3], form: 1, droop: 0 },
  arbor: { ln: 0.0021, lean: 1.5708, gap: 0.0034, w: 1, fins: [1, 1, 1], form: 2, droop: 0.04 },
};
// yew: flat dark needles in two rows, short twigs
KIND.yew = { ln: 0.02, lean: 1.0, gap: 0.0032, w: 0.0011, fins: [1, 1, 1], form: 0, flat: 1, droop: 0.12, sub: 0, solo: 1 };
KIND.weep = { ...KIND.spruce, droop: 0.5 };

// A spray of length 1 along y, its upper side z: list of twigs { a, b, k: 0 main .. 2, from: where the needles begin }
export function twigs(K, rng, tier) {
  const T = [], V = THREE.Vector3, r = () => rng() * 2 - 1, sag = (p) => { p.z -= K.droop * (p.x * p.x * 1.6 + p.y * p.y * 0.25); return p; }, put = (x0, y0, x1, y1, z, k, from = 0) => T.push({ a: sag(new V(x0, y0, 0)), b: sag(new V(x1, y1, z)), k, from });
  if (K.form === 1) { // pine: a shoot with a whorl of side shoots, needles on their outer part
    put(0, 0, 0.02, 0.62, 0.02, 0, 0.6); const n = 6 - tier; for (let i = 0; i < n; i++) { const t = 0.16 + 0.5 * (i + 0.5) / n, e = i % 2 ? 1 : -1, l = 0.4 * (1.05 - 0.6 * t); put(0.01, t, e * l * 0.66, t + l * 0.75, 0.13 + 0.12 * r(), 1, 0.5); } return T; }
  if (K.form === 2) { // arborvitae: a fan divided again and again in one plane
    const go = (x, y, a, l, k) => { const X = x + Math.sin(a) * l, Y = y + Math.cos(a) * l; put(x, y, X, Y, 0.02 * r(), k); if (k > 2 - tier) return; const n = [[11, 7, 4], [9, 5], [10]][tier][k]; for (let i = 0; i < n; i++) { const t = 0.12 + 0.86 * (i + 0.5 * rng()) / n; go(x + (X - x) * t, y + (Y - y) * t, a + (i % 2 ? 1 : -1) * (0.62 + 0.2 * rng()), l * (0.5 - 0.3 * t) * (0.8 + 0.4 * rng()), k + 1); } }; go(0, 0, 0, 0.95, 0); return T; }
  let x = 0, y = 0; for (let i = 0; i < 3; i++) { const X = 0.025 * r(), Y = (i + 1) / 3; put(x, y, X, Y, 0, 0); x = X; y = Y; }
  const n = K.solo ? 3 : [12, 10, 9][tier]; for (let i = 0; i < n; i++) { const t = 0.05 + 0.88 * (i + 0.3 * rng()) / n, e = i % 2 ? 1 : -1, l = (0.44 * Math.pow(1 - t, 0.75) + 0.07) * (0.75 + 0.45 * rng()), a = 0.85 - 0.25 * t + 0.12 * r(), dx = Math.sin(a) * e, dy = Math.cos(a); put(0, t, dx * l, t + dy * l, 0.05 * r(), 1);
    const m = Math.round([8, 5, 4][tier] * l * K.sub); for (let j = 0; j < m; j++) { const u = 0.25 + 0.62 * (j + 0.4 * rng()) / m, f = (j % 2 ? 1 : -1), b = a * e + f * (0.72 + 0.15 * r()), q = l * (0.42 - 0.22 * u) * (0.8 + 0.4 * rng()); put(dx * l * u, t + dy * l * u, dx * l * u + Math.sin(b) * q, t + dy * l * u + Math.cos(b) * q, 0.05 * r(), 2); } }
  return T;
}
function sprayGeometry(K, rng, tier) {
  const pos = [], dir = [], fin = [], q = [], idx = [], d = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), o = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3(1, 0, 0);
  const add = (p, f, s, y, seed, L, tip) => { pos.push(p.x, p.y, p.z); dir.push(d.x, d.y, d.z, tip); fin.push(f.x, f.y, f.z); q.push(s, y, seed, L); };
  for (const t of twigs(K, rng, tier)) { d.subVectors(t.b, t.a); const L = d.length(); d.divideScalar(L); u.crossVectors(d, Math.abs(d.z) > 0.9 ? X : Z).normalize(); v.crossVectors(u, d).normalize(); const seed = rng() + (t.k ? 0 : 2), a0 = rng() * 0.6, tip = t.k ? 1 : 0.5, F = K.fins[tier], pine = K.form === 1, n = pine ? 2 : 1, y0 = pine ? 0 : -1, A = t.a.clone().lerp(t.b, t.from), s0 = L * t.from;
    if (pine && !tier) { const b = pos.length / 3; for (const [p, s] of [[t.a, 0], [t.b, L]]) for (const e of [-1, 1]) add(p, o.copy(u).multiplyScalar(e), s, -2 - (t.k ? 0 : 1), seed, L, tip); idx.push(b, b + 1, b + 3, b, b + 3, b + 2); }
    for (let i = 0; i < F; i++) { const e = K.form === 2 ? 0 : K.flat ? i * 1.5 : tier > 1 && !pine ? (rng() - 0.5) * 1.4 : a0 + i / F * (pine ? 6.28319 : 3.14159); o.copy(u).multiplyScalar(Math.cos(e)).addScaledVector(v, Math.sin(e)); const b = pos.length / 3; for (let j = 0; j <= n; j++) { const y = y0 + (1 - y0) * j / n; add(A, o, s0, y, seed + i * 0.037, L, tip * t.from); add(t.b, o, L, y, seed + i * 0.037, L, tip); } for (let j = 0; j < n; j++) { const w = b + j * 2; idx.push(w, w + 1, w + 3, w, w + 3, w + 2); } } }
  const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', f(pos, 3)); g.setAttribute('normal', f(fin, 3)); g.setAttribute('aDir', f(dir, 4)); g.setAttribute('aQ', f(q, 4)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1)); return g;
}

function material(K, id, tier, L) { // L: the light of leaves, from eztrees.js, so that near and far agree
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.62, envMapIntensity: 0.45 }); m.defines = { ...(m.defines || {}), BAKED: '', NEEDLE_SKY: '3.4' };
  return patch(m, 'needles' + id + tier, (sh) => { Object.assign(sh.uniforms, L.uniforms, { uReach, uTime: G.time });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${L.sway} uniform vec3 uEye, uSun; uniform vec4 uReach; attribute vec4 aDir, aIn, aRoot; attribute vec4 aQ; varying vec4 vCr; varying vec3 vN, vQ; varying float vShade, vIn, vMid, vOut, vTip, vRnd, vS, vL, vUp; ${NEARNESS}`)
      .replace('#include <begin_vertex>', `
        float S = length(instanceMatrix[1].xyz); mat3 R = mat3(instanceMatrix) / S; vec3 d = R * aDir.xyz, f = R * normal, c0 = instanceMatrix[3].xyz, ax = (instanceMatrix * vec4(position, 1.0)).xyz, w = vec3(0.0); float y = aQ.y, dist = distance(uEye, ax);
        if (y < -1.5) w = f * max(y < -2.5 ? 0.0024 : 0.0013, dist * 0.0004);
        else { w = ${K.form === 2 ? `f * y * max(${(K.ln * [1, 1.5, 3.2][tier]).toFixed(4)}, dist * 0.0007)` : K.form === 1 ? `normalize(f + d * (aQ.x > aQ.w - 1e-4 ? 2.6 : 0.75)) * y * ${K.ln.toFixed(4)}` : `f * y * ${(K.ln * Math.sin(K.lean) * (tier > 1 ? 1.2 : 1)).toFixed(4)}`};${K.form === 1 ? ' w.y -= 0.024 * y * y;' : ''} }
        float ext = ${K.form === 0 ? `aQ.x > aQ.w - 1e-4 ? ${(K.ln * Math.cos(K.lean)).toFixed(4)} : 0.0` : '0.0'}; w += d * ext; float lens = smoothstep(0.25, 0.9, distance(uEye, c0));      // never a needle across the lens
        vec3 sw = sway(vec3(c0 - aRoot.xyz), aRoot.xyz, aRoot.w); float fl = uTime * 2.2 + aIn.w * 40.0; sw.y += 0.006 * position.y * position.y * sin(fl);
        vec3 transformed = position * lens + (transpose(R) * (w * lens + sw)) / S; vCr = vec4(aIn.x, aIn.z, aIn.y, aIn.x); vShade = 1.0 - aIn.z; vRnd = aIn.w; vTip = aDir.w; vQ = aQ.xyz; vS = aQ.x * S + ext; vL = aQ.w * S; vUp = dot(f * sign(y), vec3(0.0, 1.0, 0.0)); vN = normalize(mat3(viewMatrix) * (f * ${K.form === 2 ? '0.0 + R[2]' : '1.0'} + R[2] * 0.55));
        vec3 cc = c0 + R[1] * S * 0.55; float e = nearness(uEye, cc, aRoot.xyz); vIn = smoothstep(uReach.x - uReach.z, uReach.x, e); vMid = smoothstep(uReach.w - uReach.z, uReach.w, e); vOut = smoothstep(uReach.y - uReach.z, uReach.y, e);`)
      .replace('#include <shadowmap_vertex>', '#if defined(USE_SHADOWMAP)\n worldPosition.xyz += uSun * 0.35;\n#endif\n#include <shadowmap_vertex>');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uThin; varying vec4 vCr; varying vec3 vN, vQ; varying float vShade, vIn, vMid, vOut, vTip, vRnd, vS, vL, vUp; ${L.dither} float nh(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `
        { float g = ign(gl_FragCoord.xy); if (${K.solo ? 'g < 0.0' : ['g < vIn', 'g >= vIn || g < vMid', 'g >= vMid || g < vOut'][tier]}) discard; } // the flat spray, or the other tier, has the rest of the pixels
        float y = ${K.form === 0 ? 'abs(vQ.y)' : 'vQ.y'}, px = max(fwidth(vS), 1e-6), h, wood = 0.0; vec3 col = vColor;
        if (y < -1.5) { wood = 1.0; h = nh(vec2(floor(vS * 400.0), vQ.z)); col = vec3(0.17, 0.10, 0.055) * (0.7 + 0.6 * h); }
        ${K.form === 2 ? `else { float s = vS / ${K.gap.toFixed(4)}, fs = fract(s); h = nh(vec2(floor(s), vQ.z)); if (px < 0.0018 && abs(y) > 0.62 + 0.38 * sin(fs * 3.14159)) discard; float seam = px < 0.0012 ? smoothstep(0.0, 0.18, fs) * (0.75 + 0.25 * smoothstep(0.0, 0.25, abs(y))) : 0.9; col *= (0.8 + 0.4 * h) * seam; }` : `else {
          float n = exp2(max(0.0, ceil(log2(px * 1.4 / ${K.gap.toFixed(4)})))), gap = ${K.gap.toFixed(4)} * n, s0 = vS${K.form === 0 ? ` - y * ${(K.ln * Math.cos(K.lean)).toFixed(4)}` : ''}, s = s0 / gap, i = floor(s); h = nh(vec2(i, floor(vQ.z * 97.0))); float h2 = nh(vec2(i + 31.0, floor(vQ.z * 61.0))), x = (s - i - 0.5) * gap + (h - 0.5) * gap * 0.5 * y;      // farther off fewer needles, each as much broader
          ${K.form === 1 ? `{ float best = 1.0, id = i; for (int k = -2; k <= 2; k++) { // bundles of five, every bundle at its own slant
              float ii = i + float(k), hh = nh(vec2(ii, floor(vQ.z * 97.0))), bx = s0 - (ii + 0.5) * gap - (nh(vec2(ii + 57.0, floor(vQ.z * 61.0))) - 0.5) * 3.4 * gap * y, sp = (0.0002 + 0.0013 * y * (0.6 + 0.8 * hh)) * n, j = clamp(floor(bx / sp + 0.5), -2.0, 2.0), hl = nh(vec2(ii * 5.0 + j, vQ.z)); bx -= j * sp;
              if (abs(bx) < best && y < 0.66 + 0.34 * hl) { best = abs(bx); h = fract(hh + hl); id = ii; } } x = best; i = id; h2 = 1.0; }` : ''}
          ${K.form === 0 ? `float tw = (vQ.z > 1.5 ? 0.0021 : 0.0011) / ${(K.ln * Math.sin(K.lean)).toFixed(4)}; if (y < tw && vS < vL) { wood = 1.0; col = vec3(0.20, 0.115, 0.06) * (0.6 + 0.6 * h); } else { if (s0 > vL || s0 < 0.0) discard;` : '{'}
          float blur = smoothstep(0.0008, 0.005, px); h = mix(h, 0.5, 0.6 * blur);
          float half_ = ${K.w.toFixed(5)} * n * ${K.form === 1 ? 'max(1.0, 0.5)' : '1.0'} * (1.0 - 0.7 * y * y * y) * (1.0 + 0.6 * blur); if (abs(x) > half_ || y > 0.72 + 0.28 * h2) discard;
          col *= (0.95 + 0.6 * h) * (0.62 + 0.5 * smoothstep(0.0, 0.45, y)); col *= 1.0 + 0.16 * smoothstep(0.7, 0.0, abs(abs(x) / half_ - 0.45)) * step(px, 0.0004); if (n < 1.5 && nh(vec2(i, vQ.z + 3.0)) > 0.992 - 0.03 * (1.0 - vCr.z)) col = vec3(0.30, 0.17, 0.08); }
          if (wood < 0.5) { col *= 0.42 + 0.62 * smoothstep(-0.75, 0.6, vUp) + 0.5 * smoothstep(0.35, 1.0, vS / vL) * smoothstep(0.0, 0.5, vRnd + vCr.z - 0.5); col = mix(col, col * vec3(${id === 'bspruce' ? '1.25, 1.35, 1.32' : '1.2, 1.32, 1.36'}), ${K.form === 1 ? '0.0' : '0.6'} * smoothstep(0.2, 0.9, vUp) * vCr.z); } }`} // dark below, pale wax above, lighter towards the end of a shoot
        if (wood < 0.5) col = mix(col, col * vec3(1.42, 1.30, 0.86), 0.55 * smoothstep(0.55, 1.0, vTip) * vCr.z);        // this year's shoots
        diffuseColor.rgb = col * ${{ 1: '0.68 * ', 2: '0.7 * ' }[K.form] || (id === 'hemlock' ? '0.8 * ' : '')}(0.9 + 0.35 * vRnd);`)
      .replace('#include <lights_physical_pars_fragment>', L.light + '\n#define LEAFY\n#define leafShade vShade\n')
      .replace('#include <normal_fragment_begin>', `float faceDirection = 1.0; vec3 eyeV = normalize(vViewPosition), normal = normalize(vN); if (dot(normal, eyeV) < -0.2) normal = normalize(normal + eyeV * (0.4 - 2.0 * dot(normal, eyeV))); vec3 nonPerturbedNormal = normal; gLeafN = normalize(normal + eyeV * 0.25 + (vec3(h, fract(h * 7.3), fract(h * 3.7)) - 0.5) * 0.5);
        ${L.trans} gTrans *= (wood > 0.5 ? 0.0 : 0.16 + 0.34 * smoothstep(0.4, 1.0, vTip) * vCr.z); gAtt = vCr.w;`)
      .replace('#include <normal_fragment_maps>', '').replace('#include <lights_fragment_end>', L.end).replace('#include <aomap_fragment>', L.ao + `\n reflectedLight.indirectDiffuse *= 1.3;`); });
}

export function buildNeedles(kinds, scene, L) { // kinds: the variants of conifers in use, with leaf0 still readable
  const rng = mulberry(8123), sets = {}, m4 = new THREE.Matrix4(), T = new THREE.Matrix4(), D = new THREE.Vector3(), N = new THREE.Vector3(), E = new THREE.Vector3(), P = new THREE.Vector3(), eye = new THREE.Vector3(1e9, 0, 0), last = new THREE.Vector3(1e9, 0, 0);
  for (const v of kinds) { const g = v.leaf0.attributes, n = g.aC.count / 4, C = v.sprays = { n, base: new Float32Array(n * 3), d: new Float32Array(n * 3), nn: new Float32Array(n * 3), sz: new Float32Array(n), v: new Float32Array(n * 3), rank: new Float32Array(n), own: new Float32Array(n) }, p = g.position;
    for (let i = 0; i < n; i++) { const k = i * 4, a = [0, 1, 2, 3].map((j) => new THREE.Vector3().fromBufferAttribute(p, k + j)); P.addVectors(a[0], a[2]).multiplyScalar(0.5); D.addVectors(a[1], a[3]).multiplyScalar(0.5).sub(P); const sz = D.length(); D.divideScalar(sz); E.subVectors(a[2], a[0]).normalize(); N.crossVectors(E, D).normalize(); if (N.y < 0) N.negate(); P.toArray(C.base, i * 3); D.toArray(C.d, i * 3); N.toArray(C.nn, i * 3); C.sz[i] = sz; C.v.set([g.aV.getX(k), g.aV.getY(k), g.aV.getZ(k)], i * 3); C.rank[i] = g.aC.getW(k); }
    if (!sets[v.sp]) sets[v.sp] = [0, 1, 2].map((t) => { const K = KIND[v.sp] || KIND.spruce, forms = [sprayGeometry(K, rng, t), sprayGeometry(K, rng, t)], mat = material(K, KIND[v.sp] ? v.sp : 'spruce', t, L); return forms.map((g) => { const cap = CAP[t] * 0.75 + 120 | 0, a = (n) => new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aIn', a(4)); g.setAttribute('aRoot', a(4)); const im = new THREE.InstancedMesh(g, mat, cap); im.instanceColor = a(3); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.visible = false; im.frustumCulled = false; im.receiveShadow = true; im.name = 'needles'; im.userData.needles = t; im.userData.next = { n: 0, m: new Float32Array(cap * 16), c: new Float32Array(cap * 3), i: new Float32Array(cap * 4), r: new Float32Array(cap * 4) }; scene.add(im); return im; }); }); }
  const all = Object.values(sets).flat(2); let goal = 0, rx = 0, rw = 0;
  // the list of sprays in reach, as plain numbers; order: nearest first
  let room = 0, Ld, Li, Lt, Ls, Lh, order = new Uint32Array(0); const grown = (a, T, n) => { const b = new T(n); if (a) b.set(a); return b; }, more = () => { room = Math.max(4096, room * 2); Ld = grown(Ld, Float32Array, room); Li = grown(Li, Uint16Array, room); Lt = grown(Lt, Uint16Array, room); Ls = grown(Ls, Float32Array, room); Lh = grown(Lh, Float32Array, room); order = new Uint32Array(room); }; more();
  const BINS = 256, bins = new Uint32Array(BINS + 1), nearT = [];
  // Refilled in slices of a few milliseconds a frame while the last filling stays on show; it is handed over whole at the end
  const fill = function* (near, look, lod, keep, grow) { let n = 0; nearT.length = 0; const reach = R1 + 1.2, sun = L.uniforms.uSun.value;
    for (const t of near) { if (!t.v.sprays || t.f > 0.35 || Math.hypot(t.x - eye.x, t.z - eye.z) - t.cr * 1.4 > reach) continue; const C = t.v.sprays, M = t.m, ex = t.x - eye.x, ez = t.z - eye.z, el = Math.max(0.01, Math.hypot(ex, ez)), s = Math.hypot(M[4], M[5], M[6]), dE = Math.hypot(ex, t.gy + t.cy - eye.y, ez), u = Math.max(0, Math.min(1, (dE - lod.x) / (lod.y - lod.x))), lk = u * u * (3 - 2 * u), ti = nearT.push(t) - 1;
      for (let i = 0; i < C.n; i++) { if ((i & 255) === 255) yield; const k = i * 3, h = C.sz[i] * 0.55, x = C.base[k] + C.d[k] * h, y = C.base[k + 1] + C.d[k + 1] * h, z = C.base[k + 2] + C.d[k + 2] * h, wx = M[0] * x + M[4] * y + M[8] * z + M[12], wy = M[1] * x + M[5] * y + M[9] * z + M[13], wz = M[2] * x + M[6] * y + M[10] * z + M[14], dx = wx - eye.x, dy = wy - eye.y, dz = wz - eye.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1.5 * Math.max(0, ((wx - t.x) * ex + (wz - t.z) * ez) / el); if (d > reach) continue; if (dx * look.x + dy * look.y + dz * look.z < -1.2 - 0.12 * d) continue;
        const q = Math.max(0, Math.min(1, (lk * 1.25 - (1 - C.rank[i]) / (1 - keep)) / 0.25)), size = t.inst[2] * (C.rank[i] < keep ? 1 + ((t.v.grow || grow) - 1) * lk : 1 - q * q * (3 - 2 * q)); if (size < 0.15) continue; if (n === room) more(); Ld[n] = d; Lt[n] = ti; Li[n] = i; Ls[n] = size; Lh[n++] = s; } }
    bins.fill(0); const bk = (BINS - 1) / (reach + 0.01); for (let q = 0; q < n; q++) bins[(Ld[q] * bk | 0) + 1]++; for (let b = 1; b <= BINS; b++) bins[b] += bins[b - 1]; for (let q = 0; q < n; q++) order[bins[Ld[q] * bk | 0]++] = q; yield;
    const at = (c, r) => (n > c ? Math.min(r, Ld[order[c]]) : r), far1 = at(CAP[2], R1); const mid = Math.min(far1 * 0.75, at(CAP[1], RM)), inner = Math.min(mid * 0.65, at(CAP[0], R0)); for (const im of all) im.userData.next.n = 0;
    for (let o = 0; o < n; o++) { if ((o & 63) === 63) yield; const g = order[o], d = Ld[g], t = nearT[Lt[g]], i = Li[g], size = Ls[g], s = Lh[g]; if (d > far1 + 1) break; const C = t.v.sprays, k = i * 3; T.fromArray(t.m); D.fromArray(C.d, k); N.fromArray(C.nn, k); E.crossVectors(D, N); const z = C.sz[i] * size; m4.makeBasis(E, D, N); m4.premultiply(T); const e = m4.elements; // the tree may be stretched: the spray is not
      D.set(e[4], e[5], e[6]).normalize(); N.set(e[8], e[9], e[10]).addScaledVector(D, -(N.set(e[8], e[9], e[10]).dot(D))).normalize(); E.crossVectors(D, N); P.fromArray(C.base, k).applyMatrix4(T); const zz = z * s; m4.set(E.x * zz, D.x * zz, N.x * zz, P.x, E.y * zz, D.y * zz, N.y * zz, P.y, E.z * zz, D.z * zz, N.z * zz, P.z, 0, 0, 0, 1);
      const rx = t.cr, ry = t.v.crown.ry * s, qx = (P.x - t.x) / rx, qy = (P.y - t.gy - t.cy) / ry, qz = (P.z - t.z) / rx, ux = sun.x / rx, uy = sun.y / ry, uz = sun.z / rx, a = ux * ux + uy * uy + uz * uz, b = qx * ux + qy * uy + qz * uz, path = Math.max(0, (-b + Math.sqrt(Math.max(0, b * b - a * Math.min(0, qx * qx + qy * qy + qz * qz - 1)))) / a), own = Math.exp(-1.6 * path / rx), hs = Math.max(0, Math.min(1, (P.y - t.gy - t.inst[0] + 2) / 4.5)), open = hs * hs * (3 - 2 * hs), w = Math.max(0, Math.min(1, C.v[k] + 0.04 + (C.v[k + 2] - 0.5) * 0.3));
      const put = (im) => { const N = im.userData.next, n = N.n; if (n >= im.instanceMatrix.count) return; N.m.set(m4.elements, n * 16); for (let j = 0; j < 3; j++) N.c[n * 3 + j] = t.c2[j] + (t.c[j] - t.c2[j]) * w; const a = n * 4; N.i[a] = own; N.i[a + 1] = C.v[k + 1]; N.i[a + 2] = t.inst[0] > 0.5 ? open : 1; N.i[a + 3] = C.v[k + 2]; N.r[a] = t.x; N.r[a + 1] = t.gy; N.r[a + 2] = t.z; N.r[a + 3] = t.v.top * s; N.n++; }, f = i & 1, S = sets[t.v.sp]; if (d < inner + 0.55) put(S[0][f]); if (d > inner - 1.15 && d < mid + 0.55) put(S[1][f]); if (d > mid - 1.15) put(S[2][f]); }
    yield; goal = far1; rx = inner; rw = mid; uReach.value.y = Math.min(uReach.value.y, goal + 1);
    for (const im of all) { const N = im.userData.next; im.count = N.n; im.visible = N.n > 0; if (N.n) for (const [a, k, src] of [[im.instanceMatrix, 16, N.m], [im.instanceColor, 3, N.c], [im.geometry.attributes.aIn, 4, N.i], [im.geometry.attributes.aRoot, 4, N.r]]) { a.array.set(src.subarray(0, N.n * k)); a.clearUpdateRanges(); a.addUpdateRange(0, N.n * k); a.needsUpdate = true; } } };
  needleMeshes.push(...all); let turn = new THREE.Vector3(), job = null; const SLICE = 2; // ms a frame
  return { meshes: all, update(dt, cam, near, look, lod, keep, grow) { const jump = last.distanceToSquared(cam) > 25;
    if (jump || (!job && (last.distanceToSquared(cam) > 0.0625 || turn.dot(look) < 0.94))) { last.copy(cam); turn.copy(look); eye.copy(cam); job = fill(near.slice(), turn, lod.clone(), keep, grow); }
    if (job) { const t0 = performance.now(); while (jump || performance.now() - t0 < SLICE) if (job.next().done) { job = null; break; } if (jump) uReach.value.y = goal; } const r = uReach.value; r.y += Math.max(-2.5 * dt, Math.min(2.5 * dt, goal - r.y)); for (const [k, v] of [['x', rx], ['w', rw]]) r[k] = Math.min(v + 0.3, Math.max(v - 0.3, r[k] + Math.max(-1.5 * dt, Math.min(1.5 * dt, v - r[k])))); } }; // the ring opens and closes slowly
}

// Yews within reach: from 5 m on brushes of needles grow out of the clipped shell, over the sprays of extras/planting.js. shapes: { kind: geometry }, list(kind) -> { M, cells } of its plants
export function yewTips(shapes, scene, L) {
  const rng = mulberry(77), CAP_ = 2600, K = KIND.yew, g = sprayGeometry(K, rng, 1), mat = material(K, 'yew', 1, L), a = (n) => new THREE.InstancedBufferAttribute(new Float32Array(CAP_ * n), n).setUsage(THREE.DynamicDrawUsage), im = new THREE.InstancedMesh(g, mat, CAP_), feet = {}, p = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3(), M = new THREE.Matrix4(), c = new THREE.Color();
  g.setAttribute('aIn', a(4)); g.setAttribute('aRoot', a(4)); im.instanceColor = a(3); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.visible = false; im.frustumCulled = false; im.receiveShadow = true; im.name = 'needles yew'; im.userData.needles = 9; scene.add(im); needleMeshes.push(im);
  for (const k in shapes) { const q = shapes[k].attributes.position, N = q.count, o = feet[k] = []; const box = new THREE.Box3(); for (let i = 0; i < N; i += 7) box.expandByPoint(p.fromBufferAttribute(q, i)); const h = box.max.y, w = Math.max(-box.min.x, box.max.x), z = Math.max(-box.min.z, box.max.z);
    for (let t = 0; t < 9000 && o.length < 900; t++) { p.fromBufferAttribute(q, rng() * N | 0); const u = p.x / w, v = (p.y / h - 0.5) * 2, x = p.z / z; if (p.y < 0.12 || Math.max(Math.abs(u), Math.abs(v), Math.abs(x), Math.hypot(u, v, x) * 0.86) < 0.74) continue; d.set(u / w, v * 1.4 / h, x / z).normalize(); if (o.some((f) => (f[0] - p.x) ** 2 + (f[1] - p.y) ** 2 + (f[2] - p.z) ** 2 < 0.0014)) continue;
      const nx = rng() - 0.5, ny = rng() * 0.6, nz = rng() - 0.5; o.push([p.x, p.y, p.z, d.x + nx, d.y + ny, d.z + nz, 0.1 + 0.07 * rng(), rng(), d.x, d.y, d.z]); } }
  return (cam, types) => { let k = 0; const near = []; for (const t of types) if (feet[t.name]) for (const cell of t.cells) { if (Math.hypot(cell.x - cam.x, cell.z - cam.z) - cell.r > 7) continue; for (const i of cell.l) { const r = Math.hypot(t.M[i * 16 + 12] - cam.x, t.M[i * 16 + 14] - cam.z); if (r < 6.5) near.push([r, t, i]); } } near.sort((x, y) => x[0] - y[0]);
    for (const [, t, i] of near) { M.fromArray(t.M, i * 16); const S = Math.hypot(t.M[i * 16 + 4], t.M[i * 16 + 5], t.M[i * 16 + 6]), X = t.M[i * 16 + 12], Y = t.M[i * 16 + 13], Z = t.M[i * 16 + 14];
      for (const f of feet[t.name]) { if (k >= CAP_) break; p.set(f[0], f[1], f[2]).applyMatrix4(M); const r = p.distanceTo(cam), grow = Math.min(1, (5.2 - r) / 1.4); if (grow <= 0.05) continue; e.set(f[8], f[9], f[10]).transformDirection(M); if (e.x * (cam.x - p.x) + e.y * (cam.y - p.y) + e.z * (cam.z - p.z) < -0.35 * r) continue;
        const out = Math.max(0, e.dot(L.uniforms.uSun.value)); d.set(f[3], f[4], f[5]).transformDirection(M); n.copy(e).addScaledVector(UP, 0.8).addScaledVector(d, -(e.dot(d) + 0.8 * d.y)).normalize(); const s = f[6] * grow; p.addScaledVector(d, -0.6 * f[6]); e.crossVectors(d, n);
        im.instanceMatrix.array.set([e.x * s, e.y * s, e.z * s, 0, d.x * s, d.y * s, d.z * s, 0, n.x * s, n.y * s, n.z * s, 0, p.x, p.y, p.z, 1], k * 16); c.setRGB(0.014 + 0.012 * f[7], 0.036 + 0.022 * f[7], 0.01); im.instanceColor.array.set([c.r, c.g, c.b], k * 3); g.attributes.aIn.array.set([0.45 + 0.55 * out, 0.55 + 0.45 * Math.min(1, f[1]), 1, f[7]], k * 4); g.attributes.aRoot.array.set([X, Y, Z, 4 * S], k * 4); k++; } }
    im.count = k; im.visible = k > 0; if (k) for (const [q, w] of [[im.instanceMatrix, 16], [im.instanceColor, 3], [g.attributes.aIn, 4], [g.attributes.aRoot, 4]]) { q.clearUpdateRanges(); q.addUpdateRange(0, k * w); q.needsUpdate = true; } };
}
const UP = new THREE.Vector3(0, 1, 0);
