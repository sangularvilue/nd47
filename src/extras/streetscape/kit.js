// Shared kit for the street furniture: vertices carry colour, roughness, metalness and a finish, so every object uses one material
// and all of it draws as two batches (near: full models with shadows; far: light models without).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch } from '../../materials.js';
import { loadPieces } from '../dressing/pieces.js';

// finishes, read by the shader below
export const FIN = { paint: 0, woodX: 1, woodY: 2, aggregate: 3, concrete: 4, galv: 5, glass: 6, blue: 7, plastic: 8, iron: 9, tint: 10, film: 11, cloth: 12, hand: 13, cast: 14, lumber: 15, pad: 16, sod: 17, spoke: 18 };
const col = new THREE.Color();
export function piece(g, c, { r = 0.6, m = 0, f = 0, x = 0, y = 0, z = 0, flat = false } = {}) {
  if (g.index && flat) { g = g.toNonIndexed(); g.computeVertexNormals(); }
  g.translate(x, y, z); if (g.userData.arris?.length !== g.attributes.position.count) delete g.userData.arris;
  const n = g.attributes.position.count;
  if (!g.index) { const ix = new Uint32Array(n); for (let i = 0; i < n; i++) ix[i] = i; g.setIndex(new THREE.BufferAttribute(ix, 1)); }
  else if (!(g.index.array instanceof Uint32Array)) g.setIndex(new THREE.BufferAttribute(new Uint32Array(g.index.array), 1));
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  col.set(c); const E = g.userData.arris, C = new Uint8Array(n * 4), M = new Uint8Array(n * 4), q = [col.r, col.g, col.b].map((v) => Math.round(Math.sqrt(v) * 255));
  for (let i = 0; i < n; i++) { C.set([...q, E ? E[i] : 0], i * 4); M.set([r * 255, m * 255, f * 10, Math.floor(Math.abs(x * 37.7 + y * 91.3 + z * 53.1) * 40) % 256], i * 4); }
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
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: 0, bevelOffset: 0, bevelSegments: 1 }); g.translate(0, 0, -d / 2 + b);
  const n = g.attributes.normal; g.userData.arris = Uint8Array.from({ length: n.count }, (_, i) => (Math.max(Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))) < 0.96 ? 255 : 0)); return g; // where the paint goes first
}

export function furnitureMaterial(lite) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.6, emissive: 0xffffff });
  return patch(mat, 'street' + (lite ? 'L' : ''), (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCol, aMat; varying vec3 vSc, vSp; varying vec4 vSm; varying vec3 vSt, vSn; varying float vSeed, vEd;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSc = aCol.rgb * aCol.rgb; vSm = vec4(aMat.xy, floor(aMat.z * 25.5 + 0.5), aMat.w); vSp = position; vSt = vec3(1.0); vSeed = 0.0; vEd = aCol.a; vSn = normal;
        #ifdef USE_BATCHING
          vSeed = fract(batchingMatrix[3].x * 0.3717 + batchingMatrix[3].z * 0.1931); vSn = mat3(batchingMatrix) * normal;
        #endif
        #ifdef USE_BATCHING_COLOR
          vSt = getBatchingColor(getIndirectIndex(gl_DrawID));
        #endif
        if (vSm.z > 17.5) { // a spoke: never much under half a pixel, fewer of them further off
          vec4 sO = vec4(position, 1.0);
          #ifdef USE_BATCHING
            sO = batchingMatrix * sO;
          #endif
          float sD = length((modelViewMatrix * sO).xyz), sP = sD * 0.0009 / projectionMatrix[1][1]; transformed += normal * max(0.0, 0.55 * sP - 0.00115); if (vSm.w > 1.0 - smoothstep(9.0, 21.0, sD)) transformed = vec3(-0.52, 0.34, 0.0); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSc, vSp; varying vec4 vSm; varying vec3 vSt, vSn; varying float vSeed, vEd; float sRough, sMetal, sGlow, sBump;${lite ? '' : ' vec3 sGrad = vec3(0.0);'}
      float sH(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float sN(vec3 p) { vec3 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f);
        return mix(mix(mix(sH(i), sH(i + vec3(1, 0, 0)), f.x), mix(sH(i + vec3(0, 1, 0)), sH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(sH(i + vec3(0, 0, 1)), sH(i + vec3(1, 0, 1)), f.x), mix(sH(i + vec3(0, 1, 1)), sH(i + 1.0), f.x), f.y), f.z); }
${lite ? `      vec3 sStone(vec3 p) { // pebbles in cement: x shade, y edge, z id
        vec3 i = floor(p), f = fract(p), o = vec3(0.0); float d1 = 9.0, d2 = 9.0;
        for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) { vec3 g = vec3(a, b, c), q = i + g, r = g + 0.04 + 0.92 * vec3(sH(q), sH(q + 7.7), sH(q + 15.1)) - f; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; o.x = sH(q + 3.3); o.z = sH(q + 9.1); } else if (d < d2) d2 = d; }
        o.y = sqrt(d2) - sqrt(d1); return o; }` : `      vec4 sPebble(vec3 P, out vec3 G) { // round stones of 5 to 15 mm, a little longer one way, cut by the face at any depth: x how far inside (1 middle, < 0 cement), y shade, z hue, w id; G: slope of the relief
        vec3 p = P * 78.0, i = floor(p), f = p - i, at = vec3(0.0), sh = vec3(1.0); vec4 o = vec4(-1.0, 0.5, 0.5, 0.0); float R0 = 1.0;
        for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) { vec3 g = vec3(a, b, c), q = fract((i + g) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); q = fract((q.xxy + q.yxx) * q.zyx);
          vec3 k = 0.80 + 0.45 * q.yzx, d = (g + 0.12 + 0.76 * q - f) * k; float R = 0.34 + 0.40 * fract(q.x * 7.3 + q.z * 5.1), h = 1.0 - length(d) / R; if (h > o.x) { o = vec4(h, fract(q.y * 9.7 + q.x), fract(q.z * 11.3), fract(q.x * 13.1 + q.y * 3.7)); at = d; sh = k; R0 = R; } }
        G = o.x > 0.0 ? at * sh / max(length(at), 1e-4) * 0.40 * smoothstep(0.0, 0.10, o.x) * smoothstep(1.0, 0.25, o.x) : vec3(0.0); return o; }`}`)
      .replace('#include <map_fragment>', `{
        vec3 c = vSc, p = vSp + vSeed * 17.0; float fin = vSm.z, id = vSm.w + vSeed, far = clamp(length(fwidth(vSp)) * 90.0, 0.0, 1.0), near = 1.0 - far; sRough = vSm.x; sMetal = vSm.y; sGlow = 0.0; sBump = 0.0;
        vec3 wn = normalize(vSn); if (!gl_FrontFacing) wn = -wn; float age = fract(vSeed * 7.31), edge = smoothstep(0.35, 0.95, vEd); // no two copies equally old
        float big = sN(p * 2.3), mid = sN(p * 11.0), fine = near > 0.02 ? sN(p * 63.0) : 0.5;
        if (fin > 17.5) { c *= 0.8 + 0.4 * id; }
        else if (fin > 16.5) c *= 0.75 + 0.5 * mid; // turf over an edge, soil in a joint
        else if (fin > 15.5) { // broom-finished concrete under a bench: fine ridges, rust and dirt washed from the four feet, soil along the turf
          vec2 q = abs(vSp.xz); float ridge = near * (sN(vec3(p.x * 5.0, 1.0, p.z * 330.0)) - 0.5), foot = min(length(vSp.xz - vec2(sign(vSp.x) * 0.885, 0.19)), length(vSp.xz - vec2(sign(vSp.x) * 0.885, -0.30))), w = mid * 0.12 + big * 0.10;
          c *= 0.86 + 0.22 * big + 0.10 * (mid - 0.5) + 0.20 * ridge + 0.16 * near * (fine - 0.5); c *= mix(vec3(1.0), vec3(0.90, 0.76, 0.60), smoothstep(0.24, 0.02, foot + w - 0.10) * 0.55); c = mix(c, vec3(0.20, 0.090, 0.035), smoothstep(0.085, 0.02, foot + w * 0.5 - 0.05) * 0.40 * (0.4 + age));
          c *= 1.0 - 0.30 * smoothstep(0.50, 0.95, sN(p * vec3(3.1, 1.0, 3.7) + 9.0)); float rim = min(1.1 - q.x, vSp.z + 0.46); c = mix(c, vec3(0.105, 0.085, 0.055), 0.6 * smoothstep(0.10, 0.0, rim + (mid - 0.5) * 0.10)); sBump = ridge * 0.0013 + fine * 0.0004; }
        else if (fin > 14.5) { // recycled plastic lumber: matte, speckled all through, bleached where the sun lies on it
          float sp = near > 0.02 ? sN(p * vec3(210.0, 390.0, 390.0)) : 0.5, sp2 = near > 0.02 ? sN(p * vec3(90.0, 640.0, 640.0) + 5.0) : 0.5; c *= 0.90 + 0.12 * big + 0.10 * (mid - 0.5) + near * (0.34 * (sp - 0.5) + 0.22 * (sp2 - 0.5));
          float sun = smoothstep(0.1, 0.95, wn.y); c = mix(c, vec3(dot(c, vec3(0.34, 0.5, 0.16))) * vec3(1.22, 1.04, 0.92) * 1.10, (0.12 + 0.26 * age) * (0.45 + 0.55 * sun)); c *= 1.0 - 0.20 * smoothstep(0.62, 0.80, sN(p * vec3(5.0, 14.0, 14.0))) * (1.0 - 0.5 * sun); sRough += 0.10 * (sp - 0.5); sBump = sp * 0.00035 + sp2 * 0.0002; }
        else if (fin > 13.5) { // dark paint on cast aluminium: rubbed pale along the arrises, chalk and lime left in the hollows
          float n = 0.55 * mid + 0.25 * big + 0.20 * fine, hol = step(0.2, vEd) * step(vEd, 0.33), low = smoothstep(0.50, 0.05, vSp.y); c *= 0.84 + 0.26 * big + 0.12 * (fine - 0.5); c *= 1.0 - 0.28 * hol;
          float rub = edge * smoothstep(0.36, 0.66, n + 0.12 * age), chalk = hol * smoothstep(0.44, 0.70, n + 0.10 * age + 0.06 * low), bloom = (1.0 - hol) * smoothstep(0.60, 0.82, sN(p * 17.0) * 0.6 + n * 0.4 + 0.06 * low);
          c = mix(c, vec3(0.26, 0.28, 0.31), clamp(0.62 * rub + 0.48 * chalk + 0.22 * bloom * (vEd > 0.1 && vEd < 0.18 ? 0.2 : 1.0), 0.0, 0.75)); c = mix(c, c * 1.35 + 0.012, 0.35 * smoothstep(0.3, 1.0, wn.y)); sRough += 0.20 * (n - 0.5) + 0.25 * max(rub, chalk); sBump = mid * 0.0003 + fine * 0.00015; }
        else if (fin > 12.5) { // iron that hands and sleeves have polished: bright along the top, black paint left in the hollows
          float w = smoothstep(0.15, 0.85, wn.y + 0.75 * (mid - 0.5) + 0.5 * (big - 0.5) + 0.25 * age); c = mix(c * (0.75 + 0.4 * mid), vec3(0.30, 0.285, 0.265) * (0.8 + 0.3 * fine), w * 0.9); c = mix(c, vec3(0.10, 0.045, 0.02), (1.0 - w) * 0.6 * smoothstep(0.60, 0.72, mid)); sRough = mix(0.5, 0.24, w); sMetal = mix(0.3, 0.95, w); sBump = -w * 0.0002; }
        else if (fin > 11.5) { c *= vSt * (0.90 + 0.12 * big); float wv = near * (sin(vSp.x * 1900.0) * sin(vSp.y * 1900.0)); c *= 1.0 + 0.10 * wv; sBump = 0.0014 * mid; }
        else if (fin > 10.5) { c *= 0.85 + 0.3 * mid; sRough += 0.18 * (fine - 0.5); sBump = 0.0012 * mid; }
        else if (fin < 0.5 || fin > 9.5) { // paint: sun-chalked, scuffed, a few chips to primer and rust low down
          if (fin > 9.5) c *= vSt; float alu = step(vSm.y, 0.2) * step(0.1, vSm.y), n = sN(p * 27.0) * 0.55 + mid * 0.45 + 0.07 * age - 0.05 * smoothstep(0.0, 1.0, vSp.y) + edge * (0.13 + 0.12 * age) * near - 0.055 - 0.03 * alu, rag = near > 0.02 ? 0.16 * (sN(p * 118.0) - 0.5) + 0.10 * (fine - 0.5) : 0.0, chip = smoothstep(0.80, 0.83, n + rag) * near, rim = smoothstep(0.755, 0.81, n + rag) * near - chip;
          c *= 0.86 + 0.24 * big + 0.08 * (fine - 0.5); c = mix(c, c * 1.5 + 0.035, 0.35 * smoothstep(0.35, 1.0, wn.y) * (0.5 + 0.5 * mid)); // chalked where the sun stands on it
          float run = smoothstep(0.66, 0.84, sN(vec3(p.x * 46.0, p.y * 2.2, p.z * 46.0)) * 0.8 + 0.2 * age) * (1.0 - abs(wn.y)) * near; c = mix(c, vec3(0.13, 0.052, 0.020), 0.22 * run * age * (1.0 - alu));
          c = mix(c, vec3(0.30, 0.285, 0.26), max(rim, 0.0) * 0.12); c = mix(c, mix(mix(vec3(0.034, 0.017, 0.010), vec3(0.105, 0.044, 0.018), fine) * (0.6 + 0.7 * fine), vec3(0.32, 0.33, 0.34), alu), chip * 0.9); // sheet aluminium shows grey, iron shows rust
          sRough += 0.16 * (mid - 0.5) + chip * 0.35 + run * 0.1; sMetal *= 1.0 - chip; sBump = -chip * 0.0009 + mid * 0.0002;
        } else if (fin < 2.5) { // timber: grain runs along x or y, silvering with age
          vec3 g = fin < 1.5 ? vec3(p.x * 1.6, p.y * 34.0, p.z * 34.0) : vec3(p.x * 34.0, p.y * 1.6, p.z * 34.0); g += id * 31.0;
          float ring = sN(g * vec3(0.35)), gr = sN(g), hair = near > 0.02 ? sN(g * vec3(3.1)) : 0.5, crack = smoothstep(0.70, 0.80, sN(g * vec3(1.3) + 41.0)) * near;
          c *= (0.60 + 0.42 * ring + 0.30 * gr + 0.22 * (hair - 0.5)) * (0.84 + 0.32 * fract(id * 7.31)); c = mix(c, vec3(dot(c, vec3(0.34, 0.5, 0.16))) * vec3(1.08, 1.03, 0.96), 0.30 * big); c *= 1.0 - 0.55 * crack; c = mix(c, c * 1.35 + 0.02, edge * 0.45 * smoothstep(0.35, 0.65, mid));
          float seat = smoothstep(0.6, 0.95, wn.y) * smoothstep(0.38, 0.43, vSp.y) * smoothstep(0.56, 0.50, vSp.y); c *= 1.0 + 0.16 * seat; sRough -= 0.16 * seat; ${lite ? `float lich = smoothstep(0.70, 0.76, sN(p * 19.0) * 0.7 + mid * 0.3) * (1.0 - seat) * age * near * step(0.6, vSm.x);` : `float up = smoothstep(0.3, 0.9, wn.y), lich = smoothstep(0.64, 0.80, sN(p * 74.0) * 0.55 + sN(p * 27.0) * 0.30 + 0.22 * up + 0.10 * edge + 0.10 * smoothstep(0.30, 0.0, vSp.y)) * (1.0 - seat) * age * near * step(0.6, vSm.x);`} c = mix(c, vec3(0.30, 0.32, 0.25), 0.55 * lich); sRough += 0.12 * (gr - 0.5) + 0.1 * lich; sBump = (gr * 0.0007 + hair * 0.0004 - crack * 0.0016);
        } else if (fin < 3.5) { // cast concrete with exposed pebbles
${lite ? `          // a pebble is 12 mm: below some four pixels each its edge is steeper than the picture can hold and glitters in low sun, so relief, gloss and shade go by the size of a pixel
          float px = max(length(dFdx(vSp)), length(dFdy(vSp))), see = 1.0 - smoothstep(0.0018, 0.0085, px), lie = 1.0 - smoothstep(0.0007, 0.0028, px);
          vec3 s = see > 0.01 ? sStone(vSp * 85.0) : vec3(0.5, 0.3, 0.5); float peb = smoothstep(0.04, 0.22, s.y);
          vec3 st = mix(vec3(0.66, 0.60, 0.52), vec3(1.42, 1.32, 1.16), s.x) * mix(vec3(1.0), vec3(1.12, 0.94, 0.80), step(0.7, s.z)); vec3 a = c * mix(vec3(0.72), st, peb);
          c = mix(c * 0.98, a, see) * (0.80 + 0.36 * big); c *= 1.0 - 0.28 * smoothstep(0.45, 0.8, sN(vec3(p.x * 9.0, p.y * 0.7, p.z * 9.0))); sRough = mix(0.90, 0.70, peb * lie); sBump = peb * 0.0011 * lie;` : `          // the size of a pixel on the stone decides what is drawn: first the relief goes, then the pebbles, so that nothing glitters from afar
          float px = max(length(dFdx(vSp)), length(dFdy(vSp))), see = 1.0 - smoothstep(0.0022, 0.0080, px), lie = 1.0 - smoothstep(0.0012, 0.0048, px), post = 1.0 - smoothstep(0.19, 0.21, length(vSp.xz)); vec3 G = vec3(0.0);
          float seam = (abs(vSp.z + 0.0014 * (sN(vSp * vec3(1.0, 40.0, 1.0)) - 0.5)) - 0.0012) + 9.0 * step(abs(vSp.x), 1.2 * abs(vSp.z)), belt = post > 0.5 ? abs(vSp.y - 0.62 - 0.002 * mid) - 0.001 : 9.0, joint = min(seam, belt); // where the halves of the mould met, and shaft and foot
          float paste = max(smoothstep(0.013, 0.003, joint), 0.75 * edge * smoothstep(0.35, 0.6, mid)); c *= vec3(1.0, 0.995, 0.985) * (0.88 + 0.24 * big) * (0.95 + 0.10 * mid);
          if (see > 0.01) { vec4 s = sPebble(vSp, G); float in_ = smoothstep(0.02, 0.22, s.x) * (1.0 - paste), grit = sN(vSp * 420.0) - 0.5; vec3 st = c * mix(0.80, 1.22, s.y) * mix(vec3(1.0), s.z > 0.5 ? vec3(1.07, 0.98, 0.88) : vec3(0.95, 0.99, 1.03), 0.75) * (1.0 - 0.34 * step(0.93, s.w));
            c = mix(c, mix(c * (0.94 + 0.16 * grit) * (1.0 - 0.20 * smoothstep(-0.30, 0.0, s.x) * (1.0 - in_) * (1.0 - paste)), st, in_), see); G *= (1.0 - paste) * lie; sRough = mix(0.93, 0.74, in_ * lie); } else sRough = 0.90;
          float fl = 1.0 - smoothstep(0.0008, 0.0030, px); c *= 1.0 + 0.10 * smoothstep(0.0012, 0.0, joint) * fl - 0.24 * smoothstep(0.0, 0.0012, joint) * smoothstep(0.0040, 0.0016, joint) * fl;
          // rain runs down the faces, most of it under the lantern; the foot is dark with damp and splashed soil
          float run = smoothstep(0.50, 0.82, sN(vec3(p.x * 34.0, p.y * 0.55, p.z * 34.0)) * 0.7 + mid * 0.3) * (1.0 - abs(wn.y)), low = vSp.y + (sN(p * vec3(9.0, 3.0, 9.0)) - 0.5) * 0.30; c *= 1.0 - run * (0.13 + 0.16 * post * smoothstep(2.4, 3.8, vSp.y));
          c *= 1.0 - 0.30 * smoothstep(0.62, 0.10, low); float soil = smoothstep(0.34, 0.02, low) * smoothstep(0.30, 0.62, sN(p * 57.0) * 0.5 + fine * 0.5 + 0.35 * smoothstep(0.16, 0.0, low)); c = mix(c, vec3(0.085, 0.066, 0.044), 0.55 * soil); sGrad = G;`}
        } else if (fin < 4.5) { c *= 0.88 + 0.16 * big + 0.10 * (mid - 0.5) + 0.22 * (fine - 0.5); c *= 1.0 - 0.25 * smoothstep(0.62, 0.8, sN(p * vec3(4.0, 0.8, 4.0))); sBump = fine * 0.0008; }
        else if (fin < 5.5) { // galvanised or mill aluminium: spangle and handling marks; the grey skin of oxide scatters light, bare metal would only mirror and go black in shade
          sMetal *= 0.5; float sp = near > 0.02 ? sH(floor(p * 70.0 + 3.0 * sN(p * 40.0))) : 0.5; c *= 0.82 + 0.16 * sp + 0.20 * (big - 0.5); sRough += 0.14 * (sp - 0.5) + 0.2 * (mid - 0.5); c = mix(c, vec3(0.20, 0.17, 0.14), 0.35 * smoothstep(0.55, 0.85, mid * 0.6 + big * 0.4)); }
        else if (fin < 6.5) { // frosted pane, lamp behind it just coming on
          vec2 q = vec2(length(vSp.xz) * 0.0, vSp.y - 4.32); sGlow = 0.24 + 1.5 * exp(-q.y * q.y * 34.0); sGlow *= 0.05 * (0.88 + 0.24 * vSeed); c *= 0.6; c *= 0.92 + 0.12 * big; c *= 1.0 - 0.35 * smoothstep(4.20, 4.10, vSp.y); }
        else if (fin < 7.5) sGlow = 1.0;
        else if (fin < 8.5) { c *= 0.90 + 0.12 * big + 0.10 * (mid - 0.5); float scuff = smoothstep(0.62, 0.80, sN(p * vec3(24.0, 6.0, 24.0))) * smoothstep(0.75, 0.0, vSp.y); c = mix(c, c * 0.45 + 0.03, 0.55 * scuff); sRough += 0.2 * scuff + 0.1 * (mid - 0.5); }
        else { // cast iron, foot-polished high spots, rust in the pits
          c *= 0.7 + 0.5 * mid + 0.3 * (fine - 0.5); c = mix(c, vec3(0.105, 0.052, 0.027), 0.55 * smoothstep(0.45, 0.75, big * 0.5 + mid * 0.5)); sBump = mid * 0.0008 + fine * 0.0006; }
        if (fin > 0.5 && fin < 4.5) { // moss and algae: the foot, the north side, whatever stays wet
          float wood = 1.0 - step(2.5, fin), m = 0.50 * smoothstep(0.42, 0.0, vSp.y) + 0.26 * smoothstep(0.2, 0.9, -wn.z) + 0.04 * smoothstep(0.3, 0.9, wn.y) * (1.0 - wood) + 0.30 * (age - 0.5), v = smoothstep(0.66, 0.86, m + 0.35 * mid + 0.22 * sN(p * 31.0) + 0.24 * (fine - 0.5)) * (1.0 - 0.45 * wood);
          c = mix(c, mix(vec3(0.030, 0.042, 0.014), vec3(0.085, 0.105, 0.034), fine), v * (abs(fin - 3.0) < 0.5 ? ${lite ? '0.4 : 0.8' : '0.25 : fin > 3.5 ? 0.30 : 0.8'})); sRough = mix(sRough, 0.95, v); sBump += v * fine * 0.0012; }
        float grime = smoothstep(0.34, 0.0, vSp.y + (mid - 0.5) * 0.22); if (fin < 5.5 || (fin > 7.5 && fin < 15.5)) c = mix(c, vec3(0.060, 0.052, 0.040), grime * 0.32);
        sRough = clamp(sRough, 0.08, 1.0); diffuseColor.rgb = c; }`)
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = sMetal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${lite ? '' : `{ vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition); float bx = dFdx(sBump) + dot(sGrad, dFdx(vSp)), by = dFdy(sBump) + dot(sGrad, dFdy(vSp)); vec3 R1 = cross(py, normal), R2 = cross(normal, px); float det = dot(px, R1);
          float k = clamp(1.0 - length(vViewPosition) / 16.0, 0.0, 1.0); if (k > 0.0) normal = normalize((abs(det) + 1e-12) * normal - k * sign(det) * -(bx * R1 + by * R2)); }`}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vSm.z > 6.5 ? vec3(0.03, 0.16, 2.2) * sGlow : vec3(1.0, 0.72, 0.40) * sGlow * 1.15;');
  });
}

// the pieces of tools/street in this material's attributes: colour + how far an edge stands out, roughness/metal/finish/seed
export async function loadStreet() {
  const all = await loadPieces(new URL('../../../assets/street/street.bin', import.meta.url));
  // the shade baked under the folded bag sits on the drum's only row of points between rim and foot and would run down the whole side: a bin went from pale to black where it came near
  for (const k of ['bin0', 'bin1', 'bin2']) for (const g of all[k] || []) { const c = g.attributes.aC.array, p = g.attributes.position; for (let i = 0; i < p.count; i++) if (c[i * 4 + 3] === 3 && p.getY(i) > 0.02 && p.getY(i) < 0.68 && Math.hypot(p.getX(i), p.getZ(i)) > 0.21 + 0.13 * p.getY(i)) { c[i * 4] = 152; c[i * 4 + 1] = 142; c[i * 4 + 2] = 126; } }
  for (const l of Object.values(all)) for (const g of l) { const c = g.attributes.aC.array, x = g.attributes.aP.array, n = c.length / 4, C = new Uint8Array(n * 4), M = new Uint8Array(n * 4); for (let i = 0; i < n * 4; i += 4) { C[i] = c[i]; C[i + 1] = c[i + 1]; C[i + 2] = c[i + 2]; C[i + 3] = x[i + 3]; M[i] = x[i]; M[i + 1] = x[i + 1]; M[i + 2] = c[i + 3] * 10; M[i + 3] = 97; } for (const k of ['aC', 'aP', 'uv']) g.deleteAttribute(k); const q = g.attributes.normal, N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { N[i * 3] = q.getX(i); N[i * 3 + 1] = q.getY(i); N[i * 3 + 2] = q.getZ(i); } g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(M, 4, true)); }
  return all;
}

// Two BatchedMeshes over one list of items { t, x, y, z, a, s, tint, m? }. types: name -> { lods: [near, far?], near: metres, cull: metres, pieces?: [[closest, near], ...one pair a variant], close: metres }
export class Street {
  constructor(types, items, scene, TER, { lite = false, K = 1 } = {}) {
    this.items = items; this.K = K; this.lx = 1e9; this.ly = 1e9; this.mat = furnitureMaterial(lite);
    const used = Object.entries(types).filter(([k]) => items.some((i) => i.t === k)), build = (l) => {
      const gs = used.flatMap(([k, t]) => (!l && t.pieces ? t.pieces.flat().map((g) => [k, g]) : [[k, t.lods[Math.min(l, t.lods.length - 1)]]])); let nv = 0, ni = 0; for (const [, g] of gs) { nv += g.attributes.position.count; ni += g.index.count; }
      const more = l ? [] : used.flatMap(([k, t]) => (t.pieces ? [] : t.alt || []).map((g) => [k, g])); for (const [, g] of more) { nv += g.attributes.position.count; ni += g.index.count; }
      const b = new THREE.BatchedMesh(items.length, nv, ni, this.mat), id = {}; for (const [k, g] of [...gs, ...more]) (id[k] ||= []).push(b.addGeometry(g)); // some kinds have several near models
      b.frustumCulled = false; b.receiveShadow = true; b.castShadow = l === 0; b.sortObjects = l === 0; b.name = 'street' + l; scene.add(b); return { b, id, tris: ni / 3 };
    };
    // lamps are tall enough to need a level in between, with a shadow: a third batch holding only the kinds that have one
    this.near = build(0); this.far = build(1); this.mids = items.map((it, i) => (types[it.t].mid ? i : -1)).filter((i) => i >= 0); this.tris = [this.near.tris, this.far.tris];
    if (this.mids.length) { const ks = [...new Set(this.mids.map((i) => items[i].t))], gs = ks.map((k) => types[k].lods[2]), b = this.mid = new THREE.BatchedMesh(this.mids.length, gs.reduce((s, g) => s + g.attributes.position.count, 0), gs.reduce((s, g) => s + g.index.count, 0), this.mat); this.midId = Object.fromEntries(ks.map((k, i) => [k, b.addGeometry(gs[i])])); b.frustumCulled = false; b.castShadow = b.receiveShadow = true; b.sortObjects = false; b.name = 'street mid'; scene.add(b); }
    const P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), T = new THREE.Color();
    items.forEach((it, i) => {
      const m = it.m || M.compose(P.set(it.x, TER.h(it.x, it.y) + (it.z || 0), -it.y), Q.setFromAxisAngle(up, it.a || 0), S.setScalar(it.s || 1)), ty = types[it.t]; it.near = ty.near * K; it.cull = ty.cull * K;
      for (const L of [this.near, this.far]) { const ids = L.id[it.t], h = Math.abs(Math.round(it.x * 7.3 + it.y * 11.9)) + (it.v || 0), two = L === this.near && ty.pieces; if (two) { const v = h % two.length * 2; it.g = [ids[v], ids[v + 1]]; it.close = ty.close * K; it.c = 0; } L.b.addInstance(two ? it.g[1] : ids[h % ids.length]); L.b.setMatrixAt(i, m); L.b.setColorAt(i, T.set(it.tint || '#ffffff')); L.b.setVisibleAt(i, false); }
      if (ty.mid) { it.mid = ty.mid * K; const j = this.mid.addInstance(this.midId[it.t]); this.mid.setMatrixAt(j, m); this.mid.setColorAt(j, T); this.mid.setVisibleAt(j, false); it.j = j; }
    });
  }
  update(x, y) {
    if (Math.hypot(x - this.lx, y - this.ly) < 2.5) return; this.lx = x; this.ly = y; const N = this.near.b, F = this.far.b, I = this.items;
    let n = 0, f = 0; const glass = []; for (let i = 0; i < I.length; i++) { const it = I[i], d = Math.hypot(it.x - x, it.y - y), a = d < it.near, c = !a && d < (it.mid || 0), b = !a && !c && d < it.cull; N.setVisibleAt(i, a); F.setVisibleAt(i, b); if (it.mid) this.mid.setVisibleAt(it.j, c); if (a) n++; else if (b) f++; if (it.g) { const c1 = d < it.close ? 1 : 0; if (c1 !== it.c) { it.c = c1; N.setGeometryIdAt(i, it.g[1 - c1]); } } if (a && it.glass) glass.push(it.glass); }
    this.panes?.show(glass);
    this.shown = [n, f];
  }
}
