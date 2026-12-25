// Skin, eyes, teeth, tears: the materials of the rigged face (three.js). Light inside the skin is part of the direct light, so any light or shadow of the scene works with it.
import * as THREE from 'three';
import { throughFilm } from './film.js';
const NOISE = `float hN(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hN(i), hN(i + vec2(1, 0)), f.x), mix(hN(i + vec2(0, 1)), hN(i + vec2(1, 1)), f.x), f.y); }
float pore(vec2 p) { vec2 i = floor(p), f = fract(p); float d = 9.0; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), o = vec2(hN(i + g), hN(i + g + 17.3)); d = min(d, length(g + o - f)); } return d; }`;
const DIFF = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );';
const swap = (s, a, b) => { if (!s.includes(a)) console.warn('face material: not found', a.slice(0, 50)); return s.replace(a, b); };
// light runs along hair, not across it: a soft band where the strands (lying away from the crown) face half way between sun and eye. GATE 0..1, DENS strand noise
export const HAIRSHINE = `
#if NUM_DIR_LIGHTS > 0
{ vec3 hv = normalize(vViewPosition), hn = normalize(normal), ht = normalize(vHd - hn * dot(hn, vHd) + 1e-5), hl = directionalLights[0].direction, hh_ = normalize(hl + hv); float a_ = dot(ht, hh_), sn = sqrt(max(0.0, 1.0 - a_ * a_)), lit = clamp(dot(reflectedLight.directDiffuse, vec3(1.0)) / max(dot(diffuseColor.rgb * directionalLights[0].color, vec3(1.0)) * RECIPROCAL_PI, 1e-5), 0.0, 1.0), sp = (0.036 * pow(sn, 110.0) + 0.010 * pow(sn, 18.0)) * DENS * lit * GATE; vec3 tint = diffuseColor.rgb / max(max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), 1e-3); reflectedLight.directSpecular += directionalLights[0].color * sp * mix(vec3(1.0), tint, 0.75); }
#endif`;
export function skinMaterial(maps, shared) {
  const m = new THREE.MeshPhysicalMaterial({ map: maps.color, normalMap: maps.normal || null, normalScale: new THREE.Vector2(maps.bump ?? 0.8, maps.bump ?? 0.8), roughness: 0.5, specularIntensity: 0.9, ior: 1.4 }); m.userData.shared = shared;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, { tMask: { value: maps.mask }, uFaceTile: { value: maps.tile ?? 0 } });
    sh.vertexShader = swap(swap(sh.vertexShader, '#include <common>', '#include <common>\nattribute vec4 aFace; varying vec4 vF; varying vec3 vHd;'), '#include <begin_vertex>', '#include <begin_vertex>\nvF = aFace; vHd = normalMatrix * (position - vec3(0.0, 0.085, -0.105));');
    let f = swap(sh.fragmentShader, '#include <common>', `#include <common>\nvarying vec4 vF; varying vec3 vHd; uniform sampler2D tMask, tWr; uniform vec4 uWL, uWR; uniform float uDark, uMouth, uFaceTile, uFill; float wrH; uniform vec3 uFlesh; vec4 fM; float fLip, fHair; \n${NOISE}`);
    f = swap(f, '#include <map_fragment>', `#include <map_fragment>
      wrH = 0.0; if (uFaceTile > 0.5) wrH = dot(texture2D(tWr, vMapUv) - 0.549, mix(uWR, uWL, smoothstep(0.48, 0.52, vMapUv.x))); diffuseColor.rgb *= 1.0 + clamp(wrH, -0.5, 0.0) * vec3(0.55, 0.8, 0.9);
      diffuseColor.rgb *= mix(vec3(0.16, 0.08, 0.07), vec3(1.0), smoothstep(0.02, 0.07, vF.x)); fM = texture2D(tMask, vMapUv); float inn = vF.y; fHair = fM.b * (1.0 - inn); fLip = fM.g * (1.0 - inn);
      vec3 wet = uFlesh * mix(1.0, 0.75, vN(vMapUv * 300.0)); diffuseColor.rgb = mix(diffuseColor.rgb, wet, smoothstep(0.35, 0.9, inn)); diffuseColor.rgb *= mix(1.0, mix(0.10, 0.42, uMouth), smoothstep(0.55, 1.0, inn));`);
    f = swap(f, '#include <roughnessmap_fragment>', `float mott = vN(vMapUv * 90.0), po = pore(vMapUv * 420.0), oil = vF.w; // forehead, nose and lids carry more oil
      float roughnessFactor = mix(0.54, 0.33, oil) + 0.12 * (mott - 0.5) + 0.06 * (1.0 - smoothstep(0.0, 0.34, po)); roughnessFactor = mix(roughnessFactor, 0.36, fLip); roughnessFactor = mix(roughnessFactor, 0.62, fHair); roughnessFactor = mix(roughnessFactor, 0.22, smoothstep(0.4, 0.9, vF.y));`);
    f = swap(f, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float dist = length(vViewPosition), k = (1.0 - smoothstep(1.1, 2.3, dist)) * (1.0 - vF.y) * (1.0 - fHair); { vec2 u = vMapUv * 420.0; float h = smoothstep(0.0, 0.42, po) + 0.35 * vN(vMapUv * 900.0); vec2 dH = vec2(dFdx(h), dFdy(h)) * 0.000085 * k * (1.0 - 0.75 * fLip) + vec2(dFdx(wrH), dFdy(wrH)) * 0.0011; vec3 sX = dFdx(-vViewPosition), sY = dFdy(-vViewPosition), R1 = cross(sY, normal), R2 = cross(normal, sX); float det = dot(sX, R1); vec3 g = sign(det) * (dH.x * R1 + dH.y * R2); normal = normalize(max(abs(det), 1e-12) * normal - g); } }`);
    f = swap(f, '#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(DIFF, `{ // each colour travels a different way inside the skin: red furthest past the edge of the light, and into the edge of a shadow
        float nl = dot(geometryNormal, directLight.direction), ng = dot(normalize(mix(geometryNormal, vNormal * (gl_FrontFacing ? 1.0 : -1.0), 0.6)), directLight.direction); vec3 wr = mix(vec3(0.20, 0.085, 0.045), vec3(0.13, 0.075, 0.045), uDark) * (1.0 - fHair) + 0.004, nn = vec3(ng, mix(ng, nl, 0.5), mix(ng, nl, 0.75)), p = 0.5 * (nn + sqrt(nn * nn + wr * wr)) * smoothstep(-2.2 * wr, -0.2 * wr, nn); // only at the edge of the light, 1 to 2 cm on a face; the lit side stays plain
        vec3 sun = directLight.color; float top = 1e-4;
        #if NUM_DIR_LIGHTS > 0
        top = max(max(directionalLights[0].color.r, directionalLights[0].color.g), top);
        #endif
        float s = clamp(max(sun.r, sun.g) / top, 0.0, 1.0); vec3 bleed = mix(vec3(1.0), vec3(1.0 + 0.55 * s * (1.0 - s), 1.0, 1.0 - 0.20 * s * (1.0 - s)), step(0.002, s) * (1.0 - fHair));
        reflectedLight.directDiffuse += PI * 0.0 + p * sun * bleed * BRDF_Lambert(material.diffuseColor);
        float back = clamp(-ng * 0.7 + 0.2, 0.0, 1.0) * vF.z; reflectedLight.directDiffuse += sun * sqrt(material.diffuseColor) * vec3(0.55, 0.09, 0.03) * back * 0.10; }`));
    f = swap(f, '#include <lights_fragment_end>', `#include <lights_fragment_end>
      { reflectedLight.indirectDiffuse *= 1.0 + uFill * (0.55 + 1.15 * uDark) * (1.0 - fHair) + 0.7 * fHair; reflectedLight.indirectSpecular *= 1.0 + 0.5 * uFill * uDark; /* people light a face too; for a hard outdoor grade */ float ao = vF.x; vec3 c = pow(vec3(ao), vec3(0.72, 1.0, 1.08)); reflectedLight.indirectDiffuse *= c; float nv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); reflectedLight.indirectSpecular *= clamp(pow(abs(nv + ao), 2.0) - 1.0 + ao, 0.0, 1.0) * mix(1.0, 0.45, fHair); reflectedLight.directSpecular *= smoothstep(0.1, 0.55, ao) * mix(1.0, 0.5, fHair);
        float fuzz = pow(abs(1.0 - nv), 4.0) * (1.0 - fHair) * (1.0 - fLip) * (1.0 - vF.y); reflectedLight.indirectDiffuse += fuzz * 0.10 * reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(0.05)) * ao; }` + HAIRSHINE.replace('GATE', 'fHair * fM.a').replace('DENS', '(0.2 + 1.7 * vN(vMapUv * vec2(520.0, 60.0)))'));
    sh.fragmentShader = f; throughFilm(sh);
  }; m.userData.key = 'faceskin3'; m.customProgramCacheKey = () => m.userData.key; return m;
}
// eyeball: one sphere with a cornea; iris, white and veins are drawn, the iris lies behind the cornea
export function eyeMaterial(iris, rim) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.06, ior: 1.376, specularIntensity: 1 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uIris: { value: new THREE.Color(...iris.color) }, uIris2: { value: new THREE.Color(...(iris.inner || iris.color)) }, uPupil: iris.pupil, uRim: rim, uWarm: { value: iris.warm ?? 0.3 } });
    sh.vertexShader = swap(swap(sh.vertexShader, '#include <common>', '#include <common>\nattribute vec3 aBall; varying vec3 vB, vHead, vVo; uniform mat3 uGazeInv;'), '#include <begin_vertex>', '#include <begin_vertex>\nvB = aBall; vHead = mat3(matrix_eye) * position; vVo = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz - position;').replace('uniform mat3 uGazeInv;', 'uniform mat4 matrix_eye;');
    sh.uniforms.matrix_eye = { value: rim.matrix };
    let f = swap(sh.fragmentShader, '#include <common>', `#include <common>\nvarying vec3 vB, vHead, vVo; uniform vec3 uIris, uIris2; uniform float uPupil, uRim[6], uWarm; float eA; ${NOISE}`);
    f = swap(f, '#include <map_fragment>', `
      vec3 V0 = normalize(vVo), b = normalize(vB); float R = 0.0148, rI = 0.0059; // look through the cornea on to the flat iris
      vec3 rf = refract(-V0, b, 1.0 / 1.336); vec3 p = vB; float inI = smoothstep(0.0068, 0.0060, length(vB.xy)) * step(0.0, vB.z); float t = (R * 0.905 - p.z) / min(rf.z, -0.25); vec2 q = mix(p.xy, p.xy + rf.xy * max(t, 0.0), inI); float r = length(q), a = atan(q.y, q.x), k = r / rI, pu = uPupil;
      float fib = vN(vec2(a * 26.0, k * 3.5)) * 0.55 + vN(vec2(a * 61.0 + 4.0, k * 5.0)) * 0.45, ruf = vN(vec2(a * 9.0 + 2.0, 1.0)); fib *= 1.0; float col = smoothstep(pu + 0.06, pu + 0.17 + 0.12 * ruf, k);
      vec3 ir = mix(uIris2, uIris, col) * (0.45 + 1.0 * fib * fib + 0.35 * fib); ir *= 1.0 - 0.72 * smoothstep(0.80, 1.0, k); ir *= 0.75 + 0.5 * smoothstep(0.1, -0.9, dot(normalize(q + 1e-6), vec2(0.0, 1.0))) * (1.0 - smoothstep(0.7, 1.0, k)); ir = mix(vec3(0.004), ir, smoothstep(pu - 0.035, pu + 0.035, k));
      float si = atan(length(vB.xy), vB.z); vec2 vv = vB.xy / 0.0148; float ve = pow(1.0 - abs(vN(vv * 11.0 + 3.0 * vN(vv * 5.0)) * 2.0 - 1.0), 14.0) + 0.6 * pow(1.0 - abs(vN(vv * 23.0 + 9.0) * 2.0 - 1.0), 12.0); float side = smoothstep(0.45, 1.05, si);
      vec3 wh = mix(vec3(0.71, 0.665, 0.625), vec3(0.62, 0.43, 0.37), side * (0.45 + 0.35 * uWarm)); wh = mix(wh, vec3(0.62, 0.20, 0.15), clamp(ve, 0.0, 1.0) * 0.30 * smoothstep(0.42, 0.9, si)); wh *= mix(vec3(0.62, 0.66, 0.74), vec3(1.0), smoothstep(0.0058, 0.0070, length(vB.xy))); wh *= 1.0 + 0.24 * uWarm;
      eA = smoothstep(1.03, 0.93, k) * step(0.0, vB.z); diffuseColor.rgb = mix(wh, ir, eA);
      // the lids shade the ball
      vec3 h = vHead; float s = clamp((h.x - uRim[2]) / (uRim[3] - uRim[2]), 0.0, 1.0), arc = pow(max(4.0 * s * (1.0 - s), 0.0), 0.6), corner = mix(uRim[4], uRim[5], s), up = mix(corner, uRim[0], arc), lo = mix(corner, uRim[1], arc), hh = max(uRim[0] - uRim[1], 0.001); float dU = up - h.y, dL = h.y - lo, dC = min(s, 1.0 - s) * (uRim[3] - uRim[2]);
      float occ = smoothstep(-0.0008, 0.0042, dU) * mix(0.62, 1.0, smoothstep(-0.0005, 0.0016, dL)) * mix(0.55, 1.0, smoothstep(0.0, 0.0045, abs(dC))); occ = mix(0.20 + 0.16 * uWarm, 1.0, occ); diffuseColor.rgb *= mix(vec3(1.0), pow(vec3(occ), vec3(0.8, 1.0, 1.05)), 0.9);`);
    f = swap(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.24 + 0.12 * vN(vv * 40.0), 0.085, smoothstep(0.0072, 0.0060, length(vB.xy)) * step(0.0, vB.z));');
    f = swap(f, '#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.indirectSpecular *= occ * smoothstep(0.0006, 0.0030, dU) * 0.5; reflectedLight.directSpecular *= smoothstep(0.0003, 0.0014, dU) * 0.65; reflectedLight.directDiffuse *= mix(1.0, 0.75, 1.0 - occ); { vec3 vv_ = normalize(vViewPosition), rr = reflect(-vv_, normalize(normal)); float win = smoothstep(0.955, 0.985, dot(rr, normalize(vec3(-0.30, 0.50, 0.80)))); reflectedLight.indirectSpecular += win * (0.6 + 0.8 * uWarm) * smoothstep(0.0003, 0.0014, dU) * reflectedLight.indirectDiffuse.g / max(diffuseColor.g, 0.05); } /* a window of sky in every eye */`);
    sh.fragmentShader = f; throughFilm(sh);
  }; m.userData.key = 'faceeye2'; m.customProgramCacheKey = () => m.userData.key; return m;
}
// gums, tongue, teeth: colour by place, darkness by the width of the mouth
export function mouthMaterial(kind, shared) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: kind === 'teeth' ? 0.24 : 0.34, ior: 1.45 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared); sh.vertexShader = swap(swap(sh.vertexShader, '#include <common>', '#include <common>\nattribute vec4 aFace; attribute vec4 aRest; varying vec4 vF, vR;'), '#include <begin_vertex>', '#include <begin_vertex>\nvF = aFace; vR = aRest;');
    sh.fragmentShader = swap(swap(sh.fragmentShader, '#include <common>', `#include <common>\nvarying vec4 vF, vR; uniform float uMouth, uTeeth; uniform vec3 uFlesh; ${NOISE}`), '#include <map_fragment>', kind === 'teeth'
      ? 'float n = vN(vR.xy * 900.0), side = smoothstep(0.006, 0.026, abs(vR.x)); vec3 c = mix(vec3(0.58, 0.47, 0.34), vec3(0.68, 0.62, 0.52), smoothstep(0.10, 0.75, vR.w)); c = mix(vec3(0.50, 0.27, 0.22), c, smoothstep(0.02, 0.22, vR.w)); c *= (0.92 + 0.10 * n + 0.06 * vN(vec2(floor(vR.x * 130.0), 3.0))) * mix(vec3(1.0), vec3(0.42, 0.36, 0.30), side); diffuseColor.rgb = c * uTeeth * mix(0.03, 1.0, smoothstep(0.010, 0.031, vR.z)) * mix(0.35, 1.0, uMouth);'
      : 'float n = vN(vR.xy * 1400.0), n2 = vN(vR.xz * 500.0); vec3 c = vR.w > 0.5 ? mix(vec3(0.40, 0.13, 0.115), vec3(0.50, 0.24, 0.21), n * n2) : vec3(0.40, 0.125, 0.11) * (0.85 + 0.3 * n2); diffuseColor.rgb = c * mix(0.05, 1.0, smoothstep(-0.020, 0.028, vR.z)) * mix(0.25, 1.0, uMouth);');
    sh.fragmentShader = swap(sh.fragmentShader, '#include <lights_fragment_end>', `#include <lights_fragment_end>\n{ float o = mix(0.10, ${kind === 'teeth' ? '1.35' : '0.95'}, uMouth) * smoothstep(-0.022, 0.030, vR.z); float deep = smoothstep(0.012, 0.034, vR.z); reflectedLight.indirectSpecular *= deep * o * ${kind === 'teeth' ? '0.6' : '0.35'}; { float gl = dot(reflectedLight.indirectDiffuse, vec3(0.33)); reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, gl * vec3(1.15, 0.98, 0.86), 0.75) * o * (0.25 + 0.75 * deep); } reflectedLight.directDiffuse *= 0.80; reflectedLight.directSpecular *= deep; }`); // little sky gets into a mouth
  }; m.userData.key = 'facemouth' + kind; m.customProgramCacheKey = () => m.userData.key; return m;
}
export const tearMaterial = () => new THREE.MeshPhysicalMaterial({ color: 0x140a08, roughness: 0.04, transparent: true, opacity: 0.10, depthWrite: false, ior: 1.34, specularIntensity: 1 });
