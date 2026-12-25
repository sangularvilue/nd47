// Cloth shading shared by every person: one texture array of real weaves, one table of outfits.
import * as THREE from 'three';
import { FAB, PAT, ACC } from './outfits.js';
export const LAYERS = 11; // 9 cloths, folds, prints

export async function loadFabrics(lite) {
  const im = await createImageBitmap(await (await fetch(new URL(`../../../assets/clothing/${lite ? '512/' : ''}fabrics.webp`, import.meta.url))).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), S = im.width, c = new OffscreenCanvas(S, im.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
  const t = new THREE.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, S, S * LAYERS).data.buffer), S, S, LAYERS); im.close?.(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = lite ? 1 : 4; t.needsUpdate = true; return t;
}
export function readMask(tex) { // dye mask of a garment (blue of the normal map) as a lookup
  const S = 256, c = new OffscreenCanvas(S, S), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(tex.image, 0, 0, S, S); const D = g.getImageData(0, 0, S, S).data; return (u, v) => D[(Math.min(S - 1, Math.max(0, v * S | 0)) * S + Math.min(S - 1, Math.max(0, u * S | 0))) * 4 + 2];
}

// vertex side: outfit row, gear switches, cloth standing off the body
export const CLOTH_VERT = `
  attribute vec4 iLook, aG; uniform sampler2D tLook; uniform vec4 uFit;
  float cwRow() { return floor(iLook.x + iLook.y * 256.0 + 0.5); }
  vec4 cwL(int i) { return texelFetch(tLook, ivec2(i, int(cwRow())), 0); }
  bool cwBit(float v, float b) { return mod(floor(v / b), 2.0) > 0.5; }
  bool cwGearOff(float kind, float hat) { if (kind < 4.5) return true; float a = floor(cwL(7).a * 255.0 + 0.5); return !((kind < 5.5 && cwBit(a, ${ACC.scarf}.0)) || (kind > 5.5 && kind < 6.5 && cwBit(a, ${ACC.backpack}.0)) || (kind > 6.5 && kind < 7.5 && cwBit(a, ${ACC.clear}.0)) || (kind > 7.5 && kind < 8.5 && cwBit(a, ${ACC.hood}.0)) || (kind > 8.5 && hat > 1.5 && cwBit(a, ${ACC.pom}.0))); }
  vec3 cwBulk(vec3 p, vec3 n) { if (aK.x > 0.5 && aG.x < 0.5) return p; vec4 b = cwL(4), t = cwL(6), d = cwL(0); if (d.a < 0.5) return p; float f = floor(b.a * 255.0 + 0.5), k = floor(f / 8.0) / 31.0 * 0.03; if (abs(floor(t.a * 15.94) - ${PAT.vest}.0) < 0.5) k *= 1.0 - 0.75 * smoothstep(0.35, 0.65, aG.z);
    return p + n * (k * aG.x + (cwBit(f, 2.0) ? 0.009 : 0.0) * max(0.0, aG.y * 2.0 - 1.0)); }`;

export const CLOTH_FRAG = `
  uniform highp sampler2DArray tFab; uniform sampler2D tLook; uniform vec4 uFit; uniform vec2 uCloth;
  flat varying float vRow; varying vec4 vG; float cwFuzz, cwDepth, cwSheen; vec2 cwCuv; float cwLayer; vec2 cwBend; float cwAlpha;
  vec4 cwL(int i) { return texelFetch(tLook, ivec2(i, int(vRow)), 0); }
  bool cwBit(float v, float b) { return mod(floor(v / b), 2.0) > 0.5; }
  vec3 cwSq(vec4 c) { return c.rgb * c.rgb; }
  // cloth -> weave depth, roughness, fuzz, tile size in metres
  void cwCloth9(float id) { vec4 p = vec4(0.5, 0.9, 0.55, 0.30);
    if (id < 0.5) p = vec4(0.42, 0.92, 0.6, 0.34); else if (id < 1.5) p = vec4(0.55, 0.97, 1.0, 0.30); else if (id < 2.5) p = vec4(0.95, 0.93, 0.8, 0.42); else if (id < 3.5) p = vec4(0.45, 0.86, 0.22, 0.30); else if (id < 4.5) p = vec4(0.35, 0.84, 0.25, 0.24); else if (id < 5.5) p = vec4(0.12, 0.46, 0.1, 0.24); else if (id < 6.5) p = vec4(0.5, 0.42, 0.05, 0.5); else if (id < 7.5) p = vec4(0.6, 0.95, 0.85, 0.30); else p = vec4(0.8, 0.93, 0.7, 0.36);
    cwLayer = id; cwDepth = p.x; cwRough = p.y; cwFuzz = p.z; cwCuv /= p.w; }
  float cwEdge(float d) { float w = max(fwidth(d), 1e-5); return clamp(d / w + 0.5, 0.0, 1.0); }
  float cwPrint(vec2 uv) { return textureLod(tFab, vec3(uv, ${LAYERS - 1}.0), 0.0).g; }
  float cwDigits(vec2 q, float n) { // q in digit heights around the centre of the print
    float two = n > 9.5 ? 1.0 : 0.0, x = q.x / 0.66 + 0.5 * (1.0 + two); if (x < 0.0 || x > 1.0 + two || abs(q.y) > 0.5) return 0.0; float d = two > 0.5 && x < 1.0 ? floor(n / 10.0) : mod(n, 10.0), cx = mod(d, 5.0), cy = floor(d / 5.0); vec2 c = vec2(fract(x), 0.5 - q.y); return cwPrint((vec2(cx * 102.0, cy * 160.0) + vec2(c.x * 100.0 + 1.0, c.y * 158.0 + 1.0)) / 512.0); }
  vec3 cwPlaid(vec2 m, vec3 a, vec3 b) { vec2 s = fract(m / 0.105); vec2 wide = smoothstep(0.0, 0.03, s) * (1.0 - smoothstep(0.42, 0.45, s)), thin = smoothstep(0.66, 0.68, s) * (1.0 - smoothstep(0.715, 0.735, s)), dark = smoothstep(0.17, 0.19, s) * (1.0 - smoothstep(0.24, 0.26, s)); vec3 c = mix(a, b, (wide.x + wide.y) * 0.46); c = mix(c, a * 0.35, (dark.x + dark.y) * 0.4); return mix(c, max(a, b) * 0.75 + 0.12, (thin.x + thin.y) * 0.38); }

  // colour, cloth and construction of the garment under this pixel
  vec3 cwTop(float L, vec3 photo) {
    vec4 A = cwL(0), B = cwL(1), D = cwL(4), S = cwL(6); vec3 a = cwSq(A), b = cwSq(B); float fab = floor(B.a * 15.94), pat = floor(S.a * 15.94), cut = floor(D.a * 255.0 + 0.5), num = floor(cwL(5).a * 255.0 + 0.5);
    if (A.a < 0.5) { cwCloth9(4.0); return photo; }
    float H = uFit.x, z = vG.w * 2.0 / H, x = vCp.x / H, arm = smoothstep(0.42, 0.58, vG.z); bool front = vCp.y < uFit.y; vec3 c = a; float shade = 1.0;
    if (pat < 0.5) { } else if (pat < 1.5) c = cwPlaid(cwCuv, a, b);
    else if (pat < 2.5) { float hh = front ? 0.17 : 0.24, s = arm > 0.5 ? 0.0 : cwDigits(vec2(front ? x : -x, z - (front ? 1.255 : 1.265)) / hh, abs(num - 69.0) < 0.5 ? 68.0 : num); vec3 edge = dot(b, vec3(0.33)) > 0.25 ? vec3(0.42, 0.28, 0.07) : vec3(0.68); if (a.g > a.b * 1.6 && a.g > a.r * 1.4) edge = vec3(0.45, 0.32, 0.09);
      c = mix(c, edge, cwEdge(s - 0.4)); c = mix(c, b, cwEdge(s - 0.58)); if (fab > 4.5) { float t = smoothstep(1.262, 1.265, z) * (1.0 - smoothstep(1.302, 1.305, z)) * arm; c = mix(c, b, t); shade -= 0.25 * arm * (1.0 - smoothstep(0.0, 0.004, abs(z - 1.262))); } }
    else if (pat < 3.5) { float w = mod(num, 2.0); vec2 q = vec2(x / 0.29 + 0.5, (z - 1.29) / 0.0544); if (front && arm < 0.5 && q.x > 0.0 && q.x < 1.0 && abs(q.y) < 0.5) { q.y -= 0.35 * (q.x - 0.5) * (q.x - 0.5) * -1.0; float s = cwPrint(vec2(q.x * 0.996 + 0.002, (320.0 + 96.0 * w + clamp(0.5 - q.y, 0.02, 0.98) * 96.0) / 512.0)); c = mix(c, b, cwEdge(s - 0.52) * 0.93); } }
    else if (pat < 4.5) { float t = smoothstep(1.235, 1.238, z) * (1.0 - smoothstep(1.325, 1.328, z)); c = mix(c, b, t); float t2 = smoothstep(1.217, 1.22, z) * (1.0 - smoothstep(1.226, 1.229, z)); c = mix(c, b, t2); }
    else if (pat < 5.5) { float s = fract(z / 0.13); c = mix(a, b, smoothstep(0.0, 0.02, s) * (1.0 - smoothstep(0.42, 0.44, s))); }
    else if (pat < 6.5) { c = mix(a, b * 0.95, arm); if (arm > 0.5 && fab > 6.5) fab = 6.0; }
    else if (pat < 8.5) { bool vest = pat > 7.5; if (vest && arm > 0.5) { c = b; fab = 0.0; } else { float pitch = 0.062, s = fract(z / pitch + 0.13), v = s * 2.0 - 1.0; cwBend.y += v * 0.62; float e = abs(v); shade *= 1.0 - 0.42 * smoothstep(0.78, 1.0, e); vec3 k = textureLod(tFab, vec3(cwCuv * vec2(5.0, 2.2), 9.0), 1.0).rgb; cwBend += (k.rg - 0.5) * smoothstep(0.35, 1.0, e) * 1.1; } }
    else { float t = front && abs(x) < 0.006 && z > 1.27 ? 1.0 : 0.0; c = mix(c, b, max(t * 0.8, step(1.462, z) * (1.0 - arm))); }
    vec2 keep = cwCuv; cwCloth9(fab);
    if (cwBit(cut, 1.0) && front && arm < 0.5) { // worn open: the layer underneath between two hanging edges
      float w = 0.028 + 0.085 * clamp((1.47 - z) / 0.55, 0.0, 1.0) + 0.006 * sin(z * 19.0 + vRow), e = abs(x) - w; if (e < 0.0) { c = cwSq(D); cwCuv = keep; cwCloth9(0.0); shade = 0.42 + 0.58 * smoothstep(0.0, -0.035, e); cwBend = vec2(0.0); if (z < 1.0) { shade *= 0.9; } } else { shade *= 1.0 + 0.3 * (1.0 - smoothstep(0.002, 0.007, e)); shade *= 1.0 - 0.45 * smoothstep(0.004, 0.0, abs(e - 0.016)) * 0.6; } }
    return c * shade * min(L / uGain.y, 1.9);
  }
  vec3 cwBottom(float L, vec3 photo) { vec4 C = cwL(2); float f = floor(C.a * 15.94); if (f < 0.5) { cwCloth9(3.0); return photo; } cwCloth9(f); return cwSq(C) * min(L / uGain.w, 1.9); }
  vec3 cwHat(float kind) { vec4 h = cwL(3); vec3 c = hatLook(vCuv, vK.z, floor(vG.z * 16.0), cwSq(h), cwSq(cwL(6)), mod(vRow, 17.0), h.a); cwCloth9(kind < 1.5 || kind > 21.5 ? 4.0 : 1.0); cwCuv = hM / 0.24; cwDepth = 0.0; cwRough = hRough; cwFuzz = hFuzz; hAO *= vG.y; return c * mix(0.5, 1.0, hAO); }
  vec3 cwGear(float kind) { vec4 bag = cwL(7); cwCuv = vCuv;
    if (kind < 5.5) { vec3 a = cwSq(cwL(6)), b = cwSq(cwL(1)); cwCloth9(2.0); float s = fract(vCuv.x / 0.16); vec3 c = mix(a, b, smoothstep(0.5, 0.52, s) * (1.0 - smoothstep(0.98, 1.0, s))); float e = abs(vCuv.y / 0.17 - 0.5) * 2.0; if (vK.z > 100.0) { float n = cwH(vec2(floor(vCuv.y * 260.0), 3.0)); if (fract(vCuv.y * 260.0) > 0.62 || n < 0.1) discard; } return c * (0.62 + 0.38 * smoothstep(1.0, 0.8, e)); }
    if (kind < 6.5) { cwCloth9(5.0); cwDepth = 0.35; cwRough = 0.62; vec3 a = cwSq(bag); float s = 1.0; if (vK.z < 10.0) { float zz = abs(vCuv.y - 0.33); s -= 0.6 * smoothstep(0.004, 0.0015, zz); vec3 k = texture(tFab, vec3(vCuv * 1.4, 9.0)).rgb; cwBend += (k.rg - 0.5) * 1.1; s *= k.b * 1.7 + 0.15; } else if (vK.z > 80.0) { s = 0.8 + 0.2 * step(0.004, abs(abs(vCuv.y - 0.025) - 0.019)); a *= 0.7; } else { vec3 k = texture(tFab, vec3(vCuv * 1.7 + 0.3, 9.0)).rgb; cwBend += (k.rg - 0.5) * 0.9; s = 0.75 + 0.35 * k.b; } return a * s; }
    if (kind < 7.5) { cwCloth9(5.0); cwDepth = 0.0; if (vK.z > 190.0) return cwSq(bag) * 0.7; vec2 e = min(vCuv, 1.0 - vCuv); float d = min(e.x, e.y); cwRough = 0.35; if (d < 0.045) return cwSq(bag) * (0.8 + 0.4 * smoothstep(0.0, 0.02, d)); if (vK.z > 20.0) { cwRough = 0.12; return vec3(0.22, 0.235, 0.24); }
      /* behind the clear front: a folded layer, a phone, a wallet; the rest is the haze of the plastic */ vec3 c = mix(cwSq(cwL(2)) * 0.7, vec3(0.34, 0.355, 0.365), 0.62); float n = cwH(vec2(vRow, 3.0)); vec2 q = vCuv; c = mix(c, cwSq(cwL(4)) * 0.8, 0.4 * smoothstep(0.62, 0.58, q.x) * smoothstep(0.46, 0.42, q.y + 0.03 * sin(q.x * 9.0))); if (abs(q.x - 0.76) < 0.085 && abs(q.y - 0.36) < 0.21) c = mix(c, vec3(0.02), 0.6); if (n > 0.4 && abs(q.x - 0.33) < 0.14 && abs(q.y - 0.55) < 0.09) c = mix(c, vec3(0.13, 0.08, 0.05), 0.5);
      cwRough = 0.14; cwFuzz = 0.0; vec3 k = texture(tFab, vec3(vCuv * 0.7 + vRow * 0.17, 9.0)).rgb; cwBend += (k.rg - 0.5) * 0.35; return c * (0.9 + 0.2 * k.b); }
    if (kind < 8.5) { vec3 a = cwSq(cwL(0)); cwCloth9(floor(cwL(1).a * 15.94)); vec3 k = texture(tFab, vec3(vCuv * 2.2, 9.0)).rgb; cwBend += (k.rg - 0.5) * 0.9; cwRough = max(cwRough, 0.78); /* a crumpled hood never shows one clean highlight */ float kk = (vCuv.y / 0.3 - 0.2) / 0.8; return a * (0.35 + 0.75 * k.b) * mix(0.35, 1.0, smoothstep(0.0, 0.06, vCuv.y)) * (1.0 - 0.45 * exp(-pow(abs((kk - 0.36) / 0.09), 2.0))); }
    cwCloth9(2.0); cwDepth = 1.0; cwFuzz = 1.4; return mix(cwSq(cwL(6)), cwSq(cwL(3)), step(0.5, cwH(floor(vCuv * 160.0)))) * (0.55 + 0.6 * cwH(floor(vCuv * 330.0))); }
  // short sleeves in October get a long-sleeved layer underneath
  vec3 cwSleeve(float L) { vec4 D = cwL(4); float z = vG.w * 2.0 / uFit.x; vec3 k = texture(tFab, vec3(vec2(vCp.x + vCp.y, z) * vec2(3.2, 2.6) + vRow * 0.37, 9.0)).rgb; cwBend += (k.rg - 0.5) * 1.25; vec3 c = floor(cwL(6).a * 15.94) == ${PAT.sleeves}.0 ? cwSq(cwL(1)) : cwSq(D); cwCloth9(0.0); return c * (0.35 + 1.25 * k.b) * (0.9 + 0.1 * smoothstep(0.0, 0.02, abs(z - 0.94))); }
  vec3 cwShoe(vec3 c) { vec4 S = cwL(5); float l = dot(c, vec3(0.3, 0.6, 0.1)); vec3 g = mix(vec3(l), c, 0.35); cwRough = 0.5; if (cwL(0).a < 0.5) return c; vec3 s = cwSq(S); return mix(g, s * clamp(l * 2.2 + 0.25, 0.3, 1.3), 0.62); }`;

export { FAB, PAT, ACC };
