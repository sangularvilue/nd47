// walls: see src/extras.js for the interface. Campus wall materials: brick blends, limestone (smooth, tooled, rock-faced) and concrete.
//
// The textures hold loose bricks and stones, not walls. The shader lays them: it picks one of 36 scanned bricks for every place in the bond, flips it,
// tints it from the blend, and joints it. Nothing repeats, corners can continue the bond, and any building can have its own mix of bricks.
// Near the camera the joints are really deep (parallax), the sun throws shadows from the arrises, and grazing light works on the relief.
// Far away single bricks fade into the average of the blend, with the mottling that many bricks to a pixel leave behind.
//
// Two kinds of brick tile: 'brick' (scanned wire-cut brick with clean joints, for halls from 1900 on) and 'buff' (the hand-pressed buff brick of the God Quad
// and the Basilica: seven courses of stretchers to one of headers, brown mortar nearly flush and smeared over ragged edges). A mix names its tile.
//
// Drop-in for src/masonry.js: BRICK_GLSL, brickUniforms, NB_NORMAL, brickSkin and loadMasonry keep their names and arguments.
//   loadWalls(renderer, 'assets/', lite, quality, ['buff', 'lime'])     once, before the first material is compiled; load only the tiles in use
//   brickSkin(mat, { color, blend, ... })             as before;  { mix: 'zahm' } picks a measured blend instead
//   wallSkin(mat, { kind: 'brick'|'lime'|'tooled'|'rock'|'conc'|'sand', mix, color, block: [w, jitter, h], ... })   any of the materials on world-metre uv
//   in a shader of your own: BRICK_GLSL + brickUniforms(sh, color, blend) or wallUniforms(sh, opts), then
//     wlFrame(P, N, m);  c = nbAlbedo(m, id, nt)  or  wlStone(kind, m, id, nt);  c = nbWeather(c, P, N, gy);
//     normal = wlNormal(nt);  roughness = wlR;  and wallLight(sh) for joint shadows and occlusion (without wlFrame: flat but correct)
import { small } from '../small.js';
import * as THREE from 'three';
import { patch, G, installMaterial } from '../materials.js';
import { sunVector } from '../sun.js';
import { aniso } from '../level.js';

const N1 = (r, g, b, a) => { const t = new THREE.DataArrayTexture(new Uint8Array([r, g, b, a]), 1, 1, 1); t.needsUpdate = true; return t; };
export const WALLS = { c: { value: N1(170, 170, 168, 255) }, n: { value: N1(128, 128, 200, 255) }, sun: { value: new THREE.Vector3(...sunVector()) }, steps: 8, lite: false, loaded: null, at: {} };
const LAYERS = ['brick', 'rock', 'lime', 'conc', 'buff'];

export function loadWalls(renderer, base = 'assets/', lite = false, quality = 'ultra', layers = LAYERS) {
  WALLS.lite = lite; WALLS.steps = lite || quality === 'low' ? 0 : quality === 'high' ? 5 : 8;
  if (WALLS.loaded) return WALLS.loaded;
  const nl = layers.length; layers.forEach((n, i) => { WALLS.at[n] = i; });
  return (WALLS.loaded = (async () => {
    const s = small(lite) ? 512 : 1024, dir = base + 'walls/' + (small(lite) ? '512/' : ''), C = new Uint8Array(s * s * 4 * nl), M = new Uint8Array(s * s * 4 * nl);
    const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
    const px = async (f, h) => {
      const r = await fetch(dir + f); if (!r.ok) throw new Error(f + ' ' + r.status);
      const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); cv.width = s; cv.height = h; g.drawImage(b, 0, 0); b.close(); return g.getImageData(0, 0, s, h).data;
    };
    for (let l = 0; l < nl; l++) {
      const c = await px(layers[l] + '_c.webp', s), m = await px(layers[l] + '_m.webp', s * 5), P = s * s * 4;
      for (let y = 0; y < s; y++) for (let x = 0, i = (l * s + s - 1 - y) * s * 4, j = y * s * 4; x < s; x++, i += 4, j += 4) {                      // rows turned over: v runs up the wall
        C[i] = c[j]; C[i + 1] = c[j + 1]; C[i + 2] = c[j + 2]; C[i + 3] = m[j + P * 4];
        M[i] = m[j]; M[i + 1] = m[j + P]; M[i + 2] = m[j + P * 2]; M[i + 3] = m[j + P * 3];
      }
    }
    const mk = (d, srgb) => { const t = new THREE.DataArrayTexture(d, s, s, nl); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
      t.anisotropy = aniso(renderer, lite ? 4 : 12); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; t.needsUpdate = true; return t; };
    WALLS.c.value = mk(C, true); WALLS.n.value = mk(M, false);
  })().catch((e) => { WALLS.loaded = null; console.warn('walls: ' + e.message); }));
}
export const loadMasonry = (renderer, dir, lite, quality) => loadWalls(renderer, dir.replace(/tex\/(512\/)?$/, ''), lite, quality);

// Blends read off photographs of the halls. tint: [r, g, b, share] (linear albedo), mortar, jitter: value scatter per brick, hue: warm to olive scatter, header: a header course every n
export const MIXES = {
  sorin: { tint: [[0.60, 0.43, 0.19, 0.54], [0.65, 0.485, 0.235, 0.24], [0.54, 0.37, 0.155, 0.18], [0.45, 0.30, 0.135, 0.04]], mortar: [0.45, 0.34, 0.20], jitter: 0.07, hue: 0.04, header: 7 },            // Sorin, Walsh: butter yellow, 1888 to 1909
  buff: { tile: 'buff', tint: [[0.60, 0.485, 0.275, 0.34], [0.64, 0.545, 0.375, 0.28], [0.49, 0.375, 0.19, 0.16], [0.53, 0.40, 0.295, 0.13], [0.42, 0.365, 0.28, 0.09]], mortar: [0.175, 0.121, 0.085], jitter: 0.14, hue: 0.06, header: 8 },   // Basilica, Main Building and the halls up to 1888: pale yellow and cream, a few ochre, pink and grey
  old: { tint: [[0.43, 0.325, 0.18, 0.44], [0.51, 0.40, 0.245, 0.26], [0.36, 0.26, 0.14, 0.22], [0.27, 0.19, 0.105, 0.08]], mortar: [0.47, 0.41, 0.31], jitter: 0.15, hue: 0.10, header: 6 },                 // Main Building, Washington Hall, LaFortune: dark buff, 1879 to 1885
  zahm: { tint: [[0.44, 0.325, 0.23, 0.46], [0.40, 0.33, 0.255, 0.24], [0.50, 0.36, 0.215, 0.17], [0.25, 0.165, 0.105, 0.10], [0.14, 0.10, 0.078, 0.03]], mortar: [0.40, 0.355, 0.29], jitter: 0.10, hue: 0.05, header: 0 }, // Zahm, Cavanaugh, the south halls: pinkish tan with flashed browns, 1930s
  south: { tint: [[0.400, 0.330, 0.250, 0.48], [0.448, 0.376, 0.292, 0.25], [0.362, 0.282, 0.200, 0.20], [0.285, 0.218, 0.158, 0.07]], mortar: [0.300, 0.288, 0.262], jitter: 0.065, hue: 0.03, header: 0 },   // the halls from the 1930s on, round South Quad and the library: light buff, even, thin grey joints; two thirds as bright as their limestone and hardly redder
  blend: { tint: [[0.481, 0.439, 0.353, 0.24], [0.409, 0.341, 0.257, 0.34], [0.406, 0.283, 0.189, 0.24], [0.3, 0.232, 0.172, 0.1], [0.182, 0.145, 0.117, 0.08]], mortar: [0.345, 0.325, 0.285], jitter: 0.075, hue: 0.035, header: 0 },   // Dillon and Alumni, the halls since the 1980s, Law School: buff, tan and salmon, cream to salmon, one brick in ten brown and one in twelve nearly black, strewn singly (their pages at tour.nd.edu, by eye); same mean as 'south', so the tints of halls.js hold
  stadium: { tint: [[0.42, 0.30, 0.165, 0.38], [0.49, 0.375, 0.23, 0.22], [0.33, 0.22, 0.125, 0.22], [0.20, 0.13, 0.08, 0.13], [0.24, 0.225, 0.20, 0.05]], mortar: [0.36, 0.325, 0.27], jitter: 0.13, hue: 0.07, header: 6 },
  cream: { tint: [[0.56, 0.44, 0.27, 0.6], [0.61, 0.50, 0.33, 0.25], [0.48, 0.36, 0.21, 0.15]], mortar: [0.50, 0.45, 0.36], jitter: 0.06, hue: 0.03, header: 0 },                                              // Crowley and the newer cream halls
  red: { tint: [[0.29, 0.105, 0.062, 0.5], [0.35, 0.14, 0.08, 0.25], [0.21, 0.075, 0.05, 0.25]], mortar: [0.42, 0.38, 0.32], jitter: 0.10, hue: 0.04, header: 0 },
};
// colour and blend of the older interface, turned into a mix
export function mixOf(color, blend = 0.6) {
  const k = (r, g, b, s) => [color[0] * r, color[1] * g, color[2] * b, s], b = blend, m = color.map((c) => Math.min(0.5, 0.30 + 0.25 * c));
  return { tint: [k(1, 1, 1, 1 - 0.70 * b), k(1.13, 1.12, 1.07, 0.27 * b), k(1.06, 0.89, 0.71, 0.25 * b), k(0.72, 0.58, 0.46, 0.10 * b), k(0.62, 0.62, 0.64, 0.08 * b)], mortar: [m[0], m[1] * 0.97, m[2] * 0.94], jitter: 0.07 + 0.06 * b, hue: 0.05, header: 0 };
}
export const STONE = { lime: [0.50, 0.455, 0.37], tooled: [0.48, 0.435, 0.355], rock: [0.46, 0.41, 0.325], conc: [0.40, 0.385, 0.345], sand: [0.31, 0.275, 0.22] };
const BLOCK = { lime: [0.95, 0.35, 0.4064], tooled: [0.80, 0.30, 0.4064], rock: [0.60, 0.42, 0], conc: [99, 0, 99], sand: [1.3, 0.3, 99] };

export function wallUniforms(sh, { mix = 'zahm', stone = null, block = BLOCK.lime, algae = 0 } = {}) {
  const m = typeof mix === 'string' ? MIXES[mix] : mix, u = sh.uniforms, P = [], mean = [0, 0, 0]; let s = 0; const tot = m.tint.reduce((a, t) => a + t[3], 0);
  for (let i = 0; i < 5; i++) { const t = m.tint[Math.min(i, m.tint.length - 1)]; if (i < m.tint.length) { s += t[3] / tot; for (let j = 0; j < 3; j++) mean[j] += t[j] * t[3] / tot; } P.push(new THREE.Vector4(t[0], t[1], t[2], i >= m.tint.length - 1 ? 2 : s)); }
  u.uWlC = WALLS.c; u.uWlN = WALLS.n; u.uWlSun = WALLS.sun; u.uWlP = { value: P }; u.uWlMean = { value: new THREE.Vector3(...mean) }; u.uWlMo = { value: new THREE.Vector3(...m.mortar) }; u.uWlV = { value: new THREE.Vector4(m.jitter, m.hue, m.header, m.tile === 'buff' ? 1 : 0) };
  u.uWlS = { value: new THREE.Vector3(...(stone || STONE.lime)) }; u.uWlJ = { value: new THREE.Vector4(...(m.tile === 'buff' ? [0.076, 0.25, 0.955, 0.985] : [0.057, 0.142, 0.985, 0.926])) }; u.uWlA = { value: algae }; u.uWlB = { value: new THREE.Vector3(...block) };
  sh.fragmentShader = LAYERS.map((n) => `#define LY_${n} ${WALLS.at[n] ?? 0}.0\n`).join('') + `#define WL_STEPS ${WALLS.steps}\n${WALLS.lite && !/#define MAS_LITE/.test(sh.fragmentShader) ? '#define MAS_LITE\n' : ''}` + sh.fragmentShader;
}
export const brickUniforms = (sh, c, v) => wallUniforms(sh, { mix: typeof c === 'string' ? c : mixOf(c, v) });
export const NB_NORMAL = 'vec3((nbN.xy * 2.0 - 1.0), 0.0)';
// joint shadows on the sun, occlusion on the sky; on its soft part only half, the measured colour of the wall holds its dark joints already
export const wallLight = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse *= wlSun; reflectedLight.directSpecular *= wlSun; reflectedLight.indirectDiffuse *= 0.5 + 0.5 * wlAO; reflectedLight.indirectSpecular *= wlAO;'); };

const NOISE = `
#ifndef MAS_NOISE
#define MAS_NOISE
      float mH(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float mN(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(mH(i), mH(i + vec2(1.0, 0.0)), f.x), mix(mH(i + vec2(0.0, 1.0)), mH(i + 1.0), f.x), f.y); }
#endif
#ifndef MAS_NF
#define MAS_NF
      float mF(vec2 p, float w) { return w > 0.8 ? 0.5 : mix(mN(p), 0.5, smoothstep(0.3, 0.8, w)); }   // noise that goes even once a grain is smaller than a pixel (w: grains per pixel)
#endif`;
const uv4 = 'vec2(0.853333, 0.8128)';

export const BRICK_GLSL = NOISE + `
      uniform sampler2DArray uWlC, uWlN; uniform vec4 uWlP[5], uWlV; uniform vec3 uWlMean, uWlMo, uWlSun, uWlS, uWlB; uniform float uWlA; uniform vec4 uWlJ;
      vec2 wlStripe(vec2 x, vec2 w) { return floor(x + 0.5 * w) * w + min(fract(x + 0.5 * w), w); }   // how much joint lies below x
#define LY_B (uWlV.w > 0.5 ? LY_buff : LY_brick)
     
      float wlAO = 1.0, wlSun = 1.0, wlR = 0.9, wlMask = 1.0, wlNear = -1.0, wlKind = 0.0; vec2 wlDx, wlDy; vec3 wlV = vec3(0.0, 0.0, 1.0), wlL = vec3(0.0, 0.0, 1.0); mat3 wlT = mat3(1.0);
      // the wall's own axes, found from how m (metres along and up) runs over the surface
      void wlFrame(vec3 P, vec3 N, vec2 m) {
        vec3 px = dFdx(P), py = dFdy(P); vec2 mx = dFdx(m), my = dFdy(m); wlDx = mx; wlDy = my; float s = sign(mx.x * my.y - mx.y * my.x);
        vec3 T = (px * my.y - py * mx.y) * s; T -= N * dot(T, N); T = dot(T, T) > 1e-20 ? normalize(T) : normalize(vec3(N.z, 1e-4, -N.x)); vec3 B = normalize((py * mx.x - px * my.x) * s + 1e-9); B = normalize(B - T * dot(B, T) - N * dot(B, N));
        wlT = mat3(T, B, N); vec3 v = cameraPosition - P; float d = length(v); wlV = (v / d) * wlT; wlL = uWlSun * wlT; wlNear = 1.0 - smoothstep(5.0, 11.0, d);
      }
      vec3 wlNormal(vec3 nt) { vec2 q = nt.xy * 2.0 - 1.0; return normalize((viewMatrix * vec4(wlT * vec3(q, sqrt(max(0.05, 1.0 - dot(q, q)))), 0.0)).xyz); }

      // --- brick: which one lies at m, and where to find it in the tile. fl = -1 when it is turned end for end
      vec2 wlBrickAt(vec2 m, vec2 id0, out vec2 id, out float fl) {
        float row = floor(m.y / 0.0677333), hd = uWlV.z > 0.5 && mod(row, uWlV.z) < 0.5 ? 1.0 : 0.0, w = hd > 0.5 ? 0.1066667 : 0.2133333;
        float qx = m.x / w + (hd > 0.5 ? 0.5 : 0.5 * mod(row, 2.0)), cx = floor(qx);
        id = mod(vec2(cx, row) + id0, 1009.0); float h = mH(id + 17.7), h2 = fract(h * 97.3), i = mod(id.x * 7.0 + id.y * 11.0 + floor(h * 5.99), hd > 0.5 ? 24.0 : 36.0), nc = hd > 0.5 ? 8.0 : 4.0;
        fl = h2 < 0.5 ? -1.0 : 1.0; vec2 f = vec2(qx - cx, m.y / 0.0677333 - row); if (fl < 0.0) f.x = 1.0 - f.x;
        return vec2((mod(i, nc) + f.x) / nc, (floor(i / nc) + hd * 9.0 + f.y) / 12.0);
      }
      // --- blocks: b.z > 0 even courses of that height, 0 = courses of 12, 8 and 16 inches by turns. Returns lower left and upper right corner
      vec4 wlBlockAt(vec2 m, vec2 id0, out vec2 id) {
        float y0, y1, row; if (uWlB.z > 0.0) { row = floor(m.y / uWlB.z); y0 = row * uWlB.z; y1 = y0 + uWlB.z; }
        else { float p = floor(m.y / 0.9144), f = m.y - p * 0.9144; row = p * 3.0; y0 = p * 0.9144; if (f < 0.3048) y1 = y0 + 0.3048; else if (f < 0.508) { row += 1.0; y1 = y0 + 0.508; y0 += 0.3048; } else { row += 2.0; y1 = y0 + 0.9144; y0 += 0.508; } }
        float w = uWlB.x, r = mod(row + id0.y, 997.0), x = m.x / w + 0.5 * mod(row, 2.0) + mH(vec2(r, 3.1)) * 0.2, i = floor(x), a = i + (mH(vec2(i, r)) - 0.5) * uWlB.y, b = i + 1.0 + (mH(vec2(i + 1.0, r)) - 0.5) * uWlB.y;
        if (x < a) { b = a; i -= 1.0; a = i + (mH(vec2(i, r)) - 0.5) * uWlB.y; } else if (x > b) { a = b; i += 1.0; b = i + 1.0 + (mH(vec2(i + 1.0, r)) - 0.5) * uWlB.y; }
        id = mod(vec2(i + id0.x, r), 997.0); return vec4(m.x + (a - x) * w, y0, m.x + (b - x) * w, y1);
      }
      vec3 wlRockUV(vec2 m, vec4 b, vec2 id, out vec2 k) { // k: tile units per metre
        float h = mH(id + 5.5), i = mod(id.x * 5.0 + id.y * 7.0 + floor(h * 4.99), 18.0), f = fract(h * 83.0) < 0.5 ? -1.0 : 1.0; vec2 s = b.zw - b.xy - 0.010, q = clamp((m - b.xy - 0.005) / s, 0.004, 0.996); if (f < 0.0) q.x = 1.0 - q.x;
        k = vec2(f, 1.0) / s / vec2(3.0, 6.0); return vec3((vec2(mod(i, 3.0), floor(i / 3.0)) + q) / vec2(3.0, 6.0), LY_rock);
      }
#if WL_STEPS > 0
      float wlH(vec2 m, vec2 id0, float lod) {
        vec2 id, k; float fl; if (wlKind < 0.5) return textureLod(uWlN, vec3(wlBrickAt(m, id0, id, fl), LY_B), lod).b;
        vec4 b = wlBlockAt(m, id0, id); vec2 e = min(m - b.xy, b.zw - m); return min(e.x, e.y) < 0.005 ? 0.12 : textureLod(uWlN, wlRockUV(m, b, id, k), lod).b;
      }
#endif
      // slide m to where the eye meets the relief, then look from there to the sun
      vec2 wlRelief(vec2 m, vec2 id0, float depth, vec2 px) {
#if WL_STEPS > 0
        if (wlNear > 0.0 && wlV.z > 0.02) {
          float lod = max(0.0, log2(max(length(px), 1e-6) * 1024.0 / (wlKind < 0.5 ? 0.85 : 1.8))), n = float(WL_STEPS), pr = 0.0, h = 1.0; vec2 s = -wlV.xy / max(wlV.z, 0.22) * depth * wlNear, a = m; float t = 0.0;
          for (int i = 0; i < WL_STEPS; i++) { h = 1.0 - wlH(m + s * t, id0, lod); if (h <= t) break; pr = h - t; t += 1.0 / n; }
          float o = t - h, q = pr + o; if (o > 0.0 && q > 1e-4) t -= o / q / n; t = clamp(t, 0.0, 1.0); a = m + s * t;
          if (wlL.z > 0.0) { float h0 = wlH(a, id0, lod), oc = 0.0; vec2 l = wlL.xy / max(wlL.z, 0.12) * depth; for (int i = 1; i <= WL_STEPS - 2; i++) { float r = float(i) / (n - 1.0); r *= r; oc = max(oc, wlH(a + l * r, id0, lod) - h0 - r - 0.03); } wlSun = mix(1.0, 1.0 - smoothstep(0.0, 0.20, oc) * 0.92, wlNear); }
          return a;
        }
#endif
        return m;
      }

      // which brick of the mix lies here: strewn one by one, now and then two alike side by side
      float wlPick(vec2 id) {
#ifndef MAS_LITE
        vec2 q = vec2(floor((id.x + floor(mH(vec2(id.y, 5.3)) * 2.0)) * 0.5), id.y); if (mH(q + 43.7) < 0.12 * (1.0 - uWlV.w)) return mH(q + 11.9);
#endif
        return mH(id + 3.1);
      }
#ifndef MAS_LITE
      // the mix as one pixel sees it from further off: up to three courses by two bricks, each counted by the share of the pixel it fills. Dark and pale ones stay to be seen where the joints are gone.
      // Exact shares cost no more than loose samples and do not sparkle when one walks; from about 50 m on the pixel is taken a little wider, which calms the rest
      vec3 wlMix(vec2 m, vec2 id0, vec2 dx, vec2 dy) {
        vec3 s = vec3(0.0); float z = (mN(m * 0.31 + id0) - 0.5) * (0.18 - 0.08 * uWlV.w); vec2 f = (abs(dx) + abs(dy)) / vec2(0.2133333, 0.0677333); f *= 1.0 + 0.3 * smoothstep(0.6, 1.2, max(f.x, f.y)); f = clamp(f, vec2(0.02), vec2(1.0, 2.0));
        float y0 = m.y / 0.0677333 - 0.5 * f.y;
        for (int i = 0; i < 6; i++) {
          float row = floor(y0) + float(i / 2), hd = uWlV.z > 0.5 && mod(row, uWlV.z) < 0.5 ? 1.0 : 0.0, wx = min(f.x * (1.0 + hd), 1.0), x0 = m.x / 0.2133333 * (1.0 + hd) + (hd > 0.5 ? 0.5 : 0.5 * mod(row, 2.0)) - 0.5 * wx, c = floor(x0) + float(i - i / 2 * 2);
          float a = max(0.0, min(y0 + f.y, row + 1.0) - max(y0, row)) / f.y * max(0.0, min(x0 + wx, c + 1.0) - max(x0, c)) / wx; if (a <= 0.0) continue;
          vec2 id = mod(vec2(c, row) + id0, 1009.0); float h = wlPick(id); h = clamp(h + z * h * (1.0 - h) * 2.0, 0.0, 1.0);
          s += (h < uWlP[0].w ? uWlP[0].rgb : h < uWlP[1].w ? uWlP[1].rgb : h < uWlP[2].w ? uWlP[2].rgb : h < uWlP[3].w ? uWlP[3].rgb : uWlP[4].rgb) * (1.0 + (mH(id + 71.3) - 0.5) * 2.0 * uWlV.x) * a; }
        return s;
      }
#endif
      vec3 nbAlbedo(vec2 m, vec2 id0, out vec3 nt) {
        vec2 dx = wlNear < -0.5 ? dFdx(m) : wlDx, dy = wlNear < -0.5 ? dFdy(m) : wlDy, k = 1.0 / ${uv4}; float px = max(length(vec2(dx.y, dy.y)) / 0.0677, length(vec2(dx.x, dy.x)) / 0.16);
        wlKind = 0.0; wlNear *= wlNear > 0.0 ? 1.0 - smoothstep(0.07, 0.18, px) : 1.0; m = wlRelief(m, id0, 0.010, vec2(length(dx), length(dy)));
        vec2 id; float fl; vec3 uv = vec3(wlBrickAt(m, id0, id, fl), LY_B); vec2 kf = k * vec2(fl, 1.0);
        vec4 d = textureGrad(uWlC, uv, dx * kf, dy * kf), n = textureGrad(uWlN, uv, dx * kf, dy * kf); if (fl < 0.0) n.x = 1.0 - n.x;
        // Farther off the joints are drawn as what they are, two crossing sets of stripes, each averaged exactly over the width of a pixel: the mip chain alone lets one-pixel joints sparkle.
        float row = floor(m.y / 0.0677333), cw = uWlV.z > 0.5 && mod(row, uWlV.z) < 0.5 ? 0.1066667 : 0.2133333, far = smoothstep(0.075, 0.20, px); vec2 cp = vec2(m.x / cw + (cw < 0.2 ? 0.5 : 0.5 * mod(row, 2.0)), m.y / 0.0677333), jw = vec2(uWlJ.x * 0.2133333 / cw, uWlJ.y), pw = (abs(dx) + abs(dy)) / vec2(cw, 0.0677333) * vec2(2.3, 2.0) + vec2(0.02, 0.07);
        vec2 cv = clamp((wlStripe(cp + 0.5 * pw, jw) - wlStripe(cp - 0.5 * pw, jw)) / pw, 0.0, 1.0); if (far > 0.0) d.a = mix(d.a, uWlJ.z * (1.0 - cv.y) * (1.0 - mix(cv.x, jw.x, smoothstep(0.26, 0.72, pw.y))), far);
        vec2 ce = 0.5 - abs(fract(cp) - 0.5); float own = mix(1.0, clamp(min(ce.x / pw.x, ce.y / pw.y) * 1.6, 0.0, 1.0), far), lost = far * 0.8;   // a brick's own colour gives way to the mean where the next one shares the pixel
        d.rgb = mix(d.rgb, vec3(0.42), lost * 0.5); n.xy = mix(n.xy, vec2(0.5), lost); n.a = mix(n.a, uWlJ.w, lost);
        nt = vec3(n.xy, d.a); wlMask = d.a; wlSun *= 1.0 - 0.05 * (1.0 - max(wlNear, 0.0));   // far away the joint shadows are only a little less light
        wlAO = n.a; wlR = mix(0.97, 0.90 - 0.10 * d.g, d.a); wlR = min(1.0, sqrt(wlR * wlR + 0.09 * lost));   // relief too fine to see goes into the roughness
        float near = 1.0 - smoothstep(0.40 + 0.35 * uWlV.w, 1.1 + 0.7 * uWlV.w, px); own = mix(own, 1.0, 0.45 * uWlV.w); vec3 tint = uWlMean; float soft = 1.0;
#ifndef MAS_LITE
        if (px > 0.12) { soft = smoothstep(1.2, 4.0, px); tint = mix(wlMix(m, id0, dx, dy), uWlMean, smoothstep(3.0, 7.0, px)); }
#endif
        if (px > 0.12 && soft > 0.0) { // what the eye still sees of single bricks from afar: soft patches never finer than a few pixels
          float L = max(0.0, log2(px) + 1.2 - 0.5 * uWlV.w), s = exp2(floor(L)); vec2 q = m / (uWlV.w > 0.5 ? vec2(0.19, 0.125) : vec2(0.20, 0.0903));   // hand-pressed bricks differ one by one: grains, not streaks along the courses
          float t0 = mix(mN(q / s), mN(q / s * 0.5 + 9.0), fract(L)) - 0.5, t1 = mix(mN(q / s * 0.5 + 40.0), mN(q / s * 0.25 + 49.0), fract(L)) - 0.5;
          tint *= 1.0 + smoothstep(0.12, 0.40, px) * (t0 * vec3(1.0, 1.03, 1.10) + t1 * vec3(0.7, 0.6, 0.35) * (1.0 - 0.6 * uWlV.w)) * (uWlV.x * 2.0 + 0.16) * mix(0.52, 1.35, uWlV.w) * soft; }
        if (near > 0.0) {
          float h = wlPick(id), v = mH(id + 71.3) - 0.5, u = mH(id.yx + 29.7) - 0.5, z = (mN(m * 0.31 + id0) - 0.5) * (0.18 - 0.08 * uWlV.w); h = clamp(h + z * h * (1.0 - h) * 2.0, 0.0, 1.0); // bricks came by the pallet: the mix drifts a little over the wall
          vec3 c = h < uWlP[0].w ? uWlP[0].rgb : h < uWlP[1].w ? uWlP[1].rgb : h < uWlP[2].w ? uWlP[2].rgb : h < uWlP[3].w ? uWlP[3].rgb : uWlP[4].rgb;
          c *= (1.0 + 2.0 * v * uWlV.x) * (1.0 + u * 2.0 * uWlV.y * vec3(1.0, 0.0, -1.4));
          vec2 f = m * vec2(9.0, 5.0) + id * 7.7; c *= 1.0 + (mN(f) - 0.5) * (0.12 + uWlV.x) * (1.0 - 0.6 * uWlV.w);             // fire marks across a face
          tint = mix(tint, c, near * own);
        }
        vec3 mo = uWlMo * (0.90 + 0.2 * mN(m * 1.7 + id0));
        if (uWlV.w > 0.5) { // hand-laid: faces a degree or two out of true; here and there the joints were raked out and filled again, paler and fuller
          nt.xy += (vec2(mH(id + 5.5), mH(id.yx + 61.3)) - 0.5) * 0.085 * max(wlNear, 0.0) * d.a;
          float pt = smoothstep(0.70, 0.74, mN(m * vec2(0.42, 0.60) + id0 * 0.37 + 70.0) + 0.10 * (mN(m * 3.1) - 0.5)); mo = mix(mo, vec3(0.33, 0.295, 0.235) * (0.9 + 0.2 * mN(m * 23.0)), pt * 0.62); nt.xy = mix(nt.xy, vec2(0.5), pt * (1.0 - d.a) * 0.7); wlAO = mix(wlAO, 1.0, pt * (1.0 - d.a) * 0.6); wlSun = mix(wlSun, 1.0, pt * (1.0 - d.a) * 0.6); }
#ifndef MAS_LITE
        float fine = 1.0 - smoothstep(0.0004, 0.0011, max(length(dx), length(dy)));                 // sand grain, for a nose against the wall
        if (fine > 0.0) { vec3 q = vec3(m * 4.3, LY_lime); d.rgb *= mix(1.0, textureGrad(uWlC, q, dx * 4.3, dy * 4.3).g / 0.42, 0.9 * fine); nt.xy += (textureGrad(uWlN, q, dx * 4.3, dy * 4.3).xy - 0.5) * (0.22 + 0.30 * d.a) * fine; }
#endif
        return d.rgb / 0.42 * mix(mo, tint, d.a);
      }

      // kind 0.5 one smooth stone without joints (id0 names it), 1 smooth limestone, 2 tooled, 3 rock-faced, 4 concrete, 5 weathered sandstone with a rough face
      vec3 wlStone(float kind, vec2 m, vec2 id0, out vec3 nt) {
        vec2 dx = wlNear < -0.5 ? dFdx(m) : wlDx, dy = wlNear < -0.5 ? dFdy(m) : wlDy, id = vec2(0.0); float px = max(length(vec2(dx.x, dy.x)), length(vec2(dx.y, dy.y))); vec4 d, n; vec3 c = uWlS; wlKind = kind; bool rk = kind > 2.5 && kind < 3.5;
        if (kind > 3.5 && kind < 4.5) {
          vec2 lift = floor(m / vec2(1.2, 2.44) + 0.02), lo4 = vec2(mH(lift + id0 + 3.0), mH(lift + id0 + 9.0)); // every form panel shows its own piece of the scan: nothing comes back
          vec2 q = m / 2.6 + lo4 * 5.0; d = textureGrad(uWlC, vec3(q, LY_conc), dx / 2.6, dy / 2.6); n = textureGrad(uWlN, vec3(q, LY_conc), dx / 2.6, dy / 2.6);
          vec2 q2 = m * 1.31 + 0.4; q2 += lo4.yx * 3.0; vec3 f = textureGrad(uWlC, vec3(q2, LY_lime), dx * 1.31, dy * 1.31).rgb; vec2 fn = textureGrad(uWlN, vec3(q2, LY_lime), dx * 1.31, dy * 1.31).xy - 0.5;
          vec2 fe = abs(fract(m / vec2(1.2, 2.44) + 0.02 + 0.5) - 0.5) * vec2(1.2, 2.44); float fin = (1.0 - smoothstep(0.002, 0.004 + px, min(fe.x, fe.y))) * min(1.0, 0.006 / px);
          c *= (0.92 + 0.16 * mH(lift + id0)) * (0.84 + 0.20 * mN(m * 0.7 + id0) + 0.12 * mN(m * vec2(3.1, 0.9) + id0)) * (1.0 - 0.30 * fin); // panels cured apart, blotches, the fin where two forms met
          nt = vec3(n.xy + fn * 0.8, 1.0); wlR = d.a; wlAO = n.a; wlMask = 1.0; return c * d.rgb * f.rgb / 0.1764;
        }
        if (rk) m = wlRelief(m, id0, 0.055, vec2(length(dx), length(dy)));
        vec4 b; if (kind < 0.75) { id = id0; b = vec4(m - 50.0, m + 50.0); } else b = wlBlockAt(m, id0, id); vec2 sz = b.zw - b.xy, lo = m - b.xy, hi = b.zw - m, e2 = min(lo, hi); float e = min(e2.x, e2.y), j = rk ? 0.0050 : kind > 4.5 ? 0.0038 : 0.0028, aa = max(px, 0.0008);
        wlMask = mix(clamp((e - j) / aa + 0.5, 0.0, 1.0), 1.0 - 2.0 * j * (1.0 / sz.x + 1.0 / sz.y), smoothstep(j * 1.5, j * 6.0, px));
        float h = mH(id + 41.0), h2 = mH(id + 77.0); c *= (0.89 + 0.22 * h) * mix(vec3(1.0), vec3(1.05, 1.0, 0.90), (h2 - 0.4) * 1.2);
        if (rk) { vec2 k; vec3 uv = wlRockUV(m, b, id, k); d = textureGrad(uWlC, uv, dx * k, dy * k); n = textureGrad(uWlN, uv, dx * k, dy * k); if (k.x < 0.0) n.x = 1.0 - n.x; wlR = 0.94; }
        else {
          vec2 q = m + vec2(h, h2) * 7.0, k = vec2(1.0); d = textureGrad(uWlC, vec3(q, LY_lime), dx, dy); n = textureGrad(uWlN, vec3(q, LY_lime), dx, dy); wlR = d.a;
          vec2 s = step(hi, lo) * 2.0 - 1.0; vec2 ar = (1.0 - smoothstep(j, j + 0.004, e2)) * s * 0.32 * (1.0 - smoothstep(0.002, 0.006, px)); n.xy += ar;                  // eased arris
          c *= 0.95 + 0.10 * mN(m * vec2(1.3, 4.0) + h * 50.0);
          if (kind > 4.5) { // struck face inside a smooth margin
            vec2 rk2; vec3 ru = wlRockUV(m, b, id, rk2); float in2 = smoothstep(0.018, 0.040, e); vec4 rn = textureGrad(uWlN, ru, dx * rk2, dy * rk2); if (rk2.x < 0.0) rn.x = 1.0 - rn.x; n.xy += (rn.xy - 0.5) * 0.55 * in2; d.rgb *= mix(vec3(1.0), textureGrad(uWlC, ru, dx * rk2, dy * rk2).rgb / 0.42, 0.55 * in2); n.a *= mix(1.0, rn.a, 0.6 * in2);
          } else if (kind > 1.5) { // drove work: chisel cuts 6 mm apart inside a 28 mm smooth margin
            float in1 = smoothstep(0.026, 0.030, e), w = m.x + (mN(m * vec2(3.0, 9.0) + h * 30.0) - 0.5) * 0.0022 + 0.010 * (h - 0.5) * m.y, ph = w / 0.0063, bat = floor(m.y / 0.042 + 0.3 * mN(vec2(ph * 0.12, h * 9.0))), a = (0.55 + 0.7 * mH(vec2(floor(ph), bat))) * in1 * (1.0 - smoothstep(0.0009, 0.0021, px));
            float cy = fract(ph + 0.35 * mH(vec2(bat, h))); n.x += (cy < 0.72 ? -0.10 : 0.26) * a; c *= 1.0 - 0.10 * a * smoothstep(0.55, 0.80, cy) * step(cy, 0.95); c *= mix(1.0, 0.94, in1); wlAO *= 1.0 - 0.1 * in1; n.y += 0.05 * a * step(fract(m.y / 0.042), 0.1);
          }
        }
        wlAO *= mix(0.62, n.a, wlMask); wlR = mix(0.96, wlR, wlMask); nt = vec3(mix(vec2(0.5), n.xy, wlMask), wlMask);
        vec3 mo = (uWlS * 0.55 + 0.13) * (0.85 + 0.3 * mN(m * 60.0));
        return mix(mo, c * d.rgb / 0.42, wlMask);
      }

      // rain, soot, damp, moss. P: world position, N: world normal, gy: height over grade
      vec3 nbWeather(vec3 c, vec3 P, vec3 N, float gy) {
        vec2 w = vec2(dot(P.xz, vec2(-N.z, N.x)), P.y); float j = 1.0 - wlMask, q = wlNear < -0.5 ? length(fwidth(w)) : max(length(wlDx), length(wlDy));
        float b = mN(w * 0.27) * 0.6 + mN(w * 1.07 + 9.0) * 0.4, wx = w.x + 0.05 * mN(w * vec2(2.0, 0.8)), s = mN(vec2(wx * 3.7, w.y * 0.16)) * 0.55 + mF(vec2(wx * 11.3, w.y * 0.31), q * 11.3) * 0.45, area = smoothstep(0.35, 0.65, mN(w * vec2(0.21, 0.09) + 17.0));
        if (uWlV.w > 0.5) { // the old buff walls: slow stains one to three metres across, some zones pinker, some yellower, darker and greener towards the ground
          float z1 = mN(w * vec2(0.42, 0.55) + 31.0), z2 = mN(w * vec2(0.75, 0.60) + 57.0) * 0.62 + mN(w * vec2(2.3, 1.7) + 3.0) * 0.26 + mF(w * 7.0, q * 7.0) * 0.12, lo = 1.0 - smoothstep(0.2, 3.4, gy + (b - 0.5) * 2.2);
          c *= mix(vec3(1.0), z1 < 0.5 ? vec3(1.01, 0.96, 0.965) : vec3(1.01, 0.995, 0.92), smoothstep(0.08, 0.38, abs(z1 - 0.5)));
          c *= mix(vec3(1.0), vec3(0.70, 0.67, 0.62), smoothstep(0.50, 0.78, z2) * 0.40); c *= mix(vec3(1.0), vec3(0.75, 0.755, 0.64), lo * (0.35 + 0.50 * smoothstep(0.35, 0.65, z2)));
        }
        c *= 1.0 + (b - 0.5) * (0.24 - 0.10 * uWlV.w); c *= mix(vec3(1.0), vec3(0.80, 0.79, 0.77), smoothstep(0.54, 0.86, s) * area * (0.5 + 0.5 * uWlV.w));
        if (uWlV.w < 0.5) { // seen from across a quad: the masons' lifts, each from its own delivery of brick; slow drift over the front; rain that ran a long way down; stretches pointed anew
          float ly = w.y / 1.42 + 0.30 * (mN(vec2(w.x * 0.31, 3.0)) - 0.5), lf = floor(ly), lx = w.x / 17.0 + 7.0 * mH(vec2(lf, 5.0)), lz = floor(lx), se = smoothstep(0.0, 0.06 + q * 0.7, min(fract(ly), 1.0 - fract(ly)) * 1.42);
          c *= 1.0 + (mH(vec2(lf, lz)) - 0.5) * se * vec3(0.085, 0.100, 0.135); c *= 1.0 + (mN(w * vec2(0.115, 0.085) + 71.0) - 0.5) * vec3(0.15, 0.16, 0.19);
          float ru = smoothstep(0.60, 0.80, mN(vec2(wx * 1.15, w.y * 0.055 + 13.0)) * 0.6 + mF(vec2(wx * 6.1, w.y * 0.12), q * 6.1) * 0.4); c *= mix(vec3(1.0), vec3(0.91, 0.905, 0.895), ru);
          float rp = smoothstep(0.735, 0.755, mN(floor(w / vec2(0.43, 0.20)) * vec2(0.115, 0.085) + 23.0)); c = mix(c, c * 1.07 + 0.012, rp * 0.8); }
        float edge = 0.18 + 0.75 * b + 0.22 * mN(vec2(w.x * 2.3, 4.0)), damp = 1.0 - smoothstep(edge * 0.35, edge, gy); c *= mix(vec3(1.0), vec3(0.62, 0.59, 0.55), damp * 0.75); wlR *= 1.0 - 0.10 * damp;
#ifndef MAS_LITE
        c *= 1.0 - 0.20 * j * smoothstep(0.35, 0.75, mN(w * 0.9 + 3.0));                                                                       // dirt sits in the joints
        float sp = smoothstep(0.25, 0.85, mF(w * vec2(9.0, 5.0), q * 9.0) * 0.35 + mF(w * vec2(47.0, 39.0), q * 47.0) * 0.30 + mF(w * 131.0, q * 131.0) * 0.25 + 0.12 - gy * 1.5) * step(-0.5, gy); c = mix(c, c * 0.45 + vec3(0.045, 0.034, 0.022), sp * 0.60);                 // soil splashed up by the rain
        float tide = smoothstep(0.0, 0.10, gy - edge) * (1.0 - smoothstep(0.10, 0.75, gy - edge)), ef = tide * smoothstep(0.50, 0.75, mN(w * 1.3 + 31.0)) * (0.35 + 0.65 * mF(w * vec2(37.0, 29.0), q * 37.0)); c = mix(c, vec3(0.56, 0.54, 0.50), ef * 0.30);   // salts where the damp dries out
        float up = clamp(N.y, 0.0, 1.0), shade = clamp(smoothstep(0.0, 0.8, -N.z) + up * 0.8 + uWlA, 0.0, 1.0);
        if (shade > 0.0) { float g = mF(w * 5.3, q * 5.3) * 0.30 + mN(w * 1.4 + 5.0) * 0.38 + mF(w * 33.0, q * 33.0) * 0.20 + mF(w * 117.0, q * 117.0) * 0.12, mo = shade * smoothstep(0.50, 0.74, g + j * 0.13 + 0.24 - (0.30 - 0.22 * uWlA) * min(gy, 2.2) + up * (0.20 + 0.16 * uWlA));
          c = mix(c, mix(vec3(0.050, 0.066, 0.022), vec3(0.105, 0.115, 0.042), mF(w * 71.0, q * 71.0)) * (1.0 + 0.7 * uWlA) + c * 0.12, mo * 0.68); wlR = mix(wlR, 1.0, mo); c *= mix(vec3(1.0), vec3(0.86, 0.91, 0.80), shade * smoothstep(0.45, 0.8, b) * (1.0 - smoothstep(1.5, 5.0, gy))); }   // moss starts in the joints
#endif
        return c;
      }
      // run-off under a sill or string course. d: metres below its underside, x: metres along, x0, x1: its ends
      vec3 wlLedge(vec3 c, float d, float x, float x0, float x1) {
        if (d < 0.0 || x < x0 - 0.2 || x > x1 + 0.2) return c; float e = min(abs(x - x0), abs(x - x1)), in1 = smoothstep(x0 - 0.02, x0 + 0.03, x) * (1.0 - smoothstep(x1 - 0.03, x1 + 0.02, x));
        float r = mN(vec2(x * 13.0, d * 0.7 + x0)) * 0.6 + mN(vec2(x * 41.0, d * 1.3)) * 0.4, len = 0.35 + 1.3 * mN(vec2(x * 7.0, x1));
        c *= 1.0 - 0.50 * exp(-d / len) * exp(-e * e * 260.0) * (0.6 + 0.4 * r); return c * (1.0 - 0.34 * in1 * exp(-d / len * 1.2) * smoothstep(0.35, 0.7, r) - 0.16 * in1 * exp(-d * 14.0));
      }`;

const VARY = 'varying vec3 vNbP, vNbW; varying vec2 vWlM;';
const KIND = { brick: 0, lime: 1, tooled: 2, rock: 3, conc: 4, sand: 5 };
// Any wall material on a mesh whose uv is in metres / scale. world: courses follow world height. grade: ground height when it is known, else the terrain map.
// ledges: up to 4 [x0, x1, y] in metres of the same uv, stained below. top: height of the eaves or coping (soot below it)
export function wallSkin(mat, { kind = 'brick', algae = null, mix = 'zahm', color = null, block = null, scale = [1, 1], world = true, weather = true, grade = null, ledges = [], top = null, key = '' } = {}) {
  const K = KIND[kind] ?? 0, nl = Math.min(4, ledges.length); mat.roughness = 1; mat.metalness = 0;
  return patch(mat, ['wl', K, key, scale, world, weather, nl, top != null, grade != null, WALLS.steps, WALLS.lite, Object.keys(WALLS.at)].join(), (sh) => {
    wallUniforms(sh, { mix, algae: algae ?? (kind === 'sand' ? 0.5 : 0), stone: color && K ? color : STONE[kind], block: block || BLOCK[kind] || BLOCK.lime });
    Object.assign(sh.uniforms, { uTerr: G.terr, uTB: G.terrB, uWlG: { value: grade ?? 0 }, uWlTop: { value: top ?? 0 } }); if (nl) sh.uniforms.uWlE = { value: ledges.slice(0, 4).map((l) => new THREE.Vector3(...l)) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VARY).replace('#include <fog_vertex>', `#include <fog_vertex>
      { vec4 q = vec4(transformed, 1.0); vec3 n = objectNormal;
      #ifdef USE_INSTANCING
        q = instanceMatrix * q; n = mat3(instanceMatrix) * n;
      #endif
        vNbP = (modelMatrix * q).xyz; vNbW = normalize(mat3(modelMatrix) * n); vWlM = uv * vec2(${scale[0].toFixed(4)}, ${scale[1].toFixed(4)}); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + VARY + ` uniform float uWlG, uWlTop; ${nl ? `uniform vec3 uWlE[${nl}];` : ''}` + (/uniform sampler2D uTerr/.test(sh.fragmentShader) ? '' : ' uniform sampler2D uTerr; uniform vec4 uTB;') + BRICK_GLSL)
      .replace('#include <map_fragment>', `vec3 nbN; { vec3 wn = normalize(vNbW); if (!gl_FrontFacing) wn = -wn; vec2 nbM = vWlM; ${world ? 'if (abs(wn.y) < 0.5) nbM.y = vNbP.y;' : ''}
        wlFrame(vNbP, wn, nbM); vec2 nbI = ${world ? 'floor(wn.xz * 40.0 + 500.0)' : 'vec2(3.0)'};
        diffuseColor.rgb *= ${K ? `wlStone(${K}.0, nbM, nbI, nbN)` : 'nbAlbedo(nbM, nbI, nbN)'};
        float gy = ${grade == null ? 'vNbP.y - texture2D(uTerr, (vec2(vNbP.x, -vNbP.z) - uTB.xy) / uTB.zw).r' : 'vNbP.y - uWlG'};
        ${weather ? 'if (wn.y > -0.5) diffuseColor.rgb = nbWeather(diffuseColor.rgb, vNbP, wn, gy);' : ''}
        ${Array.from({ length: nl }, (_, i) => `if (abs(wn.y) < 0.5) diffuseColor.rgb = wlLedge(diffuseColor.rgb, uWlE[${i}].z - nbM.y, nbM.x, uWlE[${i}].x, uWlE[${i}].y);`).join('\n')}
        ${top == null ? '' : 'if (abs(wn.y) < 0.5) diffuseColor.rgb *= 1.0 - 0.30 * exp(-max(uWlTop - nbM.y, 0.0) * 1.9) * (0.35 + 0.65 * mN(vec2(nbM.x * 2.3, nbM.y * 0.4)));'} }`)
      .replace('#include <lights_physical_fragment>', 'roughnessFactor = wlR; metalnessFactor = 0.0;\n#include <lights_physical_fragment>')
      .replace('#include <normal_fragment_maps>', 'normal = wlNormal(nbN);');
    wallLight(sh);
  });
}
export const brickSkin = (mat, { color, blend = 0.6, scale = [1.6, 1.6], ...o }) => wallSkin(mat, { ...o, scale, kind: 'brick', mix: o.mix || mixOf(color, blend) });

// Old dressed stone that has its own map (the God Quad's sills, copings and plinths): green on whatever faces up, dark runs down the faces, damp and algae at grade.
export const stoneAge = (mat, amount = 1, key = '') => patch(mat, 'stoneage' + amount + key, (sh) => {
  sh.uniforms.uTerr = G.terr; sh.uniforms.uTB = G.terrB;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSaP, vSaN;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vSaP = (modelMatrix * vec4(transformed, 1.0)).xyz; vSaN = normalize(mat3(modelMatrix) * objectNormal);');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSaP, vSaN;' + (/uniform sampler2D uTerr/.test(sh.fragmentShader) ? '' : ' uniform sampler2D uTerr; uniform vec4 uTB;') + NOISE)
    .replace('#include <emissivemap_fragment>', `{ vec3 n = normalize(vSaN), P = vSaP; float gy = P.y - texture2D(uTerr, (vec2(P.x, -P.z) - uTB.xy) / uTB.zw).r, up = smoothstep(0.15, 0.75, n.y), x = abs(n.x) > abs(n.z) ? P.z : P.x, low = 1.0 - smoothstep(0.3, 2.6, gy);
        float r = mN(vec2(x * 9.0, P.y * 0.5)) * 0.6 + mN(vec2(x * 31.0, P.y * 1.1)) * 0.4, g = mN(vec2(x, P.y + P.z * 0.4) * 1.7) * 0.4 + mN(vec2(x, P.y + P.z * 0.7) * 7.3) * 0.35 + mN(vec2(x, P.y + P.z) * 41.0) * 0.25, side = 1.0 - up, north = smoothstep(-0.2, 0.9, -n.z);
        diffuseColor.rgb *= 1.0 - ${(0.30 * amount).toFixed(3)} * side * smoothstep(0.48, 0.80, r) * step(-0.6, n.y);
        float a = smoothstep(0.42, 0.72, g + up * 0.16 + north * 0.05 + low * 0.08) * (up * 0.75 + side * low * (0.25 + 0.35 * north) * smoothstep(0.3, 0.7, r)) * (1.0 - smoothstep(9.0, 30.0, gy) * 0.7);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.30 + mix(vec3(0.060, 0.066, 0.022), vec3(0.125, 0.128, 0.045), mN(vec2(x, P.y + P.z) * 90.0)), a * ${(0.85 * amount).toFixed(3)}); }
      #include <emissivemap_fragment>`);
});

// The grey-brown sandstone of the older halls' sills, string courses and plinths, for the baked models (stone.bin says which vertices, tools/godquad/stone.mjs).
// vRM.y: height inside the stone, 0 to 1. vColor: the hall's own stone colour.
export const sandSkin = (mat, key = '') => patch(mat, 'sandstone' + key + WALLS.lite, (sh) => {
  sh.uniforms.uTerr = G.terr; sh.uniforms.uTB = G.terrB; sh.uniforms.uWlC = WALLS.c; sh.uniforms.uWlN = WALLS.n;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSaP, vSaN;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vSaP = (modelMatrix * vec4(transformed, 1.0)).xyz; vSaN = normalize(mat3(modelMatrix) * objectNormal);');
  sh.fragmentShader = `#define SA_L ${WALLS.at.lime ?? 0}.0\n` + sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSaP, vSaN; vec3 saN; float saR = 0.95; uniform sampler2DArray uWlC, uWlN;' + (/uniform sampler2D uTerr/.test(sh.fragmentShader) ? '' : ' uniform sampler2D uTerr; uniform vec4 uTB;') + NOISE + `
      float saH(vec2 q) { mat2 r = mat2(0.80, 0.60, -0.60, 0.80); vec2 a = r * q, b = r * a; a += 0.035 * vec2(mN(q * 9.0), mN(q * 9.0 + 31.0)); return mN(a * vec2(8.0, 10.0)) * 0.62 + mN(b * 21.0 + 3.0) * 0.28 + mN(r * b * 49.0 + 7.0) * 0.10; }   // the struck face`)
    .replace('#include <color_fragment>', `{ vec3 n = normalize(vSaN), P = vSaP; if (!gl_FrontFacing) n = -n; vec2 h; float gy = P.y - texture2D(uTerr, (vec2(P.x, -P.z) - uTB.xy) / uTB.zw).r, v = clamp(vRM.y, 0.0, 1.0), up = smoothstep(0.12, 0.60, n.y), side = 1.0 - up;
        bool top = n.y > 0.8; if (abs(n.x) > abs(n.z)) h = vec2(0.0, 1.0); else h = vec2(1.0, 0.0); vec2 w = top ? (abs(n.x) > abs(n.z) ? P.zx : P.xz) : vec2(dot(P.xz, h), P.y); vec3 T = vec3(h.x, 0.0, h.y), B = cross(n, T); if (top ? dot(B.xz, h.yx) < 0.0 : B.y < 0.0) B = -B;
        vec3 a = texture(uWlC, vec3(w * 0.93, SA_L)).rgb / 0.42; vec4 m = texture(uWlN, vec3(w * 0.93, SA_L)); float px = max(length(dFdx(w)), length(dFdy(w))), low = 1.0 - smoothstep(0.9, 1.6, gy); vec2 g = (m.xy - 0.5) * 0.8;
        float H = vRM.x * 4.0, top1 = (1.0 - v) * H, tone = 1.0, face = 1.0; bool ash = H > 0.02; vec2 bj = vec2(0.0); float jo = 0.0;
        if (ash && !top && side > 0.5) { // coursed ashlar: courses fitted to the height of the plinth, joints broken from course to course, faces struck inside a margin
          float nc = max(1.0, floor(H / 0.42 + 0.5)), ch = H / nc, cy = v * nc, cr = min(floor(cy), nc - 1.0), bw = 0.92 + 0.36 * mH(vec2(cr, 7.0)), cx = w.x / bw + 0.5 * mod(cr, 2.0) + 0.2 * mH(vec2(cr, 3.0)), ci = floor(cx); vec2 b0 = vec2((cx - ci) * bw, (cy - cr) * ch), b1 = vec2(bw, ch) - b0, bm = min(b0, b1); float be = min(bm.x, bm.y), jh = 0.006;
          jo = 1.0 - smoothstep(jh, jh + max(px, 0.003), be); jo *= min(1.0, 2.0 * jh / max(px, 1e-4)); bj = (1.0 - smoothstep(jh, jh + 0.016, bm)) * (step(b1, b0) * 2.0 - 1.0) * 0.9 * (1.0 - smoothstep(0.005, 0.014, px)); face = smoothstep(0.025, 0.055, be); tone = 0.80 + 0.40 * mH(vec2(ci, cr + 11.0)); }
        float bed = mF(w * vec2(3.1, 5.0), px * 5.0) * 0.6 + mF(w * vec2(11.0, 17.0), px * 17.0) * 0.4, big = mN(w * 1.3 + 5.0);
        vec3 c = vColor * mix(vec3(1.0), a, 0.7) * (0.70 + 0.34 * big + 0.26 * bed) * tone; if (ash) c *= mix(vec3(1.0), vec3(0.95, 1.02, 1.05), 0.7 * (tone - 0.8) * 2.5);
#ifndef MAS_LITE
        float fine = 1.0 - smoothstep(0.004, 0.016, px); if (fine > 0.0) { float e = 0.004, s0 = saH(w); vec2 d = vec2(saH(w + vec2(e, 0.0)) - s0, saH(w + vec2(0.0, e)) - s0) / e; g -= d * 0.045 * fine * mix(0.35, ash ? 1.35 * face : 1.0, low * side); c *= 0.86 + 0.28 * s0; }
#endif
        g += bj; float jx = abs(fract(w.x / 1.55 + 0.31) - 0.5) * 1.55, j = ash ? 0.0 : low * (1.0 - smoothstep(0.004, 0.004 + max(px, 0.002), jx)) * min(1.0, 0.012 / max(px, 0.002)); c = mix(c, vColor * 1.5 + 0.06, j * 0.75); c *= 1.0 - 0.55 * jo;                                        // pointing between the plinth stones
        float s = mF(vec2(w.x * 9.0, w.y * 0.45), px * 9.0) * 0.55 + mF(vec2(w.x * 37.0, w.y * 1.1), px * 37.0) * 0.45, fl = mF(vec2(w.x * 90.0, w.y * 2.0), px * 90.0);
        c *= 1.0 - side * (0.26 * smoothstep(0.46, 0.80, s) + 0.10 * smoothstep(0.35, 0.8, fl) * (1.0 - smoothstep(0.002, 0.007, px)));                    // dark rain streaks
        float drip = side * low * (ash ? 1.0 - smoothstep(0.05, 0.6, top1) : smoothstep(0.30, 0.62, v)) * smoothstep(0.52, 0.80, mF(vec2(w.x * 27.0, w.y * 0.7), px * 27.0) * 0.6 + mF(vec2(w.x * 71.0, w.y * 1.5 + 4.0), px * 71.0) * 0.4) * smoothstep(0.35, 0.6, mN(vec2(w.x * 0.9, 3.0)));
        c = mix(c, vColor * 1.35 + 0.10, drip * 0.75);                                                                                                   // pale run-off under the bevel
        float ag = mN(w * 2.1 + 11.0) * 0.45 + mF(w * 9.0, px * 9.0) * 0.30 + mF(w * 47.0, px * 47.0) * 0.25, north = 0.75 + 0.25 * smoothstep(-0.3, 0.8, -n.z), wet = 1.0 - 0.75 * smoothstep(7.0, 26.0, gy);
        float al = smoothstep(0.30, 0.62, ag + 0.10) * up + side * smoothstep(0.46, 0.72, ag * 0.6 + s * 0.4 + 0.10 * low * v) * mix(0.30, 0.62, low); al *= north * wet; al *= step(-0.5, n.y);
        c = mix(c, c * 0.28 + mix(vec3(0.030, 0.040, 0.004), vec3(0.078, 0.086, 0.012), mF(w * 83.0, px * 83.0)), al * 0.85);
        diffuseColor.rgb *= c; saR = mix(0.92, 1.0, al); saN = normalize(n + (T * g.x + B * g.y) * 1.3); }`)
    .replace('#include <lights_physical_fragment>', 'roughnessFactor = saR; metalnessFactor = 0.0;\n#include <lights_physical_fragment>')
    .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(saN, 0.0)).xyz);');
});

// Arrises of the baked halls: the normal bends round every hard outer edge the geometry marks (aEg, src/godquad.js), never narrower than a pixel and gone where it would be finer;
// edges the bake has bevelled already (w) are only worn. kind: 0 painted wood and metal, 1 stone with chips knocked out, 2 brick, every course a little different. Needs vGP (basePatch)
export const edgeWear = (mat, kind, key = '') => patch(mat, 'edge' + kind + key, (sh) => {
  sh.vertexShader = 'attribute vec4 aEg; varying vec4 vEg;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vEg = aEg;');
  sh.fragmentShader = 'varying vec4 vEg;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `{ float px = max(length(dFdx(vGP)), length(dFdy(vGP))); vec3 gx = dFdx(vEg.xyz), gy = dFdy(vEg.xyz), ex = dFdx(vViewPosition), ey = dFdy(vViewPosition);
      if (px < 0.11 && vEg.x + vEg.y + vEg.z > 0.0) { vec3 q = mod(vGP, 512.0), ds = (1.0 - vEg.xyz) * 32.0; float fine = 1.0 - smoothstep(0.004, 0.012, px), r0 = ${['0.004', '0.015', '0.009'][kind]}, chip = 0.0, lim = r0;
        ${kind === 1 ? 'float c1 = qn(q * 13.0), c2 = qn(q * 43.0); chip = smoothstep(0.60, 0.70, c1 * 0.7 + c2 * 0.3) * fine; r0 *= mix(1.0, 0.65 + 0.7 * c1, fine); lim = r0 * (1.0 + 1.6 * c2);' : ''}
        ${kind === 2 ? 'float row = floor(q.y / 0.0677333), c1 = qh(vec3(row, floor(q.x * 1.3), floor(q.z * 1.3))), c2 = qn(q * 47.0); chip = step(0.72, c1) * smoothstep(0.42, 0.55, c2) * fine; r0 *= mix(1.0, 0.6 + 0.9 * c1, fine); lim = r0 * (1.0 + 2.0 * c2);' : ''}
        float r = max(r0, 1.3 * px), amp = min(1.0, 1.5 * r0 / r) * (1.0 - smoothstep(0.05, 0.11, px)), near = min(ds.x, min(ds.y, ds.z)); vec3 d = clamp(1.0 - ds / r, 0.0, 1.0) * amp; float w = max(d.x, max(d.y, d.z)), far = smoothstep(0.012, 0.04, px) * (1.0 - smoothstep(0.05, 0.11, px));
        vec3 q1 = cross(ey, normal), q2 = cross(normal, ex); float det = dot(ex, q1), dt = det < 0.0 ? -1.0 : 1.0; ${kind ? 'chip *= 1.0 - smoothstep(lim * 0.75, lim, near); vec3 facet = vec3(qn(q * 27.0 + 3.0), qn(q * 27.0 + 17.0), qn(q * 27.0 + 41.0)) - 0.5;' : ''}
        if (w > 0.0 && vEg.w < 0.5) { vec3 t = d * 0.707 / sqrt(1.0 - 0.5 * d * d), b = vec3(0.0);   // vEg grows towards the edge
          if (d.x > 0.0) b += normalize((q1 * gx.x + q2 * gy.x) * dt + 1e-12) * t.x; if (d.y > 0.0) b += normalize((q1 * gx.y + q2 * gy.y) * dt + 1e-12) * t.y; if (d.z > 0.0) b += normalize((q1 * gx.z + q2 * gy.z) * dt + 1e-12) * t.z;
          normal = normalize(normal - b); }
        ${kind ? 'normal = normalize(normal + mat3(viewMatrix) * facet * 0.85 * chip);' : ''}
        ${kind ? 'if (far > 0.0) { float s = clamp((qn(q * 1.1) * 0.65 + qn(q * 3.3 + 40.0) * 0.35 - 0.5) * 3.6, -1.0, 1.0); w *= 1.0 - far; diffuseColor.rgb *= 1.0 + far * (1.0 - smoothstep(0.3, 1.0, near / max(' + (kind === 1 ? '0.085' : '0.05') + ', 1.6 * px))) * min(1.0, 0.09 / px) * (s < 0.0 ? s * ' + (kind === 1 ? '0.62' : '0.42') + ' : s * 0.26); }' : ''}   // from afar: lengths of edge sooty, others bleached, so no line runs ruler straight
        diffuseColor.rgb *= (1.0 + w * ${['0.10', '0.26', '0.12'][kind]}) * ${kind ? '(1.0 + ' + (kind === 1 ? '0.34' : '0.26') + ' * chip)' : '1.0'};
      } }
      #include <emissivemap_fragment>`);
});

// Run-off on the brick under sills and string courses: thin sheets that darken what lies behind them. list: x, y, z of the middle of the top edge, heading of the wall, width, drop
export function rainStains(list, { near = 34, far = 75 } = {}) {
  const n = list.length / 6, g = new THREE.InstancedBufferGeometry(); g.instanceCount = n;
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -1, 0, 0.5, -1, 0, 0.5, 0, 0, -0.5, 0, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const b = new THREE.InstancedInterleavedBuffer(list, 6); g.setAttribute('aP', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('aS', new THREE.InterleavedBufferAttribute(b, 2, 4));
  const B = new THREE.Box3(); for (let i = 0; i < n; i++) B.expandByPoint(new THREE.Vector3(list[i * 6], list[i * 6 + 1], list[i * 6 + 2])); g.boundingBox = B; g.boundingSphere = B.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 6;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, toneMapped: false, uniforms: { uR: { value: new THREE.Vector2(near, far) }, uTerr: G.terr, uTB: G.terrB },
    vertexShader: `#include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec4 aP; attribute vec2 aS; uniform vec2 uR; varying vec4 vS; varying vec3 vP; varying float vF; flat varying vec2 vI;
      void main() { vec2 f = vec2(sin(aP.w), cos(aP.w)); vec3 p = aP.xyz + vec3(f.y, 0.0, -f.x) * position.x * aS.x + vec3(0.0, position.y * aS.y, 0.0) + vec3(f.x, 0.0, f.y) * 0.006;
        vF = 1.0 - smoothstep(uR.x, uR.y, distance(aP.xyz, cameraPosition)); if (vF <= 0.0) p = aP.xyz; vS = vec4(position.x * aS.x, -position.y * aS.y, aS); vP = p; vI = floor(vec2(aP.x + aP.z * 0.37, aP.y) * 7.0); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D uTerr; uniform vec4 uTB; varying vec4 vS; varying vec3 vP; varying float vF; flat varying vec2 vI;${NOISE}
      void main() {
        #include <logdepthbuf_fragment>
        float w = vS.z, D = vS.w, d = vS.y, e = 0.5 * w - abs(vS.x), gy = vP.y - texture2D(uTerr, (vec2(vP.x, -vP.z) - uTB.xy) / uTB.zw).r;
        float h1 = mH(vI + 3.0), h2 = mH(vI.yx + 11.0), h3 = mH(vI + 23.0), x = vS.x + h1 * 90.0, q = fwidth(vS.x), one = step(w, 3.4);                  // h: this sill's own dice
        float run = mix(smoothstep(0.42, 0.72, mN(vec2(x * 0.55, h2 * 40.0)) * 0.7 + mN(vec2(x * 0.17, 5.0)) * 0.3) * 1.3, h3 < 0.38 ? 0.10 : 0.35 + 1.1 * (h3 - 0.38), one);   // many sills stay clean; long string courses drip here and there
        float wx = x + 0.05 * (mN(vec2(x * 2.0, d * 1.3)) - 0.5), f = mix(2.2, 6.5, h1), r = mF(vec2(wx * f, d * 0.45), q * f) * 0.55 + mF(vec2(wx * f * 2.7, d * 0.9), q * f * 2.7) * 0.30 + mF(vec2(wx * f * 8.0, d * 2.2), q * f * 8.0) * 0.15;
        float len = D * (0.10 + 0.95 * pow(mN(vec2(wx * f * 0.8, 9.0 + h2 * 20.0)), 1.6)), a = exp(-d / len) * smoothstep(0.42, 0.74, r) * 0.50 + exp(-d * 18.0) * 0.16;
        // the drip ends of the sill carry most; seldom both alike
        float eL = 0.5 * w + vS.x, eR = 0.5 * w - vS.x, wob = 0.03 * mN(vec2(d * 3.0, h1 * 50.0)), side = one * (exp(-pow(max(eL - wob, 0.0) * 9.0, 1.5)) * smoothstep(0.15, 0.75, h1) * exp(-d / (D * (0.15 + 0.6 * h1))) + exp(-pow(max(eR - wob, 0.0) * 9.0, 1.5)) * smoothstep(0.15, 0.75, h2) * exp(-d / (D * (0.15 + 0.6 * h2))));
        a = a * run + side * (0.35 + 0.65 * r) * 0.62 * mix(1.0, step(0.38, h3) * 0.6 + 0.4, one);
        a *= smoothstep(0.0, 0.02 + 0.05 * (1.0 - one), e) * (1.0 - smoothstep(0.75, 1.0, d / D)) * vF; vec3 c = mix(vec3(0.60, 0.575, 0.55), vec3(0.62, 0.65, 0.43), smoothstep(0.48, 0.78, mN(vec2(x * 1.3, d * 1.1)) * 0.7 + h2 * 0.3 + 0.12 - gy * 0.04));
        gl_FragColor = vec4(mix(vec3(1.0), c, clamp(a * 1.35, 0.0, 1.0)), 1.0); }` });
  const me = new THREE.Mesh(g, m); me.name = 'rain'; me.renderOrder = 1; me.matrixAutoUpdate = false; return me;
}

// ---------------------------------------------------------------- test wall: 6 x 5 m per material, with a window, sill, lintel, water table and coping
const C = 0.0677333, HB = 0.1066667;
function quads() {
  const P = [], N = [], U = [];
  const q = (a, b, c, d, ua, ub, uc, ud) => { // counter-clockwise from outside
    const e = b.map((v, i) => v - a[i]), f = c.map((v, i) => v - a[i]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n);
    for (const [p, u] of [[a, ua], [b, ub], [c, uc], [a, ua], [c, uc], [d, ud]]) { P.push(...p); U.push(...u); N.push(n[0] / l, n[1] / l, n[2] / l); } };
  return {
    q, front: (x0, y0, x1, y1, z) => q([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [x0, y0], [x1, y0], [x1, y1], [x0, y1]),
    side: (x, y0, y1, z0, z1, u0, u1) => q([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], [u0, y0], [u1, y0], [u1, y1], [u0, y1]),                       // faces -x when z0 < z1
    // bar along x with a sloping top. z: back, zf: front
    bar(x0, x1, y0, y1, z, zf, drop = 0) { this.front(x0, y0, x1, y1 - drop, zf); const s = Math.hypot(drop, zf - z); q([x0, y1 - drop, zf], [x1, y1 - drop, zf], [x1, y1, z], [x0, y1, z], [x0, y1 - drop], [x1, y1 - drop], [x1, y1 - drop + s], [x0, y1 - drop + s]);
      q([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], [x1 + zf - z, y0], [x1 + zf - z + x1 - x0, y0], [x1 + zf - z + x1 - x0, y1], [x1 + zf - z, y1]);
      q([x0, y0, z], [x1, y0, z], [x1, y0, zf], [x0, y0, zf], [x0, y0 - zf + z], [x1, y0 - zf + z], [x1, y0], [x0, y0]);
      q([x0, y0, z], [x0, y0, zf], [x0, y1 - drop, zf], [x0, y1, z], [x0 - zf + z, y0], [x0, y0], [x0, y1 - drop], [x0 - zf + z, y1]); q([x1, y0, zf], [x1, y0, z], [x1, y1, z], [x1, y1 - drop, zf], [x1, y0], [x1 + zf - z, y0], [x1 + zf - z, y1], [x1, y1 - drop]); },
    geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g; },
  };
}
export function sampleWall({ kind = 'brick', mix = 'zahm', trim = 'lime', plinth = null, gy = 0 }) {
  const g = new THREE.Group(), W = 57 * HB, D = 4 * HB, y0 = 10 * C, y1 = 72 * C, wx0 = 23 * HB, wx1 = 34 * HB, wy0 = 22 * C, wy1 = 52 * C, rv = 2 * HB, add = (b, m) => { const o = new THREE.Mesh(b.geo(), m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const main = quads(); main.front(0, y0, wx0, y1, 0); main.front(wx1, y0, W, y1, 0); main.front(wx0, y0, wx1, wy0, 0); main.front(wx0, wy1, wx1, y1, 0);
  main.side(wx1, wy0, wy1, -rv, 0, wx1 + rv, wx1); main.side(wx0, wy0, wy1, 0, -rv, wx0, wx0 - rv); main.side(0, y0, y1, -D, 0, -D, 0); main.side(W, y0, y1, 0, -D, W, W + D);
  main.q([W, y0, -D], [0, y0, -D], [0, y1, -D], [W, y1, -D], [W + D, y0], [2 * W + D, y0], [2 * W + D, y1], [W + D, y1]);
  const o = { world: false, grade: gy }, ex = HB;
  add(main, wallSkin(new THREE.MeshStandardMaterial(), { ...o, kind, mix, top: y1, ledges: [[wx0 - ex, wx1 + ex, wy0 - 2 * C], [-0.02, W + 0.02, y0 + 0.0]], key: 'm' }));
  const t = quads(); t.bar(-0.03, W + 0.03, 0, 8 * C, -D - 0.03, 0.03); add(t, wallSkin(new THREE.MeshStandardMaterial(), { ...o, kind: plinth || (kind === 'rock' || kind === 'conc' ? kind : 'lime'), block: [1.2, 0.3, 8 * C], key: 'b' }));
  const s = quads(); s.bar(-0.07, W + 0.07, 8 * C, 10 * C, -D - 0.07, 0.075, 0.055); s.bar(wx0 - ex, wx1 + ex, wy0 - 2 * C, wy0 + 0.042, -rv, 0.05, 0.035); s.bar(wx0 - 2 * ex, wx1 + 2 * ex, wy1, wy1 + 4 * C, -rv, 0.012); s.bar(-0.05, W + 0.05, y1, y1 + 2 * C, -D - 0.05, 0.06, 0.03);
  add(s, wallSkin(new THREE.MeshStandardMaterial(), { ...o, kind: trim === 'sand' ? 'lime' : trim, color: trim === 'sand' ? STONE.sand : null, algae: trim === 'sand' ? 0.6 : 0, block: [1.55, 0.2, 9], key: 't' }));
  const f = quads(), cx = (wx0 + wx1) / 2, w = 0.055; for (const x of [wx0 + w / 2, cx, wx1 - w / 2]) f.bar(x - w / 2, x + w / 2, wy0, wy1, -rv, -rv + 0.06); for (const y of [wy0, (wy0 + wy1) / 2, wy1 - w]) f.bar(wx0, wx1, y, y + w, -rv, -rv + 0.055); f.bar(wx0 + 0.27, wx0 + 0.295, wy0, wy1, -rv, -rv + 0.035); f.bar(wx1 - 0.295, wx1 - 0.27, wy0, wy1, -rv, -rv + 0.035);
  add(f, new THREE.MeshStandardMaterial({ color: 0x3d3a34, roughness: 0.55 }));
  const p = quads(); p.front(wx0, wy0, wx1, wy1, -rv + 0.012); add(p, new THREE.MeshPhysicalMaterial({ color: 0x07090b, roughness: 0.04, envMapIntensity: 1.6 }));
  return g;
}
function figure() { // plain 1.8 m scale figure
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x2c3642, roughness: 0.85 }), k = new THREE.MeshStandardMaterial({ color: 0xa87a5c, roughness: 0.7 }), c = (r, l, x, y, z, q = m, t = 0) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 14), q); o.position.set(x, y, z); o.rotation.z = t; o.castShadow = o.receiveShadow = true; g.add(o); };
  c(0.075, 0.72, -0.1, 0.45, 0); c(0.075, 0.72, 0.1, 0.45, 0); c(0.16, 0.40, 0, 1.18, 0); c(0.05, 0.52, -0.245, 1.16, 0, m, -0.09); c(0.05, 0.52, 0.245, 1.16, 0, m, 0.09); c(0.055, 0.1, 0, 1.52, 0, k); c(0.095, 0.05, 0, 1.68, 0, k); return g;
}

export const SAMPLES = [{ mix: 'sorin' }, { mix: 'buff', trim: 'sand', plinth: 'sand' }, { mix: 'zahm' }, { mix: 'stadium' }, { kind: 'lime' }, { kind: 'tooled' }, { kind: 'rock' }, { kind: 'conc', trim: 'conc' }];
export async function build(ctx) {
  WALLS.sun.value.copy(ctx.sunDir);
  if (!ctx.stage) return null;                                   // on campus the facades call the functions above; nothing to add to the scene
  await loadWalls(ctx.renderer, '../assets/', ctx.lite, ctx.quality);
  const X = 0, Y = -120, h = ctx.TER.h(X, Y);
  SAMPLES.forEach((s, i) => { const x = X + (i % 4) * 8, y = Y - (i >> 2) * 40, gy = ctx.TER.h(x + 3, y), w = sampleWall({ ...s, gy }); w.position.set(x, gy, -y); const f = figure(); f.position.set(4.7, 0, 0.7); w.add(f); w.traverse((o) => { if (o.isMesh) installMaterial(o.material, null); }); ctx.scene.add(w); });
  return { update() {}, stats: () => ({ h }) };
}
