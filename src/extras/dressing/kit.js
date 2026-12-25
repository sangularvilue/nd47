// Kit for the hand-placed game-day things: one material for everything solid (scanned surfaces in an array texture, colour, roughness, metal and
// pattern on the vertices), one for loose leaves, one for what lies flat on the ground. A Bake gathers the parts of one vignette in world space.
import * as THREE from 'three';
import { patch, G } from '../../materials.js';

export const SURF = { plastic: 0, wool: 1, fleece: 2, knit: 3, canvas: 4, leather: 5, wood: 6, tarp: 7, paper: 8, metal: 9, rubber: 10, linen: 11, leaves: 12 }, LAYERS = 13;
const TILE = [0.62, 0.34, 0.5, 0.16, 0.26, 0.2, 0.9, 1.0, 0.3, 0.5, 0.45, 0.32, 1.0]; // metres one tile covers
export const PAT = { none: 0, tartan: 1, stripes: 2, print: 3, quilt: 4, rib: 5, dye: 6 }; // dye: takes the colour of the instance
// detail of whatever is being built now: 1 close up, less for the light copy
export const Q = { d: 1, hi: true };
export const seg = (n, least = 3) => Math.max(least, Math.round(n * Q.d));

// ---- surfaces: four grey columns of the atlas (albedo share, normal x and y, roughness) become the channels of one layer each
const SHEETS = {};
export const loadSurfaces = (lite) => (SHEETS[lite ? 1 : 0] ||= readSurfaces(lite)); // the dressing and the tailgates share one copy
async function readSurfaces(lite) {
  const im = new Image(), n = lite ? 256 : 512; await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = new URL('../../../assets/dressing/' + (lite ? '512/' : '') + 'surfaces.webp', import.meta.url).href; });
  const c = document.createElement('canvas'); c.width = n * 4; c.height = n; const g = c.getContext('2d', { willReadFrequently: true }), px = new Uint8Array(n * n * 4 * LAYERS);
  for (let l = 0; l < LAYERS; l++) { g.drawImage(im, 0, -l * n); const d = g.getImageData(0, 0, n * 4, n).data; let o = l * n * n * 4; for (let y = n - 1; y >= 0; y--) for (let x = 0; x < n; x++) for (let k = 0; k < 4; k++) px[o++] = d[(y * n * 4 + k * n + x) * 4]; }
  const t = new THREE.DataArrayTexture(px, n, n, LAYERS); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = lite ? 2 : 8; t.needsUpdate = true; return t;
}

const HEAD_V = 'attribute vec4 aC, aP; varying vec4 vC, vP; varying vec2 vU; varying vec3 vL, vId; uniform float uTime; uniform vec2 uWind;';
export function solidMaterial(surf, print, lite) {
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }), 'dressing' + (lite ? 'L' : ''), (sh) => {
    Object.assign(sh.uniforms, { uSurf: { value: surf }, uPrint: { value: print }, uTime: G.time, uWind: G.wind, uTile: { value: TILE } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD_V).replace('#include <begin_vertex>', `#include <begin_vertex>
      vC = vec4(aC.rgb * aC.rgb, floor(aC.a * 255.0 + 0.5)); vL = position; vId = vec3(0.0);
      #ifdef USE_BATCHING
      vId = fract(batchingMatrix[3].xyz * vec3(0.713, 0.0, 0.531)) * 40.0;
      #endif
      vP = vec4(aP.xy, floor(aP.z * 255.0 + 0.5), aP.w); vU = uv;
      if (aP.w > 0.004) { float ph = uTime * 2.1 + position.x * 1.3 + position.z * 1.7, k = aP.w * 0.22; transformed.xz += uWind * k * (0.45 + 0.4 * sin(ph) + 0.2 * sin(ph * 2.7 + position.y * 3.0)); transformed.y += k * 0.12 * sin(ph * 1.9); }`)
      .replace('#include <shadowmap_vertex>', '{ vec3 sN = transformedNormal; if (dot(sN, mvPosition.xyz) > 0.0) transformedNormal = -sN; }\n#include <shadowmap_vertex>'); // thin cloth: the shadow lookup is pushed off the side one sees
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray uSurf; uniform sampler2D uPrint; uniform float uTile[${LAYERS}]; varying vec4 vC, vP; varying vec2 vU; varying vec3 vL, vId; vec4 dS; float dRough, dK; vec2 dN;
      float wH(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float wN(vec3 p) { vec3 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(mix(wH(i), wH(i + vec3(1, 0, 0)), f.x), mix(wH(i + vec3(0, 1, 0)), wH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(wH(i + vec3(0, 0, 1)), wH(i + vec3(1, 0, 1)), f.x), mix(wH(i + vec3(0, 1, 1)), wH(i + 1.0), f.x), f.y), f.z); }
      float band(float x, float a, float b, float w) { return smoothstep(a - w, a + w, x) - smoothstep(b - w, b + w, x); }
      // a sett of the day's colours, woven: warp and weft each half the cloth, threads crossing in twill
      vec3 sett(float X) { float x = fract(X), w = fwidth(X) + 1e-4; vec3 navy = vec3(0.010, 0.020, 0.060), green = vec3(0.012, 0.075, 0.032), gold = vec3(0.46, 0.27, 0.05), cream = vec3(0.52, 0.47, 0.36); vec3 c = navy; c = mix(c, green, band(x, 0.22, 0.60, w)); c = mix(c, navy, band(x, 0.36, 0.46, w)); c = mix(c, gold, band(x, 0.405, 0.42, w)); c = mix(c, cream, band(x, 0.92, 0.945, w)); return mix(c, cream, band(x, 0.10, 0.112, w)); }`)
      .replace('#include <map_fragment>', `{
        int L = int(vC.a + 0.5), pt = int(vP.z + 0.5); bool pr = pt == ${PAT.print}; vec2 q = pr ? vU * 1.7 : vU / uTile[L]; dS = texture(uSurf, vec3(q, float(pr ? ${SURF.paper} : L))); dK = 1.0;
        vec3 c = vC.rgb;
        #ifdef USE_COLOR
        if (pt == 6) c *= vColor;
        #endif
        if (pr) { c *= texture2D(uPrint, vU).rgb; dK = 0.25; }
        if (pt == ${PAT.tartan}) { vec2 p = vU / 0.27; float tw = fract((vU.x + vU.y) * 420.0), far = clamp(fwidth(vU.x) * 420.0, 0.0, 1.0); c = mix(sett(p.x), sett(p.y), mix(step(0.5, tw), 0.5, far)); }
        else if (pt == ${PAT.stripes}) c = mix(c, vec3(0.42, 0.25, 0.045), band(fract(vU.x / 0.22), 0.35, 0.65, fwidth(vU.x / 0.22) + 1e-4));
        c *= pow(dS.r / 0.62, 2.2); dRough = clamp(vP.x + (dS.a - 0.55) * (L == 0 || L == 9 ? 0.7 : 0.4), 0.06, 1.0); dN = (dS.gb * 2.0 - 1.0) * dK;
        if (pt == ${PAT.quilt}) { float s = fract(vU.y / 0.085) * 2.0 - 1.0; dN.y += s * abs(s) * 0.75; c *= 1.0 - 0.45 * smoothstep(0.80, 1.0, abs(s)); }
        if (pt == ${PAT.rib}) { float k = clamp(1.3 - fwidth(vU.x) * 900.0, 0.0, 1.0); dN.x += sin(vU.x * 1150.0) * 0.26 * k; c *= 1.0 - 0.10 * k * (0.5 - 0.5 * cos(vU.x * 1150.0)); }
        { // used things: uneven fading, hand marks that dull or polish, dust on top, dirt from the ground up
          vec3 q3 = vL + vId; float a = wN(q3 * 5.3), b = wN(q3 * 23.0 + 7.0), lo = dot(c, vec3(0.3, 0.6, 0.1)), rub = a * 0.6 + b * 0.4, amt = L == 4 ? 0.3 : 0.65, up = saturate(normalize(vNormal * mat3(viewMatrix)).y);
          c = mix(c, vec3(lo), 0.10 * a) * (1.0 + 0.26 * amt * (rub - 0.54)); c = mix(c, vec3(0.20, 0.175, 0.14), 0.12 * amt * up * smoothstep(0.35, 0.8, b * 0.5 + a * 0.5)); c = mix(c, vec3(0.115, 0.092, 0.066), 0.36 * smoothstep(0.05 + 0.07 * b, 0.0, vL.y) * (0.35 + 0.65 * a));
          dRough = clamp(dRough + (rub - 0.48) * 0.34, 0.06, 1.0); }
        diffuseColor.rgb = c; }`)
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = dRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vP.y;')
      .replace('#include <normal_fragment_maps>', `{ vec3 p1 = dFdx(-vViewPosition), p2 = dFdy(-vViewPosition); vec2 t1 = dFdx(vU), t2 = dFdy(vU); vec3 a = cross(p2, normal), b = cross(normal, p1), T = a * t1.x + b * t2.x, B = a * t1.y + b * t2.y; float m = max(dot(T, T), dot(B, B));
        if (m > 1e-20) { float k = inversesqrt(m), nr = clamp(1.4 - length(vViewPosition) / 18.0, 0.0, 1.0); normal = normalize(normal + (T * dN.x + B * dN.y) * k * 1.35 * nr); } }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0 // low sun through thin cloth and rubber
        #ifdef USE_BATCHING
        #define SHINE 0.5
        #else
        #define SHINE 0.25
        #endif
        if (vP.w > 0.004) reflectedLight.directDiffuse += directionalLights[0].color * BRDF_Lambert(diffuseColor.rgb) * saturate(-dot(normal, directionalLights[0].direction)) * SHINE;
        #endif`);
  });
}
export function leafMaterial(tex) { // the walks' leaf atlas, 4 x 4
  return patch(new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.45, roughness: 0.78, side: THREE.DoubleSide }), 'dressLeaf', (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC; varying vec3 vLc;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vLc = aC.rgb * 1.25;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = gl_FrontFacing ? 1.0 : -1.0; vec3 normal = normalize(vNormal); if (dot(normal, vViewPosition) < 0.0) normal = -normal; vec3 nonPerturbedNormal = normal;').replace('#include <common>', '#include <common>\nvarying vec3 vLc;').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.15)) * vLc;');
  });
}
// what lies flat: rgb + coverage from the ground sheet; aC.r = roughness, aC.g = strength. Pulled a hair towards the eye, since the depth buffer is logarithmic
export function flatMaterial(tex) {
  return patch(new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.9 }), 'dressFlat', (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC; varying vec4 vF;').replace('#include <project_vertex>', '#include <project_vertex>\n vF = vec4(aC.rgb, 1.0 - smoothstep(45.0, 70.0, -mvPosition.z)); gl_Position = projectionMatrix * vec4(mvPosition.xyz * (1.0 - min(0.003, 0.02 / max(1.0, -mvPosition.z))), 1.0);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vF;').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a *= vF.g * vF.w; if (diffuseColor.a < 0.004) discard;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vF.r;');
  });
}

// ---- parts
const col = new THREE.Color(), vA = new THREE.Vector3(), vB = new THREE.Vector3(), vN = new THREE.Vector3();
// give a shape its surface. uv: 'box' lays the scan on in metres from the nearest side, 'own' keeps the shape's coordinates times (ku, kv). grain: turn the scan a quarter
export function P(g, surf, colour, { r = 0.55, m = 0, pat = 0, sway = 0, uv = 'box', ku = 1, kv = 1, grain = 0, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, ao = null } = {}) {
  if (!g.index) { const n = g.attributes.position.count, ix = new Uint32Array(n); for (let i = 0; i < n; i++) ix[i] = i; g.setIndex(new THREE.BufferAttribute(ix, 1)); }
  if (uv === 'box') g = boxUV(g, grain); else { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, grain ? u.getY(i) * kv : u.getX(i) * ku, grain ? u.getX(i) * ku : u.getY(i) * kv); }
  if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); if (x || y || z) g.translate(x, y, z);
  const n = g.attributes.position.count, C = new Uint8Array(n * 4), X = new Uint8Array(n * 4), c = col.set(colour), rgb = [c.r, c.g, c.b].map((v) => Math.sqrt(v) * 255), p = g.attributes.position;
  for (let i = 0; i < n; i++) { const k = ao ? Math.sqrt(ao(p.getX(i), p.getY(i), p.getZ(i))) : 1; C[i * 4] = rgb[0] * k; C[i * 4 + 1] = rgb[1] * k; C[i * 4 + 2] = rgb[2] * k; C[i * 4 + 3] = SURF[surf]; X[i * 4] = r * 255; X[i * 4 + 1] = m * 255; X[i * 4 + 2] = pat; X[i * 4 + 3] = typeof sway === 'function' ? sway(p.getX(i), p.getY(i), p.getZ(i)) * 255 : sway * 255; }
  g.setAttribute('aC', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aP', new THREE.BufferAttribute(X, 4, true)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'aC', 'aP'].includes(k)) g.deleteAttribute(k); return g;
}
function boxUV(g, grain) {
  const p = g.attributes.position, nn = g.attributes.normal, I = g.index, map = new Map(), src = [], ax = [], out = new Uint32Array(I.count);
  for (let t = 0; t < I.count; t += 3) {
    const a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2); vA.fromBufferAttribute(p, b).sub(vB.fromBufferAttribute(p, a)); vN.fromBufferAttribute(p, c).sub(vB); vN.cross(vA); const x = Math.abs(vN.x), y = Math.abs(vN.y), z = Math.abs(vN.z), k = x > y && x > z ? 0 : y > z ? 1 : 2;
    for (let i = 0; i < 3; i++) { const v = I.getX(t + i), q = v * 3 + k; let id = map.get(q); if (id === undefined) { id = src.length; map.set(q, id); src.push(v); ax.push(k); } out[t + i] = id; }
  }
  const n = src.length, P2 = new Float32Array(n * 3), N2 = new Float32Array(n * 3), U = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const v = src[i], X = p.getX(v), Y = p.getY(v), Z = p.getZ(v); P2[3 * i] = X; P2[3 * i + 1] = Y; P2[3 * i + 2] = Z; N2[3 * i] = nn.getX(v); N2[3 * i + 1] = nn.getY(v); N2[3 * i + 2] = nn.getZ(v); let u = ax[i] === 0 ? Z : X, w = ax[i] === 1 ? Z : Y; if (grain) [u, w] = [w, u]; U[2 * i] = u; U[2 * i + 1] = w; }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(P2, 3)); h.setAttribute('normal', new THREE.BufferAttribute(N2, 3)); h.setAttribute('uv', new THREE.BufferAttribute(U, 2)); h.setIndex(new THREE.BufferAttribute(out, 1)); return h;
}
// things modelled for the streets and the tailgates, brought over to this material
export function borrow(g, { kit = 'street', tint = '#ffffff', dye = false } = {}) { // dye: leave the dyed parts to the instance's colour
  const A = g.attributes.aCol, M = g.attributes.aMat, n = A.count, t = col.set(tint).toArray().map(Math.sqrt), street = kit === 'street', C = new Uint8Array(n * 4), X = new Uint8Array(n * 4);
  const to = street ? { 0: 0, 1: 6, 2: 6, 3: 0, 4: 0, 5: 9, 8: 0, 9: 0, 10: 0, 11: 7, 12: 4 } : { 0: 0, 1: 6, 3: 0, 4: 4, 5: 4 };
  for (let i = 0; i < n; i++) { const f = Math.round(M.getZ(i) * (street ? 25.5 : 6.375)), dye = street ? f === 10 || f === 12 : f === 3 || f === 4; for (let k = 0; k < 3; k++) C[i * 4 + k] = 255 * A.getComponent(i, k) * (dye ? t[k] : 1); C[i * 4 + 3] = to[f] ?? 0; X[i * 4] = M.getX(i) * 255; X[i * 4 + 1] = M.getY(i) * 255; if (dye && (street ? f === 10 || f === 12 : f === 3 || f === 4)) X[i * 4 + 2] = PAT.dye; }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => g.attributes.position.getComponent((i / 3) | 0, i % 3)), 3)); h.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => g.attributes.normal.getComponent((i / 3) | 0, i % 3)), 3));
  h.setAttribute('aC', new THREE.BufferAttribute(C, 4, true)); h.setAttribute('aP', new THREE.BufferAttribute(X, 4, true)); h.setIndex(g.index); // the scans go on from the nearest side
  const u = boxUV(h, 0), key = new Map(), p = u.attributes.position, C2 = new Uint8Array(p.count * 4), X2 = new Uint8Array(p.count * 4); { const I = h.index, J = u.index; for (let i = 0; i < I.count; i++) { const a = I.getX(i), b = J.getX(i); for (let k = 0; k < 4; k++) { C2[b * 4 + k] = C[a * 4 + k]; X2[b * 4 + k] = X[a * 4 + k]; } } } key.clear();
  u.setAttribute('aC', new THREE.BufferAttribute(C2, 4, true)); u.setAttribute('aP', new THREE.BufferAttribute(X2, 4, true)); return u;
}

// ---- one vignette in the making. Its frame: x to the right, z towards its front, turned by a; all heights come from the ground under each thing
const M = new THREE.Matrix4(), E = new THREE.Matrix4(), T = new THREE.Matrix4(), O = new THREE.Vector3(), Z = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
export class Bake {
  constructor(v, ground) { this.v = v; this.h = ground; this.c = Math.cos(v.a || 0); this.s = Math.sin(v.a || 0); this.o = [v.x, ground(v.x, v.y), -v.y]; this.solid = []; this.leaf = []; this.flat = []; }
  plan(x, z) { return [this.v.x + this.c * x + this.s * z, this.v.y + this.s * x - this.c * z]; }
  // put parts down at (x, z), turned by a. y: above the ground; r: half the footprint, over which the ground's slope is taken (0 stays upright); drape: every vertex keeps its own height over the ground
  add(parts, x = 0, z = 0, a = 0, { y = 0, r = 0, drape = false, rx = 0, rz = 0, s = 1, base = null } = {}) {
    const [px, py] = this.plan(x, z), yaw = (this.v.a || 0) + a, h0 = base ?? this.h(px, py); E.makeRotationFromEuler(new THREE.Euler(rx, 0, rz)); if (s !== 1) E.scale(O.set(s, s, s));
    if (r) { const e = r, gx = (this.h(px + e, py) - this.h(px - e, py)) / (2 * e), gy = (this.h(px, py + e) - this.h(px, py - e)) / (2 * e); vN.set(-gx, 1, gy).normalize(); Z.setFromUnitVectors(up, vN); } else Z.identity();
    M.compose(O.set(px - this.o[0], h0 + y - this.o[1], -py - this.o[2]), Z, one).multiply(T.makeRotationY(yaw)).multiply(E);
    this.k = ((this.k || 0) + 0.618034) % 1; const u = this.k * 6.283, sh = [0.965 + 0.05 * Math.sin(u), 0.96 + 0.045 * Math.sin(u + 0.5), 0.95 + 0.055 * Math.sin(u + 1.4)]; // no two alike
    for (const g of [parts].flat(Infinity)) { if (!g) continue; g.applyMatrix4(M); if (!g.userData.leaf && !g.userData.flat && g.attributes.aP) { const C = g.attributes.aC.array; for (let i = 0; i < C.length; i++) if ((i & 3) !== 3) C[i] = Math.min(255, C[i] * sh[i & 3]); } if (drape) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + this.h(p.getX(i) + this.o[0], -(p.getZ(i) + this.o[2])) - h0); g.computeVertexNormals(); } (g.userData.leaf ? this.leaf : g.userData.flat ? this.flat : this.solid).push(g); }
    return this;
  }
}
export function merge(list) { // parts of one vignette into one geometry, small number formats
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; } if (!nv) return null;
  const P0 = new Float32Array(nv * 3), N0 = new Int8Array(nv * 4), U0 = new Float32Array(nv * 2), C0 = new Uint8Array(nv * 4), X0 = new Uint8Array(nv * 4), I0 = new Uint32Array(ni); let v = 0, i = 0;
  for (const g of list) { const { position: p, normal: n, uv: u, aC, aP } = g.attributes, k = p.count; P0.set(p.array.subarray(0, k * 3), v * 3); for (let j = 0; j < k; j++) { N0[(v + j) * 4] = n.getX(j) * 127; N0[(v + j) * 4 + 1] = n.getY(j) * 127; N0[(v + j) * 4 + 2] = n.getZ(j) * 127; } U0.set(u.array.subarray(0, k * 2), v * 2); C0.set(aC.array.subarray(0, k * 4), v * 4); if (aP) X0.set(aP.array.subarray(0, k * 4), v * 4); const I = g.index; for (let j = 0; j < I.count; j++) I0[i++] = I.getX(j) + v; v += k; g.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P0, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N0, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(U0, 2)); g.setAttribute('aC', new THREE.BufferAttribute(C0, 4, true)); g.setAttribute('aP', new THREE.BufferAttribute(X0, 4, true)); g.setIndex(new THREE.BufferAttribute(I0, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
