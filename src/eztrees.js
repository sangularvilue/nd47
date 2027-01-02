// Trees: species variants grown at load (src/treegen.js), drawn as
//   close  full wood + folded leaf sprays   ->  mid  simplified wood + a third of the sprays, enlarged  ->  far  octahedral impostors.
// Sprays shrink and grow continuously between the first two levels and the last step is a screen-door dissolve, so nothing pops.
// All levels share one lighting model: normals bent out from the crown centre, light through the leaves, depth inside the crown.
import { settle } from './baked.js';
import * as THREE from 'three';
import { buildNeedles, uReach, uOn, NEARNESS } from './needles.js';
import { patch, G } from './materials.js';
import { TER } from './terrain.js';
import { hash1, placeKey, pip } from './geo.js';
import { kerbs, conifer } from './skirts.js';
import { growAhead } from './treework.js';
import { VARIANTS, PHONE, BORROW, KEEP, GROW, CAST, growTree, grown } from './treegen.js';
import { release } from './memory.js';
import { LENS } from './instances.js';
import { groundUniforms, MAPS_GLSL, TERR_GLSL } from './ground.js';

// ---------------- species and October colour ----------------
// each ramp runs from summer green to fully turned; a tree sits somewhere along it and its outer leaves are further on than the inner ones
const RAMP = {
  maple: ['#55702f', '#7f7f36', '#a97c34', '#bd692e', '#bb5229', '#a83f27', '#8c3226'],
  mgold: ['#55702f', '#7c7f38', '#ab8c38', '#bd9338', '#b98138', '#a4683a'],
  red: ['#64772e', '#8f7a2e', '#b3652f', '#b8502f', '#a43c2f', '#8e322d'],
  oak: ['#526a30', '#6f7438', '#94753c', '#a5673a', '#9c5430', '#86432c'],
  tan: ['#6d7434', '#87783a', '#94713a', '#8f653a', '#7d5636'],
  elm: ['#5a7034', '#7a7438', '#957a36', '#a57832', '#a06c33', '#895a35'],
  linden: ['#56702f', '#76783a', '#967e38', '#aa7e34', '#a06f34'],
  sycamore: ['#62703a', '#7c7a3c', '#907c40', '#967440', '#865f3a'],
  locust: ['#6e7c3a', '#8f843a', '#a78638', '#b08336', '#a47536'],
  birch: ['#667a36', '#88803a', '#a5863a', '#ae843a', '#a07338'],
  pinoak: ['#5f6a34', '#80683a', '#8c5c3c', '#85483a', '#6d3a32'], arbor: ['#2e4025', '#364a29', '#40552f'],
  pine: ['#33492a', '#3c5433', '#47603c'], spruce: ['#2d4227', '#354d2d', '#405836'], hemlock: ['#33472c', '#425635', '#586c3e'], blue: ['#324441', '#3d4f4d', '#516562'], jmaple: ['#5d6638', '#7a6c3e', '#8f6440', '#8a4c3c'], purple: ['#4d2530', '#5c2a33', '#6a3036'],
  copper: ['#84583a', '#966840', '#a67846', '#ad8650'], weep: ['#273b24', '#2f4727', '#3b542e'], dark: ['#283926', '#304227', '#3e512d'], holly: ['#2f4a2c', '#3b5832', '#4c693a'],
};
// Living colours of maples, measured on photographs in sun (hue 38 to 60 degrees for the yellow ones): a leaf in October is as bright as paint, the brown comes only when it is dry
const PURE = { mgold: ['#5d7a26', '#8f942b', '#c9ae2a', '#e3b128', '#de9627', '#c97029'], maple: ['#5d7a28', '#97962c', '#d4a62b', '#dd832a', '#d15f2a', '#ba4128', '#93302a'], red: ['#6f8030', '#b98a2e', '#cf5a2c', '#cb4030', '#b32c2e', '#8f262c'],
  pinoak: ['#6b7430', '#8d7234', '#a5613a', '#a34a34', '#87392f', '#6b3228'], oak: ['#646e30', '#857036', '#97683a', '#985738', '#884730', '#6f3a28'], tan: ['#7a7c34', '#a08a3a', '#b08440', '#a87440', '#8f5f38'], elm: ['#647a30', '#94902f', '#c2a32f', '#cf9a2c', '#b87d30', '#9a6532'], linden: ['#5f7a2c', '#93952f', '#cbb035', '#d9aa30', '#b98230'],
  sycamore: ['#6b7a38', '#93903a', '#ab8c3a', '#a97838', '#8c5f36'], locust: ['#7f8f38', '#b3a634', '#dcb834', '#deaa2e', '#c08a32'], birch: ['#74883a', '#a9a238', '#d6b93a', '#d9ab33', '#b78436'] };
const MIX = [['maple', 27], ['red', 8], ['oak', 21], ['elm', 14], ['linden', 10], ['sycamore', 6], ['locust', 9], ['birch', 5]];
// named species from the God Quad list -> [shape, ramp, how far turned, spread, leaf size]
const SP = {
  woodoak: ['oak', 'oak', 0.3, 0.32], woodelm: ['elm', 'elm', 0.3, 0.3], woodsycamore: ['sycamore', 'sycamore', 0.3, 0.3], woodlinden: ['linden', 'linden', 0.26, 0.3], // in the woods round the lakes, greener and duller than on the lawns
  maple: ['maple', 'maple', 0.55, 0.3], youngmaple: ['youngmaple', 'maple', 0.55, 0.3], maplerow: ['maple', 'maple', 0.6, 0.18], redmaple: ['maple', 'red', 0.75, 0.15], oak: ['oak', 'oak', 0.45, 0.3], elm: ['elm', 'elm', 0.5, 0.25], sycamore: ['sycamore', 'sycamore', 0.45, 0.25],
  birch: ['birch', 'birch', 0.55, 0.3], beech: ['beech', 'elm', 0.6, 0.2], copperbeech: ['beech', 'copper', 0.5, 0.3, 0.86], weepconifer: ['weep', 'weep', 0.5, 0.3], darkevergreen: ['spruce', 'dark', 0.55, 0.2], multistem: ['multi', 'linden', 0.3, 0.2], darkmulti: ['multi', 'holly', 0.5, 0.3], honeylocust: ['locust', 'locust', 0.7, 0.2], tuliptree: ['linden', 'linden', 0.75, 0.2], horsechestnut: ['elm', 'oak', 0.75, 0.2], pear: ['linden', 'red', 0.7, 0.2], callery: ['linden', 'red', 0.12, 0.15], magnolia: ['multi', 'linden', 0.2, 0.15],
  hemlock: ['wood', 'hemlock', 0.5, 0.5], hemlocklow: ['wood', 'hemlock', 0.62, 0.5], weepbeech: ['elm', 'maple', 0.6, 0.2], purpleleaf: ['linden', 'purple', 0.5, 0.4], crabapple: ['multi', 'maple', 0.55, 0.3], redbud: ['multi', 'linden', 0.55, 0.3], jmaple: ['multi', 'jmaple', 0.55, 0.35, 0.76], bluespruce: ['bspruce', 'blue', 0.5, 0.5], spruce: ['spruce', 'spruce', 0.5, 0.5], pine: ['pine', 'pine', 0.5, 0.5], pinoak: ['pinoak', 'pinoak', 0.45, 0.3], arborvitae: ['arbor', 'arbor', 0.5, 0.5], arborrow: ['arbor', 'arbor', 0.55, 0.12], dawnredwood: ['spruce', 'sycamore', 0.5, 0.2],
};
const LIN = {}; for (const k in RAMP) LIN[k] = RAMP[k].map((h) => { const c = new THREE.Color(h), l = c.r * 0.21 + c.g * 0.72 + c.b * 0.07; return c.lerp(new THREE.Color(l, l, l), 0.2); });
const LINP = {}; for (const k in PURE) LINP[k] = PURE[k].map((h) => { const c = new THREE.Color(h), l = c.r * 0.21 + c.g * 0.72 + c.b * 0.07; return c.lerp(new THREE.Color(l, l, l), 0.2); });
const ramp = (k, t, out, pure) => { const a = (pure && LINP[k]) || LIN[k], x = Math.min(0.9999, Math.max(0, t)) * (a.length - 1), i = x | 0; return out.copy(a[i]).lerp(a[i + 1], x - i); };

// ---------------- textures ----------------
// Mips are built here: each one gets its alpha scaled until as many texels pass the cut-out test as at full size,
// so distant crowns neither thin out nor shimmer.
const CUT = 0.42;
export const spray = { map: null, litter: null, leaf: null };
const image = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
const OPEN = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);              // cells whose cut-out is done by CUTOUT and keeps the plain average
// a canvas that has been read holds its pixels until somebody collects it: on a phone that is long after they are needed
const drop = (c) => { c.width = c.height = 0; };
const DRAWN = [10]; // cells whose smaller sizes are not averaged but drawn anew (tools/foliage/needle_cells.py): averaged, needles run together into patches that look like leaves. Tried on spruce and hemlock too: there it only made holes
async function loadSprays(url, small) { // small: starts one step down
  const [im, fa] = await Promise.all([image(url), image(url.replace('sprays', 'sprays_far'))]), W = im.height, c = document.createElement('canvas'); c.width = im.width; c.height = W;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const s = g.getImageData(0, 0, im.width, W).data; drop(c);
  let cur = new Uint8ClampedArray(W * W * 4), w = W; for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const o = ((W - 1 - y) * W + x) * 4, a = (y * im.width + x) * 4; cur[o] = s[a]; cur[o + 1] = s[a + 1]; cur[o + 2] = s[a + 2]; cur[o + 3] = s[a + W * 4]; }
  const cell = (d, w, k, fn) => { const n = w / 4, x0 = (k % 4) * n, y0 = (k >> 2) * n; for (let y = y0; y < y0 + n; y++) for (let x = x0; x < x0 + n; x++) fn((y * w + x) * 4 + 3); };
  const cover = Array.from({ length: 16 }, (_, k) => { let n = 0; cell(cur, w, k, (i) => { if (cur[i] > CUT * 255) n++; }); return n / (w * w / 16); });
  const mips = [{ data: cur, width: w, height: w }];
  { c.width = fa.width; c.height = fa.height; } const g2 = c.getContext('2d', { willReadFrequently: true }); g2.drawImage(fa, 0, 0); const F = g2.getImageData(0, 0, fa.width, fa.height).data, fw = fa.width; drop(c);
  let raw = cur;
  while (w > 1) {
    const h = w >> 1, d = new Uint8ClampedArray(h * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { const a = (y * 2 * w + x * 2) * 4, b = a + 4, e = a + w * 4, f = e + 4, o = (y * h + x) * 4; for (let k = 0; k < 4; k++) d[o + k] = (raw[a + k] + raw[b + k] + raw[e + k] + raw[f + k] + 2) >> 2; }
    const n = h / 4; if (n >= 16 && n <= 256) DRAWN.forEach((k, i) => { const r = i * 256, x1 = 512 - 2 * n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = ((h - 1 - (k >> 2) * n - y) * h + (k % 4) * n + x) * 4, a = ((r + y) * fw + x1 + x) * 4; d[o] = F[a]; d[o + 1] = F[a + 1]; d[o + 2] = F[a + 2]; d[o + 3] = F[a + 2048]; } });
    raw = d; w = h; const out = d.slice();
    if (w >= 16) for (let k = 0; k < 16; k++) { if (OPEN.has(k)) continue; const hist = new Uint32Array(256); let n = 0; cell(d, w, k, (i) => { hist[d[i]]++; n++; }); let t = 255, acc = 0; while (t > 1 && acc + hist[t] < cover[k] * n) acc += hist[t--]; const f = Math.min(6, CUT * 255 / Math.max(4, t)); cell(d, w, k, (i) => { out[i] = d[i] * f; }); }
    else for (let i = 3; i < out.length; i += 4) if (((i >> 2) / w | 0) >= w / 4) out[i] = Math.min(255, d[i] * 1.7);
    mips.push({ data: out, width: w, height: w });
  }
  if (small) mips.shift(); const t = new THREE.DataTexture(mips[0].data, mips[0].width, mips[0].width); t.mipmaps = mips; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// colour | rank side by side -> one RGBA texture
async function loadLitter(url) {
  const im = await image(url), W = im.height, c = document.createElement('canvas'); c.width = W * 2; c.height = W; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const s = g.getImageData(0, 0, W * 2, W).data, d = new Uint8Array(W * W * 4); drop(c);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, a = (y * W * 2 + x) * 4; d[o] = s[a]; d[o + 1] = s[a + 1]; d[o + 2] = s[a + 2]; d[o + 3] = s[a + W * 4]; }
  const t = new THREE.DataTexture(d, W, W); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// ---------------- shaders ----------------
const U = { eye: { value: new THREE.Vector3() }, lod: { value: new THREE.Vector4(15, 34, 95, 112) }, sun: { value: new THREE.Vector3(0, 1, 0) }, near: { value: 12 } /* so far reaches the fine form of a trunk */,
  sharp: { get value() { return Math.max(0.7, LENS.share); } } };       // how much of the screen's lines is worked out: see SHARP
const share = (sh, extra) => { sh.uniforms.uEye = U.eye; sh.uniforms.uLod = U.lod; sh.uniforms.uSun = U.sun; sh.uniforms.uSharp = U.sharp; sh.uniforms.uTime = G.time; sh.uniforms.uWind = G.wind; Object.assign(sh.uniforms, extra); };
// The whole tree leans and sways as one field, so leaves stay on their twigs. p is in the tree's own frame.
const SWAY = `
  uniform float uTime; uniform vec2 uWind;
  vec3 sway(vec3 p, vec3 ip, float top) {
    float h = clamp(p.y / top, 0.0, 1.2), ph = uTime * 0.9 + ip.x * 0.045 + ip.z * 0.06, gust = 0.55 + 0.45 * sin(uTime * 0.23 + ip.x * 0.013 - ip.z * 0.017);
    float a = h * h * 0.0085 * top * gust, b = length(p.xz) / top;
    vec2 d = uWind * (0.5 + 0.7 * sin(ph) + 0.25 * sin(ph * 2.3 + 1.7)) * a;
    float limb = sin(uTime * 1.7 + p.x * 0.7 + ip.x) * sin(uTime * 1.27 + p.z * 0.8 + ip.z);
    return vec3(d.x, limb * b * 0.05 * gust * h * 3.0, d.y * 1.4) + vec3(limb, 0.0, -limb) * b * 0.04 * h * gust;
  }`;
// A cut-out that keeps what filtering has averaged: the threshold is a random number per spot of one or two pixels, fixed to the surface.
// A spray that is a third leaf stays a third leaf at any distance, with open gaps and a feathered edge, and never closes to one solid patch.
// When the governor works out fewer lines every pixel covers more. Which leaves stand, and which mip they are read from, goes by the full screen's pixel all the same:
// otherwise a third of the cells change size, and all their leaves places, at each step of the sharpness. Shadow maps have their own size and leave this out.
const SHARP = '\nuniform float uSharp;\n#define PIX uSharp\n';
const SPOT = `
  #ifndef PIX
  #define PIX 1.0
  #endif
  #ifndef FOLDK
  #define FOLDK 0.0
  #endif
  #ifdef SHELL
  #define FOOT (PIX * sqrt(length(dFdx(vMapUv)) * length(dFdy(vMapUv))))      // a leaf seen aslant close by stays whole
  #else
  #define FOOT (PIX * max(length(dFdx(vMapUv)), length(dFdy(vMapUv))))
  #endif
  #ifdef NEEDLES
  // Needles too thin for a pixel are drawn as fine strokes that run out from the foot of the spray, one pixel wide: never as patches the size of a leaf
  #define STROKE(s) stroke(vMapUv, FOOT, s)
  float stroke(vec2 uv, float foot, float s) { vec2 u = uv * 4.0, c = floor(u), q = u - c - vec2(0.5, -0.1); if (NEEDLES > 5.0) { c.x += 0.5 * step(0.0, q.x); q.x -= q.x < 0.0 ? -0.25 : 0.25; } float l = exp2(ceil(log2(max(foot * 4.0, 1e-5)))), r = length(q), a = floor(atan(q.x, q.y) * exp2(floor(log2(max(r / l, 1.0))))), k = floor(r / (l * NEEDLES) + fract(sin(a * 12.9898 + c.x * 7.1 + c.y * 3.7) * 43758.5453)); return fract(sin(dot(vec2(a, k) + c * 17.0, vec2(12.9898, 78.233)) + s) * 43758.5453); }
  #endif
  float spot(vec2 p) { float l = PIX * max(length(dFdx(p)), length(dFdy(p))), s = exp2(ceil(log2(max(l, 1e-7)))); vec2 c = floor(p / s); return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }`;
// From some way off a card shows its twig four times at half size, each copy turned another way: many small leaves for the same two triangles
const FOLD = `
  vec2 fold4(vec2 u, out vec2 turn, out float q1) { vec2 c = floor(u * 4.0), g = (u * 4.0 - c) * 2.0, q = min(floor(g), 1.0); q1 = q.x + 2.0 * q.y; vec2 h = fract(sin(vec2(dot(q + c * 3.0, vec2(12.9898, 78.233)), dot(q + c * 5.0, vec2(39.346, 11.135)))) * 43758.5453);
    turn = vec2(h.x < 0.5 ? -1.0 : 1.0, h.y < 0.35 ? -1.0 : 1.0); return (c + 0.012 + 0.976 * ((g - q - 0.5) * turn + 0.5)) * 0.25; }`;
const CUTOUT = `
  #ifdef NEEDLES
  #ifdef PINE
  { float px = FOOT * 2048.0; if (diffuseColor.a < mix(0.42, mix(0.12, 0.85, spot(vMapUv)), smoothstep(20.0, 64.0, px))) discard; }         // drawn needles are cut as they stand; only where they are finer than a pixel does chance decide
  #else
  { float px = FOOT * 2048.0; if (diffuseColor.a < mix(0.34, mix(0.04, 0.64, STROKE(0.0)), smoothstep(3.0, 26.0, px))) discard; }
  #endif
  #else
  { float px = FOOT * 2048.0 * (1.0 + FOLDK); if (diffuseColor.a < mix(${CUT}, mix(0.05, mix(0.68, 0.45, smoothstep(6.0, 24.0, px)), spot(vMapUv)), smoothstep(1.2, 4.0, px))) discard; }
  #endif
`;
const DITHER = 'float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }';
const CROWN = `
  uniform vec3 uSun; uniform vec4 uCrown;
  // how far light travels inside the crown to reach p, in crown radii (0 on the sunlit skin, 2 on the far side)
  float crownPath(vec3 p, vec3 c, vec3 r) { vec3 q = (p - c) / r, d = uSun / r; float a = dot(d, d), b = dot(q, d), k = dot(q, q) - 1.0; return clamp((-b + sqrt(max(b * b - a * min(k, 0.0), 0.0))) / a, 0.0, 60.0); }`;
// Light on a leaf: the lit side is a soft diffuse surface, the other side glows with what comes through, most of all looking into the sun.
export const LEAF_LIGHT = THREE.ShaderChunk.lights_physical_pars_fragment + `
  vec3 gLeafN, gTrans; float gAtt, gDeep = 0.25;      // also used by ambient.js: no uniforms of the trees in here
  void RE_Direct_Leaf( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
    float nl = dot( geometryNormal, directLight.direction ), cl = dot( gLeafN, directLight.direction ), into = pow( saturate( - dot( geometryViewDir, directLight.direction ) ), 5.0 );
    vec3 li = directLight.color * gAtt;
    float front = 0.55 * saturate( nl * 0.65 + 0.35 ) + 0.6 * saturate( cl ), back = 0.3 * saturate( 0.6 - nl * 0.4 ) + 0.6 * saturate( - cl );
    reflectedLight.directSpecular += li * saturate( cl ) * min( BRDF_GGX( directLight.direction, geometryViewDir, normalize( geometryNormal * 0.6 + gLeafN ), material ), vec3( 0.12 ) ) * min( 1.0, 2.2 * ( 1.0 - material.roughness ) );
    reflectedLight.directDiffuse += li * RECIPROCAL_PI * ( material.diffuseColor * front + gTrans * back * ( 1.0 + 0.35 * into ) );
  }
  #undef RE_Direct
  #define RE_Direct RE_Direct_Leaf
`;
// light scattered on through many leaves: reaches even where the shadow map says dark
const LEAF_END = `#include <lights_fragment_end>
  #ifndef SHAFT
  #define SHAFT 1.0
  #endif
  #define DEEP(floor_) (floor_ + (1.0 - floor_) * smoothstep(0.1, 0.75, vCr.z))
  #ifdef SHELL
  #define SPREAD 0.42
  #else
  #define SPREAD 1.0
  #endif
  #if NUM_DIR_LIGHTS > 0
    { // the inner leaves of a broadleaf are dark in the skin, but light that has gone through leaves is gold: against photographs of October crowns the shaded side was 2 to 3 stops too dark
      vec3 glow = gTrans * (uThin > 0.5 ? mix(clamp(pow(0.16 / (dot(gTrans, vec3(0.21, 0.72, 0.07)) + 0.01), 0.7), 1.0, 1.7), 1.0, vCr.x) : 1.0); glow = mix(glow, vec3(dot(glow, vec3(0.21, 0.72, 0.07))), 0.17);
      if (uThin > 0.5) { vec3 g1 = glow / max(max(glow.r, glow.g), 1e-4); glow *= pow(max(g1, vec3(0.03)), vec3(0.9, 0.9, 0.35) * (1.0 - 0.7 * vCr.x) * smoothstep(0.42, 0.8, g1.g)); }      // each leaf on the way takes its share again: through yellow leaves light turns to gold, through green ones it gets greener
      float into = pow(abs( saturate( - dot( geometryViewDir, directionalLights[ 0 ].direction ) )), 4.0 ); vec3 before = reflectedLight.directDiffuse; gDeep = 0.25 + 0.75 * smoothstep( 0.02, 0.35, into );
      reflectedLight.directDiffuse += directionalLights[ 0 ].color * RECIPROCAL_PI * gTrans * vCr.y * vCr.x * ( 0.32 + 0.35 * into ) * SPREAD;
      if (uThin < 0.5) reflectedLight.directDiffuse += directionalLights[ 0 ].color * RECIPROCAL_PI * material.diffuseColor * vCr.y * ( 0.065 + 0.18 * vCr.z * vCr.z );      // no conifer is black inside
      #ifdef BAKED
        #ifdef SHELL
        reflectedLight.directDiffuse += directionalLights[ 0 ].color * RECIPROCAL_PI * glow * vCr.y * ( 0.6 * ( 0.26 + 0.74 * vCr.z * vCr.z ) + 0.95 * vCr.x * vCr.x * into * ( 0.15 + 0.85 * vCr.z ) );      // light that came through other leaves has their colour and goes on the way the sun shines: against the sun the rim glows, the inside, with many leaves between, stays dark (photographs: median 80 to 95 of 255, a twentieth above 200)
        #else
        if (uThin > 0.5) reflectedLight.directDiffuse += directionalLights[ 0 ].color * RECIPROCAL_PI * mix( material.diffuseColor, gTrans, 0.5 ) * vCr.y * 0.36 * ( 0.6 + 0.4 * vCr.z );      // sunlight handed on from leaf to leaf
        #endif
      #endif
      // what comes through leaves is used up on the way in: against the sun a crown is dark between its boughs (gDeep). With the sun behind us, and in the shade of a hall (vCr.y = 0), it keeps its colour inside
      reflectedLight.directDiffuse = before + (reflectedLight.directDiffuse - before) * mix(1.0, uThin > 0.5 ? DEEP(0.36) : DEEP(0.2), vCr.y * gDeep) * SHAFT;
      #ifdef PINE
      // a pine is open: against the sun light comes in between its boughs from all sides, and most is missing low down
      reflectedLight.directDiffuse += directionalLights[ 0 ].color * RECIPROCAL_PI * material.diffuseColor * vCr.y * ( gDeep - 0.25 ) * PINE * ( 1.0 - 0.6 * vCr.z );
      #endif
    }
  #endif`;
export const LEAF_AO = `
  #ifndef NEEDLE_SKY
  #define NEEDLE_SKY 6.5
  #endif
  { float own = vCr.z; vec3 leaf = material.diffuseColor + 0.65 * gTrans;
  #ifdef GI_NL
    #ifdef SHELL
    own = mix(0.38, 1.05, own);
    #elif defined(BAKED)
    own = mix(0.34, 1.05, own * own);
    #else
    own = mix(1.0, own, 0.3); // the baked light already knows the crown
    #endif
    // Open shade beside a building: the baked light holds the crown's shade already, a second full helping made these crowns black. All that falls on a leaf's back comes through,
    // and dark leaves are lifted in their own colour (their skin mirrors the sky), or the film curve closes them like crevices
    own = mix(own, uThin > 0.5 ? 0.64 + 0.3 * own : 0.3 + 0.7 * own, leafShade); vec3 open = material.diffuseColor + gTrans + 0.012; leaf = mix(leaf, open * clamp(pow(0.17 / dot(open, vec3(0.21, 0.72, 0.07)), 1.35), 1.0, uThin > 0.5 ? 2.6 : 1.45), leafShade);
  #else
    own = mix(0.48, 1.0, own); // without baked light (phones): in the shade of a hall the sky still lights the lower crown
  #endif
  own *= mix(1.0, uThin > 0.5 ? DEEP(0.48) : DEEP(0.35), gDeep * (uThin < 0.5 ? 0.4 : 1.0) * (1.0 - leafShade)); reflectedLight.indirectDiffuse *= leaf / max( material.diffuseColor, vec3( 0.0126 ) ) * own; if (uThin < 0.5) reflectedLight.indirectDiffuse *= NEEDLE_SKY; /* conifers are dark green in the shade, never black (photographs against the sun: 0.045 to 0.07) */ reflectedLight.indirectSpecular *= own * 0.6; }`;
export const TRANS = 'gTrans = pow(diffuseColor.rgb, vec3(0.86)) * vec3(0.94, 0.94, 0.6);';

// Twig sprays with a baked normal and a number for every leaf: colour, tilt and light change from leaf to leaf, exactly at the leaf's edge.
const BAKED_MAP = `
        #ifdef PINE
        #define FINE -0.9
        #else
        #define FINE 0.4
        #endif
        #ifdef SHELL
        vec2 fUv = vMapUv, fT = vec2(1.0), fx = PIX * dFdx(vMapUv), fy = PIX * dFdy(vMapUv); float fQ = 0.0;
        gFold = step(0.04 + 0.86 * fract(vSd * 37.0) + 0.1 * spot(vMapUv + 0.21), smoothstep(10.0, 30.0, vViewPosition.z)); if (gFold > 0.5) { fUv = fold4(vMapUv, fT, fQ); fQ = 1.7 + fQ * 2.3; }
        vec4 lt = textureGrad(map, fUv, fx * 0.54 * (1.0 + gFold), fy * 0.54 * (1.0 + gFold)), ln = textureGrad(uNor, fUv, fx * 0.7 * (1.0 + gFold), fy * 0.7 * (1.0 + gFold)); ln.xy = (ln.xy - 0.5) * fT + 0.5; diffuseColor.a *= lt.a;
        #else
        float sb = log2(PIX); vec4 lt = texture2D(map, vMapUv, FINE + sb), ln = texture2D(uNor, vMapUv, 0.7 + sb); diffuseColor.a *= lt.a; const float fQ = 0.0;
        #endif
        vec3 faceN, eyeV = normalize(vViewPosition), bakedN; {
          vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vMapUv), s1 = dFdy(vMapUv); faceN = cross(q0, q1); float l = length(faceN); faceN = l > 1e-12 ? faceN / l : eyeV; if (dot(faceN, eyeV) < 0.0) faceN = -faceN;
          vec3 a = cross(q1, faceN), b = cross(faceN, q0), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float m = 1.0 / sqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); vec2 t = ln.xy * 2.0 - 1.0;
          bakedN = normalize((T * t.x + B * t.y) * m * sign(dot(cross(T, B), faceN) + 1e-9) + faceN * sqrt(max(1.0 - dot(t, t), 0.05))); }
        diffuseColor.a *= smoothstep(0.2, 0.46, dot(faceN, eyeV));
        // further off the numbers of the leaves run together: from there every spot the size of a leaf, or of a pixel, gets its own
        float ft = FOOT, far = smoothstep(0.002, 0.007, ft); vec2 lc = floor(vMapUv / max(LEAFUV * (1.0 - 0.5 * FOLDK), exp2(ceil(log2(ft))))); vec3 lh = fract(sin(dot(lc, vec2(12.9898, 78.233)) + vec3(0.0, 1.7, 4.1)) * 43758.5453);
        
        #ifdef NEEDLES
        lh = vec3(STROKE(1.3), STROKE(2.9), STROKE(5.3)); bakedN = normalize(bakedN + normalize(vNormal) * (NEEDLES > 5.0 ? 0.8 : 1.5) * far + (lh - 0.5) * (NEEDLES > 5.0 ? 0.7 : 0.3) * far);       // from some way off a bough takes the light, not each spray
        lh = 0.5 + (lh - 0.5) * (1.0 - 0.6 * far);          // little difference from stroke to stroke: it would flicker as one walks
        #else
        bakedN = normalize(bakedN + (lh - 0.5) * 1.5 * far);
        #endif
        float id = mix(clamp((ln.z - 0.5) * 1.25 + 0.5, 0.0, 1.0), lh.x, far), i2 = fract(id * 17.3 + vTint.g * 31.0 + fQ);
        #ifdef NEEDLES
        i2 = mix(i2, lh.y, far);
        #endif
        // every spray lacks other leaves, so no two have the same outline
        float gone = fract(sin(floor(ln.z * 24.0) * 12.9898 + (floor(vSd * 255.0 + 0.5) + fQ) * 78.233) * 43758.5453), gone2 = fract(sin(dot(floor(vMapUv * 30.0), vec2(12.9898, 78.233)) + floor(vSd * 255.0 + 0.5) * 3.7) * 43758.5453);
        if (uThin > 0.5) diffuseColor.a *= mix(abs(ln.z - 0.5) < 0.03 || gone > GONE ? 1.0 : 0.0, gone2 > 0.05 ? 1.0 : 0.0, far);
        vec3 tint = mix(vTint, vTint + vTurn, clamp(vMix + (id - 0.5) * 0.9, 0.0, 1.0)); float grey = dot(tint, vec3(0.3, 0.59, 0.11));
        tint = mix(tint, mix(vec3(grey), vec3(0.3, 0.17, 0.09) * (0.5 + grey * 2.0), 0.75), 0.75 * smoothstep(0.86, 0.93, i2) * step(0.5, uThin));               // some have dried
        
        #ifdef SHELL
          // seen from afar the differences between leaves run together
          id = mix(id, 0.5 + (id - 0.5) * 0.45, far); i2 = mix(i2, 0.5 + (i2 - 0.5) * 0.4, far);
          // from leaf to leaf: some still greenish, some gone over to orange, a few dry; each a little lighter or darker
          tint = mix(vTint, vTint + vTurn, clamp(vMix + (id - 0.5) * 0.8, 0.0, 1.0)); float i3 = fract(id * 7.7 + vSd * 13.0 + fQ), i4 = fract(id * 5.3 + vSd * 7.7 + fQ * 1.3), lum = dot(tint, vec3(0.21, 0.72, 0.07));
          tint = mix(tint, vec3(max(tint.r, tint.g) * 0.95, tint.g * 0.62, tint.b * 0.6), 0.75 * smoothstep(0.35, 0.5, tint.g / max(tint.r, 1e-3)) * smoothstep(0.62, 0.98, i3)); tint = mix(tint, vec3(0.2, 0.1, 0.045), 0.6 * step(0.955, i2));
          // a third of them have not turned like the rest: green left over, or ochre and browning in from the edge
          vec3 rind = vTint + vTurn; float ripe = 1.0 - smoothstep(0.72, 1.0, rind.g / max(rind.r, 1e-3));          // a crown that has turned is gold all through, only one still green outside is green inside
          tint = mix(tint, vTint * mix(vec3(0.8, 0.95, 0.9), vec3(0.98, 0.9, 0.8), ripe), 0.75 * (1.0 - smoothstep(0.11, 0.17, i4))); float ochre = smoothstep(0.17, 0.2, i4) * (1.0 - smoothstep(0.32, 0.38, i4)); tint = mix(tint, vec3(1.18, 0.86, 0.36) * lum, 0.7 * ochre);
          // inside the crown leaves turn last or are dry already: olive green or old gold, and brown, between the yellow
          float deep = 1.0 - smoothstep(0.1, 0.75, vCr.x), i5 = fract(id * 11.3 + vSd * 5.9 + fQ * 0.7); lum = dot(tint, vec3(0.21, 0.72, 0.07));
          tint = mix(tint, mix(vec3(0.78, 1.08, 0.24), vec3(1.3, 0.97, 0.18), ripe) * lum * 0.8, (0.35 + 0.5 * deep) * (1.0 - smoothstep(0.1 + 0.28 * deep, 0.16 + 0.28 * deep, i5))); tint = mix(tint, vec3(1.75, 0.8, 0.32) * lum * 0.68, (0.4 + 0.45 * deep) * smoothstep(0.93 - 0.22 * deep, 0.97 - 0.2 * deep, i5));
          if (far < 0.9) tint *= mix(vec3(1.0), vec3(0.62, 0.45, 0.36), ochre * (1.0 - far) * (1.0 - smoothstep(0.55, 0.97, textureGrad(map, fUv, vec2(0.008, 0.0), vec2(0.0, 0.008)).a)));
          diffuseColor.rgb *= tint * mix(vec3(1.0), lt.rgb * 2.5, 1.0) * (0.28 + 0.4 * i2);
        #else
        diffuseColor.rgb *= tint * lt.rgb * 2.5 * (uThin < 0.5 ? 1.0 + 0.5 * i2 : 0.42 + 0.4 * i2);
        #ifdef NEEDLES
        { // one spray is not one leaf: dark where the shoots spring from the twig, pale waxy ends, no two shoots alike
          // (each shoot of the texture carries a number of its own, tools/foliage/needle_cells.py)
          vec2 nu = fract(vMapUv * vec2(NEEDLES > 5.0 ? 8.0 : 4.0, 4.0)); float nn = fract(clamp(ln.z, 0.0, 0.999) * 1.6 + vSd * 0.4 + 0.1), k1 = fract(floor(ln.z * 14.0) * 0.618 + vSd * 9.7 + fQ), out_ = smoothstep(0.1, 0.95, nu.y + 0.7 * abs(nu.x - 0.5)), st = 1.0 - smoothstep(12.0, 60.0, ft * 2048.0);
          nn = mix(mix(0.5, STROKE(7.7), 0.6), nn, st);
          diffuseColor.rgb *= NEEDLES > 5.0 ? vec3((0.42 + 0.62 * out_) * (0.66 + 0.68 * nn)) : (0.27 + 0.8 * out_) * (0.42 + 1.1 * nn) * mix(vec3(1.0), vec3(1.2, 1.05, 1.25), out_); if (k1 < 0.2 * st && nu.y > 0.25) diffuseColor.a = 0.0; }
        #endif
        #endif`;

const SAFE = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = clamp(outgoingLight, vec3(0.0), vec3(24.0));\n#include <opaque_fragment>'); };
const INST = '\n#ifdef BAKED\nattribute vec4 aS, aD, aN;\n#endif\nattribute vec3 aCol2; attribute vec4 aInst; uniform vec3 uEye; uniform vec4 uLod; uniform float uTop, uGrow;';
// toE: towards the eye in the tree's own frame
const SWING = `vec3 D = normalize(aD.xyz), p = toE; p -= D * dot(p, D); float pl = length(p); p /= max(pl, 1e-4);
      float c = dot(aN.xyz, p), s = dot(cross(p, aN.xyz), D), a = atan(s, abs(c)) * (c < 0.0 ? -1.0 : 1.0), t = -sign(a) * max(abs(a) - 0.9, 0.0) * (1.0 - smoothstep(1.3, 1.57, abs(a))) * smoothstep(0.0, 0.3, pl / max(length(toE), 1e-3));
      arm = arm * cos(t) + cross(D, arm) * sin(t) + D * dot(D, arm) * (1.0 - cos(t));`;
const leafBegin = (mid, shrub, limbed, needles) => `
  vec3 iP = instanceMatrix[3].xyz; float iS = length(instanceMatrix[1].xyz), dE = distance(uEye, iP + vec3(0.0, uCrown.y * iS, 0.0));
  float lk = ${mid ? '1.0' : 'smoothstep(uLod.x, uLod.y, dE)'};
  #ifdef TREE_SHADOW
  float cardS = ${shrub ? '1.0' : `aInst.z * uGrow * ${Math.sqrt(KEEP / CAST).toFixed(3)}`};
  #else
  float cardS = ${shrub ? '1.0' : `aInst.z * (aC.w < ${KEEP} ? mix(1.0, uGrow, lk) : 1.0 - smoothstep(0.0, 0.25, lk * 1.25 - (1.0 - aC.w) / ${(1 - KEEP).toFixed(2)}))`};
  #endif
  vec3 cW = (modelMatrix * instanceMatrix * vec4(aC.xyz, 1.0)).xyz;
  #ifdef BAKED
    cardS *= 1.0 - smoothstep(-0.12, 0.12, aInst.w * smoothstep(0.35, 1.0, aC.y / uTop) - aV.z);          // tops and outer twigs go bare first
  #endif
  ${limbed ? '{ float up = cW.y - iP.y, lim = min(2.3, 0.23 * uTop * iS); cardS *= smoothstep(lim - 0.35, lim + 0.45, up + (aV.z - 0.5) * 0.4) * step(lim + 0.15, aV.w * 12.0 * iS); }          // limbed up: heads and mowers pass below' : ''}
  #ifndef TREE_SHADOW
    ${shrub ? '' : 'cardS *= 1.0 - smoothstep(0.0, 0.25, (aInst.y - 0.4) * 2.084 - aV.z);          // on its way to the far version: spray after spray goes'}
    cardS *= smoothstep(0.35, 1.7, distance(uEye, cW));       // never a leaf across the lens
  #endif
  ${needles ? 'vNd = uReach.y > 0.0 && uOn > 0.5 ? smoothstep(uReach.y - uReach.z, uReach.y, nearness(uEye, cW, iP) + aV.z * blend(uReach)) : 1.0; if (vNd <= 0.0) cardS = 0.0;' : ''}
  vec3 arm = (position - aC.xyz) * cardS;
  #ifdef BAKED
    { // a spray about to be seen edge-on turns round its own twig a little, so that leaves never become strokes
      #ifdef TREE_SHADOW
        vec3 toE = uSun * mat3(instanceMatrix);
      #else
        vec3 toE = (uEye - cW) * mat3(instanceMatrix);
      #endif
      ${SWING}
    }
  #endif
  vec3 transformed = aC.xyz + arm;
  float fl = uTime * (2.6 + aV.z * 2.2) + aV.z * 40.0;
  transformed += (normal * sin(fl) + vec3(0.4, 0.0, -0.4) * sin(fl * 1.7)) * dot(arm, arm) * 0.09 / iS;
  transformed += sway(aC.xyz, iP, uTop);`;

export function leafMaterial(tex, V, { mid = false, shrub = false } = {}) {
  const uCrown = { value: new THREE.Vector4(V.crown.r, V.crown.y, V.crown.ry, 0) }, uTop = { value: V.top };
  const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest: CUT, side: THREE.DoubleSide, roughness: V.con ? 0.8 : 0.58, envMapIntensity: V.con ? 0.3 : 0.8 });
  if (V.baked) m.defines = { ...(m.defines || {}), BAKED: '' }; if (V.shell) m.defines.SHELL = ''; if (V.needle && V.baked) m.defines.NEEDLES = V.sp === 'pine' ? '15.0' : '3.0'; if (V.sp === 'pine') m.defines.PINE = '0.32';
  patch(m, 'leaf' + (shrub ? 'S' : mid ? 'M' : 'N') + (V.baked ? 'B' : '') + (V.needle ? 'C' : '') + (V.shell ? 'L' : '') + (V.con ? 'c' : ''), (sh) => {
    share(sh, { uCrown, uTop, uGrow: { value: V.grow || 1.22 }, uNor: { value: spray.nor }, uLeafUv: { value: [0.026, 0.026, 0.04, 0.04, 0.026, 0.024, 0.022, 0.045, 0.012, 0.022][V.cells?.[0]] || 0.022 }, uThin: { value: V.con ? 0.05 : 1 }, uReach, uOn });            // needles let hardly any light through
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${INST} attribute vec4 aC, aV; ${SWAY} ${CROWN} varying float vMix, vSd; varying vec3 vTint, vTurn; varying vec4 vCr; varying float vFar, vShade; varying vec2 vSun; ${V.needle ? `varying float vNd; uniform vec4 uReach; uniform float uOn; ${NEARNESS}` : ''}`)
      .replace('#include <begin_vertex>', leafBegin(mid, shrub, !V.con && !shrub, V.needle))
      .replace('#include <shadowmap_vertex>', `
        { vec3 cc = (instanceMatrix * vec4(uCrown.w, uCrown.y, 0.0, 1.0)).xyz, rr = vec3(uCrown.x * length(instanceMatrix[0].xyz), uCrown.z * iS, 0.0); rr.z = rr.x;
          vec3 wp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; float path = crownPath(wp, cc, rr), kd = ${shrub ? '0.0' : 'smoothstep(uLod.z * 0.45, uLod.z * 0.92, dE)'};
          vTint = mix(aCol2, instanceColor, aV.x) * (0.97 + 0.06 * aV.z); vTurn = instanceColor - aCol2; float own = exp(-1.6 * path / rr.x);
          vCr = vec4(own, smoothstep(aInst.x - 2.0, aInst.x + 2.5, wp.y - iP.y), aV.y, mix(1.0, own, kd)); vShade = ${shrub ? '0.0' : 'aInst.x > 0.5 ? 1.0 - vCr.y : 0.0'};          // how deep in the shade of a building
          #ifdef BAKED
            vec3 sl = uSun * mat3(instanceMatrix); vec2 sq = sl.xz * sl.xz / max(dot(sl.xz, sl.xz), 1e-6); float thru = (sl.x > 0.0 ? aS.x : aS.z) * sq.x + (sl.z > 0.0 ? aS.y : aS.w) * sq.y;
            ${V.needle ? '/* needles: the plain crown shade and the shadow map, else whole conifers glow */' : V.shell ? '{ vec3 s1 = normalize(vec3(uSun.z, 0.0, -uSun.x)), s2 = cross(uSun, s1); vSun = vec2(dot(wp, s1), dot(wp, s2)); } vCr.x = thru; vCr.w = thru; kd = 1.0;' : 'thru = pow(thru, 1.35); vCr.x = thru; vCr.w = thru; kd = 1.0;'} vTint = aCol2; vMix = aV.x + 0.35 * (thru - 0.4); vSd = aV.z;             // the crown's own shade is all in the baked value; the shadow map only adds buildings and neighbours
          #endif
          #if defined(USE_SHADOWMAP)
            worldPosition.xyz += uSun * mix(${shrub ? '0.05' : '0.35'}, path + 1.0, kd);
          #endif
        }
        #include <shadowmap_vertex>`)
      .replace('#include <color_vertex>', '');
    if (V.needle) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'if (vNd < 1.0 && ign(gl_FragCoord.xy) >= vNd) discard;      // close by the real needles take over\n#include <map_fragment>');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${SHARP} ${V.needle ? 'varying float vNd;' : ''} uniform float uThin; varying float vMix, vSd; varying vec3 vTint, vTurn; varying vec4 vCr; varying float vFar, vShade; varying vec2 vSun; ${DITHER}\n#ifdef SHELL\nfloat gFold = 0.0;\n#define FOLDK gFold\n${FOLD}\n#endif\n#ifdef BAKED\nuniform sampler2D uNor; ${SPOT}\n#endif\n#ifdef SHELL\nuniform float uLeafUv;\n#define LEAFUV uLeafUv\n#define GONE 0.12\n${FLECK}\n#else\n#define LEAFUV 0.022\n#define GONE 0.3\n#endif`).replace('#include <alphatest_fragment>', V.baked ? CUTOUT : '#include <alphatest_fragment>')
      .replace('#include <map_fragment>', `
        #ifdef BAKED
${BAKED_MAP}
        #else
        vec4 lt = texture2D(map, vMapUv, -0.6); diffuseColor.a *= lt.a;
        { // a spray only a few dozen pixels wide has mips filled in to one big lobed shape: cut it back into leaf-sized bits
          float px = max(length(dFdx(vMapUv)), length(dFdy(vMapUv))), k = smoothstep(0.004, 0.011, px) * (1.0 - smoothstep(0.012, 0.026, px));
          diffuseColor.a *= 1.0 + 0.8 * smoothstep(0.003, 0.016, px); vec2 q = vMapUv * 38.0 + vTint.rg * 23.0, i = floor(q), f = fract(q); f *= f * (3.0 - 2.0 * f);
          #define LH(o) fract(sin(dot(i + o, vec2(12.9898, 78.233))) * 43758.5453)
          float n = mix(mix(LH(vec2(0.0)), LH(vec2(1.0, 0.0)), f.x), mix(LH(vec2(0.0, 1.0)), LH(vec2(1.0)), f.x), f.y);
          i = floor(q * 0.31 + 5.5); f = fract(q * 0.31 + 5.5); f *= f * (3.0 - 2.0 * f);                    // and whole twigs, so the outline is never the same leaf-like star
          float m = mix(mix(LH(vec2(0.0)), LH(vec2(1.0, 0.0)), f.x), mix(LH(vec2(0.0, 1.0)), LH(vec2(1.0)), f.x), f.y);
          diffuseColor.a *= mix(1.0, smoothstep(0.27, 0.47, n * 0.62 + m * 0.38) * 1.15, k);
          // further off a leaf is less than a pixel: whole twigs open the sheet instead, and carry its light and dark
          float far = smoothstep(0.012, 0.026, px) * (1.0 - smoothstep(0.06, 0.11, px)); i = floor(q * 0.42 + 9.5); f = fract(q * 0.42 + 9.5);
          n = mix(mix(LH(vec2(0.0)), LH(vec2(1.0, 0.0)), f.x), mix(LH(vec2(0.0, 1.0)), LH(vec2(1.0)), f.x), f.y); diffuseColor.a *= mix(1.0, smoothstep(0.16, 0.4, n) * 1.1, far); diffuseColor.rgb *= mix(1.0, 0.68 + 0.6 * n, max(far, 0.6 * k)); }
        vec3 leafTilt; { vec2 q = vMapUv * 26.0 + vTint.rg * 17.0, i = floor(q), f = fract(q); f = smoothstep(0.25, 0.75, f);
          #define LT(o) fract(sin(dot(i + o, vec2(12.9898, 78.233)) + vec3(0.0, 1.7, 4.1)) * 43758.5453)
          leafTilt = mix(mix(LT(vec2(0.0)), LT(vec2(1.0, 0.0)), f.x), mix(LT(vec2(0.0, 1.0)), LT(vec2(1.0)), f.x), f.y); }
        vec3 faceN = cross(dFdx(vViewPosition), dFdy(vViewPosition)), eyeV = normalize(vViewPosition); { float l = length(faceN); faceN = l > 1e-12 ? faceN / l : eyeV; } if (dot(faceN, eyeV) < 0.0) faceN = -faceN;
        diffuseColor.a *= smoothstep(0.14, 0.5, dot(faceN, eyeV));          // a spray seen edge-on would only draw streaks
        float lf = fract(sin(dot(floor(vMapUv * 52.0 + vTint.r * 9.0), vec2(12.9898, 78.233)) + vTint.g * 91.7) * 43758.5453);           // no two leaves alike, also when a spray is only a few pixels
        diffuseColor.rgb *= max(vTint + vTurn * (fract(lf * 31.7) - 0.5) * 0.7, vec3(0.004)) * lt.rgb * 2.5 * (0.74 + 0.5 * lf) * mix(vec3(1.0, 0.87 + 0.26 * fract(lf * 13.7), 1.0), vec3(0.72, 0.7, 0.8), step(0.88, fract(lf * 7.1)));
        #endif`)
      .replace('#include <color_fragment>', '')
      .replace('#include <lights_physical_pars_fragment>', LEAF_LIGHT + '\n#define LEAFY\n#define leafShade vShade\n')
      .replace('#include <normal_fragment_begin>', `
        #ifdef BAKED
        float faceDirection = 1.0; gLeafN = normalize(mix(bakedN, normalize(vNormal) + eyeV * 0.2, 0.45 * smoothstep(22.0, 95.0, vViewPosition.z)));
        vec3 normal = normalize(normalize(vNormal) * 0.7 + gLeafN), nonPerturbedNormal = normal; ${TRANS} gTrans *= uThin; gAtt = vCr.w;
        #ifdef SHELL
        gAtt = fleck(vSun, vCr.w, lh.y * far + i2 * (1.0 - far)); gShaft = shaft(vSun, vViewPosition.z); normal = normalize(gLeafN + normalize(vNormal) * 0.25);
        #endif
        #else
        float faceDirection = 1.0; gLeafN = normalize(mix(faceN, normalize(vNormal) + eyeV * 0.25, 0.5 + 0.42 * smoothstep(5.0, 35.0, vViewPosition.z)));
        gLeafN = normalize(gLeafN + (leafTilt - 0.5) * 2.6 * mix(0.3, 1.0, uThin) * (1.0 - smoothstep(9.0, 26.0, vViewPosition.z)));   // close by every leaf hangs at its own angle
                // single sprays stop reading as shapes
        vec3 normal = normalize(normalize(vNormal) + gLeafN * 0.5), nonPerturbedNormal = normal; ${TRANS} gTrans *= uThin; gAtt = vCr.w;
        #endif`)
      .replace('#include <lights_fragment_end>', LEAF_END)
      .replace('#include <aomap_fragment>', LEAF_AO + (V.shell ? '\n reflectedLight.indirectDiffuse *= mix(1.0, gShaft, 0.6);' : ''));
  });
  patch(m, 'safe', SAFE); m.vertexColors = false;
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); if (V.baked) d.defines = { ...(d.defines || {}), BAKED: '' }; if (V.shell) d.defines.SHELL = '';
  d.onBeforeCompile = (sh) => { share(sh, { uCrown, uTop, uGrow: { value: V.grow || 1.22 } }); if (V.baked) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + SPOT).replace('#include <alphatest_fragment>', CUTOUT); sh.vertexShader = '#define TREE_SHADOW\n' + sh.vertexShader.replace('#include <common>', `#include <common>\n${INST} attribute vec4 aC, aV; uniform vec4 uCrown; ${V.baked ? 'uniform vec3 uSun;' : ''} ${SWAY}`).replace('#include <begin_vertex>', leafBegin(true, shrub, !V.con && !shrub)); };
  d.customProgramCacheKey = () => 'leafDepth' + shrub + (V.baked ? 'B' : '') + (V.shell ? 'L' : '') + (V.con ? 'c' : '');
  return { m, d };
}
const skyK = (V) => V.con ? 1.2 : V.bark === 'smooth' ? 2.4 : 2.8; // light of the sky on bark
function barkMaterial(tex, V, near = false) { // near: all but the phone. V.trunk has a finer form for the first metres (treegen.js, sleeve)
  const uTop = { value: V.top }, uCrown = { value: new THREE.Vector4(V.crown.r, V.crown.y, V.crown.ry, 0) }, uShell = { value: V.shell ? 1 : 0 }, uKind = { value: { sycamore: 1, birch: 2, beech: near ? 3 : 0 }[V.sp] || 0 }, uRelief = { value: { oak: 0.017, maple: 0.022, pine: 0.018 }[V.bark] || 0.003 };
  const m = new THREE.MeshStandardMaterial({ map: tex.map, normalMap: tex.nor, roughness: 0.93, color: V.fine ? barkK(V).multiply(new THREE.Color(V.tint || 0xffffff)) : V.baked ? (V.tint ? new THREE.Color(V.tint).multiplyScalar(2.45) : new THREE.Color(1, 1, 1)).multiply(new THREE.Color(0.95, 1.35, 1.9)) : V.tint || 0xffffff, normalScale: new THREE.Vector2(1.5, 1.5), envMapIntensity: 0.7 });
  const uSl = { value: new THREE.Vector4(0, 0, 0, 0) } /* how many of the first instances have it, to what height, relief of the bark in metres, 1 / twice its spread in the picture */; if (V.trunk) uSl.value.set(0, V.trunk.userData.end, ({ oak: 0.023, maple: 0.02, pine: 0.018 }[V.bark] || { sycamore: 0.004 }[V.sp] || 0.002) * Math.min(1, V.rt / 0.22), { oak: 9.5, maple: 9.5, pine: 31 }[V.bark] || 6.7);
  if (V.sp === 'beech' && near) m.normalScale.setScalar(0.45);
  const vs = (sh, main) => { groundUniforms(sh); share(sh, { uTop, uCrown, uRelief, uShell, uKind }); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTop, uGrow; uniform vec3 uEye; uniform vec4 uLod, uCrown; ${SWAY} ${V.con && !(near && main) ? '' : 'attribute float aHi;'} ${near && main ? 'attribute vec4 aTo; attribute vec3 aNd; uniform vec4 uSl; uniform float uNear, uFlat; uniform sampler2D map; varying float vSc;' : ''} varying vec2 vBk; varying vec4 vBp; ${MAPS_GLSL} ${TERR_GLSL}`)
    .replace('#include <beginnormal_vertex>', near && main ? `#include <beginnormal_vertex>
      // without aTo the attribute reads 0, 0, 0, 1: the ordinary trunk. What the near trunk stands in for is folded away.
      vSc = 0.0; float close = aTo.w < 0.95 ? 1.0 - smoothstep(0.7 * uNear, uNear, distance(uEye.xz, instanceMatrix[3].xz)) : 0.0; if (close > 0.0) objectNormal = normalize(mix(normal, aNd, close));` : '#include <beginnormal_vertex>')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      ${near && main ? `if (close > 0.0) { float h = clamp((textureLod(map, vMapUv, 4.3).g - uFlat) * uSl.w, -1.0, 1.0); transformed += close * (aTo.xyz + aNd * h * uSl.z * smoothstep(0.0, 0.6, uSl.y - position.y) * (1.0 - aTo.w)); vSc = aTo.w * close; }
      if (aTo.w > 0.95 && aHi > 12.5 && float(gl_InstanceID) < uSl.x) transformed = vec3(0.0, -1.0, 0.0);` : ''}
      { vec3 iP = instanceMatrix[3].xyz; float iS = length(instanceMatrix[1].xyz), low = position.y * iS;
        if (low < 1.0) { // the foot follows the slope, and roots stop where a walk was laid
          vec3 w = (instanceMatrix * vec4(position, 1.0)).xyz; vec2 pl = vec2(w.x, -w.z); vec4 A, B; gMaps0((pl - uGBd.xy) / uGBd.zw, A, B) float in_ = (max(A.r, max(A.g, A.b)) - 0.5) * 4.0, off = distance(w.xz, iP.xz);
          transformed.y += ((terrH(pl) - iP.y - 0.05) * (1.0 - smoothstep(0.1, 1.0, low)) - 0.3 * smoothstep(-0.05, 0.12, in_) * smoothstep(0.35, 0.6, off) * (1.0 - smoothstep(0.1, 0.3, low))) / iS; }
        transformed += sway(position, iP, uTop); vBp = vec4(position * iS, normalize(mat3(instanceMatrix) * normal).z);
        vBk = vec2(${V.con ? '1.0' : 'aHi * iS - min(2.3, 0.23 * uTop * iS) - 0.15'}, 0.0); vec3 q = (position - vec3(0.0, uCrown.y, 0.0)) / uCrown.xzx;
        vBk.y = position.y * iS < 1.2 ? mix(0.55, 1.0, smoothstep(0.0, 1.0, position.y * iS)) : mix(0.72, 1.0, smoothstep(0.35, 1.05, length(q))); }`); };
  patch(m, 'bark' + (V.con ? 'C' : '') + (near ? 'N' : ''), (sh) => { vs(sh, true); sh.uniforms.uAmb = { value: skyK(V) }; if (near) Object.assign(sh.uniforms, { uSl, uNear: U.near, uFlat: { value: { oak: 0.238, maple: 0.195, pine: 0.089 }[V.bark] || 0.3 } });
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vBk; varying vec4 vBp; ${near ? 'varying float vSc;' : ''} uniform float uRelief, uShell, uKind, uAmb; ${DITHER}
        float bH(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        float bN(vec3 p) { vec3 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0);
          return mix(mix(mix(bH(i), bH(i + e.yxx), f.x), mix(bH(i + e.xyx), bH(i + e.yyx), f.x), f.y), mix(mix(bH(i + e.xxy), bH(i + e.yxy), f.x), mix(bH(i + e.xyy), bH(i + 1.0), f.x), f.y), f.z); }`)
      .replace('#include <map_fragment>', `
        if (vBk.x < 0.0) discard;          // limbed up: a limb goes with the last of its leaves (leafBegin)
        vec2 bUv = vMapUv; float near = 1.0 - smoothstep(6.0, 11.0, length(vViewPosition)); vec2 gx = dFdx(vMapUv), gy = dFdy(vMapUv); vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
        if (near > 0.01) { // the furrows have depth: walk the eye ray down into the bark
          vec3 bn = normalize(vNormal), r = normalize(-vViewPosition), a = cross(py, bn), b = cross(bn, px); float det = dot(px, a);
          if (abs(det) > 1e-12) { vec3 gu = (a * gx.x + b * gy.x) / det, gv = (a * gx.y + b * gy.y) / det; float dn = dot(r, bn), dep = near * min(uRelief, uRelief * 1.25 / max(length(gu), 1e-3));
            vec3 v = (r - bn * dn) / max(-dn, 0.3) * dep; vec2 st = vec2(dot(gu, v), dot(gv, v)) / 9.0; float h0 = 1.0, d0 = 0.0, h = 1.0;
            for (int i = 0; i < 9; i++) { h = 1.0 - smoothstep(0.03, 0.34, textureGrad(map, bUv, gx, gy).g); float d = float(i) / 9.0; if (d >= h) { float w = (d - h) / max(d - h + h0 - d0, 1e-4); bUv -= st * w; break; } h0 = h; d0 = d; bUv += st; } } }
        vec3 bk = textureGrad(map, bUv, gx, gy).rgb; { float mossy = 1.0 - smoothstep(0.35, 0.62, bk.b / max(bk.g, 0.01)); bk = mix(bk, dot(bk, vec3(0.3, 0.6, 0.1)) * vec3(1.0, 0.95, 0.78), 0.65 * mossy * uShell); } diffuseColor.rgb *= bk;
        diffuseColor.rgb *= 0.72 + 0.56 * texture2D(map, vMapUv * 0.23 + 0.37).g;${V.con ? ' float cone = step(40.0, vMapUv.x);' : ''}
        { float hollow = 1.0 - smoothstep(0.02, 0.2, bk.g), broad = bN(vBp.xyz * vec3(2.2, 0.8, 2.2)), fine = bN(vBp.xyz * vec3(9.0, 4.0, 9.0)), run = bN(vBp.xyz * vec3(7.0, 0.35, 7.0) + 3.0);
          diffuseColor.rgb *= mix(1.0, 0.5, hollow * near) * (0.74 + 0.5 * broad) * mix(1.0, 0.66, smoothstep(0.58, 0.8, run));               // dark hollows, patches, and streaks where rain runs down
          float foot = 1.0 - smoothstep(0.0, 0.5, vBp.y + 0.3 * fine), moss = smoothstep(0.35, 0.75, -vBp.w * 0.45 + 0.6 * broad + 0.35 * fine - 0.12 * vBp.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)) * vec3(0.92, 1.12, 0.5), mix(0.5, 0.2, uShell) * moss); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.042, 0.03), mix(0.6, 0.35, uShell) * foot);
          if (uKind > 0.5 && uKind < 1.5) { // a plane tree sheds its bark in plates: cream where it is new, olive and grey-brown where it is older, all brown at the foot
            // brown and scaly at the foot, then small torn flakes in olive, tan and grey; the cream wood shows only high up
            vec3 w = vBp.xyz + 0.09 * vec3(bN(vBp.xyz * 11.0) - 0.5, bN(vBp.xyz * 9.0 + 5.0) - 0.5, bN(vBp.xyz * 11.0 + 9.0) - 0.5) + 0.03 * vec3(bN(vBp.xyz * 37.0) - 0.5);
            float a = bN(w * vec3(17.0, 9.0, 17.0) + 7.0) * 0.6 + 0.4 * bN(w * vec3(7.0, 3.6, 7.0)), b = bN(w * vec3(13.0, 7.5, 13.0) + 31.0) * 0.65 + 0.35 * bN(w * vec3(30.0, 19.0, 30.0) + 5.0), up = smoothstep(2.0, 8.5, vBp.y + 3.0 * (broad - 0.5));
            vec3 c = mix(vec3(0.15, 0.12, 0.09), vec3(0.2, 0.2, 0.135), smoothstep(0.46, 0.5, b)); c = mix(c, vec3(0.27, 0.235, 0.18), smoothstep(0.57, 0.6, a)); float pale = 0.86 - 0.5 * up; c = mix(c, vec3(0.5, 0.48, 0.4), smoothstep(pale, pale + 0.025, a * 0.55 + b * 0.45));
            c *= 1.0 - 0.12 * near * (1.0 - smoothstep(0.0, 0.035, min(abs(b - 0.48), abs(a - 0.585))));          // the rims of the flakes stand off and throw a line of shade
            float cr = bN(w * vec3(26.0, 10.0, 26.0) + 3.0), scaly = 1.0 - smoothstep(0.7, 3.4, vBp.y + 2.2 * (broad - 0.5)); c = mix(c, vec3(0.16, 0.128, 0.098) * (0.7 + 0.6 * b) * mix(0.86, 1.0, smoothstep(0.02, 0.11, abs(cr - 0.5))), scaly);
            c = mix(c, bk * mix(vec3(0.62, 0.58, 0.52), vec3(0.85, 0.83, 0.76), up) * (0.75 + 0.5 * b), 0.72);          // up close the scan of a plane tree carries it
            diffuseColor.rgb = c * (0.75 + 0.4 * fine) * (0.8 + 0.25 * smoothstep(0.1, 0.4, bk.g)); }
          else if (uKind > 2.5) { // beech: smooth and grey, faint level wrinkles, pale and greenish films, the scan only as a breath
            float wr = bN(vBp.xyz * vec3(5.0, 70.0, 5.0)), film = smoothstep(0.42, 0.7, bN(vBp.xyz * vec3(3.1, 2.0, 3.1) + 21.0)), pale = smoothstep(0.55, 0.72, bN(vBp.xyz * vec3(6.0, 4.2, 6.0) + 40.0)); vec3 c = vec3(0.128, 0.126, 0.118) * (0.8 + 0.35 * broad) * mix(1.0, 0.86 + 0.28 * wr, near) * (0.9 + 0.2 * fine);
            c = mix(c, c * vec3(1.32, 1.33, 1.3), 0.55 * pale); c = mix(c, c * vec3(0.88, 0.92, 0.76), 0.4 * film); c *= mix(1.0, clamp(bk.g / 0.3, 0.6, 1.4), 0.22); c *= mix(0.62, 1.0, smoothstep(0.0, 0.7, vBp.y + 0.4 * fine)); diffuseColor.rgb = mix(c, dot(c, vec3(0.33)) * vec3(0.9, 1.0, 0.62), 0.2 * moss); }
          else if (uKind > 1.5) { float dash = smoothstep(0.7, 0.78, bN(vBp.xyz * vec3(6.0, 42.0, 6.0))), scar = smoothstep(0.76, 0.84, bN(vBp.xyz * vec3(3.0, 5.0, 3.0) + 11.0)); diffuseColor.rgb *= mix(1.0, 0.3, max(dash * 0.8, scar)) * mix(0.45, 1.0, smoothstep(0.1, 1.3, vBp.y + fine)); }${V.con ? ' if (cone > 0.5) { vec2 s = vec2(vMapUv.x * 6.0 + 0.5 * floor(vMapUv.y * 9.0), vMapUv.y * 9.0); s = fract(s) - 0.5; diffuseColor.rgb = vec3(0.27, 0.155, 0.075) * (0.55 + 0.75 * smoothstep(0.62, 0.1, length(s))); }' : ''} }${near ? `
        if (vSc > 0.0) { float s = vSc + 0.16 * (bN(vBp.xyz * 26.0) - 0.5) + 0.07 * (bN(vBp.xyz * 70.0) - 0.5); diffuseColor.rgb *= mix(vec3(1.0), vec3(1.12, 1.1, 1.06), smoothstep(0.2, 0.36, s)) * mix(vec3(1.0), vec3(0.6, 0.57, 0.53), smoothstep(0.42, 0.72, s)) * (1.0 - 0.28 * smoothstep(0.09, 0.0, abs(s - 0.47))); } /* the lip of a healed scar and its hollow, a crease between them */` : ''}`)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replaceAll('vNormalMapUv', 'bUv'))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          reflectedLight.directDiffuse += directionalLights[ 0 ].color * RECIPROCAL_PI * material.diffuseColor * 0.17 * vBk.y;      // sunlight handed on from the leaves and the ground
        #endif`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vBk.y * (' + 'uAmb' + ' + 0.7 * smoothstep(2.5, 5.0, vBp.y)); reflectedLight.indirectSpecular *= vBk.y;'); });    // limbs catch what the leaves round them scatter
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = (sh) => { vs(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vBk;').replace('#include <map_fragment>', '#include <map_fragment>\nif (vBk.x < 0.0) discard;'); }; d.customProgramCacheKey = () => 'barkDepth' + (V.con ? 'C' : '');
  return { m, d, near: uSl.value };
}

// Under a roof of leaves the light does not fade evenly: a leaf stands in the sun or in the shadow of another, and shadows the size of a leaf lie across it.
// vSun runs across the sun's rays, in metres; thru is the share of leaves at this depth that the sun reaches.
const FLECK = `
  float gShaft = 1.0;
  #define SHAFT gShaft
  float fN(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(12.9898, 78.233)), dot(i + vec2(1.0, 0.0), vec2(12.9898, 78.233)), dot(i + vec2(0.0, 1.0), vec2(12.9898, 78.233)), dot(i + 1.0, vec2(12.9898, 78.233)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
  // The gaps between the boughs let whole shafts of light in and leave dark hollows beside them, one to three metres across; without them a crown in another tree's shade is one flat tone. The mean stays as it was; gone where the far picture takes over.
  float shaft(vec2 p, float z) { float n = 0.5 * fN(p * 0.6 + 3.1) + 0.32 * fN(p * 1.7 + 11.0) + 0.18 * fN(p * 4.3); return mix(mix(0.38, 1.7, smoothstep(0.3, 0.72, n)), 1.0, smoothstep(45.0, 105.0, z)); }
  float fleck(vec2 p, float thru, float id) { float px = max(length(dFdx(p)), length(dFdy(p))), n = 0.55 * fN(p * 7.0) + 0.2 * fN(p * 19.0 + 3.0) + 0.25 * id; n = clamp((n - 0.5) * 1.75 + 0.5, 0.0, 1.0);
    return mix(smoothstep(n - 0.07, n + 0.07, thru * 1.14 - 0.07), thru, smoothstep(0.018, 0.07, px)); }`;

// ---------------- impostors ----------------
// N x N views over the upper hemisphere. R leaf brightness, G 0 = wood, else how far turned, B light reaching it, A coverage.
const OCT = (N) => `
  vec3 octDir(vec2 f) { vec2 e = f / ${(N - 1).toFixed(1)} * 2.0 - 1.0, p = vec2(e.x + e.y, e.x - e.y) * 0.5; return normalize(vec3(p.x, max(1.0 - abs(p.x) - abs(p.y), 0.0), p.y)); }
  vec2 octUv(vec3 d) { d.y = max(d.y, 0.0); vec2 p = d.xz / (abs(d.x) + d.y + abs(d.z)); return vec2(p.x + p.y, p.x - p.y) * 0.5 + 0.5; }
  void octBasis(vec3 d, out vec3 r, out vec3 u) { r = normalize(cross(abs(d.y) > 0.999 ? vec3(0.0, 0.0, -1.0) : vec3(0.0, 1.0, 0.0), d)); u = cross(d, r); }`;
const octDirJS = (i, j, N) => { const ex = i / (N - 1) * 2 - 1, ey = j / (N - 1) * 2 - 1, px = (ex + ey) / 2, pz = (ex - ey) / 2; return new THREE.Vector3(px, Math.max(1 - Math.abs(px) - Math.abs(pz), 0), pz).normalize(); };
const BARK = { maple: [0.385, 0.39, 0.385], oak: [0.31, 0.31, 0.34], elm: [0.38, 0.38, 0.41], locust: [0.35, 0.34, 0.36], linden: [0.42, 0.42, 0.42], multi: [0.42, 0.41, 0.41], sycamore: [0.6, 0.58, 0.54], birch: [0.8, 0.79, 0.77], beech: [0.52, 0.52, 0.52], pinoak: [0.36, 0.36, 0.38] };
const barkK = (V) => V.shell ? new THREE.Color(...(BARK[V.sp] || BARK.maple)) : V.needle ? new THREE.Color(0.95, 1.35, 1.9) : V.bark === 'oak' ? new THREE.Color(0.5, 0.51, 0.63) : V.fine && V.bark === 'smooth' ? new THREE.Color(0.78, 0.76, 0.72) : V.fine ? new THREE.Color(0.72, 0.76, 0.82) : new THREE.Color(1, 1, 1);
// How much of the sun gets through the crown to the trunk, 0, 1.6, 3.2 and 4.8 m up, the mean of six ways to stand: the area of the leaves within half a metre of the ray
function footSun(V, thick = 1) {
  const P = V.leaf1.attributes.position, p = P.array instanceof Float32Array ? P.array : Float32Array.from({ length: P.count * 3 }, (_, i) => P[['getX', 'getY', 'getZ'][i % 3]](i / 3 | 0)) /* packed on phones */, ix = V.leaf1.index.array, S = U.sun.value, h = Math.hypot(S.x, S.z), g = (V.grow || 1) ** 2, out = [0, 0, 0, 0], w = 0.5;
  const T = []; for (let i = 0; i < V.leaf1.index.count; i += 3) { const [a, b, c] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; T.push((p[a] + p[b] + p[c]) / 3, (p[a + 1] + p[b + 1] + p[c + 1]) / 3, (p[a + 2] + p[b + 2] + p[c + 2]) / 3, 0.5 * g * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx)); }
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, dx = Math.cos(a) * h, dz = Math.sin(a) * h; for (let e = 0; e < 4; e++) { let A = 0; for (let i = 0; i < T.length; i += 4) { const x = T[i], y = T[i + 1] - e * 1.6 - 0.1, z = T[i + 2], t = x * dx + y * S.y + z * dz; if (t > 0.4 && x * x + y * y + z * z - t * t < w * w) A += T[i + 3]; } out[e] += Math.exp(-A * thick * 0.5 * 0.35 / (Math.PI * w * w)) / 6; } }   // seen aslant, and a third of a card is leaf
  return new THREE.Vector4(...out);
}
function bakeImposter(renderer, V, tex, res, N) {
  const SS = res * N * 2 <= renderer.capabilities.maxTextureSize ? 2 : 1, W = res * N, C = new THREE.Vector3(V.crown.x, V.top * 0.5, V.crown.z); let R = V.top * 0.5; { const p = V.leaf1.attributes.position; for (let i = 0, n = V.leaf1.userData.verts; i < n; i++) R = Math.max(R, Math.hypot(p.getX(i) - C.x, p.getY(i) - C.y, p.getZ(i) - C.z)); } R *= 1.02;
  const leaf = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: tex }, grow: { value: V.grow } }, vertexShader: `uniform float grow; attribute vec4 aC, aV; ${V.baked ? 'attribute vec4 aD, aN;' : ''} varying vec2 u; varying vec4 v; void main() { u = uv; v = aV; vec3 arm = (position - aC.xyz) * grow; ${V.baked ? `{ vec3 toE = vec3(viewMatrix[0].z, viewMatrix[1].z, viewMatrix[2].z); ${SWING} }` : ''} gl_Position = projectionMatrix * modelViewMatrix * vec4(aC.xyz + arm, 1.0); }`, fragmentShader: `uniform sampler2D t; varying vec2 u; varying vec4 v; ${SPOT} ${V.shell ? FOLD : ''} void main() { ${V.shell ? 'vec2 ft; float fq; vec4 c = textureGrad(t, fold4(u, ft, fq), dFdx(u) * 1.41, dFdy(u) * 1.41);' : 'vec4 c = texture2D(t, u, -0.5);'} if (c.a < ${V.baked ? 'mix(0.05, 0.42, spot(u))' : '0.5'}) discard; gl_FragColor = vec4(${V.baked ? '(0.7 + 0.6 * spot(u + 0.37)) * ' : ''}min(dot(c.rgb, vec3(0.3, 0.59, 0.11)) * 1.25, 1.0), 0.4 + 0.6 * v.x, v.y, 1.0); }` });
  const bark = new THREE.ShaderMaterial({ uniforms: { t: { value: V.barkTex.map }, k: { value: new THREE.Color(V.tint || 0xffffff) }, crown: { value: new THREE.Vector3(V.crown.y, V.crown.r, V.crown.ry) } }, vertexShader: `uniform vec3 crown; varying vec2 u; varying float a; void main() { u = uv; vec3 q = (position - vec3(0.0, crown.x, 0.0)) / crown.yzy; a = mix(0.72, 1.0, smoothstep(0.35, 1.05, length(q))); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: 'uniform sampler2D t; uniform vec3 k; varying vec2 u; varying float a; void main() { gl_FragColor = vec4(dot(texture2D(t, u).rgb * k, vec3(0.3, 0.59, 0.11)) * 2.0, 0.0, a, 1.0); }' });
  const scene = new THREE.Scene(); scene.add(new THREE.Mesh(V.wood1, bark), new THREE.Mesh(V.leaf1, leaf)); for (const m of scene.children) m.frustumCulled = false;
  const mk = (w, mip) => new THREE.WebGLRenderTarget(w, w, { colorSpace: THREE.NoColorSpace, depthBuffer: !mip, generateMipmaps: !!mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter, magFilter: mip ? THREE.LinearFilter : THREE.NearestFilter });
  const big = mk(W * SS), out = mk(W, true), cam = new THREE.OrthographicCamera(-R, R, R, -R, 0.1, R * 4), st = [renderer.getClearColor(new THREE.Color()), renderer.getClearAlpha(), renderer.getViewport(new THREE.Vector4()), renderer.getScissor(new THREE.Vector4()), renderer.autoClear, renderer.shadowMap.autoUpdate];
  renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(big); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.autoClear = false;
  const q = res * SS; big.scissorTest = true;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const d = octDirJS(i, j, N); cam.up.set(0, d.y > 0.999 ? 0 : 1, d.y > 0.999 ? -1 : 0); cam.position.copy(C).addScaledVector(d, R * 2); cam.lookAt(C); cam.updateMatrixWorld(); big.viewport.set(i * q, j * q, q, q); big.scissor.set(i * q, j * q, q, q); renderer.setRenderTarget(big); renderer.render(scene, cam); }
  // reduce, and bleed colour outward so filtered edges stay leaf-coloured
  const fs = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: big.texture } }, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D t; void main() { ivec2 o = ivec2(gl_FragCoord.xy) * ${SS}, c = ivec2(gl_FragCoord.xy) / ${res}; float a = 0.0; vec4 s = vec4(0.0);
      for (int y = 0; y < ${SS}; y++) for (int x = 0; x < ${SS}; x++) { vec4 p = texelFetch(t, o + ivec2(x, y), 0); a += p.a / ${(SS * SS).toFixed(1)}; s += vec4(p.rgb * p.a, p.a) * 50.0; }
      if (a < 0.9) for (int y = -5; y <= 5; y++) for (int x = -5; x <= 5; x++) { ivec2 q = o + ivec2(x, y) * ${SS}; if (q / ${res * SS} != c || q.x < 0 || q.y < 0) continue; vec4 p = texelFetch(t, q, 0); float w = p.a / (1.0 + float(x * x + y * y)); s += vec4(p.rgb * w, w); }
      gl_FragColor = vec4(s.a > 0.0 ? s.rgb / s.a : vec3(0.3, 0.6, 0.6), a); }` })); fs.frustumCulled = false; const s2 = new THREE.Scene(); s2.add(fs);
  renderer.setRenderTarget(out); renderer.render(s2, cam);
  renderer.setRenderTarget(null); renderer.setClearColor(st[0], st[1]); renderer.setViewport(st[2]); renderer.setScissor(st[3]); renderer.autoClear = st[4]; renderer.shadowMap.autoUpdate = st[5]; big.dispose(); leaf.dispose(); bark.dispose(); fs.material.dispose(); fs.geometry.dispose();
  out.texture.anisotropy = 2; settle(renderer, out);
  return { tex: out.texture, C, R, N, res };
}
const billboard = (N, shadow) => `
  vec3 iP = instanceMatrix[3].xyz; float iS = instanceMatrix[1].y, iW = length(instanceMatrix[0].xyz), ca = instanceMatrix[0].x / iW, sa = instanceMatrix[0].z / iW;
  vec3 ctr = iP + vec3(ca * uC.x - sa * uC.z, 0.0, sa * uC.x + ca * uC.z) * iW + instanceMatrix[1].xyz * uC.y;
  vec3 vd = ${shadow ? 'uSun' : 'normalize(cameraPosition - ctr)'}, br, bu; octBasis(normalize(vec3(vd.x, max(vd.y, 0.0) + 1e-4, vd.z)), br, bu);
  vec3 bw = ctr + (br * position.x * iW + bu * position.y * mix(iS, iW, abs(bu.y) < 0.7 ? 1.0 : 0.0)) * uC.w;
  mat3 toObj = mat3(vec3(ca, 0.0, -sa) / iW, vec3(0.0, 1.0 / iS, 0.0), vec3(sa, 0.0, ca) / iW);           // world -> tree frame, undoing yaw and scale
  vec3 op = toObj * (bw - ctr) / uC.w, od = normalize(toObj * ${shadow ? '(-uSun)' : '(bw - cameraPosition)'}), oc = normalize(toObj * vd);
  vec2 gu = octUv(oc) * ${(N - 1).toFixed(1)}, g0 = min(floor(gu), vec2(${(N - 2).toFixed(1)})), gf = gu - g0; bool up = gf.x > gf.y;
  vec2 F1 = g0, F2 = g0 + (up ? vec2(1.0, 0.0) : vec2(0.0, 1.0)), F3 = g0 + 1.0; vec3 w = up ? vec3(1.0 - gf.x, gf.x - gf.y, gf.y) : vec3(1.0 - gf.y, gf.y - gf.x, gf.x);
  w = pow(w, vec3(5.0)); vW = vec3(w.xy / (w.x + w.y + w.z), up ? 1.0 : 0.0);
  vA = vec4(F1, frameUv(F1, op, od)); vB = vec4(frameUv(F2, op, od), frameUv(F3, op, od));
  bw.xz += instanceMatrix[1].xz / iS * (bw.y - ctr.y);          // a leaning tree leans from afar too`;
const FRAME = (N) => `${OCT(N)}
  uniform vec4 uC; varying vec3 vW; varying vec4 vA, vB;
  vec2 frameUv(vec2 f, vec3 p, vec3 d) { vec3 n = octDir(f), r, u; octBasis(n, r, u); vec3 q = p - d * dot(p, n) / min(dot(d, n), -0.2); return vec2(dot(q, r), dot(q, u)); }`;
const FETCH = (N) => `
  #ifndef PIX
  #define PIX 1.0
  #endif
  uniform float uRes;
  varying vec3 vW; varying vec4 vA, vB;
  vec4 impF(sampler2D t, vec2 f, vec2 v, float lod) { vec2 q = clamp(v * 0.5 + 0.5, 0.75 / uRes, 1.0 - 0.75 / uRes); return textureLod(t, (f + q) / ${N}.0, lod); }
  vec4 impFetch(sampler2D t) { vec2 px = vA.zw * uRes * 0.5 * PIX; float lod = clamp(0.5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px)))) - 0.8, 0.0, max(2.0, log2(uRes) - 3.6));
    vec2 f = floor(vA.xy + 0.5); vec3 W = vec3(vW.xy, 1.0 - vW.x - vW.y);
    vec4 a = impF(t, f, vA.zw, lod), b = impF(t, f + (vW.z > 0.5 ? vec2(1.0, 0.0) : vec2(0.0, 1.0)), vB.xy, lod), c = impF(t, f + 1.0, vB.zw, lod); vec3 w = W * vec3(a.a, b.a, c.a) + 1e-4; vec4 o = vec4((a.rgb * w.x + b.rgb * w.y + c.rgb * w.z) / (w.x + w.y + w.z), a.a * W.x + b.a * W.y + c.a * W.z); o.a *= 1.0 + lod * 0.22; return o; }`;
function imposterMaterial(atlas, V) {
  const { N } = atlas, uFoot = { value: V.foot }, uRes = { value: atlas.res }, uC = { value: new THREE.Vector4(atlas.C.x, atlas.C.y, atlas.C.z, atlas.R) }, uCrown = { value: new THREE.Vector4(V.crown.r, V.crown.y, V.crown.ry, 0) }, uBark = { value: V.barkTex.avg.clone().multiply(new THREE.Color(V.tint || 0xffffff)) };
  const lb = uBark.value.r * 0.3 + uBark.value.g * 0.59 + uBark.value.b * 0.11; uBark.value.multiplyScalar(1 / Math.max(0.02, lb)); if (V.bark === 'oak') uBark.value.lerp(new THREE.Color(1.04, 1, 0.9), 0.8); uBark.value.multiply(barkK(V)).multiplyScalar(V.needle ? 0.55 : 1); if (V.sp === 'sycamore') uBark.value.multiply(new THREE.Color(1.75, 1.85, 1.8));     // the same tint as the near bark
  const m = new THREE.MeshStandardMaterial({ map: atlas.tex, alphaTest: 0.4, roughness: V.con ? 0.85 : 0.7, envMapIntensity: V.con ? 0.3 : 0.8, shadowSide: THREE.DoubleSide });
  if (V.baked) m.defines = { ...(m.defines || {}), BAKED: '' }; if (V.shell) m.defines.SHELL = '';
  if (V.sp === 'pine') m.defines = { ...(m.defines || {}), PINE: '0.32' };
  patch(m, 'impostor' + N + (V.sp === 'pine' ? 'P' : '') + (V.baked ? 'B' : '') + (V.shell ? 'L' : '') + (V.needle ? 'N' : V.fine ? 'F' : ''), (sh) => {
    // what differs from species to species is a number, not a shader: leaf colour, colour of the foot of the trunk, share of the crown's own shade
    const nk = V.sp === 'pine' ? 0.82 : 1.0, leafK = V.sp === 'sycamore' ? [0.53, 0.52, 0.49] : V.shell ? [0.5, 0.475, 0.47] : V.bark === 'oak' ? [0.81, 0.81, 0.81] : V.fine ? [0.94, 0.94, 0.94] : V.sp === 'bspruce' ? [nk * 1.0, nk * 0.9, nk * 1.2] : V.needle ? [nk * 1.06, nk * 0.94, nk * 1.1] : [1, 1, 1];
    Object.assign(sh.uniforms, { uLeafK: { value: new THREE.Vector3(...leafK) }, uLowK: { value: V.sp === 'sycamore' ? new THREE.Vector3(0.6, 0.57, 0.55) : new THREE.Vector3(1, 1, 1) }, uOwn: { value: V.sp === 'bspruce' ? new THREE.Vector2(0.3, 1.1) : V.needle ? new THREE.Vector2(0.55, 0.7) : new THREE.Vector2(0.65, 0.5) } });
    share(sh, { uC, uRes, uCrown, uBark, uThin: { value: V.con ? 0.05 : 1 }, uAmb: { value: skyK(V) }, uFoot });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aCol2; attribute vec4 aInst; uniform vec3 uEye, uSun; uniform vec4 uLod, uCrown; ${FRAME(N)} varying vec3 vQ, vV, vC1, vC2; varying vec4 vI; varying float vBare;`)
      .replace('#include <begin_vertex>', `${billboard(N, false)} vec3 transformed = vec3(0.0);
        vec3 cc = iP + instanceMatrix[1].xyz * uCrown.y, cr = vec3(uCrown.x * iW, uCrown.z * iS, uCrown.x * iW); vQ = (bw - cc) / cr; vV = (cameraPosition - bw) / cr; vC1 = instanceColor; vC2 = aCol2;
        vI = vec4(cr.x, aInst.y, aInst.x, bw.y - iP.y); vBare = aInst.w;`)
      .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(bw, 1.0); gl_Position = projectionMatrix * mvPosition;')
      .replace('#include <worldpos_vertex>', `#if defined(USE_ENVMAP) || defined(USE_SHADOWMAP)
        vec4 worldPosition = vec4(bw + uSun * (cr.x * 1.15 + 1.0), 1.0);
      #endif`).replace('#include <color_vertex>', '');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${SHARP} ${SPOT} uniform vec4 uFoot; uniform float uThin, uAmb; uniform vec3 uSun, uBark; uniform vec4 uCrown; varying vec3 vQ, vV, vC1, vC2; varying vec4 vI; varying float vBare; vec4 vCr; vec3 gWN; float gWood; uniform vec3 uLeafK, uLowK; uniform vec2 uOwn; ${DITHER} ${FETCH(N)}`)
      .replace('#include <map_fragment>', `
        if (vI.y < 0.999 && spot(vA.zw * 1.3 + 0.17) >= vI.y * 1.65) discard;
        vec4 ac = impFetch(map); float a0 = ac.a;
        { vec2 nq = vA.zw * uCrown.x * 3.2, ni = floor(nq), nf = fract(nq); nf *= nf * (3.0 - 2.0 * nf); vec3 nk = vec3(12.9898, 78.233, 43758.5453);       // twigs break the outline up again after the views are blended
          #define NH(o) fract(sin(dot(ni + o + vI.x * 7.0, nk.xy)) * nk.z)
          float nn = mix(mix(NH(vec2(0.0)), NH(vec2(1.0, 0.0)), nf.x), mix(NH(vec2(0.0, 1.0)), NH(vec2(1.0)), nf.x), nf.y); if (ac.g > 0.2) { ac.a -= 0.75 * vBare * smoothstep(0.1, 1.0, vQ.y) * smoothstep(0.35, 0.65, nn); ac.a -= (nn - 0.35) * 0.62 * smoothstep(1.0, 0.75, ac.a); ac.r *= 0.78 + 0.44 * nn; }
          ni = floor(vA.zw * uCrown.x * 9.0); float fine = 1.0 - smoothstep(0.5, 1.6, PIX * max(length(dFdx(vA.zw)), length(dFdy(vA.zw))) * uCrown.x * 9.0); if (ac.g > 0.2) { float lf = NH(vec2(0.0)) - 0.5; ac.r *= 1.0 + ${V.baked ? '0.1' : '0.5'} * lf * fine; ac.a -= (lf + 0.12) * 0.5 * fine * smoothstep(1.0, 0.7, ac.a); }
          #ifdef BAKED
            if (a0 < 0.1) ac.a = 0.0; else if (ac.g > 0.2) { ac.r *= 0.68 + 0.64 * spot(vA.zw + vI.x * 3.1); ac.a += ${V.needle ? '0.46' : V.shell ? '0.4' : '0.32'} - mix(0.1, 1.02, spot(vA.zw * 1.013 + 0.31)); }          // leaves, one or two pixels each; no closed outline
          #endif
        }
        diffuseColor.a *= ac.a;
        gWood = 1.0 - smoothstep(0.15, 0.38, ac.g); float turned = clamp((ac.g - 0.4) / 0.6, 0.0, 1.0);
        diffuseColor.rgb = mix(mix(vC2, vC1, turned) * pow(ac.r * 2.0, 1.6) * uLeafK, uBark * ac.r * 0.5 * mix(uLowK, vec3(1.0), smoothstep(1.5, 6.0, vI.w)), gWood);
        // stand the flat card up into the crown's shape
        { vec3 v = normalize(vV); float b = dot(vQ, v), k = dot(vQ, vQ) - 0.74; float t = -b + sqrt(max(b * b - k, 0.0)); vec3 q = vQ + v * t; gWN = normalize(q + v * 0.12); gWN = normalize(mix(gWN, normalize(vec3(v.x, 0.05, v.z)), gWood)); /* a trunk stands upright: with the crown's normal its foot saw only the lawn */
          vec3 d = uSun; float e = dot(q, d), path = max(-e + sqrt(max(e * e - dot(q, q) + 1.0, 0.0)), 0.0), own = exp(-1.6 * path);
          #ifdef BAKED
            #ifdef SHELL
            own = mix(0.12, 1.0, exp(-1.25 * path)) * (uOwn.x + uOwn.y * smoothstep(0.2, 0.7, ac.b));
            #else
            own = mix(0.2, 1.0, exp(-1.1 * path)) * (0.75 + 0.45 * smoothstep(0.25, 0.8, ac.b));
            #endif
          #endif
          
          #ifdef BAKED
            diffuseColor.rgb *= mix(vec3(1.0), clamp(mix(vC2, vC1, clamp(turned + ${V.shell ? '0.08 * (own - 1.7)' : '0.35 * (own - 0.45)'}, 0.0, 1.0)) / max(mix(vC2, vC1, turned), vec3(0.004)), 0.5, 2.0), 1.0 - gWood);     // the sunny side is further on
          #endif
          own = mix(own, max(own, 0.5), gWood);
          vCr = vec4(own, smoothstep(vI.z - 2.0, vI.z + 2.5, vI.w), ac.b, own); }`)
      .replace('#include <color_fragment>', '')
      .replace('#include <lights_physical_pars_fragment>', LEAF_LIGHT + '\n#define LEAFY\n#define leafShade (vI.z > 0.5 ? 1.0 - vCr.y : 0.0)\n')
      .replace('#include <normal_fragment_begin>', `
        float faceDirection = 1.0; vec3 wn = (viewMatrix * vec4(gWN, 0.0)).xyz; float jit = fract(ac.r * 7.3 + ac.b * 3.1) - 0.5;
        gLeafN = normalize(normalize(vViewPosition) + wn * 0.35 + vec3(jit, -jit, 0.0) * 1.1); vec3 normal = normalize(wn + gLeafN * 0.5), nonPerturbedNormal = normal; ${TRANS} gTrans *= uThin * (1.0 - gWood); gAtt = vCr.w * mix(${V.needle ? '0.55' : V.shell ? '0.5' : '0.16'}, 1.08, smoothstep(${V.needle || V.shell ? '0.1, 0.6' : '0.3, 0.9'}, ac.b)); { float y = clamp(vI.w / vI.x * uCrown.x / 1.6, 0.0, 2.999); gAtt *= mix(1.0, y < 1.0 ? mix(uFoot.x, uFoot.y, y) : y < 2.0 ? mix(uFoot.y, uFoot.z, y - 1.0) : mix(uFoot.z, uFoot.w, y - 2.0), gWood); } /* what its own crown lets through to the trunk, see footSun; the shadow map is read outside the crown */`)
      .replace('#include <lights_fragment_end>', LEAF_END)
      .replace('#include <aomap_fragment>', 'vec3 sky0 = reflectedLight.indirectDiffuse;' + LEAF_AO + `
        reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, sky0 * vCr.z * (uAmb + 0.7 * smoothstep(2.5, 5.0, vI.w)), gWood);`)      // as barkMaterial has it: what the leaves round a trunk scatter. Without it a trunk in another tree's shade went black where the far picture takes over;
  });
  patch(m, 'safe', SAFE);
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  d.onBeforeCompile = (sh) => {
    share(sh, { uC, uRes });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform vec3 uSun; ${FRAME(N)}`).replace('#include <begin_vertex>', billboard(N, true) + ' vec3 transformed = vec3(0.0);').replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(bw, 1.0); gl_Position = projectionMatrix * mvPosition;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${FETCH(N)}`).replace('#include <map_fragment>', 'diffuseColor.a *= impFetch(map).a;');
  };
  d.customProgramCacheKey = () => 'impDepth' + N;
  return { m, d };
}

// ---------------- off the paving ----------------
// Surveyed trees that stood in a walk or street: moved to the lawn beside it, or gone (data/tree_fixes.json, made by tools/foliage/settle.mjs)
export async function settleTrees(data, dir = 'data/') {
  const f = await fetch(dir + 'tree_fixes.json').then((r) => r.json()).catch(() => null); if (!f) return; const key = (x, y) => x.toFixed(1) + ',' + y.toFixed(1), to = new Map(f.move.map((m) => [key(m[0], m[1]), m])), gone = new Set(f.drop.map((d) => key(d[0], d[1])));
  data.trees = data.trees.filter((t) => !gone.has(key(t[0], t[1])));
  // round St. Mary's Lake: evergreen or not, trunks leaning over the water and the trees the list lacked, from LiDAR (tools/foliage/laketrees.py)
  const lake = await fetch(dir + 'lake_trees.json').then((r) => r.json()).catch(() => ({ kind: [], lean: [], add: [] })), kind = new Map(lake.kind.map((k) => [key(k[0], k[1]), k])), lean = new Map(lake.lean.map((l) => [key(l[0], l[1]), l]));
  const spruces = (t) => { if (t[3] && !t[4] && Math.hypot(t[0] + 715, t[1] + 120) < 75 && t[2] > 0.9) { t[4] = 'spruce'; t[5] = 'spruceO'; t[6] = [1.05, 1]; } }; // Carroll's Norway spruces, bare low down
  for (const t of data.trees) { const k = key(t[0], t[1]), m = to.get(k), l = lean.get(k); if (kind.has(k)) { const c = kind.get(k); t[3] = c[2]; if (c[3]) t[4] = c[3]; spruces(t); } if (l) { t.key = placeKey(t); t[0] = l[2]; t[1] = l[3]; t[7] = [l[4], l[5]]; } else if (m) { t.key = placeKey(t); t[0] = m[2]; t[1] = m[3]; } }
  for (const [x, y, h, con, sp, l] of lake.add) { const t = [x, y, h / 16, con, sp || undefined]; spruces(t); if (l) t[7] = l; data.trees.push(t); }
  // God Quad and South Quad the same way (tools/foliage/quadtrees.py), then the other quads and the avenue (areatrees.py), by the place where a tree stands now
  for (const quad of await Promise.all(['quad_trees.json', 'campus_trees.json'].map((n) => fetch(dir + n).then((r) => r.json()).catch(() => null)))) if (quad) { const cells = new Map(), cell = (x, y) => Math.floor(x / 2) * 100003 + Math.floor(y / 2); data.trees.forEach((t, i) => { const k = cell(t[0], t[1]), l = cells.get(k); if (l) l.push(t, i); else cells.set(k, [t, i]); });
    const at = (x, y) => { let b = null, n = 0, d = 1.6; const k = cell(x, y); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const l = cells.get(k + i * 100003 + j); if (l) for (let q = 0; q < l.length; q += 2) { const t = l[q], e = Math.hypot(t[0] - x, t[1] - y); if (e < d || (b && e === d && l[q + 1] < n)) { d = e; b = t; n = l[q + 1]; } } } return b; }; // the nearest within 1.6 m, of two as near the first in the list
    for (const [x, y, w] of quad.width) { const t = at(x, y); if (t) t[6] = [w, 1]; } for (const [x, y, con, sp] of quad.kind) { const t = at(x, y); if (t && !t[5] && (con !== t[3] || !t[4])) { t[3] = con; t[4] = sp || undefined; if (con) t[6] = undefined; } }
    const no = new Set(quad.drop.map(([x, y]) => at(x, y))); data.trees = data.trees.filter((t) => !no.has(t)); for (const [x, y, h, con, sp] of quad.add) data.trees.push([x, y, h / 16, con, sp || undefined]); }
}

export const needleLight = () => ({ uniforms: { uEye: U.eye, uSun: U.sun, uWind: G.wind, uThin: { value: 0.05 } }, sway: SWAY, dither: DITHER, light: LEAF_LIGHT, trans: TRANS, end: LEAF_END, ao: LEAF_AO });

// ---------------- the forest ----------------
// The trees start to grow in a worker while the page does something else (src/treework.js); buildEzTrees takes them when they are ready
let ahead = null; export function startTrees({ share = 1, lite = false, sunDir }) { const ids = VARIANTS.map((v, i) => i).filter((i) => !lite || PHONE.has(VARIANTS[i].id)); ahead = growAhead(THREE, ids, share, sunDir.clone().normalize().y, lite); }
export async function buildEzTrees(list, scene, renderer, { r0 = 34, r1 = 112, max0 = 34, max1 = 260, res = 176, frames = 8, share: sprayShare = 1, lite = false, dir = 'assets/tex/', sunDir, csm, data } = {}) {
  if (sunDir) U.sun.value.copy(sunDir).normalize(); if (lite) frames = Math.min(frames, 5);
  const small = (t, n) => { const c = document.createElement('canvas'), o = new THREE.CanvasTexture(c); c.width = c.height = n; c.getContext('2d').drawImage(t.image, 0, 0, n, n); o.wrapS = t.wrapS; o.wrapT = t.wrapT; o.colorSpace = t.colorSpace; o.anisotropy = t.anisotropy; o.onUpdate = () => drop(c); o.userData.size = n; return o; };
  const loader = new THREE.TextureLoader(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), get = (f, srgb) => loader.loadAsync(dir + f).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
  const barks = {}; const [tex, litter] = await Promise.all([loadSprays(dir + 'sprays.webp', lite), loadLitter(dir + 'litter.webp'), ...['oak', 'maple', 'smooth', 'pine'].map(async (n) => {
    const [map, nor] = await Promise.all([get(`bark_${n}_diff.webp`, true), get(`bark_${n}_nor.webp`)]), c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d'); g.drawImage(map.image, 0, 0, 8, 8); const p = g.getImageData(0, 0, 8, 8).data, a = [0, 0, 0]; for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) a[k] += p[i + k] / p.length * 4 / 255; drop(c);
    barks[n] = { map: lite ? small(map, 256) : map, nor: lite ? small(nor, 256) : nor, avg: new THREE.Color().setRGB(...a, THREE.SRGBColorSpace) }; })]);
  spray.map = tex; spray.litter = litter; if (!lite) spray.leaf = await get(/512\/$/.test(dir) ? '../../walks/512/leaves.webp' : '../walks/leaves.webp', true); spray.nor = await loader.loadAsync(dir + 'sprays_n.webp'); spray.nor.anisotropy = 4; if (lite) spray.nor = small(spray.nor, 512);
  const V = [];
  for (let i = 0; i < VARIANTS.length; i++) { if (lite && !PHONE.has(VARIANTS[i].id)) continue; V.push({ ...((await ahead?.(i)) || growTree(VARIANTS[i], i, sprayShare, U.sun.value.y, lite)), barkTex: barks[VARIANTS[i].bark] }); await new Promise((r) => setTimeout(r, 0)); } grown();

  // sun-blocking buildings, for light that reaches a tree without going through the shadow map
  const S = U.sun.value, sx = S.x / Math.hypot(S.x, S.z), sy = -S.z / Math.hypot(S.x, S.z), slope = S.y / Math.hypot(S.x, S.z);
  const blocks = (data?.buildings || []).filter((b) => b.bt !== 'roof' && b.h > 5).map((b) => { let R = 0; for (const p of b.o) R = Math.max(R, Math.hypot(p[0] - b.c[0], p[1] - b.c[1])); return { o: b.o, c: b.c, h: b.h + (b.rh || 0) * 0.5, R }; });
  const sunH = (x, y) => { let m = 0; for (const b of blocks) { const dx = b.c[0] - x, dy = b.c[1] - y, along = dx * sx + dy * sy; if (along < -b.R || along > 130 + b.R || Math.abs(dx * sy - dy * sx) > b.R || b.h < m) continue; for (let d = 4; d < b.h / slope && d < 130; d += 5) if (pip([x + sx * d, y + sy * d], b.o)) { m = Math.max(m, b.h - d * slope); break; } } return m; };

  const by = {}; for (const v of V) { (by[v.set || v.sp] || (by[v.set || v.sp] = [])).push(v); v.n = 0; }
  const tot = MIX.reduce((s, a) => s + a[1], 0), pickSp = (r) => { let x = r * tot; for (const [k, w] of MIX) if ((x -= w) <= 0) return k; return 'maple'; };
  const kerb = kerbs(data);
  const c1 = new THREE.Color(), c2 = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const trees = list.map((t) => { const i = placeKey(t); // chance goes by the place, not by the order of the list
    // t = [x, y, measured height / 16 m, conifer, species, named individual, [width, leaves], lean [east, north] per metre of height]
    const r = hash1(i * 7 + 13), h = t[2] * 16, named = SP[t[4]], g = (hash1(i * 11 + 2) + hash1(i * 13 + 4) + hash1(i * 17 + 6)) / 3;
    let shape, rk, turn;
    if (named) { [shape, rk] = named; turn = named[2] - (rk === 'maple' || rk === 'elm' ? 0.12 : 0.04) + (g - 0.5) * 2.4 * named[3]; if (/spruce|hemlock/.test(shape) && h > 5 && kerb(t[0], t[1]) < Math.min(4, h * 0.25)) shape = 'pine'; }
    else if (t[3]) { shape = conifer(hash1(i * 5 + 1), h, kerb(t[0], t[1])); rk = shape === 'bspruce' ? 'blue' : shape; turn = r; }
    else { shape = pickSp(hash1(i * 3 + 1)); if (h < 9 && (shape === 'sycamore' || shape === 'oak')) shape = 'linden'; if (shape === 'oak' && h < 19 && hash1(i * 37 + 2) < 0.4) shape = 'pinoak'; rk = shape; if (shape === 'red') shape = 'maple'; if (h < 9 && rk === 'linden' && r < 0.35) rk = 'red'; turn = 0.33 + (g - 0.5) * 2.7; if (rk === 'oak') turn -= 0.08; if (shape !== 'locust' && shape !== 'birch' && hash1(i * 31 + 9) < 0.12) rk = 'tan'; }
    if (rk === 'maple') { // no two maples in a row alike: clear yellow, some still half green, gold to orange, a few red
      const u = hash1(i * 47 + 3), w = hash1(i * 53 + 8); if (u < 0.36) { rk = 'mgold'; turn = 0.36 + 0.42 * w; } else turn = u < 0.5 ? 0.08 + 0.16 * w : u < 0.82 ? 0.36 + 0.28 * w : 0.68 + 0.2 * w; }
    let slim = 1; if (shape === 'pine' && h < 10.5 && by.spruce) { shape = 'spruce'; if (rk === 'spruce') rk = 'pine'; slim = kerb(t[0], t[1]) < h * 0.25 ? 0.72 : 0.92; } // the grown pine scaled down stood as a few thin tufts on a pole: a young conifer is closed to the ground, kept narrow beside a walk
    let girth = 1; if (!by[shape]) [shape, girth] = BORROW[shape]; const vs = by[shape]; let v = vs[0], bd = 1e9; for (const k of vs) { const d = Math.abs(Math.log(h / k.top)) + 0.12 * hash1(i * 19 + k.i); if (d < bd) { bd = d; v = k; } }
    v = (t[5] && V.find((k) => k.id === t[5])) || v; // a named individual
    if (v.con && !v.fans && !t[5] && v.sp !== 'pine' && by.limbed && h > 5 && v.cb * h / v.top < 2.1) { const reach = v.crown.r * slim * h / v.top; if (kerb(t[0], t[1]) < reach + 0.2) { v = by.limbed[0]; slim = 1; } }      // over a kerb or a walk the lower boughs are taken off
    const s = h / v.top, form = t[6] || [1, 1], wide = form[0] * slim * girth * s * (s < 0.8 ? 1.06 : 1) * (0.9 + 0.2 * hash1(i * 23 + 3)), gy = TER.h(t[0], t[1]) - 0.05; v.n++;
    const deep = rk === 'purple' ? 0.12 : 1; // a purple crown is so dark that the usual play of lightness made some of them black
    ramp(rk, turn + 0.13, c1, v.shell).offsetHSL((r - 0.5) * 0.015, 0, (hash1(i * 29) - 0.5) * 0.05 * deep); ramp(rk, turn - (v.shell ? 0.45 : 0.33), c2, v.shell);
    if (v.shell) { const a = (hash1(i * 61 + 7) - 0.68) * 0.026, b = -0.22 * hash1(i * 67 + 1), d = (hash1(i * 71 + 5) - 0.6) * 0.07 * deep; c1.offsetHSL(a, b, d); c2.offsetHSL(a, b * 0.7, d * 0.5); }          // each tree its own yellow: lemon, gold or dull straw
    if (v.con) { c1.multiplyScalar(v.sp === 'bspruce' ? 1.42 : v.sp === 'pine' ? 0.77 : v.sp === 'arbor' ? 0.72 : 0.98); if (v.sp === 'bspruce' || rk === 'blue') { c1.b *= 0.96; } else if (v.sp === 'pine') { c1.b *= 0.95; c2.b *= 0.95; } else if (rk === 'hemlock' || t[5]) { c2.multiplyScalar(1.35); /* the shade inside is green, not black; olive in the light, on photographs of the Grotto */ } else { c1.b *= 1.05; c2.r *= 0.95; c2.b *= 1.1; } c2.multiplyScalar(0.8); }          // this year's shoots are lighter than the needles behind them
    m4.compose(p.set(t[0], gy, -t[1]), q.setFromAxisAngle(up, r * Math.PI * 2), sc.set(wide, s, wide)); if (t[7]) { m4.elements[4] = t[7][0] * s; m4.elements[6] = -t[7][1] * s; }          // a trunk leaning out over the water
    // leaves keep their real size whatever the tree's scale
    return { x: t[0], y: t[1], z: -t[1], v, gy, h, cr: v.crown.r * wide, cy: v.crown.y * s, m: new Float32Array(m4.elements), c: [c1.r, c1.g, c1.b], c2: [c2.r, c2.g, c2.b], inst: [sunH(t[0], t[1]), 0, Math.min(1.7, Math.max(0.72, Math.pow(s, -0.55))) * (named?.[4] || 1) * form[1], v.fine ? 0.16 + Math.max(0, hash1(i * 41 + 5) * 1.5 - 0.6) * 0.7 : 0], cell: v.cells[0], con: !!v.con };
  });

  const quad = new THREE.PlaneGeometry(2, 2), first = csm?.lights[0].shadow.camera;
  const attrs = (g, cap, src) => { const o = {}; for (const k in g.attributes) o[k] = g.attributes[k]; const n = new THREE.InstancedBufferGeometry(); for (const k in o) n.setAttribute(k, o[k]); n.index = g.index; n.instanceCount = Infinity; n.boundingSphere = g.boundingSphere || null; n.boundingBox = g.boundingBox || null; if (src) { n.setAttribute('aCol2', src.aCol2); n.setAttribute('aInst', src.aInst); } else { n.setAttribute('aCol2', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3)); n.setAttribute('aInst', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)); } return n; };
  const mesh = (g, mat, cap, share) => { const m = new THREE.InstancedMesh(g, mat, cap); if (share) m.instanceMatrix = share.instanceMatrix; else m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.count = 0; m.name = 'tree'; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; scene.add(m); return m; };
  // shadow-only casters draw nothing in the main pass and pick their cascade
  const shadowOnly = (m, near) => { m.castShadow = true; m.userData.n = 0; m.onBeforeShadow = (r, o, c, sc2) => { m.count = near === (!first || sc2 === first) ? m.userData.n : 0; }; m.onAfterShadow = () => { m.count = 0; }; return m; };
  const put = (s, i, t) => { s.m.set(t.m, i * 16); s.c.set(t.c, i * 3); s.c2.set(t.c2, i * 3); s.i.set(t.inst, i * 4); };
  const slot = (leaf, wood, cap) => ({ leaf, wood, cap, n: 0, m: leaf.instanceMatrix.array, c: leaf.instanceColor.array, c2: leaf.geometry.attributes.aCol2.array, i: leaf.geometry.attributes.aInst.array });
  const send = (s, n) => { const g = s.leaf.geometry.attributes; for (const a of [s.leaf.instanceMatrix, s.leaf.instanceColor, g.aCol2, g.aInst]) { a.clearUpdateRanges(); if (n) { a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } } };
  for (const v of V) {
    if (!v.n) continue;
    for (const k of ['leaf0', 'leaf1', 'wood0', 'wood1']) { v[k].computeBoundingSphere(); v[k].computeBoundingBox(); }
    if (lite) for (const g of [v.leaf0, v.leaf1, v.wood0, v.wood1]) for (const a of [g.index, ...Object.values(g.attributes)]) if (a !== v.wood0.attributes.position && a !== v.wood1.attributes.position) a.onUpload(function () { release(this); }); // squirrels climb by the wood
    v.foot = footSun(v, lite ? 3 : 1 /* phones draw a third of the leaves, but shade as the whole crown does */); /* before the bake: phones let the arrays go once they are uploaded */ v.atlas = bakeImposter(renderer, v, tex, Math.round((v.imp ? v.imp / 176 * res : res * (v.top > 18 ? 1 : v.top > 9 ? 0.82 : 0.55)) / 16) * 16, frames);
    const near = leafMaterial(tex, v), mid = lite ? near : leafMaterial(tex, v, { mid: true }) /* near does all that mid does, at a few more operations a vertex */, bk = barkMaterial(v.barkTex, v, !lite), im = imposterMaterial(v.atlas, v), cap0 = Math.min(v.n, max0), cap1 = Math.min(v.n, max1 + 40);
    const pair = (lg, wg, mat, cap, sh) => { const l = mesh(attrs(lg, cap), mat.m, cap), w = mesh(wg, bk.m, cap, l); if (sh) { l.customDepthMaterial = mat.d; w.customDepthMaterial = bk.d; shadowOnly(l, true); shadowOnly(w, true); } if (lite) scene.add(l); /* behind the wood, whose points are still there to be read */ return slot(l, w, cap); };
    v.L0 = pair(v.leaf0, v.wood0, near, cap0); if (v.trunk) { v.trunk.computeBoundingSphere(); v.N = mesh(v.trunk, bk.m, cap0, v.L0.leaf); v.N.name = 'trunk'; v.N.visible = false; v.nearN = bk.near; } v.L1 = pair(v.leaf1, v.wood1, mid, cap1); v.SH = pair(v.leaf1, v.wood1, mid, cap1, true);
    v.SH.leaf.geometry.setDrawRange(0, Math.round(v.leaf1.index.count / 6 * CAST / KEEP) * 6);          // sprays are stored in rank order
    // of the crowns round the eye only those whose shadow can fall into the first cascade (src/cull.js asks before each picture of it)
    if (!lite && first) { const S = v.SH; S.list = []; const ball = new THREE.Sphere(); S.leaf.userData.choose = (cast, i) => { if (i) return false; S.n = 0; for (const t of S.list) { ball.center.set(t.x, t.gy + t.h / 2, t.z); ball.radius = Math.hypot(t.h / 2, t.cr * 1.6) + 1; if (cast(ball)) put(S, S.n++, t); } S.leaf.userData.n = S.wood.userData.n = S.n; send(S, S.n); return S.n > 0; }; S.wood.userData.choose = (cast, i) => !i && S.n > 0; }
    const f = mesh(attrs(quad, v.n), im.m, v.n); f.customDepthMaterial = im.d; f.castShadow = true; f.onBeforeShadow = (r, o, c, sc2) => { f.count = !first || sc2 === first ? f.userData.n : 0; }; f.onAfterShadow = () => { f.count = f.userData.n; }; f.userData.n = 0; v.F = slot(f, null, v.n);
    if (first) { const a = shadowOnly(mesh(attrs(quad, v.n), im.m, v.n), false); a.customDepthMaterial = im.d; a.userData.n = v.n; v.A = slot(a, null, v.n); let k = 0; for (const t of trees) if (t.v === v) put(v.A, k++, t); send(v.A, v.n); }
    await new Promise((r) => setTimeout(r, 0));
  }
  if (lite) { tex.source.data = { width: tex.image.width, height: tex.image.height, data: null }; for (const m of tex.mipmaps) m.data = null; } // the pictures above have put it on the graphics card
  const used = V.filter((v) => v.n), last = new THREE.Vector3(1e9, 0, 0), look = new THREE.Vector3(), lastLook = new THREE.Vector3(), near = [], moving = new Set(), FADE = 0.7; let sortT = 1e9;
  const needles = lite || !used.some((v) => v.needle) ? null : buildNeedles(used.filter((v) => v.needle), scene, needleLight());
  const api = { needles, trees, near, update, rings(a, b) { r0 = a; r1 = b; last.x = 1e9; sortT = 1; }, variants: V.map((v) => `${v.id} x${v.n} ${Math.round((v.leaf0.index.count + v.wood0.index.count) / 3000)}k/${Math.round((v.leaf1.index.count + v.wood1.index.count) / 3000)}k tris`), stats: () => used.map((v) => [v.id, v.L0.n, v.L1.n, v.SH.n, v.F.n]) };
  // Which trees are near, and the impostors: only when the camera has moved
  // A tree is either near or far. It changes over within FADE seconds of passing the ring, spray by spray, and turns back only 7 % further in: at rest none is half way.
  const poke = (a, i, f) => { a.array[i * 4 + 1] = f; a.addUpdateRange(i * 4, 4); a.needsUpdate = true; };
  function change(dt) {
    let done = false; for (const t of moving) { t.f = Math.min(1, Math.max(0, t.f + (t.far ? dt : -dt) / FADE)); t.inst[1] = t.f; poke(t.v.F.leaf.geometry.attributes.aInst, t.fi, t.f); if (t.mb) poke(t.mb.leaf.geometry.attributes.aInst, t.mi, t.f); if (t.f === (t.far ? 1 : 0)) { moving.delete(t); done = true; } }
    if (done) { let k = 0; for (const t of near) if (t.f < 1) near[k++] = t; near.length = k; } return done;
  }
  function sort(cam, snap) {
    near.length = 0; const R = r1 + 12, R2 = R * R; let n0 = 0;
    for (const t of trees) { const dx = t.x - cam.x, dy = t.gy + t.cy - cam.y, dz = t.z - cam.z; t.d = dx * dx + dy * dy + dz * dz; if (t.d < R2) near.push(t); }
    near.sort((a, b) => a.d - b.d); while (n0 < near.length && near[n0].d < r0 * r0) n0++;
    // too many close trees (the lake woods): pull the rings in rather than overflow
    const lim1 = near.length > max1 ? Math.sqrt(near[max1 - 1].d) : r1, lim0 = n0 > max0 ? Math.sqrt(near[max0 - 1].d) : r0, e1 = Math.min(r1, lim1), e0 = Math.min(r0, lim0, e1 * 0.8);
    U.lod.value.set(e0 * 0.6, e0, e1 * 0.86, e1); const out2 = e1 * e1, in2 = out2 * 0.865;
    for (const t of trees) { const far = t.d > (t.far && !snap ? in2 : out2); if (snap || t.far === undefined || t.d >= R2) { t.f = far ? 1 : 0; moving.delete(t); } else if (far !== t.far) moving.add(t); t.far = far; t.inst[1] = t.f; }
    for (const v of used) { v.F.n = 0; v.SH.n = 0; if (v.SH.list) v.SH.list.length = 0; }
    for (const t of trees) if (t.f > 0 || t.far) { t.fi = t.v.F.n; put(t.v.F, t.v.F.n++, t); }
    let i = 0; for (const t of near) { if (t.f === 1 && t.far) continue; near[i] = t; if (t.v.SH.n < t.v.SH.cap) { t.v.SH.list?.push(t); put(t.v.SH, t.v.SH.n++, t); } i++; } near.length = i;
    for (const v of used) { v.F.leaf.count = v.F.leaf.userData.n = v.F.n; send(v.F, v.F.n); v.SH.leaf.userData.n = v.SH.wood.userData.n = v.SH.n; send(v.SH, v.SH.n); }
  }
  // Which of the near ones are in view: also when it turns
  function cull(cam, camera) {
    for (const v of used) { v.L0.n = 0; v.L1.n = 0; }
    const e0 = U.lod.value.y ** 2, tan = camera ? Math.tan(Math.min(1.45, Math.atan(Math.tan(camera.fov * 0.00873) * Math.hypot(camera.aspect, 1)) + 0.12)) : 9, flat = Math.hypot(look.x, look.z), steep = !camera || Math.abs(look.y) > 0.75, lx = look.x / (flat || 1), lz = look.z / (flat || 1);
    // the few trunks one can walk up to go first, in their fine form
    let R = 12; const by = []; if (!lite) { for (const t of near) { if (!t.v.trunk) continue; const dx = t.x - cam.x, dz = t.z - cam.z, a = dx * lx + dz * lz; t.b = Math.hypot(dx, dz); if (t.b < R + 1.6 && (steep || (a > -2 && Math.abs(dx * lz - dz * lx) < Math.max(0, a) * tan + 3))) by.push(t); } by.sort((a, b) => a.b - b.b); let k = 0, sum = 0; while (k < by.length && (sum += by[k].v.trunk.index.count) < 180000) k++; if (k < by.length) { R = Math.min(R, by[k].b - 1.6); by.length = k; } /* 60,000 triangles in all */ U.near.value = Math.max(1, R); }
    for (const t of by) if (t.d < e0 && t.v.L0.n < t.v.L0.cap) { t.mb = t.v.L0; t.mi = t.mb.n; put(t.mb, t.mb.n++, t); } else t.mb = null;
    for (const v of used) if (v.N) { v.N.count = v.nearN.x = v.L0.n; v.N.visible = v.L0.n > 0; }
    for (const t of near) {
      if (by.includes(t) && t.mb) continue; t.mb = null; const dx = t.x - cam.x, dz = t.z - cam.z, a = dx * lx + dz * lz, s = Math.abs(dx * lz - dz * lx), pad = t.cr * 1.6 + 1.5; if (!steep && (a < -pad || s > Math.max(0, a) * tan + pad * (1 + tan * 0.4))) continue;
      const b = t.d < e0 ? t.v.L0 : t.v.L1; if (b.n < b.cap) { t.mb = b; t.mi = b.n; put(b, b.n++, t); }
    }
    for (const v of used) for (const b of [v.L0, v.L1]) { b.leaf.count = b.wood.count = b.n; b.leaf.visible = b.wood.visible = b.n > 0; send(b, b.n); }
  }
  function update(dt, cam, camera) {
    U.eye.value.copy(cam); sortT += dt; if (camera) camera.getWorldDirection(look);
    const moved = sortT > 0.12 && last.distanceToSquared(cam) > 1.4; if (moved) { const snap = last.distanceToSquared(cam) > 625; sortT = 0; last.copy(cam); sort(cam, snap); }
    const done = moving.size > 0 && change(Math.min(dt, 0.1));
    if (moved || done || lastLook.distanceToSquared(look) > 4e-4) { lastLook.copy(look); cull(cam, camera); }
    needles?.update(dt, cam, near, look, U.lod.value, KEEP, GROW);
  }
  return api;
}
