// Turf around the camera: tufts of real blades in three nested fields, coarser outwards, each fading into the next and the last into the
// ground shader, which uses the same colour functions. Everything is placed in the vertex shader; nothing is allocated per frame.
import * as THREE from 'three';
import { patch } from './materials.js';
import { mulberry } from './geo.js';
import { groundUniforms, LAWN_GLSL, TERR_GLSL, SUNLIT_GLSL, CURB } from './ground.js';

// [field size m, tufts per m2, blades per tuft, segments, tuft radius, forward shift, clover per m2]
const FIELDS = {
  ultra: [[13, 95, 9, 3, 0.075, 4.5, 26], [34, 30, 8, 2, 0.13, 12, 0], [92, 6.5, 7, 1, 0.26, 36, 0]],
  high: [[11, 70, 8, 2, 0.085, 4, 16], [28, 24, 7, 1, 0.14, 10, 0], [64, 6, 6, 1, 0.26, 25, 0]],
  lite: [[18, 20, 6, 1, 0.15, 6, 0]],
};
function tuft(blades, seg, rng) { // position = (side, height 0..1, blade number); aB = offset, heading, random
  const pos = [], aB = [];
  for (let b = 0; b < blades; b++) {
    const r = Math.sqrt(rng()), a = rng() * 6.283, B = [Math.cos(a) * r, Math.sin(a) * r, rng() * 6.283, rng()], put = (s, t) => { pos.push(s, t, b); aB.push(...B); };
    for (let i = 0; i < seg; i++) { const t0 = i / seg, t1 = (i + 1) / seg; put(-1, t0); put(1, t0); if (i === seg - 1) put(0, 1); else { put(1, t1); put(-1, t0); put(1, t1); put(-1, t1); } }
  }
  return [pos, aB];
}
function clover(rng) { // three rounded leaflets on a short stalk, a few stalks a plant
  const pos = [], aB = [];
  for (let b = 0; b < 5; b++) { const r = Math.sqrt(rng()), a = rng() * 6.283, B = [Math.cos(a) * r, Math.sin(a) * r, rng() * 6.283, rng()]; for (let l = 0; l < 3; l++) { const c = l * 2.094, F = [[0, 0], [0.55, -0.42], [1, -0.3], [1, 0.3], [0.55, 0.42]].map(([u, v]) => [u * Math.cos(c) - v * Math.sin(c), u * Math.sin(c) + v * Math.cos(c)]); for (let k = 1; k < 4; k++) for (const q of [F[0], F[k], F[k + 1]]) { pos.push(q[0], Math.hypot(...q), q[1]); aB.push(...B); } } }
  return [pos, aB];
}

export function buildGrass(scene, maps, q) {
  const group = new THREE.Group(), rng = mulberry(5), fields = [], uCam = { value: new THREE.Vector3() }, uPx = { value: 0.001 }, spec = FIELDS[q] || FIELDS.high;
  spec.forEach(([size, dens, blades, seg, rad, fwd, clov], f) => {
    const uC = { value: new THREE.Vector2() }, inner = fields[f - 1];
    for (const kind of clov ? ['blade', 'clover'] : ['blade']) {
      const cl = kind === 'clover', n = Math.floor(size * size * (cl ? clov : dens)), [pos, aB] = cl ? clover(rng) : tuft(blades, seg, rng), geo = new THREE.InstancedBufferGeometry(), off = new Float32Array(n * 3), m = Math.ceil(Math.sqrt(n));
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aB', new THREE.Float32BufferAttribute(aB, 4)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(0.577), 3));
      for (let i = 0; i < n; i++) { off[i * 3] = ((i % m) + rng()) / m * size; off[i * 3 + 1] = (Math.floor(i / m) + rng()) / m * size; off[i * 3 + 2] = rng(); } // jittered grid: no clots, no holes
      geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 3)); geo.instanceCount = n;
      const mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.62, side: THREE.DoubleSide }), 'turf' + kind + (inner ? 'i' : ''), (sh) => {
        groundUniforms(sh); Object.assign(sh.uniforms, { uC, uCam, uPx, uP: { value: size }, uC1: inner ? inner.uC : uC, uP1: { value: inner ? inner.size : 1 }, uRad: { value: rad } });
        sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
          attribute vec3 aOff; attribute vec4 aB; uniform vec2 uC, uC1; uniform vec3 uCam; uniform float uP, uP1, uRad, uPx, uTime; varying vec3 vGC, vGn; varying float vTip;
          ${LAWN_GLSL} ${TERR_GLSL}`)
          .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
          .replace('#include <begin_vertex>', `
            vec2 cb = uC - uP * 0.5, wp = cb + mod(aOff.xy - cb, uP) + aB.xy * uRad, pl = vec2(wp.x, -wp.y), guv = (pl - uGBd.xy) / uGBd.zw;
            vec4 A = textureLod(uGA, guv, 0.0), B = textureLod(uGB, guv, 0.0), n1 = textureLod(uGN, pl / 173.0, 0.0), n2 = textureLod(uGN, pl / 23.0, 0.0), n3 = textureLod(uGN, pl / 4.1, 0.0), n4 = textureLod(uGN, pl / 0.9, 0.0);
            float sW = (0.5 - A.r) * 4.0, sR = (0.5 - A.g) * 4.0, sP = (0.5 - A.b) * 4.0, sS = (0.5 - A.a) * 16.0;
            float cbk = smoothstep(0.15, 1.5, sW) * smoothstep(0.15, 1.5, sP), sH = min(min(sW, sP), sR - ${CURB.w.toFixed(2)} * step(0.05, cbk));
            float r1 = fract(aB.w * 7.13 + aOff.z * 3.7), r2 = fract(aB.w * 3.1 + aOff.z * 17.3), r3 = fract(aB.w * 11.7 + aOff.z * 5.9);
            float wood = smoothstep(0.45, 0.8, B.b + (n3.r - 0.5) * 0.35), mead = smoothstep(0.12, 0.42, B.b) * (1.0 - wood);
            float worn = B.a * 1.15 + smoothstep(0.34, 0.0, min(sW, sP)) * 0.5 * (0.35 + n2.g) + smoothstep(0.86, 1.0, n1.b * 0.4 + n2.b * 0.6) * 0.5;
            float live = smoothstep(-0.055, 0.015, sH + (n3.g - 0.3) * 0.075 + (n4.r - 0.5) * 0.045) * (1.0 - 0.93 * smoothstep(0.55, 0.95, worn + (n3.r - 0.5) * 0.55 + (n4.g - 0.5) * 0.4)) * (1.0 - 0.94 * wood) * smoothstep(0.7, 1.9, sS);
            vec2 e = abs(wp - uC) / (uP * 0.5); float edge = max(e.x, e.y), dist = length(wp - uCam.xz), fade = 1.0 - smoothstep(0.62, 0.98, edge);
            ${inner ? 'vec2 ei = abs(wp - uC1) / (uP1 * 0.5); fade *= smoothstep(0.55, 0.9, max(ei.x, ei.y));' : ''}
            ${cl ? 'fade *= smoothstep(0.60, 0.72, n3.b * 0.5 + n2.a * 0.5) * (1.0 - mead);' : ''}
            float on = step(r1, live * fade), dry; vec3 lt = lawnTint(pl, n1, n2, dry);
            float hgt = mix(0.036, 0.075, r2) * (0.72 + 0.56 * n3.r) * (1.0 + 0.45 * smoothstep(0.16, 0.0, sH) * step(-0.2, sH)); hgt *= mix(1.0, 3.6, mead * (0.4 + 0.6 * n4.b)) * on;
            float y0 = terrH(pl) + ${CURB.h.toFixed(3)} * cbk * (1.0 - smoothstep(${CURB.w.toFixed(2)}, ${(CURB.w + CURB.back).toFixed(2)}, sR)) * step(0.0, sR);
            float ca = cos(aB.z + aOff.z * 6.283), sa = sin(aB.z + aOff.z * 6.283), t = position.y; vec2 dir = vec2(ca, sa);
            float gust = sin(uTime * 1.9 + wp.x * 0.55 + wp.y * 0.31) * 0.5 + sin(uTime * 4.7 + wp.x * 1.9 - wp.y * 1.3 + r3 * 2.0) * 0.22;
            ${cl ? `
            float sz = mix(0.007, 0.012, r2) * on; vec3 transformed = vec3(wp.x, y0 + mix(0.022, 0.042, r3) * on, wp.y) + vec3(position.x * ca - position.z * sa, 0.28 * t, position.x * sa + position.z * ca) * sz;
            vGn = normalize(vec3(dir.x * 0.25, 1.0, dir.y * 0.25)); vGC = vec3(0.048, 0.098, 0.026) * (0.75 + 0.5 * r1) * mix(1.25, 0.8, t); vTip = 0.4;` : `
            float lean = 0.18 + 0.75 * r3 * r3, wid = max(mix(0.0016, 0.0030, r3), dist * uPx * ${seg > 2 ? '0.55' : '0.75'}) * (1.0 - t * t);
            vec2 tv = normalize(uCam.xz - wp + 1e-4), side = normalize(mix(vec2(-sa, ca), vec2(-tv.y, tv.x) * sign(dot(vec2(-sa, ca), vec2(-tv.y, tv.x)) + 1e-4), 0.55));
            vec3 transformed = vec3(wp.x, y0 - 0.004 + hgt * t * (1.0 - 0.3 * lean * t), wp.y); transformed.xz += dir * hgt * lean * t * t + vec2(0.9, 0.35) * gust * hgt * 0.22 * t * t + side * position.x * wid * step(0.001, hgt);
            { float fl = 0.55 * (1.0 - 0.8 * smoothstep(5.0, 32.0, dist)); vGn = normalize(vec3(dir.x * fl, 1.0, dir.y * fl)); }
            float straw = step(r2, 0.045 + dry * 0.55 + mead * 0.45); vGC = mix(lt * mix(vec3(0.90, 0.98, 0.8), vec3(1.22, 1.12, 1.05), r3), STRAW * (0.7 + 0.6 * r1), straw) * mix(${f ? '0.80' : '0.72'}, 1.6, smoothstep(0.0, 0.8, t)); vTip = t;
            float far = smoothstep(5.0, 32.0, dist); vGC = mix(vGC, mix(lt, STRAW, dry * 0.5) * mix(0.92, 1.08, r1), far * 0.88); vTip = mix(t, 0.5, far); // filtered with distance, so it does not sparkle`}
            if (on < 0.5) transformed = vec3(wp.x, -900.0, wp.y);`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGC, vGn; varying float vTip;').replace('#include <map_fragment>', 'diffuseColor.rgb = vGC;')
          .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(vGn, 0.0)).xyz); turfLight(mix(0.8, 1.35, vTip), normal, diffuseColor.rgb);').replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + SUNLIT_GLSL);
      });
      const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.receiveShadow = true; group.add(mesh);
      fields.push({ uC, size, fwd, cl });
    }
    if (clov) fields.pop();
  });
  scene.add(group); const d = new THREE.Vector3();
  return { mesh: group, update(camera) {
    const c = camera.position; uCam.value.copy(c); uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / innerHeight; camera.getWorldDirection(d); const l = Math.hypot(d.x, d.z) || 1;
    // the fields lie ahead of the eye, where the blades are seen
    for (const f of fields) f.uC.value.set(c.x + d.x / l * f.fwd, c.z + d.z / l * f.fwd);
    group.visible = c.y - maps.h(c.x, -c.z) < 40;
  } };
}
