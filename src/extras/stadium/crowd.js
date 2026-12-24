// The Saturday crowd. Every seat is one person with their own build, pose, clothing colour and rhythm. Beyond a few metres they are
// impostors (one lit quad from a baked sheet, eight directions by two heights); the closest few hundred are posed meshes.
import * as THREE from 'three';
import { patch, G } from '../../materials.js';

const A = new URL('../../../assets/stadium/', import.meta.url).href;
// October in South Bend: navy, green, gold and white over plain jackets. Linear reflectances.
const COL = [[0.013, 0.025, 0.066, 38], [0.02, 0.045, 0.12, 12], [0.018, 0.105, 0.045, 27], [0.022, 0.15, 0.06, 8], [0.42, 0.28, 0.075, 4], [0.62, 0.61, 0.57, 5], [0.20, 0.20, 0.21, 3], [0.025, 0.025, 0.027, 6], [0.30, 0.25, 0.17, 1.5], [0.20, 0.02, 0.025, 0.4], [0.16, 0.10, 0.06, 1]];
const WHO = [0, 1, 2, 3, 4, 5, 7]; // the sixth look has a headscarf: present, not one in eight
const TOT = COL.reduce((s, c) => s + c[3], 0);

// The stands live: every half minute a cheer starts on one side and runs round the bowl both ways, people get up as it reaches them and clap when it has
// passed; in between small patches of a section clap along. The same sum in the shader (far) and in poseAt() (near), so nobody changes at the border.
const LIVE = `
  float fanPose(vec3 b, float pose, float ph, float t) {
    float h = fract(ph * 7.31 + b.x * .37), th = atan(b.z - 509., b.x - 438.), n = floor(t / 27.), a = n * 2.4, w = t - n * 27. - 2.6 * (1. - cos(th - a)) - h * 1.1;
    float up = smoothstep(0., 1.2, w) * (1. - smoothstep(4., 8., w)) * (.62 + .3 * sin(n * 1.7)), after = smoothstep(4., 6., w) * (1. - smoothstep(9., 13., w)), patch_ = step(.86, sin(th * 11. + floor(t / 5. + h) * 2.3) * sin(b.y * .45 + floor(t / 5. + h) * 1.7));
    if (up > h) return h < .55 * up ? 3. : max(pose, 2.); if (after * .5 > h) return 1.; if (patch_ > .5 && h < .55) return pose > 1.5 ? 3. : 1.;
    if (pose < .5) return step(.965, sin(t * .31 + ph * 18.85 + b.x * .05)); if (pose > 1.5 && pose < 2.5) return pose + step(.95, sin(t * .4 + ph * 31.4)); return pose; }`;
const fr = (v) => v - Math.floor(v), ss = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
export function poseAt(p, t) {
  const h = fr(p.ph * 7.31 + p.x * 0.37), th = Math.atan2(p.z - 509, p.x - 438), n = Math.floor(t / 27), w = t - n * 27 - 2.6 * (1 - Math.cos(th - n * 2.4)) - h * 1.1, k = Math.floor(t / 5 + h);
  const up = ss(0, 1.2, w) * (1 - ss(4, 8, w)) * (0.62 + 0.3 * Math.sin(n * 1.7)), after = ss(4, 6, w) * (1 - ss(9, 13, w)); if (up > h) return h < 0.55 * up ? 3 : Math.max(p.pose, 2); if (after * 0.5 > h) return 1; if (Math.sin(th * 11 + k * 2.3) * Math.sin(p.y * 0.45 + k * 1.7) >= 0.86 && h < 0.55) return p.pose > 1.5 ? 3 : 1;
  if (p.pose < 0.5) return Math.sin(t * 0.31 + p.ph * 18.85 + p.x * 0.05) >= 0.965 ? 1 : 0; if (p.pose === 2) return Math.sin(t * 0.4 + p.ph * 31.4) >= 0.95 ? 3 : 2; return p.pose;
}
const TINT = `
  vec3 dress(vec3 c, float mask, vec4 tint, float gain) { float l = dot(c, vec3(.3, .6, .1)); vec3 d = tint.rgb * clamp(.45 + .55 * l / max(gain, .02), .35, 1.7); return mix(c, d, mask * tint.a); }`;

export async function makeCrowd(ctx, seats, { lite, quality, keep = 1 }) {
  const { scene, renderer } = ctx, dir = lite ? A + '512/' : A, tl = new THREE.TextureLoader();
  const tex = async (f, srgb) => { const t = await tl.loadAsync(dir + f); t.flipY = false; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
  const J = await (await fetch(A + 'fans.json')).json(), [col, nrm] = await Promise.all([tex('imp_col.webp', true), tex('imp_nrm.webp', false)]);
  const meshy = !lite && quality !== 'low', [sheet, bin] = meshy ? await Promise.all([tex('fans.webp', true), fetch(A + 'fans.bin').then((r) => r.arrayBuffer())]) : [];
  let s = 4711; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // ---- people
  const H = (a, b, n) => { const v = Math.sin(a * 127.1 + b * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); }, pick = (r) => { let k = r * TOT, c = 0; while ((k -= COL[c][3]) > 0) c++; return Math.min(c, COL.length - 1); };
  const P = []; for (const q of seats) { // friends and families sit together and dress alike; some groups are late, and each block has its own share of gold, green or plain coats
    const a = Math.floor(q[4] * 34), b = Math.floor(q[1] / 1.25), A2 = Math.floor(q[4] * 7 + 0.3), late = !q[7] && !q[8] ? (H(a, b, 1) < 0.02 ? 0.35 : H(A2, Math.floor(q[1] / 5), 2) < 0.12 ? 0.93 : 0.985) : q[7] || 0.945; if (rnd() > late * keep) continue;
    const g = rnd(), c = g < 0.34 ? pick(H(a, b, 3)) : g < 0.74 ? pick(H(A2, Math.floor(q[1] / 5), 4)) : pick(rnd()); const [t, tier] = [q[4], q[5]], student = q[6] >= 0 && tier === 0 && t > 1.72 && t < 2.5, r = rnd();
    const pose = q[6] < 0 ? 2 : student ? (r < 0.62 ? 2 : r < 0.9 ? 3 : 1) : r < 0.66 ? 0 : r < 0.76 ? 1 : r < 0.93 ? 2 : 3;
    const own = rnd() < 0.07 && !q[8] ? 0 : 1, v = 0.75 + rnd() * 0.5, C = q[8] || COL[c]; // some keep the clothes of the scan
    P.push({ x: q[0] + (rnd() - 0.5) * 0.1, y: q[1], z: q[2] + (rnd() - 0.5) * 0.1, yaw: q[3] + (rnd() - 0.5) * 0.5, a: rnd() < 0.985 ? WHO[(rnd() * 7) | 0] : 6, pose, ph: rnd(), sc: 0.93 + rnd() * 0.13, tint: [C[0] * v, C[1] * v, C[2] * v, own], t }); }
  // ---- impostors, eight sectors
  const U = { uNearP: { value: new THREE.Vector3(1e9, 0, 0) }, uNearR: { value: 0 }, uNrm: { value: nrm }, uGain: { value: J.gain }, uTime: G.time };
  const imp = new THREE.MeshStandardMaterial({ map: col, roughness: 0.9, envMapIntensity: 0.8, side: THREE.DoubleSide });
  imp.defines = { ...imp.defines, USE_UV: '' };
  patch(imp, 'fanImp', (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; uniform vec3 uNearP; uniform float uNearR, uTime; uniform float uGain[8];
      varying vec4 vTint; varying vec3 vR, vU, vD; varying vec2 vCell; varying float vH, vGain;${LIVE}`)
      .replace('#include <begin_vertex>', `
        float ph = iB.z * 6.2832; vec3 base = iA.xyz, d = cameraPosition - base - vec3(0., .9, 0.); if (isOrthographic) d = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); float dl = length(d); d /= dl;
        float cy = cos(iA.w), sy = sin(iA.w), az = atan(d.x * cy - d.z * sy, -(d.x * sy + d.z * cy)), yi = mod(floor(az / .7853982 + .5), 8.), el = step(.34, d.y);
        float pose = fanPose(base, iB.y, iB.z, uTime);
        float cell = iB.x * 64. + pose * 16. + el * 8. + yi; vCell = vec2(mod(cell, 32.), floor(cell / 32.));
        vec3 dh = normalize(vec3(d.x, 0., d.z)); vR = vec3(dh.z, 0., -dh.x); vD = el > .5 ? normalize(dh + vec3(0., .877, 0.)) : dh; vU = cross(vD, vR);
        float big = uNearR > 0. && distance(base + vec3(0., .9, 0.), uNearP) < uNearR ? 0. : iB.w, hgt = position.y + .5;
        float beat = sin(uTime * (1.4 + iB.z) + ph), sw = beat * .022 * hgt + (pose > 2.5 || (pose > .5 && pose < 1.5) ? sin(uTime * 7. + ph) * .02 * hgt : 0.);
        vec3 transformed = base + vec3(0., 1.07 * big, 0.) + (vR * (position.x * 1.12 + sw) + vU * position.y * 2.24) * big + vD * .16 + vec3(0., pose > 2.5 ? abs(sin(uTime * 3.2 + ph)) * .05 : 0., 0.);
        vTint = iC; vH = hgt; vGain = uGain[int(iB.x + .5)];`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n vUv = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uNrm; varying vec4 vTint; varying vec3 vR, vU, vD; varying vec2 vCell; varying float vH, vGain; ${TINT}`)
      .replace('#include <map_fragment>', `
        vec2 cu = clamp(vUv, .012, .988), px = cu * vec2(64., 128.), gx = dFdx(vUv) * vec2(1. / 32., 1. / 16.), gy = dFdy(vUv) * vec2(1. / 32., 1. / 16.), at = (vCell + vec2(cu.x, 1. - cu.y)) / vec2(32., 16.); gx.y = -gx.y; gy.y = -gy.y;
        float lod = max(0., .5 * log2(max(dot(gx, gx), dot(gy, gy)) * 2048. * 2048.)), lk = exp2(min(0., 3.2 - lod)); // stop the mip chain before cells run into each other
        vec4 tc = textureGrad(map, at, gx * lk, gy * lk); if (tc.a * (1. + .22 * min(lod, 3.5)) < .5) discard;
        float far = smoothstep(.9, 3.6, lod); vec3 nt = textureGrad(uNrm, at, gx * lk, gy * lk).rgb; diffuseColor.rgb = dress(tc.rgb, smoothstep(.3, .6, nt.b), vTint, vGain) * mix(mix(.42, .7, far), 1., smoothstep(.12, .52, vH));
        float fl = dot(diffuseColor.rgb, vec3(.3, .6, .1)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (fl + .024) / (fl + .014) / (1. + 1.1 * fl) + .012, far); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.088, .092, .078), .27 * far); // a few pixels hold clothes, skin, hair and the gaps between: what is left is mostly their mean`)
      .replace('#include <normal_fragment_maps>', 'vec2 nn = (nt.xy * 2. - 1.) * (1. - .7 * far); normal = normalize((viewMatrix * vec4(vR * nn.x + vU * nn.y + vD * sqrt(max(.05, 1. - dot(nn, nn))), 0.)).xyz);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse *= 1. + 1. * far; reflectedLight.directDiffuse *= 1. - .3 * far;') // seen from afar the upturned heads, shoulders and laps take the whole sky, which one upright card does not; low sun reaches less of them, neighbours stand in it;
  });
  const group = new THREE.Group(); group.name = 'stadium-crowd';
  const quad = new THREE.PlaneGeometry(1, 1);
  for (let k = 0; k < 8; k++) { const l = P.filter((p) => Math.floor(((p.t / (Math.PI * 2)) % 1 + 1) % 1 * 8) === k); if (!l.length) continue;
    const g = new THREE.InstancedBufferGeometry(); for (const n of ['position', 'normal', 'uv']) g.setAttribute(n, quad.attributes[n]); g.setIndex(quad.index); g.instanceCount = l.length;
    const a = new Float32Array(l.length * 4), b = new Float32Array(l.length * 4), c = new Float32Array(l.length * 4), bb = new THREE.Box3(), v = new THREE.Vector3();
    l.forEach((p, i) => { a.set([p.x, p.y, p.z, p.yaw], i * 4); b.set([p.a, p.pose, p.ph, p.sc], i * 4); c.set(p.tint, i * 4); bb.expandByPoint(v.set(p.x, p.y + 1, p.z)); });
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(c, 4)); g.boundingBox = bb.expandByScalar(1.5); g.boundingSphere = bb.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(g, imp); m.receiveShadow = true; m.castShadow = false; group.add(m); }
  // ---- posed meshes around the camera
  let near = null;
  if (meshy) {
    const HI = quality === 'ultra' ? 140 : 70, LO = quality === 'ultra' ? 620 : 300, R = quality === 'ultra' ? 22 : 14;
    const mat = new THREE.MeshStandardMaterial({ map: sheet, roughness: 0.85, envMapIntensity: 0.6, side: THREE.DoubleSide });
    patch(mat, 'fanNear', (sh) => {
      sh.uniforms.uGain = U.uGain; sh.uniforms.uTime = U.uTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n attribute vec2 aMask; attribute vec4 iTint; attribute vec2 iPh; uniform float uTime; uniform float uGain[8]; varying vec4 vTint; varying vec2 vMask; varying float vGain, vH;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vMask = aMask; vTint = iTint; vGain = uGain[int(iPh.y + .5)]; vH = position.y; float ph = iPh.x * 6.2832, hk = smoothstep(.5, 1.6, position.y); // breathing and weight shifts
          transformed.x += sin(uTime * (1.4 + iPh.x) + ph) * .022 * hk; transformed.z += sin(uTime * .9 + ph * 2.) * .014 * hk;
          transformed.y += sin(uTime * 1.6 + ph) * .004 * hk;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n varying vec4 vTint; varying vec2 vMask; varying float vGain, vH; ${TINT}`)
        .replace('#include <map_fragment>', `vec4 tc = texture2D(map, vMapUv); if (vMask.y > .5 && tc.a < .42) discard;
          float skin = step(.04, tc.r) * smoothstep(.29, .37, (tc.r - tc.g) / max(tc.r, .01)) * step(vMask.x, .8); diffuseColor.rgb = dress(tc.rgb, smoothstep(.35, .5, vMask.x) * (1. - skin), vTint, vGain) * mix(.55, 1., smoothstep(0., .6, vH));`);
    });
    const dv = bin, pool = [], cap = (l) => (l ? 90 : 40);
    J.meshes.forEach((h, k) => {
      const lod = k >= 32 ? 1 : 0, g = new THREE.BufferGeometry(), pi = new Int16Array(dv, h.p, h.n * 4), ni = new Int8Array(dv, h.nr, h.n * 4), ui = new Uint16Array(dv, h.uv, h.n * 2), p = new Float32Array(h.n * 3), m = new Uint8Array(h.n * 2), n = new Int8Array(h.n * 4);
      for (let i = 0; i < h.n; i++) { for (let q = 0; q < 3; q++) { p[i * 3 + q] = pi[i * 4 + q] / 1000; n[i * 4 + q] = ni[i * 4 + q]; } m[i * 2] = Math.min(255, pi[i * 4 + 3] * 0.255); m[i * 2 + 1] = ni[i * 4 + 3] > 60 ? 255 : 0; }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(ui, 2, true)); g.setAttribute('aMask', new THREE.BufferAttribute(m, 2, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(dv, h.ix, h.i), 1));
      const c = cap(lod); g.setAttribute('iTint', new THREE.InstancedBufferAttribute(new Float32Array(c * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('iPh', new THREE.InstancedBufferAttribute(new Float32Array(c * 2), 2).setUsage(THREE.DynamicDrawUsage));
      const im = new THREE.InstancedMesh(g, mat, c); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.visible = false; im.frustumCulled = false; im.receiveShadow = true; im.castShadow = lod === 0; group.add(im); pool.push(im);
    });
    const cell = 6, grid = new Map(), key = (x, z) => Math.floor(x / cell) * 4096 + Math.floor(z / cell); for (const p of P) { const k = key(p.x, p.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p); }
    const last = new THREE.Vector3(1e9, 0, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), T = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), list = [];
    let then = -1; near = (cam) => {
      const now = G.time.value; if (last.distanceToSquared(cam) < 0.8 && Math.abs(now - then) < 0.2) return; last.copy(cam); then = now; list.length = 0;
      for (let x = cam.x - R; x < cam.x + R + cell; x += cell) for (let z = cam.z - R; z < cam.z + R + cell; z += cell) { const g = grid.get(key(x, z)); if (g) for (const p of g) { p.d = Math.hypot(p.x - cam.x, p.y + 0.9 - cam.y, p.z - cam.z); if (p.d < R) list.push(p); } }
      list.sort((a, b) => a.d - b.d); for (const m of pool) m.count = 0; let r = R, i = 0;
      for (; i < list.length; i++) { const p = list[i], lod = i < HI ? 0 : 1, pose = poseAt(p, now); if (i >= HI + LO) break; let m = pool[lod * 32 + p.a * 4 + pose]; if (m.count >= m.instanceMatrix.count) { if (lod) break; m = pool[32 + p.a * 4 + pose]; if (m.count >= m.instanceMatrix.count) break; }
        const k = m.count++; M.compose(T.set(p.x, p.y, p.z), Q.setFromAxisAngle(Y, p.yaw), S.setScalar(p.sc)); m.setMatrixAt(k, M); m.geometry.attributes.iTint.array.set(p.tint, k * 4); const f = m.geometry.attributes.iPh.array; f[k * 2] = p.ph; f[k * 2 + 1] = p.a; }
      if (i < list.length) r = list[i].d;
      for (const m of pool) { m.visible = m.count > 0; if (m.visible) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.iTint.needsUpdate = true; m.geometry.attributes.iPh.needsUpdate = true; } }
      U.uNearP.value.copy(cam); U.uNearR.value = r;
    };
  }
  scene.add(group);
  return { group, count: P.length, update(dt, cam) { const dx = cam.x - 438, dz = cam.z - 509, d = dx * dx + dz * dz; group.visible = d < (lite ? 700 * 700 : 1600 * 1600); if (near && d < 200 * 200) near(cam); } };
}
