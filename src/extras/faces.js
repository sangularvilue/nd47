// Faces and hands. enhancePeople(kit) upgrades the crowd and agent materials in place (call it right after loadKit, before the first frame):
//   skin: wrapped, reddened terminator that respects the sun shadow, light through ears and nostrils, pore normals, oily T-zone, melanin and age variation
//   eyes: gaze with small jumps, some people look at the player, lids that follow it (blinking is off, see FACE_BLINK), cornea bump, limbal ring, shade under the lid
//   hair: strand-aligned highlights and back light, softened card edges, natural colour range and grey;  stubble;  talking mouths
// All of it lives in the existing instanced draws (no extra draw calls). Beyond 8 m the detail map and pores are skipped; the far levels
// keep only the per-person skin and hair colour. Data: assets/faces, made by tools/faces/build.py. lite (phones): colour, gaze and blinking only.
import { attend } from './facegen/attend.js';
import * as THREE from 'three';
import { respite, PACE } from '../breath.js';
import { patch } from '../materials.js';
import { sunVector } from '../sun.js';
import { fitGlasses, glassesPatch } from '../crowd/glasses.js';
import { dropLocks, roundHead } from './facegen/smooth.js';
import { loadFolds } from '../people2/hats/build.js';
import { fitHats } from '../people2/hats/crowd.js';
import { GEN_VERT, GEN_FRAG, loadFaces } from './facegen/gen.js';

const DIR = new URL('../../assets/faces/', import.meta.url).href;
const OLD = { Male_Adult_03: 1, Security_Male_01: 1, Male_Adult_13: 0.6, Male_Adult_14: 0.7, Male_Adult_12: 0.35, Male_Adult_17: 0.3, Male_Adult_20: 0.2, Wood_Male_01: 0.3, Female_Adult_07: 0.3, Female_Adult_09: 0.35, Female_Adult_14: 0.3, Female_Adult_04: 0.2 }; // how likely grey is: only faces that carry it
const rep = (s, a, b) => { if (!s.includes(a)) { console.warn('faces: hook not found', a.slice(0, 60)); return s; } return s.replace(a, () => b); };

const VERT = `
  uniform vec4 uEye, uTalk; uniform vec3 uRest, uJaw, uMouth, uSunW; uniform float uSex;
  varying vec3 vFace; // glow through thin skin, mouth interior, shade on the eyeball
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0 && !defined(CW_FAR) && !defined(FACE_LITE)
    varying vec3 vLift;
  #endif
  float fH(float n) { return fract(sin(n * 91.345) * 4753.5453); }
  mat3 fRx(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
  mat3 fRz(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
  float fSeed() { return fract(iB.w * 977.31 + 0.37); }
  // where the attention goes, one spell after another: companion, the way ahead, something at the side, the phone. The head takes part of the way, the eyes lead and take the rest
  vec2 fLook(float k, float s, float at) { float r = fH(k + s * 13.0), q = fH(k * 1.7 + s * 5.0) - 0.5; if (at > 13.5) return r < 0.8 ? vec2(q * 0.1, -0.24) : vec2(q * 0.9, 0.0); if (at > 0.5 && r < 0.6) return vec2((at - 7.0) * 0.2, -0.03); return r < 0.82 ? vec2(q * 0.3, -0.03) : vec2(q * 1.7, 0.02); }
  void fSpell(float s, out vec2 head, out vec2 eyes) { 
    if (iC.x != 0.0 || iC.y != 0.0) { // the crowd layer (crowd/gaze.js, cwLook) turns neck and head of these people: only the eyes are left to do, first there and then held while the head follows
      float q = fract(iB.w * 977.13), p = 2.6 + 3.8 * q, t = uT / p + q * 37.0, i = floor(t), f = t - i; vec2 a = cwEyes(i - 1.0, q), b = cwEyes(i, q);
      head = vec2(0.0); eyes = (mix(a, b, smoothstep(0.0, 0.10 / p, f)) - mix(a, b, smoothstep(0.0, 0.55 / p, f))) * vec2(1.0, -1.0); return; }
    float at = floor(iLook.w / 16.0 + 0.01), per = 3.2 + 3.6 * s, ts = uT / per + s * 41.0, k = floor(ts), f = fract(ts) * per; vec2 a = fLook(k - 1.0, s, at), b = fLook(k, s, at), m = at > 13.5 ? vec2(0.62, -1.7) : vec2(0.62, 0.55); /* the phone clips bow the head until only hair shows: lift it, the eyes go down */ head = clamp(mix(a, b, smoothstep(0.08, 0.75, f)) * m, vec2(-0.72, -0.3), vec2(0.72, 0.42)); eyes = mix(a, b, smoothstep(0.0, 0.10, f)) - head; }
  mat4 fTurn() { // turns with the weights of the head bone, the neck follows a little
    #ifdef CW_FAR
      return mat4(1.0);
    #else
    float w = dot(aW, 1.0 - step(0.5, abs(aJ - 5.0))) + 0.4 * dot(aW, 1.0 - step(0.5, abs(aJ - 4.0))); if (w < 0.004) return mat4(1.0);
    float s = fSeed(), c = cos((s - 0.5) * 0.10 * w), o = sin((s - 0.5) * 0.10 * w); vec2 h, e; fSpell(s, h, e); h *= 1.0 - cwGuest(uSkC.z).z; /* cwLook turns this head to the visitor */ mat3 R = fRz(h.x * w) * fRx(-h.y * w) * mat3(c, 0.0, -o, 0.0, 1.0, 0.0, o, 0.0, c); vec3 v = vec3(0.0, uEye.y + 0.09, uEye.z - 0.11); return mat4(vec4(R[0], 0.0), vec4(R[1], 0.0), vec4(R[2], 0.0), vec4(v - R * v, 1.0));
    #endif
  }
  void cwFace(inout vec3 p, inout vec3 n) {
    vFace = vec3(0.0, 0.0, 1.0); fgShape(p, n);
    #ifndef CW_FAR
    if (aK.x < 0.5) { if (aK.z > 250.0) vFace.x = (aJ.x > 9.5 && aJ.x < 19.5) || aJ.x > 27.5 ? 0.45 : 0.0; return; }
    if (aK.x > 2.5) return;
    float s = fSeed(), sd = p.x > 0.0 ? 1.0 : -1.0; if (aK.x > 1.5 && distance(position, vec3(uEye.x * sd, uEye.yz)) < 0.024) vFid |= 65536; /* lashes */ vec3 eo = sd > 0.0 ? fgE[1] : fgE[0], mo = sd > 0.0 ? fgM[1] : fgM[0], c = vec3(uEye.x * sd, uEye.yz) + eo;
    if (aK.x < 1.5 && aK.z > 127.5) vFace.x = (aK.z - 128.0) / 127.0;
    // gaze: steady for a second or two, then a quick jump; about half the people glance at the viewer when close and roughly in front
    float per = 1.1 + s * 1.3, ts = uT / per + s * 57.0, k = floor(ts), f = smoothstep(0.0, 0.05 / per, fract(ts));
    vec2 g0 = vec2(fH(k - 1.0 + s) - 0.5, fH(k - 0.5 + s) - 0.5) * vec2(0.42, 0.16), g1 = vec2(fH(k + s) - 0.5, fH(k + 0.5 + s) - 0.5) * vec2(0.42, 0.16);
    vec2 hd, g; fSpell(s, hd, g); g += mix(g0, g1, f) * 0.45;
    vec3 w = (instanceMatrix * vec4((cwM * vec4(0.0, uEye.y, uEye.z, 1.0)).xyz, 1.0)).xyz, to = cameraPosition - w; float d = length(to);
    if (d < 9.0) { vec3 q = normalize(transpose(mat3(cwM)) * (transpose(mat3(instanceMatrix)) * to)); vec2 a = vec2(atan(q.x, -q.y), asin(clamp(q.z, -1.0, 1.0)));
      float kk = floor(uT / 4.7 + s * 31.0), look = max(step(0.74, fH(kk + s * 7.0)), smoothstep(0.0, 0.3, cwGuest(uSkC.z).z)) * (1.0 - smoothstep(0.5, 0.62, abs(a.x))) * (1.0 - smoothstep(0.3, 0.4, abs(a.y))); a.x -= sd * 0.032 / max(d, 0.6); g = mix(g, a, look); }
    g = clamp(g, vec2(-0.6, -0.3), vec2(0.6, 0.26));
    // blink: every three to six seconds, sometimes twice
    float bp = 3.0 + 3.0 * s, bt = mod(uT + s * 40.0, bp), b = smoothstep(0.0, 0.07, bt) * (1.0 - smoothstep(0.1, 0.22, bt)); if (fH(floor((uT + s * 40.0) / bp)) > 0.75) b = max(b, smoothstep(0.32, 0.38, bt) * (1.0 - smoothstep(0.42, 0.54, bt)));
    b *= 0.85;
    if (aK.x < 1.5 && aK.w > 240.0) {
      mat3 R = fRz(g.x - uRest.x * sd) * fRx(-(g.y - uRest.y)); p = c + R * (p - c); n = R * n; vec3 e = (p - c) / uEye.w;
      vFace.y = 0.0; vFace.z = 1.0 - 0.62 * smoothstep(-0.08, 0.42 - b * 0.3, e.z) - 0.25 * smoothstep(0.3, 0.6, -e.z) - 0.35 * smoothstep(0.45, 0.8, abs(e.x));
    } else {
      float lt = aK.w < 99.5 ? aK.w / 99.0 : 0.0, lb = aK.w > 99.5 && aK.w < 199.5 ? (aK.w - 100.0) / 99.0 : 0.0, sq = (0.02 + 0.17 * fH(s * 3.0)) * (vFid > 0 ? 0.45 : 1.0);
      float la = lt * (b * 0.62 + sq - max(g.y, -0.14) * 0.55) - lb * (b * 0.1 + sq * 0.6 + g.y * 0.3); if (lt + lb > 0.0) { mat3 R = fRx(la); p = c + R * (p - c); n = R * n; }
      if (aK.x < 1.5) {
        vFace.y = aK.w > 199.5 && aK.w < 240.0 ? 1.0 : -lt * b; vFace.z = b; /* below zero: a lid coming down */ if (lt > 0.0) n = normalize(mix(n, normalize(p - c), 0.8 * b * smoothstep(0.1, 0.5, lt)));
        float talk = iA.x == uTalk.x || iA.x == uTalk.y ? 1.0 : 0.0, laugh = iA.x == uTalk.z ? 1.0 : 0.0, tt = uT * 1.0 + s * 90.0;
        float open = talk * max(0.0, 0.035 + 0.05 * sin(tt * 13.1) * sin(tt * 4.7 + 1.0) + 0.03 * sin(tt * 21.0)) * smoothstep(-0.35, 0.1, sin(tt * 1.3) + 0.5 * sin(tt * 2.9)) + laugh * (0.06 + 0.03 * sin(tt * 17.0));
        float jw = aK.z < 127.5 ? aK.z / 127.0 : 0.0; if (jw > 0.0 && open > 0.0) p = uJaw + fRx(open * jw) * (p - uJaw);
        vec3 mc = p - vec3(uMouth.x * sd, uMouth.yz) - mo; float cor = exp(-dot(mc, mc) / 0.00022), sm = (fH(s * 11.0) * 0.7 + talk * (0.35 + 0.4 * sin(tt * 0.7))) * (0.7 + 0.3 * sin(tt * 0.31)) + laugh * 1.3; p += vec3(sd * 0.0032, 0.0022, 0.0038) * cor * sm;
        vec3 br = p - vec3(uEye.x * sd * 1.1, uEye.y - 0.02, uEye.z + 0.019) - eo; float bw = exp(-dot(br * vec3(0.7, 0.5, 1.2), br * vec3(0.7, 0.5, 1.2)) / 0.00016); if (aK.w < 0.5) p.z += bw * 0.0026 * (fH(s * 5.0) * 0.6 + smoothstep(0.35, 1.0, sin(tt * 0.53) * sin(tt * 0.91 + 2.0)) + talk * 0.5 * smoothstep(0.2, 0.9, sin(tt * 1.7)));
      }
    }
    #endif
  }`;

const FRAG = `
  uniform sampler2D tFM; uniform mediump sampler2DArray tFD; uniform vec4 uEye; uniform float uDet, uDetL, uSex, uOld; uniform vec3 uSkin, uHair; uniform vec2 uIris; uniform vec3 uSunW; uniform float uSkCy; varying vec3 vFace;
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0 && !defined(CW_FAR) && !defined(FACE_LITE)
    varying vec3 vLift;
  #endif
  float cwHair, cwEye, cwThin, cwOil; vec2 cwFlow;
  float fN(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(cwH(i), cwH(i + vec2(1.0, 0.0)), f.x), mix(cwH(i + vec2(0.0, 1.0)), cwH(i + 1.0), f.x), f.y); }
  float fI(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  ${GEN_FRAG}
  // skin colour by melanin: darker skin loses blue and green faster than red
  float ageL(vec2 uv, float s) { /* depth of the lines at a point of the face */
    float a = abs(uv.x - 0.5 + (fN(uv * 30.0 + s * 9.0) - 0.5) * 0.006), v = uv.y, l = 0.0, t = clamp((v - 0.350) / 0.062, 0.0, 1.0), d = (a - 0.026 - 0.030 * t) / 0.0042; l += 0.85 * exp(-d * d) * smoothstep(0.0, 0.2, t) * (1.0 - smoothstep(0.7, 1.0, t));
    t = clamp((v - 0.420) / 0.03, 0.0, 1.0); d = (a - 0.050 + 0.006 * t) / 0.0036; l += 0.45 * exp(-d * d) * smoothstep(0.0, 0.25, t) * (1.0 - smoothstep(0.5, 1.0, t));
    vec2 q = vec2(a - 0.084, v - 0.281); float r = length(q), w = atan(q.y, q.x), f = 0.0; for (int i = 0; i < 4; i++) { d = (w + 0.62 - 0.4 * float(i) - 0.1 * fract(s * 7.0 + float(i) * 0.37)) * r / 0.0016; f += exp(-d * d) * (0.6 + 0.4 * fract(s * 13.0 + float(i) * 0.61)); } l += 0.5 * f * smoothstep(0.012, 0.018, r) * (1.0 - smoothstep(0.022, 0.036, r));
    q = vec2((a - 0.067) / 0.031, (v - 0.280) / 0.021); d = (length(q) - 1.35) / 0.13; l += 0.4 * exp(-d * d) * smoothstep(0.3, 0.8, q.y);
    float y = (v - 0.200) / 0.011 + (fN(vec2(uv.x * 22.0 + s * 5.0, 3.0)) - 0.5) * 0.9, b = fract(y) - 0.5; l += 0.32 * exp(-b * b * 60.0) * step(0.0, y) * step(y, 3.0) * (1.0 - smoothstep(0.04, 0.075, a)) * (0.5 + 0.7 * fN(vec2(uv.x * 40.0, floor(y) * 7.0 + s * 20.0)));
    return min(l, 1.0); }
  vec3 fSkin(vec3 c, float s) { float m = s < 0.0 ? s * 0.55 : s; vec3 us = fgOn ? fgSkin : uSkin; c.r *= pow(min(1.0, 2.0 * us.g / us.r), 0.8 - 0.55 * fgDk); return c * exp(-m * vec3(0.84, 1.10, 1.30)); }
  float fMel(float s) { return (fract(s * 13.7) - 0.5) * 0.30; } // a little lighter or darker; real variety comes from the faces themselves, painting one darker looked false
  float fMelA(float s) { if (fgOn) return 0.0; float m = fMel(s); return m > 0.0 ? m * smoothstep(0.05, 0.24, uSkin.g) : m; } // people who are dark already stay as they are
  vec3 fHairCol(vec3 c, float s, float mel) { float L = dot(c, vec3(0.2126, 0.7152, 0.0722)), r = fract(s * 29.3); vec3 dark = vec3(0.7, 0.62, 0.55) * L; c = mix(c, dark * 0.42, clamp(mel * 1.6, 0.0, 1.0)); float grey = uOld > 0.95 ? 0.9 : smoothstep(1.0 - uOld, 1.15 - uOld * 0.5, r) * 0.9; return mix(c * mix(0.75, 1.15, fract(s * 53.1)), vec3(1.0, 0.93, 0.83) * pow(L, 0.7) * 0.6, grey); }`;

const HEAD = `
      } else if (vK.x < 2.5) {
        bool card = vK.x > 1.5; vec2 hu = vec2((clamp(vCuv.x, 0.003, 0.997) + (card ? 1.0 : 0.0)) * 0.5, vCuv.y); vec4 h = texture2D(tHead, hu), fm = texture2D(tFM, hu); vec2 du = dFdx(vCuv), dv = dFdy(vCuv); float dist = length(vViewPosition), seed = fract(vCW.w), mel = fMelA(seed);
        if (card) { float lod = max(0.0, 0.5 * log2(max(dot(du, du), dot(dv, dv)) * 262144.0)), a = h.a * (1.0 + 0.22 * lod); // far mips thin out: scale the coverage back up
          if (a < 0.40 + (fI(gl_FragCoord.xy) - 0.5) * 0.32 * (1.0 - smoothstep(6.0, 16.0, dist))) discard;
          float tip = vK.z / 255.0; float ff = smoothstep(0.01, 0.05, uSkCy - vCp.y) * smoothstep(0.02, 0.04, vCp.z - uEye.z); if (ff > 0.0 && dist < 12.0) { float an = atan(vCp.x, uSkCy - vCp.y), s = 0.6 * fN(vec2(an * 150.0, vCp.z * 28.0)) + 0.4 * fN(vec2(an * 47.0, vCp.z * 30.0 + 3.0)); if (texture2D(tHead, hu, 3.5).a < ff * (0.30 + 0.75 * s)) discard; } /* the hairline thins out hair by hair */ if (tip < 0.98) { float an = atan(vCp.x, uSkCy - vCp.y); if (tip < (0.75 + 0.5 * uBig) * pow(0.55 * fN(vec2(an * 95.0, vCp.z * 35.0)) + 0.45 * fN(vec2(an * 31.0, vCp.z * 20.0 + 7.0)), 1.3)) discard; if (uBig > 0.5 && tip < 0.5 * fN(vec2(an * 210.0, vCp.z * 190.0))) discard; } } // locks end one by one, not along the edge of the mesh
        cc = card ? mix(uHair * 0.8, h.rgb, smoothstep(0.12, 0.6, dot(h.rgb, vec3(0.333)) / dot(uHair, vec3(0.333)))) : h.rgb; // cards also show black atlas gutter in places
        bool ball = !card && vK.w > 240.0; float hm = card ? 1.0 : fm.b, he = card ? 1.0 : texture2D(tFM, hu, 3.7).b; if (!card && vCuv.x > 0.53 && vCuv.y > 0.62 && (vCp.y - uSkCy > 0.085 || vCp.z - uEye.z > 0.09) && h.b < h.g) hm = he = 1.0; /* a tail or a bun is hair, also where the map does not say so; the band round it is not */ if (fgOn && !ball) cc = fgPaint(cc, hm, he, dot(texture2D(tHead, hu, 4.0).rgb, vec3(0.2126, 0.7152, 0.0722)), card, vCuv, du, dv); cwHair = hm; cwFlow = fm.rg * 2.0 - 1.0; cwEye = ball ? 1.0 : 0.0; cwThin = vFace.x; float spec = max(fm.a * 2.0 - 1.0, 0.0);
        if (cwEye > 0.5) {
          vec2 e = (vCuv - uIris) / 0.0215; float r = length(e), L = dot(cc, vec3(0.333)); cwHair = 0.0; spec = 0.0;
          vec3 iris = mix(vec3(0.16, 0.075, 0.03), fract(seed * 7.7) < 0.5 ? vec3(0.13, 0.19, 0.23) : vec3(0.19, 0.15, 0.08), step(0.5, fract(seed * 3.1)) * step(0.24, uSkin.g * exp(-mel))); if (fgOn) { iris = vec3(fgR[2].w, fgR[3].xy); iris *= iris; } iris *= (0.22 + 1.5 * L) * (0.8 + 0.4 * fN(vec2(atan(e.y, e.x) * 9.0, r * 2.0)));
          vec3 white = mix(vec3(0.50, 0.45, 0.42), cc * 0.75, 0.45); cc = mix(iris, white, smoothstep(0.80, 0.98, r)); cc *= mix(0.25, 1.0, smoothstep(0.03, 0.24, abs(r - 0.88))); cc *= smoothstep(0.30, 0.38, r); cc = max(cc, vec3(0.004));
          cc *= vFace.z; cwRough = r < 1.15 ? 0.045 : 0.16; if (r < 1.2) cwN = vec3(e * 0.32 * smoothstep(1.2, 0.8, r), 1.0);
        } else {
          float warm = clamp((cc.r - cc.b) * 3.0, 0.0, 1.0); cwSkinK = (1.0 - cwHair) * warm * smoothstep(0.012, 0.09, cc.r); vec2 f = (vCuv - vec2(0.2, 0.14)) / vec2(0.6, 0.35); float nearK = 0.0, crease = 0.0;
          #if !defined(CW_FAR) && !defined(FACE_LITE)
          if (!card && uDet > 0.5 && dist < 8.5 && f.x > 0.0 && f.x < 1.0 && f.y > 0.0 && f.y < 1.0) { nearK = (1.0 - smoothstep(6.0, 8.5, dist)) * smoothstep(0.0, 0.03, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y))); vec2 k = vec2(0.6, 0.35); vec3 dt = textureGrad(tFD, vec3(f, uDetL), du / k, dv / k).rgb; if (fgOn && fgW > 0.01) dt = mix(dt, textureGrad(tFD, vec3(f, floor(fgR[0].x * 255.0 + 0.5)), du / k, dv / k).rgb, fgW); cc *= exp2((dt.b * 255.0 - 128.0) / 128.0 * 3.0 * nearK); float age = fgOn ? fgR[4].x : smoothstep(0.55, 1.0, fract(seed * 29.3)) * min(1.0, uOld * 2.0); vec2 n2 = dt.xy * 2.0 - 1.0; { vec2 fr = (vCuv - vec2(0.5, 0.262)) / vec2(0.034, 0.04); n2 *= 1.0 - 0.8 * exp(-dot(fr, fr)); } /* no painted frown */ cwN = vec3(n2 * vec2(1.0, -1.0) * nearK * (1.35 + 0.2 * age), 1.0); crease = nearK * age * smoothstep(0.08, 0.35, length(n2)); }
          #endif
          vec3 sk = fSkin(cc, mel) * tone; sk *= 1.0 - 0.08 * crease;
          #ifndef CW_FAR
          if (!card && fgOn && fgR[4].x > 0.61 && dist < 7.0) { /* lines of age for women over 55 (men have theirs from the photos): folds beside nose and mouth, crow's feet, under the eyes, forehead */
            float k = smoothstep(0.61, 0.95, fgR[4].x) * 0.6 + 0.4, e = 0.0012; k *= (1.0 - smoothstep(4.0, 7.0, dist)) * (1.0 - hm); float l0 = ageL(vCuv, seed); vec2 g = vec2(ageL(vCuv + vec2(e, 0.0), seed), ageL(vCuv + vec2(0.0, e), seed)) - l0;
            sk *= 1.0 - vec3(0.36, 0.46, 0.48) * l0 * k; cwN.xy -= g * vec2(1.0, -1.0) * 2.2 * k; }
          #endif
          { float thin = clamp(vFace.x * 1.4, 0.0, 1.0), no = exp(-dot(vCuv - vec2(0.5, 0.352), vCuv - vec2(0.5, 0.352)) * 1800.0), fo = smoothstep(0.24, 0.19, vCuv.y); sk *= mix(vec3(1.0), vec3(1.12, 0.80, 0.76), max(thin * 0.8, no * 0.45) * (1.0 - 0.6 * fgDk)); sk *= mix(vec3(1.0), vec3(1.0, 0.985, 0.90), fo * (1.0 - fgDk)); } // blood in ears and nose, a yellower forehead
          { vec2 q = vCuv * vec2(1.0, 1.0); float bl = fN(q * 34.0 + seed * 40.0) - 0.5, fr = smoothstep(0.80, 1.0, fN(q * 390.0 + seed * 90.0)) * (fgOn ? fgR[3].w : smoothstep(0.70, 0.95, fract(seed * 17.9))) * smoothstep(0.17, 0.05, length((q - vec2(0.5, 0.345)) * vec2(0.8, 1.7))); float b2 = fN(q * 95.0 + seed * 13.0) - 0.5, yel = fN(q * 17.0 + seed * 71.0) - 0.5; sk *= 1.0 + (vec3(0.05, -0.09, -0.08) * (bl + 0.7 * b2) * 2.0 + vec3(0.0, 0.03, -0.12) * yel) * (1.0 - 0.5 * fgDk);
            vec2 a = vec2(abs(q.x - 0.5), q.y); float ue = smoothstep(1.0, 0.2, length((a - vec2(0.072, 0.322)) / vec2(0.036, 0.014))), fold = smoothstep(1.0, 0.1, length((a - vec2(0.047 + (a.y - 0.38) * 0.45, 0.380)) / vec2(0.016, 0.035))), chin = smoothstep(1.0, 0.0, length((a - vec2(0.0, 0.452)) / vec2(0.05, 0.03))), jaw = smoothstep(0.40, 0.46, a.y) * smoothstep(0.52, 0.48, a.y);
            sk *= mix(vec3(1.0), vec3(0.92, 0.85, 0.88), ue * 0.5) * mix(vec3(1.0), vec3(1.0, 0.86, 0.84), max(fold, chin * 0.8) * (1.0 - fgDk)) * mix(vec3(1.0), uSex < 0.5 ? vec3(0.88, 0.93, 0.98) : vec3(0.96, 0.96, 0.95), jaw);
            #if !defined(CW_FAR) && !defined(FACE_LITE)
            if (dist < 3.5) { float pk = (1.0 - smoothstep(2.0, 3.5, dist)) * clamp(1.4 - length(du) * 1100.0, 0.0, 1.0), p0 = fN(q * 880.0); cwN.xy += vec2(fN(q * 880.0 + vec2(0.6, 0.0)) - p0, fN(q * 880.0 + vec2(0.0, 0.6)) - p0) * 0.20 * pk; sk *= 1.0 - 0.10 * pk * smoothstep(0.62, 0.95, p0); } // pores
            #endif
             sk *= mix(vec3(1.0), vec3(0.80, 0.68, 0.60), fr * 0.7 * (1.0 - smoothstep(2.0, 5.0, dist))); }
          if (uSex < 0.5) { // stubble: moustache, jaw and upper neck, clear of the lips
            vec2 m = vec2(abs(vCuv.x - 0.5), vCuv.y); float top = mix(0.372, 0.425, smoothstep(0.02, 0.09, m.x)) - 0.075 * smoothstep(0.10, 0.20, m.x), z = smoothstep(top - 0.008, top + 0.016, m.y) * (1.0 - smoothstep(0.485, 0.525, m.y)) * (1.0 - smoothstep(0.19, 0.225, m.x)) * smoothstep(0.85, 1.25, length((m - vec2(0.0, 0.408)) / vec2(0.056, 0.015)));
            float amt = fgOn ? fgR[3].z : pow(fract(seed * 41.3), 1.3), fw = clamp(length(du) * 1100.0, 0.0, 1.0), hairs = mix(smoothstep(0.50, 0.74, fN(vCuv * vec2(1100.0, 620.0))), 0.38, fw); sk = mix(sk, sk * vec3(0.30, 0.29, 0.31) + 0.006, z * amt * clamp(hairs * 1.7, 0.0, 0.92)); sk = mix(sk, sk * vec3(0.84, 0.88, 0.94), z * amt); cwOil -= z * amt * 0.5;
            if (fgOn && fgR[5].x > 0.02) { float goat = step(0.5, fgR[5].x), len = (fgR[5].x - 0.5 * goat) * 2.0, n1 = fN(vCuv * vec2(150.0, 90.0)) - 0.5, zb = goat > 0.5 ? smoothstep(1.15, 0.65, length((m - vec2(0.0, 0.425)) / vec2(0.066, 0.064)) + n1 * 0.3) * smoothstep(0.372, 0.386, m.y) * smoothstep(0.85, 1.2, length((m - vec2(0.0, 0.408)) / vec2(0.056, 0.015))) : max(smoothstep(0.25, 0.95, z + n1 * 0.35), smoothstep(1.2, 0.7, length((m - vec2(0.0, 0.389 + m.x * 0.12)) / vec2(0.056, 0.0105)) + n1 * 0.5));
              float k = zb * smoothstep(0.0, 0.35, len) * mix(0.55, 0.9, len) * mix(mix(0.25 + 1.1 * hairs, 1.0, zb * len), 0.95, fw); sk = mix(sk, mix(fgHC, sk * 0.3, 0.4) * (0.12 + 1.5 * pow(fN(vec2(vCuv.x * 900.0 + n1 * 14.0, vCuv.y * 210.0)), 1.6)) * (0.75 + 0.5 * fN(vCuv * vec2(260.0, 120.0))), clamp(k, 0.0, 0.94)); cwOil -= k * 2.0; if (dist < 5.0) { vec2 bq = vec2(vCuv.x * 900.0 + n1 * 14.0, vCuv.y * 210.0); cwN.xy += vec2(fN(bq + vec2(0.7, 0.0)) - fN(bq - vec2(0.7, 0.0)), fN(vCuv * vec2(260.0, 120.0) + vec2(0.0, 0.6)) - fN(vCuv * vec2(260.0, 120.0) - vec2(0.0, 0.6))) * k * 0.9 * (1.0 - smoothstep(3.0, 5.0, dist)); } } }
          cc = mix(cc, sk, cwSkinK); if (!fgOn) cc = mix(cc, fHairCol(cc, seed, mel), smoothstep(0.35, 0.95, cwHair) * (vK.w > 0.5 && card ? 0.0 : 1.0));
          { vec2 t = vec2(abs(vCuv.x - 0.5), vCuv.y); cwOil += smoothstep(0.10, 0.02, t.x) * smoothstep(0.40, 0.34, t.y) * smoothstep(0.17, 0.22, t.y) + 0.8 * smoothstep(1.0, 0.2, length((t - vec2(0.105, 0.318)) / vec2(0.045, 0.026))); float lips = 1.0 - smoothstep(0.7, 1.1, length((t - vec2(0.0, 0.408)) / vec2(0.05, 0.015)));
            float grain = dist < 5.0 ? fN(vCuv * 620.0) - 0.5 : 0.0; cwRough = mix(0.62, clamp(0.64 - (0.15 + 0.05 * fgDk) * cwOil - 0.35 * spec - 0.08 * lips + 0.16 * grain, 0.38, 0.8), cwSkinK); }
          { float wl = !card && vK.w < 199.5 ? smoothstep(174.0, 197.0, vK.w) * (1.0 - smoothstep(2.0, 4.0, dist)) : 0.0; cc = mix(cc, (fgOn ? fgSkin : uSkin) * vec3(1.05, 0.80, 0.77), wl * 0.35); cwRough = mix(cwRough, 0.10, wl * 0.85); } /* the wet edge of the lower lid */ float inM = max(vFace.y, 0.0); if (vFace.y < 0.0) { float shut = clamp(vFace.z / 0.85, 0.0, 1.0), l = clamp(-vFace.y / max(vFace.z, 0.02), 0.0, 1.0); vec3 lid = (fgOn ? fgSkin : uSkin) * tone * mix(vec3(0.50, 0.37, 0.34), vec3(0.80, 0.65, 0.60), smoothstep(0.12, 0.62, l)) * (1.0 - 0.28 * smoothstep(0.55, 0.8, l)) * (0.94 + 0.12 * fN(vCuv * 420.0)); lid *= 1.0 - 0.45 * smoothstep(0.10, 0.02, abs(l - 0.14)); lid = mix(lid, fgOn ? min(fgHair * 0.35, vec3(0.012)) : vec3(0.012), 0.92 * smoothstep(0.64, 0.74, l + 0.07 * (fN(vCuv * 700.0) - 0.5))); cc = mix(cc, lid, shut * smoothstep(0.03, 0.12, l)); cwOil += 0.5 * shut * l; } cc *= mix(vec3(1.0), vec3(0.50, 0.42, 0.39), inM); cc = max(cc, inM * (fgOn ? fgSkin : uSkin) * vec3(0.20, 0.075, 0.065)); /* never black: the lips glow into the mouth */ cwRough = mix(cwRough, 0.6, inM); cwThin *= 1.0 - inM; // a closed lid shows skin, not the dark fold it was painted with
        }`;

const LIGHTS = `
      #if NUM_DIR_LIGHTS > 0
      if (cwSkinK + cwHair + cwEye + max(vFace.y, 0.0) > 0.02) {
        vec3 l = directionalLights[0].direction, V = normalize(vViewPosition), sun = directionalLights[0].color; float nl = dot(normal, l), dist = length(vViewPosition), keep = 1.0 - smoothstep(11.0, 16.0, dist), vis = 0.0, visF = 0.0;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0 && !defined(CW_FAR) && !defined(FACE_LITE)
          if (keep > 0.0 && receiveShadow) visF = vis = keep * getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, 1.0, directionalLightShadows[0].shadowBias, 1.5, vec4(vLift, 1.0));
        #endif
        vec3 alb = diffuseColor.rgb * RECIPROCAL_PI;
        // each colour scatters a different distance: red wraps furthest past the terminator
        vec3 wr = vec3(0.27, 0.14, 0.09), prof = max(vec3(0.0), (nl + wr) / (1.0 + wr)); prof *= prof / (prof + wr * 0.35); vec3 more = max(vec3(0.0), prof - max(nl, 0.0));
        reflectedLight.directDiffuse += alb * sun * more * vis * cwSkinK;
        reflectedLight.directDiffuse = max(reflectedLight.directDiffuse, alb * sun * max(nl, 0.0) * vis * cwSkinK * mix(vec3(0.54, 0.40, 0.34), vec3(0.64, 0.54, 0.48), fgDk)); // the shade a brow or nose throws on its own face is filled by light inside the skin
        reflectedLight.directDiffuse *= mix(vec3(1.0), vec3(1.03, 0.99, 0.97), cwSkinK * (1.0 - smoothstep(0.1, 0.6, nl))); reflectedLight.directDiffuse *= mix(vec3(1.0), vec3(0.80, 0.86, 0.96) * (1.0 - 0.10 * smoothstep(0.6, 1.0, nl)), cwSkinK * (1.0 - 0.6 * fgDk)); // the low sun is warm enough: skin does not add to it, and does not burn out
        // the sockets, the root of the nose, under the lip and under the chin see less of the sky
        if (cwSkinK > 0.02 && vK.x > 0.5) { vec2 a = vec2(abs(vCuv.x - 0.5), vCuv.y); float occ = 0.42 * smoothstep(1.0, 0.1, length((a - vec2(0.062, 0.292)) / vec2(0.052, 0.026))) + 0.30 * smoothstep(1.0, 0.1, length((a - vec2(0.0, 0.378)) / vec2(0.035, 0.012))) + 0.25 * smoothstep(1.0, 0.1, length((a - vec2(0.0, 0.430)) / vec2(0.045, 0.010))), dn = smoothstep(0.1, -0.8, dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz))); { vec3 am = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(0.004)); reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, diffuseColor.rgb * dot(am, vec3(0.34, 0.33, 0.33)) * vec3(1.03, 1.0, 0.97) * 1.45, 0.8 * dn * cwSkinK); } /* a bowed face gets its light from the person's own front and the walk, not from green grass */ occ = min(occ, 0.42) * cwSkinK; reflectedLight.indirectDiffuse *= pow(vec3(1.0 - occ), vec3(0.85, 1.0, 1.05)); reflectedLight.directDiffuse *= 1.0 - 0.3 * occ; }
        // light through ears, nostrils and fingers
        float back = saturate(-nl * 0.8 + 0.25) * (0.45 + 0.55 * pow(saturate(dot(-V, l)), 2.0));
        reflectedLight.directDiffuse += sqrt(alb) * vec3(0.62, 0.095, 0.03) * sun * back * visF * cwThin * cwSkinK * 0.17;
        reflectedLight.directSpecular *= mix(1.0, smoothstep(0.0, 0.3, nl), cwSkinK); reflectedLight.indirectSpecular *= mix(vec3(1.0), mix(vec3(0.75), vec3(0.86, 0.72, 0.62) * (0.45 + 1.0 * clamp(cwOil, 0.0, 1.0)), fgDk), cwSkinK); reflectedLight.directSpecular *= 1.0 + 0.5 * fgDk * clamp(cwOil, 0.0, 1.0) * cwSkinK; if (vFace.y > 0.01 && cwEye < 0.5) { reflectedLight.indirectSpecular *= 1.0 - 0.95 * vFace.y; reflectedLight.directSpecular *= 1.0 - 0.95 * vFace.y; }
        reflectedLight.indirectDiffuse *= 1.0 + cwSkinK * (vec3(0.62, 0.60, 0.60) + 1.25 * fgDk); // faces look at people and lit ground, not at the black the probe has below the horizon: a face in open shade reads as clearly as a light coat
        // hair: highlights stretched along the strand, plus the low sun glowing through the outline
        if (cwHair > 0.02) {
          reflectedLight.indirectDiffuse *= 1.0 + 1.3 * cwHair; // light passes from strand to strand, so hair in the shade is never as dark as one strand
          vec2 fl = cwFlow; float an = 0.5 * atan(fl.y, fl.x); vec3 T = normalize(cwDu * cos(an) + cwDv * sin(an) + 1e-5); T = normalize(T - normal * dot(T, normal)); float sh = (dot(diffuseColor.rgb, vec3(0.4)) / (0.05 + dot(diffuseColor.rgb, vec3(1.0))) - 0.2) * 0.4 + (fN(vCuv * 500.0) - 0.5) * 0.09;
          vec3 H = normalize(l + V); float a1 = dot(normalize(T + normal * (0.06 + sh)), H), a2 = dot(normalize(T - normal * (0.14 - sh)), H), s1 = pow(max(1.0 - a1 * a1, 0.0), 70.0), s2 = pow(max(1.0 - a2 * a2, 0.0), 14.0), tl = dot(T, l), lit = smoothstep(-0.25, 0.35, nl);
          vec3 tint = sqrt(max(diffuseColor.rgb, vec3(0.0))); float vs = max(vis, 0.0);
          reflectedLight.directSpecular *= mix(1.0, 0.12, cwHair); reflectedLight.directDiffuse *= mix(1.0, 0.55 + 0.45 * sqrt(max(1.0 - tl * tl, 0.0)), cwHair);
          reflectedLight.directSpecular += cwHair * sun * vs * lit * RECIPROCAL_PI * (0.055 * s1 * smoothstep(0.04, 0.32, tint.r) + 0.17 * s2 * tint);
          reflectedLight.directDiffuse += cwHair * sun * tint * tint * RECIPROCAL_PI * visF * pow(saturate(dot(-V, l)), 5.0) * pow(abs(1.0 - saturate(dot(normal, V))), 2.0) * 1.6;
          reflectedLight.directDiffuse += cwHair * alb * sun * vs * 0.35 * max(0.0, smoothstep(-0.4, 0.5, nl) - max(nl, 0.0));
          reflectedLight.indirectSpecular *= mix(1.0, 0.2, cwHair);
        }
        if (cwEye > 0.5) { vec3 amb = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(0.004)); reflectedLight.indirectDiffuse *= mix(0.6, 1.0, vFace.z); reflectedLight.indirectSpecular *= 0.10 * vFace.z * vFace.z; // under a brow an eye sees little of the surroundings: one window of sky, as bright as the light that reaches the face
          reflectedLight.directSpecular *= smoothstep(0.35, 0.8, vFace.z); // the bright sky band in every open eye
          vec3 R = reflect(-V, normal), up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); reflectedLight.indirectSpecular += amb * vec3(0.9, 0.97, 1.05) * smoothstep(0.46, 0.62, dot(R, up)) * smoothstep(0.90, 0.76, dot(R, up)) * smoothstep(0.42, 0.2, abs(dot(R, normalize(cross(up, V))) - 0.12)) * 0.16 * vFace.z * float(cwRough < 0.1); }
      }
      #endif`;

// where hair ends: vertices of the cards with nothing below them get 0 in aK.z, all others 255
function tips(A, eye) {
  const k = A.attrs.aK.array, P = A.attrs.position.array, u = P instanceof Int16Array ? A.posScale || 12000 : 1, L = A.lods[0], at = new Map(), low = [], id = new Map(), key = (i) => { let g = id.get(i); if (g === undefined) { const q = [0, 1, 2].map((a) => Math.round(P[i * 3 + a] / u * 2000)).join(); g = at.get(q); if (g === undefined) { g = at.size; at.set(q, g); low.push(0); } id.set(i, g); } return g; };
  for (const L of A.lods) for (let t = 0; t < L.length; t += 3) if (k[L[t] * 4] === 2) for (let a = 0; a < 3; a++) { const i = L[t + a], z = P[i * 3 + 2] / u, g = key(i); for (let b = 1; b < 3; b++) if (P[L[t + (a + b) % 3] * 3 + 2] / u < z - 0.004) low[g] = 1; }
  for (const [i, g] of id) { const x = Math.abs(P[i * 3] / u) - eye[0], y = P[i * 3 + 1] / u - eye[1], z = P[i * 3 + 2] / u - eye[2]; k[i * 4 + 2] = low[g] || Math.hypot(x, y, z) < 0.026 ? 255 : 0; }
}

// a bun on top of the head: half of its loose locks were turned to its middle and stayed as dark as its inside in full sun
function turnBun(A, eye) {
  const K = A.attrs.aK.array, P = A.attrs.position.array, N = A.attrs.normal, U = A.attrs.uv.array, lo = [9, 9, 9], hi = [-9, -9, -9]; let m = 0, turned = 0; if (!(P instanceof Float32Array)) return 0;
  for (let i = 0; i < K.length / 4; i++) if (K[i * 4] === 1 && U[i * 2] > 0.53 && U[i * 2 + 1] > 0.62 && P[i * 3 + 2] > eye[2] + 0.10) { m++; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i * 3 + k]); hi[k] = Math.max(hi[k], P[i * 3 + k]); } }
  if (m < 20) return 0; for (let i = 0; i < K.length / 4; i++) { if (K[i * 4] !== 2) continue; let r = 0, d = 0; for (let k = 0; k < 3; k++) { const q = P[i * 3 + k] - (lo[k] + hi[k]) / 2; r += q * q; d += q * N.array[i * 4 + k]; } if (r < 0.0081 && d < 0) { turned++; for (let k = 0; k < 3; k++) N.array[i * 4 + k] *= -1; } } N.needsUpdate = true; return turned;
}

// the shadow of a head has to have the same shape and turn as the head, or the face shades itself in the wrong places
export function faceDepth(m, u) {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { was(sh, r); Object.assign(sh.uniforms, u); let v = sh.vertexShader; v = rep(v, 'vec3 cwPos(vec3 p) {', GEN_VERT.trimStart() + VERT + '\n  vec3 cwPos(vec3 p) {'); sh.vertexShader = rep(v, 'cwSkin(); vec3 transformed = cwPos(position);', 'cwSkin(); cwM = cwM * fTurn(); vec3 fP = position, fNn = normal; cwFace(fP, fNn); vec3 transformed = cwPos(fP);'); };
  m.customProgramCacheKey = () => key + 'face'; return m;
}
export function crowdPatch(sh, u, lite) {
  Object.assign(sh.uniforms, u); let v = sh.vertexShader, f = sh.fragmentShader;
  v = rep(v, 'vec3 cwPos(vec3 p) {', (lite ? '#define FACE_LITE\n' : '') + GEN_VERT.trimStart() + VERT + '\n  vec3 cwPos(vec3 p) {');
  v = rep(v, 'cwSkin(); vec3 objectNormal = mat3(cwM) * cwNormal(normal);', 'cwSkin(); cwM = cwM * fTurn(); vec3 fP = position, fNn = normal; cwFace(fP, fNn); vec3 objectNormal = mat3(cwM) * cwNormal(fNn);');
  v = rep(v, 'vec3 transformed = cwPos(position);', 'vec3 transformed = cwPos(fP);'); v = rep(v, 'float(cwOff), iB.x);', 'float(cwOff), iB.x + fSeed());');
  v = rep(v, '#include <project_vertex>', `#include <project_vertex>
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0 && !defined(CW_FAR) && !defined(FACE_LITE)
      { vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.0); vLift = (directionalShadowMatrix[0] * vec4(wp.xyz + uSunW * 0.055 + normalize(mat3(instanceMatrix) * objectNormal) * 0.008, 1.0)).xyz; }
    #endif`);
  f = rep(f, 'float cwCloth, cwSkinK, cwRough; vec3 cwN;', (lite ? '#define FACE_LITE\n' : '') + 'float cwCloth, cwSkinK, cwRough; vec3 cwN, cwDu, cwDv;'); f = rep(f, '\n  vec3 cwPerturb(', FRAG + '\n  vec3 cwPerturb(');
  f = rep(f, 'cwRough = 0.6; cwFuzz = 0.0;', 'cwRough = 0.6; cwFuzz = 0.0; fgLoad(); cwHair = cwEye = cwThin = cwOil = 0.0; cwFlow = vec2(1.0, 0.0);');
  // bare arms and hands follow the same skin colour
  f = rep(f, 'vec3 worn = cc * mix(1.0, tone, cwSkinK);', 'vec3 worn = cc * mix(vec3(1.0), fSkin(fgOn ? fgSkin / uSkin : vec3(1.0), fMelA(fract(vCW.w))) * tone, cwSkinK);');
  f = rep(f, 'cwN = vec3((m.xy * 2.0 - 1.0) * uNrm * mix(1.0, 1.35, cwCloth) + cwBend, 1.0);', 'cwN = vec3((m.xy * 2.0 - 1.0) * uNrm * mix(1.0, 1.35, cwCloth) + cwBend, 1.0); cwThin = vFace.x * cwSkinK; if (cwSkinK > 0.3 && length(vViewPosition) < 5.0) { float g1 = fN(vCuv * 760.0) - 0.5, g2 = fN(vCuv.yx * 300.0) - 0.5; cwRough += 0.14 * g1 - 0.05; cc *= 1.0 + (vec3(0.05, -0.05, -0.05) * g2 + 0.05 * g1) * 2.0; }');
  const a = f.indexOf('} else if (vK.x < 2.5) {'), b = f.indexOf('} else if (vK.y < 2.5 ||'); if (a < 0 || b < a) console.warn('faces: head block not found'); else f = f.slice(0, a) + HEAD.trimStart() + '\n      ' + f.slice(b);
  f = rep(f, 'cwPerturb(normal, P, vCuv, normalize(cwN)); }', `cwPerturb(normal, P, vCuv, normalize(cwN));
        if (cwHair > 0.01) { vec3 q0 = dFdx(P), q1 = dFdy(P), A = cross(q1, nonPerturbedNormal), B = cross(nonPerturbedNormal, q0); vec2 s0 = dFdx(vCuv), s1 = dFdy(vCuv); cwDu = normalize(A * s0.x + B * s1.x + 1e-9); cwDv = normalize(A * s0.y + B * s1.y + 1e-9); } }`);
  f = rep(f, '#include <map_fragment>'.length ? 'reflectedLight.directDiffuse *= mix(vec3(1.0), vec3(1.55, 0.95, 0.78), cwSkinK * (1.0 - smoothstep(0.0, 0.42, nl)));' : '', '');
  f = rep(f, '#include <lights_fragment_end>', '#include <lights_fragment_end>\n#ifndef CW_FAR' + LIGHTS + '\n#endif');
  if (!/directionalLights/.test(f)) console.warn('faces: no lights'); sh.vertexShader = v; sh.fragmentShader = f;
}

// the agent's own head and hands: same skin, on the real skeleton
function heroPatch(kit, tex, sun) {
  const seen = new Set(); kit.hero.scene.traverse((o) => {
    if (!o.isMesh || seen.has(o.material) || o.userData.part !== 'head') return; const m = o.material; seen.add(m);
    patch(m, 'heroface', (sh) => { sh.uniforms.tFM = { value: tex }; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tFM; float hfS;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n{ vec4 fm = texture2D(tFM, vec2(clamp(vMapUv.x, 0.003, 0.997) * 0.5, vMapUv.y)); hfS = 1.0 - fm.b; float sp = max(fm.a * 2.0 - 1.0, 0.0); vec2 t = vec2(abs(vMapUv.x - 0.5), vMapUv.y); roughnessFactor = mix(0.7, clamp(0.55 - 0.35 * sp - 0.1 * smoothstep(0.1, 0.02, t.x) * smoothstep(0.4, 0.34, t.y), 0.3, 0.7), hfS); if (t.y > 0.87 && abs(vMapUv.x - 0.2632) < 0.03) roughnessFactor = 0.06; }')
      .replace('vec3(1.55, 0.95, 0.78), 1.0 - smoothstep', 'vec3(1.45, 0.97, 0.84), hfS - hfS * smoothstep'); });
    m.needsUpdate = true;
  });
}

// phones never draw the finest level: its corners, two thirds of all, go, and one material does for every distance
function pack(A, gen) {
  const L = A.lods.slice(1), to = new Int32Array(A.attrs.position.count).fill(-1), keep = []; for (const ix of L) for (const v of ix) if (to[v] < 0) to[v] = 1; for (let v = 0; v < to.length; v++) if (to[v] > 0) { to[v] = keep.length; keep.push(v); }
  for (const k in A.attrs) { const a = A.attrs[k], s = a.itemSize, o = new a.array.constructor(keep.length * s); keep.forEach((v, i) => { for (let e = 0; e < s; e++) o[i * s + e] = a.array[v * s + e]; }); A.attrs[k] = new THREE.BufferAttribute(o, s, a.normalized); }
  const T = keep.length > 65535 ? Uint32Array : Uint16Array, l = L.map((ix) => T.from(ix, (v) => to[v])); A.lods = [l[0], ...l]; gen.pack(A, keep); A.far = A.near; A.depthFar = A.depth;
}
// the player's own face, once
export async function enhanceHero(kit, sunDir = new THREE.Vector3(...sunVector())) {
  if (!kit?.hero || kit.hero.done) return; kit.hero.done = true; const map = await new THREE.TextureLoader().loadAsync(DIR + 'Business_Male_01_m.webp').then((t) => { t.flipY = false; t.anisotropy = 2; t.colorSpace = THREE.NoColorSpace; return t; }).catch(() => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); t.needsUpdate = true; return t; });
  heroPatch(kit, map, { value: sunDir.clone().normalize() });
}
export async function enhancePeople(kit, { sunDir = new THREE.Vector3(...sunVector()), lite = false, crowd = true, file } = {}) {
  if (!kit || kit.faces) return kit?.faces; const [info, raw] = await Promise.all([fetch(DIR + 'faces.json').then((r) => r.json()), fetch(DIR + 'faces.bin').then((r) => r.arrayBuffer())]);
  const tl = new THREE.TextureLoader(), load = (f, an) => tl.loadAsync(DIR + f).then((t) => { t.flipY = false; t.anisotropy = an; t.colorSpace = THREE.NoColorSpace; return t; }), flat = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); flat.needsUpdate = true;
  const gen = (kit.gen = await loadFaces(kit, { lite, file })), soft = gen.S.names.length, names = [...gen.S.names, ...gen.S.soft, ...Object.keys(info).filter((n) => !gen.S.names.includes(n) && kit.avatars[n])], none = new THREE.DataArrayTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, 1), det = { value: none }, on = { value: 0 }; none.needsUpdate = true;
  const hatFolds = crowd && (await loadFolds()), live = { sun: { value: sunDir.clone().normalize() } };
  const pause = () => (PACE.live ? respite() : null), one = async (A) => {
    const I = info[A.name], K = A.attrs.aK; if (!I || K.count < I.n) { console.warn('faces: no data for', A.name); return; }
    const src = new Uint8Array(raw, I.off, I.n * 2), k = K.array; for (let i = 0; i < I.n; i++) if (k[i * 4] === 1 || k[i * 4] === 2) { k[i * 4 + 2] = src[i * 2]; k[i * 4 + 3] = src[i * 2 + 1]; } turnBun(A, I.eye); dropLocks(A, I.eye); tips(A, I.eye); await pause(); if (!lite) roundHead(A, I.eye, { len: 0.0065, all: true }); else K.needsUpdate = true; if (crowd) { await pause(); fitHats(A, I.eye, hatFolds, { patch, light: lite }); await pause(); fitGlasses(A, I.eye, { light: lite }); }
    const map = await maps.get(A), row = (n) => A.anim.clips[n]?.row ?? -9;
    const u = { tFM: { value: map }, tFD: det, uDet: on, uDetL: { value: names.indexOf(A.name) }, ...gen.attach(A, I.eye), uOld: { value: OLD[A.name] ?? (A.child ? 0 : 0.06) }, uSkin: { value: new THREE.Vector3(...I.skin) }, uHair: { value: new THREE.Vector3(...I.hair) }, uSex: { value: A.child ? 2 : A.sex === 'm' ? 0 : 1 }, uIris: { value: new THREE.Vector2(...I.iris) }, uSkCy: { value: A.u.uSkC.value.y }, uEye: { value: new THREE.Vector4(...I.eye) }, uRest: { value: new THREE.Vector3(I.rest[0], I.rest[1], 0) }, uJaw: { value: new THREE.Vector3(...I.jaw) }, uMouth: { value: new THREE.Vector3(...I.mouth) }, uSunW: live.sun, uTalk: { value: new THREE.Vector4(row('gestic_talk_relaxed_01'), row('gestic_talk_neutral_01'), row('gestic_laugh_low'), 0) } };
    A.face = u; if (crowd) A.u.uSunIn.value.copy(live.sun.value); if (crowd) for (const m of [A.near, A.far]) { patch(m, 'faces' + (lite ? 'L' : ''), (sh) => crowdPatch(sh, u, lite)); m.needsUpdate = true; } if (crowd) { faceDepth(A.depth, u); glassesPatch(A); }
  }, all = Object.values(kit.avatars), maps = new Map(all.map((A) => [A, info[A.name] ? load(A.name + '_m.webp', 2).catch(() => flat) : null]));
  if (PACE.live) for (const A of all) { await one(A); await respite(); } else await Promise.all(all.map(one)); // with the visitor there already: one after the other
  if (lite && crowd) for (const A of Object.values(kit.avatars)) { pack(A, gen); await pause(); }
  if (crowd && !lite) await enhanceHero(kit, sunDir);
  // close-up maps stream in behind the loading screen: one array, so that a face can wear the pores and lines of another head
  live.detail = lite ? Promise.resolve() : (async () => { const w = 768, h = 448, px = new Uint8Array(w * h * 4 * names.length), cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true }), il = new THREE.ImageLoader(); cv.width = w; cv.height = h;
    for (const [i, n] of names.entries()) { const m = await il.loadAsync(DIR + n + '_d.jpg').catch(() => null); if (m) { g.drawImage(m, 0, 0); px.set(g.getImageData(0, 0, w, h).data, i * w * h * 4);
      if (i >= soft && i < soft + 2) for (let o = i * w * h * 4, e = o + w * h * 4; o < e; o += 4) for (let a = 0; a < 3; a++) px[o + a] = 128 + (px[o + a] - 128) * 0.45; // a woman's or young skin: half the relief
      if (i >= soft && i < soft + gen.S.soft.length) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.hypot((x / w * 0.6 - 0.3) / 0.07, (y / h * 0.35 - 0.285) / 0.055) < 1) px[(i * h + y) * w * 4 + x * 4 + 2] = 128; } else px.fill(128, i * w * h * 4, (i + 1) * w * h * 4); }
    const t = new THREE.DataArrayTexture(px, w, h, names.length); t.format = THREE.RGBAFormat; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; det.value = t; on.value = 1; })().catch((e) => console.warn('faces: no close-up maps', e.message));
  live.gen = gen; return (kit.faces = live);
}

export async function build(ctx) {
  if (!ctx.stage) return null; // in the campus the crowd owner calls enhancePeople()
  const { loadKit } = await import('../avatars.js'), { makeCrowd } = await import('../crowd.js'), { finalize } = await import('../materials.js'), Q = new URLSearchParams(location.search);
  const real = window.fetch, abs = (p) => (typeof p === 'string' && p.startsWith('assets/') ? '../' + p : p); window.fetch = (p, o) => real(abs(p), o); THREE.DefaultLoadingManager.setURLModifier(abs); const kit = await loadKit(null, { lite: ctx.lite }); if (!Q.has('plain')) await (await enhancePeople(kit, { sunDir: ctx.sunDir, lite: ctx.lite, file: Q.get('faces') || undefined })).detail; const ids = (Q.get('gen') || '').split(',').filter(Boolean).flatMap((v) => { const [a, b] = v.split('-').map(Number); return Array.from({ length: (b || a) - a + 1 }, (_, i) => a + i); }), F = (window.__faces = kit.gen); if (ids.length > 8 && !Q.has('inorder')) ids.sort((a, b) => (a * 7 % ids.length) - (b * 7 % ids.length)); window.fetch = real;
  if (Q.has('audit')) return (await import('./facegen/audit.js')).audit(ctx, kit, makeCrowd, finalize, await (await fetch(DIR + 'faces.json')).json());
  // a line-up: eight heads shoulder to shoulder (seen from 1.2 m or 5 m), a second line with the sun behind
  const cast = (Q.get('cast') || 'Male_Adult_08,Female_Adult_01,Male_Adult_04,Female_Adult_12,Male_Adult_14,Female_Adult_07,Male_Adult_12,Female_Adult_13').split(','), all = Object.keys(kit.avatars), people = [], X = 400, Y = -300, acts = ['idle', 'listen', 'talk', 'idle', 'listen', 'talk', 'idle', 'phone'];
  const wanted = []; if (ids.length) ids.forEach((f, i) => { people.push({ x: X + (i % 8 - 3.5) * 0.52, y: Y + 30 * Math.floor(i / 8), h: -0.25, act: Q.has('still') ? 'idle' : ['talk', 'listen', 'idle', 'phone'][i % 4], s: 1, face: Q.has('host') ? 0 : f }); wanted.push(F.hostOf[f]); }); else for (const [y, h] of [[Y, -0.25], [Y + 30, Math.PI - 0.5]]) cast.forEach((n, i) => { people.push({ x: X + (i - 3.5) * 0.52, y, h, act: acts[i], s: 1 }); wanted.push(n); });
  const saved = kit.avatars; let i = 0; for (const P of people) { const n = wanted[i++]; if (saved[n]) P.only = n; }
  // cast one by one so each face lands where it is asked for
  const crowds = people.map((P) => { const n = P.only || all[0], kid = saved[n].child; if (kid) P.role = 'child'; return makeCrowd({ ...kit, avatars: { [n]: saved[n], ...(kid ? { [all[0]]: saved[all[0]] } : {}) } }, [P], ctx.scene, { far: 200, farMax: 50 }); });
  people.forEach((P, k) => { P.hat = Q.has('hats') ? +Q.get('hats') || P.hat : 0; P.tone = P.face ? 0.93 + 0.1 * (k * 0.37 % 1) : 0.84 + 0.24 * ((k % 8) * 0.137 + 0.05 + +(Q.get('seed') || 0)) % 1.08; if (P.tone < 0.84) P.tone += 0.24; });
  if (Q.has('shade')) for (let r = 0; r < 3; r++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(26, 16), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })), c = new THREE.Vector3(X, ctx.TER.h(X, Y), -(Y + 30 * r)); b.position.copy(c).addScaledVector(ctx.sunDir, 12); b.lookAt(c); b.castShadow = true; ctx.scene.add(b); } // open shade: an unseen wall towards the sun
  if (Q.has('shade')) ctx.renderer.toneMappingExposure *= 1.6; // the eye opens up in the shade, as on the campus (main.js, shadeEye)
  if (Q.has('group')) { const g = []; for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) { const a = j * 2.094 + k, x = X + (k - 1.5) * 2.4, y = Y + 60; g.push({ x: x + Math.sin(a) * 0.62, y: y - Math.cos(a) * 0.62, h: a + Math.PI, act: ['talk', 'listen', 'idle'][j] }); } crowds.push(makeCrowd({ ...kit, avatars: saved }, g, ctx.scene, { far: 200, farMax: 50 })); }
  if (ids.length) attend(people); finalize(ctx.scene, null); kit.uT.value = +(Q.get('t') || 3);
  return { update(dt, cam) { const t = kit.uT.value; for (const c of crowds) { c.update(0.3, cam); } kit.uT.value = t + dt; } };
}
