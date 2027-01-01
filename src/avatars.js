// Microsoft Rocketbox avatars (MIT), packed by tools/people: one vertex buffer with four detail levels, one colour, one normal +
// dye-mask and one head/hair texture each, and every clip baked to bone matrices so the GPU can animate whole crowds.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { patch, G } from './materials.js';
import { CLOTH_VERT, CLOTH_FRAG, loadFabrics, readMask } from './extras/clothing/fabric.js';
import { makeWardrobe } from './extras/clothing/outfits.js';
import { fitGear } from './extras/clothing/gear.js';
import { addHeld, HELD } from './crowd/held.js';
import { GAZE } from './crowd/gaze.js';
import { HAT_GLSL, UNDER_GLSL } from './people2/hats/cloth.js';

const DIR = new URL('../assets/people/', import.meta.url).href;
export const HERO = 'Business_Male_01';
const HERO_CLIPS = ['m_idle_neutral_01', 'm_walk_neutral_02', 'm_run_neutral_01'];

async function bin(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  const T = { Int16Array, Int8Array, Uint16Array, Uint8Array }; head.data = head.parts.map(([t, o, l]) => new T[t](b, 4 + n + o, l)); return head;
}
// quaternion + position per bone and frame -> rows of 3x4 matrices in a float texture
function animTexture(A) {
  const [D] = A.data, B = A.bones, W = A.clips.find((c) => /walk_neutral_02$/.test(c.name)), had = D.length / (B * 7), rows = had + (W ? W.frames : 0), high = Math.ceil(rows / 2), at = (r, b) => ((r % high) * 2 * B + (r >= high ? B : 0) + b) * 12, out = new Float32Array(high * 2 * B * 12); // two columns of poses: many GPUs take no texture higher than 8192
  for (let i = 0; i < D.length; i += 7) {
    const n = i / 7, o = at((n / B) | 0, n % B);
    let x = D[i], y = D[i + 1], z = D[i + 2], w = D[i + 3]; const k = 1 / Math.hypot(x, y, z, w); x *= k; y *= k; z *= k; w *= k; const s = 1 / 8191;
    out[o] = 1 - 2 * (y * y + z * z); out[o + 1] = 2 * (x * y - z * w); out[o + 2] = 2 * (x * z + y * w); out[o + 3] = D[i + 4] * s;
    out[o + 4] = 2 * (x * y + z * w); out[o + 5] = 1 - 2 * (x * x + z * z); out[o + 6] = 2 * (y * z - x * w); out[o + 7] = D[i + 5] * s;
    out[o + 8] = 2 * (x * z - y * w); out[o + 9] = 2 * (y * z + x * w); out[o + 10] = 1 - 2 * (x * x + y * y); out[o + 11] = D[i + 6] * s;
  }
  // one more clip: that walk with both halves of the stride alike, for the cards of src/crowd/sheet.js, whose second half is the first one in the mirror. Bones 6..23 are the left limbs, 24..41 the right ones
  if (W) { const F = W.frames, S = [1, -1, -1, -1, -1, 1, 1, 1, -1, 1, 1, 1]; /* a 3x4 matrix between two mirrors */ for (let f = 0; f < F; f++) { const g = (f + F / 2) % F, g0 = Math.floor(g), u = g - g0; for (let b = 0; b < B; b++) { const m = b < 6 ? b : b < 24 ? b + 18 : b - 18, o = at(had + f, b), p = at(W.row + f, b), q0 = at(W.row + g0, m), q1 = at(W.row + (g0 + 1) % F, m); for (let k = 0; k < 12; k++) out[o + k] = (out[p + k] + S[k] * (out[q0 + k] * (1 - u) + out[q1 + k] * u)) / 2; } } }
  const t = new THREE.DataTexture(out, B * 6, high, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; t.userData.live = true; // read while playing (stadium/rise.js), so src/memory.js must not let go of it
  return { tex: t, at, pose: (r, b) => { const o = at(r, b); return out.subarray(o, o + 12); }, clips: Object.fromEntries([...A.clips, ...(W ? [{ ...W, name: W.name.replace('neutral_02', 'even'), row: had }] : [])].map((c) => [c.name.replace(/^[mf]_/, ''), c])) };
}

// The same for phones in a sixth of the memory: turn and place as they are in the file, two whole-number texels a bone; the graphics card makes the matrix (POSE_LITE). Half as many pictures a second (tools/people/lite.py)
function animLite(A) {
  const [D] = A.data, B = A.bones, W = A.clips.find((c) => /walk_neutral_02$/.test(c.name)), had = D.length / (B * 7), rows = had + (W ? W.frames : 0), out = new Int16Array(rows * B * 8), m = new Float32Array(12);
  for (let i = 0; i < had * B; i++) { for (let k = 0; k < 7; k++) out[i * 8 + k] = D[i * 7 + k]; }
  const pose = (r, b, to = m) => { const i = (r * B + b) * 8, k = 1 / Math.hypot(out[i], out[i + 1], out[i + 2], out[i + 3]), x = out[i] * k, y = out[i + 1] * k, z = out[i + 2] * k, w = out[i + 3] * k, s = 1 / 8191;
    to[0] = 1 - 2 * (y * y + z * z); to[1] = 2 * (x * y - z * w); to[2] = 2 * (x * z + y * w); to[3] = out[i + 4] * s; to[4] = 2 * (x * y + z * w); to[5] = 1 - 2 * (x * x + z * z); to[6] = 2 * (y * z - x * w); to[7] = out[i + 5] * s; to[8] = 2 * (x * z - y * w); to[9] = 2 * (y * z + x * w); to[10] = 1 - 2 * (x * x + y * y); to[11] = out[i + 6] * s; return to; };
  // the walk with both halves of the stride alike, as in animTexture(): there means of matrices, here of turns. In the mirror (x) a turn keeps x and w
  if (W) { const F = W.frames, q = (r, b, s, u, o) => { const i = (r * B + b) * 8, M = s < 0 ? [1, -1, -1, 1, -1, 1, 1] : [1, 1, 1, 1, 1, 1, 1]; let d = 0; for (let k = 0; k < 4; k++) d += out[i + k] * M[k] * o[k]; for (let k = 0; k < 7; k++) o[k] += out[i + k] * M[k] * u * (k < 4 && d < 0 ? -1 : 1); };
    for (let f = 0; f < F; f++) { const g = (f + F / 2) % F, g0 = Math.floor(g), u = g - g0; for (let b = 0; b < B; b++) { const n = b < 6 ? b : b < 24 ? b + 18 : b - 18, o = [0, 0, 0, 0, 0, 0, 0]; q(W.row + f, b, 1, 1, o); q(W.row + g0, n, -1, 1 - u, o); q(W.row + (g0 + 1) % F, n, -1, u, o); const l = 32767 / Math.hypot(o[0], o[1], o[2], o[3]), i = ((had + f) * B + b) * 8; for (let k = 0; k < 7; k++) out[i + k] = Math.round(k < 4 ? o[k] * l : o[k] / 2); } } }
  const t = new THREE.DataTexture(out, B * 2, rows, THREE.RGBAIntegerFormat, THREE.ShortType); t.internalFormat = 'RGBA16I'; t.needsUpdate = true; t.userData.live = true;
  return { tex: t, pose, clips: Object.fromEntries([...A.clips, ...(W ? [{ ...W, name: W.name.replace('neutral_02', 'even'), row: had }] : [])].map((c) => [c.name.replace(/^[mf]_/, ''), c])) };
}
const POSE_LITE = `uniform highp isampler2D tAnim;
  mat4 cwBone(float b, float r) { ivec2 p = ivec2(int(b) * 2, int(r)); vec4 q = normalize(vec4(texelFetch(tAnim, p, 0))); vec3 t = vec3(texelFetch(tAnim, p + ivec2(1, 0), 0).xyz) / 8191.0, a = q.xyz + q.xyz, x = q.x * a, w = q.w * a; float yy = q.y * a.y, yz = q.y * a.z, zz = q.z * a.z;
    return mat4(1.0 - yy - zz, x.y + w.z, x.z - w.y, 0.0, x.y - w.z, 1.0 - x.x - zz, yz + w.x, 0.0, x.z + w.y, yz - w.x, 1.0 - x.x - yy, 0.0, t, 1.0); }`;

export let VERT_HEAD = `
  attribute vec4 aJ, aW, aK, iA, iB, iD; uniform vec4 uCut; // uCut: plan position of the viewer, where cards take over, over how many metres; everybody has their own place in that band and fades within 0.6 m. iD: the clip its card shows, as iA; 0 frames: none; + 1000 * the pictures of its stride, 10: cards in 12 directions, 8: in 8
  uniform highp sampler2D tAnim; uniform float uT; uniform vec3 uSkC, uSkR; uniform float uHatFit;
  mat4 cwBone(float b, float r) { int n = int(r), h = textureSize(tAnim, 0).y; ivec2 p = ivec2(int(b) * 3 + (n < h ? 0 : 126), n < h ? n : n - h); vec4 x = texelFetch(tAnim, p, 0), y = texelFetch(tAnim, p + ivec2(1, 0), 0), z = texelFetch(tAnim, p + ivec2(2, 0), 0); return mat4(x.x, y.x, z.x, 0.0, x.y, y.y, z.y, 0.0, x.z, y.z, z.z, 0.0, x.w, y.w, z.w, 1.0); }
  mat4 cwPose(float r) {
    #ifdef CW_FAR
      return cwBone(aJ.x, r) * (aW.x / max(aW.x + aW.y, 0.01)) + cwBone(aJ.y, r) * (aW.y / max(aW.x + aW.y, 0.01));
    #else
      return cwBone(aJ.x, r) * aW.x + cwBone(aJ.y, r) * aW.y + cwBone(aJ.z, r) * aW.z + cwBone(aJ.w, r) * aW.w;
    #endif
  }
  ${GAZE}
  ${CLOTH_VERT}
  mat4 cwM; bool cwOff;
  void cwSkin() {
    float f = mod(uT * iA.z + iA.w, iA.y), f0 = floor(f);
    #ifdef CW_FAR
      cwM = cwPose(iA.x + f0);
    #else
      cwM = cwPose(iA.x + f0) * (1.0 - fract(f)) + cwPose(iA.x + mod(f0 + 1.0, iA.y)) * fract(f);
    #endif
    if (iC.x != 0.0 || iC.y != 0.0 || iC.z != 0.0 || uGuest.w > 0.0) cwM = cwLook(cwM, iA.x + f0);
    #ifdef USE_INSTANCING
      if (iD.y < -0.5) { float l = floor(-iD.y), b = -iD.y - l, g = mod(uT * iD.z + iD.w, l), g0 = floor(g), u = g - g0; cwM = cwM * (1.0 - b) + (cwPose(iD.x + g0) * (1.0 - u) + cwPose(iD.x + mod(g0 + 1.0, l)) * u) * b; } // from one thing they do to the next (src/crowd/life.js)
      else if (iD.y > 0.5) { float e = uCut.z - fract(floor((iB.w - 0.84) * 1062.5 + 0.5) * 0.618034) * (uCut.w - 1.0) - distance(instanceMatrix[3].xz, uCut.xy), b = 1.0 - smoothstep(1.2, 8.0, e); if (b > 0.0) { float n = floor(iD.y / 1000.0), l = iD.y - n * 1000.0, g = mod(uT * iD.z + iD.w, l); if (iD.z > 0.0 && e < 1.3) g = (floor(g / l * n) + 0.5) / n * l; /* step for step with the card */ float g0 = floor(g), u = g - g0; mat4 M = cwPose(iD.x + g0); if (u > 0.01) M = M * (1.0 - u) + cwPose(iD.x + mod(g0 + 1.0, l)) * u; if ((iB.y > 9.5 && iB.y < 11.5) || iB.y > 13.5) for (int k = 0; k < 4; k++) if ((aJ[k] > 5.5 && aJ[k] < 19.5) || (aJ[k] > 23.5 && aJ[k] < 37.5)) b *= 1.0 - aW[k]; /* whoever carries something keeps hold of it */ cwM = cwM * (1.0 - b) + M * b;
        vec2 D = normalize(uCut.xy - instanceMatrix[3].xz), F = normalize(instanceMatrix[2].xz); float az = atan(D.x * F.y - D.y * F.x, dot(D, F)), t = 6.2831853 / (n > 9.5 ? 12.0 : 8.0); az = (az - t * floor(az / t + 0.5)) * (1.0 - smoothstep(1.2, 4.0, e)); cwM = mat4(cos(az), 0.0, -sin(az), 0.0, 0.0, 1.0, 0.0, 0.0, sin(az), 0.0, cos(az), 0.0, 0.0, 0.0, 0.0, 1.0) * cwM; /* turned as in the picture, 15 degrees at most */ } } // whoever is about to become a card comes into its pose on the way there
    #endif
    cwOff = aK.y > 0.5 && aK.y != iB.x && aK.y != iB.y && !(aK.y == 2.0 && iB.x == 20.0) && (aK.y > 9.5 || cwGearOff(aK.y, iB.x));
  }
  // the few triangles of a distant head hang on corners at the lips and nostrils, which face anywhere: there the head is lit as the round thing it is
  vec3 cwNormal(vec3 n) {
    #if defined(CW_FAR) || defined(CW_ROUND)
      if (aK.x > 0.5 && aK.x < 1.5) { vec3 d = (position - uSkC) / (uSkR * uSkR); if (d.y < 0.0) d.y *= 1.7; if (d.z < 0.0) d.z = max(d.z * 0.35, -0.2 * length(d.xy)); /* a face is flat, cheeks, chin and throat look forward */ return normalize(mix(n, normalize(d), 0.7)); }
    #endif
    return n;
  }
  vec3 cwPos(vec3 p) {
    if (cwOff) return vec3(0.0, -4.0, 0.0);
    if (iB.x > 0.5 && aK.x > 0.5 && aK.x < 2.5 && uHatFit > 0.5) p += (aG.yzw - 0.5) * 0.3; // hair lies flat under a hat and swells out again below it (people2/hats/crowd.js)
    return (cwM * vec4(cwBulk(p, normal), 1.0)).xyz;
  }`;
const FRAG_HEAD = `
  uniform sampler2D tBody, tHead, tBodyN; uniform vec4 uGain; uniform float uNrm;
  varying vec4 vK; varying vec4 vCW; varying float vCut; varying vec2 vCuv; varying vec3 vCp;
  float cwCloth, cwSkinK, cwRough; vec3 cwN;
  float cwH(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  uniform vec3 uHatEye; ${HAT_GLSL}${UNDER_GLSL}${CLOTH_FRAG}${HELD}
  vec3 cwPerturb(vec3 N, vec3 P, vec2 uv, vec3 m) { vec3 q0 = dFdx(P), q1 = dFdy(P); vec2 s0 = dFdx(uv), s1 = dFdy(uv); vec3 a = cross(q1, N), b = cross(N, q0), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float d = max(dot(T, T), dot(B, B)); float k = d == 0.0 ? 0.0 : inversesqrt(d); return normalize(T * (m.x * k) + B * (m.y * k) + N * m.z); }`;

// the look: dyed cloth with weave, skin with a warm terminator, hair cards, hats and hand props, all from one draw
export function peopleShader(sh, u) {
  Object.assign(sh.uniforms, u);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + VERT_HEAD + '\nvarying vec4 vK, vCW, vG; varying float vCut; varying vec2 vCuv; varying vec3 vCp; flat varying float vRow;')
    .replace('#include <beginnormal_vertex>', 'cwSkin(); vec3 objectNormal = mat3(cwM) * cwNormal(normal);')
    .replace('#include <begin_vertex>', 'vec3 transformed = cwPos(position); vRow = cwRow(); vG = aG; vK = aK; vCW = vec4(iB.z, iB.w, float(cwOff), iB.x); vCut = clamp((uCut.z - fract(floor((iB.w - 0.84) * 1062.5 + 0.5) * 0.618034) * (uCut.w - 1.0) - distance(instanceMatrix[3].xz, uCut.xy) - 0.5) * 1.6 + 0.5, 0.0, 1.0); { vec3 e = cameraPosition - instanceMatrix[3].xyz; if (e.y > 0.0 && e.y < 2.0) vCut *= smoothstep(0.20, 0.30, length(e.xz)); } /* a lens inside somebody shows no linings: they dissolve */ vCuv = uv; vCp = position;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + FRAG_HEAD)
    .replace('#include <map_fragment>', `
      { float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (vCW.x >= 0.0 ? n > vCW.x : n < -vCW.x) discard; if (n >= vCut) discard; }
      cwCloth = 0.0; cwSkinK = 0.0; cwRough = 0.6; cwFuzz = 0.0; cwDepth = 0.0; cwLayer = 0.0; cwAlpha = 0.0; cwBend = vec2(0.0); cwCuv = vCuv * uCloth; cwN = vec3(0.0, 0.0, 1.0); vec3 cc; float tone = vCW.y;
      if (vK.x < 0.5) {
        cc = texture2D(tBody, vCuv).rgb; vec3 m = texture2D(tBodyN, vCuv).rgb; float L = dot(cc, vec3(0.2126, 0.7152, 0.0722)), t = smoothstep(0.62, 0.88, m.b), b = 1.0 - smoothstep(0.12, 0.38, m.b);
        cwSkinK = (1.0 - t - b) * smoothstep(0.35, 0.6, vK.z / 255.0); cwCloth = t + b; vec3 worn = cc * mix(1.0, tone, cwSkinK); float rough = mix(0.42, 0.55, cwSkinK);
        if (vK.z < 60.0) { worn = cwShoe(cc); rough = cwRough; } else if (t < 0.5 && vG.y > 0.45 && cwL(0).a > 0.5 && cwBit(floor(cwL(4).a * 255.0 + 0.5), 2.0)) { worn = cwSleeve(L); cwSkinK = 0.0; cwCloth = 1.0; rough = cwRough; }
        if (t > 0.5) cc = mix(worn, cwTop(L, cc / uGain.x), t); else if (b > 0.5) cc = mix(worn, cwBottom(L, cc / uGain.z), b); else { cc = worn; if (cwCloth < 0.99) { cwFuzz = 0.0; cwDepth = 0.0; } }
        cwRough = mix(rough, cwRough, cwCloth);
        cwN = vec3((m.xy * 2.0 - 1.0) * uNrm * mix(1.0, 1.35, cwCloth) + cwBend, 1.0);
      } else if (vK.x < 2.5) {
        bool card = vK.x > 1.5; vec4 h = texture2D(tHead, vec2((clamp(vCuv.x, 0.003, 0.997) + (card ? 1.0 : 0.0)) * 0.5, vCuv.y)); if (card && h.a < 0.42) discard; cc = h.rgb;
        float warm = clamp((cc.r - cc.b) * 3.0, 0.0, 1.0); cwSkinK = card ? 0.0 : warm * smoothstep(0.03, 0.16, cc.r); cc *= mix(1.0, tone, cwSkinK); cwRough = mix(0.62, 0.46 + 0.12 * cwH(floor(vCuv * 700.0)), cwSkinK);
      } else if (vK.y < 2.5 || vK.y > 19.5) { cc = cwHat(vK.y); cwCloth = 1.0; }
      else if (vK.y > 9.5) cc = cwHeld(vK.y, vK.z);
      else if (vK.y > 4.5) { cwHairy = 0.0; cc = cwGear(vK.y); if (abs(dot(normalize(vNormal), normalize(vViewPosition))) < cwHairy) discard; /* loose fibres: the outline of wool is not a clean line */ cwCloth = 1.0; cwN = vec3(cwBend, 1.0); }
      else if (vK.y < 3.5) { cc = vec3(0.012); cwRough = 0.12; }
      else { cc = vK.z > 128.0 ? vec3(0.75) : vec3(0.42, 0.012, 0.016); cwRough = 0.32; }
      vec3 cwW = vec3(0.5); if (cwCloth > 0.02) { cwW = texture(tFab, vec3(cwCuv, cwLayer)).rgb; cc *= 1.0 + (cwW.b * 2.0 - 1.0) * cwCloth; }
      diffuseColor.rgb = cc;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cwRough;')
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (vK.x > 1.5 && vK.x < 2.5) { normal *= faceDirection; nonPerturbedNormal = normal; } // hair is lit by its outward side from both sides')
    .replace('#include <normal_fragment_maps>', `
      #ifndef CW_FAR
      { vec3 P = -vViewPosition; float d = length(P);
        cwN.xy += (cwW.rg * 2.0 - 1.0) * (cwDepth * cwCloth);
        normal = vK.x > 2.5 && (vK.y < 2.5 || vK.y > 19.5) ? hatBump(normal, P, vCuv) : cwPerturb(normal, P, vCuv, normalize(cwN)); }
      #endif`)
    .replace('#include <opaque_fragment>', `if (any(isnan(outgoingLight)) || any(isinf(outgoingLight)) || !(dot(outgoingLight, vec3(1.0)) < 1e4)) outgoingLight = vec3(0.02); outgoingLight = clamp(outgoingLight, 0.0, 60.0); // one bad pixel would spread over the whole picture in the glow\n#include <opaque_fragment>`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      { float nl = dot(normal, directionalLights[0].direction), nv = saturate(dot(normal, normalize(vViewPosition)));
        reflectedLight.directDiffuse *= mix(vec3(1.0), vec3(1.55, 0.95, 0.78), cwSkinK * (1.0 - smoothstep(0.0, 0.42, nl)));   // light bleeding through skin at the terminator
        reflectedLight.indirectDiffuse *= 1.0 + cwSkinK * vec3(0.10, 0.02, 0.0);
        // loose fibres catch light at the edge of the figure, in a paler shade of the cloth
        float fz = cwFuzz * cwCloth, rim = pow(1.0 - nv, 3.5); vec3 base = max(diffuseColor.rgb, vec3(0.004)), fibre = mix(base, vec3(dot(base, vec3(0.33)) * 0.6 + 0.10), 0.55);
        float wrap = saturate(nl * 0.75 + 0.25) / max(0.12, saturate(nl)); reflectedLight.directDiffuse *= mix(1.0, min(wrap, 1.6), fz * 0.35);
        reflectedLight.directDiffuse += reflectedLight.directDiffuse / base * fibre * (fz * rim * 0.9); reflectedLight.indirectDiffuse += reflectedLight.indirectDiffuse / base * fibre * (fz * rim * 0.55); reflectedLight.directSpecular *= 1.0 - 0.8 * saturate(fz); }
      #endif`);
}
export function depthMaterial(u, far) {
  u.uSunIn ||= { value: new THREE.Vector3() }; // towards the sun; casters sit 14 mm behind the surface, hair cards (solid in the shadow map) 50 mm, so nothing shades itself in a grid
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); if (far) m.defines = { CW_FAR: 1 };
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uSunIn;' + VERT_HEAD).replace('#include <begin_vertex>', 'cwSkin(); vec3 transformed = cwPos(position); transformed -= transpose(mat3(instanceMatrix)) * uSunIn * (aK.x > 1.5 && aK.x < 2.5 ? 0.05 : 0.014); if (iB.z < 0.0 || uCut.z - fract(floor((iB.w - 0.84) * 1062.5 + 0.5) * 0.618034) * (uCut.w - 1.0) - distance(instanceMatrix[3].xz, uCut.xy) <= 0.5) transformed = vec3(0.0, -4.0, 0.0);' /* the same line as in crowd/masses.js: past it the card casts */); };
  m.customProgramCacheKey = () => 'crowdDepth3' + (far ? 1 : 0); return m;
}

// the source models carry most hair cards twice, back to back in the same place; drawn two-sided they fight each other in a grid of dots. Keep the copy that faces away from the skull
function singleCards(ix, P, N, K, c) {
  const seen = new Map(), out = [], at = (i) => P[i * 3] + ',' + P[i * 3 + 1] + ',' + P[i * 3 + 2];
  for (let t = 0; t < ix.length; t += 3) { const v = [ix[t], ix[t + 1], ix[t + 2]]; if (K[v[0] * 4] !== 2) { out.push(...v); continue; }
    const p = v.map(at), s = [...p].sort(), i = p.indexOf(s[0]), turn = p[(i + 1) % 3] === s[1] ? 1 : -1, key = s.join('|'); let up = 0; for (const a of v) for (let k = 0; k < 3; k++) up += N[a * 4 + k] * (P[a * 3 + k] / 12000 - c[k]);
    const o = seen.get(key + -turn); if (o) { if (up > o.up) { for (let k = 0; k < 3; k++) out[o.at + k] = v[k]; } seen.delete(key + -turn); continue; }
    seen.set(key + turn, { at: out.length, up }); out.push(...v); }
  return new ix.constructor(out);
}
// better coarse heads (tools/people/heads.mjs): lips closed, eyes kept, nothing of the gums; they take the place of the head's triangles in the levels 1 to 3
function newHeads(lods, K, H, name, F) {
  const f = F?.far[name]; if (f) lods = lods.map((ix, l) => (l === 3 ? F.data[0].slice(f[0], f[0] + f[1]) : ix)); // the last level: tools/people/far.mjs
  const h = H?.heads[name]; if (!h) return lods; return lods.map((ix, l) => { if (!l || !h[l - 1] || (f && l === 3)) return ix; let n = 0; for (let i = 0; i < ix.length; i += 3) if (K[ix[i] * 4] !== 1) n += 3; const [at, len] = h[l - 1], o = new ix.constructor(n + len); n = 0; for (let i = 0; i < ix.length; i += 3) if (K[ix[i] * 4] !== 1) { o[n++] = ix[i]; o[n++] = ix[i + 1]; o[n++] = ix[i + 2]; } o.set(H.data[0].subarray(at, at + len), n); return o; });
}
const LITE_CAST = /^(Male_Adult_(01|03|06)|Female_Adult_(04|07|14)|(Fem|M)ale_Child_01)$/; // the same in tools/people/lite.py
// the agent keeps a real skeleton so gaits can blend. Loaded by itself: the player walks before the crowd is there
export async function loadHero(lite = false) {
  const gl = new GLTFLoader(), tl = new THREE.TextureLoader(), tex = (f, srgb = true, aniso = 4) => tl.loadAsync(DIR + f).then((t) => { t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; });
  const clips = {}; let hero = null;
  try {
    const f = lite ? '_512.jpg' : '.jpg', [g, body, head, bn, hn] = await Promise.all([gl.loadAsync(`${DIR}${HERO}.glb`), tex(`${HERO}/body${f}`, true, 8), tex(`${HERO}/head${f}`, true, 8), lite ? null : tex(`${HERO}/body_n.jpg`, false), lite ? null : tex(`${HERO}/head_n.jpg`, false)]);
    const mats = { body: new THREE.MeshPhysicalMaterial({ map: body, normalMap: bn, roughness: 0.82, sheen: 0.35, sheenRoughness: 0.55, sheenColor: new THREE.Color(0x3a3d46) }), head: new THREE.MeshStandardMaterial({ map: head, normalMap: hn, roughness: 0.5 }) };
    patch(mats.head, 'heroskin', (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        reflectedLight.directDiffuse *= mix(vec3(1.0), vec3(1.55, 0.95, 0.78), 1.0 - smoothstep(0.0, 0.42, dot(normal, directionalLights[0].direction)));
      #endif`); });
    g.scene.traverse((o) => { if (!o.isMesh) return; const k = /opacity/.test(o.material.name) ? 'opacity' : /head/.test(o.material.name) ? 'head' : 'body'; o.userData.part = k; o.material = mats[k] || mats.head; });
    hero = { scene: g.scene };
    await Promise.all(HERO_CLIPS.map(async (c) => {
      const clip = (await gl.loadAsync(`${DIR}anim/${c}.glb`)).animations[0]; clip.tracks = clip.tracks.filter((t) => !/MotionExtractionHelper|Footsteps/.test(t.name));
      for (const t of clip.tracks) if (t.name === 'Bip01.position') { const v = t.values, x0 = v[0], z0 = v[2]; for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; } } // paths and the player drive position
      clip.name = c; clips[c] = clip;
    }));
  } catch (e) { console.warn('agent failed', e); }
  return { clips, hero };
}
export async function loadKit(onProgress, { lite = false, hero: body = null } = {}) { // body: what loadHero gave, if it is there already

  if (lite) { const a = VERT_HEAD.indexOf('  mat4 cwBone('), b = VERT_HEAD.indexOf('\n', a); if (a > 0) VERT_HEAD = VERT_HEAD.slice(0, a) + POSE_LITE + VERT_HEAD.slice(b); VERT_HEAD = VERT_HEAD.replace('uniform highp sampler2D tAnim; ', '')
    .replace('vec3 cwBulk(vec3 p, vec3 n) {', '$& if (aK.x < 0.5 && !cwGearOff(5.0, 0.0)) { float u = smoothstep(uFit.w - 0.05, uFit.w - 0.005, p.z); p.xy = mix(p.xy, vec2(0.0, uFit.y), 0.28 * u); p.z -= 0.02 * u; } // the few large triangles of a collar would come through the scarf\n   '); }
  const tl = new THREE.TextureLoader(), cast = await (await fetch(DIR + 'cast.json')).json(); let names = Object.keys(cast).filter((n) => !/Female_Adult_08|Male_Adult_18|Delivery_Male|Wood_Male/.test(n)); /* never shown: long hair in two halves that do not match, eyes lost under a hood, a face smeared with grease, a head with a cap of its own */
  if (lite) names = names.filter((n) => LITE_CAST.test(n)); // phones: eight figures; faces, hair and clothes differ on them all the same
  const jobs = names.length + 4, wardrobe = makeWardrobe(47, { calm: true }), fabrics = loadFabrics(lite); fabrics.catch(() => {}); let done = 0; const tick = () => onProgress?.(++done, jobs);
  const tex = (f, srgb = true, aniso = 4) => tl.loadAsync(DIR + f).then((t) => { t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; });
  const anims = {}; await Promise.all(['m', 'f', 'cm', 'cf'].map(async (k) => { anims[k] = (lite ? animLite : animTexture)(await bin(`${DIR}anim_${k}${lite ? '_s' : ''}.bin`)); tick(); }));
  const grey = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); grey.needsUpdate = true;
  const avatars = {}, uT = { value: 0 }, uGuest = { value: new THREE.Vector4() }, uCut = { value: new THREE.Vector4(0, 0, 1e9, 1) }, tFab = { value: await fabrics.catch((e) => { console.warn('fabrics', e); const t = new THREE.DataArrayTexture(new Uint8Array(11 * 4).fill(128), 1, 1, 11); t.needsUpdate = true; return t; }) }, tLook = { value: wardrobe.tex };
  const heads = await bin(DIR + 'heads.bin').catch((e) => console.warn('coarse heads', e.message)), last = await bin(DIR + 'far.bin').catch((e) => console.warn('far bodies', e.message));
  await Promise.all(names.map(async (name) => {
    try {
      const child = /Child/.test(name), sex = /Female/.test(name) ? 'f' : 'm', s = lite ? '_s' : '';
      const [B, body, head, nrm] = await Promise.all([bin(`${DIR}${name}.bin`), tex(`${name}${s}.jpg`), tex(`${name}_h${lite ? 's' : ''}.webp`), tex(`${name}_n${s && 's'}.jpg`, false)]);
      const [P, N, U, J, W, K, ...lods1] = B.data, lods0 = newHeads(lods1, K, heads, name, last).map((ix) => singleCards(ix, P, N, K, B.skull)), pos = new Float32Array(P.length); for (let i = 0; i < P.length; i++) pos[i] = P[i] / 12000;
      const D = fitGear({ ...addHeld({ pos, nor: N, uv: U, J, W, K, lods: lods0, sex: child ? '' : sex }, anims[(child ? 'c' : '') + sex]), skull: B.skull, mask: readMask(nrm), ends: sex === 'm' && !child }), lods = D.lods;
      const attrs = { position: new THREE.BufferAttribute(D.pos, 3), normal: new THREE.BufferAttribute(D.nor, 4, true), uv: new THREE.BufferAttribute(D.uv, 2), aJ: new THREE.BufferAttribute(D.J, 4), aW: new THREE.BufferAttribute(D.W, 4, true), aK: new THREE.BufferAttribute(D.K, 4), aG: new THREE.BufferAttribute(D.G, 4, true) };
      const c = cast[name], anim = anims[(child ? 'c' : '') + sex], u = { tAnim: { value: anim.tex }, uT, uGuest, uCut, uSkC: { value: new THREE.Vector3(...B.skull.slice(0, 3)) }, uSkR: { value: new THREE.Vector3(...B.skull.slice(3)) }, tBody: { value: body }, tHead: { value: head }, tBodyN: { value: nrm }, uGain: { value: new THREE.Vector4(...(c.top || [1, 0.3]), ...(c.bot || [1, 0.3])) }, uNrm: { value: 0.9 }, tFab, tLook, uFit: { value: D.fit }, uCloth: { value: D.cloth } };
      const mk = (far) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }); m.shadowSide = THREE.DoubleSide; if (far) m.defines.CW_FAR = 1; patch(m, 'crowd' + (far ? 1 : 0), (sh) => peopleShader(sh, u)); return m; };
      avatars[name] = { name, sex, child, attrs, lods, anim, u, near: mk(false), far: mk(true), depth: depthMaterial(u, false), depthFar: depthMaterial(u, true), cast: c };
    } catch (e) { console.warn('avatar failed', name, e); }
    tick();
  }));
  const { clips, hero } = body || await loadHero(lite);
  // phones: once the cards of the campus and of the stands are photographed, whichever comes first, nobody reads the pictures again; the graphics card has them
  const seen = new Set(), letGo = (renderer, who) => { seen.add(who); if (seen.size < 2) return; for (const A of Object.values(avatars)) for (const u of [A.u.tBody, A.u.tHead, A.u.tBodyN, A.face?.tFM]) { const t = u?.value, im = t?.image; if (!im || !(im.naturalWidth > 1)) continue; renderer.initTexture(t); t.source.data = { width: im.naturalWidth, height: im.naturalHeight }; im.removeAttribute?.('src'); } };
  return { avatars, clips, hero, uT, uGuest, uCut, G, wardrobe, letGo };
}
export const cloneAvatar = (av) => SkeletonUtils.clone(av.scene);
