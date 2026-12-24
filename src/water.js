// Lakes: planar reflection broken up by ripples at four scales, Fresnel, a bed that shows through the shallows; and what lies along the
// shore: field stones, cattails and sedge, leaves the wind has pushed in.
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { MIRROR_CLIP, patch, G } from './materials.js';
import { TERR_GLSL, groundUniforms } from './ground.js';
import { TER } from './terrain.js';
import { FILM } from './level.js';
import { mulberry } from './geo.js';

// Tiling wave field: many short crested waves around one wind direction, stored as slopes
let WAVES = null;
export function waveTexture(N = 256) {
  if (WAVES) return WAVES; const rng = mulberry(611), sx = new Float32Array(N * N), sy = new Float32Array(N * N), C = new Float32Array(N), Q = new Float32Array(N); for (let i = 0; i < N; i++) { C[i] = Math.cos(i / N * 6.283185); Q[i] = Math.sin(i / N * 6.283185); }
  for (let w = 0; w < 70; w++) {
    const k = 3 + Math.pow(rng(), 1.6) * 38, a = 0.5 + (rng() + rng() + rng() - 1.5) * 1.5, kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k), kk = Math.hypot(kx, ky); if (!kk) continue; const amp = 1 / Math.pow(kk, 0.55), ph = rng() * N | 0;
    for (let y = 0; y < N; y++) for (let x = 0, p = ((ky * y + ph) % N + N) % N; x < N; x++) { const c = C[p] + 0.35 * C[(p * 2) % N]; sx[y * N + x] += amp * kx / kk * c; sy[y * N + x] += amp * ky / kk * c; p = (p + kx + N * 64) % N; }
  }
  let m = 0; for (let i = 0; i < N * N; i++) m += sx[i] * sx[i] + sy[i] * sy[i]; m = Math.sqrt(m / N / N) * 3.2; const px = new Uint8Array(N * N * 4), q = (v) => Math.max(0, Math.min(255, 127.5 + v / m * 127.5));
  for (let i = 0; i < N * N; i++) { px[i * 4] = q(sx[i]); px[i * 4 + 1] = q(sy[i]); px[i * 4 + 2] = 255; px[i * 4 + 3] = 255; }
  WAVES = new THREE.DataTexture(px, N, N); WAVES.wrapS = WAVES.wrapT = THREE.RepeatWrapping; WAVES.magFilter = THREE.LinearFilter; WAVES.minFilter = THREE.LinearMipmapLinearFilter; WAVES.generateMipmaps = true; WAVES.anisotropy = 8; WAVES.needsUpdate = true; return WAVES;
}

// g lies in the plane z = 0. hide: things not worth drawing twice (grass). bed: real depth from the terrain, else a dark basin.
export function waterSurface(g, planeY, env, { lite, chop = 1, deep = 0x101a10, bed = true, near = null, hide = [], max = 1 }) {
  const N = lite ? 512 : FILM ? 2048 : 1024, water = new Water(g, { textureWidth: N, textureHeight: N, waterNormals: waveTexture(), sunDirection: env.sunDir.clone(), sunColor: 0xfff0d8, waterColor: deep, distortionScale: 1, fog: false });
  const m = water.material; m.side = THREE.DoubleSide; m.transparent = bed; m.fog = false; groundUniforms({ uniforms: m.uniforms }); m.uniforms.uChop = { value: chop }; m.uniforms.uWind = G.wind; m.uniforms.uMaxF = { value: max };
  water.rotation.x = -Math.PI / 2; water.position.y = planeY; water.receiveShadow = false; water.userData.treatAsOpaque = true; // spares N8AO a second mirror pass
  const vs = m.vertexShader; m.vertexShader = vs.replace('#include <fog_vertex>', '').replace('#include <fog_pars_vertex>', '');
  m.fragmentShader = `
    uniform sampler2D mirrorSampler, normalSampler, uGN; uniform float time, uChop, uMaxF; uniform vec2 uWind; uniform vec3 sunColor, sunDirection, eye, waterColor;
    varying vec4 mirrorCoord, worldPosition;
    #include <common>
    #include <logdepthbuf_pars_fragment>
    ${TERR_GLSL}
    vec2 wv(vec2 p) { return texture2D(normalSampler, p).xy * 2.0 - 1.0; }
    void main() {
      #include <logdepthbuf_fragment>
      vec2 q = worldPosition.xz; vec3 toEye = eye - worldPosition.xyz; float dist = length(toEye); vec3 V = toEye / dist; if (V.y < 0.0) V.y = -V.y;
      float depth = ${bed ? 'max(worldPosition.y - terrH(vec2(q.x, -q.y)), 0.0)' : '3.0'};
      float gust = texture2D(uGN, q / 210.0 - time * uWind * 0.017).r, calm = mix(0.28, 1.15, smoothstep(0.30, 0.72, gust)) * smoothstep(0.0, 0.5, depth) * uChop;
      vec2 W = time * normalize(uWind); // ripples run with the wind, long ones faster
      vec2 s = wv(q / 47.0 - W * 0.036) * 0.030 + wv(q.yx / 17.3 - W.yx * 0.068) * 0.034 + wv(q / 5.9 - W * 0.125) * 0.040;
      if (dist < 60.0) s += wv(q.yx / 1.7 - W.yx * 0.27) * 0.030 * (1.0 - smoothstep(20.0, 60.0, dist));
      s *= calm; vec3 n = normalize(vec3(-s.x, 1.0, -s.y));
      // where the mirror ray lands: tilting towards or away from the eye stretches the image upright, sideways hardly at all
      vec2 f = -normalize(V.xz + 1e-5), r = vec2(-f.y, f.x); vec2 off = vec2(dot(s, r) * (0.10 + 1.6 * V.y), dot(s, f) * 1.5) * min(1.0, dist / 5.0);
      vec2 uv = mirrorCoord.xy / mirrorCoord.w; vec3 refl = texture2D(mirrorSampler, clamp(uv + off, 0.002, 0.998)).rgb * 0.6 + texture2D(mirrorSampler, clamp(uv + off * 1.6 + vec2(0.0006, 0.001), 0.002, 0.998)).rgb * 0.4;
      float F = min(uMaxF, 0.02 + 0.98 * pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 5.0)); F += 0.045 * smoothstep(0.25, 0.8, V.y) * mix(0.35, 1.5, smoothstep(0.32, 0.68, gust)) * min(1.0, uChop); // from above, every ripple leans some of the sky into view, more where the wind touches down
      F = mix(F, F * 0.82, smoothstep(30.0, 200.0, dist));
      float clearw = exp(-depth * (5.0 + 1.5 * V.y) / max(V.y + 0.25, 0.3)); // path through brown-green lake water
      vec3 body = waterColor * (1.0 + 1.6 * exp(-depth * 1.4)) + ${bed ? 'vec3(0.010, 0.026, 0.034) * (1.0 - exp(-depth * 0.8)) * (0.8 + 0.4 * gust)' : 'vec3(0.0)'} /* daylight that comes back up out of deep water */ + vec3(0.030, 0.024, 0.010) * exp(-depth * 2.0);
      vec3 h = normalize(V + sunDirection); float gl = pow(max(dot(n, h), 0.0), 1400.0) * 22.0 * smoothstep(0.25, 0.7, dot(refl, vec3(0.333)));
      // farther out a pixel holds many wavelets: single facets still flash, so they are looked up unfiltered
      if (dist > 25.0) { vec2 z = (textureLod(normalSampler, q / 5.9 - W * 0.125, 0.0).xy + textureLod(normalSampler, q.yx / 1.7 - W.yx * 0.27, 0.0).xy * 0.8 - 0.9) * 2.0 * 0.060 * calm; vec3 m2 = normalize(vec3(-s.x - z.x, 1.0, -s.y - z.y)); gl += pow(max(dot(m2, h), 0.0), 900.0) * 9.0 * smoothstep(25.0, 90.0, dist); }
      float a = 1.0 - (1.0 - F) * clearw; vec3 col = (refl * F + body * (1.0 - F) * (1.0 - clearw)) / max(a, 0.02) + sunColor * gl;
      gl_FragColor = vec4(col, ${bed ? 'clamp(a, 0.0, 1.0) * smoothstep(0.0, 0.015, depth)' : '1.0'});
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  m.needsUpdate = true;
  // Reflector's oblique near plane does not survive logarithmic depth, so clip explicitly during the mirror pass
  const orig = water.onBeforeRender.bind(water);
  water.onBeforeRender = (rd, s2, c) => {
    if (near && Math.hypot(c.position.x - near[0], c.position.z + near[1]) > near[2]) return;
    const vis = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; }); MIRROR_CLIP.constant = -(planeY - 0.05);
    try { orig(rd, s2, c); } finally { MIRROR_CLIP.constant = 1e6; hide.forEach((o, i) => { o.visible = vis[i]; }); }
  };
  return water;
}

// ---------------- along the shore ----------------
function stoneGeo(rng) {
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, v = new THREE.Vector3(), cuts = Array.from({ length: 9 }, () => [new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize(), 0.62 + rng() * 0.3]);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of cuts) { const k = v.dot(n) - d; if (k > 0) v.addScaledVector(n, -k * 0.85); } v.multiplyScalar(1 + 0.03 * Math.sin(v.x * 9 + v.y * 7) * Math.cos(v.z * 8)); p.setXYZ(i, v.x, v.y * 0.62, v.z); }
  g.deleteAttribute('uv'); g.deleteAttribute('normal'); const u = new THREE.BufferGeometry().copy(g); const uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) * 0.5 + p.getY(i) * 0.3; uv[i * 2 + 1] = p.getZ(i) * 0.5 + p.getY(i) * 0.4; } u.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); u.computeVertexNormals();
  { const n = u.attributes.normal; for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(n, i).multiplyScalar(0.45).addScaledVector(new THREE.Vector3().fromBufferAttribute(p, i), 0.55).normalize(); n.setXYZ(i, v.x, v.y, v.z); } } return u;
}
function reedGeo(rng, cattail) {
  const pos = [], nor = [], col = [], blade = (x, z, a, h, lean, w, c0, c1) => {
    const n = 4, dx = Math.cos(a), dz = Math.sin(a), P = (t, s) => [x + dx * lean * t * t * h - dz * s * w * (1 - t ** 3) / 2, h * (t - 0.18 * lean * t * t), z + dz * lean * t * t * h + dx * s * w * (1 - t ** 3) / 2];
    for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, q = [P(t0, -1), P(t0, 1), P(t1, 1), P(t0, -1), P(t1, 1), P(t1, -1)], tt = [t0, t0, t1, t0, t1, t1]; q.forEach((v, k) => { pos.push(...v); nor.push(dx * 0.6, 0.55, dz * 0.6); const m = 0.45 + 0.55 * tt[k]; for (let c = 0; c < 3; c++) col.push((c0[c] + (c1[c] - c0[c]) * tt[k]) * m); }); }
  };
  const green = [0.13, 0.17, 0.05], straw = [0.42, 0.32, 0.15];
  for (let i = 0; i < 26; i++) { const r = Math.sqrt(rng()) * 0.42, b = rng() * 6.283; blade(Math.cos(b) * r, Math.sin(b) * r, rng() * 6.283, (cattail ? 1.05 : 0.5) + rng() * (cattail ? 0.75 : 0.45), 0.12 + rng() * rng() * 0.9, cattail ? 0.017 : 0.009, rng() < 0.4 ? straw : green, straw); }
  if (cattail) for (let i = 0; i < 4; i++) { const r = rng() * 0.3, b = rng() * 6.283, x = Math.cos(b) * r, z = Math.sin(b) * r, h = 1.5 + rng() * 0.5; for (const [rad, y0, y1, c] of [[0.004, 0, h, [0.3, 0.24, 0.12]], [0.013, h - 0.26, h - 0.08, [0.085, 0.042, 0.02]]]) { const s = new THREE.CylinderGeometry(rad, rad, y1 - y0, 5).toNonIndexed(); s.translate(x, (y0 + y1) / 2, z); pos.push(...s.attributes.position.array); nor.push(...s.attributes.normal.array); for (let k = 0; k < s.attributes.position.count; k++) col.push(...c); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
function leafGeo() { // a dead maple leaf, slightly cupped
  const r = [1, 0.42, 0.86, 0.38, 0.7, 0.3, 0.32, 0.3, 0.7, 0.38, 0.86, 0.42], pos = []; const P = (i) => { const a = i / 12 * 6.283, q = r[i % 12]; return [Math.sin(a) * q, 0.14 * q * q, -Math.cos(a) * q]; };
  for (let i = 0; i < 12; i++) pos.push(0, 0, 0, ...P(i + 1), ...P(i)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
export function shoreline(lakes, scene, T) {
  const rng = mulberry(3371), lists = new Map(), TILE = 90, add = (k, x, y, o) => { const t = k + '|' + Math.floor(x / TILE) + ',' + Math.floor(y / TILE); (lists.get(t) || lists.set(t, []).get(t)).push({ x, y, ...o }); };
  const nz = (x, y) => 0.5 + 0.5 * Math.sin(x / 7.1 + 1.7 * Math.sin(y / 11.3)) * Math.cos(y / 8.7 + 1.3 * Math.sin(x / 13.1)), dens = T.lite ? 0.35 : 1;
  for (const a of lakes) for (const ring of [a.o, ...(a.hl || [])]) {
    const ccw = ring.reduce((m, p, i) => { const b = ring[(i + 1) % ring.length]; return m + p[0] * b[1] - b[0] * p[1]; }, 0) > 0 ? 1 : -1, side = ring === a.o ? ccw : -ccw;
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - p[0], b[1] - p[1]); if (L < 0.1) continue; const ux = (b[0] - p[0]) / L, uy = (b[1] - p[1]) / L, nx = -uy * side, ny = ux * side; // into the water
      const at = (t, d) => [p[0] + ux * t + nx * d, p[1] + uy * t + ny * d];
      for (let k = L * 4.2 * dens; k > rng(); k--) { const [x, y] = at(rng() * L, (rng() + rng() - 1.1) * 1.5); if (rng() < 0.15 + nz(x, y) * nz(x + 40, y) * 1.2) { const r = 0.035 + 0.26 * Math.pow(rng(), 3.2) + 0.05 * rng(); add('stone' + (rng() * 3 | 0), x, y, { h: TER.h(x, y) + r * 0.12, s: r, sq: 0.7 + rng() * 0.7 }); } }
      for (let k = L * 1.5 * dens; k > rng(); k--) { const [x, y] = at(rng() * L, -0.5 + rng() * 1.6), n = nz(x * 0.5 + 90, y * 0.5); if (n > 0.46 && rng() < (n - 0.42) * 2.4) add(rng() < 0.6 ? 'cat' : 'sedge', x, y, { h: TER.h(x, y) - 0.03, s: 0.8 + rng() * 0.45, sq: 1 }); }
      for (let k = L * 4.2 * dens; k > rng(); k--) { const d = 0.35 + Math.pow(rng(), 2.2) * 9, [x, y] = at(rng() * L, d); if (rng() < nz(x * 1.3 + 7, y * 1.3) * 1.1 - 0.2 && TER.h(x, y) < a.level - 0.02) add('leaf', x, y, { h: a.level + 0.006, s: 0.028 + rng() * 0.03, sq: 1 }); }
    }
  }
  const rocks = T.scan?.rock_boulder_dry, rm = new THREE.MeshStandardMaterial(rocks ? T.scan.set('rock_boulder_dry', 1, { color: 0xb9b0a2 }) : { color: 0x7d776c, roughness: 0.9 });
  const sway = patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75 }), 'sway', (sh) => { sh.uniforms.uTime = G.time; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\n { vec3 ip = instanceMatrix[3].xyz; float k = position.y * position.y * 0.05; transformed.x += k * (sin(uTime * 1.6 + ip.x * 0.6 + position.x * 3.0) + 0.4 * sin(uTime * 4.1 + ip.z)); transformed.z += k * 0.6 * cos(uTime * 1.3 + ip.z * 0.7); }'); });
  const lm = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.55 });
  const GEO = { stone0: stoneGeo(rng), stone1: stoneGeo(rng), stone2: stoneGeo(rng), cat: reedGeo(rng, true), sedge: reedGeo(rng, false), leaf: leafGeo() }, HUE = ['#a8641c', '#8c3a16', '#b98a2e', '#6d4a24', '#7a2414', '#c49a3a'];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sv = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), all = [];
  for (const [key, l] of lists) {
    const k = key.split('|')[0], stone = k.startsWith('stone'), im = new THREE.InstancedMesh(GEO[k], stone ? rm : k === 'leaf' ? lm : sway, l.length);
    l.forEach((o, i) => { q.setFromAxisAngle(up, rng() * 6.283); im.setMatrixAt(i, m4.compose(p.set(o.x, o.h, -o.y), q, sv.set(o.s, o.s * o.sq, o.s))); if (k === 'leaf') im.setColorAt(i, c.set(HUE[rng() * HUE.length | 0]).multiplyScalar(0.7 + rng() * 0.5)); else { const v = 0.72 + rng() * 0.5; im.setColorAt(i, c.setRGB(v, v * (0.95 + rng() * 0.06), v * (0.88 + rng() * 0.12))); } });
    im.castShadow = k !== 'leaf' && !T.lite; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); all.push({ im, r: k === 'leaf' ? 70 : stone ? 120 : 190 });
  }
  return { objects: all.map((o) => o.im), update(cam) { for (const { im, r } of all) { const s = im.boundingSphere; im.visible = Math.hypot(s.center.x - cam.x, s.center.y - cam.y, s.center.z - cam.z) - s.radius < r; } } };
}

