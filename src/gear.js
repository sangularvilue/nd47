// Shared kit for street furniture and tailgate gear: every vertex carries colour, roughness, metalness and a finish, so all solid props
// share one material and all cloth another. A Field holds the instances of one prop, culls them by distance and swaps detail levels.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sunVector } from './sun.js';
import { TER } from './terrain.js';
import { patch, G } from './materials.js';

// finishes: 0 plain, 1 wood, 2 waving flag, 3 tinted by instance, 4 cloth tinted by instance, 5 plain cloth
export const FIN = { plain: 0, wood: 1, flag: 2, tint: 3, tintCloth: 4, cloth: 5 };
const colour = new THREE.Color();
export function piece(g, c, { r = 0.6, m = 0, f = 0, x = 0, y = 0, z = 0, sway = null } = {}) {
  g.translate(x, y, z); if (!g.index) { const n = g.attributes.position.count, ix = new Uint32Array(n); for (let i = 0; i < n; i++) ix[i] = i; g.setIndex(new THREE.BufferAttribute(ix, 1)); }
  const n = g.attributes.position.count, C = new Float32Array(n * 4), X = new Float32Array(n * 4), uv = g.attributes.uv; colour.set(c);
  for (let i = 0; i < n; i++) { C.set([Math.sqrt(colour.r), Math.sqrt(colour.g), Math.sqrt(colour.b), 1], i * 4); X.set([r, m, f * 40 / 255, sway ? sway(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)) : 0], i * 4); }
  g.setAttribute('aCol', new THREE.BufferAttribute(C, 4)); g.setAttribute('aMat', new THREE.BufferAttribute(X, 4)); if (!uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'aCol', 'aMat'].includes(k)) g.deleteAttribute(k); return g;
}
export const join = (list) => mergeGeometries(list);
export const tube = (pts, r, seg = 10, rs = 6, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), seg, r, rs, closed);
export const rod = (a, b, r, rs = 6) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), rs, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return g; };

const VERT = `attribute vec4 aCol, aMat; attribute vec4 iTint; varying vec4 vGc, vGm; varying vec3 vGp; varying vec3 vGt; varying vec2 vGuv; uniform float uTime; uniform vec2 uWind;`;
const look = (cloth) => (sh) => {
  sh.uniforms.uTime = G.time; sh.uniforms.uWind = G.wind;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT)
    .replace('#include <beginnormal_vertex>', `vec3 objectNormal = normal; float gFin = floor(aMat.z * 6.375 + 0.5);
      ${cloth ? `vec3 gOff = vec3(0.0); { float id = fract(instanceMatrix[3].x * 0.371 + instanceMatrix[3].z * 0.173) * 6.28, t = uTime;
        if (gFin > 1.5 && gFin < 2.5) { // a light breeze: the cloth sags from the hoist, fills and falls back with the gusts, and its folds run down from the upper corner; no two poles do the same
          float u = uv.x, d = 1.0 - uv.y, W = u > 0.01 ? (position.x - 0.04) / u : 0.0, r = id / 6.28, gust = clamp(0.48 + 0.30 * sin(t * 0.53 + id * 3.0) + 0.22 * sin(t * 1.27 + id * 5.0), 0.0, 1.0), sag = mix(1.02, 0.30, gust) * (0.45 + 0.55 * u), a = u * (1.25 - 0.45 * u) * mix(0.75, 1.0, gust);
          float ph = u * 8.2 + d * mix(3.4, 1.3, gust) - t * mix(3.6, 5.6, r) + id, p2 = u * 14.0 + d * 4.6 - t * 7.1 + id * 2.0, z = (sin(ph) * 0.105 + sin(p2) * 0.030) * a * W, dz = (cos(ph) * 0.86 + cos(p2) * 0.42) * a, dy = -(cos(ph) * mix(3.4, 1.3, gust) * 0.105 + cos(p2) * 0.138) * a * 1.6;
          vec3 p = vec3(0.04 + W * u * cos(sag), position.y - W * u * sin(sag) * 0.86 + W * 0.05 * d * u, z); float yaw = (r - 0.5) * 0.7 + 0.14 * sin(t * 0.41 + id) * u, cy = cos(yaw), sy = sin(yaw);
          vec3 N = normalize(vec3(-dz * cos(sag), dz * sin(sag) * 0.5 - dy, 1.0)); p.xz = vec2(p.x * cy + p.z * sy, p.z * cy - p.x * sy); objectNormal = vec3(N.x * cy + N.z * sy, N.y, N.z * cy - N.x * sy); gOff = p - position; }
        else { float s = aMat.w; gOff.y = s * 0.035 * sin(t * 1.9 + id + position.x * 1.7 + position.z * 1.2); gOff += objectNormal * s * 0.03 * sin(t * 3.4 + id + position.x * 2.6 + position.z * 2.9); } }` : ''}`)
    .replace('#include <begin_vertex>', `vec3 transformed = position${cloth ? ' + gOff' : ''}; vGc = aCol; vGm = vec4(aMat.xy, gFin, iTint.a); vGp = position; vGt = iTint.rgb; vGuv = uv;`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vGc, vGm; varying vec3 vGp; varying vec3 vGt; varying vec2 vGuv; float gRough;
      float gH(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float gN(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(gH(i), gH(i + vec2(1, 0)), f.x), mix(gH(i + vec2(0, 1)), gH(i + 1.0), f.x), f.y); }
      vec3 gFlag(vec2 u, float k) { // plain bunting in the colours of the day; k: 0 navy/gold, 1 the Irish tricolour, 2 gold, 3 stars and stripes, 4 navy with a gold edge, 5 green and gold halves, 6 white with navy bars, 7 checks
        vec3 navy = vec3(0.010, 0.022, 0.065), gold = vec3(0.50, 0.30, 0.045), white = vec3(0.72), green = vec3(0.012, 0.14, 0.055), red = vec3(0.40, 0.015, 0.03);
        if (k < 0.5) return mix(navy, gold, step(0.62, u.x) * step(u.x, 0.78)); if (k < 1.5) return u.x < 0.34 ? green : u.x < 0.67 ? white : vec3(0.62, 0.17, 0.02); if (k < 2.5) return mix(gold, navy, step(0.4, u.y) * step(u.y, 0.6)); if (k > 6.5) { vec2 i = floor(u * vec2(6.0, 4.0)); return mod(i.x + i.y, 2.0) < 0.5 ? gold : navy; } if (k > 5.5) return abs(u.y - 0.28) < 0.09 || abs(u.y - 0.72) < 0.09 ? navy : white; if (k > 4.5) return u.y > u.x ? green : gold; if (k > 3.5) return min(min(u.x, 1.0 - u.x) * 1.6, min(u.y, 1.0 - u.y)) < 0.09 ? gold : navy;
        vec3 c = mod(floor((1.0 - u.y) * 13.0), 2.0) < 0.5 ? red : white; if (u.x < 0.4 && u.y > 0.4615) { vec2 q = vec2(u.x / 0.4 * 11.0, (u.y - 0.4615) / 0.5385 * 9.0), i = floor(q); c = navy; if (mod(i.x + i.y, 2.0) < 0.5 && length(fract(q) - 0.5) < 0.36) c = white; } return c; }`)
    .replace('#include <map_fragment>', `
      { vec3 c = vGc.rgb * vGc.rgb, tint = vGt * vGt; gRough = vGm.x; float fin = vGm.z;
        if (fin > 0.5 && fin < 1.5) { vec2 q = vec2(vGp.x * 3.0 + vGp.y * 7.0, (vGp.z + vGp.y) * 46.0); float g = gN(q) * 0.6 + gN(q * vec2(4.0, 2.7)) * 0.4; c *= 0.62 + 0.62 * g; gRough += 0.15 * (g - 0.5); }
        else if (fin > 1.5 && fin < 2.5) c = gFlag(vGuv, floor(vGm.w * 7.99));
        else if (fin > 2.5 && fin < 4.5) { if (fin > 3.5 && vGp.y > 1.85 && vGm.w > 0.76) tint = abs(vGp.x) > abs(vGp.z) ? vec3(0.62, 0.60, 0.54) : tint; c *= tint; } // one canopy in four has two pale sides
        ${cloth ? 'c *= 0.93 + 0.1 * gN(vGp.xz * 9.0 + vGp.y * 7.0);' : 'float wear = gN(vGp.xy * 13.0 + vGp.z * 11.0) * 0.6 + gN(vGp.zy * 41.0 + vGp.x * 37.0) * 0.4; c = mix(c, vec3(0.16, 0.14, 0.115), smoothstep(0.35, 0.0, vGp.y - wear * 0.2) * 0.28); gRough = clamp(gRough + (wear - 0.45) * 0.28, 0.05, 1.0);'}
        diffuseColor.rgb = c; }`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vGm.y;');
  if (cloth) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0 // sun glowing through thin canvas
      reflectedLight.directDiffuse += directionalLights[0].color * BRDF_Lambert(diffuseColor.rgb) * saturate(-dot(normal, directionalLights[0].direction)) * 0.42;
      #endif`);
};
export const solidMat = patch(new THREE.MeshStandardMaterial({ roughness: 0.6, envMapIntensity: 1.1 }), 'gearSolid', look(false));
export const clothMat = patch(new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }), 'gearCloth', look(true));

const sq = (hex) => { colour.set(hex); return [colour.r, colour.g, colour.b].map((v) => Math.round(Math.sqrt(v) * 255)); };
// items: {x, y, a (radians about up), z (height above ground), s, tint, k (0..1 variant), tilt}
export class Field {
  constructor(lods, items, scene, { cloth = false, mat, dist = [], cull = 400, shadow = true, shadowCull = 160 } = {}) {
    this.items = items; this.dist = dist; this.cull = cull; this.L = []; if (!items.length) return;
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), ax = new THREE.Vector3(1, 0, 0), s = new THREE.Vector3();
    for (const it of items) { it.m = new THREE.Matrix4().compose(p.set(it.x, TER.h(it.x, it.y) + (it.z || 0), -it.y), q.setFromAxisAngle(up, it.a || 0).multiply(q2.setFromAxisAngle(ax, it.tilt || 0)), s.setScalar(it.s || 1)); it.c = [...sq(it.tint || '#ffffff'), Math.round((it.k || 0) * 255)]; }
    lods.forEach((g0, l) => { const g = new THREE.InstancedBufferGeometry(); for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]); g.setIndex(g0.index); const t = new THREE.InstancedBufferAttribute(new Uint8Array(items.length * 4), 4, true); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iTint', t);
      const m = new THREE.InstancedMesh(g, mat || (cloth ? clothMat : solidMat), items.length); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.visible = false; m.userData.instances = {}; scene.add(m); this.L.push({ m, t, n: 0 }); });
  }
  update(cx, cy) {
    if (!this.L.length) return; for (const b of this.L) b.n = 0;
    for (const it of this.items) { const d = Math.hypot(it.x - cx, it.y - cy); if (d > this.cull) continue; let l = 0; while (l < this.L.length - 1 && d > this.dist[l]) l++; const b = this.L[l]; it.m.toArray(b.m.instanceMatrix.array, b.n * 16); b.t.array.set(it.c, b.n * 4); b.n++; }
    for (const b of this.L) { b.m.count = b.n; b.m.visible = b.n > 0; if (!b.n) continue; for (const a of [b.m.instanceMatrix, b.t]) { a.clearUpdateRanges(); a.addUpdateRange(0, b.n * a.itemSize); a.needsUpdate = true; } }
  }
}

export async function loadGear() { // the packed CC BY models
  const b = await (await fetch(new URL('../assets/props/gear.bin', import.meta.url))).arrayBuffer(), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), T = { Int16Array, Int8Array, Uint8Array, Uint16Array }, D = H.parts.map(([t, o, l]) => new T[t](b, 4 + n + o, l)), out = {};
  for (const [k, { at, lods }] of Object.entries(H.gear)) {
    const [P, N, C, X] = D.slice(at, at + 4), pos = new Float32Array(P.length); for (let i = 0; i < P.length; i++) pos[i] = P[i] / 10000;
    out[k] = Array.from({ length: lods }, (_, l) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setAttribute('aCol', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(X, 4, true)); g.setIndex(new THREE.BufferAttribute(D[at + 4 + l], 1)); return g; });
  }
  return out;
}

// ---- made here: canopy tents, camp chairs, coolers, footballs, flags, bean-bag boards, table clutter
const grid = (nx, ny, f) => { const g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(uv.getX(i), uv.getY(i))); g.computeVertexNormals(); return g; };
export function tentShape(lo = false) {
  const H = 1.52, eave = 2.12, peak = 3.18, n = lo ? 6 : 14, cloth = [], fr = [], steel = { r: 0.4, m: 0.6 };
  for (let k = 0; k < 4; k++) { const rot = (x, y, z) => { const c = [1, 0, -1, 0][k], s = [0, 1, 0, -1][k]; return [x * c + z * s, y, -x * s + z * c]; };
    // one sloping panel: straight ridges to the corners, cloth sinking between them and between the corner legs
    cloth.push(piece(grid(n, n, (u, w) => { const t = 1 - w, half = Math.max(0.02, t) * H, x = (u * 2 - 1) * half, e = 1 - (u * 2 - 1) ** 2, sag = 0.13 * e * Math.sin(Math.PI * Math.min(1, t * 0.62 + 0.05)) * t; return rot(x, peak + (eave - peak) * Math.pow(t, 0.92) - sag, t * H - sag * 0.12); }), '#ffffff', { f: 4, r: 0.86, sway: (x, y, z) => { const a = Math.max(Math.abs(x), Math.abs(z)) / H, b = Math.min(Math.abs(x), Math.abs(z)) / H; return a * (1 - b * b) * 0.9; } }));
    cloth.push(piece(grid(lo ? 4 : 18, lo ? 1 : 3, (u, w) => { const e = 1 - (u * 2 - 1) ** 2; return rot((u * 2 - 1) * H, eave - 0.13 * e * 0.93 * 0.92 - (1 - w) * (0.27 + 0.012 * Math.sin(u * 31)), H + 0.004 + (1 - w) * 0.02 * Math.sin(u * 40)); }), '#ffffff', { f: 4, r: 0.86, sway: (x, y) => Math.max(0, (eave - y) * 2.2) }));
    if (k % 2 === 0 || true) { const c = H - 0.03, [lx, , lz] = rot(-c, 0, c); fr.push(piece(new THREE.BoxGeometry(0.036, eave, 0.036), '#c9ccce', { ...steel, x: lx, y: eave / 2, z: lz }), piece(new THREE.BoxGeometry(0.1, 0.012, 0.1), '#8d9093', { ...steel, x: lx, y: 0.006, z: lz }));
      if (!lo) { for (let j = 0; j < 4; j++) { const a = -c + j * c / 2, b = a + c / 2; for (const [y0, y1] of [[1.78, 2.04], [2.04, 1.78]]) fr.push(piece(rod(rot(a, y0, c - 0.02), rot(b, y1, c - 0.02), 0.009, 4), '#b9bcbe', steel)); } fr.push(piece(rod([lx, eave - 0.06, lz], [0, peak - 0.12, 0], 0.011, 5), '#b9bcbe', steel)); } } }
  return { cloth: join(cloth), frame: join(fr) };
}
export function chairShape(lo = false) { // folding camp chair, faces +z; seat 0.46 up
  const st = { r: 0.45, m: 0.5 }, c = '#2a2b2d', w = 0.27, R = 0.0105, n = lo ? 3 : 8, fr = [], cl = [], rs = lo ? 3 : 6;
  for (const s of [-1, 1]) fr.push(rod([s * w, 0, 0.27], [s * w, 0.5, -0.2], R, rs), rod([s * w, 0, -0.27], [s * w * 1.05, 0.66, 0.24], R, rs), rod([s * w, 0.02, -0.25], [s * w * 1.02, 0.95, -0.33], R, rs));
  fr.push(rod([-w, 0.01, 0.27], [w, 0.47, 0.25], R, rs), rod([w, 0.01, 0.27], [-w, 0.47, 0.25], R, rs), rod([-w, 0.01, -0.27], [w, 0.47, -0.22], R, rs), rod([w, 0.01, -0.27], [-w, 0.47, -0.22], R, rs));
  const e = (u) => 1 - (u * 2 - 1) ** 2; cl.push(piece(grid(n, n, (u, v) => [(u * 2 - 1) * w, 0.475 - 0.075 * e(u) - 0.02 * e(v), 0.25 - v * 0.47]), '#ffffff', { f: 4, r: 0.92 }), piece(grid(n, n, (u, v) => [(u * 2 - 1) * w, 0.42 + v * 0.53, -0.22 - v * 0.115 - 0.07 * e(u) * (0.4 + 0.6 * v)]), '#ffffff', { f: 4, r: 0.92 }));
  for (const s of [-1, 1]) cl.push(piece(grid(2, lo ? 2 : 5, (u, v) => [s * (w * 1.05 + (u - 0.5) * 0.075), 0.665 - 0.02 * e(v), 0.25 - v * 0.56]), '#ffffff', { f: 4, r: 0.92 })); 
  return { frame: join(fr.map((g) => piece(g, c, st))), cloth: join(cl) };
}
export function coolerShape(rounded) { const b = (x, y, z, r) => rounded(x, y, z, 2, r);
  return join([piece(b(0.62, 0.32, 0.36, 0.035), '#ffffff', { f: 3, r: 0.42, y: 0.17 }), piece(b(0.645, 0.085, 0.385, 0.03), '#e9e8e3', { r: 0.45, y: 0.36 }), piece(b(0.5, 0.014, 0.26, 0.006), '#dcdbd6', { r: 0.5, y: 0.405 }), ...[-1, 1].flatMap((s) => [piece(tube([[s * 0.315, 0.27, -0.1], [s * 0.36, 0.25, -0.09], [s * 0.365, 0.245, 0.09], [s * 0.315, 0.27, 0.1]], 0.011, 8, 5), '#e9e8e3', { r: 0.5 })]), piece(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 8).rotateX(Math.PI / 2), '#e9e8e3', { r: 0.5, x: 0.22, y: 0.06, z: 0.185 }), piece(b(0.07, 0.05, 0.02, 0.006), '#e9e8e3', { r: 0.5, y: 0.31, z: 0.187 })]); }
export function ballShape() { // 28 cm long prolate, along x
  const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20 * 2 - 1; pts.push(new THREE.Vector2(Math.max(0, 0.0855 * Math.pow(Math.max(0, 1 - t * t), 0.78)), t * 0.141)); } const g = new THREE.LatheGeometry(pts, 20).rotateZ(Math.PI / 2), list = [piece(g, '#6a3418', { r: 0.55 })];
  for (const s of [-1, 1]) { const x = 0.079, r = 0.0855 * Math.pow(1 - (x / 0.141) ** 2, 0.78); list.push(piece(new THREE.CylinderGeometry(r - 0.0035, r + 0.0035, 0.02, 20, 1, true).rotateZ(-s * Math.PI / 2), '#e8e4da', { r: 0.6, x: s * x })); }
  for (let i = 0; i < 8; i++) list.push(piece(new THREE.BoxGeometry(0.005, 0.004, 0.028), '#eeeae0', { r: 0.6, x: (i - 3.5) * 0.0125, y: 0.0865 })); list.push(piece(new THREE.BoxGeometry(0.1, 0.003, 0.004), '#eeeae0', { r: 0.6, y: 0.0855 })); return join(list); }
export const flagCloth = (w, h, n = 18) => piece(grid(n, 8, (u, v) => [u * w, v * h, 0]), '#ffffff', { f: 2, r: 0.85 });
export function boardShape() { // bean-bag board, 2 x 4 ft, tilted up at the back (+z)
  const g = [], tilt = -0.21; const top = piece(new THREE.BoxGeometry(0.61, 0.02, 1.22), '#ffffff', { f: 3, r: 0.35 }); top.rotateX(tilt); top.translate(0, 0.2, 0); g.push(top); const hole = piece(new THREE.CircleGeometry(0.076, 24).rotateX(-Math.PI / 2), '#050505', { r: 1 }); hole.translate(0, 0.0112, 0.38); hole.rotateX(tilt); hole.translate(0, 0.2, 0); g.push(hole);
  const ring = piece(new THREE.RingGeometry(0.078, 0.1, 24).rotateX(-Math.PI / 2), '#e8e6de', { r: 0.4 }); ring.translate(0, 0.0112, 0.38); ring.rotateX(tilt); ring.translate(0, 0.2, 0); g.push(ring);
  for (const s of [-1, 1]) { const b = piece(new THREE.BoxGeometry(0.025, 0.09, 1.2), '#a98558', { f: 1, r: 0.6 }); b.translate(s * 0.29, -0.05, 0); b.rotateX(tilt); b.translate(0, 0.2, 0); g.push(b, piece(rod([s * 0.27, 0, 0.56], [s * 0.27, 0.29, 0.5], 0.017), '#a98558', { f: 1 })); } return join(g); }
export function spreadShape(rounded) { // what ends up on a tailgate table: foil trays, buns, crisps, bottles, stacked cups. Table top is y = 0
  const g = [], foil = { r: 0.28, m: 0.95 }, cup = (x, z, c, y = 0) => { const t = new THREE.CylinderGeometry(0.045, 0.031, 0.12, 14, 1, true); g.push(piece(t, c, { r: 0.35, x, y: y + 0.06, z }), piece(new THREE.CircleGeometry(0.043, 14).rotateX(-Math.PI / 2), '#e9e6df', { r: 0.5, x, y: y + 0.105, z })); };
  for (const [x, z, c] of [[-0.55, 0.05, '#8a4a1e'], [-0.12, -0.12, '#b98a35']]) { g.push(piece(new THREE.BoxGeometry(0.38, 0.055, 0.26), '#c9cbcd', { ...foil, x, y: 0.028, z }), piece(new THREE.BoxGeometry(0.4, 0.006, 0.28), '#d5d7d9', { ...foil, x, y: 0.056, z })); for (let i = 0; i < 11; i++) g.push(piece(new THREE.SphereGeometry(0.036, 8, 6).scale(1.2, 0.75, 1), c, { r: 0.7, x: x - 0.14 + (i % 4) * 0.092, y: 0.07, z: z - 0.075 + ((i / 4) | 0) * 0.075 })); }
  for (let i = 0; i < 4; i++) g.push(piece(new THREE.SphereGeometry(0.052, 10, 7).scale(1, 0.62, 1), '#c58a45', { r: 0.65, x: 0.22 + (i % 2) * 0.1, y: 0.03, z: 0.12 + ((i / 2) | 0) * 0.1 }));
  for (const [x, z, c] of [[0.3, -0.2, '#a8202a'], [0.38, -0.21, '#c79a1c'], [0.45, -0.18, '#eceae2']]) g.push(piece(new THREE.CylinderGeometry(0.029, 0.031, 0.17, 12), c, { r: 0.35, x, y: 0.085, z }), piece(new THREE.CylinderGeometry(0.008, 0.016, 0.045, 8), c, { r: 0.35, x, y: 0.19, z }));
  for (const [x, z] of [[0.62, 0.1], [0.72, -0.02], [0.6, -0.14], [0.05, 0.24], [-0.3, 0.27]]) cup(x, z, '#a8141c'); for (let i = 0; i < 4; i++) cup(0.76, 0.22, '#a8141c', i * 0.018);
  const bag = rounded(0.24, 0.32, 0.1, 3, 0.045); g.push(piece(bag, '#c98a1e', { r: 0.32, x: 0.0, y: 0.15, z: -0.24 })); const bag2 = rounded(0.22, 0.3, 0.1, 3, 0.045); g.push(piece(bag2, '#1e3a63', { r: 0.32, x: -0.8, y: 0.14, z: -0.18 })); return join(g); }
export const clothTop = () => { const w = 0.93, d = 0.4, drop = 0.34; const g = []; g.push(piece(grid(8, 4, (u, v) => [(u * 2 - 1) * w, 0.748, (1 - v * 2) * d]), '#ffffff', { f: 4, r: 0.9 })); for (const [ax, L, o] of [['x', w, d], ['x', w, -d], ['z', d, w], ['z', d, -w]]) g.push(piece(grid(22, 3, (u, v) => { const a = (u * 2 - 1) * L, k = 1 - v, out = Math.sign(o) * (0.012 + k * (0.035 + 0.028 * Math.sin(a * 17 + o * 5))); return ax === 'x' ? [a, 0.748 - k * drop, o + out] : [o + out, 0.748 - k * drop, a]; }), '#ffffff', { f: 4, r: 0.9, sway: (x, y) => Math.max(0, 0.748 - y) })); return join(g); };

// Thin blue smoke over the grills: camera-facing puffs animated entirely in the shader
// Smoke of the grills: each cook makes a different amount. Puffs leave the lid, rise while they are hot, then lean over and go with the wind (G.wind),
// opening up and thinning until they are gone some eight metres on. Where a puff is depends only on the clock.
export function buildSmoke(items, scene, per = 9) {
  if (!items.length) return null; const g = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); g.setIndex(q.index); g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); const N = items.length * per, a = new Float32Array(N * 4), b = new Float32Array(N * 2);
  items.forEach((it, i) => { const much = 0.3 + 0.7 * ((i * 0.618) % 1) ** 1.6; for (let k = 0; k < per; k++) { a.set([it.x, TER.h(it.x, it.y) + (it.z ?? 1.05), -it.y, k / per + (i * 0.37) % 1], (i * per + k) * 4); b.set([much, (i * per + k) * 0.7548 % 1], (i * per + k) * 2); } }); g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aM', new THREE.InstancedBufferAttribute(b, 2)); g.instanceCount = N;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: G.time, uWind: G.wind, uSun: { value: new THREE.Vector3(...sunVector()) } }, defines: { PER: per.toFixed(1) }, vertexShader: `#include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec4 aS; attribute vec2 aM; uniform float uTime; uniform vec2 uWind; uniform vec3 uSun; varying vec2 vU; varying float vR, vT; varying vec4 vC;
    void main() {
      const float LIFE = 9.0; float n = aM.y, c = uTime / LIFE + aS.w, t = fract(c), born = uTime - t * LIFE, own = aS.x * 0.37 + aS.z * 0.21;
      float puff = 0.55 + 0.45 * sin(born * 0.9 + own) * sin(born * 0.37 + own * 1.7), gust = 0.95 + 0.3 * sin(born * 0.43 + own * 0.1) + 0.12 * sin(uTime * 0.8 + own), veer = 0.35 * sin(born * 0.31 + own * 0.2);
      vec2 w = uWind * gust; w += vec2(-w.y, w.x) * veer; vec3 p = aS.xyz;
      p.y += 2.9 * (1.0 - exp(-2.4 * t)) * (1.15 - 0.25 * gust); p.xz += w * LIFE * t * t / (t + 0.12);
      float s = 0.20 + 2.0 * pow(t, 0.85); p += vec3(sin(born * 2.1 + n * 9.0), 0.6 * sin(born * 1.7 + n * 23.0), cos(born * 1.9 + n * 15.0)) * 0.22 * s;
      float r = n * 6.28 + (n - 0.5) * 1.6 * t; vec2 q = mat2(cos(r), sin(r), -sin(r), cos(r)) * position.xy; vec4 mvPosition = viewMatrix * vec4(p, 1.0); float z = -mvPosition.z, mu = max(dot(normalize(p - cameraPosition), uSun), 0.0);
      float A = aM.x * puff * smoothstep(0.0, 0.05, t) * pow(1.0 - t, 1.2) * min(0.42, 0.30 / s) * (9.0 / (PER + 3.0)) * smoothstep(0.5, 2.2, z / s) * (1.0 - smoothstep(260.0, 380.0, z));
      vC = vec4(vec3(0.36, 0.41, 0.50) + vec3(1.0, 0.89, 0.74) * (0.42 + 1.3 * pow(mu, 5.0)), A); vU = uv; vR = n; vT = t;
      mvPosition.xy += q * s * step(0.002, A); gl_Position = projectionMatrix * mvPosition;
      #include <logdepthbuf_vertex>
    }`, fragmentShader: `#include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec2 vU; varying float vR, vT; varying vec4 vC;
    float h(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float n(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
    void main() {
      #include <logdepthbuf_fragment>
      vec2 q = vU * 2.0 - 1.0; float d = 1.0 - dot(q, q); if (d <= 0.0) discard;
      vec2 u = q * (1.0 + 0.8 * vT) + vR * 40.0; u += 0.55 * vec2(n(u * 1.6 + vT * 2.0), n(u.yx * 1.6 + 7.0 - vT * 1.5)); float k = n(u * 2.1) * 0.55 + n(u * 4.7 + 3.0) * 0.3 + n(u * 10.0) * 0.15; // curled, not cloudy
      gl_FragColor = vec4(vC.rgb * (0.86 + 0.28 * k), vC.a * d * smoothstep(0.22, 0.72, k * 0.75 + d * 0.35)); }` })); m.frustumCulled = false; m.renderOrder = 6; scene.add(m); return m;
}
