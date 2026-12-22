// Shader patching that composes with CSM, plus the bespoke facade / detail / wind patches.
import * as THREE from 'three';
import { BRICK_GLSL, GLASS_GLSL, ROOM_GLSL, brickUniforms, glassUniforms } from './masonry.js';

// Mirror clip plane shared by every material: parked far away, moved to the water surface only while the lake reflection renders.
export const MIRROR_CLIP = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6);
export const G = { time: { value: 0 }, wind: { value: new THREE.Vector2(0.8, 0.3) }, terr: { value: null }, terrB: { value: new THREE.Vector4(0, 0, 1, 1) } }; // shared uniforms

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
export function installMaterial(m, csm) {
  if (m.userData.installed) return;
  m.userData.installed = true;
  m.clippingPlanes = [MIRROR_CLIP];
  const patches = m.userData.patches || [];
  const own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null;
  let csmHook = null;
  if (csm) { csm.setupMaterial(m); csmHook = m.onBeforeCompile; }
  m.onBeforeCompile = (sh, r) => { if (own) own.call(m, sh, r); if (csmHook) csmHook.call(m, sh, r); for (const p of patches) p(sh); };
  m.customProgramCacheKey = () => (m.userData.key || '') + (csm ? '|csm' : '');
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
export function facadePatch(mat, { bay, floor, depth = 5.5, stone = 1, key, brick, lime = null, open = null, snap = null }) {
  return patch(mat, 'facade' + key, (sh) => {
    worldVaryings(sh);
    sh.uniforms.uCell = { value: new THREE.Vector3(bay, floor, depth) };
    sh.uniforms.uStone = { value: stone };
    sh.uniforms.uTerr = G.terr; sh.uniforms.uTB = G.terrB;
    brickUniforms(sh, brick.color, brick.blend); glassUniforms(sh);
    sh.uniforms.uRect = { value: open ? new THREE.Vector4(open[0], open[1], open[2], open[3]) : new THREE.Vector4(0.15, 0.2, 0.85, 0.85) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aOrg, aDir; attribute vec2 aSpan; varying vec4 vOrg, vDir; varying vec2 vSpan;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vOrg = aOrg; vDir = aDir; vSpan = aSpan;');
    if (open) { sh.uniforms.uOpen = { value: new THREE.Vector4(...open) }; sh.uniforms.uArch = { value: open[4] }; sh.uniforms.uSnap = snap; }
    sh.uniforms.uLsD = { value: lime?.scan.map || null }; sh.uniforms.uLsN = { value: lime?.scan.normal || null }; sh.uniforms.uLsT = { value: lime ? lime.tile : 1 }; sh.uniforms.uHasLs = { value: lime ? 1 : 0 };
    sh.uniforms.uLsK = { value: lime ? lime.tint.clone().multiply(new THREE.Color(1 / Math.max(lime.scan.avg.r, 0.02), 1 / Math.max(lime.scan.avg.g, 0.02), 1 / Math.max(lime.scan.avg.b, 0.02))) : new THREE.Color(1, 1, 1) };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uLsD, uLsN; uniform vec3 uLsK; uniform float uLsT, uHasLs; uniform vec4 uRect;
      varying vec4 vOrg, vDir; varying vec2 vSpan;
      ${open ? 'uniform vec4 uOpen, uSnap; uniform float uArch;' : ''}
      uniform vec3 uCell; uniform float uStone; uniform sampler2D uTerr; uniform vec4 uTB;
` + BRICK_GLSL + GLASS_GLSL + ROOM_GLSL);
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
          if (distance(cc, uSnap.xyz) < uSnap.w && fr.x > uOpen.x + 0.003 && fr.x < uOpen.z - 0.003 && fr.y > uOpen.y + 0.003) { float t = (fr.x - uOpen.x) / (uOpen.z - uOpen.x); if (fr.y < uOpen.w - 0.003 + uArch * 4.0 * t * (1.0 - t)) discard; }
        }
      }` : ''}
      float win = fMask.r, isBk = step(0.75, fMask.b), isLs = step(0.3, fMask.b) * (1.0 - isBk) * uHasLs, gy = vWPos.y - texture2D(uTerr, (vec2(vWPos.x, -vWPos.z) - uTB.xy) / uTB.zw).r;
      if (uStone > 0.5 && framed && vWPos.y - vOrg.y < 0.93) { isLs = uHasLs; isBk = 0.0; }           // limestone base course
      vec2 lsUv = wUv / uLsT; float qJ = 1.0;
      if (framed && vDir.z > 0.5) { // limestone quoins at the outside corners, long and short by turns
        float code = floor(vDir.z / 1000.0 + 1e-4), len = vDir.z - code * 1000.0, qh = (vWPos.y - vOrg.y - 1.06) / 0.4064, d0 = mod(code, 2.0) > 0.5 ? wUv.x : 99.0, d1 = code > 1.5 ? len - wUv.x : 99.0, d = min(d0, d1), odd = mod(floor(qh), 2.0), lq = mix(0.32, 0.56, d0 < d1 ? odd : 1.0 - odd);
        if (qh > 0.0 && len > 3.0 && d < lq) { isLs = uHasLs; isBk = 0.0; win = 0.0; float e = min(min(fract(qh), 1.0 - fract(qh)) * 0.4064, lq - d); qJ = mix(1.0, 0.62, (1.0 - smoothstep(0.004, 0.010, e)) * (1.0 - smoothstep(0.004, 0.03, fwidth(wUv.x)))) * (0.90 + 0.18 * mH(vec2(floor(qh), code + 7.0))); }
      } vec3 nbN = vec3(0.5, 0.5, 1.0), wallC = diffuseColor.rgb;
      if (isBk > 0.5) wallC = nbAlbedo(wUv, floor(vOrg.xz), nbN); else if (isLs > 0.5) wallC = uLsK * texture2D(uLsD, qJ == 1.0 ? lsUv : lsUv * 0.31 + 0.13).rgb * qJ;
      wallC *= isLs > 0.5 ? vec3(1.0) : vColor;
      if (win < 0.98) {
        wallC = nbWeather(wallC, vWPos, wn, gy);
        if (whole) { // run-off from the ends of the sill, dust washed off its face
          float d = (uRect.y - fr.y) * vDir.w, sx = min(abs(fr.x - uRect.x + 0.03), abs(fr.x - uRect.z - 0.03)) * vOrg.w, inn = step(uRect.x - 0.05, fr.x) * step(fr.x, uRect.z + 0.05);
          if (d > 0.12) wallC *= 1.0 - exp(-(d - 0.12) * 0.95) * (0.30 * exp(-sx * sx * 60.0) + 0.24 * inn * smoothstep(0.35, 0.8, mN(vec2(wUv.x * 9.0, wUv.y * 0.5 + fc.x * 3.0)))); }
        if (framed && isBk > 0.5) { float top = vSpan.y - vWPos.y; wallC *= 1.0 - 0.30 * exp(-max(top, 0.0) * 1.7) * (0.55 + 0.45 * mN(vec2(wUv.x * 2.3, 1.0))); }  // soot and shade under the eaves
      }
      diffuseColor.rgb = wallC;
      vec3 roomCol = vec3(0.0); vec4 cover = vec4(0.0);
      if (win > 0.02) {
        vec2 px = fwidth(vRoughnessMapUv); float cellPx = max(length(px), 1e-4), fine = 1.0 - smoothstep(0.008, 0.03, cellPx), far = smoothstep(0.35, 1.2, cellPx);
        roomLook(framed ? fr : vRoughnessMapUv, normalize(vWPos - cameraPosition), wn, seed, uRect, fine, roomCol, cover);
        roomCol = mix(roomCol, vec3(0.05), far); cover = mix(cover, vec4(0.30, 0.29, 0.26, 0.35), far);
      }
      diffuseColor.rgb = mix(diffuseColor.rgb, cover.rgb * cover.a, win);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (win > 0.02) { vec4 gl = glassLook(normalize(vWPos - cameraPosition), paneN); totalEmissiveRadiance += (roomCol * (1.0 - cover.a) * (1.0 - gl.a) + gl.rgb * gl.a) * win; }`)
      .replace('#include <normal_fragment_maps>', `
        vec3 mapN; if (isBk > 0.5) { mapN.xy = nbN.xy * 2.0 - 1.0; mapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy))); } else mapN = (isLs > 0.5 ? texture2D(uLsN, lsUv).xyz : texture2D(normalMap, vNormalMapUv).xyz) * 2.0 - 1.0;
        normal = normalize(tbn * mapN); vec3 paneN = wn;
        if (win > 0.02) { vec2 pane = floor(fr * vec2(6.0, 9.0)) + fc * 7.0 + floor(vOrg.xz); paneN = paneNormal(vWPos, wn, vec2(mH(pane), mH(pane + 5.3)) * 2.0 - 1.0, 1.0); normal = normalize(mix(normal, (viewMatrix * vec4(paneN, 0.0)).xyz, win)); }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = isBk > 0.5 ? mix(0.97, 0.86, nbN.z) : isLs > 0.5 ? 0.86 : fMask.g;`);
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

// Lawns are never one green: broad dry and lush patches, finer clumps, faint mower stripes. Works in world space, so
// neighbouring polygons share the pattern and their borders disappear.
export function lawnPatch(mat, amount = 1) {
  return patch(mat, 'lawn' + amount, (sh) => {
    worldVaryings(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      float gHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float gNoise(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + 1.0), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec2 q = vWPos.xz + 4000.0;
        float broad = gNoise(q / 46.0) * 0.6 + gNoise(q / 17.0) * 0.4, clump = gNoise(q / 3.1) * 0.6 + gNoise(q / 0.9) * 0.4;
        vec3 k = mix(vec3(0.80, 0.93, 0.78), vec3(1.26, 1.08, 0.80), smoothstep(0.32, 0.72, broad));
        k *= 0.86 + 0.28 * clump;
        k *= 1.0 + 0.035 * sin(dot(q, vec2(0.97, 0.26)) * 1.9) * (1.0 - smoothstep(60.0, 220.0, distance(cameraPosition, vWPos)));
        diffuseColor.rgb *= mix(vec3(1.0), k, ${Math.min(1.5, amount).toFixed(2)});
      }`);
  });
}

// Weathered limestone without UVs: bedding, blotches, fine grain and rain streaks under ledges, all from world position.
export function limestone(mat) {
  return patch(mat, 'limestone', (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLsP;').replace('#include <fog_vertex>', `#include <fog_vertex>
      { vec4 q = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        q = instanceMatrix * q;
      #endif
        vLsP = (modelMatrix * q).xyz; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vLsP; float lsBump = 0.0;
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
        lsBump = nr > 0.0 ? (gr * 0.0011 + lsN(vec3(lp.x + lp.z, lp.y, lp.z - lp.x) * vec3(17.0, 230.0, 17.0)) * 0.0007) * nr : 0.0; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { // drove marks and open grain catch raking light
        vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
        vec3 gd = sign(det) * (dFdx(lsBump) * r1 + dFdy(lsBump) * r2); normal = normalize(abs(det) * normal + gd * 1.4); }`);
  });
}

// Ground sheets are draped on a coarse mesh; open them where the Grotto's cave goes into the bank.
export function caveCut(mat, y) {
  return patch(mat, 'cave', (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCaveP;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vCaveP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCaveP;').replace('void main() {', `void main() {\n if (vCaveP.x > -98.05 && vCaveP.x < -92.6 && abs(vCaveP.z + 2.8) < 4.6 && vCaveP.y > ${y.toFixed(2)}) discard;`);
  });
}
