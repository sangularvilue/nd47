// Light that has bounced outdoors. tools/light traces, once and offline for our fixed sun, how much sky every spot sees and what the lawns, walks,
// sunlit walls and leaves around it throw back; the campus carries the answer as a volume of first-order spherical harmonics (five heights above the
// ground). It takes the place of the one environment light that used to be the same everywhere, and dims reflections where the sky is hidden.
import * as THREE from 'three';
import { TER } from './terrain.js';
import { CLOUDS } from './clouds.js';

const NL = 5, V4 = () => new THREE.Vector4(), V3 = () => new THREE.Vector3();
const blank = () => { const t = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1); t.needsUpdate = true; return t; };
// uGiA / uGiF: where a volume lies (x0, y0, cells per metre x, y in texture units); uGiW its usable part; uGiK: on, range of A, texture depth, there is a fine volume
export const GI = { lite: false, wanted: true, ready: false, u: { uGi: { value: blank() }, uGiA: { value: V4() }, uGiAw: { value: V4() }, uGiF: { value: V4() }, uGiFw: { value: V4() }, uGiK: { value: V4() }, uGiH: { value: new THREE.Vector2() }, uGiO: { value: [V3(), V3(), V3(), V3()] }, uCloudK: { value: V4() }, ...CLOUDS.u } };
export const setOutdoorLight = (k) => { GI.u.uGiK.value.x = GI.ready ? k : 0; };

// How bright the shade is round a plan point, against the open field: 1 in the open, about 0.3 under dense trees. For the eye's adaptation
export function localLight(x, y) {
  const e = GI.eye; if (!e) return 1; let s = 0, n = 0;
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const a = Math.floor((x - e.x0) / e.c) + i, b = Math.floor((y - e.y0) / e.c) + j; if (a < 0 || b < 0 || a >= e.nx || b >= e.ny) continue; s += e.d[b * e.nx + a]; n++; }
  return n ? s / n / e.open : 1;
}
async function pixels(url) {
  const b = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = document.createElement('canvas'); c.width = b.width; c.height = b.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); b.close(); return g.getImageData(0, 0, c.width, c.height).data;
}
// Call once the terrain is final. lite: the coarse volume only, brightness by direction and one tint per spot (two lookups instead of four)
export async function loadGI({ lite = false, dir = 'assets/gi/' } = {}) {
  GI.lite = lite; if (!GI.wanted) return;
  const j = await (await fetch(dir + 'gi.json')).json(), names = ['coarse', 'fine'].filter((n) => j.vol[n] && !(lite && n === 'fine' && j.vol.coarse)), px = await Promise.all(names.map((n) => pixels(dir + n + '.webp')));
  const W = Math.max(...names.map((n) => j.vol[n][2])), H = Math.max(...names.map((n) => j.vol[n][3])), per = lite ? 2 * NL : 3 * NL + 1, D = per * names.length + 1, a = new Uint8Array(W * H * D * 4), u = GI.u;
  const d = TER.t.d; let lo = 1e9, hi = -1e9; for (let i = 0; i < d.length; i++) { if (d[i] < lo) lo = d[i]; if (d[i] > hi) hi = d[i]; } const step = Math.max(0.05, (hi - lo) / 254);
  names.forEach((n, vi) => {
    const [x0, y0, nx, ny, c] = j.vol[n], P = px[vi], row = nx * NL, z0 = vi * per;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const h = (TER.h(x0 + (x + 0.5) * c, y0 + (y + 0.5) * c) - lo) / step, h1 = Math.floor(h), h2 = Math.round((h - h1) * 255), o = (y * W + x) * 4, L = W * H * 4;
      if (!lite) { const k = (z0 + 3 * NL) * L + o; a[k] = h1; a[k + 1] = h2; }
      for (let l = 0; l < NL; l++) for (let m = 0; m < 4; m++) {
        const s = ((y + m * ny) * row + x + l * nx) * 4;
        if (!lite) for (let q = 0; q < 3; q++) a[(z0 + q * NL + l) * L + o + m] = P[s + q];
        else if (m) { let v = 0, w = 0; const t = ((y * row) + x + l * nx) * 4; for (let q = 0; q < 3; q++) { const k = [0.3, 0.55, 0.15][q] * P[t + q] * P[t + q]; v += P[s + q] * k; w += k; } a[(z0 + l) * L + o + m] = w ? v / w : 128; }
        else { const r = P[s] ** 2, g = P[s + 1] ** 2, b = P[s + 2] ** 2, Y = 0.3 * r + 0.55 * g + 0.15 * b || 1, k = (z0 + NL + l) * L + o; a[(z0 + l) * L + o] = Math.sqrt(Y); a[k] = Math.min(255, 85 * r / Y); a[k + 1] = Math.min(255, 85 * b / Y); a[k + 2] = h1; a[k + 3] = h2; }
      }
    }
    const f = n === 'fine', at = f ? u.uGiF.value : u.uGiA.value, in_ = f ? u.uGiFw.value : u.uGiAw.value; at.set(x0, y0, 1 / (c * W), 1 / (c * H)); in_.set(x0 + nx * c / 2, y0 + ny * c / 2, nx * c / 2 - c, ny * c / 2 - c);
  });
  // the last slice: shadows of the clouds (tools/sky), 26 m a pixel, carried by the wind. In here because it costs no extra texture unit
  const sky = await createImageBitmap(await (await fetch(dir + 'clouds.webp')).blob(), { colorSpaceConversion: 'none' }).catch(() => null);
  if (sky && sky.width <= W && sky.height <= H) { const cv = document.createElement('canvas'); cv.width = sky.width; cv.height = sky.height; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(sky, 0, 0); const q = g.getImageData(0, 0, cv.width, cv.height).data, L = (D - 1) * W * H * 4, m = CLOUDS.map = { w: cv.width, h: cv.height, c: 26, d: new Float32Array(cv.width * cv.height) }; for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) { const v = q[(y * cv.width + x) * 4]; a[L + (y * W + x) * 4] = v; m.d[y * cv.width + x] = v / 255; } u.uCloudK.value.set(1 / (26 * W), 1 / (26 * H), cv.width, cv.height); }
  if (names[0] === 'coarse') { const [x0, y0, nx, ny, c] = j.vol.coarse, P = px[0], d = new Float32Array(nx * ny); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const s = (y * nx * NL + x + nx) * 4; d[y * nx + x] = (P[s + 1] / 255) ** 2 * j.scale; } GI.eye = { x0, y0, nx, ny, c, d, open: j.open[0][1] }; }
  const t = new THREE.Data3DTexture(a, W, H, D); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  u.uGi.value.dispose(); u.uGi.value = t; u.uGiK.value.set(1, j.scale, D, names.indexOf('fine') * per); u.uGiH.value.set(lo, step); j.open.forEach((v, i) => u.uGiO.value[i].fromArray(v));
  GI.coarse = names.includes('coarse'); GI.fine = names.includes('fine'); GI.ready = true; GI.bytes = a.length;
}

const PARS = () => `
  #define GI_NL ${NL}.0
  uniform sampler3D uGi; uniform vec4 uGiA, uGiAw, uGiF, uGiFw, uGiK; uniform vec2 uGiH; uniform vec3 uGiO[4];
  uniform vec4 uCloudK, uSlideA, uSlideB; // share of the direct sun the clouds let through at world point w
  float gCloud = 1.0, giUnder = 0.0; // giUnder: under a crown, where little light comes and none of it from above
  float cloudAt(vec2 w) { vec2 e = uCloudK.zw * 13.0, q = clamp(w + e, vec2(26.0), e * 2.0 - 26.0); return texture(uGi, vec3(q * uCloudK.xy, (uGiK.z - 0.5) / uGiK.z)).r; }
  float cloudSun(vec3 w) { if (uCloudK.x == 0.0) return 1.0; float s = cloudAt(w.xz - uSlideA.xy); if (uSlideB.w > 0.0) s = mix(s, cloudAt(w.xz - uSlideB.xy), uSlideB.w); return mix(1.0, 0.14 + 0.86 * s, uGiK.x); }
  // sample a volume at plan point p, height w above datum: c[0] = mean, c[1..3] = east, north, up, irradiance on a face n is c[0] + c[1..3].n
  void giVol(vec4 at, float z0, vec2 p, float w, out vec3 a, out vec3 bx, out vec3 by, out vec3 bz) {
    vec2 q = (p - at.xy) * at.zw; ${GI.lite ? `
    vec4 e = texture(uGi, vec3(q, (z0 + GI_NL + 0.5) / uGiK.z)); float h = max(w - uGiH.x - (e.b * 255.0 + e.a) * uGiH.y, 0.3), l = min(log2(h + 0.7) * 0.8791, GI_NL - 1.0) + 0.5;
    e = texture(uGi, vec3(q, (z0 + GI_NL + l) / uGiK.z)); vec4 s = texture(uGi, vec3(q, (z0 + l) / uGiK.z)); vec3 t = vec3(e.r * 3.0, 0.0, e.g * 3.0); t.g = max(0.0, (1.0 - 0.3 * t.r - 0.15 * t.b) / 0.55); t *= s.r * s.r * uGiK.y; s = s * 4.0 - 2.0;
    a = t; bx = t * s.g; by = t * s.b; bz = t * s.a; float up = smoothstep(23.0, 45.0, h);` : `
    vec2 e = texture(uGi, vec3(q, (z0 + 3.0 * GI_NL + 0.5) / uGiK.z)).rg; float h = max(w - uGiH.x - (e.x * 255.0 + e.y) * uGiH.y, 0.3), l = z0 + min(log2(h + 0.7) * 0.8791, GI_NL - 1.0) + 0.5;
    vec4 r = texture(uGi, vec3(q, l / uGiK.z)), g = texture(uGi, vec3(q, (l + GI_NL) / uGiK.z)), b = texture(uGi, vec3(q, (l + 2.0 * GI_NL) / uGiK.z));
    a = vec3(r.r, g.r, b.r); a *= a * uGiK.y; bx = a * (vec3(r.g, g.g, b.g) * 4.0 - 2.0); by = a * (vec3(r.b, g.b, b.b) * 4.0 - 2.0); bz = a * (vec3(r.a, g.a, b.a) * 4.0 - 2.0); float up = smoothstep(23.0, 45.0, h);`}
    a = mix(a, uGiO[0], up); bx = mix(bx, uGiO[1], up); by = mix(by, uGiO[2], up); bz = mix(bz, uGiO[3], up);
  }
  // E: skylight and bounced light on this face; open: how much of the open sky's light comes from the mirrored direction
  void giAt(vec3 wp, vec3 n, vec3 r, out vec3 E, out vec3 open) {
    vec3 s = wp + n * vec3(1.1, 0.25, 1.1); vec2 p = vec2(s.x, -s.z); vec3 a = uGiO[0], bx = uGiO[1], by = uGiO[2], bz = uGiO[3], a2, x2, y2, z2; float k = 0.0;
    ${GI.fine ? `{ vec2 f = uGiFw.zw - abs(p - uGiFw.xy); k = clamp(min(f.x, f.y) * 0.1, 0.0, 1.0); } if (k > 0.0) giVol(uGiF, uGiK.w, p, s.y, a, bx, by, bz);` : ''}
    ${GI.coarse ? `if (k < 1.0) { giVol(uGiA, 0.0, clamp(p, uGiAw.xy - uGiAw.zw, uGiAw.xy + uGiAw.zw), s.y, a2, x2, y2, z2); a = mix(a2, a, k); bx = mix(x2, bx, k); by = mix(y2, by, k); bz = mix(z2, bz, k); }` : `a = mix(uGiO[0], a, k); bx = mix(uGiO[1], bx, k); by = mix(uGiO[2], by, k); bz = mix(uGiO[3], bz, k);`}
    giUnder = (1.0 - smoothstep(0.55, 1.0, a.g / uGiO[0].g)) * (1.0 - smoothstep(0.15, 0.6, bz.g / max(a.g, 1e-4)));
    E = max(a * 0.3, a + bx * n.x - by * n.z + bz * n.y);
    E *= 1.0 + 0.6 * (1.0 - smoothstep(0.15, 0.5, a.g / uGiO[0].g)); // deep shade: light that sifts through real foliage and off leaves and stones, which solid crowns on a 1 m grid lose
    vec3 e0 = max(uGiO[0] * 0.25, uGiO[0] + uGiO[1] * r.x - uGiO[2] * r.z + uGiO[3] * r.y); open = clamp(max(a * 0.06, a + bx * r.x - by * r.z + bz * r.y) / e0, 0.0, 1.5);
  }`;
// The bake holds all the light of a sky with bright clouds; a camera set for the sun sees shade three to four stops down
const FILL = 0.68, SHEEN = 0.78;
// WALLS. FILL is right for a lawn under the sky; a wall lives on what lawns, walks and other walls throw at it, and measured on Walsh it lost twice: 0.56 stops to FILL and about as much
// to crowns and trunks, solid lumps in the 1 m grid of the bake, that stand in front of it. So a cream wall opposite a sunlit lawn lay 3.2 stops under its sunny side and 3.7 in the picture,
// and the aim is 2 to 2.5; at 2.25 and 1.55 six halls measured 5 m from the wall still lay 2.5 to 2.9 down, at 3.05 and 2.1 they lie 2.05 to 2.5 down. shut: factor for a wall behind trees, open: with the lawn in view; cool: how much of the light's own hue goes; slate: slopes of slate on top of that, by eye: their dull sheen of the sky is more than three's formula for rough surfaces gives, and the grade turns them navy
const WALLS = { shut: '3.05', open: '2.1', cool: '0.6', slate: '1.35' };
const USE = `#include <lights_fragment_maps>
  #if defined( RE_IndirectDiffuse )
  if (uGiK.x > 0.0) { vec3 giE, giO, giN = inverseTransformDirection(geometryNormal, viewMatrix), giR = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix);
    vec3 giP = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz; 
    #ifdef LEAFY
    giN = mix(giN, giN * 0.3 + vec3(0.0, 0.35, 0.0), leafShade); // a leaf in open shade takes the light of both its faces: what falls on its back comes through
    #endif
    giAt(giP, giN, giR, giE, giO); gCloud = cloudSun(giP); giE *= ${FILL} * (0.72 + 0.28 * gCloud); /* what the sunlit surroundings throw back goes with the sun */ irradiance *= 1.0 - uGiK.x;
    #if !defined(PERSON) && !defined(WALL) && !defined(LEAFY)
    giE *= mix(vec3(1.0), vec3(1.32, 1.10, 0.66), giUnder); // lawn, walk and bark under a crown lie in light that has gone through yellow leaves or come off them, not in the blue of the sky
    #endif
    #ifdef PERSON
    { // somebody in the shade of a tree stands a step from sunlit lawn and stone, finer than the 1 m grid holds: that light comes from below and from the side, and it is warm
      float have = dot(giE, vec3(0.2126, 0.7152, 0.0722)), k = 1.0 - smoothstep(0.55, 1.05, have / max(uGiO[0].g * ${FILL}, 1e-4)); giE += k * (0.42 * giE + have * (0.92 - 0.60 * giN.y) * vec3(1.16, 0.98, 0.70)); }
    #endif
    #ifdef WALL
    { // a wall or a slope of slates in open shade: see WALLS below. Where the sun strikes nothing changes
      float sunE = dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722)) / max(dot(material.diffuseColor, vec3(0.2126, 0.7152, 0.0722)), 0.02), have = giE.g / (uGiO[0].g * ${FILL}), k = (1.0 - smoothstep(0.02, 0.45, sunE)) * smoothstep(-0.6, 0.0, giN.y);
    #if WALL == 3
      k *= 1.0 - smoothstep(0.5, 0.9, giN.y); // steps and sills lie like a walk
    #endif
      vec3 giW = giE * mix(${WALLS.shut}, ${WALLS.open}, smoothstep(0.35, 0.95, have)); giE = mix(giE, mix(giW, dot(giW, vec3(0.2126, 0.7152, 0.0722)) * vec3(0.95, 1.0, 1.08), ${WALLS.cool}), k);
    #if WALL == 2
      giE *= mix(vec3(1.0), ${WALLS.slate} * vec3(1.05, 1.0, 0.94), k);
    #endif
    }
    #endif
    #if defined( RE_IndirectSpecular )
      iblIrradiance = mix(iblIrradiance, giE, uGiK.x); radiance *= mix(vec3(1.0), giO * ${SHEEN}, uGiK.x);
      #ifdef USE_CLEARCOAT
        clearcoatRadiance *= mix(vec3(1.0), giO * ${SHEEN}, uGiK.x);
      #endif
    #else
      irradiance += giE * uGiK.x;
    #endif
  }
  #endif`;
// after everything that adds sunlight (leaves glow through, skin scatters), right before the shares are summed
const SHADE = `
  #if defined( RE_Direct )
  reflectedLight.directDiffuse *= gCloud; reflectedLight.directSpecular *= gCloud;
  #endif
`;
// Called for every material as it compiles (src/materials.js), after its own patches
export const giKey = (m) => (GI.ready && !m.userData.indoor ? (GI.lite ? '|giL' : '|gi') : '');
export function giPatch(m, sh) {
  if (!GI.ready || m.userData.indoor) return;
  Object.assign(sh.uniforms, GI.u);
  const roof = /\brN_\b/.test(sh.fragmentShader); const stone = /\bdTone\b/.test(sh.fragmentShader) /* carved stone of the portals, extras/doors/materials.js */; if (roof || stone || /\b(wlAO|vRM|vSaP|vLsP)\b/.test(sh.fragmentShader)) sh.fragmentShader = `#define WALL ${roof ? 2 : stone ? 3 : 1}\n` + sh.fragmentShader;
  if (/pSkinK|cwSkinK|cwSk\b/.test(sh.fragmentShader)) sh.fragmentShader = '#define PERSON\n' + sh.fragmentShader;
  sh.fragmentShader = sh.fragmentShader.replace('#include <lights_pars_begin>', (s) => s + PARS()).replace('#include <lights_fragment_maps>', () => USE).replace(/(#include <aomap_fragment>)|(vec3 outgoingLight\s*=)/, (s) => SHADE + s);
}
