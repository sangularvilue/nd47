// Lawn assets: tufts of real blades at three levels, clover / dandelion / plantain / seed-head accents, one blade atlas for all of them, and a
// ground texture set baked from the very same tufts seen from above (tools/turf). Blades and ground share one light function, so the join
// between them cannot be seen. In the campus this module adds nothing by itself: src/grass.js and src/ground.js import the pieces below.
//
//   turfTuft(level, rng)  -> { position (side, t, blade no), aB (offset xy, heading, random) }   same layout as the instanced fields expect
//   turfAccent(kind, rng) -> { position [m], normal, uv }                 'clover' | 'dandelion' | 'bloom' | 'clock' | 'plantain' | 'seed' | 'leaves'
//   TURF_BLADE_GLSL  vertex: turfStrip(), turfBlade()      TURF_FACE_GLSL  fragment: turfFace()      TURF_LIGHT_GLSL  fragment: light model
//   turfLit(shader)       installs the light model in any MeshStandardMaterial shader; set tfN, tfT, tfFar, tfTr, tfK before the lights run
//   loadTurf(lite)        -> { c, n, mean } atlas textures;  loadTurfGround(name, lite) -> { c, n } one layer of src/ground.js as plain textures ('lawn' | 'straw' | 'soil')
import { small } from '../small.js';
import * as THREE from 'three';
import { patch, installMaterial, G } from '../materials.js';
import { mulberry } from '../geo.js';

export const TURF = {
  tile: 1.9,                                 // metres covered by one ground tile
  height: 0.062,                             // mown canopy height; t = height above soil / this
  mean: [0.1, 0.1, 0.1],                     // mean linear colour of the visible canopy in the bake (filled from assets/turf/turf.json)
  tint: [0.116, 0.170, 0.045],               // the same canopy in mid-October Indiana green: what the shaders should average to
  // [blades a tuft, segments, tuft radius m, pointed]
  levels: [[14, 3, 0.045], [8, 2, 0.075], [6, 1, 0.20]],
  // recommended nested fields per quality: [level, field size m, tufts per m2]
  fields: { ultra: [[0, 5, 230], [1, 15, 92], [2, 52, 14]], high: [[1, 11, 105], [2, 34, 18]], low: [[1, 7, 80], [2, 22, 14]], lite: [[2, 14, 22]] },
};

// ---------------- meshes ----------------
export function turfTuft(level, rng) {
  const [blades, seg] = TURF.levels[level], position = [], aB = [];
  for (let b = 0; b < blades; b++) {
    const r = Math.sqrt((b + rng()) / blades), a = rng() * 6.283, B = [Math.cos(a) * r, Math.sin(a) * r, a + (rng() - 0.5) * 3.2, rng()]; // blades lean outwards more often than not
    const put = (s, t) => { position.push(s, t, b); aB.push(...B); };
    for (let i = 0; i < seg; i++) { const t0 = i / seg, t1 = (i + 1) / seg; put(-1, t0); put(1, t0); if (level === 2) put(0, 1); else { put(1, t1); put(-1, t0); put(1, t1); put(-1, t1); } }
  }
  return { position, aB };
}
// Broad-leaved lodgers. Real metres, origin at the soil.
export function turfAccent(kind, rng) {
  const position = [], normal = [], uv = [], a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
  const quad = (P, T) => { a.subVectors(P[1], P[0]); b.subVectors(P[3], P[0]); n.crossVectors(a, b).normalize(); if (n.y < 0) n.negate(); for (const i of [0, 1, 2, 0, 2, 3]) { position.push(P[i].x, P[i].y, P[i].z); normal.push(n.x, n.y, n.z); uv.push(...T[i]); } };
  const px = (x, y) => [x / 1024, 1 - y / 1024], V = (x, y, z) => new THREE.Vector3(x, y, z);
  // a leaf laid along an arc: atlas box, length, width, heading, rise and droop
  const leaf = (box, L, W, h, rise, droop, seg = 3, y0 = 0.004) => { const c = Math.cos(h), s = Math.sin(h), at = (t, w) => { const r = L * t * (1 - 0.12 * t), y = y0 + L * (rise * t - droop * t * t); return V(c * r - s * w, Math.max(0.003, y + Math.abs(w) * 0.25), s * r + c * w); };
    for (let i = 0; i < seg; i++) { const t0 = i / seg, t1 = (i + 1) / seg, y = (t) => box[1] + box[3] * (1 - t); for (const e of [-1, 1]) { const x0 = box[0] + box[2] / 2, x1 = x0 + e * box[2] / 2; quad([at(t0, 0), at(t0, e * W / 2), at(t1, e * W / 2), at(t1, 0)], [px(x0, y(t0)), px(x1, y(t0)), px(x1, y(t1)), px(x0, y(t1))]); } } };
  const disc = (box, r, x, y, z, tilt, h, dome = 0) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, h, 0, 'YXZ')), c = V(0, dome, 0).applyQuaternion(q).add(V(x, y, z)), R = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => V(u * r, 0, v * r).applyQuaternion(q).add(V(x, y, z))), T = [[0, 1], [1, 1], [1, 0], [0, 0]].map(([u, v]) => px(box[0] + u * box[2], box[1] + v * box[2])), m = px(box[0] + box[2] / 2, box[1] + box[2] / 2);
    for (let i = 0; i < 4; i++) { const j = (i + 1) & 3; n.crossVectors(a.subVectors(R[i], c), b.subVectors(R[j], c)).normalize(); if (n.y < 0) n.negate(); for (const [P, t] of [[c, m], [R[i], T[i]], [R[j], T[j]]]) { position.push(P.x, P.y, P.z); normal.push(n.x, n.y, n.z); uv.push(...t); } } };
  const stalk = (x0, z0, x1, y1, z1, w, strip = 2) => { const u = (strip * 64 + 20) / 1024; for (const [ex, ez] of [[w, 0], [0, w]]) quad([V(x0 - ex, 0, z0 - ez), V(x0 + ex, 0, z0 + ez), V(x1 + ex * 0.8, y1, z1 + ez * 0.8), V(x1 - ex * 0.8, y1, z1 - ez * 0.8)], [[u, 0.6], [u + 0.02, 0.6], [u + 0.02, 0.8], [u, 0.8]]); };
  if (kind === 'clover') for (let i = 0; i < 7; i++) { const r = 0.055 * Math.sqrt(rng()), h = rng() * 6.283, x = Math.cos(h) * r, z = Math.sin(h) * r, y = 0.026 + rng() * 0.030, ox = x + (rng() - 0.5) * 0.02, oz = z + (rng() - 0.5) * 0.02; stalk(ox, oz, x, y, z, 0.0006); disc([0, 512 + 256 * (rng() < 0.35), 256], 0.0095 + rng() * 0.006, x, y, z, 0.1 + rng() * 0.4, rng() * 6.283, -0.003); }
  else if (kind === 'leaves') for (let i = 0; i < 4; i++) { // three leaves and now and then a twig, lying on the blade tips
    const k = i < 3 ? Math.floor(rng() * 5) : 5, B = [768 + 128 * (k & 1), 640 + 128 * (k >> 1)], r = (k < 5 ? 0.032 + rng() * 0.026 : 0.06 + rng() * 0.05), h = rng() * 6.283, c = Math.cos(h) * r, s = Math.sin(h) * r, x0 = (rng() - 0.5) * 1.3, z0 = (rng() - 0.5) * 1.3, tx = (rng() - 0.5) * 0.7, tz = (rng() - 0.5) * 0.7, cup = k < 5 ? 0.25 + rng() * 0.45 : 0, y0 = 0.05 + rng() * 0.012;
    const at = (u, v) => V(x0 + c * u - s * v, y0 + r * (tx * u + tz * v + cup * (u * u * 0.7 + v * v * 0.3)), z0 + s * u + c * v), uvAt = (u, v) => px(B[0] + 64 + u * 63, B[1] + 64 + v * 63), n = k < 5 ? [-1, 0, 1] : [-1, 1];
    for (let a1 = 0; a1 + 1 < n.length; a1++) for (let b1 = 0; b1 + 1 < n.length; b1++) { const q = [[n[a1], n[b1]], [n[a1 + 1], n[b1]], [n[a1 + 1], n[b1 + 1]], [n[a1], n[b1 + 1]]]; quad(q.map((w) => at(...w)), q.map((w) => uvAt(...w))); } }
  else if (kind === 'plantain') for (let i = 0; i < 7; i++) leaf([512, 512, 128, 512], 0.07 + rng() * 0.05, 0.034 + rng() * 0.012, i * 2.4 + rng() * 0.5, 0.45 + rng() * 0.3, 0.45);
  else if (kind === 'seed') for (let i = 0; i < 3; i++) { const h = rng() * 6.283, x = (rng() - 0.5) * 0.05, z = (rng() - 0.5) * 0.05, H = 0.07 + rng() * 0.035, W = 0.0085, dx = (rng() - 0.5) * 0.03, dz = (rng() - 0.5) * 0.03, c = Math.cos(h) * W, s = Math.sin(h) * W, X = 640 + 64 * (rng() < 0.5); for (const [ex, ez] of [[c, s], [-s, c]]) quad([V(x - ex, 0, z - ez), V(x + ex, 0, z + ez), V(x + dx + ex, H, z + dz + ez), V(x + dx - ex, H, z + dz - ez)], [px(X, 1023), px(X + 64, 1023), px(X + 64, 513), px(X, 513)]); }
  else {
    for (let i = 0; i < 10; i++) leaf([rng() < 0.5 ? 256 : 384, 512, 128, 512], 0.075 + rng() * 0.05, 0.020 + rng() * 0.009, i * 2.4 + rng() * 0.6, 0.35 + rng() * 0.35, 0.35 + rng() * 0.15);
    if (kind === 'bloom') { stalk(0, 0, 0.012, 0.058, 0.006, 0.0014); disc([768, 512, 128], 0.018, 0.012, 0.058, 0.006, 0.25, 1, 0.006); }
    if (kind === 'clock') { stalk(0, 0, -0.01, 0.105, 0.008, 0.0013); for (let k = 0; k < 3; k++) disc([896, 512, 128], 0.019, -0.01, 0.113, 0.008, k * 1.05, k * 2.1); }
  }
  return { position, normal, uv };
}

// ---------------- shaders ----------------
export const TURF_BLADE_GLSL = `
  // which of the 16 painted blades: dry = share of dead ones
  float turfStrip(float r, float dry) { if (r < dry) return 13.0 + floor(min(r / dry, 0.999) * 3.0); r = (r - dry) / (1.0 - dry); return r < 0.88 ? floor(r / 0.88 * 9.0) : 9.0 + floor(min((r - 0.88) / 0.12, 0.999) * 4.0); }
  // One blade as an arc of constant length. p = (side, t), L length, a0 tilt from the vertical at the soil, k further bend, w half width.
  // toCam (plan) and px (metres a pixel covers here) turn and widen thin blades just enough not to flicker.
  void turfBlade(vec2 p, float L, float a0, float k, float head, float w, float cut, float strip, vec2 toCam, float px, float face, out vec3 o, out vec3 n, out vec3 s, out vec2 uv) {
    float t = p.y, a = a0 + k * t; k = abs(k) < 0.02 ? 0.02 : k; a = a0 + k * t; vec2 d = vec2(cos(head), sin(head));
    float x = (cos(a0) - cos(a)) / k, y = (sin(a) - sin(a0)) / k;
    vec2 sd = vec2(-d.y, d.x), fc = vec2(-toCam.y, toCam.x); fc *= dot(sd, fc) < 0.0 ? -1.0 : 1.0; sd = normalize(mix(sd, fc, face));
    vec3 tg = vec3(d.x * sin(a), cos(a), d.y * sin(a)); s = vec3(sd.x, 0.0, sd.y); n = normalize(cross(tg, s)); if (n.y < 0.0) { n = -n; }
    float prof = mix(0.62, 1.0, smoothstep(0.0, 0.3, t)) * mix(max(0.05, sqrt(max(0.0, 1.0 - t * t * t))), 1.0 - 0.22 * t * t, cut);
    o = vec3(d.x * x * L, y * L, d.y * x * L) + s * p.x * max(w * prof, px * mix(1.0, 0.35, t));
    uv = vec2((strip + 0.5 + p.x * 0.45) / 16.0, 0.504 + 0.492 * t);
  }
  vec3 turfVary(float r1, float r2) { return mix(vec3(0.68, 0.80, 0.90), vec3(1.32, 1.20, 1.10), r1) * (0.90 + 0.20 * r2); } // no two blades alike; averages 1`;
export const TURF_FACE_GLSL = `
  // painted surface of a blade or leaf at uv: colour relative to the canopy mean, normal, light let through
  uniform sampler2D uTfC, uTfN; uniform vec3 uTfMean;
  vec4 turfFace(vec2 uv, vec3 n, vec3 s, float fold, out vec3 wn, out float tr) {
    vec4 c = texture2D(uTfC, uv); vec3 m = texture2D(uTfN, uv).xyz; vec2 k = (m.xy * 2.0 - 1.0) * 1.3; k.x += fold; wn = normalize(n + s * k.x + cross(s, n) * k.y); tr = m.z; return vec4(c.rgb / uTfMean, c.a);
  }`;
// Light in a sward. Near: each blade reflects on the sunny side, lets a yellower light through on the other, and is shaded by what stands
// above it (Beer's law along the sun). Far: the exact average of the same thing over blades of every orientation (Ross / Monsi-Saeki), so
// blades and ground converge to one brightness from every direction, including the glow against the sun.
export const TURF_LIGHT_GLSL = `
  float tfT = 1.0, tfFar = 0.0, tfTr = 0.8, tfK = 1.0; vec3 tfN = vec3(0.0, 1.0, 0.0), tfUp = vec3(0.0, 1.0, 0.0); vec2 tfLay = vec2(0.0); // tfUp: the lie of the ground; tfLay: which way (world x, z) the blades are combed
  float turfFar(float d) { return smoothstep(3.0, 16.0, d); }
  void RE_Direct_Turf(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
    if (tfK < 0.999) { ReflectedLight z = ReflectedLight(vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0)); RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, z); reflectedLight.directDiffuse += z.directDiffuse * (1.0 - tfK); reflectedLight.directSpecular += z.directSpecular * (1.0 - tfK); if (tfK < 0.001) return; }
    vec3 L = directLight.direction, V = geometryViewDir, up = normalize((viewMatrix * vec4(tfUp, 0.0)).xyz), N = normalize((viewMatrix * vec4(tfN, 0.0)).xyz);
    float m0 = dot((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, L); if (m0 <= 0.0) return; float mS = max(dot(up, L), 0.03); float mV = max(dot(up, V), 0.05), cg = clamp(dot(L, V), -0.9999, 0.9999), g = acos(cg), sg = sqrt(1.0 - cg * cg);
    float nv = dot(N, V), nl = dot(N, L) * (nv < 0.0 ? -1.0 : 1.0);
    vec2 fb = mix(vec2(max(nl, 0.0), max(-nl, 0.0)) * 0.74 + 0.16, vec2(sg + (3.14159 - g) * cg, sg - g * cg) * 0.2122, tfFar);
    float vis = mix(exp(-0.52 * max(1.0 - tfT, 0.0) / (mS + 0.05)), mix(mS / (mS + 0.5 * mV + 0.22), 1.0, 0.35 * exp(-5.0 * g)), tfFar);
    vec2 vh = normalize((vec4(V, 0.0) * viewMatrix).xz + 1e-5); float comb = 1.0 - 0.34 * dot(tfLay, vh) * (1.0 - 0.6 * mV);              // combed away from the eye shows its lit faces
    vec3 E = directLight.color * tfK * mix(0.52, 0.65, tfFar) /* a lawn gives back about a tenth of the light, a little more from afar, where only the tips are seen (measured in open panoramas of mown lawns: 0.09 at 3 m, 0.12 at 18 m); the gains below were set for a dimmer sun */ * pow(clamp(mS / max(m0, 0.05), 0.0, 2.5), 0.7) * comb, c = material.diffuseColor; // a bank turned to the low sun takes far more of it
    reflectedLight.directDiffuse += E * c * 0.31831 * (vis * (fb.x * 1.65 + fb.y * tfTr * vec3(2.45, 2.10, 0.85)) + 0.65 * mS * mix(0.35 + 0.65 * clamp(tfT, 0.0, 1.0), 0.8, tfFar));
    // waxy sheen
    vec3 H = normalize(L + V); float fr = 0.035 + 0.965 * pow(1.0 - clamp(dot(L, H), 0.0, 1.0), 5.0), nh = abs(dot(N, H)), a = 0.10, dd = nh * nh * (a - 1.0) + 1.0;
    reflectedLight.directSpecular += E * vis * fr * mix(min(a / (3.14159 * dd * dd), 4.0) * 0.16 * step(0.0, nl), 0.045, max(tfFar, 0.25));
  }`;
export function turfLit(sh) {
  // A low sun reaches some 20 cm into a standing sward, so shadows on grass have no crisp edge: widen the smallest penumbra of src/shadows.js there
  sh.fragmentShader = sh.fragmentShader.replace('#include <shadowmap_pars_fragment>', () => 'float tfPen = 0.0;\n' + THREE.ShaderChunk.shadowmap_pars_fragment.replace('gap * 0.0062, 1.1 * texel,', 'gap * 0.0062, max( 1.1 * texel, tfPen ),')).replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + TURF_LIGHT_GLSL + '\n#undef RE_Direct\n#define RE_Direct RE_Direct_Turf\n')
    .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      { float ao = mix(1.0, mix(mix(0.50, 1.75, clamp(tfT, 0.0, 1.0)), 1.45, tfFar), tfK); /* above 1: skylight comes through the blades too, with the same gain as the sun */ reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= mix(1.0, 0.30 * ao, tfK); }`);
}

// ---------------- textures ----------------
const get = (u, srgb, aniso = 8) => new THREE.TextureLoader().loadAsync(u).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
export async function loadTurf(lite, dir = 'assets/turf/') {
  const d = dir + (small(lite) ? '512/' : ''), [c, n, j] = await Promise.all([get(d + 'blades_c.webp', true), get(d + 'blades_n.webp', false), fetch(dir + 'turf.json').then((r) => r.json())]);
  TURF.mean = j.mean; c.wrapS = c.wrapT = n.wrapS = n.wrapT = THREE.ClampToEdgeWrapping; return { c, n, mean: new THREE.Vector3(...j.mean) };
}
export async function loadTurfGround(name, lite, dir = 'assets/tex/') { const d = dir + (small(lite) ? '512/' : '') + 'ground/', [c, n] = await Promise.all([get(`${d}${name}_c.webp`, true), get(`${d}${name}_n.webp`, false)]); return { c, n }; }

// ---------------- test sample ----------------
const NOISE = `
  float tfH(vec2 p) { vec3 a = fract(vec3(p.xyx) * 0.1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
  float tfV(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(tfH(i), tfH(i + vec2(1, 0)), f.x), mix(tfH(i + vec2(0, 1)), tfH(i + 1.0), f.x), f.y); }
  uniform vec3 uTfTint;
  vec3 sampleTint(vec2 q, out float dry, out float bare) { // stands in for lawnTint() and the wear map
    float a = tfV(q / 5.3), b = tfV(q / 1.1 + 7.0), c = tfV(q / 0.31 + 3.0); dry = smoothstep(0.45, 0.95, a * 0.6 + b * 0.4) * 0.28; vec2 w = q - vec2(SPOT); bare = smoothstep(0.75, 0.2, length(w * vec2(1.0, 1.6)) + (b - 0.5) * 0.5 + (c - 0.5) * 0.45);
    return uTfTint * mix(vec3(0.86, 0.93, 0.92), vec3(1.16, 1.06, 1.0), a * 0.55 + b * 0.45) * (0.86 + 0.28 * c) * (0.88 + 0.24 * tfV(q / 17.0)) * (0.95 + 0.10 * smoothstep(-0.25, 0.25, sin(dot(q + (a - 0.5) * 0.5, vec2(0.966, 0.259)) * 2.067)));
  }`;
async function sample(ctx) {
  const { THREE: T3, TER, scene, lite } = ctx, P = [0, -60], at = '../assets/turf/', gd = '../assets/tex/', q = lite ? 'lite' : ctx.quality;
  const [atlas, lawn, straw, soil] = await Promise.all([loadTurf(lite, at), loadTurfGround('lawn', lite, gd), loadTurfGround('straw', lite, gd), loadTurfGround('soil', lite, gd)]);
  const noise = NOISE.replace('SPOT', `${(P[0] + 1.3).toFixed(1)}, ${(P[1] + 1.2).toFixed(1)}`), tint = { value: new T3.Vector3(...TURF.tint) }, group = new T3.Group(), rng = mulberry(9), uCam = { value: new T3.Vector3() }, uPx = { value: 0.001 }, fields = [];
  // terrain heights near the sample as a texture, so blades stand where the ground is drawn
  const HN = 64, hd = new Float32Array(HN * HN); for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) hd[j * HN + i] = TER.h(P[0] - 64 + i * 2, P[1] - 64 + j * 2); const ht = new T3.DataTexture(hd, HN, HN, T3.RedFormat, T3.FloatType); ht.needsUpdate = true;
  const HG = `uniform sampler2D uHt; float gH(vec2 q) { vec2 f = (q - vec2(${P[0] - 64}.0, ${P[1] - 64}.0)) * 0.5; ivec2 i = clamp(ivec2(floor(f)), ivec2(0), ivec2(${HN - 2})); f = clamp(f - vec2(i), 0.0, 1.0); return mix(mix(texelFetch(uHt, i, 0).r, texelFetch(uHt, i + ivec2(1, 0), 0).r, f.x), mix(texelFetch(uHt, i + ivec2(0, 1), 0).r, texelFetch(uHt, i + ivec2(1, 1), 0).r, f.x), f.y); }`;
  const U = (sh) => Object.assign(sh.uniforms, { uTfC: { value: atlas.c }, uTfN: { value: atlas.n }, uTfMean: { value: atlas.mean }, uTfTint: tint, uHt: { value: ht }, uCam, uPx, uTime: G.time });

  // --- ground
  const gm = patch(new T3.MeshStandardMaterial({ roughness: 0.9 }), 'turfground', (sh) => {
    U(sh); Object.assign(sh.uniforms, { l0: { value: lawn.c }, n0: { value: lawn.n }, l1: { value: straw.c }, n1: { value: straw.n }, l2: { value: soil.c }, n2: { value: soil.n } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP; uniform sampler2D l0, n0, l1, n1, l2, n2; uniform vec3 uTfMean; vec3 gN; float gT, gK, gR; ${noise}
      void two(sampler2D a, sampler2D b, vec2 u, float t, out vec3 c, out vec4 n) { const mat2 M = mat2(0.8, 0.6, -0.6, 0.8); c = mix(texture2D(a, u).rgb, texture2D(a, M * u + 0.37).rgb, t); vec4 m = texture2D(b, M * u + 0.37); m.xy = (m.xy * 2.0 - 1.0) * M * 0.5 + 0.5; n = mix(texture2D(b, u), m, t); n.a = (n.a - 0.4) / 0.6; }`)
      .replace('#include <map_fragment>', `{
        vec2 q = vec2(vP.x, -vP.z), u = q / ${TURF.tile.toFixed(2)}; float dry, bare, bl = smoothstep(0.4, 0.6, tfV(q / 2.3)); vec3 tint = sampleTint(q, dry, bare), c, c1; vec4 n, m;
        two(l0, n0, u, bl, c, n); c *= tint * 5.0; gK = 1.0;
        float th = clamp(dry * 0.9 + smoothstep(0.05, 0.45, bare) * 1.1, 0.0, 1.0); if (th > 0.01) { two(l1, n1, u, bl, c1, m); c1 *= vec3(0.265, 0.215, 0.115) * 5.0; float k = smoothstep(-0.18, 0.18, m.a * 0.55 - n.a + (th * 1.7 - 0.62)); c = mix(c, c1, k); n = mix(n, m, k); }
        if (bare > 0.02) { two(l2, n2, u, bl, c1, m); c1 *= vec3(0.098, 0.070, 0.046) * 5.0; float k = smoothstep(-0.15, 0.15, m.a - n.a * 0.6 + (bare * 1.9 - 1.25)); c = mix(c, c1, k); n = mix(n, m, k); gK = 1.0 - k; }
        diffuseColor.rgb = c; gT = n.a; gR = n.b; vec2 s = n.xy * 2.0 - 1.0; gN = normalize(vec3(s.x, sqrt(max(0.05, 1.0 - dot(s, s))), -s.y));
      }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(gN + vec3(0.0, gK, 0.0)), 0.0)).xyz); tfN = gN; tfT = gT; tfK = gK; tfPen = 0.17 * gK; tfTr = 0.7; tfFar = turfFar(length(vViewPosition));'); turfLit(sh);
  }); installMaterial(gm, null);
  const gg = new T3.PlaneGeometry(120, 120, 60, 60); gg.rotateX(-Math.PI / 2); gg.translate(P[0], 0, -P[1]); { const p = gg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, TER.h(p.getX(i), -p.getZ(i))); } gg.computeVertexNormals(); const gmesh = new T3.Mesh(gg, gm); gmesh.receiveShadow = true; group.add(gmesh);

  // --- blades
  const place = (inner, size) => `vec2 cb = uC - ${size.toFixed(1)} * 0.5, wp = cb + mod(aOff.xy - cb, ${size.toFixed(1)}); vec2 e = abs(wp - uC) / ${(size / 2).toFixed(2)}; float fade = 1.0 - smoothstep(0.66, 0.98, max(e.x, e.y));
    ${inner ? `e = abs(wp - uC1) / ${(inner.size / 2).toFixed(2)}; fade *= smoothstep(0.66, 0.98, max(e.x, e.y));` : ''}`;
  const scatter = (geo, n, size) => { const o = new Float32Array(n * 3), m = Math.ceil(Math.sqrt(n)); for (let i = 0; i < n; i++) { o[i * 3] = ((i % m) + rng()) / m * size; o[i * 3 + 1] = (Math.floor(i / m) + rng()) / m * size; o[i * 3 + 2] = rng(); } geo.setAttribute('aOff', new T3.InstancedBufferAttribute(o, 3)); geo.instanceCount = n; };
  const add = (geo, mat) => { installMaterial(mat, null); const m = new T3.Mesh(geo, mat); m.frustumCulled = false; m.receiveShadow = true; group.add(m); };
  const frag = (sh, cut) => { sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vTfN, vTfS, vTfC; varying vec2 vTfUv; varying float vTfT; vec3 fN; float fTr; ${TURF_FACE_GLSL}`)
    .replace('#include <map_fragment>', `{ vec4 f = turfFace(vTfUv, vTfN, vTfS, 0.0, fN, fTr); ${cut ? 'if (f.a < 0.35) discard;' : ''} float fr = smoothstep(3.0, 16.0, length(vViewPosition)); diffuseColor.rgb = vTfC * ${cut ? 'f.rgb' : 'mix(f.rgb, vec3(1.0), fr * 0.9)'}; }`)
    .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(fN * (fN.y < 0.0 ? -1.0 : 1.0) + vec3(0.0, 1.0, 0.0)), 0.0)).xyz); tfN = fN; tfPen = 0.17; tfT = vTfT; tfTr = fTr; tfFar = turfFar(length(vViewPosition));'); turfLit(sh); };
  let inner = null;
  for (const [lv, size, dens] of TURF.fields[q] || TURF.fields.high) {
    const { position, aB } = turfTuft(lv, rng), geo = new T3.InstancedBufferGeometry(), uC = { value: new T3.Vector2() }, inn = inner; geo.setAttribute('position', new T3.Float32BufferAttribute(position, 3)); geo.setAttribute('normal', new T3.Float32BufferAttribute(new Float32Array(position.length).fill(0.577), 3)); geo.setAttribute('aB', new T3.Float32BufferAttribute(aB, 4)); scatter(geo, Math.floor(size * size * dens), size);
    add(geo, patch(new T3.MeshStandardMaterial({ roughness: 0.6, side: T3.DoubleSide }), 'turfblade' + lv, (sh) => {
      U(sh); Object.assign(sh.uniforms, { uC, uC1: inn ? inn.uC : uC });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aOff; attribute vec4 aB; uniform vec2 uC, uC1; uniform vec3 uCam; uniform float uPx, uTime; varying vec3 vTfN, vTfS, vTfC; varying vec2 vTfUv; varying float vTfT; ${noise} ${HG} ${TURF_BLADE_GLSL}`)
        .replace('#include <begin_vertex>', `${place(inn, size)}
          float r1 = fract(aB.w * 7.13 + aOff.z * 3.7), r2 = fract(aB.w * 3.1 + aOff.z * 17.3), r3 = fract(aB.w * 11.7 + aOff.z * 5.9), r4 = fract(aB.w * 23.1 + aOff.z * 9.1);
          wp += aB.xy * ${TURF.levels[lv][2].toFixed(3)}; vec2 pl = vec2(wp.x, -wp.y); float dry, bare; vec3 tint = sampleTint(pl, dry, bare); float on = step(r1, fade * (1.0 - bare)), dist = length(wp - uCam.xz), y0 = gH(pl);
          float hh = ${TURF.height.toFixed(3)} * (0.76 + 0.48 * tfV(pl / 0.21)) * (1.0 - 0.45 * bare), L = hh * mix(0.62, 1.28, r2), strip = turfStrip(r4, 0.05 + dry * 0.55 + bare * 0.3), fes = step(4.5, strip) * step(strip, 8.5), dead = step(12.5, strip);
          float gust = sin(uTime * 1.9 + wp.x * 0.55 + wp.y * 0.31) * 0.5 + sin(uTime * 4.7 + wp.x * 1.9 - wp.y * 1.3 + r3 * 2.0) * 0.22;
          vec3 o, bn, bs; vec2 buv; turfBlade(position.xy, L * (1.0 + 0.25 * dead), mix(0.08, 0.62, r3) + dead * 0.5, mix(0.15, 1.15, r1 * r1) + gust * 0.10, aB.z + aOff.z * 6.283, mix(0.0013, 0.0021, r3) * mix(1.0, 0.62, fes), step(0.3, r2), strip, normalize(uCam.xz - wp + 1e-4), dist * uPx * ${lv ? '0.75' : '0.55'}, ${lv ? '0.6' : '0.25'}, o, bn, bs, buv);
          o.xz += (vec2(tfV(pl / 0.45), tfV(pl / 0.45 + 19.0)) - 0.5) * hh * 1.5 * position.y * position.y; // clumps lie the way feet and mower left them
          vec3 transformed = vec3(wp.x, y0 - 0.003, wp.y) + o; if (on < 0.5) transformed = vec3(wp.x, -900.0, wp.y);
          vTfN = bn; vTfS = bs; vTfUv = buv; vTfT = o.y / hh; vTfC = tint * mix(turfVary(r3, r1), vec3(1.0), 0.7 * smoothstep(3.0, 16.0, dist));`); frag(sh, false);
    })); fields.push(inner = { uC, size, fwd: size * 0.36 });
  }
  // --- accents
  for (const [kind, size, dens, gate] of lite ? [] : [['clover', 12, 26, 1], ['dandelion', 14, 0.55, 0], ['plantain', 14, 0.35, 0], ['seed', 9, 0.4, 0], ['bloom', 20, 0.05, 0], ['clock', 20, 0.03, 0]]) {
    const g = turfAccent(kind, rng), geo = new T3.InstancedBufferGeometry(), uC = { value: new T3.Vector2() }; geo.setAttribute('position', new T3.Float32BufferAttribute(g.position, 3)); geo.setAttribute('normal', new T3.Float32BufferAttribute(g.normal, 3)); geo.setAttribute('uv', new T3.Float32BufferAttribute(g.uv, 2)); scatter(geo, Math.max(1, Math.floor(size * size * dens)), size);
    add(geo, patch(new T3.MeshStandardMaterial({ roughness: 0.6, side: T3.DoubleSide }), 'turfaccent' + kind, (sh) => {
      U(sh); sh.uniforms.uC = uC; sh.uniforms.uC1 = uC;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aOff; uniform vec2 uC, uC1; varying vec3 vTfN, vTfS, vTfC; varying vec2 vTfUv; varying float vTfT; ${noise} ${HG}`)
        .replace('#include <begin_vertex>', `${place(null, size)} vec2 pl = vec2(wp.x, -wp.y); float dry, bare; vec3 tint = sampleTint(pl, dry, bare); ${gate ? 'fade *= smoothstep(0.55, 0.72, tfV(pl / 1.7 + 31.0) * 0.7 + tfV(pl / 0.4) * 0.3);' : ''}
          float h = aOff.z * 6.283 * 7.0, c = cos(h), s = sin(h), sc = 0.8 + 0.45 * fract(aOff.z * 13.0); mat2 R = mat2(c, s, -s, c); vec3 transformed = position * sc; transformed.xz = R * transformed.xz; vec3 nn = normal; nn.xz = R * nn.xz; vTfT = transformed.y / ${TURF.height.toFixed(3)} + 0.12; transformed += vec3(wp.x, gH(pl), wp.y);
          if (fract(aOff.z * 57.0) > fade || bare > 0.5) transformed = vec3(wp.x, -900.0, wp.y); vTfN = nn; vTfS = vec3(c, 0.0, s); vTfUv = uv; vTfC = ${kind === 'bloom' || kind === 'clock' || kind === 'seed' ? (kind === 'seed' ? 'uTfMeanV * 0.6' : 'uTfMeanV') : 'mix(uTfMeanV, tint, 0.6)'} * (0.85 + 0.3 * fract(aOff.z * 31.0));`).replace('#include <common>', '#include <common>\nuniform vec3 uTfMeanV;'); sh.uniforms.uTfMeanV = { value: atlas.mean }; frag(sh, true);
    })); fields.push({ uC, size, fwd: size * 0.3 });
  }
  // --- a regulation football for scale: 28 cm by 17 cm
  { const pts = []; for (let i = 0; i <= 28; i++) { const t = i / 28 * 2 - 1; pts.push(new T3.Vector2(Math.max(0.0001, 0.085 * Math.pow(1 - t * t, 0.72)), t * 0.14)); } const b = new T3.Mesh(new T3.LatheGeometry(pts, 36), new T3.MeshStandardMaterial({ color: 0x6b3218, roughness: 0.55 })), z = [P[0] - 0.55, P[1] + 0.35]; b.rotation.set(0, 0.7, Math.PI / 2 - 0.12); b.position.set(z[0], TER.h(...z) + 0.112, -z[1]); b.castShadow = b.receiveShadow = true; group.add(b); }
  scene.add(group); const d = new T3.Vector3(), s = new T3.Vector2(); ctx.turfGroup = group;
  return { update(dt, cam) { const c = ctx.camera; uCam.value.copy(cam); uPx.value = 2 * Math.tan(c.fov * Math.PI / 360) / ctx.renderer.getSize(s).y; c.getWorldDirection(d); const l = Math.hypot(d.x, d.z) || 1; for (const f of fields) f.uC.value.set(cam.x + d.x / l * f.fwd, cam.z + d.z / l * f.fwd); } };
}

export async function build(ctx) { return ctx.stage ? sample(ctx) : null; }
