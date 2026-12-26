// The people kit: any body of one build in any clip, dressed from single garments, coloured per person. A garment is bones plus a few fold shapes (tools/people2/kit.py), so
// clips blend, heads turn and hands hold things; three triangle lists over the same corners serve near, middle and far.
import * as THREE from 'three';
import { patch } from '../materials.js';
import { makeHead } from './head.js';
const DIR = new URL('../../assets/kit/', import.meta.url).href, W = 1024, MAXC = 32, SWAY = 75;
const get = async (f) => { const r = await fetch(DIR + f); if (!r.ok) throw new Error('kit ' + f + ' ' + r.status); let b = await r.arrayBuffer(); if (new Uint8Array(b, 0, 1)[0] === 0x1f) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); const n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), T = { Float32Array, Int16Array, Int8Array, Uint8Array, Uint16Array, Int32Array }; return { H, get: (k) => new T[H.buf[k][2]](b.slice(4 + n + H.buf[k][0], 4 + n + H.buf[k][0] + H.buf[k][1] * T[H.buf[k][2]].BYTES_PER_ELEMENT)) }; };
const sum = (a, row) => { for (let o = 0; o < a.length; o += row) for (let i = o + 1; i < o + row; i++) a[i] += a[i - 1]; return a; };
const tex = (a, w, h, f, t, int) => { const x = new THREE.DataTexture(a, w, h, f, t); x.minFilter = x.magFilter = THREE.NearestFilter; x.generateMipmaps = false; if (int) x.internalFormat = int; x.needsUpdate = true; return x; };
export async function loadRig(sex) {
  const { H, get: g } = await get(`kit_${sex}_rig.bin.gz`), B = H.bones.length, F = H.frames, q = g('q'), t = g('t'), m = new Float32Array(F * B * 12), run = (a, c) => { for (let k = 0; k < c * B; k++) for (let f = 1; f < F; f++) a[k * F + f] += a[k * F + f - 1]; return a; }; run(q, 4); run(t, 3); const at = (a, c, b, f) => a[(c * B + b) * F + f], M = new THREE.Matrix4(), Q = new THREE.Quaternion();
  for (let f = 0; f < F; f++) for (let b = 0; b < B; b++) { Q.set(at(q, 0, b, f), at(q, 1, b, f), at(q, 2, b, f), at(q, 3, b, f)).normalize(); M.makeRotationFromQuaternion(Q); const e = M.elements, o = (f * B + b) * 12; for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) m[o + i * 4 + j] = e[j * 4 + i]; m[o + i * 4 + 3] = at(t, i, b, f) * 1e-4; } }
  return { H, B, F, m, feet: g('feet'), at: (n) => H.bones.indexOf(n), garments: {} };
}
// one body, many builds: every limb gets its own thickness and length, and what hangs on it moves along; skin and all clothes follow alike.
// build: { sh: wider shoulders (m, each side), chest: [across, deep], belly: [across, deep], trunk: length, leg: length, thigh, calf, arm: thickness }
const LIMB = (n) => { const s = n.endsWith('_l') ? '_l' : n.endsWith('_r') ? '_r' : ''; return /^(jaw|teeth|tongue|eye|head)/.test(n) ? 'head' : /^neck/.test(n) ? 'neck' : /^(hand|pinky|ring|middle|index|thumb)/.test(n) ? 'hand' + s : /^(foot|ball)/.test(n) ? 'foot' + s : /^(thigh|calf|upperarm|lowerarm)/.test(n) ? n.split('_')[0] + s : n === 'body_world' ? 'pelvis' : n === 'spine_0' ? 'spine_1' : n; };
const ORDER = ['pelvis', 'spine_1', 'spine_2', 'spine_3', 'neck', 'head', ...['_l', '_r'].flatMap((s) => ['clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot'].map((a) => a + s))], UP = { spine_1: 'pelvis', spine_2: 'spine_1', spine_3: 'spine_2', neck: 'spine_3', head: 'neck', clavicle: 'spine_3', upperarm: 'clavicle', lowerarm: 'upperarm', hand: 'lowerarm', thigh: 'pelvis', calf: 'thigh', foot: 'calf' }, NEXT = { upperarm: 'lowerarm', lowerarm: 'hand', thigh: 'calf', calf: 'foot' };
function buildOf(R, b) {
  const J = (n) => R.H.joints[R.at(n)], c = b.chest || [1, 1], y = b.belly || [1, 1], t = b.trunk || 1, th = b.thigh || 1, ar = b.arm || 1, L = {};
  for (const n of ORDER) { const s = /_[lr]$/.test(n) ? n.slice(-2) : '', k = s ? n.slice(0, -2) : n, up = UP[k] && (UP[k] + (s && !/^(spine|pelvis)/.test(UP[k]) ? s : '')), j = J(n); let S = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    if (NEXT[k]) { const e = J(NEXT[k] + s), d = [0, 1, 2].map((i) => e[i] - j[i]), l = Math.hypot(...d), w = k === 'thigh' ? th : k === 'calf' ? b.calf || (1 + th) / 2 : ar, len = k === 'thigh' || k === 'calf' ? b.leg || 1 : 1; S = S.map((v, i) => v * w + (len - w) * d[i % 3] * d[(i / 3) | 0] / l / l); }
    else if (/^(pelvis|spine)/.test(k)) { const q = k === 'pelvis' ? [(y[0] + th) / 2, 1, (y[1] + th) / 2] : k === 'spine_1' ? [y[0], t, y[1]] : k === 'spine_2' ? [(y[0] + c[0]) / 2, t, (y[1] + c[1]) / 2] : [c[0], t, c[1]]; S = [q[0], 0, 0, 0, q[1], 0, 0, 0, q[2]]; }
    L[n] = { S, up, j, off: k === 'upperarm' ? (s === '_l' ? 1 : -1) * (b.sh || 0) : 0, o: R.at(n) * 12, A: [0, 1, 2].map((r) => j[r] - S[r * 3] * j[0] - S[r * 3 + 1] * j[1] - S[r * 3 + 2] * j[2]), t: [0, 0, 0] }; }
  return { L, of: R.H.bones.map((n) => L[LIMB(n)]) };
}
function applyBuild(B, m, row) {
  const at = (l, x, y, z, r) => m[row + l.o + r * 4] * x + m[row + l.o + r * 4 + 1] * y + m[row + l.o + r * 4 + 2] * z + m[row + l.o + r * 4 + 3], L = B.L;
  for (const n of ORDER) { const l = L[n], u = L[l.up]; if (!u) { l.t.fill(0); continue; } const [x, y, z] = l.j, S = u.S, A = u.A, X = x + l.off, a = S[0] * X + S[1] * y + S[2] * z + A[0], b = S[3] * X + S[4] * y + S[5] * z + A[1], c = S[6] * X + S[7] * y + S[8] * z + A[2]; for (let r = 0; r < 3; r++) l.t[r] = u.t[r] + at(u, a, b, c, r) - at(u, x, y, z, r); }
  const fl = L.foot_l.t, fr = L.foot_r.t, lift = fl[1] + fr[1] < 0 ? -Math.min(fl[1], fr[1]) : -Math.max(fl[1], fr[1]);
  for (let i = 0; i < B.of.length; i++) { const l = B.of[i], S = l.S, A = l.A, o = row + i * 12; for (let r = 0; r < 3; r++) { const e = o + r * 4, a = m[e], b = m[e + 1], c = m[e + 2]; m[e + 3] += a * A[0] + b * A[1] + c * A[2] + l.t[r] + (r === 1 ? lift : 0); m[e] = a * S[0] + b * S[3] + c * S[6]; m[e + 1] = a * S[1] + b * S[4] + c * S[7]; m[e + 2] = a * S[2] + b * S[5] + c * S[8]; } }
  return [fl, fr];
}
export async function loadGarment(R, name) { return (R.garments[name] ||= (async () => {
  const { H, get: g } = await get(`kit_${R.H.sex}_${name}.bin.gz`), N = H.verts, S = H.shapes, rows = Math.ceil(N / W), geo = new THREE.BufferGeometry(), flat = (a, c, T, k) => { const o = new T(N * c); for (let q = 0; q < c; q++) for (let i = 0; i < N; i++) o[i * c + q] = a[q * N + i] * k; return o; };
  // aN.w is the shade: 16 attributes is all a graphics card has
  geo.setAttribute('position', new THREE.BufferAttribute(flat(sum(g('base'), N), 3, Float32Array, 1e-4), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(flat(sum(g('nrm'), N), 3, Int8Array, 1), 3, true)); geo.setAttribute('aR', new THREE.BufferAttribute(flat(sum(g('aR'), N), 3, Float32Array, 1 / 8192), 3)); { const a = sum(g('aN'), N), o = sum(g('ao'), N), q = new Int8Array(N * 4); for (let i = 0; i < N; i++) { q[i * 4] = a[i]; q[i * 4 + 1] = a[N + i]; q[i * 4 + 2] = a[N * 2 + i]; q[i * 4 + 3] = o[i]; } geo.setAttribute('aN', new THREE.BufferAttribute(q, 4, true)); } geo.setAttribute('aK', new THREE.BufferAttribute(flat(sum(g('aK'), N), 4, Float32Array, 1 / 3500), 4));
  geo.setAttribute('aBi', new THREE.BufferAttribute(flat(g('bi'), 4, Uint8Array, 1), 4)); geo.setAttribute('aBw', new THREE.BufferAttribute(flat(sum(g('bw'), N), 4, Uint8Array, 1), 4, true));
  const sw = H.item?.chains?.length ? g('sway') : null; if (sw) geo.setAttribute('aSway', new THREE.BufferAttribute(sw, 4));
  // two texels a shape and corner: place and shade, direction
  const p = sum(g('fp'), N), n = sum(g('fn'), N), a = sum(g('fa'), N), d = new Int8Array(W * rows * S * 2 * 4); for (let s = 0; s < S; s++) for (let i = 0; i < N; i++) { const o = (s * 2 * rows * W + i) * 4; for (let c = 0; c < 3; c++) { d[o + c] = p[(s * 3 + c) * N + i]; d[o + W * rows * 4 + c] = n[(s * 3 + c) * N + i]; } d[o + 3] = a[s * N + i]; }
  const fold = tex(d, W, rows * S * 2, THREE.RGBAFormat, THREE.ByteType, 'RGBA8_SNORM'), ix = H.tris.map((_, l) => { const q = new Uint32Array(g('ix' + l)); for (let i = 1; i < q.length; i++) q[i] += q[i - 1]; return new THREE.BufferAttribute(N < 65536 ? new Uint16Array(q) : q, 1); });
  return { H, geo, fold, rows, ix, co: g('co'), S, bytes: d.byteLength };
})()); }
const VERT = `
  attribute vec3 aR; attribute vec4 aN, aK, aBi, aBw, iA, iB, iC; uniform highp sampler2D tState; uniform highp sampler2D tFold;
  #ifdef SWAY
  attribute vec4 aSway; uniform highp sampler2D tSway; vec3 kSway(float c, float x, int y) { int j = int(min(x, 3.0)), o = int(c + 0.5) * 5 + j; return mix(texelFetch(tSway, ivec2(o, y), 0).xyz, texelFetch(tSway, ivec2(o + 1, y), 0).xyz, x - float(j)); }
  #endif
  uniform vec4 uAt; uniform float uSp[SHAPES], uSn[SHAPES], uSa; vec3 kP, kN; float kA;
  void kBody() { int y = int(iC.x + 0.5); mat4 m = mat4(0.0); for (int k = 0; k < 4; k++) { float w = aBw[k]; if (w < 0.004) continue; int x = int(aBi[k] + 0.5) * 3; vec4 a = texelFetch(tState, ivec2(x, y), 0), b = texelFetch(tState, ivec2(x + 1, y), 0), c = texelFetch(tState, ivec2(x + 2, y), 0); m += w * mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0); }
    kP = position; kN = normal; kA = aN.w; int px = gl_VertexID & ${W - 1}, py = gl_VertexID >> ${Math.log2(W)}, R = int(uAt.y); vec4 c = vec4(0.0);
    for (int s = 0; s < USED; s++) { if ((s & 3) == 0) c = texelFetch(tState, ivec2(int(uAt.x) + (s >> 2), y), 0); float k = c[s & 3]; vec4 p = texelFetch(tFold, ivec2(px, py + s * 2 * R), 0) * 127.0; kP += p.xyz * (k * uSp[s]); kA += p.w * (k * uSa);
      #ifndef FLAT
      kN += texelFetch(tFold, ivec2(px, py + (s * 2 + 1) * R), 0).xyz * (127.0 * k * uSn[s]);
      #endif
    }
    vec3 kB = mat3(m) * normal; kP = (m * vec4(kP, 1.0)).xyz;
    #ifdef SWAY
    if (aSway.w > 0.0) { float x = aSway.w / 255.0 * 4.0; kP += mix(kSway(aSway.x, x, y), kSway(aSway.y, x, y), aSway.z / 255.0); }
    #endif
    kN = mat3(m) * kN; float kL = length(kN); kN = kL < 0.25 ? normalize(kB) : kN / kL; }`;
const FRAG = `
  uniform sampler2D tShoe, tShoeN; uniform highp sampler2DArray tFab; varying vec3 vR, vRN; varying vec4 vKd, vA, vB, vC; varying float vShade; float hTurn, hSkin, hFuzz, hRough, hSheen; vec3 hN;
  #if KIND == 8 || KIND == 14
  vec2 hPlaid(float sl) { if (sl > 0.5) { vec2 s = ARMA.xy, d = ARMA.zw - s, p = vec2(abs(vR.x), vR.z) - s; float dy = ARMB.y - ARMB.x, l = length(vec3(d, dy)), t = (dot(p, d) + (vR.y - ARMB.x) * dy) / l; d = normalize(d); return vec2(atan(dot(p, vec2(-d.y, d.x)), vR.y - mix(ARMB.x, ARMB.y, t / l)) * 0.052, vKd.z * l); } return vec2(mix(atan(vR.x, abs(vR.y) * 1.4) * 0.165, vR.x, smoothstep(PIT - 0.16, PIT, vR.z)), vR.z); }
  #endif
  float hH(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float hNo(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(hH(i), hH(i + vec2(1.0, 0.0)), f.x), mix(hH(i + vec2(0.0, 1.0)), hH(i + 1.0), f.x), f.y); }
  mat3 hFrame(vec3 N, vec3 P, vec2 uv) { vec3 q0 = dFdx(P), q1 = dFdy(P); vec2 s0 = dFdx(uv), s1 = dFdy(uv); vec3 a = cross(q1, N), b = cross(N, q0), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float d = max(dot(T, T), dot(B, B)), k = d == 0.0 ? 0.0 : inversesqrt(d); return mat3(T * k, B * k, N); }
  // weave from two planes of the flat garment
  vec4 hWeave(float id, float tile, vec3 N, vec3 P, out vec3 dn) { vec2 a = abs(vRN.xy); float k = smoothstep(0.42, 0.58, a.x / max(a.x + a.y, 1e-4)); vec2 u0 = vR.xz / tile, u1 = vR.yz / tile + 0.37; vec4 w0 = texture(tFab, vec3(u0, id)), w1 = texture(tFab, vec3(u1, id)); mat3 f0 = hFrame(N, P, u0), f1 = hFrame(N, P, u1); vec2 n0 = w0.rg * 2.0 - 1.0, n1 = w1.rg * 2.0 - 1.0; dn = (f0[0] * n0.x + f0[1] * n0.y) * (1.0 - k) + (f1[0] * n1.x + f1[1] * n1.y) * k; return mix(w0, w1, k); }
  float hLine(float d, float w) { float p = fwidth(d) + 1e-5; return (1.0 - smoothstep(w, w + p, abs(d))) * min(1.0, w * 2.0 / p + 0.25); }
  float hStitch(float d, float along) { return hLine(d, 0.0005) * smoothstep(0.15, 0.3, abs(fract(along / 0.0032) - 0.5) + fwidth(along) * 90.0); }
  float hSeg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)); }
  float hBox(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
  float hDigit(vec2 q, float n) { float two = n > 9.5 ? 1.0 : 0.0, x = q.x / 0.66 + 0.5 * (1.0 + two); if (x < 0.0 || x > 1.0 + two || abs(q.y) > 0.5) return 0.0; float d = two > 0.5 && x < 1.0 ? floor(n / 10.0) : mod(n, 10.0), cx = mod(d, 5.0), cy = floor(d / 5.0); vec2 c = vec2(fract(x), 0.5 - q.y); return textureLod(tFab, vec3((vec2(cx * 102.0, cy * 160.0) + vec2(c.x * 100.0 + 1.0, c.y * 158.0 + 1.0)) / 512.0, 10.0), 0.0).g; }
  vec3 hCloth(float id, vec3 dye, vec3 N, vec3 P, float nearK, inout vec3 dn) { // a real weave, yarn that is not one colour, and slow unevenness from wear and washing
    float tile = id < 0.5 ? 0.20 : id < 1.5 ? 0.13 : id < 2.5 ? 0.21 : id < 3.5 ? 0.20 : id < 4.5 ? 0.16 : id < 5.5 ? 0.30 : 0.30, dep = id < 0.5 ? 0.35 : id < 1.5 ? 0.30 : id < 2.5 ? 0.65 : id < 3.5 ? 0.5 : id < 4.5 ? 0.35 : 0.30; vec3 e; vec4 w = hWeave(id, tile, N, P, e); dn += e * dep * mix(0.35, 1.0, nearK); vec2 s = vR.xz + vRN.xy * 0.37 + vC.y;
    float yarn = hNo(s * vec2(900.0, 260.0)) * 0.55 + hNo(s * vec2(240.0, 700.0)) * 0.45, slow = hNo(s * 9.0) * 0.6 + hNo(s * 27.0) * 0.4, g = dot(dye, vec3(0.3, 0.6, 0.1)); vec3 c = dye * (id > 4.5 ? 0.85 + 0.3 * w.b : 0.74 + 0.52 * w.b); c *= 0.90 + 0.20 * slow; c = mix(c, vec3(g) * 1.15 + 0.012, (0.10 + 0.16 * vC.z) * smoothstep(0.35, 0.9, yarn)); c *= 1.0 + (0.10 + 0.5 * vC.z) * (yarn - 0.5) * mix(0.35, 1.0, nearK); hRough = id > 6.5 && id < 7.5 ? 0.95 : id < 1.5 ? 0.96 : id < 2.5 ? 0.93 : id < 3.5 ? 0.86 : id < 4.5 ? 0.88 : 0.64; hFuzz = id > 6.5 && id < 7.5 ? 0.9 : id < 0.5 ? 0.7 : id < 1.5 ? 1.0 : id < 2.5 ? 0.9 : id < 3.5 ? 0.35 : id < 4.5 ? 0.4 : 0.08; return c; }
  vec3 hCrease(vec3 N, vec3 P, vec2 uv, float k) { vec2 n = texture(tFab, vec3(uv, 9.0)).rg * 2.0 - 1.0; mat3 f = hFrame(N, P, uv); return (f[0] * n.x + f[1] * n.y) * k; }`;
const MAP = `
  { float id = vKd.x, dist = length(vViewPosition), nearK = 1.0 - smoothstep(4.0, 14.0, dist); vec3 P = -vViewPosition, N = normalize(vNormal); float hBack = dot(N, normalize(vViewPosition)) < -0.12 && !gl_FrontFacing ? -1.0 : 1.0; N *= hBack; vec3 dn = vec3(0.0), c = vec3(0.5); hSkin = 0.0; hFuzz = 0.0; hRough = 0.9; hSheen = 0.0; float ao = vShade, seam = 0.0, st = 0.0; vec3 thread = KIND == 6 || KIND == 11 || KIND > 20 ? vB.rgb : vA.rgb * 0.7;
    if (id < 0.5 || (id > 5.5 && id < 6.5)) { // skin
      hSkin = 1.0; c = mix(vec3(dot(vA.rgb, vec3(0.3, 0.6, 0.1))), vA.rgb, 0.74); float red = vKd.z, blot = hNo(vR.xz * 60.0) * 0.6 + hNo(vR.xy * 140.0) * 0.4; c *= mix(vec3(1.0), vec3(1.10, 0.80, 0.76), clamp(red * 0.75, 0.0, 1.0)); c *= 0.93 + 0.14 * blot; c *= mix(vec3(0.62, 0.40, 0.34), vec3(1.0), smoothstep(0.15, 0.75, ao)); hRough = 0.52 + 0.10 * blot; vec2 q = vR.xz * 900.0; dn = (hFrame(N, P, q)[0] * (hNo(q) - 0.5) + hFrame(N, P, q)[1] * (hNo(q + 9.0) - 0.5)) * 0.22 * nearK;
      if (vKd.y < 1.5 && vKd.w > 0.2) { vec2 n = vec2(vKd.y / 0.74, (vKd.w - 0.66) / 0.30); float e = pow(pow(abs(n.x), 3.2) + pow(abs(n.y), 2.6), 0.36), px = fwidth(e) + 0.02, in_ = 1.0 - smoothstep(1.0 - px, 1.0 + px, e); float moon = 1.0 - smoothstep(-0.62, -0.5, n.y + n.x * n.x * 0.25), tip = smoothstep(0.80, 0.90, n.y + n.x * n.x * -0.10); vec3 nail = mix(vA.rgb * vec3(1.18, 1.02, 0.98) + 0.05, vA.rgb * 0.6 + vec3(0.32, 0.29, 0.26), max(moon * 0.45, tip * 0.8)); c = mix(c * (1.0 - 0.28 * (1.0 - smoothstep(0.0, 0.22, abs(e - 1.06)))), nail, in_); hRough = mix(hRough, 0.30, in_); dn *= 1.0 - in_; }
    } else if (id > 7.5) { c = vB.rgb * (0.75 + 0.5 * step(0.5, fract(vR.x * 260.0))); hFuzz = 0.6; } // socks
    else if (id > 6.5) { c = vA.rgb * 1.35 + 0.02; float s = abs(fract(vR.y * 420.0 + vR.x * 2.0) - 0.5) * 2.0; c *= 0.7 + 0.45 * s; if (vKd.y > 0.93) c = vec3(0.55); hRough = 0.8; } // cords
    else if (id > 4.5) {
      #if KIND == 21 // sneaker
      c = texture2D(tShoe, vR.xy).rgb; float l = dot(c, vec3(0.3, 0.6, 0.1)); c = mix(vec3(l), c, 0.35) * vA.rgb; vec3 n = texture2D(tShoeN, vR.xy).rgb * 2.0 - 1.0; mat3 f = hFrame(N, P, vR.xy); dn = f[0] * n.x + f[1] * n.y; hRough = 0.62; float zs = vKd.y, mid = step(zs, 0.026); c = mix(c, vec3(0.60, 0.58, 0.54), mid * 0.6); c *= 1.0 - 0.6 * hLine(zs - 0.026, 0.0011); c *= 1.0 - 0.25 * mid * smoothstep(0.35, 0.5, abs(fract(zs / 0.0065) - 0.5)); c *= mix(vec3(0.58, 0.53, 0.46), vec3(1.0), smoothstep(0.0, 0.02, zs));
      #else // boot: suede or leather on a dark sole
      vec2 s = vR.xy * 1.0 + vR.z; float gr = hNo(s * 420.0) * 0.6 + hNo(s * 1100.0) * 0.4, sl = step(vKd.y, 0.020); c = vA.rgb * (0.78 + 0.34 * gr) * (0.86 + 0.28 * hNo(s * 24.0)); c = mix(c, vec3(0.018, 0.016, 0.015), sl); seam += 0.8 * hLine(vKd.y - 0.020, 0.0012); st += hStitch(vKd.y - 0.026, vR.y + vR.x) * 0.6; hRough = mix(0.62, 0.85, sl); hFuzz = 0.2 * (1.0 - sl); dn += hCrease(N, P, vR.xz * 5.0, 0.10); c *= mix(vec3(0.75, 0.70, 0.62), vec3(1.0), smoothstep(0.0, 0.03, vKd.y));
      #endif
    } else if (id > 3.5) {
      float side = vKd.w, hem = vKd.y, z = vR.z - WAIST, ax = abs(vR.x), cz = vR.z - CROTCH, kz = vR.z - KNEE; bool front = vRN.y < 0.0;
      #if KIND == 13 // leggings
      c = hCloth(0.0, vA.rgb, N, P, nearK, dn); dn *= 0.5; hFuzz = 0.5; hRough = 0.78; seam += 0.35 * hLine(z + 0.055, 0.0010); dn += hCrease(N, P, vR.xz * vec2(2.2, 3.0), 0.10 * (exp(-kz * kz * 260.0) + exp(-hem * hem * 120.0)));
      #else
      float wear = clamp(vKd.z, 0.0, 1.0), pull = exp(-cz * cz * 150.0) * exp(-pow(abs(ax - 0.05), 2.0) * 90.0); dn += hCrease(N, P, vec2(ax * 2.4 + z * 1.4, z * 3.4 - ax * 1.8), front ? 0.34 * pull : 0.24 * pull); dn += hCrease(N, P, vec2(vR.x * 1.6, vR.z * 3.2), (front ? 0.10 : 0.30) * exp(-kz * kz * 130.0) + 0.22 * exp(-hem * hem * 90.0));
      #if KIND == 11 // jeans
      vec4 w = hWeave(3.0, 0.30, N, P, dn); dn *= 0.8 * mix(0.3, 1.0, nearK); dn += hCrease(N, P, vec2(ax * 2.4 + z * 1.4, z * 3.4 - ax * 1.8), front ? 0.34 * pull : 0.24 * pull) + hCrease(N, P, vec2(vR.x * 1.6, vR.z * 3.2), (front ? 0.10 : 0.30) * exp(-kz * kz * 130.0) + 0.22 * exp(-hem * hem * 90.0));
      if (!front) wear = max(wear, 0.55 * exp(-pow(abs((z + 0.25) / 0.09), 2.0)) * smoothstep(0.2, 0.9, vRN.y)); float whisk = front ? pull * smoothstep(0.35, 0.75, hNo(vec2(ax * 14.0 + z * 9.0, z * 60.0 - ax * 34.0))) : exp(-kz * kz * 190.0) * smoothstep(0.4, 0.8, hNo(vec2(vR.x * 12.0, vR.z * 85.0))) * 0.7; wear += 0.45 * whisk + 0.35 * exp(-kz * kz * 90.0) * (front ? 1.0 : 0.0);
      vec3 dye = vA.rgb; float patchy = hNo(vR.xz * vec2(34.0, 9.0)) * 0.5 + hNo(vR.xz * vec2(90.0, 24.0)) * 0.5; c = mix(dye, dye * 1.9 + vec3(0.035, 0.045, 0.055) * vA.a, clamp(wear * 0.95 + 0.22 * (patchy - 0.4), 0.0, 1.0)); c *= 0.45 + 1.1 * w.b; c *= 0.93 + 0.14 * hNo(vR.xz * vec2(520.0, 26.0)); c *= 0.88 + 0.24 * hNo(vR.xz * 13.0 + vR.y * 9.0); hRough = 0.88; hFuzz = 0.35; float pale = hLine(side - 0.0045, 0.0022) * 0.22 + 0.35 * (1.0 - smoothstep(0.0, 0.004, hem));
      st += hStitch(hem - 0.014, vR.x + vR.y); seam += 0.5 * hLine(hem - 0.0155, 0.0010);
      #else // chinos
      c = hCloth(4.0, vA.rgb, N, P, nearK, dn); c *= 0.92 + 0.12 * clamp(wear, 0.0, 1.0); float pale = 0.0; seam += 0.3 * hLine(hem - 0.03, 0.0008); thread = vA.rgb * 0.7;
      #endif
      seam += 0.8 * hLine(side, 0.0011); if (z > -0.21) { seam += 0.8 * hLine(vR.x, 0.0010); }
      if (front) { if (vR.x > 0.0 && z > -0.17 && vR.x < 0.05) { float dd = z > -0.12 ? vR.x - 0.036 : length(vec2(vR.x, z + 0.12)) - 0.036; st += hStitch(dd, vR.z) + hStitch(dd + 0.006, vR.z); } float pk = (length((vec2(ax, z) - vec2(0.205, 0.0)) / vec2(0.105, 0.115)) - 1.0) * 0.10; if (z < 0.0) { st += hStitch(pk - 0.003, vR.z) + hStitch(pk - 0.009, vR.z); ao *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.005, abs(pk))); } }
      else {
        #if KIND == 11
        float yk = z + 0.072 + 0.10 * (0.13 - ax); st += hStitch(yk, vR.x); seam += 0.6 * hLine(yk - 0.002, 0.0009); vec2 q = vec2(ax - 0.088, z + 0.165); float pb = max(hBox(q, vec2(0.068, 0.070)), (abs(q.x) * 0.42 - q.y - 0.088)); st += hStitch(pb + 0.003, abs(q.x) > 0.06 ? vR.z : vR.x) + hStitch(pb + 0.009, abs(q.x) > 0.055 ? vR.z : vR.x); ao *= 1.0 - 0.45 * smoothstep(-0.0005, 0.0, pb) * (1.0 - smoothstep(0.0, 0.006, pb)); pale += 0.35 * (1.0 - smoothstep(0.0, 0.003, abs(pb + 0.001)));
        #else
        vec2 q = vec2(ax - 0.088, z + 0.115); float pb = hBox(q, vec2(0.062, 0.0045)); seam += 0.7 * hLine(pb, 0.0009); ao *= 1.0 - 0.5 * (1.0 - smoothstep(0.0, 0.004, abs(q.y))) * step(abs(q.x), 0.062);
        #endif
      }
      c = mix(c, vA.rgb * 2.2 + 0.04, min(pale, 0.6));
      #endif
    } else { // tops and jackets: 1 trunk, 2 sleeves, 3 collar or hood
      float fab = vA.a, rib = id < 2.5 ? step(0.0, vKd.y) : 0.0, sl = step(1.5, id) * step(id, 2.5); bool front = vRN.y < 0.0; vec3 dye = vA.rgb; float zip = 9.0, el = sl * exp(-pow(abs((vKd.z - 0.52) / 0.16), 2.0));
      #if KIND == 1 || KIND == 3 || KIND == 2 // hoodie, sweater, quarter zip
      if (rib > 0.5 || (KIND == 3 && id > 2.5)) fab = 2.0;
      #endif
      #if KIND == 5
      if (id > 2.5 && KIND != 6 && KIND != 8 && KIND != 9) dye *= 0.8;
      #endif
      c = hCloth(fab, dye, N, P, nearK, dn); dn += hCrease(N, P, vR.xz * vec2(1.7, 2.9) + vC.y, 0.03 + 0.10 * el);
      if (id < 2.5 && KIND != 14) { seam += 0.7 * hLine(vKd.y, 0.0011); ao *= 1.0 - 0.25 * exp(-vKd.y * vKd.y * 40000.0); }
      #if KIND != 5 && KIND != 14
      if (id < 2.5) { float gr = fwidth(vKd.w) / (length(fwidth(vR)) + 1e-5), sd = (vKd.w - 0.5) / max(gr, 1.0); if (gr > 1.0) { seam += 0.75 * hLine(sd, 0.0012); ao *= 1.0 - 0.30 * exp(-sd * sd * 60000.0); st += hStitch(sd + 0.006, vR.z) * (KIND == 6 ? 1.0 : 0.35); } } // set-in sleeve
      #endif
      #if KIND == 1 // the pouch pocket
      if (id < 1.5 && front) { vec2 q = vec2(abs(vR.x), vR.z - POCKET); float top = 0.185, hw = mix(0.150, 0.098, smoothstep(0.075, top, q.y)), d = max(max(q.x - hw, q.y - top), -q.y), al = q.x > hw - 0.012 ? q.y : vR.x; seam += 0.6 * hStitch(d + 0.004, al) + 0.45 * hStitch(d + 0.010, al); float mouth = step(0.072, q.y) * step(q.y, top - 0.004); ao *= 1.0 - (0.25 + 0.35 * mouth) * smoothstep(-0.0005, 0.0, d) * (1.0 - smoothstep(0.001, 0.007 + 0.005 * mouth, d)); float lift = smoothstep(-0.005, 0.0, d) * (1.0 - smoothstep(0.0, 0.0025, d)); dn += hFrame(N, P, vec2(d, vR.z))[0] * lift * 0.9 * nearK; }
      #endif
      #if KIND == 1 || KIND == 3
      if (id > 2.5) seam += 0.4 * hLine(vKd.z - 0.02, 0.004);
      #endif
      #if KIND == 2 || KIND == 5 || KIND == 7 // a zip where the front parts
      if (front && id < 3.5 && sl < 0.5 && vR.z > PIT - 0.004) zip = abs(vR.x);
      #endif
      #if KIND == 7 // parka: a flap over the zip, big pockets, a cord at the waist
      if (id < 1.5 && front) { float fl = hBox(vR.xz - vec2(0.004, 1.0), vec2(0.032, 0.6)); seam += 0.7 * hLine(fl, 0.0012); st += 0.6 * hStitch(fl + 0.005, vR.z); ao *= 1.0 - 0.35 * smoothstep(-0.0005, 0.0, fl) * (1.0 - smoothstep(0.0, 0.010, fl)); vec2 q = vec2(abs(vR.x) - 0.118, vR.z - HEM - 0.155); float pb = hBox(q, vec2(0.070, 0.085)), lid = hBox(q - vec2(0.0, 0.062), vec2(0.074, 0.028)); seam += 0.6 * hLine(pb, 0.0010) + 0.8 * hLine(lid, 0.0012); st += 0.5 * hStitch(lid + 0.005, q.x); ao *= 1.0 - 0.4 * smoothstep(-0.0005, 0.0, lid) * (1.0 - smoothstep(0.0, 0.010, lid)); zip = 9.0; }
      #endif
      #if KIND == 5 // vest: quilted channels, sewn lines between them
      if (id < 1.5) { float ch = abs(fract((vR.z - HEM) / 0.072 + 0.5) - 0.5) * 0.072; seam += 0.55 * hLine(ch, 0.0012); ao *= 1.0 - 0.40 * exp(-ch * ch * 30000.0); dn += hCrease(N, P, vR.xz * vec2(5.0, 2.2), 0.30 * exp(-ch * ch * 9000.0) + 0.08); }
      #endif
      #if KIND == 6 // denim jacket: yoke, chest pockets, seams that run down to the band, buttons
      float wr = smoothstep(0.4, 0.9, hNo(vR.xz * 21.0)) * 0.35 + 0.8 * exp(-vKd.y * vKd.y * 9000.0) + 0.5 * el + 0.4 * exp(-pow(abs((vR.z - CHEST - 0.115) / 0.03), 2.0)) * (1.0 - sl); c = mix(c, c * 1.7 + vec3(0.030, 0.038, 0.046), clamp(wr, 0.0, 1.0) * 0.75);
      if (id < 1.5) { float yk = vR.z - CHEST - 0.030; seam += 0.7 * hLine(yk, 0.0010); st += hStitch(yk + 0.004, vR.x) + hStitch(yk + 0.010, vR.x); st += hStitch(vKd.y + 0.005, vR.x);
        if (front) { vec2 q = vec2(abs(vR.x) - 0.092, vR.z - CHEST - 0.004); float fl = max(hBox(q, vec2(0.056, 0.026)), -(q.y + 0.040 - abs(q.x) * 0.30)); seam += 0.7 * hLine(fl, 0.0010); st += hStitch(fl + 0.004, q.x); ao *= 1.0 - 0.4 * smoothstep(-0.0005, 0.0, fl) * (1.0 - smoothstep(0.0, 0.008, fl)); float a1 = abs(vR.x) - 0.066 - 0.16 * max(0.0, 0.0) + (vR.z - CHEST) * -0.10; if (q.y < -0.02) { seam += 0.5 * hLine(a1, 0.0009); st += hStitch(a1 + 0.004, vR.z) + hStitch(a1 - 0.004, vR.z); } float pl = abs(vR.x) - 0.040; st += hStitch(pl, vR.z); float by = (fract((vR.z - HEM - 0.02) / 0.095) - 0.5) * 0.095, bd = length(vec2(abs(vR.x) - 0.022, by)); c = mix(c, vec3(0.42, 0.28, 0.16) * (0.6 + 60.0 * max(0.0, 0.0085 - bd)), 1.0 - smoothstep(0.0075, 0.0085, bd)); }
        else { float a1 = abs(vR.x) - 0.085 - (vR.z - CHEST) * 0.12; if (yk < 0.0) { seam += 0.5 * hLine(a1, 0.0009); st += hStitch(a1 + 0.004, vR.z); } } }
      #endif
      #if KIND == 8 || KIND == 14 // plaid, woven of two colours and a pale thread; a scarf the same or in broad bars
      { vec2 q = KIND == 14 ? vec2(vKd.z, vKd.y) : hPlaid(vKd.w); vec2 f = abs(fract(q / (KIND == 14 ? 0.16 : 0.098)) - 0.5), wd = fwidth(q) / 0.098 + 0.004, b = smoothstep(0.23 + wd, 0.23 - wd, f), t = smoothstep(0.030 + wd, vec2(0.012), abs(f - 0.36));
        #if KIND == 14
        if (vC.w < 0.5) c = mix(c, vB.rgb * (c / max(dye, vec3(0.01))), b.y); else
        #endif
        { vec3 lum = clamp(c / max(dye, vec3(0.01)), 0.0, 1.5); c = lum * mix(mix(dye, vB.rgb, 0.5 * b.x + 0.5 * b.y), vec3(0.50, 0.47, 0.40), 0.30 * max(t.x, t.y)); } }
      #endif
      #if KIND == 8 || KIND == 9 // front edge, buttons, pockets
      if (id < 1.5 && front) { float pw = KIND == 8 ? 0.016 : 0.045, e = vR.x - pw; seam += 0.7 * hLine(e, 0.0010) ; st += hStitch(e + 0.006, vR.z) * (KIND == 8 ? 0.8 : 0.0); ao *= 1.0 - 0.35 * step(0.0, e) * (1.0 - smoothstep(0.0, 0.008, e)); if (KIND == 8) st += hStitch(vR.x + pw - 0.004, vR.z) * 0.8;
        float gap = KIND == 8 ? 0.088 : 0.125, zz = PIT - vR.z - (KIND == 8 ? 0.0 : 0.02), r = KIND == 8 ? 0.0058 : 0.0125; vec2 bq = vec2(vR.x - (KIND == 8 ? 0.0 : 0.018), (fract(zz / gap) - 0.5) * gap); float bd = length(bq); if (zz > (KIND == 8 ? -0.12 : 0.0) && zz < (KIND == 8 ? 9.0 : gap * 3.0)) { float in_ = 1.0 - smoothstep(r - 0.0006, r, bd); c = mix(c, KIND == 8 ? vec3(0.42, 0.40, 0.36) : dye * 0.35 + 0.012, in_); hRough = mix(hRough, 0.35, in_); hFuzz *= 1.0 - in_; ao *= 1.0 - 0.5 * smoothstep(r - 0.0002, r, bd) * (1.0 - smoothstep(r, r * 1.5, bd)); c *= 1.0 - 0.7 * in_ * (1.0 - smoothstep(0.0008, 0.0013, length(abs(bq) - 0.0016))); }
        vec2 q = KIND == 8 ? vec2(abs(vR.x) - 0.085, vR.z - CHEST + 0.01) : vec2(abs(vR.x) - 0.125, vR.z - WAIST - 0.02 + (abs(vR.x) - 0.125) * 0.12); float pb = hBox(q, KIND == 8 ? vec2(0.048, 0.055) : vec2(0.072, 0.024)); seam += 0.6 * hLine(pb, 0.0010); st += hStitch(pb + 0.004, q.x + q.y) * 0.7; ao *= 1.0 - 0.35 * smoothstep(-0.0005, 0.0, pb) * (1.0 - smoothstep(0.0, 0.007, pb)); }
      if (id < 1.5 && !front) seam += 0.6 * hLine(vR.x, 0.0010);
      #endif
      #if KIND == 4 // football jersey: number front and back, hoops on the sleeve
      if (id < 1.5) { vec2 q = vec2(front ? vR.x : -vR.x, vR.z - (CHEST - 0.065)); float h = front ? 0.215 : 0.255, sdf = hDigit(q / h, vC.w), px = fwidth(sdf) + 0.01, rim = smoothstep(0.30 - px, 0.30 + px, sdf), in_ = smoothstep(0.50 - px, 0.50 + px, sdf); c = mix(c, vec3(0.62, 0.60, 0.55) * (0.88 + 0.12 * hNo(vR.xz * 300.0)), rim); c = mix(c, vB.rgb * (0.88 + 0.12 * hNo(vR.xz * 300.0)), in_); hRough = mix(hRough, 0.6, rim); }
      if (id < 1.5) { c = mix(c, vB.rgb * (0.80 + 0.12 * hNo(vR.xz * 400.0)), 1.0 - smoothstep(0.0195, 0.0205, vKd.z)); seam += 0.6 * hLine(vKd.z - 0.021, 0.0010); }
      if (sl > 0.5) { float q = -vKd.y - 0.030; float s1 = step(0.0, q) * step(q, 0.022) + step(0.032, q) * step(q, 0.054); c = mix(c, vB.rgb * 0.95, s1); }
      #endif
      if (zip < 0.02) { float t = step(0.5, fract(vR.z * 330.0)), z1 = 1.0 - smoothstep(0.0045, 0.0055, zip); c = mix(c, vec3(0.05) + t * vec3(0.10), z1); seam += 0.5 * hLine(zip - 0.0065, 0.0009); hRough = mix(hRough, 0.4, z1); ao *= 1.0 - 0.25 * (1.0 - smoothstep(0.005, 0.012, zip)); }
    }
    c = mix(c, thread, min(st, 1.0) * 0.75 * nearK); c *= 1.0 - 0.55 * min(seam, 1.0); if (hBack < 0.0 && hSkin < 0.5 && !((KIND == 6 || KIND == 8 || KIND == 9) && id > 2.5 && vKd.z > 0.40)) ao *= 0.55; /* the turned part of a collar shows its back */ hTurn = hBack; c *= mix(0.55 + 0.45 * ao, 1.0, hSkin); hN = dn; vShadeF = ao; diffuseColor.rgb = c; }`;
export const KIND = { skin: 0, hoodie: 1, qzip: 2, sweater: 3, longsleeve: 3, jersey: 4, vest: 5, djacket: 6, parka: 7, shirt: 8, coat: 9, tee: 10, scarf: 14, jeans: 11, chino: 12, leggings: 13, sneaker: 21, boot: 22 };
function garmentMaterial(G, u, tx, used, lod) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, side: THREE.DoubleSide }), k = G.H.marks, f = (v) => (v ?? 0).toFixed(4), us = { ...u, tFold: { value: G.fold }, uSp: { value: G.H.sp }, uSn: { value: G.H.sn }, uSa: { value: G.H.sa }, tFab: { value: tx.fab }, tShoe: { value: tx.shoe }, tShoeN: { value: tx.shoeN } }, sways = lod === 0 && !!G.geo.attributes.aSway, D = { KIND: KIND[G.H.name], SHAPES: G.S, USED: used, ...(sways ? { SWAY: 1 } : {}) }; m.defines = { ...m.defines, ...D };
  const am = k.arm || [0, 0, 1, 1, 0, 0], marks = (t) => t.replace(/\b(WAIST|CROTCH|KNEE|POCKET|PIT|HEM|CHEST)\b/g, (a) => f(k[a.toLowerCase()])).replace(/\bARMA\b/g, `vec4(${am.slice(0, 4).map(f)})`).replace(/\bARMB\b/g, `vec2(${am.slice(4).map(f)})`), map = marks(MAP);
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, us); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT + ' varying vec3 vR, vRN; varying vec4 vKd, vA, vB, vC; varying float vShade;').replace('#include <beginnormal_vertex>', 'kBody(); vec3 objectNormal = kN; vR = aR; vRN = aN.xyz; vKd = aK; vShade = clamp(kA, 0.0, 1.0); vA = iA; vB = iB; vC = iC;').replace('#include <begin_vertex>', 'vec3 transformed = kP;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n float vShadeF; uniform vec3 uSun;' + marks(FRAG)).replace('#include <map_fragment>', map).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = hRough;').replace('#include <normal_fragment_maps>', 'normal = normalize(normalize(vNormal) * hTurn + hN);').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { float nv = saturate(dot(normal, normalize(vViewPosition))), rim = pow(1.0 - nv, 3.0) * hFuzz; vec3 base = max(diffuseColor.rgb, vec3(0.004)), fib = mix(base, vec3(dot(base, vec3(0.33)) * 0.7 + 0.03), 0.5); reflectedLight.directDiffuse += reflectedLight.directDiffuse / base * fib * rim * 0.6; reflectedLight.indirectDiffuse += reflectedLight.indirectDiffuse / base * fib * rim * 0.4; reflectedLight.directSpecular *= 1.0 - 0.8 * hFuzz; reflectedLight.indirectSpecular *= (1.0 - 0.6 * hFuzz);
          if (hSkin > 0.5) { float nl = dot(normal, normalize((viewMatrix * vec4(uSun, 0.0)).xyz)); vec3 wrap = vec3(0.24, 0.07, 0.03) * smoothstep(-0.30, 0.02, nl) * (1.0 - smoothstep(0.02, 0.45, nl)); reflectedLight.directDiffuse += (reflectedLight.indirectDiffuse * 0.8 + reflectedLight.directDiffuse * 0.35) * wrap; }
          vec3 occ = hSkin > 0.5 ? pow(vec3(vShadeF), vec3(0.75, 1.05, 1.12)) : vec3(vShadeF); reflectedLight.indirectDiffuse *= occ; reflectedLight.indirectSpecular *= vShadeF * vShadeF; reflectedLight.directDiffuse *= mix(1.0, smoothstep(0.0, 0.45, vShadeF), 0.65); }`); };
  const key = `kit${G.H.sex}${G.H.name}${used}${sways ? 's' : ''}`; m.customProgramCacheKey = () => key; m.userData.key = key; const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); d.defines = { ...d.defines, ...D, FLAT: 1 }; d.onBeforeCompile = (s) => { Object.assign(s.uniforms, us); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT).replace('#include <begin_vertex>', 'kBody(); vec3 transformed = kP;'); }; d.customProgramCacheKey = () => key + 'd'; d.userData.key = key + 'd'; return { m, d };
}
// ---- heads of the campus people (assets/people) on these necks; at: the point between the eyes in the head's own file, z up
function headPlace(A, R, G, scale) { const w = R.H.sex === 'woman', e = R.H.eye, y = A.face.uEye.value.y - (w ? 0.003 : 0.012), z = A.face.uEye.value.z + (w ? 0.004 : 0.012), tz = e[1] - scale * z - (w ? 0.008 : 0.014), neck = (R.H.neckline - tz) / scale, c = G.H.marks.collar, hood = c && KIND[G.H.name] === 1 || KIND[G.H.name] === 7, low = w ? 0.07 : 0.06;
  return { name: A.name, scale, shift: [0, -e[2] - scale * y, tz], bones: [0, 1, 2], hand: [1, 1, 1], cut: neck - low, collar: hood ? [neck + 0.035, neck + 0.075] : [neck - 0.005, neck + 0.025], rim: [z + 0.05, 0.3, y], eyeY: y, tail: null, line: c ? [((c[0][2] + c[1][2]) / 2 - tz) / scale - (hood ? 0.012 : -0.014), (c[1][2] - c[0][2]) / (c[1][1] - c[0][1]), ((c[0][1] + c[1][1]) / 2 + e[2] + scale * y) / scale] : undefined }; }
const SOLE = new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2);
/** list: { sex, clip, t, x, y, z, h, height, head: avatar, wear: { bottom, top, outer, shoes }, dye: { garment: { a: [r,g,b], fab, b: [r,g,b], mix, no } } }. rigs: { man, woman } from loadRig. Returns group and update(dt, camera) */
export async function makeCast(rigs, list, tx, sun, { levels = [5, 11, 40] } = {}) {
  const group = new THREE.Group(), jobs = [], stats = { tris: 0, draws: 0, fold: 0 }, tmp = new THREE.Matrix4(), V = new THREE.Vector3(), rowsOf = [];
  for (const sex of ['man', 'woman']) { const P = list.filter((p) => p.sex === sex), R = rigs[sex]; if (!P.length) continue; const n = P.length, B = R.B, w = B * 3 + 4 * (MAXC / 4), state = new Float32Array(w * n * 4), tS = tex(state, w, n, THREE.RGBAFormat, THREE.FloatType), names = [...new Set(P.flatMap((p) => ['skin', ...Object.values(p.wear).filter(Boolean)]))], slot = (g) => (g === 'skin' ? 0 : KIND[g] > 20 ? 0 : g === 'scarf' ? 0 : KIND[g] > 10 ? 1 : ['vest', 'djacket', 'parka', 'jersey', 'coat'].includes(g) ? 3 : 2), G = {}; await Promise.all(names.map(async (g) => { G[g] = await loadGarment(R, g); stats.fold += G[g].bytes; }));
    tS.userData.live = true;
    // skin and shoes share a slot in two halves
    const sway = new Float32Array(SWAY * n * 4), tW = tex(sway, SWAY, n, THREE.RGBAFormat, THREE.FloatType);
    tW.userData.live = true;
    const at = (g) => B * 3 + slot(g) * (MAXC / 4) + (KIND[g] > 20 ? 4 : g === 'scarf' ? 2 : 0), meshes = [], bones = ['spine_3', 'neck', 'head'].map(R.at);
    for (const g of names) { const X = G[g], who = P.map((p, i) => (g === 'skin' || Object.values(p.wear).includes(g) ? i : -1)).filter((i) => i >= 0), u = { tState: { value: tS }, uAt: { value: new THREE.Vector4(at(g), X.rows, 0, 0) }, uSun: { value: sun }, tSway: { value: tW } };
      for (let l = 0; l < 3; l++) { const geo = new THREE.InstancedBufferGeometry(); for (const k in X.geo.attributes) geo.setAttribute(k, X.geo.attributes[k]); geo.setIndex(X.ix[l]); const M = garmentMaterial(X, u, tx, l === 0 ? X.S : l === 1 ? Math.min(X.S, 12) : Math.min(X.S, 4), l), mesh = new THREE.InstancedMesh(geo, M.m, who.length), A = ['iA', 'iB', 'iC'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(who.length * 4), 4); geo.setAttribute(k, a); return a; }); mesh.customDepthMaterial = M.d; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0; group.add(mesh); meshes.push({ g, l, mesh, A, who, tris: X.H.tris[l] }); } }
    const heads = new Map(); P.forEach((p, i) => { if (!p.head) return; const inner = G[p.wear.top] || G[p.wear.outer], outer = G[p.wear.outer]; const k = p.head.name + (outer && KIND[outer.H.name] === 7 ? 'p' : inner.H.name); if (!heads.has(k)) heads.set(k, { A: p.head, G: outer && KIND[outer.H.name] === 7 ? outer : inner, who: [] }); heads.get(k).who.push(i); }); const hs = [];
    for (const h of heads.values()) { const H = headPlace(h.A, R, h.G, 1.025), hr = new Float32Array(30 * 12 * n), tH = tex(hr, 90, n, THREE.RGBAFormat, THREE.FloatType);
      tH.userData.live = true;
      const hd = makeHead(h.A, { H: { head: H }, headRows: tH, u: { uHand: { value: new THREE.Vector3() }, uSkinG: { value: 0 }, uRed: { value: 0 } } }, false); patch(hd.mat, 'pale', (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', () => 'diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), diffuseColor.rgb, 0.78);\n#include <lights_fragment_begin>'); });
      const s = H.scale, [tx_, ty, tz] = H.shift, fit = new THREE.Matrix4().set(s, 0, 0, tx_, 0, 0, s, tz, 0, -s, 0, -ty, 0, 0, 0, 1);
      // The current head is one instanced mesh across the three body levels.
      // Each instance addresses its own live row in the shared pose palette.
      const g = hd.g, c = h.who.length, m = new THREE.InstancedMesh(g, hd.mat, c);
      g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(c * 4), 4));
      g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(c * 4).map((_, i) => (i % 4 > 1 ? 1 : 0)), 4));
      g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(c * 4), 4));
      g.setAttribute('iLook', new THREE.InstancedBufferAttribute(new Uint8Array(c * 4), 4));
      m.customDepthMaterial = hd.depth; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
      group.add(m); hs.push({ hr, tH, fit, m, who: h.who, tris: hd.tris });
    }
    const sg = new THREE.InstancedBufferGeometry(); for (const k in SOLE.attributes) sg.setAttribute(k, SOLE.attributes[k]); sg.setIndex(SOLE.index); const fA = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), fB = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); sg.setAttribute('iFeet', fA); sg.setAttribute('iUp', fB);
    const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'attribute vec4 iFeet; attribute vec2 iUp; varying vec4 vF; varying vec2 vU, vP; void main() { vF = iFeet; vU = iUp; vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec4 vF; varying vec2 vU, vP; float f(vec2 c, float h) { vec2 q = (vP - c) / vec2(0.062, 0.150); float d = length(q), s = 1.0 + h * 14.0; return (0.62 * (1.0 - smoothstep(0.55, 1.12 * s, d)) + 0.24 * exp(-d * d * 0.32)) / (1.0 + h * 26.0); } void main() { float a = 1.0 - (1.0 - f(vF.xy, vU.x)) * (1.0 - f(vF.zw, vU.y)); gl_FragColor = vec4(0.0, 0.0, 0.0, a); }' }), sole = new THREE.InstancedMesh(sg, sm, n); sole.frustumCulled = false; sole.renderOrder = 1; group.add(sole);
    const mats = P.map(() => new THREE.Matrix4()), bm = new THREE.Matrix4(), I = P.map((p, i) => ({ build: p.build && buildOf(R, p.build), seed: ((i * 0.618 + 0.13) % 1) * 7 + (p.seed || 0) }));
    // where a clip is at time t: two frames and how far between them
    const frame = (clip, t) => { const [o, m, sec] = R.H.clips[clip], x = (((t / sec) % 1) + 1) % 1 * m, i = Math.floor(x) % m; return [o + i, o + ((i + 1) % m), x - Math.floor(x)]; };
    const mix = (out, o, src, w4, f, k) => { const [a, b, t] = f; for (let i = 0; i < w4; i++) { const v = src[a * w4 + i] * (1 - t) + src[b * w4 + i] * t; out[o + i] = k === undefined ? v : out[o + i] * (1 - k) + v * k; } };
    const run = (cam) => { const cnt = meshes.map(() => 0), hc = hs.map(() => 0);
      P.forEach((p, i) => { const f = frame(p.clip, p.t), f2 = p.from && p.fade < 1 ? frame(p.from, p.tFrom ?? p.t) : null, row = i * w * 4, k2 = f2 ? 1 - p.fade * p.fade * (3 - 2 * p.fade) : 0, s = p.height || 1; mix(state, row, R.m, B * 12, f); if (f2) mix(state, row, R.m, B * 12, f2, k2); const moved = I[i].build && applyBuild(I[i].build, state, row);
        for (const g of ['skin', ...Object.values(p.wear)]) { if (!g) continue; const X = G[g], o = row + at(g) * 4; mixCo(state, o, X, f); if (f2) mixCo(state, o, X, f2, k2); }
        mats[i].makeRotationY(p.h).scale(V.set(s, s, s)).setPosition(p.x, p.z, -p.y); const d = Math.hypot(p.x - cam.x, p.z + 1 - cam.y, -p.y - cam.z), l = d < levels[0] ? 0 : d < levels[1] ? 1 : 2;
        meshes.forEach((q, j) => { const e = q.who.indexOf(i); if (e < 0 || q.l !== l || (q.g === 'skin' && p.wear.top === 'hoodie' && /pocket/.test(p.clip) && !(p.fade < 1))) return; // hands deep in the pouch are not drawn
          const c = cnt[j]++, D = p.dye?.[q.g] || {}, a = q.g === 'skin' ? [...p.skin, 0] : [...(D.a || [0.3, 0.3, 0.3]).slice(0, 3), D.fab ?? D.a?.[3] ?? 1], b = q.g === 'skin' ? p.sock || [0.03, 0.03, 0.035] : D.b || [0.42, 0.21, 0.06]; q.mesh.setMatrixAt(c, mats[i]); q.A[0].array.set(a, c * 4); q.A[1].array.set([...b, 0], c * 4); q.A[2].array.set([i, I[i].seed, D.mix ?? 0.3, D.no ?? 0], c * 4); stats.tris += q.tris; });
        hs.forEach((q, j) => { if (!q.who.includes(i)) return; const c = hc[j]++, m = q.m; stats.tris += q.tris; m.setMatrixAt(c, mats[i]); m.geometry.attributes.iA.setXYZW(c, i, 1, 0, 0); for (let b = 0; b < 30; b++) { const o = row + bones[b === 5 ? 2 : b === 4 ? 1 : 0] * 12; bm.set(...state.subarray(o, o + 12), 0, 0, 0, 1).multiply(q.fit); const e = bm.elements, z = (i * 30 + b) * 12; for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) q.hr[z + r * 4 + k] = e[k * 4 + r]; } });
        const F = (a, x, c) => R.feet[(a * R.F + x) * 3 + c], q = [0, 1].map((a) => [0, 1, 2].map((c) => F(a, f[0], c) * (1 - f[2]) + F(a, f[1], c) * f[2] + (moved && c !== 1 ? moved[a][c] : 0))), low = Math.min(q[0][1], q[1][1]); sole.setMatrixAt(i, tmp.copy(mats[i]).setPosition(p.x, p.z + 0.006, -p.y)); fA.setXYZW(i, q[0][0], q[0][2], q[1][0], q[1][2]); fB.setXY(i, Math.max(0, q[0][1] - low), Math.max(0, q[1][1] - low)); });
      meshes.forEach((q, j) => { q.mesh.count = cnt[j]; q.mesh.visible = cnt[j] > 0; q.mesh.instanceMatrix.needsUpdate = true; for (const a of q.A) a.needsUpdate = true; }); hs.forEach((q, j) => { q.tH.needsUpdate = true; const m = q.m; m.count = hc[j]; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.geometry.attributes.iA.needsUpdate = true; }); tS.needsUpdate = fA.needsUpdate = fB.needsUpdate = sole.instanceMatrix.needsUpdate = true; stats.draws += cnt.concat(hc).filter((c) => c).length; };
    const mixCo = (out, o, X, f, k) => { const n_ = Math.min(X.S, KIND[X.H.name] > 20 || X.H.name === 'skin' ? 16 : 32), FR = R.F, [a, b, t] = f; for (let s = 0; s < n_; s++) { const v = X.co[s * FR + a] * (1 - t) + X.co[s * FR + b] * t; out[o + s] = k === undefined ? v : out[o + s] * (1 - k) + v * k; } };
    jobs.push(run); rowsOf.push({ R, P, state, w, G, sway, tW }); }
  // a bone of a person in the world, for what a hand holds: bone('hand_r')
  const boneOf = (p, name, out = new THREE.Matrix4()) => { const q = rowsOf.find((r) => r.P.includes(p)), i = q.P.indexOf(p), b = q.R.at(name), o = i * q.w * 4 + b * 12, j = q.R.H.joints[b], s = p.height || 1; out.set(...q.state.subarray(o, o + 12), 0, 0, 0, 1); out.multiply(new THREE.Matrix4().makeTranslation(...j)); return new THREE.Matrix4().makeRotationY(p.h).scale(new THREE.Vector3(s, s, s)).setPosition(p.x, p.z, -p.y).multiply(out); };
  // what swings on a person: chains of all items worn (header item.chains), and where the solver writes: out[at + (chain * 5 + joint) * 4 + 0..2] = metres from the animated place, in the person's space; call done() after
  const swayOf = (p) => { const q = rowsOf.find((r) => r.P.includes(p)), i = q.P.indexOf(p); return { R: q.R, state: q.state, bones: i * q.w * 4, chains: Object.values(p.wear).filter(Boolean).flatMap((g) => q.G[g].H.item?.chains || []), out: q.sway, at: i * SWAY * 4, done: () => { q.tW.needsUpdate = true; } }; };
  return { group, stats, boneOf, swayOf, update(dt, cam) { stats.tris = stats.draws = 0; for (const p of list) { p.t += dt; if (p.fade < 1) p.fade = Math.min(1, p.fade + dt / 0.5); } for (const j of jobs) j(cam); } };
}
