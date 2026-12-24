// One material for a whole person: skin, eyes, lashes, hair cards and cloth in a single instanced draw.
// Vertex data (tools/people2/pack.py): bind-space position, normal and occlusion for each of four drapes (standing, three of the walk) in two
// textures read by vertex number; iW blends them, iA = the two animation rows and their mix.
// aK = kind (0 skin, 1 eye, 2 lash, 3 hair, 4 cloth), material row, translucency / card data, per-part random.
import { GAZE } from '../crowd/gaze.js';
import * as THREE from 'three';
import { patch } from '../materials.js';

const VERT = `
  attribute vec4 aJ, aW, aK, iA, iB, iW;
  uniform highp sampler2D tAnim; uniform highp isampler2D tDrape, tDrapeN; uniform vec3 uSunW;
  varying vec4 vK; varying vec2 vU; varying float vAO; varying vec3 vRest; varying vec3 vEyeV; flat varying float vRow, vSeed, vTone; flat varying vec4 vPose;
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0 && !defined(P2_DEPTH)
    varying vec3 vLift;
  #endif
  mat4 pBone(float b) { ivec2 p = ivec2(int(b + 0.5) * 3, int(iA.x + 0.5)), q = ivec2(p.x, int(iA.y + 0.5)); vec4 x = mix(texelFetch(tAnim, p, 0), texelFetch(tAnim, q, 0), iA.z), y = mix(texelFetch(tAnim, p + ivec2(1, 0), 0), texelFetch(tAnim, q + ivec2(1, 0), 0), iA.z), z = mix(texelFetch(tAnim, p + ivec2(2, 0), 0), texelFetch(tAnim, q + ivec2(2, 0), 0), iA.z); return mat4(x.x, y.x, z.x, 0.0, x.y, y.y, z.y, 0.0, x.z, y.z, z.z, 0.0, x.w, y.w, z.w, 1.0); }
  mat4 pM; vec3 pP, pN; float pBack; // pBack: metres this point is drawn deeper, along the line of sight
  void pSkin() { pM = pBone(aJ.x) * aW.x + pBone(aJ.y) * aW.y + pBone(aJ.z) * aW.z + pBone(aJ.w) * aW.w; pP = pN = vec3(0.0); vAO = 0.0;
    for (int k = 0; k < 4; k++) { float w = iW[k]; if (w < 0.004) continue; int i = gl_VertexID * 4 + k; ivec2 t = ivec2(i & 2047, i >> 11); vec4 d = vec4(texelFetch(tDrape, t, 0)); pP += w * d.xyz / 12000.0; vAO += w * d.w / 32767.0; vec4 e = vec4(texelFetch(tDrapeN, t, 0)); pN += w * e.xyz / 127.0; pBack = e.w * 0.001; } }`;

const FRAG = `
  uniform sampler2D tSkin, tSkinN, tHair, tPal; uniform highp sampler2DArray tFab; uniform sampler2D tDet; uniform float uDetS; uniform vec4 uCap; flat varying vec4 vPose; uniform vec4 uEye; uniform vec3 uIris, uTone; uniform float uDet;
  varying vec4 vK; varying vec2 vU; varying float vAO; varying vec3 vRest; varying vec3 vEyeV; flat varying float vRow, vSeed, vTone; uniform vec3 uHand; uniform float uSkinG, uRed;
  // the same skin tone as the face this person wears (extras/faces.js)
  vec3 pTone() { if (vTone < 0.01) return vec3(1.0); float m = (fract(fract(vTone * 977.31 + 0.37) * 13.7) - 0.5) * 0.30; m = m > 0.0 ? m * smoothstep(0.05, 0.24, uSkinG) : m * 0.55; return uHand * vec3(uRed, 1.0, 1.0) * exp(-m * vec3(0.84, 1.10, 1.30)) * vTone; }
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    varying vec3 vLift;
  #endif
  float pSkinK, pHairK, pEyeK, pClothK, pRough, pThin, pFuzz, pAO, pSpec; vec3 pNt, pHairT; vec2 pUv;
  float pH(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float pNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(pH(i), pH(i + vec2(1.0, 0.0)), f.x), mix(pH(i + vec2(0.0, 1.0)), pH(i + 1.0), f.x), f.y); }
  mat3 pFrame(vec3 N, vec3 P, vec2 uv) { vec3 q0 = dFdx(P), q1 = dFdy(P); vec2 s0 = dFdx(uv), s1 = dFdy(uv); vec3 a = cross(q1, N), b = cross(N, q0), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float d = max(dot(T, T), dot(B, B)), k = d == 0.0 ? 0.0 : inversesqrt(d); return mat3(T * k, B * k, N); }
  // cloth table: weave strength, roughness, fuzz, tile in metres
  vec4 pFab(float id) { return id < 0.5 ? vec4(0.42, 0.90, 0.5, 0.34) : id < 1.5 ? vec4(0.55, 0.96, 1.0, 0.30) : id < 2.5 ? vec4(0.95, 0.92, 0.8, 0.42) : id < 3.5 ? vec4(0.55, 0.86, 0.15, 0.30) : id < 4.5 ? vec4(0.35, 0.84, 0.25, 0.24) : id < 5.5 ? vec4(0.10, 0.54, 0.0, 0.24) : id < 6.5 ? vec4(0.5, 0.46, 0.0, 0.5) : id < 7.5 ? vec4(0.6, 0.95, 0.85, 0.30) : vec4(0.8, 0.93, 0.7, 0.36); }`;

const MAP = `
  { pSkinK = pHairK = pEyeK = pClothK = pThin = pFuzz = 0.0; pRough = 0.7; pSpec = 1.0; pNt = vec3(0.0, 0.0, 1.0); pUv = vU; pAO = vAO; vec3 cc; float dist = length(vViewPosition);
    float cardOnly = 0.0; if (vK.x < 0.5) { // ---- skin
      cc = texture2D(tSkin, vU).rgb; vec3 m = texture2D(tSkinN, vU).rgb; cc *= pTone(); pSkinK = 1.0; pThin = vK.z; cc *= mix(vec3(0.74, 0.62, 0.58), vec3(1.0), smoothstep(0.12, 0.70, vAO)); pRough = min(1.0, m.b * 1.12 + 0.11); pNt = vec3((m.xy * 2.0 - 1.0) * 1.45, 1.0);
    } else if (vK.x < 1.5) { // ---- eye: the iris sits behind a clear cornea, so shift it along the refracted view ray
      pEyeK = 1.0; vec2 e = (vU - 0.5) * 4.0; vec3 v = normalize(vEyeV); vec2 g = uEye.xy; vec2 q = e - g; float r = length(q), R0 = uEye.z;
      vec2 off = -(v.xy - g * v.z) / max(v.z, 0.35) * 0.16 * (1.0 - smoothstep(R0 * 0.6, R0 * 1.02, r)); vec2 qi = q + off; float ri = length(qi) / R0, a = atan(qi.y, qi.x);
      float fib = pNoise(vec2(a * 14.0, ri * 2.5 + 7.0)) * 0.6 + pNoise(vec2(a * 37.0, ri * 4.0)) * 0.4, col = 1.0 - smoothstep(0.42, 0.62, ri + 0.12 * (pNoise(vec2(a * 9.0, 3.0)) - 0.5));
      vec3 iris = uIris * (0.40 + 0.95 * fib) * mix(vec3(1.0), vec3(1.35, 1.0, 0.72), col); iris *= 1.0 - 0.80 * smoothstep(0.78, 1.0, ri); float pupil = smoothstep(uEye.w - 0.045, uEye.w + 0.045, ri); iris *= pupil;
      vec3 caust = iris * (1.0 + 0.8 * smoothstep(0.2, 0.9, dot(normalize(qi + 1e-4), normalize(-v.xy + vec2(0.0, -0.5)))) * smoothstep(0.3, 0.8, ri));
      float vein = smoothstep(0.62, 0.95, pNoise(vec2(a * 6.0, r * 5.0)) * 0.55 + pNoise(q * 26.0 + 3.0) * 0.5) * smoothstep(0.55, 1.05, abs(e.x)); vec3 white = mix(vec3(0.56, 0.50, 0.46), vec3(0.50, 0.24, 0.19), 0.28 * vein + 0.30 * smoothstep(0.62, 1.0, abs(e.x)));
      cc = mix(caust, white, smoothstep(R0 * 0.93, R0 * 1.10, r)); pRough = 0.08; float c = smoothstep(R0 * 1.25, R0 * 0.75, r); pNt = vec3(q * 0.42 * c * smoothstep(0.0, R0, r), 1.0);
      cc *= mix(vec3(1.0, 0.86, 0.82), vec3(1.0), smoothstep(0.1, 0.7, vAO)) * smoothstep(-0.12, 0.75, vAO);
    } else if (vK.x < 2.5) { cc = vec3(0.010, 0.007, 0.006); pRough = 0.6; pSpec = 0.3; }
    else if (vK.x < 3.5) { // ---- hair cards: r = strand tone, g = depth, b = root to tip, a = coverage
      vec4 h = texture2D(tHair, vU); vec2 ts = vec2(textureSize(tHair, 0)); float lod = max(0.0, 0.5 * log2(max(dot(dFdx(vU * ts), dFdx(vU * ts)), dot(dFdy(vU * ts), dFdy(vU * ts))))), al = h.a * (1.0 + 0.30 * lod);
      float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (al < mix(0.42, 0.20 + 0.5 * ign, 0.30)) discard;
      vec4 pal = texelFetch(tPal, ivec2(int(vK.y + 0.5), int(vRow)), 0); vec3 base = pal.rgb; float tone = (h.r - 0.5) * 1.15 + (vK.w - 0.5) * 0.14; cc = base * exp2(tone) * mix(vec3(1.0), vec3(1.22, 1.08, 0.94), smoothstep(0.3, 1.0, vK.z)); cc *= mix(0.45, 1.0, h.g); pHairK = vK.z < 0.12 ? 0.3 : 1.0; pRough = 0.55; pAO *= mix(0.55, 1.0, h.g);
    } else if (vK.x > 4.5) { // ---- shoes
      cc = texture2D(tSkin, vU).rgb; vec3 m = texture2D(tSkinN, vU).rgb; pRough = m.b; pNt = vec3((m.xy * 2.0 - 1.0) * 1.2, 1.0); pClothK = 0.001;
    } else { // ---- cloth
      vec4 pal = texelFetch(tPal, ivec2(int(vK.y + 0.5), int(vRow)), 0); cc = pal.rgb; float id = floor(pal.a + 0.5); vec4 f = pFab(id); pUv = vU / f.w; vec3 w = texture(tFab, vec3(pUv, id)).rgb; pClothK = 1.0; pFuzz = f.z; pRough = f.y; float nearK = 1.0 - smoothstep(5.0, 14.0, dist);
      vec2 du = vU * 0.25 * uDetS; vec2 hd = du * 0.5, gx = dFdx(hd), gy = dFdy(hd); vec4 d0 = textureGrad(tDet, hd, gx, gy), d1 = textureGrad(tDet, hd + vec2(0.5, 0.0), gx, gy), d2 = textureGrad(tDet, hd + vec2(0.0, 0.5), gx, gy), d3 = textureGrad(tDet, hd + 0.5, gx, gy);
      vec4 d = vec4(d0.xy * vPose.x + d1.xy * vPose.y + d2.xy * vPose.z + d3.xy * vPose.w, d0.b, dot(vec4(d0.a, d1.a, d2.a, d3.a), vPose)); vec2 fold = (d.xy * 2.0 - 1.0) * 1.35; bool rib = false, jacket = vK.y > 6.5 || (vK.y > 1.5 && id > 6.5 && id < 7.5); bool plain = vK.y > 4.5 || (vK.y < 1.5 && vK.z > 0.9); float cav = plain ? 1.0 : (d.a - 0.5) * 1.4 + 0.5; pAO *= min(1.0, cav * cav); cc *= mix(1.0, cav, 0.65); if (plain) { fold = vec2(0.0); d.b = 1.0; }
      if (vK.y > 4.5 && vK.y < 5.5 && id > 3.5) { // cap: six panels with a felled seam and two rows of stitching, eyelets, rows of stitching round the brim
        vec3 c = vRest - vec3(uCap.x, 0.0, uCap.z); float h = uCap.y - vRest.y, r = length(c.xz), pxm = max(fwidth(r), fwidth(h)) + 1e-5, brim = step(0.5, vK.w);
        float an = atan(c.x, c.z) / 1.0471976 + 0.0, sd = abs(fract(an + 0.5) - 0.5) * 1.0471976 * r, crown = 1.0 - brim;
        float ln = (1.0 - smoothstep(0.0004, 0.0008 + pxm, sd)) + 0.5 * (1.0 - smoothstep(0.0004, 0.0008 + pxm, abs(sd - 0.0045))) * smoothstep(0.3, 0.5, abs(fract(h * 330.0) - 0.5) + 0.15); cc *= 1.0 - 0.55 * min(ln, 1.0) * crown * smoothstep(0.012, 0.02, r) / (1.0 + pxm * 400.0);
        fold.x += (smoothstep(0.0, 0.006, sd) - 1.0) * 0.0; float ey = length(vec2(abs(fract(an) - 0.5) * 1.0471976 * r, h - 0.045)); cc *= 1.0 - 0.7 * crown * (1.0 - smoothstep(0.0018, 0.0026 + pxm, ey)); cc *= 1.0 + 0.25 * crown * smoothstep(0.0018, 0.0026, ey) * (1.0 - smoothstep(0.0036, 0.0044 + pxm, ey));
        float bd = length(vec2(c.x * 0.85, c.z - 0.02)), rw = abs(fract(bd / 0.0085) - 0.5) * 0.0085; cc *= 1.0 - 0.32 * brim * (1.0 - smoothstep(0.0003, 0.0009 + pxm, rw)) / (1.0 + pxm * 600.0); }
      if (jacket) { // varsity jacket: wool body, smooth sleeves, striped knit bands, welted pockets, snaps
        float bnd = (0.75 - d3.b) / 0.6; rib = vK.w > 0.02 && d3.b < 0.85; if (rib) { cc = texelFetch(tPal, ivec2(2, int(vRow)), 0).rgb * 0.9; id = 2.0; f = pFab(2.0); pUv = vU / f.w; w = texture(tFab, vec3(pUv, 2.0)).rgb; pFuzz = 0.5; pRough = 0.93; float bw = fwidth(bnd) + 1e-3; float st = smoothstep(0.24, 0.24 + bw, bnd) * (1.0 - smoothstep(0.42, 0.42 + bw, bnd)) + smoothstep(0.58, 0.58 + bw, bnd) * (1.0 - smoothstep(0.76, 0.76 + bw, bnd)); vec4 sc = texelFetch(tPal, ivec2(4, int(vRow)), 0); cc = mix(cc, sc.a > 0.5 ? sc.rgb : vec3(0.50, 0.30, 0.050), st); }
        else { float tr = 1.0 - smoothstep(0.35, 0.65, d3.b); vec4 sl = texelFetch(tPal, ivec2(7, int(vRow)), 0); cc = mix(cc, sl.rgb, tr); pRough = mix(pRough, 0.55, tr); pFuzz *= 1.0 - tr; if (id > 4.5 && id < 5.5) { pRough = 0.52 + 0.12 * pNoise(vU * 60.0); cc *= 0.93 + 0.12 * pNoise(vU * 14.0); fold += (vec2(pNoise(vU * 900.0), pNoise(vU * 900.0 + 7.0)) - 0.5) * 0.07 * nearK; }
          float ln = d2.b * 25.0, pl = max(fwidth(vU.y), fwidth(vU.x)) * 1000.0; if (vK.y < 6.5) cc *= 1.0 - 0.6 * (1.0 - smoothstep(0.2, 1.2 + pl, ln)); } }
      vec2 wv = (w.rg * 2.0 - 1.0) * f.x * nearK; cc *= 1.0 + (w.b * 2.0 - 1.0); if (id > 7.5) cc *= 0.86 + 0.28 * pNoise(vU * vec2(1300.0, 420.0)); /* heathered yarn */ float mm = d.b * 25.0, px = max(fwidth(vU.y), fwidth(vU.x)) * 1000.0;
      // ribbed bands at collar, cuffs and hem
      if (vK.w > 0.02 && (jacket ? rib : (vK.y < 4.5 || id < 2.5))) { float per = id > 1.5 && id < 2.5 ? 5.2 : 3.4, r = vU.x * 1000.0 / per * 6.2832, k = (jacket ? 1.0 : vK.w) * (1.0 - smoothstep(0.25, 0.6, px / per)); wv.x += -sin(r) * 0.5 * k; cc *= 1.0 - 0.26 * k * (0.5 - 0.5 * cos(r)); cc *= 1.0 - 0.08 * vK.w; }
      if (id > 2.5 && id < 3.5) { // denim: worn thighs, felled seams with two rows of thread
        float wear = vK.z; cc = mix(cc, cc * 1.75 + vec3(0.018, 0.02, 0.022), wear * 0.7) * (0.9 + 0.2 * pNoise(vU * vec2(420.0, 26.0))); cc *= 0.92 + 0.16 * pNoise(vU * 9.0);
        float aa = max(px * 0.7, 0.35), dash = smoothstep(0.25, 0.4, abs(fract((vU.x + vU.y) * 1000.0 / 3.6) - 0.5) + 0.12), st = max(1.0 - smoothstep(0.35, 0.35 + aa, abs(mm - 2.6)), 1.0 - smoothstep(0.35, 0.35 + aa, abs(mm - 8.6))); float lm = d2.b * 25.0; st = max(st, max(1.0 - smoothstep(0.35, 0.35 + aa, abs(lm - 2.2)), 0.8 * (1.0 - smoothstep(0.35, 0.35 + aa, abs(lm - 7.5))))); cc *= 1.0 - 0.5 * (1.0 - smoothstep(0.0, 0.8 + px, lm)); cc = mix(cc, vec3(0.24, 0.125, 0.035), st * dash * 0.75 / (1.0 + px * 0.6)); cc *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 1.0 + px, mm)); cc *= 1.0 + 0.22 * smoothstep(3.0, 5.0, mm) * (1.0 - smoothstep(6.0, 8.6, mm)) * pNoise(vU * vec2(160.0, 160.0));
      } else if (vK.y < 4.5) { cc *= 1.0 - 0.30 * (1.0 - smoothstep(0.0, 1.6 + px, mm));
        float z = d1.b * 25.0; if (jacket) { if (!rib && vK.y < 6.5 && d1.b < 0.98) { float sn = length(vec2(z - 13.0, (fract(vU.y / 0.088) - 0.5) * 88.0)); cc = mix(cc, vec3(0.42, 0.37, 0.28), 1.0 - smoothstep(6.0, 6.6 + px, sn)); cc *= 1.0 - 0.5 * (1.0 - smoothstep(0.4, 1.0 + px, abs(sn - 6.8))); pRough = mix(pRough, 0.3, 1.0 - smoothstep(6.0, 6.6 + px, sn)); cc *= 1.0 - 0.3 * (1.0 - smoothstep(0.3, 0.9 + px, abs(z - 24.0))); } }
        else if (d1.b < 0.62 && vK.z < 0.5) { // zip: teeth, tape, stitching
          float t = 1.0 - smoothstep(2.6, 3.2 + px, z), tape = 1.0 - smoothstep(9.0, 9.6 + px, z), tooth = smoothstep(0.25, 0.45, abs(fract(vU.y * 1000.0 / 2.4) - 0.5)); cc = mix(cc, cc * 0.55 + 0.004, tape); cc = mix(cc, vec3(0.30, 0.28, 0.24) * mix(0.35, 1.0, tooth), t); pRough = mix(pRough, 0.35, t); pFuzz *= 1.0 - tape; cc *= 1.0 - 0.35 * (1.0 - smoothstep(0.3, 0.8 + px, abs(z - 11.5))); }
      }
      pNt = vec3(fold + wv, 1.0);
    }
    diffuseColor.rgb = max(cc, vec3(0.002)); }`;

const LIGHT = `
  #if NUM_DIR_LIGHTS > 0
  { vec3 l = directionalLights[0].direction, V = normalize(vViewPosition), sun = directionalLights[0].color; float nl = dot(normal, l), nv = saturate(dot(normal, V)), vis = 0.0;
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      if (receiveShadow && (pSkinK + pHairK) > 0.0) vis = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, 1.0, directionalLightShadows[0].shadowBias, 1.5, vec4(vLift, 1.0));
    #endif
    vec3 alb = diffuseColor.rgb * RECIPROCAL_PI;
    // skin: red light scatters furthest, so it reaches past the terminator and softens small bumps
    vec3 wr = vec3(0.075, 0.046, 0.036), prof = max(vec3(0.0), (nl + wr) / (1.0 + wr)); prof *= prof / (prof + wr * 0.3); prof *= 1.0 - smoothstep(24.0, 40.0, length(vViewPosition)); vec3 more = max(vec3(0.0), prof - max(nl, 0.0));
    reflectedLight.directDiffuse += alb * sun * more * vis * pSkinK; float back = saturate(-nl * 0.8 + 0.25) * (0.45 + 0.55 * pow(saturate(dot(-V, l)), 2.0));
    reflectedLight.directDiffuse += sqrt(alb) * vec3(0.60, 0.085, 0.025) * sun * back * vis * pThin * pSkinK * 0.5;
    // hair: two highlights shifted along the strand, plus light through the edge
    if (pHairK > 0.0) { vec3 T = normalize(pHairT); float sh = (vK.w - 0.5) * 0.16; vec3 H = normalize(l + V); float a1 = dot(normalize(T + normal * (0.07 + sh)), H), a2 = dot(normalize(T - normal * (0.16 - sh)), H), s1 = pow(max(1.0 - a1 * a1, 0.0), 90.0), s2 = pow(max(1.0 - a2 * a2, 0.0), 18.0), tl = dot(T, l), lit = smoothstep(-0.3, 0.4, nl) * vis; vec3 tint = sqrt(diffuseColor.rgb);
      reflectedLight.directSpecular *= 0.05; reflectedLight.indirectSpecular *= 0.35; reflectedLight.directDiffuse *= 0.6 + 0.4 * sqrt(max(1.0 - tl * tl, 0.0)); reflectedLight.directDiffuse += alb * sun * vis * 0.4 * max(0.0, smoothstep(-0.5, 0.5, nl) - max(nl, 0.0));
      reflectedLight.directSpecular += sun * lit * RECIPROCAL_PI * (0.09 * s1 + 0.26 * s2 * tint) * pAO * pHairK; reflectedLight.directDiffuse += sun * diffuseColor.rgb * RECIPROCAL_PI * vis * pow(saturate(dot(-V, l)), 4.0) * 1.5; }
    // cloth: loose fibres at grazing angles
    if (pClothK > 0.0) { float rim = pow(1.0 - nv, 3.0) * pFuzz; vec3 base = max(diffuseColor.rgb, vec3(0.004)), fib = mix(base, vec3(dot(base, vec3(0.33)) * 0.7 + 0.04), 0.5); reflectedLight.directDiffuse += reflectedLight.directDiffuse / base * fib * rim * 0.7; reflectedLight.indirectDiffuse += reflectedLight.indirectDiffuse / base * fib * rim * 0.45; reflectedLight.directSpecular *= 1.0 - 0.8 * saturate(pFuzz); reflectedLight.indirectSpecular *= 1.0 - 0.6 * saturate(pFuzz); }
    if (pEyeK > 0.0) { reflectedLight.directSpecular *= smoothstep(0.25, 0.6, pAO); reflectedLight.indirectSpecular *= smoothstep(0.1, 0.9, pAO) * 0.9; reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, alb * sun * vis * 0.4, 0.35); }
    // baked occlusion, tinted by bounce on skin
    vec3 ao = vec3(pAO); if (pSkinK > 0.0) ao = pow(vec3(pAO), vec3(0.72, 1.0, 1.08)); if (pHairK > 0.0) ao *= 1.7; reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= saturate(pow(nv + pAO, 2.0) - 1.0 + pAO) * pSpec; reflectedLight.directSpecular *= smoothstep(0.0, 0.5, pAO); reflectedLight.directDiffuse *= mix(1.0, smoothstep(0.0, 0.4, pAO), 0.6);
  }
  #endif`;

// W (people2/clothes.js): the shading of the mixed wardrobe takes the place of the shoes and cloth above
// crowd: driven like the campus people (avatars.js): iA = clip row, frames, rate, phase; iB = hat, prop, fade, tone; iW = walk drape (share of the stride + 2 x strides, or -1), palette row
// the campus poses lie in two columns, and the same layer of looks and leaning lies on top of them (crowd/gaze.js)
const BONE = `\n#define CW_SLIM\n  uniform vec3 uSkC; ivec2 pAt(float b, float r) { int n = int(r + 0.5), h = textureSize(tAnim, 0).y; return ivec2(int(b + 0.5) * 3 + (n < h ? 0 : 126), n < h ? n : n - h); }
  mat4 cwBone(float b, float r) { ivec2 p = pAt(b, r); vec4 x = texelFetch(tAnim, p, 0), y = texelFetch(tAnim, p + ivec2(1, 0), 0), z = texelFetch(tAnim, p + ivec2(2, 0), 0); return mat4(x.x, y.x, z.x, 0.0, x.y, y.y, z.y, 0.0, x.z, y.z, z.z, 0.0, x.w, y.w, z.w, 1.0); }
${GAZE}
  mat4 pBone(`;
const CROWD = VERT.replace('uniform vec3 uSunW;', 'uniform vec3 uSunW, uWalkW[8]; uniform float uT; uniform vec4 uCut; varying vec2 vFade; vec4 pA, pW; float pF;').replaceAll('iA.x', 'pA.x').replaceAll('iA.y', 'pA.y').replaceAll('iA.z', 'pA.z').replaceAll('iW[k]', 'pW[k]').replace('mat4 pBone(', () => BONE).replace('ivec2(int(b + 0.5) * 3, int(pA.x + 0.5))', 'pAt(b, pA.x)').replace('ivec2(p.x, int(pA.y + 0.5))', 'pAt(b, pA.y)').replace('pBone(aJ.w) * aW.w;', 'pBone(aJ.w) * aW.w; pM = cwArms(pM, pA.x); if (iC.x != 0.0 || iC.y != 0.0 || iC.z != 0.0) pM = cwLook(pM, pA.x);').replace('void pSkin() {', `void pSkin() { pF = mod(uT * iA.z + iA.w, iA.y); { float f0 = floor(pF); pA = vec4(iA.x + f0, iA.x + mod(f0 + 1.0, iA.y), pF - f0, 0.0); pW = vec4(1.0, 0.0, 0.0, 0.0); if (iW.x >= 0.0) { float s = floor(iW.x * 0.5), x = fract(pF / iA.y * s + iW.x - 2.0 * s) * 8.0, j = floor(x); pW = vec4(0.0, mix(uWalkW[int(j) & 7], uWalkW[(int(j) + 1) & 7], x - j)); } }
    vFade = vec2(iB.z, clamp(uCut.z - fract(floor((iB.w - 0.84) * 1062.5 + 0.5) * 0.618034) * (uCut.w - 1.0) - distance(instanceMatrix[3].xz, uCut.xy), 0.0, 1.0));`);
const DITHER = '{ float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (vFade.x >= 0.0 ? n > vFade.x : n < -vFade.x) discard; if (n >= vFade.y) discard; }\n';
export function personMaterial(u, W = null, crowd = false) {
  const cutMap = (m) => { const a = m.indexOf('} else if (vK.x > 4.5) { // ---- shoes'), b = m.lastIndexOf('    }\n    diffuseColor.rgb'); if (a < 0 || b < 0) console.warn('people2: no place for the wardrobe'); return m.slice(0, a) + W.map + m.slice(b); };
  const m = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }); m.shadowSide = THREE.DoubleSide;
  patch(m, (W ? 'people2w' : 'people2') + (crowd ? 'c' : ''), (sh) => {
    Object.assign(sh.uniforms, u); const rep = (s, a, b) => { if (!s.includes(a)) console.warn('people2: no hook', a); return s.replace(a, () => b); };
    let v = sh.vertexShader, f = sh.fragmentShader;
    v = rep(v, '#include <common>', '#include <common>' + (crowd ? CROWD : VERT) + (W ? W.vert : '')); v = rep(v, '#include <beginnormal_vertex>', 'pSkin(); vec3 objectNormal = mat3(pM) * pN;');
    v = rep(v, '#include <begin_vertex>', `vec3 transformed = (pM * vec4(pP, 1.0)).xyz; vK = vec4(aK.xy, aK.zw / 255.0); vU = aK.x > 3.5 && aK.x < 4.5 ? uv * 4.0 : uv; vRest = position; ${crowd ? 'vRow = iW.y; vSeed = iB.w * 97.0; vTone = iB.w; vPose = pW;' : 'vRow = iB.x; vSeed = iB.y; vTone = iB.z; vPose = iW;'} ${W ? W.main : ''}
      { mat3 B = mat3(pM), I = mat3(instanceMatrix); vec3 w = (instanceMatrix * vec4(transformed, 1.0)).xyz; vEyeV = transpose(B) * (transpose(I) * (cameraPosition - w)); }`);
    v = rep(v, '#include <project_vertex>', `#include <project_vertex>
    if (pBack > 0.0) { mvPosition.xyz *= 1.0 + pBack / length(mvPosition.xyz); gl_Position = projectionMatrix * mvPosition; }
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
        vLift = (directionalShadowMatrix[0] * vec4((instanceMatrix * vec4(transformed, 1.0)).xyz + uSunW * 0.03 + normalize(mat3(instanceMatrix) * objectNormal) * 0.008, 1.0)).xyz;
      #endif`);
    f = rep(f, '#include <common>', '#include <common>'); f = rep(f, '#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>' + FRAG + (W ? W.frag : '')); f = rep(f, '#include <map_fragment>', W ? cutMap(MAP) : MAP); f = rep(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = pRough;');
    f = rep(f, '#include <normal_fragment_maps>', '{ mat3 F = pFrame(normal, -vViewPosition, pUv); pHairT = F[1]; normal = normalize(F * pNt); if (vK.x > 2.5 && vK.x < 3.5) normal = normalize(normal * (gl_FrontFacing ? 1.0 : -1.0)); }');
    f = rep(f, '#include <lights_fragment_end>', '#include <lights_fragment_end>' + LIGHT); if (crowd) { f = 'varying vec2 vFade;\n' + f.replace('{ pSkinK = pHairK', DITHER + '{ pSkinK = pHairK').replaceAll('uHand', 'pHand').replaceAll('uSkinG', 'pSkinG').replaceAll('uRed', 'pRed').replace('uniform vec3 pHand; uniform float pSkinG, pRed;', '\n#define pHand texelFetch(tPal, ivec2(8, int(vRow)), 0).rgb\n#define pSkinG texelFetch(tPal, ivec2(8, int(vRow)), 0).a\n#define pRed 0.94\n'); if (!f.includes('n >= vFade.y')) console.warn('people2: no fade'); }
    sh.vertexShader = v; sh.fragmentShader = f;
  }); return m;
}
export function personDepth(u, crowd = false) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u);
    sh.vertexShader = '#define P2_DEPTH\n' + sh.vertexShader.replace('#include <common>', '#include <common>' + (crowd ? CROWD : VERT) + '\nvarying vec3 vD;').replace('#include <begin_vertex>', 'pSkin(); vD = vec3(uv, aK.x); vec3 transformed = (pM * vec4(pP, 1.0)).xyz; if (aK.x < 2.5 || aK.x > 3.5) transformed -= normalize(mat3(pM) * pN) * 0.004 + transpose(mat3(instanceMatrix)) * uSunW * 0.014; // casters sit just inside the surface, so nothing shadows itself\n' + (crowd ? 'if (iB.z < 0.0) transformed = vec3(0.0, -4.0, 0.0);' : ''));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tHair; varying vec3 vD;').replace('#include <map_fragment>', 'if (vD.z > 2.5 && vD.z < 3.5 && texture2D(tHair, vD.xy).a < 0.45) discard; if (vD.z > 1.5 && vD.z < 2.5) discard;'); };
  m.customProgramCacheKey = () => 'personDepth' + +crowd; return m;
}
