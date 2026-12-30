// The lens of photo mode: one plane is sharp, what lies before and behind it opens into round discs. Loaded and drawn only while the "Background blur"
// slider of photo mode stands above 0 (src/post.js, setBlur); the walking game never meets it. Sharp is whatever stands in the middle of the picture.
import * as THREE from 'three';
import { Pass } from 'postprocessing';

export class PhotoLensPass extends Pass {
  constructor(camera) {
    super('PhotoLensPass'); this.needsSwap = false; this.needsDepthTexture = true; this.enabled = false; this.cam = camera;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    const mat = (uniforms, vertexShader, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false }), Z = 'uniform sampler2D d; uniform float far; float z(vec2 u) { return min(exp2(texture2D(d, u).r * log2(far + 1.0)) - 1.0, 5000.0); }';
    this.copy = mat({ t: { value: null } }, 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }', 'varying vec2 vUv; uniform sampler2D t; void main() { gl_FragColor = texture2D(t, vUv); }');
    this.lens = mat({ t: { value: this.rt.texture }, d: { value: null }, far: { value: camera.far }, res: { value: new THREE.Vector2(4, 4) }, open: { value: 0 } }, `
      varying vec2 vUv; varying float vF; ${Z}
      void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); float n = 5000.0; for (int i = -1; i <= 1; i++) for (int k = -1; k <= 1; k++) n = min(n, z(vec2(0.5) + vec2(float(i), float(k)) * 0.006)); vF = max(n, 0.3); }`, `
      varying vec2 vUv; varying float vF; ${Z} uniform sampler2D t; uniform vec2 res; uniform float open;
      float coc(float w) { return min(open / vF * abs(w - vF) / max(w, 0.05), 0.03); } // radius of the disc, a share of the picture's height
      void main() {
        float z0 = z(vUv), c0 = coc(z0), R = c0, a = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); vec2 sq = vec2(res.y / res.x, 1.0);
        for (int i = 0; i < 20; i++) { a += 2.399963; float r = 0.03 * sqrt((float(i) + 0.5) / 20.0), w = z(vUv + vec2(cos(a), sin(a)) * sq * r); if (w < z0 && coc(w) > r * 0.8) R = max(R, coc(w)); } // something nearer and soft may spill over this pixel
        vec3 s = min(texture2D(t, vUv).rgb, vec3(60.0)); if (R * res.y < 0.6) { gl_FragColor = vec4(s, 1.0); return; } float n = 1.0;
        for (int i = 0; i < 90; i++) { a += 2.399963; float r = R * sqrt((float(i) + 0.5) / 90.0); vec2 u = clamp(vUv + vec2(cos(a), sin(a)) * sq * r, 0.001, 0.999); float w = z(u), c = coc(w); if (w > z0) c = min(c, c0 * 1.5); // what lies behind never runs over a sharp edge
          float m = smoothstep(r - 0.8 / res.y, r + 0.8 / res.y, c); s += min(texture2D(t, u).rgb, vec3(60.0)) * m; n += m; }
        gl_FragColor = vec4(s / n, 1.0);
      }`);
  }
  // 0 … 10, like an aperture opened further and further: near subjects part from their background, a far view stays sharp from front to back
  set(v) { this.enabled = v > 0; this.lens.uniforms.open.value = 0.015 * v; if (!v) this.rt.dispose(); }
  setDepthTexture(t) { this.lens.uniforms.d.value = t; }
  setSize(w, h) { this.rt.setSize(w, h); this.lens.uniforms.res.value.set(w, h); }
  render(renderer, input) {
    const draw = (m, to) => { this.fullscreenMaterial = m; renderer.setRenderTarget(to); renderer.render(this.scene, this.camera); };
    this.copy.uniforms.t.value = input.texture; this.lens.uniforms.far.value = this.cam.far; draw(this.copy, this.rt); draw(this.lens, input);
  }
}
