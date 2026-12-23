// Shared kit for the street furniture: vertices carry colour, roughness, metalness and a finish, so every object uses one material
// and all of it draws as two batches (near: full models with shadows; far: light models without).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch } from '../../materials.js';

// finishes, read by the shader below
export const FIN = { paint: 0, woodX: 1, woodY: 2, aggregate: 3, concrete: 4, galv: 5, glass: 6, blue: 7, plastic: 8, iron: 9, tint: 10, film: 11, cloth: 12 };
const col = new THREE.Color();
export function piece(g, c, { r = 0.6, m = 0, f = 0, x = 0, y = 0, z = 0, flat = false } = {}) {
  if (g.index && flat) { g = g.toNonIndexed(); g.computeVertexNormals(); }
  g.translate(x, y, z);
  const n = g.attributes.position.count;
  if (!g.index) { const ix = new Uint32Array(n); for (let i = 0; i < n; i++) ix[i] = i; g.setIndex(new THREE.BufferAttribute(ix, 1)); }
  else if (!(g.index.array instanceof Uint32Array)) g.setIndex(new THREE.BufferAttribute(new Uint32Array(g.index.array), 1));
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  col.set(c); const C = new Uint8Array(n * 4), M = new Uint8Array(n * 4), q = [col.r, col.g, col.b].map((v) => Math.round(Math.sqrt(v) * 255));
  for (let i = 0; i < n; i++) { C.set([...q, 255], i * 4); M.set([r * 255, m * 255, f * 10, Math.floor(Math.abs(x * 37.7 + y * 91.3 + z * 53.1) * 40) % 256], i * 4); }
  g.setAttribute('aCol', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(M, 4, true));
  return g;
}
export const join = (list) => mergeGeometries(list.flat(Infinity).filter(Boolean));
export const tube = (pts, r, seg = 12, rs = 7, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', 0.5), seg, r, rs, closed);
export const rod = (a, b, r, rs = 7, r2 = r) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r2, r, A.distanceTo(B), rs, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return g;
};
export const lathe = (rows, n) => new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), n);
// box with chamfered edges: catches a highlight along every arris for few triangles
export function cbox(w, h, d, b = 0.006) {
  const s = new THREE.Shape(), X = w / 2 - b, Y = h / 2 - b; s.moveTo(-X - b, -Y); s.lineTo(-X, -Y - b); s.lineTo(X, -Y - b); s.lineTo(X + b, -Y); s.lineTo(X + b, Y); s.lineTo(X, Y + b); s.lineTo(-X, Y + b); s.lineTo(-X - b, Y); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: 0, bevelOffset: 0, bevelSegments: 1 }); g.translate(0, 0, -d / 2 + b); return g;
}

export function furnitureMaterial(lite) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.6, emissive: 0xffffff });
  return patch(mat, 'street' + (lite ? 'L' : ''), (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCol, aMat; varying vec3 vSc, vSp; varying vec4 vSm; varying vec3 vSt; varying float vSeed;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSc = aCol.rgb * aCol.rgb; vSm = vec4(aMat.xy, floor(aMat.z * 25.5 + 0.5), aMat.w); vSp = position; vSt = vec3(1.0); vSeed = 0.0;
        #ifdef USE_BATCHING
          vSeed = fract(batchingMatrix[3].x * 0.3717 + batchingMatrix[3].z * 0.1931);
        #endif
        #ifdef USE_BATCHING_COLOR
          vSt = getBatchingColor(getIndirectIndex(gl_DrawID));
        #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSc, vSp; varying vec4 vSm; varying vec3 vSt; varying float vSeed; float sRough, sMetal, sGlow, sBump;
      float sH(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float sN(vec3 p) { vec3 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f);
        return mix(mix(mix(sH(i), sH(i + vec3(1, 0, 0)), f.x), mix(sH(i + vec3(0, 1, 0)), sH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(sH(i + vec3(0, 0, 1)), sH(i + vec3(1, 0, 1)), f.x), mix(sH(i + vec3(0, 1, 1)), sH(i + 1.0), f.x), f.y), f.z); }
      vec3 sStone(vec3 p) { // pebbles in cement: x shade, y edge, z id
        vec3 i = floor(p), f = fract(p), o = vec3(0.0); float d1 = 9.0, d2 = 9.0;
        for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) { vec3 g = vec3(a, b, c), q = i + g, r = g + 0.04 + 0.92 * vec3(sH(q), sH(q + 7.7), sH(q + 15.1)) - f; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; o.x = sH(q + 3.3); o.z = sH(q + 9.1); } else if (d < d2) d2 = d; }
        o.y = sqrt(d2) - sqrt(d1); return o; }`)
      .replace('#include <map_fragment>', `{
        vec3 c = vSc, p = vSp + vSeed * 17.0; float fin = vSm.z, id = vSm.w + vSeed, far = clamp(length(fwidth(vSp)) * 90.0, 0.0, 1.0), near = 1.0 - far; sRough = vSm.x; sMetal = vSm.y; sGlow = 0.0; sBump = 0.0;
        float big = sN(p * 2.3), mid = sN(p * 11.0), fine = near > 0.02 ? sN(p * 63.0) : 0.5;
        if (fin > 11.5) { c *= vSt * (0.90 + 0.12 * big); float wv = near * (sin(vSp.x * 1900.0) * sin(vSp.y * 1900.0)); c *= 1.0 + 0.10 * wv; sBump = 0.0014 * mid; }
        else if (fin > 10.5) { c *= 0.85 + 0.3 * mid; sRough += 0.18 * (fine - 0.5); sBump = 0.0012 * mid; }
        else if (fin < 0.5 || fin > 9.5) { // paint: sun-chalked, scuffed, a few chips to primer and rust low down
          if (fin > 9.5) c *= vSt; float chip = smoothstep(0.76, 0.80, sN(p * 27.0) * 0.55 + mid * 0.45 + 0.05 * vSeed - 0.05 * smoothstep(0.0, 1.0, vSp.y)) * near;
          c *= 0.86 + 0.24 * big + 0.08 * (fine - 0.5); c = mix(c, vec3(0.10, 0.042, 0.018) * (0.6 + fine), chip * 0.85); sRough += 0.16 * (mid - 0.5) + chip * 0.35; sMetal *= 1.0 - chip; sBump = -chip * 0.0006 + mid * 0.0002;
        } else if (fin < 2.5) { // timber: grain runs along x or y, silvering with age
          vec3 g = fin < 1.5 ? vec3(p.x * 1.6, p.y * 34.0, p.z * 34.0) : vec3(p.x * 34.0, p.y * 1.6, p.z * 34.0); g += id * 31.0;
          float ring = sN(g * vec3(0.35)), gr = sN(g), hair = near > 0.02 ? sN(g * vec3(3.1)) : 0.5, crack = smoothstep(0.70, 0.80, sN(g * vec3(1.3) + 41.0)) * near;
          c *= (0.60 + 0.42 * ring + 0.30 * gr + 0.22 * (hair - 0.5)) * (0.84 + 0.32 * fract(id * 7.31)); c = mix(c, vec3(dot(c, vec3(0.34, 0.5, 0.16))) * vec3(1.08, 1.03, 0.96), 0.30 * big); c *= 1.0 - 0.55 * crack; sRough += 0.12 * (gr - 0.5); sBump = (gr * 0.0007 + hair * 0.0004 - crack * 0.0016);
        } else if (fin < 3.5) { // cast concrete with exposed pebbles
          vec3 s = near > 0.05 ? sStone(vSp * 85.0) : vec3(0.5, 0.3, 0.5); float peb = smoothstep(0.04, 0.22, s.y);
          vec3 st = mix(vec3(0.66, 0.60, 0.52), vec3(1.42, 1.32, 1.16), s.x) * mix(vec3(1.0), vec3(1.12, 0.94, 0.80), step(0.7, s.z)); vec3 a = c * mix(vec3(0.62), st, peb);
          c = mix(a, c * 0.98, far) * (0.80 + 0.36 * big); c *= 1.0 - 0.28 * smoothstep(0.45, 0.8, sN(vec3(p.x * 9.0, p.y * 0.7, p.z * 9.0))); sRough = mix(0.92, 0.62, peb * near); sBump = peb * 0.0022;
        } else if (fin < 4.5) { c *= 0.88 + 0.16 * big + 0.10 * (mid - 0.5) + 0.22 * (fine - 0.5); c *= 1.0 - 0.25 * smoothstep(0.62, 0.8, sN(p * vec3(4.0, 0.8, 4.0))); sBump = fine * 0.0008; }
        else if (fin < 5.5) { // galvanised or mill aluminium: spangle and handling marks
          float sp = near > 0.02 ? sH(floor(p * 70.0 + 3.0 * sN(p * 40.0))) : 0.5; c *= 0.82 + 0.16 * sp + 0.20 * (big - 0.5); sRough += 0.14 * (sp - 0.5) + 0.2 * (mid - 0.5); c = mix(c, vec3(0.20, 0.17, 0.14), 0.35 * smoothstep(0.55, 0.85, mid * 0.6 + big * 0.4)); }
        else if (fin < 6.5) { // frosted pane, lamp behind it just coming on
          vec2 q = vec2(length(vSp.xz) * 0.0, vSp.y - 4.32); sGlow = 0.24 + 1.5 * exp(-q.y * q.y * 34.0); sGlow *= 0.88 + 0.24 * vSeed; c *= 0.92 + 0.12 * big; c *= 1.0 - 0.35 * smoothstep(4.20, 4.10, vSp.y); }
        else if (fin < 7.5) sGlow = 1.0;
        else if (fin < 8.5) { c *= 0.90 + 0.12 * big + 0.10 * (mid - 0.5); float scuff = smoothstep(0.62, 0.80, sN(p * vec3(24.0, 6.0, 24.0))) * smoothstep(0.75, 0.0, vSp.y); c = mix(c, c * 0.45 + 0.03, 0.55 * scuff); sRough += 0.2 * scuff + 0.1 * (mid - 0.5); }
        else { // cast iron, foot-polished high spots, rust in the pits
          c *= 0.7 + 0.5 * mid + 0.3 * (fine - 0.5); c = mix(c, vec3(0.105, 0.052, 0.027), 0.55 * smoothstep(0.45, 0.75, big * 0.5 + mid * 0.5)); sBump = mid * 0.0008 + fine * 0.0006; }
        float grime = smoothstep(0.34, 0.0, vSp.y + (mid - 0.5) * 0.22); if (fin < 5.5 || fin > 7.5) c = mix(c, vec3(0.060, 0.052, 0.040), grime * 0.32);
        sRough = clamp(sRough, 0.08, 1.0); diffuseColor.rgb = c; }`)
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = sMetal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${lite ? '' : `{ vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition); float bx = dFdx(sBump), by = dFdy(sBump); vec3 R1 = cross(py, normal), R2 = cross(normal, px); float det = dot(px, R1);
          float k = clamp(1.0 - length(vViewPosition) / 16.0, 0.0, 1.0); if (k > 0.0) normal = normalize(abs(det) * normal - k * sign(det) * -(bx * R1 + by * R2)); }`}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vSm.z > 6.5 ? vec3(0.03, 0.16, 2.2) * sGlow : vec3(1.0, 0.72, 0.40) * sGlow * 1.15;');
  });
}

// Two BatchedMeshes over one list of items { t, x, y, z, a, s, tint, m? }. types: name -> { lods: [near, far?], near: metres, cull: metres }
export class Street {
  constructor(types, items, scene, TER, { lite = false, K = 1 } = {}) {
    this.items = items; this.K = K; this.lx = 1e9; this.ly = 1e9; this.mat = furnitureMaterial(lite);
    const used = Object.entries(types).filter(([k]) => items.some((i) => i.t === k)), build = (l) => {
      const gs = used.map(([k, t]) => [k, t.lods[Math.min(l, t.lods.length - 1)]]); let nv = 0, ni = 0; for (const [, g] of gs) { nv += g.attributes.position.count; ni += g.index.count; }
      const b = new THREE.BatchedMesh(items.length, nv, ni, this.mat), id = {}; for (const [k, g] of gs) id[k] = b.addGeometry(g);
      b.frustumCulled = false; b.receiveShadow = true; b.castShadow = l === 0; b.sortObjects = l === 0; b.name = 'street' + l; scene.add(b); return { b, id, tris: ni / 3 };
    };
    this.near = build(0); this.far = build(1); this.tris = [this.near.tris, this.far.tris];
    const P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), T = new THREE.Color();
    items.forEach((it, i) => {
      const m = it.m || M.compose(P.set(it.x, TER.h(it.x, it.y) + (it.z || 0), -it.y), Q.setFromAxisAngle(up, it.a || 0), S.setScalar(it.s || 1)), ty = types[it.t]; it.near = ty.near * K; it.cull = ty.cull * K;
      for (const L of [this.near, this.far]) { L.b.addInstance(L.id[it.t]); L.b.setMatrixAt(i, m); L.b.setColorAt(i, T.set(it.tint || '#ffffff')); L.b.setVisibleAt(i, false); }
    });
  }
  update(x, y) {
    if (Math.hypot(x - this.lx, y - this.ly) < 2.5) return; this.lx = x; this.ly = y; const N = this.near.b, F = this.far.b, I = this.items;
    let n = 0, f = 0; for (let i = 0; i < I.length; i++) { const it = I[i], d = Math.hypot(it.x - x, it.y - y), a = d < it.near, b = !a && d < it.cull; N.setVisibleAt(i, a); F.setVisibleAt(i, b); if (a) n++; else if (b) f++; }
    this.shown = [n, f];
  }
}
