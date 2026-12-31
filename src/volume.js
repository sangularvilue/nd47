// Sunlit air: marches the view ray through the sun's cascaded shadow maps at reduced resolution, so every gap in a tree crown throws its
// own shaft whether or not the sun is on screen. A depth-aware blur cleans the jitter; AtmosphereEffect upsamples and tints the result.
// Also keeps a 1x1 texture with the share of the sun that is visible, for the lens effects.
import * as THREE from 'three';
import { Pass } from 'postprocessing';
import { sunThrough } from './clouds.js';
import { depthAt } from './shadows.js';

const VERT = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }';
const mat = (uniforms, fragmentShader, extra = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...extra });

export class SunVolumePass extends Pass {
  constructor(camera, csm, sunDir, { groundY = 0, steps = 24, scale = 0.5, reach = 240, density = 0.0010 } = {}) {
    super('SunVolumePass'); this.needsSwap = false; this.needsDepthTexture = true;
    this.cam = camera; this.csm = csm; this.sun = sunDir.clone().normalize(); this.scale = scale; this.active = true;
    const n = csm.cascades, rt = (w, h) => { const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }); t.texture.generateMipmaps = false; t.texture.minFilter = t.texture.magFilter = THREE.NearestFilter; return t; };
    this.a = rt(4, 4); this.b = rt(4, 4); this.occ = rt(1, 1); this.occ.texture.minFilter = this.occ.texture.magFilter = THREE.NearestFilter;
    const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true; this.blank = blank;
    this.sunUv = new THREE.Vector2(); this.sunOn = 0; // 0..1: in front of the camera and near the frame
    const u = { tD: { value: null }, uPI: { value: new THREE.Matrix4() }, uCW: { value: new THREE.Matrix4() }, uCP: { value: new THREE.Vector3() }, uFar: { value: camera.far }, uGround: { value: groundY }, uDensity: { value: density }, uEnds: { value: new THREE.Vector3(0, 0, 0) }, uSunUv: { value: this.sunUv }, uMix: { value: new THREE.Vector2(0.04, 3.0) }, uSunOn: { value: 0 }, uAsp: { value: 1 } };
    for (let i = 0; i < n; i++) { u['uS' + i] = { value: blank }; u['uM' + i] = { value: new THREE.Matrix4() }; }
    const pick = (i) => `{ vec4 s = uM${i} * vec4(p, 1.0); if (s.x > 0.0 && s.x < 1.0 && s.y > 0.0 && s.y < 1.0 && s.z < 1.0) lit = step(s.z - 0.0001, ${depthAt('uS' + i, 's.xy')}); }`;
    this.march = mat(u, `
      #include <packing>
      varying vec2 vUv; uniform sampler2D tD; uniform mat4 uPI, uCW; uniform vec3 uCP, uEnds; uniform vec2 uSunUv, uMix; uniform float uSunOn, uAsp; uniform float uFar, uGround, uDensity;
      ${Array.from({ length: n }, (_, i) => `uniform sampler2D uS${i}; uniform mat4 uM${i};`).join(' ')}
      void main() {
        float w = exp2(texture2D(tD, vUv).r * log2(uFar + 1.0)) - 1.0;
        vec4 q = uPI * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 dv = normalize(q.xyz / q.w), d = (uCW * vec4(dv, 0.0)).xyz;
        float all = 0.0, L = min(w / max(-dv.z, 1e-3), ${reach.toFixed(1)}), sum = 0.0, od = 0.0, prev = 0.0;
        float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        for (int i = 0; i < STEPS; i++) {
          float a = float(i) / float(STEPS), b = float(i + 1) / float(STEPS); a *= sqrt(a); b *= sqrt(b); // finer near the eye
          float t = L * mix(a, b, j), dt = L * (b - a); vec3 p = uCP + d * t; float z = t * -dv.z, lit = 1.0;
          ${n > 2 ? `if (z < uEnds.x) ${pick(0)} else if (z < uEnds.y) ${pick(1)} else ${pick(2)}` : n > 1 ? `if (z < uEnds.x) ${pick(0)} else ${pick(1)}` : pick(0)}
          float h = max(p.y - uGround, 0.0), s = uDensity * (0.35 * exp(-h / 60.0) + 0.65 * exp(-h / 14.0)) * (1.0 - smoothstep(${(reach * 0.55).toFixed(1)}, ${reach.toFixed(1)}, t));
          od += s * dt; float k = s * dt * exp(-od); sum += lit * k; all += k;
        }
        // Clear air barely shows; beams broken by leaves do. Weigh up rays that cross both light and shade.
        sum *= uMix.x + uMix.y * (1.0 - sum / max(all, 1e-6));
        // with the sun in frame, the bright sky around it also streams through single gaps between leaves: walk toward it on screen
        float beam = 0.0;
        if (uSunOn > 0.0) { vec2 to = uSunUv - vUv, k = vec2(uAsp, 1.0); float dec = 1.0, n = 0.0; to *= min(1.0, 0.8 / max(length(to * k), 1e-4));
          for (int i = 0; i < BEAMS; i++) { vec2 e = vUv + to * ((float(i) + j) / float(BEAMS)); float r = length((e - uSunUv) * k); beam += step(0.99999, texture2D(tD, clamp(e, 0.001, 0.999)).r) * exp(-r * 4.5) * dec; n += dec; dec *= 0.985; }
          beam *= uSunOn / n; }
        gl_FragColor = vec4(sum, min(w, 60000.0), beam, 1.0);
      }`, { defines: { STEPS: steps, BEAMS: Math.round(steps * 0.8) } });
    this.blur = mat({ tV: { value: null }, uD: { value: new THREE.Vector2() } }, `
      varying vec2 vUv; uniform sampler2D tV; uniform vec2 uD;
      void main() { vec3 c = texture2D(tV, vUv).rgb; vec2 s = c.rb; float w = 1.0;
        for (int i = 1; i <= 4; i++) for (int k = -1; k <= 1; k += 2) { vec3 q = texture2D(tV, vUv + uD * float(i * k)).rgb; float g = exp(-float(i * i) * 0.09) * exp(-abs(q.g - c.g) / (0.06 * c.g + 0.15)); s += q.rb * g; w += g; }
        gl_FragColor = vec4(s.x / w, c.g, s.y / w, 1.0); }`);
    this.vis = mat({ tD: { value: null }, uS: { value: this.sunUv }, uA: { value: 1 }, uK: { value: 1 } }, `
      uniform sampler2D tD; uniform vec2 uS; uniform float uA, uK;
      void main() { float s = 0.0, a = 0.0; for (int i = 0; i < 24; i++) { a += 2.399963; vec2 p = uS + vec2(cos(a) / uA, sin(a)) * 0.013 * sqrt((float(i) + 0.5) / 24.0); s += step(0.99999, texture2D(tD, clamp(p, 0.002, 0.998)).r); }
        gl_FragColor = vec4(vec3(s / 24.0), uK); }`, { transparent: true });
    this.v4 = new THREE.Vector4(); this.v3 = new THREE.Vector3();
  }
  get texture() { return this.a.texture; }
  setDepthTexture(t) { this.march.uniforms.tD.value = t; this.vis.uniforms.tD.value = t; }
  setSize(w, h) { this.full = [w, h]; const W = Math.max(1, Math.ceil(w * this.scale)), H = Math.max(1, Math.ceil(h * this.scale)); this.a.setSize(W, H); this.b.setSize(W, H); }
  render(renderer, input, output, dt) {
    const c = this.cam, u = this.march.uniforms, draw = (m, t) => { this.fullscreenMaterial = m; renderer.setRenderTarget(t); renderer.render(this.scene, this.camera); };
    // where is the sun on screen?
    const p = this.v4.set(this.sun.x, this.sun.y, this.sun.z, 0).applyMatrix4(c.matrixWorldInverse).applyMatrix4(c.projectionMatrix);
    if (p.w > 0.05 && this.active) { const x = p.x / p.w, y = p.y / p.w, m = Math.max(Math.abs(x), Math.abs(y)); this.sunUv.set(x * 0.5 + 0.5, y * 0.5 + 0.5); this.sunOn = 1 - THREE.MathUtils.smoothstep(m, 0.97, 1.22); } else this.sunOn = 0;
    this.through = sunThrough(c.matrixWorld.elements[12], c.matrixWorld.elements[14]); this.sunOn *= this.through; // a cloud over the camera
    if (this.sunOn > 0) { this.vis.uniforms.uA.value = c.aspect; this.vis.uniforms.uK.value = 1 - Math.exp(-dt * 14); draw(this.vis, this.occ); }
    if (!this.active) return;
    u.uPI.value.copy(c.projectionMatrixInverse); u.uCW.value.copy(c.matrixWorld); u.uCP.value.setFromMatrixPosition(c.matrixWorld); u.uFar.value = c.far; u.uSunOn.value = this.sunOn; u.uAsp.value = c.aspect;
    this.csm.lights.forEach((l, i) => { u['uS' + i].value = l.shadow.map ? l.shadow.map.texture : this.blank; u['uM' + i].value.copy(l.shadow.matrix); u.uEnds.value.setComponent(i, this.csm.breaks[i] * this.csm.maxFar); });
    draw(this.march, this.a);
    this.blur.uniforms.tV.value = this.a.texture; this.blur.uniforms.uD.value.set(1 / this.a.width, 0); draw(this.blur, this.b);
    this.blur.uniforms.tV.value = this.b.texture; this.blur.uniforms.uD.value.set(0, 1 / this.a.height); draw(this.blur, this.a);
  }
}
