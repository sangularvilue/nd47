// Ambient life: falling autumn leaves around the camera, foundation shrubs, lakeshore reeds.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch, windPatch, G } from './materials.js';
import { TER } from './terrain.js';
import { groundUniforms, MAPS_GLSL } from './ground.js';
import { Lying } from './lying.js';
import { buildThicket, MIRRORED } from './lakeshore.js';
import { leafMaterial, spray, LEAF_LIGHT, TRANS } from './eztrees.js';
import { cardGeometry, shrubCards } from './treegen.js';
import { mulberry, GeoBuilder, W, inPoly } from './geo.js';
import { FILM } from './level.js';
import { INDOORS } from './grotto/plan.js';

// nothing falls or lies inside the Grotto's cave (world x, z)
const ROOFED = `bool roofed(vec2 p) { return p.x > ${INDOORS[0].toFixed(2)} && p.x < ${INDOORS[2].toFixed(2)} && p.y > ${(-INDOORS[3]).toFixed(2)} && p.y < ${(-INDOORS[1]).toFixed(2)}; }`;

// How leaves gather, from the distances to walks (r), streets (g) and walls, beds and squares (b): swept off the paving, blown together at its edges, at kerbs, hedges and walls
const DRIFT = `
  vec3 ways(vec2 xz) { vec4 A, B; gMaps0(((vec2(xz.x, -xz.y) - uGBd.xy) / uGBd.zw), A, B) return (0.5 - A.rgb) * 4.0; }
  float drift(vec2 xz) { // the wind blows east-south-east: leaves pile up on the near side of what stands in its way, and the first grass after a walk combs out what crosses it
    const vec2 w = vec2(0.936, 0.351); vec3 d = ways(xz), a = ways(xz + w * 0.45), b = ways(xz - w * 0.5); float hard = min(d.x, min(d.y, d.z)), band = smoothstep(0.7, 0.05, hard), off = min(b.x, min(b.y, b.z));
    return mix(1.0 + 0.35 * band + band * (3.2 * smoothstep(0.02, 0.35, d.z - a.z) + 1.4 * smoothstep(0.1, -0.15, off)) + 0.9 * smoothstep(0.5, 0.1, d.z), 0.045 + smoothstep(d.y < 0.0 ? -0.4 : -0.26, -0.03, hard) * (d.y < 0.0 ? 1.5 : 0.65), smoothstep(0.06, -0.06, hard)); }`;
const WAYS = MAPS_GLSL;

const campusLike = (x, y) => x > -690 && x < 1070 && y > -1010 && y < 1030;

// lit front, glowing back: the crown leaves' lighting for a loose leaf
function leafLit(sh, colour, decl = '', through = 1) { // through: how much light comes through from behind; hardly any where a leaf lies on something
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + decl).replace('#include <map_fragment>', 'vec4 lt = texture2D(map, vMapUv);' + colour).replace('#include <lights_physical_pars_fragment>', LEAF_LIGHT)
    .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n gLeafN = normal; ${TRANS} gTrans *= ${through.toFixed(2)}; gAtt = 1.0;`)
    .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= 1.5;');
}
const KIND = (t) => (t.cell < 2 || t.cell === 7 ? 0 : t.cell < 4 ? 1 : t.cell === 9 || t.cell === 8 ? 3 : 2);     // which single leaf falls from which tree
// the height of the lawn itself: its samples stand 2 m apart (the texture is not filtered, nearest alone gives steps), each square cut from its south-east to its north-west corner as in ground.js
const LAWN_H = `float lh(vec2 p) { vec2 f = (vec2(p.x, -p.y) - uTB.xy) * 0.5 - 0.5; ivec2 i = clamp(ivec2(floor(f)), ivec2(0), textureSize(uTerr, 0) - 2); f = clamp(f - vec2(i), 0.0, 1.0);
  float b = texelFetch(uTerr, i + ivec2(1, 0), 0).r, c = texelFetch(uTerr, i + ivec2(0, 1), 0).r; if (f.x + f.y < 1.0) { float a = texelFetch(uTerr, i, 0).r; return a + (b - a) * f.x + (c - a) * f.y; } float d = texelFetch(uTerr, i + 1, 0).r; return d + (c - d) * (1.0 - f.x) + (b - d) * (1.0 - f.y); }`;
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
      attribute vec4 aT, aS, aK; uniform float uTime; uniform sampler2D uTerr; uniform vec4 uTB; ${LAWN_H} varying vec3 vLC;
      mat3 leafRot; vec3 leafPos; ${ROOFED}
      void leafMove() {      // aT tree x, z, crown bottom, crown radius; aS phase, angle, distance, height share; aK colour, kind
        float cyc = 34.0 + aS.x * 22.0, t = fract(uTime / cyc + aS.x * 7.3) * cyc, drop = aT.z + aS.w * 4.0, T = drop / 0.95, k = clamp(t / T, 0.0, 1.0), w = 1.0 - smoothstep(0.93, 1.0, k);
        vec2 xz = aT.xy + vec2(cos(aS.y), sin(aS.y)) * aT.w * aS.z + vec2(1.6, 0.6) * k * 1.4 + vec2(sin(t * 1.5 + aS.y * 5.0), cos(t * 1.15 + aS.y * 3.0)) * 0.42 * k;
        float g = lh(xz);
        leafPos = vec3(xz.x, g + 0.06 + drop * (1.0 - k) , xz.y);
        float a = 1.5708 + (sin(t * 2.1 + aS.y) * 1.1 + t * 0.7) * w, b = t * 1.7 * w + aS.y * 9.0, c = aS.y * 4.0 + t * 0.9 * w; if (k >= 1.0) { a = 1.5708; b = aS.y * 9.0; c = aS.y * 4.0; }
        leafRot = mat3(cos(b), 0.0, -sin(b), 0.0, 1.0, 0.0, sin(b), 0.0, cos(b)) * mat3(1.0, 0.0, 0.0, 0.0, cos(a), sin(a), 0.0, -sin(a), cos(a)) * mat3(cos(c), sin(c), 0.0, -sin(c), cos(c), 0.0, 0.0, 0.0, 1.0);
      }`)
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = vec2(0.75, 0.0) + (vec2(mod(aK.w, 2.0), 1.0 - floor(aK.w * 0.5)) + uv * 0.98 + 0.01) * 0.125; vLC = aK.rgb;')
      .replace('#include <beginnormal_vertex>', 'leafMove(); vec3 objectNormal = leafRot * normal;')
      .replace('#include <begin_vertex>', 'vec3 transformed = leafPos + leafRot * position * (roofed(leafPos.xz) ? 0.0 : (0.1 + 0.035 * fract(aS.x * 31.0)) * smoothstep(0.12, 0.35, distance(cameraPosition, leafPos)));' /* right before the lens a leaf shrinks away */);
    leafLit(sh, 'diffuseColor.rgb *= vLC * lt.rgb * 2.5; diffuseColor.a *= lt.a;', 'varying vec3 vLC;');
  });
  const air = new THREE.Mesh(geo, mat); air.frustumCulled = false; air.receiveShadow = true; group.add(air);
  const NG = lite || quality === 'low' ? 0 : quality === 'ultra' ? 92 : 64; // cells to a side of the grid of single lying leaves
  // --- on the ground: a disc draped on the terrain, thinning out leaf by leaf from the trunk to past the crown's edge
  const disc = new THREE.InstancedBufferGeometry(), dp = [0, 0, 0], di = [], RN = 7, SN = 18; for (let r = 1; r <= RN; r++) for (let s = 0; s < SN; s++) { const a = s / SN * 6.28319; dp.push(Math.cos(a) * r / RN, 0, Math.sin(a) * r / RN); const c = 1 + (r - 1) * SN + s, d = 1 + (r - 1) * SN + (s + 1) % SN; if (r === 1) di.push(0, d, c); else { const e = c - SN, f = d - SN; di.push(e, d, c, e, f, d); } }
  disc.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); disc.setAttribute('normal', new THREE.Float32BufferAttribute(dp.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); disc.setIndex(di);
  // close by, a patch on the lawn's own corners and cut like it: two surfaces that share every triangle cannot come through each other, whatever the slope
  const grid = new THREE.InstancedBufferGeometry(), GK = 11, NEARL = lite ? MAXL : 12, GN = GK * 2, gp = [], gi = []; for (let b = 0; b <= GN; b++) for (let a = 0; a <= GN; a++) gp.push(a - GK, 1, b - GK);
  for (let b = 0; b < GN; b++) for (let a = 0; a < GN; a++) { const v = b * (GN + 1) + a, w = v + GN + 1; if (Math.hypot(a + 0.5 - GK, b + 0.5 - GK) < GK + 0.8) gi.push(v, v + 1, w, v + 1, w + 1, w); } grid.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); grid.setAttribute('normal', new THREE.Float32BufferAttribute(gp.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); grid.setIndex(gi);
  const laying = (g, max) => { const q = { g, max, n: 0 }; for (const [n, k] of [['aT', 4], ['aC1', 3], ['aC2', 3], ['aN', 1]]) { q[n] = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); q[n].setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, q[n]); } g.instanceCount = 0; return q; }, wide = laying(disc, MAXL), close = laying(grid, NEARL);
  const lm = new THREE.MeshStandardMaterial({ map: spray.litter, transparent: true, depthWrite: false, roughness: 1, envMapIntensity: 0.7 });
  patch(lm, 'litter', (sh) => {
    groundUniforms(sh); common(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aT; attribute vec3 aC1, aC2; attribute float aN; varying float vN; uniform sampler2D uTerr; uniform vec4 uTB; varying vec3 vC1, vC2; varying vec4 vL; varying vec2 vUv2; varying float vRr; ${LAWN_H}`)
      .replace('#include <begin_vertex>', `float rr = length(position.xz), big = aT.z * (rr + 0.9 * smoothstep(0.55, 1.0, rr)) / max(rr, 1e-4); vec2 lp = aT.xy + position.xz * big + vec2(0.55, 0.2) * aT.z * rr * rr;
        bool laid = position.y > 0.5; if (laid) { vec2 c = floor((vec2(aT.x, -aT.y) - uTB.xy) * 0.5) + position.xz + 0.5; lp = uTB.xy + c * 2.0; lp.y = -lp.y; vec2 q = lp - aT.xy; float a = 0.0, b = 1.0; /* which ring of the disc this corner would lie on */
          for (int k = 0; k < 9; k++) { rr = (a + b) * 0.5; if (length(q - vec2(0.55, 0.2) * aT.z * rr * rr) > aT.z * (rr + 0.9 * smoothstep(0.55, 1.0, rr))) a = rr; else b = rr; } big = aT.z * (rr + 0.9 * smoothstep(0.55, 1.0, rr)) / max(rr, 1e-4); } float gh = lh(lp);
        vec3 transformed = vec3(lp.x, gh + (laid ? 0.02 : 0.035) + min(0.04, distance(cameraPosition, vec3(lp.x, gh, lp.y)) * 0.0012) /* no higher, or whoever stands on it loses the shoes; the rest is done in depth */, lp.y); vN = aN; vC1 = aC1; vC2 = aC2; vL = vec4(lp, big * rr / aT.z, aT.w); vUv2 = lp / 2.6 + fract(aT.xy * vec2(0.37, 0.61)); vRr = rr;`)
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = (aT.xy + position.xz * aT.z) / 2.6;')
      .replace('#include <logdepthbuf_vertex>', '#include <logdepthbuf_vertex>\n#ifdef USE_LOGDEPTHBUF\n vFragDepth -= min(0.6, (laid ? 0.006 : 0.015) * gl_Position.w);\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vC1, vC2; varying vec4 vL; varying vec2 vUv2; varying float vRr, vN; ${ROOFED} ${WAYS} ${DRIFT} float lhash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float ln(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(lhash(i), lhash(i + vec2(1, 0)), f.x), mix(lhash(i + vec2(0, 1)), lhash(i + 1.0), f.x), f.y); }`)
      .replace('#include <map_fragment>', `
        if (roofed(vL.xy)) discard; vec4 lt = texture2D(map, vUv2, 0.4), l2 = texture2D(map, mat2(0.8, 0.6, -0.6, 0.8) * vUv2 * 0.93 + 0.37, 0.4); /* a little softer than the screen could show: else it crawls when the picture's resolution is stepped */ float pick = smoothstep(0.35, 0.65, ln(vL.xy * 0.55 + 21.0)); if (l2.a + pick > lt.a + 1.0 - pick) lt = l2; /* two lays of the sheet, turned against each other, so its 2.6 m never come round */ float nz = ln(vL.xy * 0.9) * 0.6 + ln(vL.xy * 0.27) * 0.4, rim = vL.z * (0.55 + 0.9 * ln(vL.xy * 0.33 + 9.0)), dens = vL.w * pow(smoothstep(1.30, 0.05, rim), 2.1) * smoothstep(0.12, mix(0.75, 0.45, step(0.99, vL.w)), nz + 0.25 * (1.0 - vL.z)) + 0.5 * vL.w * exp(-vL.z * vL.z * 9.0);
        dens = min(1.0, dens * 1.2 * drift(vL.xy)) * smoothstep(1.0, 0.55, vRr); vec2 ux = dFdx(vUv2) * 1024.0, uy = dFdy(vUv2) * 1024.0; float lx = length(ux), ly = length(uy), px = max(lx, ly), pm = max(min(lx, ly), px / 8.0); /* seen at a slant a leaf is still wide when it is no longer deep: the filter along the view keeps it, and so do we */ float th = 1.0 - 0.76 * dens, tw = 0.03 + 0.22 * smoothstep(2.0, 9.0, px), near = smoothstep(th - tw, th + tw, lt.a), fw = length(fwidth(vL.xy)); vec3 wd = ways(vL.xy);     // whole leaves up close
        // far off no even tint: leaves lie in clumps with grass between them, the finer clumps as long as a pixel can show them
        lt.rgb = mix(lt.rgb, max(lt.rgb, 0.8 * textureLod(map, vUv2, 6.0).rgb), smoothstep(5.0, 12.0, px)); // the print is black between its leaves
        float c1 = ln(vL.xy * 1.15 + 5.0) - 0.5, c2 = (ln(vL.xy * 3.3 + 31.0) - 0.5) * (1.0 - smoothstep(0.12, 0.45, fw)), c3 = (ln(vL.xy * 8.7 + 57.0) - 0.5) * (1.0 - smoothstep(0.05, 0.18, fw)), clump = 0.5 + 1.35 * (c1 * 0.8 + c2 + c3 * 0.9), far = smoothstep(7.0, 24.0, pm), soft = 0.10 + min(0.25, fw * 0.4);
        near = mix(near, near * clamp(0.52 * dens * (1.0 + 1.5 * c1 + 1.8 * c2 + 2.0 * c3), 0.0, 0.8), smoothstep(5.0, 15.0, px)); // where the print has run together it would cover everything: only the share that leaves do cover, in clumps
        diffuseColor.a = mix(near * mix(1.0, 0.85, smoothstep(5.0, 20.0, px)), 0.40 * smoothstep(0.02, 0.7, dens) /* low, for under a wood several crowns' leaves lie over each other and add up */ * smoothstep(-soft * 2.2, soft * 2.2, dens * 1.1 - 0.06 - clump) * mix(0.12, 1.0, smoothstep(-0.15, 0.1, min(wd.x, min(wd.y, wd.z)))), far);${NG ? ' diffuseColor.a *= smoothstep(2.0, 6.5, distance(cameraPosition, vec3(vL.x, cameraPosition.y - 1.65, vL.y)));' : ''} // printed leaves do not bear a close look: there the single ones below lie alone
        // past the carpet single leaves lie about, further apart the further out; near the eye the lying leaves take over
        vec2 sc = floor(vL.xy / 0.42), so = vec2(lhash(sc + 3.0), lhash(sc + 11.0)) * 0.6 + 0.2; float sa = lhash(sc + 23.0) * 6.283; vec2 sv = (vL.xy - (sc + so) * 0.42) * mat2(cos(sa), sin(sa), -sin(sa), cos(sa));
        float stray = step(lhash(sc), 2.6 * ln(vL.xy * 0.23 + 4.0) * ln(vL.xy * 0.9) * smoothstep(1.0, 0.45, vRr) * min(drift(vL.xy), 1.6)) * (1.0 - smoothstep(0.0, 1.0, (length(sv * vec2(1.0, 1.7)) - 0.07) / max(fw, 0.012) + 0.5)) * smoothstep(9.0, 14.0, length(vL.xy - cameraPosition.xz)) * (1.0 - smoothstep(0.25, 0.6, fw)); diffuseColor.a = max(diffuseColor.a, stray * 0.9);
        diffuseColor.a = mix(diffuseColor.a, 1.0 - pow(1.0 - min(diffuseColor.a, 0.98), 1.0 / vN), smoothstep(4.0, 12.0, px)); // where vN crowns lie over each other each lays its share, else a wood's floor adds up to one flat colour
        if (diffuseColor.a < 0.01) discard;
        float h = mix(lhash(floor(vec2(lt.a * 61.0, 1.0))), lhash(sc + 31.0), stray); vec3 lc = mix(vC2, vC1, smoothstep(0.1, 0.7, h)); float dry = lhash(vec2(floor(lt.a * 61.0), 7.0)); lc = mix(lc, vec3(0.2, 0.115, 0.055), max(step(0.62, dry) * 0.7, far * clamp(0.12 + c1 * 0.8 + c2 * 1.0, 0.02, 0.5)));
        lc = vec3(max(lc.r, lc.g * (1.05 + mix(0.45, 0.2, far) * dry)), lc.g, lc.b * 0.7);          // what has fallen has turned, even under a tree that is still green
        diffuseColor.rgb *= lc * mix(lt.rgb * mix(2.7, 1.35 * (1.0 + 0.9 * c2 + 1.3 * c3), far), vec3(0.95), stray);          // from afar one sees the shadows between the leaves too`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor = vec3(0.0); material.specularF90 = 0.0;').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= 3.1;'); // a thousand leaves at a thousand angles: no common sheen against the sun
  });
  for (const q of [wide, close]) { const lit = q.mesh = new THREE.Mesh(q.g, lm); lit.frustumCulled = false; lit.receiveShadow = true; lit.renderOrder = 2; group.add(lit); MIRRORED.hide.push(lit); } // flat on the ground: from under the water nothing of it is seen
  const lying = NG && spray.leaf ? new Lying(spray.leaf, NG, leafLit, common) : null; if (lying) group.add(lying.group); // single leaves close by
  let key = ''; const lap = new WeakMap(), over = (t, all) => { let n = lap.get(t); if (n === undefined) { n = 1; for (const o of all) if (o !== t && !o.con && o.cr) { const d = Math.hypot(o.x - t.x, o.z - t.z) / (1.8 * o.cr); if (d < 1) n += (1 - d) * 1.2; } lap.set(t, n); } return n; }; // how many carpets lie on a spot below this tree
  return { mesh: group, lying, update(cam, trees) {
    const h = cam.y - TER.h(cam.x, -cam.z); group.visible = h < 70; if (!group.visible || !trees) return;
    lying?.update(cam, trees.trees, h < 25);
    const k = trees.near.length + ':' + (trees.near[0]?.x || 0) + ':' + Math.round(cam.x / 2) + ':' + Math.round(cam.z / 2); if (k === key) return; key = k;
    let i = 0, nt = 0; wide.n = close.n = 0;
    for (const t of trees.near) {
      if (t.con || t.h < 4) continue; const d = Math.hypot(t.x - cam.x, t.z - cam.z); if (d > RL) continue;
      const q = (lite || d < 30) && close.n < NEARL ? close : wide; if (q.n < q.max) { const j = q.n++; q.aT.array.set([t.x, t.z, t.cr * 1.8, t.v.shell ? 1.0 + 0.1 * (1 - t.inst[1]) : 0.42 + 0.55 * t.inst[1]], j * 4); q.aN.array[j] = over(t, trees.trees || trees.near); q.aC1.array.set(t.c, j * 3); q.aC2.array.set(t.c2, j * 3); }
      if (nt < TREES && d < (FILM ? 90 : 48)) { nt++; for (let q = 0; q < PER; q++) { const s = Math.sin(t.x * 12.9 + t.y * 78.2 + q * 37.7) * 43758.5453, r = s - Math.floor(s), r2 = (r * 97.13) % 1, r3 = (r * 311.7) % 1; aT.array.set([t.x, t.z, Math.max(1.6, t.cy * 0.75), t.cr], i * 4); aS.array.set([r, r2 * 6.283, 0.35 + 0.7 * r3, (r * 53.1) % 1], i * 4); const c = r3 < 0.7 ? t.c : t.c2; aK.array.set([c[0], c[1], c[2], KIND(t)], i * 4); i++; } }
    }
    geo.instanceCount = i; air.visible = i > 0; for (const q of [wide, close]) { q.g.instanceCount = q.n; q.mesh.visible = q.n > 0; if (q.n) for (const n of ['aT', 'aC1', 'aC2', 'aN']) q[n].needsUpdate = true; } for (const a of [aT, aS, aK]) a.needsUpdate = true;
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
  const paved = data.areas.filter((a) => ['plaza', 'paved', 'asphalt', 'parking', 'court', 'fountain', 'water'].includes(a.t));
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
    if (w.t !== 'water' || w.o.length) continue; // cattails and sedge: lakeshore.js
    for (let i = 0; i < w.o.length; i++) {
      const a = w.o[i], c = w.o[(i + 1) % w.o.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
      for (let s = 0; s < L; s += 2.2) if (rng() < 0.35) reeds.push([a[0] + (c[0] - a[0]) * s / L + (rng() - 0.5), a[1] + (c[1] - a[1]) * s / L + (rng() - 0.5), 0.8 + rng() * 0.6]);
    }
  }
  // clipped shrubs: a shell of leafy sprays over a darker inner layer; fewer, larger sprays take over with distance
  const groups = [], HUE = [['#6a8a40', '#4c6a30'], ['#5f7842', '#465c34'], ['#b8442f', '#8a5a34']];           // boxwood, yew, burning bush in October: outer, inner
  if (spray.map && !T.lite) { // extras/planting.js puts its own in their place: on a phone they are not made first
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
  if (bed.count && !T.lite) { const g = draped(bed, 3), set = T.scan?.forest_leaves_02 ? T.scan.set('forest_leaves_02', 1, { color: 0x6b5140 }) : { color: 0x3a2a1e, roughness: 1 }; const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial(set)); m.receiveShadow = true; scene.add(m); }
  const thicket = buildThicket(data, scene, T); // round the lakes
  const update = (cam) => { thicket.update(cam); for (const { ims, c, r } of groups) { const d = Math.hypot(c.x - cam.x, c.y - cam.y, c.z - cam.z) - r, n = d < (T.lite ? 12 : 26); ims[0].visible = n; ims[1].visible = !n && d < 260; } };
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
  return { update, beds: data.beds.length, shrubs: shrubs.length, reeds: reeds.length, thicket: thicket.count, floating: thicket.floats };
}
