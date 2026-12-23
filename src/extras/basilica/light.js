// The sun in the Basilica: one still picture of the panes and one depth map, both taken from the sun; then the shafts in the air.
import * as THREE from 'three';
import { LIGHT, NOISE } from './shade.js';

// `solids` and `glass` live in the interior's own frame. Fills U.uPane, U.uDepth, U.uSunM.
export function shootSun(renderer, solids, glass, atlas, sunL, U, size) {
  const cam = new THREE.OrthographicCamera(), box = new THREE.Box3(new THREE.Vector3(-17, 0.8, -28.6), new THREE.Vector3(17, 17.8, 42.6)), c = box.getCenter(new THREE.Vector3());
  cam.position.copy(c).addScaledVector(sunL, 80); cam.up.set(0, 1, 0); cam.lookAt(c); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  const b = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < 8; i++) b.expandByPoint(v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(cam.matrixWorldInverse));
  Object.assign(cam, { left: b.min.x, right: b.max.x, bottom: b.min.y, top: b.max.y, near: -b.max.z, far: -b.min.z }); cam.updateProjectionMatrix();
  const w = size, h = size / 2, opt = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType), dr = new THREE.WebGLRenderTarget(w, h, { ...opt, format: THREE.RedFormat, depthTexture: dt }), pr = new THREE.WebGLRenderTarget(w, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  const keep = { rt: renderer.getRenderTarget(), auto: renderer.shadowMap.autoUpdate, cc: renderer.getClearColor(new THREE.Color()), ca: renderer.getClearAlpha(), ac: renderer.autoClear }, sc = new THREE.Scene(), flat = new THREE.MeshBasicMaterial();
  const pane = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, uniforms: { m: { value: atlas } }, vertexShader: 'attribute vec2 aG; varying vec2 u; varying float s; void main() { u = uv; s = aG.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform sampler2D m; varying vec2 u; varying float s; void main() { if (s < 0.5) discard; vec3 c = texture2D(m, u).rgb; float l = dot(c, vec3(0.3, 0.59, 0.11)); c = max(mix(vec3(l), c, 1.7), 0.0); gl_FragColor = vec4(sqrt(c), 1.0); }' });
  renderer.shadowMap.autoUpdate = false; renderer.autoClear = true; renderer.setClearColor(0, 1);
  for (const o of solids) { const q = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, flat, o.count) : new THREE.Mesh(o.geometry, flat); if (q.isInstancedMesh) q.instanceMatrix = o.instanceMatrix; q.frustumCulled = false; sc.add(q); }
  renderer.setRenderTarget(dr); renderer.render(sc, cam); sc.clear(); const g = new THREE.Mesh(glass, pane); g.frustumCulled = false; sc.add(g); renderer.setRenderTarget(pr); renderer.render(sc, cam);
  renderer.setRenderTarget(keep.rt); renderer.setClearColor(keep.cc, keep.ca); renderer.shadowMap.autoUpdate = keep.auto; renderer.autoClear = keep.ac; flat.dispose(); pane.dispose();
  U.uPane.value = pr.texture; U.uDepth.value = dt; U.uPx.value.set(1 / w, 1 / h);
  U.uSunM.value.makeTranslation(0.5, 0.5, 0.5).multiply(new THREE.Matrix4().makeScale(0.5, 0.5, 0.5)).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  return () => { pr.dispose(); dr.dispose(); dt.dispose(); };
}

// Shafts: camera-facing slices through the air, each point asking which pane the sun reaches it through. The depth test ends them at walls and pews.
export function makeBeams(U, n) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.instanceCount = n; g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(n).map((_, i) => n - 1 - i), 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, defines: { N: n.toFixed(1), TAPS: n > 40 ? 4 : n > 20 ? 3 : 2 }, uniforms: U, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute float aI; varying vec3 vW; varying vec2 vD; varying float vI; uniform mat4 uCam;
void main() { vI = aI; float t0 = aI / N, t1 = (aI + 1.0) / N, d = 0.7 + 46.0 * pow(t0, 1.55), e = 0.7 + 46.0 * pow(t1, 1.55); vD = vec2(d, e - d); vec4 v = vec4(position.x / projectionMatrix[0][0] * d, position.y / projectionMatrix[1][1] * d, -d, 1.0); vW = (uCam * v).xyz; gl_Position = projectionMatrix * v;
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vW; varying vec2 vD; varying float vI; uniform mat4 uInv; uniform float uTime, uHaze; uniform vec3 uSunW;
${NOISE}${LIGHT}
void main() {
#include <logdepthbuf_fragment>
  vec3 r = (vW - cameraPosition) / vD.x, sum = vec3(0.0), p; float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + vI * 0.618034);
  for (int k = 0; k < TAPS; k++) { // several samples in every slice, so the shafts stay smooth without a denoiser
    p = (uInv * vec4(cameraPosition + r * (vD.x - vD.y * (float(k) + j) / float(TAPS)), 1.0)).xyz; vec3 h = (uSunM * vec4(p, 1.0)).xyz; if (h.x < 0.0 || h.x > 1.0 || h.y < 0.0 || h.y > 1.0) continue; if (h.z > textureLod(uDepth, h.xy, 0.0).r) continue; vec3 q = textureLod(uPane, h.xy, 3.2).rgb; sum += q * q;
  }
  vec3 c = sum / float(TAPS); if (c.r + c.g + c.b < 0.004) discard;
  float mu = dot(normalize(r), uSunW), ph = 0.35 + 0.95 / pow(1.0 + 0.42 - 1.3 * mu, 1.5) * 0.45, d = 0.55 + 0.9 * n3(p * 0.7 + vec3(uTime * 0.05, -uTime * 0.03, uTime * 0.02));
  gl_FragColor = vec4(c * uSunC * uHaze * vD.y * length(r) * ph * d * whoShadow(p), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 20; q.onBeforeRender = (r, s, cam) => { m.uniforms.uCam.value.copy(cam.matrixWorld); m.uniformsNeedUpdate = true; }; return q;
}
export function makeDust(U, n) { // motes, seen only where a shaft crosses them
  const p = new Float32Array(n * 3).map(() => Math.random()), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: U, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vC; uniform mat4 uInv, uOut, uSunM; uniform float uTime, uRes; uniform vec3 uSunC; uniform sampler2D uPane, uDepth;
void main() { vec3 c = (uInv * vec4(cameraPosition, 1.0)).xyz, B = vec3(9.0, 6.0, 9.0), s = position * B + vec3(sin(uTime * 0.21 + position.y * 40.0) * 0.25, -uTime * 0.018 + sin(uTime * 0.13 + position.x * 50.0) * 0.1, cos(uTime * 0.17 + position.z * 60.0) * 0.25);
  vec3 p = c + mod(s - c, B) - B * 0.5; vec4 v = viewMatrix * (uOut * vec4(p, 1.0)); float d = -v.z; vec3 h = (uSunM * vec4(p, 1.0)).xyz; vec3 q = textureLod(uPane, h.xy, 2.0).rgb; vC = q * q * uSunC * step(h.z, textureLod(uDepth, h.xy, 0.0).r) * 0.5 * smoothstep(0.35, 0.9, d) * smoothstep(5.0, 2.5, d) * (0.4 + 0.6 * sin(uTime * (0.6 + position.x) + position.z * 90.0)); vC = max(vC, 0.0);
  gl_Position = projectionMatrix * v; gl_PointSize = clamp(uRes * 0.0022 / max(d, 0.3), 1.0, 4.0);
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vC; void main() {
#include <logdepthbuf_fragment>
  float a = smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5)); if (vC.r + vC.g + vC.b < 0.01) discard; gl_FragColor = vec4(vC * a, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  const q = new THREE.Points(g, m); q.frustumCulled = false; q.renderOrder = 21; return q;
}
