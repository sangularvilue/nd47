// Pictures are squeezed to a quarter of their size on the graphics card itself. Computers: BC7, one line of 16 colours per block with ends of 7 bits and one more (mode 6), closer to the picture.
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
  vec4 e0 = clamp(m + d * a0, 0.0, 1.0), e1 = clamp(m + d * a1, 0.0, 1.0); int top = TOP;
  for (int k = 0; k < 2; k++) { // the best two ends for the steps chosen
    vec4 v = e1 - e0; float vv = max(dot(v, v), 1e-9), A = 0.0, D = 0.0, E = 0.0; vec4 X = vec4(0.0), Y0 = vec4(0.0);
    for (int i = 0; i < 16; i++) { float w = round(clamp(dot(c[i] - e0, v) / vv, 0.0, 1.0) * float(top)) / float(top), u = 1.0 - w; A += u * u; D += w * w; E += u * w; X += u * c[i]; Y0 += w * c[i]; }
    float det = A * D - E * E; if (det < 1e-4) break; e0 = clamp((X * D - Y0 * E) / det, 0.0, 1.0); e1 = clamp((Y0 * A - X * E) / det, 0.0, 1.0);
  }
  OUT
}`.replace('uniform float srgb;', 'uniform float srgb, Y;');

const ASTC = `ivec4 q0 = ivec4(round(e0 * 255.0)), q1 = ivec4(round(e1 * 255.0)); if (q1.r + q1.g + q1.b < q0.r + q0.g + q0.b) { ivec4 s = q0; q0 = q1; q1 = s; } // the order of the ends means something
  e0 = vec4(q0) / 255.0; e1 = vec4(q1) / 255.0; vec4 v = e1 - e0; float vv = max(dot(v, v), 1e-9);
  B[0] = B[1] = B[2] = B[3] = 0u; put(alpha ? 0x42u : 0x53u, 0, 11); put(alpha ? 12u : 8u, 13, 4); int p = 17;
  for (int i = 0; i < (alpha ? 4 : 3); i++) { put(uint(q0[i]), p, 8); put(uint(q1[i]), p + 8, 8); p += 16; }
  int n = alpha ? 2 : 3; for (int i = 0; i < 16; i++) { int w = int(round(clamp(dot(c[i] - e0, v) / vv, 0.0, 1.0) * float(top))); for (int j = 0; j < n; j++) if (((w >> j) & 1) == 1) { int s = 127 - (i * n + j); B[s >> 5] |= 1u << (s & 31); } }
  o = uvec4(B[0], B[1], B[2], B[3]);`;
const BC7 = `ivec4 q0, q1; int P[2]; // both ends: seven bits a channel and one last bit for all four
  for (int e = 0; e < 2; e++) { vec4 v = (e == 0 ? e0 : e1) * 255.0; float best = 1e9; for (int p = alpha ? 0 : 1; p < 2; p++) { ivec4 q = clamp(ivec4(round((v - float(p)) * 0.5)), 0, 127); vec4 d = v - vec4(q * 2 + p); float s = dot(d, d); if (s < best) { best = s; P[e] = p; if (e == 0) q0 = q; else q1 = q; } } }
  e0 = vec4(q0 * 2 + P[0]) / 255.0; e1 = vec4(q1 * 2 + P[1]) / 255.0; vec4 v = e1 - e0; float vv = max(dot(v, v), 1e-9); int ix[16];
  for (int i = 0; i < 16; i++) ix[i] = int(round(clamp(dot(c[i] - e0, v) / vv, 0.0, 1.0) * 15.0));
  if (ix[0] > 7) { ivec4 s = q0; q0 = q1; q1 = s; int k = P[0]; P[0] = P[1]; P[1] = k; for (int i = 0; i < 16; i++) ix[i] = 15 - ix[i]; } // the first texel's step has three bits
  B[0] = B[1] = B[2] = B[3] = 0u; put(64u, 0, 7); int p = 7; for (int i = 0; i < 4; i++) { put(uint(q0[i]), p, 7); put(uint(q1[i]), p + 7, 7); p += 14; } put(uint(P[0]), 63, 1); put(uint(P[1]), 64, 1);
  p = 65; for (int i = 0; i < 16; i++) { int n = i == 0 ? 3 : 4; put(uint(ix[i]), p, n); p += n; }
  o = uvec4(B[0], B[1], B[2], B[3]);`;
// One channel (the painted signs, the clouds): BC4, half a byte a texel, both ends in 8 bits and eight steps between them. A texel of the target holds two blocks side by side
const ONE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D t; uniform ivec3 L; uniform float srgb, Y; layout(location = 0) out uvec4 o; uint B[2];
void put(uint v, int at, int n) { int w = at >> 5, s = at & 31; B[w] |= v << s; if (s + n > 32) B[w + 1] |= v >> (32 - s); }
uvec2 block(ivec2 b) { int c[16], lo = 255, hi = 0; for (int i = 0; i < 16; i++) { c[i] = int(round(texelFetch(t, min(b + ivec2(i & 3, i >> 2), L.xy - 1), L.z).r * 255.0)); lo = min(lo, c[i]); hi = max(hi, c[i]); }
  B[0] = B[1] = 0u; put(uint(hi), 0, 8); put(uint(lo), 8, 8); if (hi > lo) for (int i = 0; i < 16; i++) { int k = (2 * (hi - c[i]) * 7 + hi - lo) / (2 * (hi - lo)); put(k == 0 ? 0u : k == 7 ? 1u : uint(k + 1), 16 + i * 3, 3); } return uvec2(B[0], B[1]); }
void main() { ivec2 b = ivec2(int(gl_FragCoord.x) * 8, int(gl_FragCoord.y - 0.5 - Y) * 4); uvec2 p = block(b), q = block(b + ivec2(4, 0)); o = uvec4(p, q); }`;
const STACK = (f) => f.replace('highp sampler2D;', 'highp sampler2DArray;').replace('uniform sampler2D t;', 'uniform sampler2DArray t; uniform int layer;').replace('min(p, L.xy - 1), L.z)', 'ivec3(min(p, L.xy - 1), layer), L.z)');
let W = 256, H = 1040; // blocks: pictures up to 1024 across (computers 2048), all their smaller levels below one another
let gl = null, X = null;
const still = (im) => (typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap) || (typeof HTMLImageElement !== 'undefined' && im instanceof HTMLImageElement);
export const squeezed = { n: 0, of: 0, was: 0, now: 0, s: 0, left: 0 }; // done, asked for, bytes before and after, seconds by the measured pace, bytes left as they were for want of time
const LIMIT = /[?&]squeeze\b/.test(globalThis.location?.search || '') ? Infinity : 8; // seconds squeezing may add to the start; ?squeeze: no limit, for counting where all is drawn in software

// must run before anything is drawn: from then on a squeezed texture is bound wherever the original is asked for
export function squeezeContext(renderer, big = false) {
  gl = renderer.getContext(); const bc = big && gl.getExtension('EXT_texture_compression_bptc'), ext = bc || gl.getExtension('WEBGL_compressed_texture_astc'); if (!ext) return false; if (big) [W, H] = [1024, 2080];
  const bind = gl.bindTexture.bind(gl), del = gl.deleteTexture.bind(gl); gl.bindTexture = (k, t) => bind(k, t?.squeezed || t); gl.deleteTexture = (t) => { if (t?.squeezed) del(t.squeezed); else del(t); };
  const sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); return o; }, body = FS.replace('TOP', bc ? '15' : 'alpha ? 3 : 7').replace('OUT', () => (bc ? BC7 : ASTC));
  const make = (fs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error('squeeze: ' + gl.getProgramInfoLog(p) + [].concat(gl.getAttachedShaders(p)).map((s) => gl.getShaderInfoLog(s)).join()); return null; } return { p, u: Object.fromEntries(['t', 'L', 'srgb', 'Y', 'layer'].map((n) => [n, gl.getUniformLocation(p, n)])) }; };
  const flat = make(body); if (!flat) return false;
  const red = bc && gl.getExtension('EXT_texture_compression_rgtc');
  X = { bc: !!bc, red: red ? red.COMPRESSED_RED_RGTC1_EXT : 0, get one() { return (this.sole ??= make(ONE) || false); }, direct: !!bc, pace: 0, flat, get stack() { return (this.many ??= make(STACK(body)) || false); }, bind, del, make: sh, srgbFormat: bc ? bc.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT : ext.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR, format: bc ? bc.COMPRESSED_RGBA_BPTC_UNORM_EXT : ext.COMPRESSED_RGBA_ASTC_4x4_KHR, aniso: gl.getExtension('EXT_texture_filter_anisotropic') }; return true;
}
function target() {
  X.rt = gl.createTexture(); X.fb = gl.createFramebuffer(); X.va = gl.createVertexArray(); X.bind(gl.TEXTURE_2D, X.rt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, W, H); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, X.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, X.rt, 0); X.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
}
// the squeezed copy of a texture, or null when the chip or the browser objects; depth: the layers of a stack
function encode(tex, w, h, levels, srgb, depth = 0, one = false) {
  const f = one ? X.red : srgb ? X.srgbFormat : X.format, Z = one ? 8 : 16 /* bytes a block */, across = (n) => (one ? Math.ceil(n / 2) : n), K = depth ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, { p, u } = one ? X.one : depth ? X.stack : X.flat; if (!p) return null; while (gl.getError()); // what others left behind
  const S = []; let y = 0; for (let l = 0; l < levels; l++) { const a = Math.max(1, w >> l), b = Math.max(1, h >> l), bw = Math.ceil(a / 4), bh = Math.ceil(b / 4); S.push([a, b, bw, bh, y]); y += bh; } if (y > H) return null;
  const line = across(S[0][2]) * 16, data = X.direct ? null : new Uint32Array(line / 4 * y), hold = X.direct && gl.createBuffer(), n = gl.createTexture(); X.bind(K, tex); const P = [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER, gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].map((k) => [k, gl.getTexParameter(K, k)]), an = X.aniso && gl.getTexParameter(K, X.aniso.TEXTURE_MAX_ANISOTROPY_EXT);
  X.bind(K, n); if (depth) gl.texStorage3D(K, levels, f, w, h, depth); else gl.texStorage2D(K, levels, f, w, h); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  if (hold) { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, hold); gl.bufferData(gl.PIXEL_PACK_BUFFER, line * y, gl.STREAM_COPY); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, X.fb); gl.useProgram(p); gl.bindVertexArray(X.va); gl.uniform1i(u.t, 0); gl.uniform1f(u.srgb, srgb ? 1 : 0);
  for (let z = 0; z < Math.max(1, depth); z++) {
    X.bind(K, tex); if (depth) gl.uniform1i(u.layer, z); S.forEach(([a, b, bw, bh, y0], l) => { gl.viewport(0, y0, across(bw), bh); gl.uniform3i(u.L, a, b, l); gl.uniform1f(u.Y, y0); gl.drawArrays(gl.TRIANGLES, 0, 3); });
    for (const [, , bw, bh] of S) squeezed.now += bw * bh * Z;
    if (hold) { // from the frame buffer into the squeezed picture without a way through main memory: the page never waits for the card
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, hold); for (const [, , bw, bh, y0] of S) gl.readPixels(0, y0, across(bw), bh, gl.RGBA_INTEGER, gl.UNSIGNED_INT, y0 * line); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      X.bind(K, n); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, hold); S.forEach(([a, b, bw, bh, y0], l) => { if (depth) gl.compressedTexSubImage3D(K, l, 0, 0, z, a, b, 1, f, bw * bh * 16, y0 * line); else gl.compressedTexSubImage2D(K, l, 0, 0, a, b, f, bw * bh * Z, y0 * line); }); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); continue;
    }
    if (one) { X.del(n); return null; } gl.readPixels(0, 0, S[0][2], y, gl.RGBA_INTEGER, gl.UNSIGNED_INT, data); X.bind(K, n);
    S.forEach(([a, b, bw, bh, y0], l) => { let d = data.subarray(y0 * S[0][2] * 4, (y0 + bh) * S[0][2] * 4); if (bw !== S[0][2]) { const q = new Uint32Array(bw * bh * 4); for (let r = 0; r < bh; r++) q.set(d.subarray(r * S[0][2] * 4, (r * S[0][2] + bw) * 4), r * bw * 4); d = q; } if (depth) gl.compressedTexSubImage3D(K, l, 0, 0, z, a, b, 1, f, d); else gl.compressedTexSubImage2D(K, l, 0, 0, a, b, f, d); });
  }
  if (hold) gl.deleteBuffer(hold); for (const [k, v] of P) gl.texParameteri(K, k, v); if (an > 1) gl.texParameterf(K, X.aniso.TEXTURE_MAX_ANISOTROPY_EXT, an);
  if (gl.getError()) { X.del(n); return null; } return n;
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
  if (good && X.red && X.direct) { // the same for one channel; when that fails only those pictures stay as they are
    const a = gl.createTexture(), one = src.filter((_, i) => i % 4 === 0); X.bind(gl.TEXTURE_2D, a); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, N, N); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RED, gl.UNSIGNED_BYTE, one); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    const b = encode(a, N, N, 1, false, 0, true); X.del(a); let worst = 255; if (b) { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rt, 0); gl.viewport(0, 0, N, N); gl.useProgram(p); gl.bindVertexArray(X.va); X.bind(gl.TEXTURE_2D, b); gl.uniform1i(gl.getUniformLocation(p, 't'), 0); gl.uniform1f(gl.getUniformLocation(p, 'srgb'), 0); gl.drawArrays(gl.TRIANGLES, 0, 3); const got = new Uint8Array(N * N * 4); gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, got); X.del(b); worst = one.reduce((m, v, i) => Math.max(m, Math.abs(v - got[i * 4])), 0); }
    squeezed.check.push(worst); if (gl.getError() || worst > 4) X.red = 0;
  }
  X.del(rt); gl.deleteFramebuffer(fb); gl.deleteProgram(p); return !!good;
}
// stacks: 'all', or only the ones in colour ('colour'), or none: a surface map with four unlike channels loses more than a picture
const mipped = (t) => t.generateMipmaps || t.mipmaps?.length > 1;
function fits(t, stacks, bake) {
  const arr = t.isDataArrayTexture, one = t.format === 1028 && !!X?.red && X.direct && stacks === 'all'; if (!X || X.ok === false || t.type !== 1009 || (t.format !== 1023 && !one) || t.isCubeTexture || (t.isRenderTargetTexture && !bake) || t.userData.live || t.userData.exact) return null;
  const srgb = t.colorSpace === 'srgb'; if (arr ? !(stacks === 'all' || (stacks && srgb)) || !X.stack : !(still(t.image) || t.userData.still || (bake && mipped(t)) || (stacks && mipped(t) && ((t.isDataTexture && (srgb || stacks === 'all')) || t.isCanvasTexture || t.image instanceof HTMLCanvasElement)))) return null;
  const n0 = !(t.image.width > 1) && t.userData.size, w = n0 || t.image.width, h = n0 || t.image.height /* a square canvas that was emptied once it was uploaded */, depth = arr ? t.image.depth : 0; if (w * h < 16384 || w > W * 4 || h > H * (one ? 1.97 : 1.96) || (one && ((w & (w - 1)) || (mipped(t) && w !== h))) || (X.bc && ((w | h) & 3))) return null; // BC7 wants whole blocks
  const levels = t.generateMipmaps ? Math.floor(Math.log2(Math.max(w, h))) + 1 : t.isDataTexture ? Math.max(1, t.mipmaps.length) : 1; return { arr, one, srgb, w, h, depth, levels, s: w * h / 16 * (levels > 1 ? 4 / 3 : 1) * (depth || 1) * X.pace };
}
// How long this card takes for a block, tried out once before anything else is drawn: a graphics card needs an instant for the whole campus, one that is worked out by the processor minutes.
// Computers only: a phone needs every picture squeezed to stay alive, however long it takes.
export async function tryOut(renderer) {
  if (!X?.bc) return; const run = async (n) => {
    const src = new Uint32Array(n * n); for (let i = 0, v = 1; i < src.length; i++) { v = Math.imul(v, 1664525) + 1013904223 | 0; src[i] = v | 0xff000000; }
    const a = gl.createTexture(); X.bind(gl.TEXTURE_2D, a); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, n, n); for (const k of [gl.UNPACK_FLIP_Y_WEBGL, gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL]) gl.pixelStorei(k, false); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(src.buffer));
    await idle(renderer); quiet(); const t = performance.now(), b = encode(a, n, n, 1, false); gl.bindFramebuffer(gl.FRAMEBUFFER, null); renderer.resetState(); await idle(renderer, 2); const s = (performance.now() - t) / 1000; X.del(a); if (b) X.del(b); renderer.resetState(); return s / (n * n / 16);
  };
  quiet(); ready(); if (X.ok) { X.pace = await run(1024); if (X.pace * 65536 < 0.1) X.pace = Math.min(X.pace, await run(2048)); } // the larger one: a wait is told in steps of some milliseconds
  squeezed.now = 0; squeezeEnd(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); renderer.resetState();
}
const quiet = () => { for (const k of [gl.SCISSOR_TEST, gl.DEPTH_TEST, gl.BLEND, gl.CULL_FACE, gl.STENCIL_TEST, gl.SAMPLE_ALPHA_TO_COVERAGE, gl.SAMPLE_COVERAGE, gl.RASTERIZER_DISCARD]) gl.disable(k); gl.colorMask(true, true, true, true); gl.activeTexture(gl.TEXTURE0); };
function ready() { if (X.rt) return; target(); if (!X.ok || X.checked) return; X.checked = true; X.ok = check(); if (!X.ok && X.direct) { X.direct = false; X.ok = check(); } if (!X.ok) console.warn('squeeze: this graphics chip does not pass the check, pictures stay as they are'); }
// the ones to squeeze out of many: all, or where that would take too long the largest that can be done in time
export function choose(tex, stacks) {
  const l = []; let sum = 0; for (const t of tex) { const q = fits(t, stacks); if (q) { l.push([t, q.s]); sum += q.s; } } if (squeezed.s + sum <= LIMIT) return null;
  const out = new Set(); let left = LIMIT - squeezed.s; for (const [t, s] of l.sort((a, b) => b[1] - a[1])) if (s <= left) { left -= s; out.add(t); } return out;
}
export function squeeze(renderer, t, stacks = '', bake = false, picked = null) {
  const q = fits(t, stacks, bake); if (!q) return 0; const { arr, one, srgb, w, h, depth, levels, s } = q, size = w * h * (depth || 1) * (levels > 1 ? 4 / 3 : 1) * (one ? 1 : 4), tex = renderer.properties.get(t).__webglTexture; if (!tex || tex.squeezed) return 0;
  squeezed.of++; if (picked ? !picked.has(t) : squeezed.s + s > LIMIT * (bake ? 0.5 : 1)) { squeezed.left += size; return 0; } // what is drawn while the campus is built comes first and must leave something for the rest
  quiet(); ready(); squeezed.s += s;
  if (X.ok) {
    const n = encode(tex, w, h, levels, srgb, depth, one); if (!n) { if (one) X.red = 0; else if (!arr) X.ok = false; } else {
    X.del(tex); tex.squeezed = n; squeezed.n++; if (!arr && !bake && !still(t.image)) fresh(t); squeezed.was += size; }
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); renderer.resetState(); return 1;
}
// a drawing or a table that changes after all: it goes up again from the start, as it is
function fresh(t) { Object.defineProperty(t, 'needsUpdate', { configurable: true, set(v) { if (v !== true) return; delete t.needsUpdate; t.dispose(); t.needsUpdate = true; } }); }
// for src/baked.js: a picture drawn once on the card. Its frame buffers must be gone
export function squeezeBake(renderer, t) { if (!X?.bc) return; const rt = renderer.getRenderTarget(); if (squeeze(renderer, t, '', true)) { squeezeEnd(); renderer.setRenderTarget(rt); } }
// everything asked for so far is drawn and linked: reading a picture back before that would hold the page until it is
export async function idle(renderer, step = 20) { const g = renderer.getContext(), f = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!f) return; g.flush(); for (let i = 0; i < 120000 / step; i++) { const s = g.clientWaitSync(f, 0, 0); if (s !== g.TIMEOUT_EXPIRED) break; await new Promise((r) => setTimeout(r, step)); } g.deleteSync(f); }
export function squeezeEnd() { if (!X?.rt) return; X.del(X.rt); gl.deleteFramebuffer(X.fb); gl.deleteVertexArray(X.va); X.rt = null; }
