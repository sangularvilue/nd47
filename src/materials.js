// Shader patching that composes with CSM, plus the bespoke facade / detail / wind patches.
import * as THREE from 'three';
import { GeoBuilder } from './geo.js';
import { giPatch, giKey } from './gi.js';
import { WIND } from './clouds.js';
import { SHADE_GLSL, GLASS_GLSL, ROOM_GLSL, glassUniforms } from './masonry.js';
import { BRICK_GLSL, wallUniforms, wallLight } from './extras/walls.js';

// Mirror clip plane shared by every material: parked far away, moved to the water surface only while the lake reflection renders.
export const MIRROR_CLIP = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6);
export const G = { time: { value: 0 }, wind: { value: WIND }, terr: { value: null }, terrB: { value: new THREE.Vector4(0, 0, 1, 1) } }; // shared uniforms

export function patch(mat, key, fn) {
  (mat.userData.patches || (mat.userData.patches = [])).push(fn);
  mat.userData.key = (mat.userData.key || '') + '|' + key;
  return mat;
}

// Install CSM + patches on every standard material in the scene.
export function finalize(scene, csm) {
  const mats = new Set();
  scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => mats.add(m)); });
  for (const m of mats) {
    if (!m.isMeshStandardMaterial) continue;
    installMaterial(m, csm);
  }
}
// Many materials carry a name of their own although their shader text turns out the same. A phone counts every program: there the text itself is the key.
export const FOLD = { on: false }; const texts = new Map(), named = new WeakMap();
export const SOURCE = new WeakMap(), LIFT = new WeakMap(); // for src/fold.js: the patched text of a material; numbers in it that became uniforms
function same(m, key, make) {
  if (LIFT.has(m)) return LIFT.get(m).name;
  const n = key + '#' + (m.userData.patches || []).length, was = named.get(m); if (was && was[0] === n) return was[1]; let id = key;
  try { const sh = make(), t = sh.vertexShader + '\u0000' + sh.fragmentShader; id = texts.get(t); if (id === undefined) texts.set(t, id = 'text' + texts.size); } catch (e) { console.warn('shader text', key, e); }
  named.set(m, [n, id]); return id;
}
export function installMaterial(m, csm) {
  if (m.userData.installed) return;
  m.userData.installed = true;
  m.clippingPlanes = [MIRROR_CLIP];
  const patches = m.userData.patches || [];
  const own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null;
  let csmHook = null;
  if (csm) { csm.setupMaterial(m); csmHook = m.onBeforeCompile; }
  m.onBeforeCompile = (sh, r) => { if (own) own.call(m, sh, r); if (csmHook) csmHook.call(m, sh, r); for (const p of patches) p(sh); giPatch(m, sh); LIFT.get(m)?.put(sh); };
  const source = () => { const L = THREE.ShaderLib[m.isMeshPhysicalMaterial ? 'physical' : 'standard'], sh = { uniforms: {}, vertexShader: L.vertexShader, fragmentShader: L.fragmentShader }; if (own) own.call(m, sh, null); for (const p of patches) p(sh); giPatch(m, sh); return sh; };
  if (FOLD.on) SOURCE.set(m, { plain: !own && !patches.length, text: () => { const sh = source(); return [sh.vertexShader, sh.fragmentShader]; } });
  m.customProgramCacheKey = () => { const k = (m.userData.key || '') + (csm ? '|csm' : '') + giKey(m); return FOLD.on ? same(m, k, source) : k; };
  m.needsUpdate = true;
}

// Two-scale texturing: the same map sampled at k× breaks tiling and adds close-up detail.
// Optional tint: keep the scan's luminance detail but recolour it (a brown grass scan becomes a green October lawn).
export function addDetail(mat, k = 7.3, amt = 0.5, tint = null) {
  return patch(mat, 'detail' + k + amt + (tint ? 't' : ''), (sh) => {
    if (tint) { sh.uniforms.uTint = { value: tint.color }; sh.uniforms.uAvgL = { value: tint.avgL }; }
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + String.fromCharCode(10) + 'uniform vec3 uTint; uniform float uAvgL;').replace('#include <map_fragment>', `
      vec4 c1 = texture2D( map, vMapUv ); vec4 c2 = texture2D( map, vMapUv * ${k.toFixed(2)} ); vec4 c3 = texture2D( map, vMapUv * 0.137 );
      vec3 dm = mix( c1.rgb, c2.rgb, ${amt.toFixed(2)} ) * mix( 1.0, c3.g / max( c1.g, 0.02 ), 0.35 );
      ${tint ? 'diffuseColor.rgb *= uTint * clamp(dot(dm, vec3(0.2126, 0.7152, 0.0722)) / uAvgL, 0.0, 3.0);' : 'diffuseColor.rgb *= dm;'}`);
  });
}

const WORLD_VARY_V = `
varying vec3 vWPos; varying vec3 vWNrm;`;
const WORLD_VARY_V_MAIN = `
  #ifdef USE_INSTANCING
    vWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  #else
    vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
  #endif
  vWNrm = normalize(mat3(modelMatrix) * objectNormal);`;
function worldVaryings(sh) {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + WORLD_VARY_V).replace('#include <fog_vertex>', '#include <fog_vertex>' + WORLD_VARY_V_MAIN);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + WORLD_VARY_V);
}

// Facade: brick laid by the shader, scanned limestone, interior-mapped rooms behind reflecting glass, weather.
// Mask texture (roughnessMap): R = glass, G = roughness, B = 1 brick, 0.5 limestone.
export function facadePatch(mat, { bay, floor, depth = 5.5, stone = 1, key, brick, lime = null, open = null, pier = 0, snap = null }) {
  return patch(mat, 'facade' + key, (sh) => {
    worldVaryings(sh);
    sh.uniforms.uCell = { value: new THREE.Vector3(bay, floor, depth) };
    sh.uniforms.uStone = { value: stone };
    sh.uniforms.uTerr = G.terr; sh.uniforms.uTB = G.terrB;
    wallUniforms(sh, { mix: brick.mix, block: [1.3, 0.3, 99] }); glassUniforms(sh);
    sh.uniforms.uRect = { value: open ? new THREE.Vector4(open[0], open[1], open[2], open[3]) : new THREE.Vector4(0.15, 0.2, 0.85, 0.85) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aOrg, aDir; attribute vec2 aSpan; varying vec4 vOrg, vDir; varying vec2 vSpan;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vOrg = aOrg; vDir = aDir; vSpan = aSpan;');
    if (open) { sh.uniforms.uOpen = { value: new THREE.Vector4(...open) }; sh.uniforms.uArch = { value: open[4] }; sh.uniforms.uPier = { value: pier ? pier + 0.003 : -1 }; sh.uniforms.uSnap = snap; }
    sh.uniforms.uHasLs = { value: lime ? 1 : 0 };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uHasLs; uniform vec4 uRect;
      varying vec4 vOrg, vDir; varying vec2 vSpan;
      ${open ? 'uniform vec4 uOpen, uSnap; uniform float uArch, uPier;' : ''}
      uniform vec3 uCell; uniform float uStone; uniform sampler2D uTerr; uniform vec4 uTB;
` + BRICK_GLSL + GLASS_GLSL + ROOM_GLSL);
    if (open) sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', ''); // the building's colour goes on its brick below, once, and not on stone or glass
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec4 fMask = texture2D(roughnessMap, vRoughnessMapUv);
      vec2 fc = floor(vRoughnessMapUv), fr = vRoughnessMapUv - fc; vec3 wn = normalize(vWNrm); bool framed = ${open ? 'vDir.w > 0.0' : 'false'};
      vec2 wUv = framed ? vec2(vRoughnessMapUv.x * vOrg.w, vWPos.y) : vRoughnessMapUv * uCell.xy;      // metres along the wall and up it
      bool whole = false; float seed = floor(dot(vColor, vec3(13.1, 7.7, 3.3)) * 24.0 + 0.5);
      ${open ? `
      if (framed) {
        // aOrg = wall start (x, height, z) + bay width; aDir = direction (x, z), 0, floor height; aSpan = wall bottom and top
        float y0 = vOrg.y + fc.y * vDir.w; seed = winSeed(vec3(vOrg.x + vDir.x * fc.x * vOrg.w, y0, vOrg.z + vDir.y * fc.x * vOrg.w));
        whole = y0 + uOpen.y * vDir.w > vSpan.x + 0.1 && y0 + (uOpen.w + uArch) * vDir.w < vSpan.y - 0.1;
        if (!whole) fMask = vec4(0.0, 0.9, 1.0, 1.0);                       // no half windows: brick instead
        else {
          float mid = (fc.x + 0.5) * vOrg.w; vec3 cc = vec3(vOrg.x + vDir.x * mid, y0 + 0.5 * vDir.w, vOrg.z + vDir.y * mid);
          if (distance(cc, uSnap.xyz) < uSnap.w && fr.x > uOpen.x + 0.003 && fr.x < uOpen.z - 0.003 && abs(fr.x - 0.5) > uPier && fr.y > uOpen.y + 0.003) { float t = (fr.x - uOpen.x) / (uOpen.z - uOpen.x); if (fr.y < uOpen.w - 0.003 + uArch * 4.0 * t * (1.0 - t)) discard; }
        }
      }` : ''}
      float win = fMask.r, isBk = step(0.75, fMask.b), isLs = step(0.3, fMask.b) * (1.0 - isBk) * uHasLs, gy = vWPos.y - texture2D(uTerr, (vec2(vWPos.x, -vWPos.z) - uTB.xy) / uTB.zw).r;
      if (uStone > 0.5 && framed && vWPos.y - vOrg.y < 0.93) { isLs = uHasLs; isBk = 0.0; }           // limestone base course
      float lsK = isLs > 0.5 && uStone > 0.5 && framed && vWPos.y - vOrg.y < 0.93 ? 1.0 : 0.5; wlFrame(vWPos, wn, wUv);
      float qJ = 1.0;
      if (framed && mod(vDir.z, 4000.0) > 0.5) { // limestone quoins at the outside corners, long and short by turns
        float dz = mod(vDir.z, 4000.0), code = floor(dz / 1000.0 + 1e-4), len = dz - code * 1000.0, qh = (vWPos.y - vOrg.y - 1.06) / 0.4064, d0 = mod(code, 2.0) > 0.5 ? wUv.x : 99.0, d1 = code > 1.5 ? len - wUv.x : 99.0, d = min(d0, d1), odd = mod(floor(qh), 2.0), lq = mix(0.32, 0.56, d0 < d1 ? odd : 1.0 - odd);
        if (qh > 0.0 && len > 3.0 && d < lq) { isLs = uHasLs; isBk = 0.0; win = 0.0; float e = min(min(fract(qh), 1.0 - fract(qh)) * 0.4064, lq - d); qJ = mix(1.0, 0.62, (1.0 - smoothstep(0.004, 0.010, e)) * (1.0 - smoothstep(0.004, 0.03, fwidth(wUv.x)))) * (0.90 + 0.18 * mH(vec2(floor(qh), code + 7.0))); }
      } vec3 nbN = vec3(0.5, 0.5, 1.0), wallC = diffuseColor.rgb;
      if (isBk > 0.5) wallC = nbAlbedo(wUv, floor(vOrg.xz + 0.037), nbN); else if (isLs > 0.5) wallC = wlStone(lsK, wUv, (lsK > 0.75 ? vec2(0.0) : fc) + floor(vOrg.xz + 0.037), nbN) * qJ;
      wallC *= isLs > 0.5 ? vec3(1.0) : vColor;
      if (win < 0.98) {
        wallC = nbWeather(wallC, vWPos, wn, gy);
        if (whole) { // run-off from the ends of the sill, dust washed off its face
          float d = (uRect.y - fr.y) * vDir.w, sx = min(abs(fr.x - uRect.x + 0.03), abs(fr.x - uRect.z - 0.03)) * vOrg.w, inn = step(uRect.x - 0.05, fr.x) * step(fr.x, uRect.z + 0.05), r1 = mH(vec2(seed * 0.37 + 3.0, fr.x < 0.5 ? 5.0 : 8.0)), r2 = mH(vec2(seed * 0.37 + 3.0, 13.0));   // every window its own; some stay clean
          if (d > 0.12) wallC *= 1.0 - exp(-(d - 0.12) * 0.95) * (0.62 * r1 * r1 * exp(-sx * sx * 60.0) + 0.48 * r2 * r2 * inn * smoothstep(0.35, 0.8, mN(vec2(wUv.x * 9.0, wUv.y * 0.5 + fc.x * 3.0)))); }
        if (framed && isBk > 0.5) { float top = vSpan.y - vWPos.y; wallC *= 1.0 - 0.30 * exp(-max(top, 0.0) * 1.7) * (0.55 + 0.45 * mN(vec2(wUv.x * 2.3, 1.0))); }  // soot and shade under the eaves
      }
      diffuseColor.rgb = wallC;
      vec3 roomCol = vec3(0.0); vec4 cover = vec4(0.0);
      if (win > 0.02) {
        vec2 px = fwidth(vRoughnessMapUv); float cellPx = max(length(px), 1e-4), fine = 1.0 - smoothstep(0.008, 0.03, cellPx), far = smoothstep(0.35, 1.2, cellPx);
        if (framed && vDir.z > 3999.0) rmCurt = -1.0;
        roomLook(framed ? fr : vRoughnessMapUv, normalize(vWPos - cameraPosition), wn, seed, uRect, fine, roomCol, cover);
        roomCol = mix(roomCol, vec3(0.05), far); cover = mix(cover, vec4(0.30, 0.29, 0.26, 0.35), far);
      }
      diffuseColor.rgb = mix(diffuseColor.rgb, cover.rgb * cover.a, win);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (win > 0.02) { vec4 gl = glassAt(vWPos, normalize(vWPos - cameraPosition), paneN, wn); ${key[0] === '8' ? 'float scr = flyScreen(fr, uRect, seed); gl.a *= 1.0 - 0.62 * scr; roomCol = mix(roomCol, vec3(0.012), 0.5 * scr);' : ''} totalEmissiveRadiance += (roomCol * (1.0 - cover.a) * (1.0 - gl.a) + gl.rgb * gl.a) * win; }`)
      .replace('#include <normal_fragment_maps>', `
        if (isBk > 0.5 || isLs > 0.5) normal = wlNormal(nbN); else normal = normalize(tbn * (texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0)); vec3 paneN = wn;
        if (win > 0.02) { vec2 pane = floor(fr * vec2(6.0, 9.0)) + fc * 7.0 + floor(vOrg.xz + 0.037); paneN = paneNormal(vWPos, wn, (vec2(mH(pane), mH(pane + 5.3)) * 2.0 - 1.0) * (1.0 - smoothstep(0.02, 0.06, length(fwidth(vRoughnessMapUv)))) * 0.8 + (framed ? winTilt(seed) : vec2(0.0)), 1.0); normal = normalize(mix(normal, (viewMatrix * vec4(paneN, 0.0)).xyz, win)); }`)
      .replace('#include <aomap_fragment>', 'if (isBk > 0.5) ' + SHADE_GLSL)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = isBk > 0.5 || isLs > 0.5 ? wlR : fMask.g;`);
    wallLight(sh);
  });
}

// Wind sway for instanced foliage: vertices above y≈2 bend with height.
export function windPatch(mat, strength = 0.35, key = '') {
  return patch(mat, 'wind' + strength + key, (sh) => {
    sh.uniforms.uTime = G.time; sh.uniforms.uWind = G.wind;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec2 uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = instanceMatrix[3].xyz;
        #else
          vec3 ip = vec3(0.0);
        #endif
        float bend = max(0.0, position.y - 2.0) * ${strength.toFixed(3)} * 0.03;
        float ph = uTime * 1.3 + ip.x * 0.05 + ip.z * 0.07;
        transformed.x += (sin(ph) * 0.6 + sin(ph * 2.7 + position.x) * 0.25) * bend * uWind.x;
        transformed.z += (cos(ph * 0.8) * 0.6 + sin(ph * 3.1 + position.z) * 0.25) * bend * uWind.y * 1.5;`);
  });
}

// Weathered limestone without UVs: bedding, blotches, fine grain and rain streaks under ledges, all from world position.
// edges: the geometry says how far each face reaches (aEd, GeoBuilder.face); the normal bends round its edges, stone is a little worn and chipped there, long courses show their joints.
// wear (cut stone, not on phones, near): dust and lichen settle on level tops but not at their rubbed edges, the middle of a tread is trodden smooth, rain splashes soil up the foot; every stretch by its own measure
export function limestone(mat, edges = false) {
  return patch(mat, 'limestone' + (edges ? 'E' : ''), (sh) => { const worn = edges && !GeoBuilder.lite; if (worn) { sh.uniforms.uTerr = G.terr; sh.uniforms.uTB = G.terrB; }
    if (edges) { sh.vertexShader = '#define LS_EDGE\nattribute vec4 aEd; varying vec4 vEd;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vEd = aEd;' + (FOLD.on ? '\n if (dot(aEd, vec4(1.0)) < 0.0) { vEd = aEd * -163.835; vEd.zw += vEd.xy; }' : '')); sh.fragmentShader = '#define LS_EDGE\nvarying vec4 vEd; vec2 lsTilt = vec2(0.0); float lsSt = 1.0;\n' + sh.fragmentShader; }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLsP;').replace('#include <fog_vertex>', `#include <fog_vertex>
      { vec4 q = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        q = instanceMatrix * q;
      #endif
        vLsP = (modelMatrix * q).xyz; ${worn ? 'vLsG = vLsP.y - texture2D(uTerr, (vec2(vLsP.x, -vLsP.z) - uTB.xy) / uTB.zw).r;' : ''} }`); if (worn) sh.vertexShader = 'uniform sampler2D uTerr; uniform vec4 uTB; varying float vLsG;\n' + sh.vertexShader;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      ${worn ? 'varying float vLsG; float lsRo = 0.0;' : ''} varying vec3 vLsP; float lsBump = 0.0;
      float lsH(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float lsN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(lsH(i), lsH(i + vec3(1, 0, 0)), f.x), mix(lsH(i + vec3(0, 1, 0)), lsH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(lsH(i + vec3(0, 0, 1)), lsH(i + vec3(1, 0, 1)), f.x), mix(lsH(i + vec3(0, 1, 1)), lsH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float dL = length(vLsP - cameraPosition), nr = 1.0 - smoothstep(12.0, 45.0, dL), md = 1.0 - smoothstep(60.0, 220.0, dL);
        vec3 lp = mod(vLsP, 512.0);
        float bl = lsN(lp * 0.9) * 0.6 + lsN(lp * 3.7) * 0.4, st = lsN(vec3(lp.x * 7.0, lp.y * 0.7, lp.z * 7.0)), gr = lsN(lp * 38.0) * 0.6 + lsN(lp * 95.0) * 0.4;
        diffuseColor.rgb *= 1.0 + md * ((bl - 0.5) * 0.3 - smoothstep(0.55, 0.95, st) * 0.16) + nr * (gr - 0.5) * 0.26;
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.05, 1.0, 0.90), bl * md);
        float li = smoothstep(0.66, 0.80, lsN(lp * 2.3 + 50.0)) * smoothstep(0.45, 0.7, lsN(lp * 19.0)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.66, 0.65, 0.56), li * md * 0.55); // lichen and soot in the hollows
        lsBump = nr > 0.0 ? (gr * 0.0011 + lsN(vec3(lp.x + lp.z, lp.y, lp.z - lp.x) * vec3(17.0, 230.0, 17.0)) * 0.0007) * nr : 0.0;
#ifdef LS_EDGE
        lsSt = step(0.06, vColor.r - vColor.b) * step(0.27, vColor.g); // stone; the rest is painted metal or wood
        float px = max(length(dFdx(vLsP)), length(dFdy(vLsP)));
        if (vEd.z > 0.0 && px < 0.12) {
          vec4 e = vec4(vEd.x, vEd.z - vEd.x, vEd.y, vEd.w - vEd.y); float r0 = mix(0.007, 0.016, lsSt), c1 = lsN(lp * 21.0), c2 = lsN(lp * 63.0);
          float fine = 1.0 - smoothstep(0.004, 0.012, px), chip = lsSt * smoothstep(0.70, 0.86, c1 * 0.75 + c2 * 0.25) * fine; r0 *= mix(1.0, 0.70 + 0.6 * c1 + 1.1 * chip, lsSt * fine);
          float r = max(r0, 1.3 * px), amp = min(1.0, 1.5 * r0 / r) * (1.0 - smoothstep(0.05, 0.12, px)); vec2 d = clamp(1.0 - vec2(min(e.x, e.y), min(e.z, e.w)) / r, 0.0, 1.0);
          lsTilt = d * 0.707 / sqrt(1.0 - 0.5 * d * d) * vec2(e.x < e.y ? -1.0 : 1.0, e.z < e.w ? -1.0 : 1.0) * amp;
          float far = smoothstep(0.012, 0.04, px) * (1.0 - smoothstep(0.05, 0.12, px)), near = min(min(e.x, e.y), min(e.z, e.w)), w = max(d.x, d.y) * amp;
          if (far * lsSt > 0.0) { float s = clamp((lsN(lp * 1.1) * 0.65 + lsN(lp * 3.3 + 40.0) * 0.35 - 0.5) * 3.6, -1.0, 1.0); w *= 1.0 - far; diffuseColor.rgb *= 1.0 + far * (1.0 - smoothstep(0.3, 1.0, near / max(0.085, 1.6 * px))) * min(1.0, 0.09 / px) * (s < 0.0 ? s * 0.62 : s * 0.26); } // from afar: lengths of edge sooty, others bleached
          diffuseColor.rgb *= 1.0 + lsSt * w * (0.16 - 0.34 * chip) + (1.0 - lsSt) * w * 0.10;
          float L = mod(vEd.z, 100.0), h = mod(vEd.w, 100.0); if (lsSt > 0.5 && L > 2.4 && h < 0.7) { // stones of about four feet
            float n = floor(L / 1.22 + 0.5), s = L / n, u = mod(vEd.x, 100.0) / s, i = floor(u), j = min(fract(u), 1.0 - fract(u)) * s; if (i < 0.5 && fract(u) < 0.5 || i > n - 1.5 && fract(u) > 0.5) j = 1.0;
            diffuseColor.rgb *= (0.94 + 0.12 * lsH(vec3(i, floor(vLsP.y), n))) * (1.0 - 0.45 * (1.0 - smoothstep(0.0025, 0.0025 + max(px, 0.002), j)) * min(1.0, 0.006 / px)); }
        }
        ${worn ? `if (md * lsSt > 0.0) {
          float tp = dot(normalize(vNormal), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)) * (gl_FrontFacing ? 1.0 : -1.0), a1 = lsN(lp * 0.7 + 9.0), a2 = lsN(lp * 4.3 + 21.0), a3 = lsN(lp * 17.0);
          float ed = vEd.z > 0.0 ? min(min(vEd.x, vEd.z - vEd.x), min(vEd.y, vEd.w - vEd.y)) : 1.0, top = smoothstep(0.75, 0.95, tp), k = md * smoothstep(0.30, 0.68, a1 * 0.55 + a2 * 0.3 + a3 * 0.15);
          float W2 = min(mod(vEd.z, 100.0), mod(vEd.w, 100.0)), trod = vEd.z > 0.0 ? top * (1.0 - smoothstep(0.9, 1.5, vLsG)) * smoothstep(0.24, 0.28, W2) * (1.0 - smoothstep(0.5, 0.8, W2)) * smoothstep(0.35, 0.65, a1) : 0.0;
          float dust = top * k * smoothstep(0.0, 0.07, ed + 0.03 * a2) * (1.0 - trod); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.300, 0.272, 0.215) * (0.75 + 0.5 * a3), dust * 0.5);
          diffuseColor.rgb *= 1.0 - 0.14 * trod * md; lsRo = dust * 0.14 - trod * 0.26 * md;
          float foot = md * (1.0 - top) * (1.0 - smoothstep(0.02, 0.16 + 0.42 * a1 * a2 * 2.0, vLsG)) * (0.45 + 0.55 * a2); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.60, 0.55, 0.47), foot * 0.8); lsRo += foot * 0.08;
        }` : ''}
#endif
      }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
#ifdef LS_EDGE
      roughnessFactor = mix(min(roughnessFactor, 0.55), roughnessFactor, lsSt); ${worn ? 'roughnessFactor = clamp(roughnessFactor + lsRo, 0.4, 1.0);' : ''}
#endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#ifdef LS_EDGE
      if (dot(lsTilt, lsTilt) > 0.0) { // which way the edges lie, from how the measures run over the screen
        vec3 ex = dFdx(vViewPosition), ey = dFdy(vViewPosition), q1 = cross(ey, normal), q2 = cross(normal, ex); float dt = sign(dot(ex, q1)); vec2 a = dFdx(vEd.xy), b = dFdy(vEd.xy);
        vec3 T = (q1 * a.x + q2 * b.x) * dt, B = (q1 * a.y + q2 * b.y) * dt; normal = normalize(normal - normalize(T + 1e-9) * lsTilt.x - normalize(B + 1e-9) * lsTilt.y); }
#endif
      { // drove marks and open grain catch raking light
        vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
        vec3 gd = sign(det) * (dFdx(lsBump) * r1 + dFdy(lsBump) * r2); normal = normalize((abs(det) + 1e-12) * normal + gd * 1.4); }`);
  });
}

