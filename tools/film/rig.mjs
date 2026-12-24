// Runs inside the page: flies the real game camera along a shot, one exact frame at a time. See film.cjs.
import * as THREE from 'three';
import { Pass } from 'postprocessing';
import { fly } from './flight.mjs';
import { SHOTS, LENS } from './shots.mjs';
import { traffic } from './traffic.mjs';
import { G } from '/src/materials.js';

const N = window.__nd, V = new THREE.Vector3();
const seeded = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r - 0.5; };

// An open shutter: every pixel is smeared, in linear light, along the way its point of the world crosses the frame during one sub-exposure
class ShutterPass extends Pass {
  constructor(camera) {
    super('ShutterPass'); this.needsSwap = false; this.needsDepthTexture = true; this.cam = camera; this.on = true; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    const VERT = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }', mat = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });
    this.copy = mat({ t: { value: this.rt.texture } }, 'varying vec2 vUv; uniform sampler2D t; void main() { gl_FragColor = texture2D(t, vUv); }');
    this.blur = mat({ t: { value: null }, d: { value: null }, far: { value: camera.far }, inv: { value: new THREE.Matrix4() }, A: { value: new THREE.Matrix4() }, B: { value: new THREE.Matrix4() }, res: { value: new THREE.Vector2() }, seed: { value: 0 } }, `
      varying vec2 vUv; uniform sampler2D t, d; uniform float far, seed; uniform mat4 inv, A, B; uniform vec2 res;
      vec2 go(vec3 q, mat4 M) { vec4 c = M * vec4(q, 1.0); return c.xy / c.w * 0.5 + 0.5; }
      void main() {
        // the nearest thing within a few pixels decides the smear, so thin near edges blur too
        float r = 1.0; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) r = min(r, texture2D(d, vUv + vec2(float(i), float(j)) * 2.0 / res).r);
        float w = exp2(r * log2(far + 1.0)) - 1.0; vec4 q = inv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 v = q.xyz / q.w; v *= w / max(-v.z, 1e-6);
        vec2 a = go(v, A) - vUv, b = go(v, B) - vUv; float m = 0.06 / max(0.06, max(length(a), length(b))); a *= m; b *= m;
        float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy + seed * 5.588, vec2(0.06711056, 0.00583715)))); vec3 s = vec3(0.0); // a different offset per pixel: no comb patterns on brick courses
        for (int i = 0; i < 20; i++) { float k = (float(i) + n) / 10.0 - 1.0; s += min(texture2D(t, clamp(vUv + (k < 0.0 ? a * -k : b * k), 0.0005, 0.9995)).rgb, vec3(60.0)); }
        gl_FragColor = vec4(s / 20.0, 1.0);
      }`);
  }
  setDepthTexture(t) { this.blur.uniforms.d.value = t; }
  setSize(w, h) { this.rt.setSize(w, h); this.blur.uniforms.res.value.set(w, h); }
  render(renderer, input) {
    if (!this.on) return; const u = this.blur.uniforms; u.t.value = input.texture; u.inv.value.copy(this.cam.projectionMatrixInverse); u.seed.value = (u.seed.value + 1) % 64;
    this.fullscreenMaterial = this.blur; renderer.setRenderTarget(this.rt); renderer.render(this.scene, this.camera); this.fullscreenMaterial = this.copy; renderer.setRenderTarget(input); renderer.render(this.scene, this.camera);
  }
}

export async function start(opt) {
  const { post, camera, renderer, csm, shadows, trees, people, extras } = N, dt = 1 / opt.fps, C = post.composer, gl = renderer.getContext(); let S = {}, F, f = -1;
  document.getElementById('hud').style.display = 'none'; N.setMode('drone'); N.governor.enabled = false; for (const e of extras.live) if (e.opts && 'shy' in e.opts) e.opts.shy = false;

  // ---- picture: a small camera's own profile instead of the game's lens. Grain, sharpening and vignette are added when the film is encoded
  let filmPass; const effect = (n, f) => { for (const p of C.passes) for (const e of p.effects || []) if (e.name === n) f(e, p); }; effect('FilmEffect', (e, p) => { filmPass = p; });
  const look = post.setLook.bind(post), O = N.OUTDOORS, U = post.film.uniforms; let ev = 1;
  post.setLook = () => { look({ exposure: O.exposure * LENS.exposure * ev * (S.exposure || 1), density: O.density * LENS.haze, outdoors: true, room: 0 }); for (const k of ['saturation', 'contrast', 'warm']) U.get(k).value = LENS[k]; };
  post.bloom.intensity = LENS.bloom; if (post.lens) post.lens.update = () => { post.lens.uniforms.get('uAmt').value = LENS.flare * post.lens.volume.sunOn; post.lens.uniforms.get('uAsp').value = camera.aspect; };
  effect('VignetteEffect', (e) => { e.darkness = 0; }); effect('ChromaticAberrationEffect', (e) => e.offset.set(0, 0)); effect('GrainEffect', (e, p) => { e.setFragmentShader('void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) { outputColor = inputColor; }'); p.recompile(); });
  const shutter = new ShutterPass(camera); C.addPass(shutter, C.passes.indexOf(filmPass)); shutter.on = opt.blur !== 0;

  // ---- everything at the detail a still picture deserves; nothing may appear late
  if (opt.fast) { trees?.rings(10, 36); post.setAO(false); if (post.volume) post.volume.enabled = false; }
  else {
    if (opt.shadow) for (const l of csm.lights) { l.shadow.mapSize.set(opt.shadow, opt.shadow); l.shadow.map?.dispose(); l.shadow.map = null; }
    if (post.ao) post.ao.configuration.halfRes = opt.ao !== 'full';
  }
  const splits = csm.customSplitsCallback; let cars = null;
  const walks = extras.live.find((e) => e.name === 'walks'), m4 = new THREE.Matrix4(), rot = new THREE.Euler(0, 0, 0, 'YXZ'), qt = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  const vp = (p) => m4.compose(V.set(p.x, p.z, -p.y), qt.setFromEuler(rot.set(p.pitch, p.yaw, p.roll)), one).invert().multiply(camera.matrixWorld).premultiply(camera.projectionMatrix);
  let now = performance.now() + 10, draw = false, fresh = true, cur, half = dt * 0.25, T = {}; const real = C.render.bind(C); performance.now = () => now;
  const settle = async () => { for (let k = 0; k < 400; k++) { walks?.flush?.(camera.position); const g = N.gq; if (!g) return; g.update(1, camera.position); if (g.ready()) return; await new Promise((r) => setTimeout(r, 50)); } console.warn('scene never settled'); };
  C.render = () => {
    const p = cur.pose; camera.position.set(p.x, p.z, -p.y); camera.rotation.set(p.pitch, p.yaw, p.roll, 'YXZ'); camera.updateMatrixWorld(); if (!draw) return;
    shutter.blur.uniforms.A.value.copy(vp(F.at(Math.max(0, cur.t - half)))); shutter.blur.uniforms.B.value.copy(vp(F.at(cur.t + half))); real(dt);
  };
  function step(t, d, render) { // d: how far the world moves on
    cur = { t, pose: F.at(t) }; N.drone.set(cur.pose.x, cur.pose.z, -cur.pose.y); N.droneRot.yaw = cur.pose.yaw; N.droneRot.pitch = cur.pose.pitch; draw = render; now += d * 1000; if (cars && S.traffic) cars.update(t, V.set(cur.pose.x, cur.pose.z, -cur.pose.y));
    if (render && fresh) for (const p of shadows.pose) p.p.set(1e9, 0, 0); const R = Math.random; Math.random = seeded(((S.seed || 1) * 7919 + Math.round(t * 1000)) | 0); try { window.__step(); } finally { Math.random = R; }
  }
  async function open(name) { // set up for a shot and fly it once without drawing, waiting at each stop for whatever streams in
    S = SHOTS[name]; F = fly(S); f = -1; camera.fov = S.fov || LENS.fov; camera.updateProjectionMatrix(); if (!opt.fast) trees?.rings(...(S.trees || [40, 150]));
    csm.customSplitsCallback = S.cascades ? (n, a, far, out) => { for (const e of S.cascades) out.push(e / far); out.push(1); } : splits; shadows.key = '';
    if (S.traffic && !cars && !people.traffic) cars = /* until the game has its own */ await traffic(N, await (await fetch('/data/campus.json')).json()); if (cars) cars.root.visible = !!S.traffic;
    for (let k = 0; k <= 6; k++) { step(S.sec * k / 6, 0, false); await settle(); } step(0, 0, false);
    const from = S.world ?? 12; while (G.time.value < from - 1e-6) step(0, Math.min(0.1, from - G.time.value), false); // the afternoon is already under way: smoke has risen, parties are walking
  }
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); }, meter = canvas(64, 36), [w, h] = opt.out, full = canvas(w, h); full.imageSmoothingQuality = 'high';
  const lin = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2); let clocked = false;
  function clockPasses() { T = {}; if (clocked) return; clocked = true; const px = new Uint8Array(4), fb = gl.createFramebuffer(), tx = gl.createTexture(), old = gl.getParameter(gl.TEXTURE_BINDING_2D); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindTexture(gl.TEXTURE_2D, old);
    const at = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, at);
    // reading a pixel back is the only call that really waits for the work before it
    const end = () => { const b = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, b); }, wrap = (o, k, name) => { const r = o[k].bind(o); o[k] = (...a) => { end(); const t = Date.now(); r(...a); end(); T[name] = (T[name] || 0) + Date.now() - t; }; };
    for (const p of C.passes) wrap(p, 'render', p.name + (p.effects ? ':' + p.effects.map((e) => e.name.replace('Effect', '')).join('+') : '')); wrap(renderer.shadowMap, 'render', 'shadows (inside RenderPass)'); }
  return {
    open, seek(k) { while (f < k - 1) { f++; step(f * dt, dt, false); } }, // everybody has walked as far as they would have
    async frame(k, { sub = 1, time = false, ev: e = 1 } = {}) {
      const t0 = Date.now(), subs = []; ev = e; this.seek(k); f = k; if (time) clockPasses(); const sum = sub > 1 ? new Float32Array(w * h * 3) : null, cv = renderer.domElement; half = dt * 0.25 / sub;
      step((k - (sub > 1 ? 0.25 : 0)) * dt, dt * (sub > 1 ? 0.5 : 1), false); await settle();
      for (let i = 0; i < sub; i++) { // half the frame interval is exposed: 180 degrees. Each exposure sees the world a little later and a fraction of a pixel aside, which also cleans every edge
        if (sub > 1) camera.setViewOffset(cv.width, cv.height, halton(i + 1, 2), halton(i + 1, 3), cv.width, cv.height);
        const t1 = Date.now(); fresh = i === 0; // the sun's shadows are drawn once a frame
        step(sub > 1 ? (k + ((i + 0.5) / sub - 0.5) * 0.5) * dt : k * dt, sub > 1 ? dt * 0.5 / sub : 0, true); full.drawImage(cv, 0, 0, w, h); subs.push(Date.now() - t1);
        if (sum) { const px = full.getImageData(0, 0, w, h).data; for (let a = 0, b = 0; a < px.length; a += 4, b += 3) { sum[b] += lin[px[a]]; sum[b + 1] += lin[px[a + 1]]; sum[b + 2] += lin[px[a + 2]]; } }
      }
      if (sum) { camera.clearViewOffset(); const im = full.createImageData(w, h), px = im.data; for (let a = 0, b = 0; a < px.length; a += 4, b += 3) { for (let c = 0; c < 3; c++) px[a + c] = 255 * (sum[b + c] / sub) ** (1 / 2.2) + 0.5; px[a + 3] = 255; } full.putImageData(im, 0, 0); }
      meter.drawImage(full.canvas, 0, 0, 64, 36); const px = meter.getImageData(0, 0, 64, 36).data; let m = 0, wt = 0; for (let i = 0; i < px.length; i += 4) { const y = i / 256 | 0, a = 0.4 + 0.6 * Math.sin(Math.PI * (y + 0.5) / 36), l = 0.2126 * lin[px[i]] + 0.7152 * lin[px[i + 1]] + 0.0722 * lin[px[i + 2]]; m += a * Math.log(l + 0.004); wt += a; }
      return { jpg: full.canvas.toDataURL('image/jpeg', 0.97), mean: Math.exp(m / wt), ms: Date.now() - t0, times: time ? T : undefined, subs, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, crowd: people.crowd?.counts?.() };
    },
  };
}
