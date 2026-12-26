// Ambient life: falling autumn leaves around the camera, foundation shrubs, lakeshore reeds.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch, windPatch, G } from './materials.js';
import { TER } from './terrain.js';
import { groundUniforms, LAWN_GLSL, TERR_GLSL, CURB } from './ground.js';
import { TURF } from './extras/turf.js';
import { leafMaterial, spray, LEAF_LIGHT, TRANS } from './eztrees.js';
import { cardGeometry, shrubCards } from './treegen.js';
import { mulberry, GeoBuilder, W, inPoly } from './geo.js';
import { FILM } from './level.js';
import { INDOORS } from './grotto/plan.js';

// nothing falls or lies inside the Grotto's cave (world x, z)
const ROOFED = `bool roofed(vec2 p) { return p.x > ${INDOORS[0].toFixed(2)} && p.x < ${INDOORS[2].toFixed(2)} && p.y > ${(-INDOORS[3]).toFixed(2)} && p.y < ${(-INDOORS[1]).toFixed(2)}; }`;

// How leaves gather, from the distances to walks (r), streets (g) and walls, beds and squares (b): swept off the paving, blown together at its edges, at kerbs, hedges and walls
const DRIFT = `
  vec3 ways(vec2 xz) { return (0.5 - textureLod(uGA, (vec2(xz.x, -xz.y) - uGBd.xy) / uGBd.zw, 0.0).rgb) * 4.0; }
  float drift(vec2 xz) { // the wind blows east-south-east: leaves pile up on the near side of what stands in its way, and the first grass after a walk combs out what crosses it
    const vec2 w = vec2(0.936, 0.351); vec3 d = ways(xz), a = ways(xz + w * 0.45), b = ways(xz - w * 0.5); float hard = min(d.x, min(d.y, d.z)), band = smoothstep(0.7, 0.05, hard), off = min(b.x, min(b.y, b.z));
    return mix(1.0 + 0.35 * band + band * (3.2 * smoothstep(0.02, 0.35, d.z - a.z) + 1.4 * smoothstep(0.1, -0.15, off)) + 0.9 * smoothstep(0.5, 0.1, d.z), 0.07 + smoothstep(-0.4, -0.04, hard) * (d.y < 0.0 ? 1.5 : 0.45), smoothstep(0.06, -0.06, hard)); }`;
const WAYS = 'uniform sampler2D uGA; uniform vec4 uGBd;';
// The sixteen photographed leaves of assets/walks/leaves.webp, four to a row from the top: seven maples, four oaks, three beeches, a red compound one, a round one. Each cell's mean colour is
// divided out, so a leaf keeps its veins and spots and takes the colour of the tree it fell from.
const LEAF_MEAN = `vec3[16](vec3(0.452,0.326,0.051),vec3(0.486,0.410,0.043),vec3(0.478,0.400,0.017),vec3(0.532,0.448,0.028),vec3(0.481,0.470,0.075),vec3(0.479,0.400,0.035),vec3(0.404,0.257,0.036),vec3(0.439,0.212,0.086),vec3(0.439,0.242,0.111),vec3(0.451,0.210,0.069),vec3(0.419,0.234,0.105),vec3(0.253,0.116,0.076),vec3(0.319,0.158,0.095),vec3(0.264,0.122,0.075),vec3(0.437,0.170,0.152),vec3(0.302,0.157,0.093))`;

const campusLike = (x, y) => x > -690 && x < 1070 && y > -1010 && y < 1030;

// lit front, glowing back: the crown leaves' lighting for a loose leaf
function leafLit(sh, colour, decl = '') {
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + decl).replace('#include <map_fragment>', 'vec4 lt = texture2D(map, vMapUv);' + colour).replace('#include <lights_physical_pars_fragment>', LEAF_LIGHT)
    .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n gLeafN = normal; ${TRANS} gAtt = 1.0;`)
    .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= 1.5;');
}
const KIND = (t) => (t.cell < 2 || t.cell === 7 ? 0 : t.cell < 4 ? 1 : t.cell === 9 || t.cell === 8 ? 3 : 2);     // which single leaf falls from which tree
// Single leaves let go of nearby crowns, tumble down at about a metre a second and lie where they land. Each tree owns a few,
// so a leaf's path depends only on its tree and the clock. Under the crowns the ground carries litter in the tree's own colours.
export function buildFallingLeaves(scene, T, quality = 'ultra') {
  const lite = T.lite, PER = FILM ? 12 : quality === 'ultra' ? 8 : 4, TREES = FILM ? 70 : lite ? 8 : quality === 'low' ? 10 : 30, MAXL = lite ? 26 : quality === 'low' ? 40 : 150, RL = lite ? 26 : quality === 'low' ? 45 : 95;
  const group = new THREE.Group(); scene.add(group);
  if (!spray.map) return { mesh: group, update() {} };
  // --- in the air
  const geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1, 2, 2)), n = TREES * PER; { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, (p.getX(i) ** 2 * 0.5 - p.getY(i) ** 2 * 0.3) * 0.9); geo.computeVertexNormals(); }
  const at = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; }, aT = at(4), aS = at(4), aK = at(4);
  geo.setAttribute('aT', aT); geo.setAttribute('aS', aS); geo.setAttribute('aK', aK); geo.instanceCount = 0;
  const mat = new THREE.MeshStandardMaterial({ map: spray.map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.65 });
  const common = (sh) => { sh.uniforms.uTime = G.time; sh.uniforms.uTerr = G.terr; sh.uniforms.uTB = G.terrB; };
  patch(mat, 'fallingLeaf', (sh) => {
    common(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aT, aS, aK; uniform float uTime; uniform sampler2D uTerr; uniform vec4 uTB; varying vec3 vLC;
      mat3 leafRot; vec3 leafPos; ${ROOFED}
      void leafMove() {      // aT tree x, z, crown bottom, crown radius; aS phase, angle, distance, height share; aK colour, kind
        float cyc = 34.0 + aS.x * 22.0, t = fract(uTime / cyc + aS.x * 7.3) * cyc, drop = aT.z + aS.w * 4.0, T = drop / 0.95, k = clamp(t / T, 0.0, 1.0), w = 1.0 - smoothstep(0.93, 1.0, k);
        vec2 xz = aT.xy + vec2(cos(aS.y), sin(aS.y)) * aT.w * aS.z + vec2(1.6, 0.6) * k * 1.4 + vec2(sin(t * 1.5 + aS.y * 5.0), cos(t * 1.15 + aS.y * 3.0)) * 0.42 * k;
        float g = texture2D(uTerr, (vec2(xz.x, -xz.y) - uTB.xy) / uTB.zw).r;
        leafPos = vec3(xz.x, g + 0.06 + drop * (1.0 - k) , xz.y);
        float a = 1.5708 + (sin(t * 2.1 + aS.y) * 1.1 + t * 0.7) * w, b = t * 1.7 * w + aS.y * 9.0, c = aS.y * 4.0 + t * 0.9 * w; if (k >= 1.0) { a = 1.5708; b = aS.y * 9.0; c = aS.y * 4.0; }
        leafRot = mat3(cos(b), 0.0, -sin(b), 0.0, 1.0, 0.0, sin(b), 0.0, cos(b)) * mat3(1.0, 0.0, 0.0, 0.0, cos(a), sin(a), 0.0, -sin(a), cos(a)) * mat3(cos(c), sin(c), 0.0, -sin(c), cos(c), 0.0, 0.0, 0.0, 1.0);
      }`)
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = vec2(0.75, 0.0) + (vec2(mod(aK.w, 2.0), 1.0 - floor(aK.w * 0.5)) + uv * 0.98 + 0.01) * 0.125; vLC = aK.rgb;')
      .replace('#include <beginnormal_vertex>', 'leafMove(); vec3 objectNormal = leafRot * normal;')
      .replace('#include <begin_vertex>', 'vec3 transformed = leafPos + leafRot * position * (roofed(leafPos.xz) ? 0.0 : 0.1 + 0.035 * fract(aS.x * 31.0));');
    leafLit(sh, 'diffuseColor.rgb *= vLC * lt.rgb * 2.5; diffuseColor.a *= lt.a;', 'varying vec3 vLC;');
  });
  const air = new THREE.Mesh(geo, mat); air.frustumCulled = false; air.receiveShadow = true; group.add(air);
  const NG = lite || quality === 'low' ? 0 : quality === 'ultra' ? 92 : 64; // cells to a side of the grid of single lying leaves
  // --- on the ground: a disc draped on the terrain, thinning out leaf by leaf from the trunk to past the crown's edge
  const disc = new THREE.InstancedBufferGeometry(), dp = [0, 0, 0], di = [], RN = 7, SN = 18; for (let r = 1; r <= RN; r++) for (let s = 0; s < SN; s++) { const a = s / SN * 6.28319; dp.push(Math.cos(a) * r / RN, 0, Math.sin(a) * r / RN); const c = 1 + (r - 1) * SN + s, d = 1 + (r - 1) * SN + (s + 1) % SN; if (r === 1) di.push(0, d, c); else { const e = c - SN, f = d - SN; di.push(e, d, c, e, f, d); } }
  disc.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); disc.setAttribute('normal', new THREE.Float32BufferAttribute(dp.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); disc.setIndex(di);
  const lat = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAXL * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; }, lT = lat(4), l1 = lat(3), l2 = lat(3); disc.setAttribute('aT', lT); disc.setAttribute('aC1', l1); disc.setAttribute('aC2', l2); disc.instanceCount = 0;
  const lm = new THREE.MeshStandardMaterial({ map: spray.litter, transparent: true, depthWrite: false, roughness: 0.85, envMapIntensity: 0.7 });
  patch(lm, 'litter', (sh) => {
    groundUniforms(sh); common(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aT; attribute vec3 aC1, aC2; uniform sampler2D uTerr; uniform vec4 uTB; varying vec3 vC1, vC2; varying vec4 vL; varying vec2 vUv2; varying float vRr; float lh(vec2 p) { return texture2D(uTerr, (vec2(p.x, -p.y) - uTB.xy) / uTB.zw).r; }`)
      .replace('#include <begin_vertex>', `float rr = length(position.xz), big = aT.z * (rr + 0.9 * smoothstep(0.55, 1.0, rr)) / max(rr, 1e-4); vec2 lp = aT.xy + position.xz * big + vec2(0.55, 0.2) * aT.z * rr * rr; float gh = lh(lp);
        vec3 transformed = vec3(lp.x, gh + (aT.w > 0.99 ? 0.07 : 0.055) + (aT.w > 0.99 ? min(0.1, distance(cameraPosition, vec3(lp.x, gh, lp.y)) * 0.006) : distance(cameraPosition, vec3(lp.x, gh, lp.y)) * 0.0012), lp.y); vC1 = aC1; vC2 = aC2; vL = vec4(lp, big * rr / aT.z, aT.w); vUv2 = lp / 2.6; vRr = rr;`)
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = (aT.xy + position.xz * aT.z) / 2.6;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vC1, vC2; varying vec4 vL; varying vec2 vUv2; varying float vRr; ${ROOFED} ${WAYS} ${DRIFT} float lhash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float ln(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(lhash(i), lhash(i + vec2(1, 0)), f.x), mix(lhash(i + vec2(0, 1)), lhash(i + 1.0), f.x), f.y); }`)
      .replace('#include <map_fragment>', `
        if (roofed(vL.xy)) discard; vec4 lt = texture2D(map, vUv2), l2 = texture2D(map, mat2(0.8, 0.6, -0.6, 0.8) * vUv2 * 0.93 + 0.37); float pick = smoothstep(0.35, 0.65, ln(vL.xy * 0.55 + 21.0)); if (l2.a + pick > lt.a + 1.0 - pick) lt = l2; /* two lays of the sheet, turned against each other, so its 2.6 m never come round */ float nz = ln(vL.xy * 0.9) * 0.6 + ln(vL.xy * 0.27) * 0.4, rim = max(vL.z, vL.z * (0.55 + 0.95 * ln(vL.xy * 0.33 + 9.0))), dens = vL.w * smoothstep(1.0, 0.2, rim) * smoothstep(0.12, mix(0.75, 0.45, step(0.99, vL.w)), nz + 0.25 * (1.0 - vL.z));
        dens = min(1.0, dens * 1.5 * drift(vL.xy)); float th = 1.0 - 0.82 * dens, near = smoothstep(th - 0.03, th + 0.03, lt.a), px = length(fwidth(vUv2)) * 1024.0;     // whole leaves up close, an even tint far off
        diffuseColor.a = mix(near, dens * 0.5, smoothstep(5.0, 22.0, px));${NG ? ' diffuseColor.a *= smoothstep(2.0, 6.5, distance(cameraPosition, vec3(vL.x, cameraPosition.y - 1.65, vL.y)));' : ''} // printed leaves do not bear a close look: there the single ones below lie alone
        // past the carpet single leaves lie about, further apart the further out; near the eye the lying leaves take over
        vec2 sc = floor(vL.xy / 0.42), so = vec2(lhash(sc + 3.0), lhash(sc + 11.0)) * 0.6 + 0.2; float sa = lhash(sc + 23.0) * 6.283, fw = length(fwidth(vL.xy)); vec2 sv = (vL.xy - (sc + so) * 0.42) * mat2(cos(sa), sin(sa), -sin(sa), cos(sa));
        float stray = step(lhash(sc), 2.6 * ln(vL.xy * 0.23 + 4.0) * ln(vL.xy * 0.9) * smoothstep(1.0, 0.45, vRr) * min(drift(vL.xy), 1.6)) * (1.0 - smoothstep(0.0, 1.0, (length(sv * vec2(1.0, 1.7)) - 0.07) / max(fw, 0.012) + 0.5)) * smoothstep(9.0, 14.0, length(vL.xy - cameraPosition.xz)) * (1.0 - smoothstep(0.25, 0.6, fw)); diffuseColor.a = max(diffuseColor.a, stray * 0.9);
        if (diffuseColor.a < 0.01) discard;
        float h = mix(lhash(floor(vec2(lt.a * 61.0, 1.0))), lhash(sc + 31.0), stray); vec3 lc = mix(vC2, vC1, smoothstep(0.1, 0.7, h)); float dry = lhash(vec2(floor(lt.a * 61.0), 7.0)); lc = mix(lc, vec3(0.2, 0.115, 0.055), step(0.62, dry) * 0.7);
        lc = vec3(max(lc.r, lc.g * (1.05 + 0.45 * dry)), lc.g, lc.b * 0.7);          // what has fallen has turned, even under a tree that is still green
        diffuseColor.rgb *= lc * mix(lt.rgb * mix(2.7, 1.5, smoothstep(5.0, 22.0, px)), vec3(0.95), stray);          // from afar one sees the shadows between the leaves too`);
  });
  const lit = new THREE.Mesh(disc, lm); lit.frustumCulled = false; lit.receiveShadow = true; lit.renderOrder = 2; group.add(lit);
  // --- lying leaves close by: one to a cell of a grid that moves with the eye but is fixed to the ground. How likely a cell has one, and of which tree, follows from the
  // nearest crowns, so a yellow maple lies in a yellow carpet that thins out a few metres past its edge and mixes with its neighbour's
  const NT = 8, SEG = 4, SG = 0.17, UT = { value: Array.from({ length: NT }, () => new THREE.Vector4(0, 0, 1, 0)) }, UC = { value: Array.from({ length: NT }, () => new THREE.Vector4()) }; let lying = null;
  if (NG && spray.leaf) { const leafSheet = spray.leaf;
    // a fine grid, two leaves deep, round it one twice as wide, and one four times as wide for the strays; cells that never draw are left out
    const inst = (rings) => { const o = []; for (const [z, l] of rings) for (let q = 0; q < NG * NG; q++) { const x = q % NG, y = Math.floor(q / NG), r = Math.hypot(x + 0.5 - NG / 2, y + 0.5 - NG / 2) / (NG / 2); if (r < 1.03 && (z < 1.5 || r > 0.34)) o.push(x, y, z, l); } return new Float32Array(o); };
    const sheet = (seg, rings) => { const g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1, seg, seg), a = inst(rings); g.index = pl.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, pl.attributes[k]); g.setAttribute('aG', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = a.length / 4; return g; };
    const near = [[1, 0], [1, 1]], LIE = `
        #define TURF_VERTEX
        ${LAWN_GLSL} ${TERR_GLSL}
        attribute vec4 aG; uniform vec4 uT[${NT}], uC[${NT}]; varying vec3 vLC; varying float vLk; vec3 lyP, lyN3, lyQ; vec2 lyUv; ${ROOFED} ${DRIFT}
        vec4 lyH(vec2 p) { return fract(sin(vec4(dot(p, vec2(12.9898, 78.233)), dot(p, vec2(39.346, 11.135)), dot(p, vec2(73.156, 52.235)), dot(p, vec2(26.651, 91.727)))) * 43758.5453); }
        float lyN(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(lyH(i).x, lyH(i + vec2(1.0, 0.0)).x, f.x), mix(lyH(i + vec2(0.0, 1.0)).x, lyH(i + 1.0).x, f.x), f.y); }
        // flat: 1 for the shadow a leaf leaves on the blades under it
        void lie(float flat_) {
          float S = ${SG} * aG.z; vec2 cell = floor(cameraPosition.xz / S) + aG.xy - ${(NG / 2).toFixed(1)}, id = mod(cell + aG.z * 577.0 + aG.w * 1201.0, 4096.0); vec4 h = lyH(id), k = lyH(id + 17.0), m = lyH(id + 43.0); vec2 xz = (cell + h.xy) * S; float sum = 0.0, few = 0.0, kind = -1.0; vec3 c = vec3(0.0);
          float blown = drift(xz), clot = lyN(xz * 0.7) * 0.55 + lyN(xz * 2.1 + 5.0) * 0.45, patchy = (0.12 + 1.9 * smoothstep(0.25, 0.8, clot)) * blown, frayed = 0.55 + 0.95 * lyN(xz * 0.33 + 9.0), gust = smoothstep(0.35, 0.85, lyN(xz * 0.23 + 4.0)) * (0.15 + 1.7 * smoothstep(0.35, 0.8, clot)), more = aG.z < 1.5 ? 1.0 : 2.0, heap = 0.75 * smoothstep(1.9, 4.2, blown) * (0.25 + clot);
          for (int i = 0; i < ${NT}; i++) { vec2 e = xz - uT[i].xy, d = e - vec2(0.13, 0.05) * uT[i].z, sd = d - vec2(0.936, 0.351) * clamp(dot(d, vec2(0.936, 0.351)), 0.0, 14.0); float l = length(d) / uT[i].z, st = uT[i].w * 0.075 * min(aG.z * aG.z, 8.0) * gust * smoothstep(18.0 + uT[i].z, uT[i].z * 0.5, length(sd)) * min(blown, 3.0) * (1.0 - 0.6 * aG.w); st += uT[i].w * more * heap * smoothstep(16.0 + uT[i].z, uT[i].z, length(sd)); sum += st; few += st;
            sum += uT[i].w * more * (smoothstep(1.0, 0.15, l * max(1.0, frayed)) * patchy + 0.8 * exp(-dot(e, e) * 0.4) * (0.35 + clot) * step(0.5, blown)); if (kind < 0.0 && h.z < sum) { kind = floor(uC[i].w); c = uC[i].rgb; } }
          float alone = step(0.6, few / max(sum, 1e-4)), r = distance(xz, cameraPosition.xz) / ${(NG / 2 * SG).toFixed(2)}, old = step(0.70, k.y), cellNo = m.y > 0.90 ? 7.0 + floor(k.w * 8.99) /* one in ten blew over from another tree */ : kind < 0.5 ? floor(k.w * 6.99) : kind < 1.5 ? 7.0 + floor(k.w * 3.99) : k.w < 0.8 ? 11.0 + floor(k.w / 0.8 * 2.99) : 15.0;
          float s = kind < 0.0 || roofed(xz) ? 0.0 : (kind < 0.5 ? mix(0.070, 0.128, h.w) : kind < 1.5 ? mix(0.095, 0.150, h.w) : mix(0.055, 0.098, h.w)) * (aG.z < 1.5 ? 1.0 : (1.0 + 0.16 * aG.z * (1.0 - alone)) * smoothstep(0.375, 0.5, r / aG.z)) * (1.0 - smoothstep(0.75, 1.0, r / aG.z));
          // where it lies: on the tips of the blades, or on the slab
          vec2 pl = vec2(xz.x, -xz.y), guv = (pl - uGBd.xy) / uGBd.zw; vec4 A = textureLod(uGA, guv, 0.0), B = textureLod(uGB, guv, 0.0), n1 = GN(pl / 173.0), n2 = GN(pl / 23.0), n3 = GN(pl / 4.1), n4 = GN(pl / 0.9); vec3 wy = (0.5 - A.rgb) * 4.0; float sS = (0.5 - A.a) * 16.0, cbk = smoothstep(0.15, 1.5, wy.x) * smoothstep(0.15, 1.5, wy.z), sH = min(min(wy.x, wy.z), wy.y - ${CURB.w.toFixed(2)} * step(0.05, cbk));
          Sward sw = sward(pl, wy.x, wy.z, sH, sS, B, n1, n2, n3, n4); float turf = smoothstep(0.0, 0.05, sH) * (1.0 - sw.bare) * (1.0 - 0.8 * sw.wood), far = distance(xz, cameraPosition.xz), deep = ${TURF.height.toFixed(3)} * min(sw.hgt, 1.5) * (1.0 - 0.5 * smoothstep(10.0, 24.0, far)) * turf;
          float y0 = terrH(pl) + ${CURB.h.toFixed(3)} * cbk * (1.0 - smoothstep(${CURB.w.toFixed(2)}, ${(CURB.w + CURB.back).toFixed(2)}, wy.y)) * step(0.0, wy.y) + mix(0.017, 0.012, turf) + deep * mix(0.45, 0.85, k.y) + 0.007 * aG.w;
          // Curled: rolled about the midrib, tip and stalk lifted, lobes wavering; old ones most. One in three lies on its face.
          float curl = mix(0.35, 1.0, m.x) + 0.9 * old, face_ = m.y < 0.33 ? -1.0 : 1.0; vec2 p = position.xy; float ph = m.z * 6.283;
          float z = curl * (0.75 * p.x * p.x + m.w * 0.8 * p.y * p.y + 0.07 * (1.0 + sin(p.x * 9.0 + ph) * sin(p.y * 7.0 + ph * 2.0))); vec2 dz = curl * vec2(1.5 * p.x + 0.63 * cos(p.x * 9.0 + ph) * sin(p.y * 7.0 + ph * 2.0), m.w * 1.6 * p.y + 0.49 * sin(p.x * 9.0 + ph) * cos(p.y * 7.0 + ph * 2.0));
          z *= 1.0 - flat_; dz *= 1.0 - flat_; float t = (k.y - 0.5) * mix(0.15, 0.75, turf), u = (k.z - 0.5) * mix(0.15, 0.75, turf), a = k.x * 6.283, ca = cos(a), sa = sin(a); vec3 q = vec3(p.x * s, z * s, p.y * s * face_), nn = normalize(vec3(-dz.x, 1.0, -dz.y * face_)); q.y += (q.x * u + q.z * t) ; nn = normalize(nn - vec3(u, 0.0, t));
          mat2 R = mat2(ca, sa, -sa, ca); q.xz = R * q.xz; nn.xz = R * nn.xz; q.y += dot(terrG, vec2(q.x, -q.z)); nn = normalize(nn - vec3(terrG.x, 0.0, -terrG.y)); lyQ = q; lyP = vec3(xz.x, y0, xz.y) + q; lyN3 = nn;
          // turned leaves: the tree's own colour, some yellower, a third brown, the pale underside up on those that lie on their face
          vec3 col = mix(c, vec3(max(c.r, c.g) * 0.98, c.g * 0.78, c.b * 0.6), step(0.55, k.z)) * mix(0.62, 1.18, m.w); col = vec3(max(col.r, col.g * 1.04), col.g, col.b); col = mix(col, mix(vec3(0.23, 0.130, 0.050), vec3(0.34, 0.225, 0.105), m.z), 0.85 * old); float lum = dot(col, vec3(0.3, 0.6, 0.1)); col *= max(1.0, 0.10 / max(lum, 0.01)); lum = max(lum, 0.10); vLC = face_ < 0.0 ? mix(col, lum * vec3(1.28, 1.02, 0.56), 0.45) : col;
          lyUv = (vec2(mod(cellNo, 4.0), 3.0 - floor(cellNo * 0.25)) + uv * 0.98 + 0.01) * 0.25; vLk = cellNo + 0.5;
        }`;
    const uni = (sh) => { groundUniforms(sh); common(sh); sh.uniforms.uT = UT; sh.uniforms.uC = UC; };
    const m = new THREE.MeshStandardMaterial({ map: leafSheet, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.72 });
    patch(m, 'lying', (sh) => {
      uni(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + LIE)
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n lie(0.0); vMapUv = lyUv;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = lyN3;').replace('#include <begin_vertex>', 'vec3 transformed = lyP;');
      leafLit(sh, 'diffuseColor.rgb *= vLC * clamp(lt.rgb / LM[int(vLk)], 0.25, 2.2) * 0.80; diffuseColor.a *= lt.a;', `varying vec3 vLC; varying float vLk; const vec3 LM[16] = ${LEAF_MEAN};`);
      sh.fragmentShader = sh.fragmentShader.replace('gLeafN = normal;', '{ vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); if (dot(normal, upV) < 0.0) normal = -normal; normal = normalize(normal + upV * 0.4); nonPerturbedNormal = normal; } gLeafN = normal;');      // a leaf seen from below gets its light from the grass round it: never black
    });
    // the dark a leaf leaves on the grass under it: its own outline, blurred, a little to the side away from the sun
    const sm = new THREE.MeshBasicMaterial({ map: leafSheet, color: 0x000000, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    patch(sm, 'lyingShade', (sh) => { uni(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vNear;\n' + LIE).replace('#include <uv_vertex>', '#include <uv_vertex>\n lie(1.0); vMapUv = lyUv;').replace('#include <begin_vertex>', 'vec3 transformed = lyP + vec3(lyQ.x, 0.0, lyQ.z) * 0.08 - vec3(0.0, 0.006, 0.0); vNear = 1.0 - smoothstep(4.0, 7.0, distance(transformed, cameraPosition));');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vNear;').replace('#include <map_fragment>', 'diffuseColor.a = 0.62 * vNear * smoothstep(0.05, 0.9, texture2D(map, vMapUv, 3.2).a); if (diffuseColor.a < 0.01) discard;'); });
    lying = new THREE.Group(); for (const [g, mm, order] of [[sheet(SEG, near), m, 0], [sheet(2, [[2, 0], [4, 0]]), m, 0], [sheet(1, near), sm, 3]]) { const o = new THREE.Mesh(g, mm); o.frustumCulled = false; o.receiveShadow = mm === m; o.renderOrder = order; o.userData.sight = { mirror: false }; lying.add(o); } group.add(lying);
  }
  let key = '';
  return { mesh: group, update(cam, trees) {
    const h = cam.y - TER.h(cam.x, -cam.z); group.visible = h < 70; if (!group.visible || !trees) return;
    const k = trees.near.length + ':' + (trees.near[0]?.x || 0) + ':' + Math.round(cam.x / 2) + ':' + Math.round(cam.z / 2); if (k === key) return; key = k;
    let i = 0, j = 0, nt = 0;
    if (lying) { const c = trees.near.filter((t) => !t.con && t.h > 4).map((t) => [Math.hypot(t.x - cam.x, t.z - cam.z) - t.cr * 1.35 - 20, t]).filter((a) => a[0] < NG * SG * 1.6).sort((a, b) => a[0] - b[0]); lying.visible = c.length > 0 && h < 25; UT.value.forEach((u, q) => { const t = c[q]?.[1]; if (!t) { u.w = 0; return; } u.set(t.x, t.z, t.cr * 1.4, t.v.shell ? 1.5 : 1.0); UC.value[q].set(...t.c, KIND(t)); }); }
    for (const t of trees.near) {
      if (t.con || t.h < 4) continue; const d = Math.hypot(t.x - cam.x, t.z - cam.z); if (d > RL) continue;
      if (j < MAXL) { lT.array.set([t.x, t.z, t.cr * 1.45, t.v.shell ? 1.0 + 0.1 * (1 - t.inst[1]) : 0.42 + 0.55 * t.inst[1]], j * 4); l1.array.set(t.c, j * 3); l2.array.set(t.c2, j * 3); j++; }
      if (nt < TREES && d < (FILM ? 90 : 48)) { nt++; for (let q = 0; q < PER; q++) { const s = Math.sin(t.x * 12.9 + t.y * 78.2 + q * 37.7) * 43758.5453, r = s - Math.floor(s), r2 = (r * 97.13) % 1, r3 = (r * 311.7) % 1; aT.array.set([t.x, t.z, Math.max(1.6, t.cy * 0.75), t.cr], i * 4); aS.array.set([r, r2 * 6.283, 0.35 + 0.7 * r3, (r * 53.1) % 1], i * 4); const c = r3 < 0.7 ? t.c : t.c2; aK.array.set([c[0], c[1], c[2], KIND(t)], i * 4); i++; } }
    }
    geo.instanceCount = i; disc.instanceCount = j; air.visible = i > 0; lit.visible = j > 0; for (const a of [aT, aS, aK, lT, l1, l2]) a.needsUpdate = true;
  } };
}

// Low clipped shrubs in beds along the walls of campus buildings, and reeds along lake edges.
export function buildUndergrowth(data, scene, T, draped) {
  const rng = mulberry(404);
  const shrubs = [], reeds = [], bed = new GeoBuilder(); data.beds = [];
  const solid = data.buildings.filter((b) => b.bt !== 'roof' && b.a > 40).map((b) => { const X = b.o.map((q) => q[0]), Y = b.o.map((q) => q[1]); return { b, o: b.o, c: b.c, bb: [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)] }; }), walks = [];
  for (const r of data.roads) for (let i = 0; i + 1 < r.p.length; i++) { const [a, c] = [r.p[i], r.p[i + 1]], n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 2); for (let k = 0; k <= n; k++) walks.push([a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n, r.w / 2]); }
  const grid = new Map(), key = (x, y) => Math.floor(x / 8) * 4096 + Math.floor(y / 8); for (const w of walks) { const k = key(w[0], w[1]); (grid.get(k) || grid.set(k, []).get(k)).push(w); }
  const onWalk = (x, y, m) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const w of grid.get(key(x + i * 8, y + j * 8)) || []) if (Math.hypot(w[0] - x, w[1] - y) < w[2] + m) return true; return false; };
  const paved = data.areas.filter((a) => ['plaza', 'paved', 'parking', 'court', 'fountain', 'water'].includes(a.t));
  for (const b of data.buildings) {
    if (b.part || b.gq || b.id === 16109833 || b.k !== 0 || b.bt === 'roof' || b.a < 250 || !campusLike(b.c[0], b.c[1]) || b.n === 'Notre Dame Stadium') continue;
    const near = solid.filter((o) => o.b !== b && Math.hypot(o.c[0] - b.c[0], o.c[1] - b.c[1]) < 160), pv = paved.filter((a) => a.o.some((q) => Math.hypot(q[0] - b.c[0], q[1] - b.c[1]) < 130)), doors = (data.doors || []).filter((d) => Math.hypot(d[0] - b.c[0], d[1] - b.c[1]) < 140);
    const ring = b.o, B = 1.9;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], c = ring[(i + 1) % ring.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 5) continue;
      const mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2, nb = near.filter((o) => o.bb[0] < mx + L / 2 + 3 && o.bb[2] > mx - L / 2 - 3 && o.bb[1] < my + L / 2 + 3 && o.bb[3] > my - L / 2 - 3);
      const u = [(c[0] - a[0]) / L, (c[1] - a[1]) / L], n = [u[1], -u[0]], at = (s, d) => [a[0] + u[0] * s + n[0] * d, a[1] + u[1] * s + n[1] * d];
      const free = (s) => { const q = at(s, 1.1); return !onWalk(q[0], q[1], 1.1) && !doors.some((d) => Math.hypot(d[0] - q[0], d[1] - q[1]) < 3.4) && !nb.some((o) => inPoly(at(s, 1.8), o.o)) && !inPoly(q, ring) && !pv.some((o) => inPoly(q, o.o)); };
      let st = -1; const ST = 0.5;
      for (let s = 0.6; s <= L - 0.6 + ST; s += ST) {
        const ok = s <= L - 0.6 && free(s); if (ok && st < 0) st = s; if (ok || st < 0) continue;
        const e = s - ST, l = e - st; if (l > 2.4) {
          const q = [at(st, 0.02), at(st, B), at(e, B), at(e, 0.02)]; bed.quad(...q.map((p) => W(p, 0.05)), [0, 0], [0, B / 2], [l / 2, B / 2], [l / 2, 0], [1, 1, 1]); data.beds.push(q);
          // one species to a run, clipped, evenly set; a lower row in front of the long ones
          const kind = rng() < 0.45 ? 0 : rng() < 0.6 ? 1 : 2, sp = [1.05, 1.25, 0.95][kind];
          for (let t = 0.6; t < l - 0.4; t += sp * (0.95 + rng() * 0.1)) { if (rng() < 0.05) continue; const p = at(st + t, 0.85 + (rng() - 0.5) * 0.12); shrubs.push([p[0], p[1], [0.86, 1.02, 0.78][kind] * (0.9 + rng() * 0.2), kind]); }
        } st = -1;
      }
    }
  }
  for (const w of data.areas) {
    if (w.t !== 'water' || w.o.length) continue; // cattails and sedge: water.js
    for (let i = 0; i < w.o.length; i++) {
      const a = w.o[i], c = w.o[(i + 1) % w.o.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
      for (let s = 0; s < L; s += 2.2) if (rng() < 0.35) reeds.push([a[0] + (c[0] - a[0]) * s / L + (rng() - 0.5), a[1] + (c[1] - a[1]) * s / L + (rng() - 0.5), 0.8 + rng() * 0.6]);
    }
  }
  // clipped shrubs: a shell of leafy sprays over a darker inner layer; fewer, larger sprays take over with distance
  const groups = [], HUE = [['#6a8a40', '#4c6a30'], ['#5f7842', '#465c34'], ['#b8442f', '#8a5a34']];           // boxwood, yew, burning bush in October: outer, inner
  if (spray.map) {
    const CR = { r: 0.54, y: 0.44, ry: 0.46, x: 0, z: 0 }, { m: shrubM, d: shrubD } = leafMaterial(spray.map, { crown: CR, top: 6 }, { shrub: true });
    const N = T.lite ? 90 : 300, geos = [[14], [12, 14], [14]].map((cells, k) => [cardGeometry(shrubCards(N, T.lite ? 0.36 : [0.25, 0.24, 0.27][k], cells, 9 + k, [0, 0.12, 0.3][k]), CR, !T.lite), cardGeometry(shrubCards(64, 0.46, cells, 29 + k, [0, 0.1, 0.25][k]), CR, false)]), tiles = new Map();
    for (const q of shrubs) { const k = Math.floor(q[0] / 28) + ',' + Math.floor(q[1] / 28) + ',' + q[3]; (tiles.get(k) || tiles.set(k, []).get(k)).push(q); }
    const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), cc = new THREE.Color(), cd = new THREE.Color();
    for (const list of tiles.values()) {
      const kind = list[0][3], n = list.length, col2 = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), inst = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
      const ims = geos[kind].map((g) => { const o = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); o.setAttribute('aCol2', col2); o.setAttribute('aInst', inst); o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.45, 0), 0.9); const im = new THREE.InstancedMesh(o, shrubM, n); im.customDepthMaterial = shrubD; im.castShadow = im.receiveShadow = true; return im; });
      list.forEach(([x, y, sc, k], i) => { m4.compose(pv.set(x, TER.h(x, y) - 0.09 * sc, -y), q4.setFromAxisAngle(up, rng() * 6.28), sv.set(sc, sc * (0.92 + rng() * 0.14), sc)); const dh = (rng() - 0.5) * 0.02, dl = (rng() - 0.5) * 0.05; cc.set(HUE[k][0]).offsetHSL(dh, 0, dl); cd.set(HUE[k][1]).offsetHSL(dh, 0, dl); col2.setXYZ(i, cd.r, cd.g, cd.b); inst.setXYZW(i, 99, rng(), 1, 0); for (const im of ims) { im.setMatrixAt(i, m4); im.setColorAt(i, cc); } });
      for (const im of ims) { im.computeBoundingSphere(); scene.add(im); } groups.push({ ims, c: ims[0].boundingSphere.center, r: ims[0].boundingSphere.radius });
    }
  }
  if (bed.count) { const g = draped(bed, 3), set = T.scan?.forest_leaves_02 ? T.scan.set('forest_leaves_02', 1, { color: 0x6b5140 }) : { color: 0x3a2a1e, roughness: 1 }; const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial(set)); m.receiveShadow = true; scene.add(m); }
  const update = (cam) => { for (const { ims, c, r } of groups) { const d = Math.hypot(c.x - cam.x, c.y - cam.y, c.z - cam.z) - r, n = d < (T.lite ? 12 : 26); ims[0].visible = n; ims[1].visible = !n && d < 260; } };
  // reeds: crossed thin blades
  const rparts = [];
  for (let k = 0; k < 9; k++) { const p = new THREE.PlaneGeometry(0.05, 1.4); p.translate(0, 0.7, 0); p.rotateZ((rng() - 0.5) * 0.35); p.rotateY(rng() * Math.PI); p.translate((rng() - 0.5) * 0.5, 0, (rng() - 0.5) * 0.5); rparts.push(p); }
  const reedG = mergeGeometries(rparts);
  const reedM = windPatch(new THREE.MeshStandardMaterial({ color: 0x8a8a4a, side: THREE.DoubleSide, roughness: 0.9 }), 1.5, 'reed');
  const place = (geo, mat, list, yOff, tint) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    list.forEach(([x, y, sc], i) => {
      im.setMatrixAt(i, m4.compose(p.set(x, TER.h(x, y) + yOff, -y), q.setFromAxisAngle(up, rng() * 6.28), s.set(sc, sc * (0.8 + rng() * 0.4), sc)));
      if (tint) im.setColorAt(i, col.setHSL(tint[0] + (rng() - 0.5) * 0.05, tint[1], tint[2] + (rng() - 0.5) * 0.1));
    });
    im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im);
  };
  place(reedG, reedM, reeds, -0.3, [0.15, 0.35, 0.55]);
  return { update, beds: data.beds.length, shrubs: shrubs.length, reeds: reeds.length };
}
