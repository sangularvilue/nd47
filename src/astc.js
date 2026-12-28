// Phones: scanned pictures are squeezed to a quarter of their size (ASTC, 4x4 texels in 16 bytes) on the phone's own graphics chip, right after each is
// uploaded. The files stay the small webp and jpg ones. One pair of colours and sixteen 3-bit steps between them per block; blocks with transparency have 2 bits.
const VS = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }`;
const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D t; uniform ivec3 L; uniform float srgb; layout(location = 0) out uvec4 o; // L: size of the level and its number, srgb: 1 when fetching gives linear light
vec4 at(ivec2 p) { vec4 c = texelFetch(t, min(p, L.xy - 1), L.z); if (srgb > 0.5) c.rgb = mix(c.rgb * 12.92, 1.055 * pow(max(c.rgb, 1e-6), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c.rgb)); return clamp(c, 0.0, 1.0); }
uint B[4];
void put(uint v, int at, int n) { int w = at >> 5, s = at & 31; B[w] |= v << s; if (s + n > 32) B[w + 1] |= v >> (32 - s); }
void main() {
  ivec2 b = ivec2(gl_FragCoord.xy - vec2(0.0, 0.0)) * 4; b.y = int(gl_FragCoord.y - 0.5 - Y) * 4; vec4 c[16], m = vec4(0.0), lo = vec4(1.0), hi = vec4(0.0);
  for (int i = 0; i < 16; i++) { c[i] = at(b + ivec2(i & 3, i >> 2)); m += c[i] / 16.0; lo = min(lo, c[i]); hi = max(hi, c[i]); }
  bool alpha = lo.a < 0.998; if (!alpha) { for (int i = 0; i < 16; i++) c[i].a = 1.0; m.a = 1.0; }
  mat4 C = mat4(0.0); for (int i = 0; i < 16; i++) { vec4 d = c[i] - m; C += outerProduct(d, d); }
  vec4 d = hi - lo; if (!alpha) d.a = 0.0; { vec4 s = C * d; vec4 k = vec4(0.0); int w = d.r > d.g ? (d.r > d.b ? 0 : 2) : (d.g > d.b ? 1 : 2); k = C[w]; if (dot(k, k) > 1e-12) d = k; }
  for (int k = 0; k < 6; k++) { vec4 q = C * d; float l = length(q); if (l < 1e-9) break; d = q / l; }
  d = dot(d, d) > 1e-12 ? normalize(d) : vec4(0.5, 0.5, 0.5, 0.0);
  float a0 = 1e9, a1 = -1e9; for (int i = 0; i < 16; i++) { float p = dot(c[i] - m, d); a0 = min(a0, p); a1 = max(a1, p); }
  vec4 e0 = clamp(m + d * a0, 0.0, 1.0), e1 = clamp(m + d * a1, 0.0, 1.0); int top = alpha ? 3 : 7;
  for (int k = 0; k < 2; k++) { // the best two ends for the steps chosen
    vec4 v = e1 - e0; float vv = max(dot(v, v), 1e-9), A = 0.0, D = 0.0, E = 0.0; vec4 X = vec4(0.0), Y0 = vec4(0.0);
    for (int i = 0; i < 16; i++) { float w = round(clamp(dot(c[i] - e0, v) / vv, 0.0, 1.0) * float(top)) / float(top), u = 1.0 - w; A += u * u; D += w * w; E += u * w; X += u * c[i]; Y0 += w * c[i]; }
    float det = A * D - E * E; if (det < 1e-4) break; e0 = clamp((X * D - Y0 * E) / det, 0.0, 1.0); e1 = clamp((Y0 * A - X * E) / det, 0.0, 1.0);
  }
  ivec4 q0 = ivec4(round(e0 * 255.0)), q1 = ivec4(round(e1 * 255.0)); if (q1.r + q1.g + q1.b < q0.r + q0.g + q0.b) { ivec4 s = q0; q0 = q1; q1 = s; } // the order of the ends means something
  e0 = vec4(q0) / 255.0; e1 = vec4(q1) / 255.0; vec4 v = e1 - e0; float vv = max(dot(v, v), 1e-9);
  B[0] = B[1] = B[2] = B[3] = 0u; put(alpha ? 0x42u : 0x53u, 0, 11); put(alpha ? 12u : 8u, 13, 4); int p = 17;
  for (int i = 0; i < (alpha ? 4 : 3); i++) { put(uint(q0[i]), p, 8); put(uint(q1[i]), p + 8, 8); p += 16; }
  int n = alpha ? 2 : 3; for (int i = 0; i < 16; i++) { int w = int(round(clamp(dot(c[i] - e0, v) / vv, 0.0, 1.0) * float(top))); for (int j = 0; j < n; j++) if (((w >> j) & 1) == 1) { int s = 127 - (i * n + j); B[s >> 5] |= 1u << (s & 31); } }
  o = uvec4(B[0], B[1], B[2], B[3]);
}`.replace('uniform float srgb;', 'uniform float srgb, Y;');

const W = 256, H = 1040; // blocks: pictures up to 1024 across, all their smaller levels below one another
let gl = null, X = null;
const still = (im) => (typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap) || (typeof HTMLImageElement !== 'undefined' && im instanceof HTMLImageElement);
export const squeezed = { n: 0, was: 0, now: 0 };

// must run before anything is drawn: from then on a squeezed texture is bound wherever the original is asked for
export function squeezeContext(renderer) {
  gl = renderer.getContext(); const ext = gl.getExtension('WEBGL_compressed_texture_astc'); if (!ext) return false;
  const bind = gl.bindTexture.bind(gl), del = gl.deleteTexture.bind(gl); gl.bindTexture = (k, t) => bind(k, t?.squeezed || t); gl.deleteTexture = (t) => { if (t?.squeezed) del(t.squeezed); else del(t); };
  const sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); return o; }, p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error('squeeze: ' + gl.getProgramInfoLog(p) + [].concat(gl.getAttachedShaders(p)).map((s) => gl.getShaderInfoLog(s)).join()); return false; }
  X = { p, bind, del, make: sh, srgbFormat: ext.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR, format: ext.COMPRESSED_RGBA_ASTC_4x4_KHR, aniso: gl.getExtension('EXT_texture_filter_anisotropic'), u: Object.fromEntries(['t', 'L', 'srgb', 'Y'].map((n) => [n, gl.getUniformLocation(p, n)])) }; return true;
}
function target() {
  X.rt = gl.createTexture(); X.fb = gl.createFramebuffer(); X.va = gl.createVertexArray(); X.bind(gl.TEXTURE_2D, X.rt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, W, H); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, X.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, X.rt, 0); X.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
}
// the squeezed copy of a texture, or null when the chip or the browser objects
function encode(tex, w, h, levels, srgb) {
  const f = srgb ? X.srgbFormat : X.format; while (gl.getError()); // what others left behind
  gl.bindFramebuffer(gl.FRAMEBUFFER, X.fb); gl.useProgram(X.p); gl.bindVertexArray(X.va); X.bind(gl.TEXTURE_2D, tex); gl.uniform1i(X.u.t, 0); gl.uniform1f(X.u.srgb, srgb ? 1 : 0);
  const S = []; let y = 0; for (let l = 0; l < levels; l++) { const a = Math.max(1, w >> l), b = Math.max(1, h >> l), bw = Math.ceil(a / 4), bh = Math.ceil(b / 4); S.push([a, b, bw, bh, y]); gl.viewport(0, y, bw, bh); gl.uniform3i(X.u.L, a, b, l); gl.uniform1f(X.u.Y, y); gl.drawArrays(gl.TRIANGLES, 0, 3); y += bh; }
  const data = new Uint32Array(S[0][2] * y * 4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.readPixels(0, 0, S[0][2], y, gl.RGBA_INTEGER, gl.UNSIGNED_INT, data);
  const P = [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER, gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].map((k) => [k, gl.getTexParameter(gl.TEXTURE_2D, k)]), an = X.aniso && gl.getTexParameter(gl.TEXTURE_2D, X.aniso.TEXTURE_MAX_ANISOTROPY_EXT);
  const n = gl.createTexture(); X.bind(gl.TEXTURE_2D, n); gl.texStorage2D(gl.TEXTURE_2D, levels, f, w, h); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
  S.forEach(([a, b, bw, bh, y0], l) => { let d = data.subarray(y0 * S[0][2] * 4, (y0 + bh) * S[0][2] * 4); if (bw !== S[0][2]) { const q = new Uint32Array(bw * bh * 4); for (let r = 0; r < bh; r++) q.set(d.subarray(r * S[0][2] * 4, (r * S[0][2] + bw) * 4), r * bw * 4); d = q; } gl.compressedTexSubImage2D(gl.TEXTURE_2D, l, 0, 0, a, b, f, d); });
  for (const [k, v] of P) gl.texParameteri(gl.TEXTURE_2D, k, v); if (an > 1) gl.texParameterf(gl.TEXTURE_2D, X.aniso.TEXTURE_MAX_ANISOTROPY_EXT, an);
  if (gl.getError()) { X.del(n); return null; } squeezed.now += data.byteLength; return n;
}
// One known picture, squeezed and read back, once as colour and once as plain numbers, a third of it half transparent. Every phone decides for itself.
function check() {
  const N = 32, src = new Uint8Array(N * N * 4), at = (i) => { const x = i % N, y = i / N | 0; return [60 + x * 5, 40 + y * 6, 200 - x * 2 - y * 2, y > 19 ? 90 + x * 3 : 255]; }; for (let i = 0; i < N * N; i++) src.set(at(i), i * 4);
  const p = gl.createProgram(); gl.attachShader(p, X.make(gl.VERTEX_SHADER, VS)); gl.attachShader(p, X.make(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; uniform sampler2D t; uniform float srgb; out vec4 o; void main() { o = texelFetch(t, ivec2(gl_FragCoord.xy), 0); if (srgb > 0.5) o.rgb = mix(o.rgb * 12.92, 1.055 * pow(max(o.rgb, 1e-6), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, o.rgb)); }')); gl.linkProgram(p);
  const rt = gl.createTexture(), fb = gl.createFramebuffer(); X.bind(gl.TEXTURE_2D, rt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, N, N); let good = gl.getProgramParameter(p, gl.LINK_STATUS);
  for (const srgb of [true, false]) { if (!good) break;
    const a = gl.createTexture(); X.bind(gl.TEXTURE_2D, a); gl.texStorage2D(gl.TEXTURE_2D, 1, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, N, N); for (const k of [gl.UNPACK_FLIP_Y_WEBGL, gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL]) gl.pixelStorei(k, false); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); const b = encode(a, N, N, 1, srgb); X.del(a); if (!b) { good = false; break; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rt, 0); gl.viewport(0, 0, N, N); gl.useProgram(p); gl.bindVertexArray(X.va); X.bind(gl.TEXTURE_2D, b); gl.uniform1i(gl.getUniformLocation(p, 't'), 0); gl.uniform1f(gl.getUniformLocation(p, 'srgb'), srgb ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const got = new Uint8Array(N * N * 4); gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, got); X.del(b); let sum = 0, worst = 0; for (let i = 0; i < got.length; i++) { const d = Math.abs(got[i] - src[i]); sum += d; worst = Math.max(worst, d); }
    squeezed.check = [...(squeezed.check || []), +(sum / got.length).toFixed(2), worst]; if (gl.getError() || sum / got.length > 4 || worst > 40) good = false;
  }
  X.del(rt); gl.deleteFramebuffer(fb); gl.deleteProgram(p); return !!good;
}
export function squeeze(renderer, t) {
  if (!X || X.ok === false || !(still(t.image) || t.userData.still) || t.type !== 1009 || t.format !== 1023 || t.isCubeTexture || t.isRenderTargetTexture) return 0;
  const w = t.image.width, h = t.image.height, tex = renderer.properties.get(t).__webglTexture; if (!tex || tex.squeezed || w * h < 16384 || w > W * 4 || h > 2048) return 0;
  const levels = t.generateMipmaps ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, srgb = t.colorSpace === 'srgb';
  for (const k of [gl.SCISSOR_TEST, gl.DEPTH_TEST, gl.BLEND, gl.CULL_FACE, gl.STENCIL_TEST]) gl.disable(k); gl.colorMask(true, true, true, true); gl.activeTexture(gl.TEXTURE0);
  if (!X.rt) { target(); if (X.ok) X.ok = check(); if (!X.ok) console.warn('squeeze: this graphics chip does not pass the check, pictures stay as they are'); }
  if (X.ok) {
    const n = encode(tex, w, h, levels, srgb); if (!n) { X.ok = false; } else {
    X.del(tex); tex.squeezed = n; squeezed.n++; squeezed.was += w * h * (levels > 1 ? 16 / 3 : 4); }
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); renderer.resetState(); return 1;
}
export function squeezeEnd() { if (!X?.rt) return; X.del(X.rt); gl.deleteFramebuffer(X.fb); gl.deleteVertexArray(X.va); X.rt = null; }
