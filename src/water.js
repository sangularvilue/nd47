// Lakes: planar reflection broken up by ripples at four scales, Fresnel, a bed that shows through the shallows.
// What stands and lies along the shore: lakeshore.js
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { MIRROR_CLIP, G } from './materials.js';
import { TERR_GLSL, groundUniforms } from './ground.js';
import { TER } from './terrain.js';
import { FILM } from './level.js';
import { mulberry } from './geo.js';
import { MIRRORED } from './lakeshore.js';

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
export function waterSurface(g, planeY, env, { lite, chop = 1, deep = 0x101a10, bed = true, near = null, hide = [], max = 1, rings = null }) {
  const N = lite ? 512 : FILM ? 2048 : 1024, water = new Water(g, { textureWidth: N, textureHeight: N, waterNormals: waveTexture(), sunDirection: env.sunDir.clone(), sunColor: 0xfff0d8, waterColor: deep, distortionScale: 1, fog: false });
  const m = water.material; m.side = THREE.DoubleSide; m.transparent = bed; m.fog = false; groundUniforms({ uniforms: m.uniforms }); m.uniforms.uChop = { value: chop }; m.uniforms.uWind = G.wind; m.uniforms.uMaxF = { value: max }; if (rings) m.uniforms.uDrop = { value: rings.map((p) => new THREE.Vector2(p[0], p[1])) }; // rings: places in plan where water falls in
  water.rotation.x = -Math.PI / 2; water.position.y = planeY; water.receiveShadow = false; water.userData.treatAsOpaque = true; // spares N8AO a second mirror pass
  const vs = m.vertexShader; m.vertexShader = vs.replace('#include <fog_vertex>', '').replace('#include <fog_pars_vertex>', '');
  m.fragmentShader = `
    uniform sampler2D mirrorSampler, normalSampler, uGN; uniform float time, uChop, uMaxF; uniform vec2 uWind; uniform vec3 sunColor, sunDirection, eye, waterColor;${rings ? ` uniform vec2 uDrop[${rings.length}];` : ''}
    varying vec4 mirrorCoord, worldPosition;
    #include <common>
    #include <logdepthbuf_pars_fragment>
    ${TERR_GLSL}
    vec2 wv(vec2 p) { return texture2D(normalSampler, p).xy * 2.0 - 1.0; }
    void main() {
      #include <logdepthbuf_fragment>
      vec2 q = worldPosition.xz; vec3 toEye = eye - worldPosition.xyz; float dist = length(toEye); vec3 V = toEye / dist; if (V.y < 0.0) V.y = -V.y;
      float depth = ${bed ? 'max(worldPosition.y - terrH(vec2(q.x, -q.y)), 0.0)' : '3.0'};
      float gust = texture2D(uGN, q / 210.0 - time * uWind * 0.017).r, calm = mix(0.28, 1.15, smoothstep(0.30, 0.72, gust)) * (0.55 * smoothstep(0.0, 0.03, depth) + 0.45 * smoothstep(0.1, 0.6, depth)) * (1.0 + 0.9 * exp(-depth * 6.0)) * uChop; // small waves run up to the very edge and are steepest there
      vec2 W = time * normalize(uWind); // ripples run with the wind, long ones faster
      vec2 s = wv(q / 47.0 - W * 0.036) * 0.030 + wv(q.yx / 17.3 - W.yx * 0.068) * 0.034 + wv(q / 5.9 - W * 0.125) * 0.040;
      if (dist < 60.0) s += wv(q.yx / 1.7 - W.yx * 0.27) * 0.030 * (1.0 - smoothstep(20.0, 60.0, dist));
${rings ? `      { vec2 pl = vec2(q.x, -q.y); for (int i = 0; i < ${rings.length}; i++) { vec2 e = pl - uDrop[i]; float l = length(e); if (l > 9.0) continue; vec2 u = e / max(l, 0.1); u.y = -u.y; float a = exp(-l * 0.36) * smoothstep(0.1, 0.5, l), w = wv(q / 2.3).x; s += u * (sin(l * 15.0 - time * 5.0 + w * 2.0) * 0.6 + sin(l * 26.0 - time * 7.5 + w * 4.0) * 0.4) * a * 0.24 * (1.0 - smoothstep(25.0, 70.0, dist)); } }
` : ''}      s *= calm; vec3 n = normalize(vec3(-s.x, 1.0, -s.y));
      // where the mirror ray lands: tilting towards or away from the eye stretches the image upright, sideways hardly at all
      vec2 f = -normalize(V.xz + 1e-5), r = vec2(-f.y, f.x); vec2 off = vec2(dot(s, r) * (0.10 + 1.6 * V.y), dot(s, f) * 1.5) * min(1.0, dist / 5.0);
      vec2 uv = mirrorCoord.xy / mirrorCoord.w; vec3 refl = texture2D(mirrorSampler, clamp(uv + off, 0.002, 0.998)).rgb * 0.6 + texture2D(mirrorSampler, clamp(uv + off * 1.6 + vec2(0.0006, 0.001), 0.002, 0.998)).rgb * 0.4;
      float F = min(uMaxF, 0.02 + 0.98 * pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 5.0)); F += 0.045 * smoothstep(0.25, 0.8, V.y) * mix(0.35, 1.5, smoothstep(0.32, 0.68, gust)) * min(1.0, uChop); // from above, every ripple leans some of the sky into view, more where the wind touches down
      F = mix(F, F * 0.82, smoothstep(30.0, 200.0, dist));
      float clearw = exp(-depth * (3.6 + 1.5 * V.y) / max(V.y + 0.25, 0.3)); // path through brown-green lake water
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
    if (s2.userData.still || near && Math.hypot(c.position.x - near[0], c.position.z + near[1]) > near[2]) return;
    const back = MIRRORED.begin(c.position, hide); MIRROR_CLIP.constant = -(planeY - 0.05);
    try { orig(rd, s2, c); } finally { MIRROR_CLIP.constant = 1e6; back(); }
  };
  return water;
}
