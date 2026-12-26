// Generated faces on the campus people: 64 bytes per person (assets/faces/gen/faces.bin, made by tools/faces/make.mjs) become one row block of offsets per head
// and eight texels of colours. The avatar's mesh, clips, detail levels and draw calls stay; an instance asks for its face with a 16-bit id (0: the avatar as it is).
import * as THREE from 'three';
import { readBasis, bind, bake, REC, SPAN } from './shape.js';

const DIR = new URL('../../../assets/faces/', import.meta.url).href, W = 512, HEADS = 4, BIG = 'Male_Adult_04'; // texels per row; texels before a face's vertices
export const NAMES = []; // host of a face: index into this list, the order of assets/people/cast.json

export async function loadFaces(kit, { lite = false, file = 'gen/faces.bin' } = {}) {
  const get = (f) => fetch(DIR + f).then((r) => { if (!r.ok) throw new Error(f + ' ' + r.status); return r; });
  const [S, img, basis, raw] = await Promise.all([get('gen/skins.json').then((r) => r.json()).then((s) => (lite ? { ...s, w: s.w / 2, h: s.h / 2 } : s)), new THREE.ImageLoader().loadAsync(DIR + `gen/skins${lite ? '_s' : ''}.webp`), get('gen/basis.bin').then((r) => r.arrayBuffer()).then(readBasis), get(file).then((r) => r.arrayBuffer())]);
  const rec = new Uint8Array(raw), count = rec.length / REC, hosts = Object.keys(S.hair); NAMES.splice(0, 99, ...hosts);
  // hair that stands far out all round (one head, see uBig) is made of a few big lumps: in light colours every lump shows. It stays between black and dark brown, a little grey at most
  for (let f = 0; f < count; f++) { const r = rec.subarray(f * REC, (f + 1) * REC); if (hosts[r[0]] !== BIG) continue; const l = [8, 9, 10].reduce((t, i, k) => t + (r[i] / 255) ** 2 * [0.2126, 0.7152, 0.0722][k], 0), k = Math.sqrt(Math.min(1, 0.008 / Math.max(l, 1e-4))); for (const i of [8, 9, 10]) r[i] *= k; if (k < 1) { r[9] = Math.min(r[9], r[8] * 0.86); r[10] = Math.min(r[10], r[8] * 0.72); } r[11] = Math.min(r[11], 60); }
  // skins: one layer per donor, the last layer holds the colours of every face
  const k = S.names.length + S.soft.length, need = Math.ceil((count + 1) / (S.w >> 3)); if (need > S.h) console.warn('faces: too many for one page', count); const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const px = new Uint8Array(S.w * S.h * 4 * (k + 1)), rows = Math.ceil(k / S.cols); for (let i = 0; i < k; i++) { const x = (i % S.cols) * S.w, y = Math.floor(i / S.cols) * S.h, a = g.getImageData(x, y, S.w, S.h).data, b = g.getImageData(x, y + rows * S.h, S.w, S.h).data, o = i * S.w * S.h * 4; for (let j = 0; j < a.length; j += 4) { px[o + j] = a[j]; px[o + j + 1] = a[j + 1]; px[o + j + 2] = a[j + 2]; px[o + j + 3] = b[j]; } }
  const table = k * S.w * S.h * 4, far = new Uint8Array((count + 1) * 8), hostOf = ['']; for (let f = 1; f <= count; f++) { const r = rec.subarray((f - 1) * REC, f * REC), o = table + (((f >> 0) * 8) >> 0) * 4; px.set(r.subarray(1, 25), o); far.set([r[4], r[5], r[6], 158, r[8], r[9], r[10], r[11]], f * 8); hostOf.push(hosts[r[0]]); }
  const tex = new THREE.DataArrayTexture(px, S.w, S.h, k + 1); tex.format = THREE.RGBAFormat; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = lite ? 1 : 4; tex.needsUpdate = true;
  const by = {}; hostOf.forEach((h, f) => { if (f) (by[h] ??= []).push(f); }); const none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true;
  const F = { count, hostOf, far, tex, S, facesOf: (name) => by[name] || [], ms: 0, bytes: px.length * 1.33 };
  // for whoever puts a person together: a face for avatar `name` (seed: any number; now and then 0, the avatar as it is), and its linear colours for hands, other hair and beards
  F.pick = (name, seed) => { const l = by[name]; if (!l) return 0; const h = Math.imul(Math.floor(seed * 1013) ^ 0x5bd1e995, 0x9e3779b1) >>> 0, i = Math.floor((h / 4294967296) * (l.length + (/_12$/.test(name) ? 0 : 0.5))); return l[Math.min(i, l.length - 1)]; };
  F.look = (id) => { const r = rec.subarray((id - 1) * REC, id * REC), sq = (i) => [0, 1, 2].map((k) => (r[i + k] / 255) ** 2), g = r[11] / 255; return { skin: sq(4), hair: sq(8).map((v, k) => v + ([0.42, 0.40, 0.375][k] - v) * g), beard: r[21] > 0, cropped: r[20] === 255, stubble: r[15] / 255 }; };
  F.attach = (A, eye) => { // uniforms for one avatar
    const u = { tFC: { value: tex }, uFC: { value: new THREE.Vector4(S.w, S.h, k, lite ? -1 : 0) } /* w: levels by which the skins and the head's photograph are smaller */, tFP: { value: none }, uFP: { value: new THREE.Vector4(0, 0, 0, 0) }, uSkinR: { value: new THREE.Vector3(...S.ref[A.name]) }, uKid: { value: /Child/.test(A.name) ? 1 : 0 }, uBig: { value: A.name === BIG ? 1 : 0 }, uHairR: { value: new THREE.Vector3(...(S.hair[A.name] || [0.02, 0.015, 0.01])) } }, list = by[A.name]; if (!list) return u;
    const t0 = performance.now(), own = A.own || { count: A.attrs.position.count, lod: A.lods[0], mid: [] }, cut = (a) => ({ array: a.array.subarray(0, own.count * a.itemSize) }), all = A.attrs, at = { position: cut(all.position), uv: cut(all.uv), aK: cut(all.aK) }, H = bind({ sex: A.sex, eye, pos: Float32Array.from(at.position.array, (v) => (at.position.array instanceof Int16Array ? v / (A.posScale || 12000) : v)), uv: Float32Array.from(at.uv.array, (v) => (at.uv.array instanceof Uint16Array ? v / 65535 : v)), aK: at.aK.array, lods: [own.lod] }, basis);
    const nv = all.position.count, col = new Int32Array(nv).fill(-1), mids = [], first = list[0], span = list[list.length - 1] - first + 1, m = Math.ceil(nv / W), block = (H.ids.forEach((v, i) => { col[v] = i; }), own.mid.forEach((v, i) => { if (i & 1) return; const c = own.count + (i >> 1); col[c] = H.n + mids.length; mids.push([col[v], col[own.mid[i + 1]]]); }), /* a point between two others (smooth.js) moves with both, also when these are such points themselves */ Math.ceil((HEADS + (H.n + mids.length) * 2) / W)), h = m + block * list.length, d = new Uint8Array(W * h * 4); // column of each vertex, then a block per face
    H.ids.forEach((v, i) => { const c = i + 1; d[v * 4] = c & 255; d[v * 4 + 1] = c >> 8; }); for (let i = 0; i < mids.length; i++) { const c = H.n + i + 1, o = (own.count + i) * 4; d[o] = c & 255; d[o + 1] = c >> 8; } if (span !== list.length) console.warn('faces: ids of one host must follow each other', A.name);
    const q = (v, s) => Math.max(0, Math.min(255, Math.round(128 + (v / s) * 127)));
    list.forEach((f, j) => { const r = bake(H, rec.subarray((f - 1) * REC, f * REC)), o = (m + j * block) * W * 4; [r.eyes[0], r.eyes[1], r.mouth[0], r.mouth[1]].forEach((v, a) => { for (let x = 0; x < 3; x++) d[o + a * 4 + x] = q(v[x], SPAN); }); d[o + 3] = rec[(f - 1) * REC + 20]; for (let i = 0; i < H.n; i++) for (let x = 0; x < 3; x++) { d[o + (HEADS + i * 2) * 4 + x] = q(r.d[i * 3 + x], SPAN); d[o + (HEADS + i * 2 + 1) * 4 + x] = q(r.dn[i * 3 + x], 1); } const E = new Float32Array((H.n + mids.length) * 6); for (let i = 0; i < H.n; i++) for (let x = 0; x < 3; x++) { E[i * 6 + x] = r.d[i * 3 + x]; E[i * 6 + 3 + x] = r.dn[i * 3 + x]; } mids.forEach(([a, b], k) => { const i = H.n + k; for (let x = 0; x < 6; x++) { const v = E[i * 6 + x] = ((a < 0 ? 0 : E[a * 6 + x]) + (b < 0 ? 0 : E[b * 6 + x])) / 2; d[o + (HEADS + i * 2) * 4 + (x < 3 ? x : x + 1)] = q(v, x < 3 ? SPAN : 1); } }); });
    const t = new THREE.DataTexture(d, W, h); t.needsUpdate = true; u.tFP.value = t; u.uFP.value.set(first, m, block, list.length); F.ms += performance.now() - t0; F.bytes += d.length; return u;
  };
  // for phones, after everything that needs the finest head: only the corners in keep (old numbers, in their new order) stay
  F.pack = (A, keep) => {
    const u = A.face; if (!u || u.tFP.value === none) return; const src = u.tFP.value.image, d = src.data, [, m, block, n] = u.uFP.value.toArray(), col = new Map(), m2 = Math.ceil(keep.length / W); for (const v of keep) { const c = d[v * 4] + d[v * 4 + 1] * 256; if (c && !col.has(c)) col.set(c, col.size + 1); }
    const block2 = Math.ceil((HEADS + col.size * 2) / W), out = new Uint8Array(W * (m2 + block2 * n) * 4); keep.forEach((v, i) => { const c = col.get(d[v * 4] + d[v * 4 + 1] * 256) || 0; out[i * 4] = c & 255; out[i * 4 + 1] = c >> 8; });
    for (let j = 0; j < n; j++) { const a = (m + j * block) * W * 4, b = (m2 + j * block2) * W * 4; out.set(d.subarray(a, a + HEADS * 4), b); for (const [c, k] of col) { const p = a + (HEADS + (c - 1) * 2) * 4; out.set(d.subarray(p, p + 8), b + (HEADS + (k - 1) * 2) * 4); } }
    const t = new THREE.DataTexture(out, W, m2 + block2 * n); t.needsUpdate = true; u.tFP.value = t; u.uFP.value.y = m2; u.uFP.value.z = block2;
  };
  return F;
}
// vertex side: moves the head's vertices; needs iLook (byte 2 and two bits of 3: the face id). Whoever keeps people in a table defines FACE_ID() instead.
export const GEN_VERT = `
  uniform highp sampler2D tFP; uniform vec4 uFP; flat varying int vFid;
  #ifndef FACE_ID
    #define FACE_ID() int(iLook.z + mod(iLook.w, 4.0) * 256.0 + 0.5) /* two bits of w: glasses, src/crowd/glasses.js; its high half: attend.js */
  #endif
  vec3 fgE[2]; vec3 fgM[2]; // how far eyes and mouth corners moved
  vec4 fgT(int o) { return texelFetch(tFP, ivec2(o & 511, o >> 9), 0); }
  void fgShape(inout vec3 p, inout vec3 n) {
    vFid = FACE_ID(); fgE[0] = fgE[1] = fgM[0] = fgM[1] = vec3(0.0);
    int f = vFid - int(uFP.x); if (vFid == 0 || f < 0 || f >= int(uFP.w) || aK.x < 0.5 || aK.x > 2.5) return;
    int o = (int(uFP.y) + f * int(uFP.z)) * 512; if (aK.x > 1.5 && fgT(o).a > 0.5) { p = vec3(0.0, 0.1, 1.55); return; } // cropped: only the hair painted on the scalp
    #ifndef CW_FAR
    const vec3 z = vec3(128.0 / 255.0); const float s = ${(SPAN * 255 / 127).toFixed(6)};
    fgE[0] = (fgT(o).xyz - z) * s; fgE[1] = (fgT(o + 1).xyz - z) * s; fgM[0] = (fgT(o + 2).xyz - z) * s; fgM[1] = (fgT(o + 3).xyz - z) * s;
    if (gl_VertexID >= int(uFP.y) * 512) return; // vertices somebody added after the avatar's own
    vec4 c = fgT(gl_VertexID); int i = int(c.x * 255.0 + 0.5) + int(c.y * 255.0 + 0.5) * 256 - 1; if (i < 0) return;
    vec3 dp = fgT(o + ${HEADS} + i * 2).xyz - z, dn = fgT(o + ${HEADS + 1} + i * 2).xyz - z; p += dp * s; n = normalize(n + dn * 2.008);
    #endif
  }`;
export const GEN_FRAG = `
  uniform mediump sampler2DArray tFC; uniform vec4 uFC; uniform vec3 uHairR, uSkinR; uniform float uKid, uBig; flat varying int vFid; vec4 fgR[6]; bool fgOn; float fgW; vec3 fgSkin, fgHair, fgHC;
  float fgDk; bool fgLash;
  void fgLoad() { int id = vFid & 65535; fgLash = vFid > 65535; fgOn = id > 0; fgW = 0.0; fgDk = 1.0 - smoothstep(0.14, 0.42, uSkin.r); if (!fgOn) return; int o = id * 8, w = int(uFC.x); for (int i = 0; i < 6; i++) fgR[i] = texelFetch(tFC, ivec3((o + i) % w, (o + i) / w, int(uFC.z)), 0); // 0: donors, mix, skin.r  1: skin.gb, flush, hair.r  2: hair.gb, grey, iris.r  3: iris.gb, stubble, freckles  4: age, lips, brows, cropped  5: beard (0 none, up to 0.49 full, from 0.5 round the mouth)
    fgSkin = vec3(fgR[0].w, fgR[1].xy); fgSkin *= fgSkin; fgHair = vec3(fgR[1].w, fgR[2].xy); fgHair *= fgHair; fgDk = 1.0 - smoothstep(0.14, 0.42, fgSkin.r); }
  vec3 fgPaint(vec3 c, inout float hair, float edge, float Lb, bool card, vec2 uv, vec2 du, vec2 dv) { float px = max(length(du), length(dv)); /* painted strands finer than a pixel fade to their mean instead of turning to specks */ // skin borrowed from two other heads inside the outline of the face, all of it in this person's colours
    float L = dot(c, vec3(0.2126, 0.7152, 0.0722)), LR = max(dot(uHairR, vec3(0.2126, 0.7152, 0.0722)), 0.002); Lb = max(Lb, LR * 0.45); /* near the edge of a piece the blur takes in the black beside it */ float str = mix(fN(vec2(uv.x * 460.0 + 7.0 * fN(uv * 40.0), uv.y * 46.0)), 0.5, clamp(px * 460.0 - 0.15, 0.0, 1.0)), gr = clamp(fgR[2].z + (str - 0.5) * 2.2 * fgR[2].z * (1.15 - fgR[2].z), 0.0, 1.0); /* grey comes strand by strand */
    vec3 hc = mix(fgHair, vec3(0.34, 0.333, 0.322), gr); fgHC = mix(fgHair, vec3(0.33, 0.315, 0.29), fgR[2].z); if (fgLash) return min(fgHair * 0.35, vec3(0.012)); /* lashes */
    float hl = dot(hc, vec3(0.2126, 0.7152, 0.0722)), up = hl / LR; float fib = clamp(L / max(Lb, 0.0015), 0.35, 1.5); fib = mix(fib, clamp(fib, 0.72, 1.25), fgR[2].z); float light = smoothstep(1.2, 4.0, up); fib = mix(fib, pow(fib, 0.24), max(0.85 * light * (1.0 - 0.55 * fgR[2].z), 0.7 * uBig)); fib = mix(fib, pow(fib, 0.36), smoothstep(0.05, 0.14, hl) * (1.0 - fgR[2].z) * (1.0 - light)); /* light hair on a head photographed with dark hair: its shadows between the locks would be black specks */ if (uBig > 0.5) fib *= mix(0.72 + 0.56 * fN(uv * vec2(330.0, 300.0) + 3.0 * fN(uv * 120.0)), 1.0, clamp(px * 300.0 - 0.2, 0.0, 1.0)); /* small curls over the big lumps */ if (card) { /* grey locks on a head of black ones: no zebra, no black bun */ gr = clamp(fgR[2].z + (fib - 1.0) * 0.8 * fgR[2].z * (1.15 - fgR[2].z), 0.0, 1.0); hc = mix(fgHair, vec3(0.34, 0.333, 0.322), gr); } vec3 hs = hc * mix(0.55, 1.0, smoothstep(0.3, 1.1, fib)) * pow(fib, 0.7) * clamp(pow(Lb / LR, 0.3), 0.55 + 0.4 * fgR[2].z, 1.35 - 0.2 * fgR[2].z) * (card ? 1.0 : 0.82 + 0.36 * str); if (card) return hs; /* black hair gets its shine from the light, not from what was painted */
    vec2 q = (uv - vec2(0.5, 0.345)) * vec2(1.0, 1.0); float top = smoothstep(0.186, 0.216, uv.y), w = top * (1.0 - smoothstep(0.75, 1.0, length(q / vec2(0.158, 0.142)))); w *= 1.0 - hair * (1.0 - smoothstep(0.222, 0.238, uv.y)); vec3 s = mix(c / uSkinR, vec3(0.86), clamp(edge * (1.3 + 1.9 * light), 0.0, 1.0) * (1.0 - w)); /* under the hair: scalp */ float br = 0.0;
    if (w > 0.0 && fgR[0].x < 0.95) { vec2 k = vec2(0.34, 0.31), g = (uv - vec2(0.33, 0.18)) / k; vec4 a = textureGrad(tFC, vec3(g, floor(fgR[0].x * 255.0 + 0.5)), du / k, dv / k), b = textureGrad(tFC, vec3(g, floor(fgR[0].y * 255.0 + 0.5)), du / k, dv / k); vec4 m = mix(a, b, fgR[0].z); m.rgb *= m.rgb * 2.0; s = mix(s, m.rgb, w); fgW = w; br = m.a * w; hair *= 1.0 - w; }
    { /* soot painted round the eyes, the nose and the mouth: lift the broad shade there, keep lines, lids, lips and brows */
      #ifndef CW_FAR
      float lw = dot(textureLod(tHead, vec2(clamp(uv.x, 0.003, 0.997) * 0.5, uv.y), 4.6 + uFC.w).rgb / uSkinR, vec3(0.3, 0.6, 0.1)); if (w > 0.0) { vec2 g = (uv - vec2(0.33, 0.18)) / vec2(0.34, 0.31); vec3 a = mix(textureLod(tFC, vec3(g, floor(fgR[0].x * 255.0 + 0.5)), 3.4 + uFC.w).rgb, textureLod(tFC, vec3(g, floor(fgR[0].y * 255.0 + 0.5)), 3.4 + uFC.w).rgb, fgR[0].z); a *= a * 2.0; lw = mix(lw, dot(a, vec3(0.3, 0.6, 0.1)), w); }
      vec2 a = vec2(abs(uv.x - 0.5), uv.y); float z = max(max(1.0 - smoothstep(0.55, 1.0, length((a - vec2(0.066, 0.300)) / vec2(0.078, 0.056))), 1.0 - smoothstep(0.5, 1.0, length((a - vec2(0.022, 0.355)) / vec2(0.055, 0.05)))), 1.0 - smoothstep(0.6, 1.0, length((a - vec2(0.0, 0.415)) / vec2(0.10, 0.058))));
      s *= mix(1.0, clamp(pow(0.93 / max(lw, 0.12), 0.75), 1.0, 2.1), (1.0 - uKid) * z * (1.0 - 0.7 * br) * (1.0 - clamp(edge * 2.0, 0.0, 1.0)));
      #endif
    }
    float d2 = dot((uv - vec2(0.5, 0.412)) / vec2(0.085, 0.06), (uv - vec2(0.5, 0.412)) / vec2(0.085, 0.06)), sL = max(dot(s, vec3(0.3, 0.6, 0.1)), 0.02), s0 = sL; /* dark skin: one undertone over the whole face, and no soot round the mouth */
    sL += fgDk * (0.25 + 0.4 * exp(-d2)) * smoothstep(0.32, 0.6, sL) * max(0.0, 0.98 - sL); s = mix(s, pow(vec3(sL), vec3(0.86, 1.0, 1.10)), 0.85 * fgDk);
    float lip = (1.0 - smoothstep(0.75, 1.15, length((uv - vec2(0.5, 0.408)) / vec2(0.048, 0.017)))); vec2 ck = vec2(abs(uv.x - 0.5) - 0.085, uv.y - 0.345); s *= mix(vec3(1.0), vec3(1.10, 0.82, 0.80), (0.22 + 0.5 * fgR[1].z) * (1.0 - 0.6 * fgDk) * (exp(-dot(ck, ck) * 700.0) + 0.7 * exp(-dot(q - vec2(0.0, 0.0), q) * 1500.0))); s *= mix(vec3(1.0), vec3(1.0, 0.72, 0.74), lip * fgR[4].y * (1.0 - fgDk));
    vec3 skin = s * fgSkin; skin = mix(skin, mix(fgSkin * vec3(1.12, 0.76, 0.80), vec3(0.34, 0.105, 0.095), 0.22 + 0.25 * fgR[4].y) * clamp(pow(s0, 0.8) * 1.05, 0.1, 1.25), lip * fgDk * 0.8); skin = mix(skin, mix(fgHair, fgHC, 0.35 + 0.3 * smoothstep(0.61, 0.7, fgR[4].x)) * (0.35 + 0.8 * dot(s, vec3(0.333))), br * fgR[4].z); return mix(skin, hs, smoothstep(0.24, 0.84, mix(hair, edge, 0.88) + (edge > 0.01 ? (0.45 * mix(fN(vec2(uv.x * 700.0 + 5.0 * fN(uv * 90.0), uv.y * 60.0)), 0.5, clamp(px * 700.0 - 0.15, 0.0, 1.0)) + 0.35 * mix(fN(vec2(uv.x * 260.0, uv.y * 40.0)), 0.5, clamp(px * 260.0 - 0.15, 0.0, 1.0)) + 0.35 * mix(fN(uv * 70.0), 0.5, clamp(px * 90.0 - 0.15, 0.0, 1.0)) - 0.575) * 1.25 * (1.0 - edge * 0.5) : 0.0))); }`;
