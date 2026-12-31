// Campus masonry and glass, shared by the fitted halls, the hand-built God Quad and the stadium.
// Brick: a regular bond (10 x 30 to the tile), so the shader can name every single brick and tint it on its own. Nothing repeats.
// Glass: reflects a cube of the real surroundings taken once at start-up, with panes that sit slightly out of true.
import * as THREE from 'three';
import { patch, G } from './materials.js';
import { GeoBuilder } from './geo.js';
import { settle } from './baked.js';
import { homeAt } from './opposite.js';

const blank = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
export const MAS = { d: { value: blank(170, 170, 168) }, n: { value: blank(128, 128, 255) }, cube: { value: null }, on: { value: 0 }, sun: { value: new THREE.Vector3(0, 1, 0) }, metals: [], lite: false };

export async function loadMasonry(renderer, dir, lite) {
  const L = new THREE.TextureLoader(), get = (n, srgb) => new Promise((r) => L.load(`${dir}${n}.webp`, (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(lite ? 4 : 12, renderer.capabilities.getMaxAnisotropy()); if (srgb) t.colorSpace = THREE.SRGBColorSpace; r(t); }, undefined, () => r(null)));
  const [d, n] = await Promise.all([get('nd_brick_d', true), get('nd_brick_n', false)]);
  if (d) MAS.d.value = d; if (n) MAS.n.value = n; MAS.lite = lite;
}

const nap = () => new Promise((r) => setTimeout(r, 0));
// One cube of the finished campus, seen from the middle of South Quad: what every pane and the gold leaf reflects.
export async function captureSurroundings(renderer, scene, at, { size = 384, prepare = null, sunDir }) {
  const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  if (size > 128) { rt.texture.format = THREE.RGBFormat; rt.texture.internalFormat = 'R11F_G11F_B10F'; } // light needs no fourth channel: half the memory
  const cam = new THREE.CubeCamera(1, 20000, rt); cam.position.copy(at); scene.add(cam);
  const auto = renderer.shadowMap.autoUpdate; prepare?.(cam.position);
  renderer.shadowMap.needsUpdate = true;
  // as CubeCamera.update() does it, with a pause after every side. The lakes keep still: seen from South Quad they lie behind the halls, and their mirror would draw the campus again for every side
  const back = renderer.getRenderTarget(), mips = rt.texture.generateMipmaps, still = scene.userData.still; scene.userData.still = size > 128; cam.updateMatrixWorld(true); if (cam.coordinateSystem !== renderer.coordinateSystem) { cam.coordinateSystem = renderer.coordinateSystem; cam.updateCoordinateSystem(); cam.updateMatrixWorld(true); }
  try { for (let i = 0; i < 6; i++) { rt.texture.generateMipmaps = i === 5 && mips; renderer.setRenderTarget(rt, i); renderer.render(scene, cam.children[i]); renderer.setRenderTarget(back); await nap(); } rt.texture.needsPMREMUpdate = true; } finally { rt.texture.generateMipmaps = mips; renderer.setRenderTarget(back); scene.userData.still = still; renderer.shadowMap.autoUpdate = auto; scene.remove(cam); }
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromCubemap(rt.texture).texture; pm.dispose(); settle(renderer, rt);
  for (const m of MAS.metals) { m.envMap = env; m.needsUpdate = true; }
  if (sunDir) MAS.sun.value.copy(sunDir);
  MAS.cube.value = rt.texture; MAS.on.value = 1;
}

const NOISE = `
#ifndef MAS_NOISE
#define MAS_NOISE
      float mH(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float mN(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(mH(i), mH(i + vec2(1.0, 0.0)), f.x), mix(mH(i + vec2(0.0, 1.0)), mH(i + 1.0), f.x), f.y); }
#endif`;

export const BRICK_GLSL = NOISE + `
      uniform sampler2D uNbD, uNbN; uniform vec3 uNbC; uniform float uNbV;
      // m: metres along the wall and up it, id0: keeps neighbouring walls from sharing the same bricks. nt.z = 1 on brick, 0 in the joint
      vec3 nbAlbedo(vec2 m, vec2 id0, out vec3 nt) {
        vec2 uv = m / vec2(2.1333, 2.032), g = uv * vec2(10.0, 30.0);
        vec3 d = texture2D(uNbD, uv).rgb; nt = texture2D(uNbN, uv).xyz;
        float row = floor(g.y), px = max(fwidth(g.y), length(vec2(dFdx(g.x), dFdy(g.x))) * 2.0), k = 1.0 - smoothstep(0.45, 1.6, px);
        vec3 mean = uNbC * mix(vec3(1.0), vec3(0.985, 0.945, 0.885), uNbV), tint = mean;
        if (k > 0.0) {
          vec2 id = mod(vec2(floor(g.x + 0.5 * mod(row, 2.0)), row) + id0, 1009.0);
          float h = mH(id), h2 = mH(id + 71.3);
          vec3 own = uNbC * (0.90 + 0.20 * h2), alt = h < 0.27 ? uNbC * vec3(1.13, 1.12, 1.07) : h < 0.52 ? uNbC * vec3(1.06, 0.89, 0.71) : h < 0.62 ? uNbC * vec3(0.72, 0.58, 0.46) : h < 0.70 ? uNbC * vec3(0.78, 0.80, 0.84) : own;
          tint = mix(mean, mix(own, alt * (0.88 + 0.24 * h2), uNbV), k);
        }
        return d / 0.40 * mix(vec3(0.44, 0.405, 0.34) * (0.55 + dot(uNbC, vec3(0.9))), tint, nt.z);
      }
      // rain, soot and damp. w: along, up; gy: height over grade; N: world normal
      vec3 nbWeather(vec3 c, vec3 P, vec3 N, float gy) {
        vec2 w = vec2(dot(P.xz, vec2(-N.z, N.x)), P.y);
        float b = mN(w * 0.27) * 0.6 + mN(w * 1.07 + 9.0) * 0.4, s = mN(vec2(w.x * 3.7, w.y * 0.16)) * 0.6 + mN(vec2(w.x * 10.3, w.y * 0.31)) * 0.4;
        c *= 1.0 + (b - 0.5) * 0.30; c *= mix(vec3(1.0), vec3(0.84, 0.82, 0.80), smoothstep(0.60, 0.92, s) * smoothstep(0.35, 0.65, mN(w * vec2(0.21, 0.09) + 17.0)));
        float damp = 1.0 - smoothstep(0.05, 0.5 + 1.7 * b, gy); c *= mix(vec3(1.0), vec3(0.58, 0.55, 0.51), damp * 0.8);
#ifndef MAS_LITE
        float e = smoothstep(0.60, 0.82, mN(w * 0.83 + 31.0)) * smoothstep(0.25, 0.8, gy) * (1.0 - smoothstep(1.4, 3.6, gy)); c = mix(c, vec3(0.50, 0.485, 0.45), e * 0.34 * mN(w * 11.0));
        float shade = smoothstep(0.1, 0.8, -N.z), mo = shade * (1.0 - smoothstep(0.1, 1.7, gy + (mN(w * 1.9) - 0.5) * 1.8)); c = mix(c, c * vec3(0.58, 0.65, 0.48), mo * 0.55);
#endif
        return c;
      }`;
export const brickUniforms = (sh, c, v) => { if (MAS.lite) sh.fragmentShader = '#define MAS_LITE\n' + sh.fragmentShader; sh.uniforms.uNbD = MAS.d; sh.uniforms.uNbN = MAS.n; sh.uniforms.uNbC = { value: new THREE.Color(...c) }; sh.uniforms.uNbV = { value: v }; };

// Plain brick on any mesh whose uv is in metres / scale (sx, sy); `world` lines the courses up with world height.
// Brick in the shade: photographs of the halls show it greyer and cooler than the sunlit wall beside it, where the traced light, green from lawns and yellow from other brick, left it olive brown. The bounced light keeps its strength and loses most of its hue. By eye
export const SHADE_GLSL = '{ vec3 nbA = max(material.diffuseColor, vec3(1e-3)), nbI = reflectedLight.indirectDiffuse / nbA; reflectedLight.indirectDiffuse = nbA * mix(nbI, dot(nbI, vec3(0.2126, 0.7152, 0.0722)) * vec3(0.97, 0.99, 1.08), 0.7); }\n#include <aomap_fragment>';
export function brickSkin(mat, { color, blend = 0.6, scale = [1.6, 1.6], world = true, weather = true, key = '' }) {
  if (!mat.normalMap) mat.normalMap = MAS.n.value;                                          // so that three sets up a tangent frame
  mat.normalScale = new THREE.Vector2(1, 1);
  return patch(mat, 'nbskin' + key + scale + world + weather, (sh) => {
    brickUniforms(sh, color, blend); sh.uniforms.uTerr = G.terr; sh.uniforms.uTB = G.terrB;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNbP, vNbW;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vNbP = (modelMatrix * vec4(transformed, 1.0)).xyz; vNbW = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNbP, vNbW;' + (/uniform sampler2D uTerr/.test(sh.fragmentShader) ? '' : ' uniform sampler2D uTerr; uniform vec4 uTB;') + BRICK_GLSL)
      .replace('#include <map_fragment>', `vec3 nbN; { vec3 wn = normalize(vNbW); if (!gl_FrontFacing) wn = -wn;
        vec2 nbM = vNormalMapUv * vec2(${scale[0].toFixed(4)}, ${scale[1].toFixed(4)}); ${world ? 'if (abs(wn.y) < 0.5) nbM.y = vNbP.y;' : ''}
        diffuseColor.rgb *= nbAlbedo(nbM, floor(wn.xz * 40.0 + 500.0), nbN);
        ${weather ? 'if (abs(wn.y) < 0.6) diffuseColor.rgb = nbWeather(diffuseColor.rgb, vNbP, wn, vNbP.y - texture2D(uTerr, (vec2(vNbP.x, -vNbP.z) - uTB.xy) / uTB.zw).r);' : ''} }`)
      .replace('#include <aomap_fragment>', SHADE_GLSL)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.97, 0.86, nbN.z);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.0;')
      .replace('#include <normal_fragment_maps>', '{ vec3 mapN; mapN.xy = nbN.xy * 2.0 - 1.0; mapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy))); normal = normalize(tbn * mapN); }'); // blue holds the brick mask, not z
  });
}

export const GLASS_GLSL = NOISE + `
      float winSeed(vec3 p) { return mod(floor(dot(p, vec3(3.17, 5.31, 4.73)) + 0.25), 997.0); } // from the lower left corner of the bay: painted and real windows agree
      uniform samplerCube uSurr; uniform float uSurrOn; uniform vec3 uGlSun;
      // P, V: world position and view ray, N: wall normal, tilt: how far this pane sits out of true, old: waviness of the sheet
      vec3 paneNormal(vec3 P, vec3 N, vec2 tilt, float old) {
        vec3 T = normalize(vec3(N.z, 0.0, -N.x)); vec2 w = vec2(dot(P, T), P.y); float e = 0.05; old *= 1.0 - smoothstep(45.0, 110.0, distance(P, cameraPosition)); // from afar the ripples would only sparkle
        float n0 = mN(w * 2.6), nx = mN((w + vec2(e, 0.0)) * 2.6), ny = mN((w + vec2(0.0, e)) * 2.6);
        return normalize(N + T * (tilt.x * 0.009 + (n0 - nx) / e * 0.0035 * old) + vec3(0.0, tilt.y * 0.009 + (n0 - ny) / e * 0.0035 * old, 0.0));
      }
      vec3 skyline(vec3 R) { // where no picture of the surroundings is taken: lawns, a ragged line of trees with a roof here and there, pale sky low down
        vec2 h = R.xz / max(length(R.xz), 1e-4); float a = mN(h * 5.0 + 9.0), b = mN(h * 17.0 + 31.0), c = mN(h * 53.0 + 5.0), roof = smoothstep(0.62, 0.66, mN(h * 7.0 + 60.0)), top = mix(0.05 + 0.11 * a + 0.05 * b + 0.025 * c, 0.10 + 0.03 * floor(b * 3.0), roof);
        vec3 trees = mix(vec3(0.15, 0.185, 0.095), vec3(0.32, 0.34, 0.18), b * 0.6 + c * 0.4), wall = vec3(0.62, 0.53, 0.40), sky = mix(vec3(0.62, 0.70, 0.78), vec3(0.32, 0.47, 0.70), smoothstep(0.05, 0.6, R.y));
        vec3 land = mix(vec3(0.42, 0.44, 0.27), mix(trees, wall, roof), smoothstep(-0.035, 0.015, R.y + (c - 0.5) * 0.02)); return mix(land, sky, smoothstep(top - 0.025, top + 0.03, R.y)); }
      vec4 glassLook(vec3 V, vec3 Ng) { // rgb = reflected light, a = share of light reflected (two faces of glass)
        vec3 R = reflect(V, Ng); float c = clamp(-dot(V, Ng), 0.0, 1.0), f = 0.085 + 0.915 * pow(1.0 - c, 5.0);
        vec3 s = uSurrOn > 0.5 ? min(textureCube(uSurr, R, 1.2 * (1.0 - smoothstep(0.10, 0.30, abs(R.y)))).rgb, vec3(5.0)) : skyline(R);   // softer round the horizon: old glass smears it
        return vec4(s, f); }
      // how a whole window hangs in its wall, by its number: hardly two in one plane, one in twelve a hand's breadth ajar
      vec2 winTilt(float id) { float a = mH(vec2(id, 21.0)); return (vec2(mH(vec2(id, 3.0)), mH(vec2(id, 8.0))) - 0.5) * 4.6 + vec2(a > 0.92 ? (a - 0.96) * 160.0 : 0.0, 0.0); }
      // The same with what stands opposite, which the one cube of the campus is too far off to know: crowns some 26 m before the wall, sky over and between them. Lit from behind for windows to the south, in the sun for those to the north
      float glTree = 1.0; // 0: no tree stands opposite (opposite.js)
      vec4 glassAt(vec3 P, vec3 V, vec3 Ng, vec3 N) {
        vec4 g = glassLook(V, Ng); if (abs(N.y) > 0.5) return g; g.a = min(1.0, g.a * 0.90 + 0.015); // clean glass sends back a tenth, square on
        g.a *= 1.0 - 0.42 * (1.0 - clamp(dot(N, uGlSun) * 2.0, 0.0, 1.0)) * (1.0 - smoothstep(0.2, 0.6, g.a)); // in the shade the eye looks past the sky in the pane at what is lit behind it
        g.rgb = mix(g.rgb, dot(g.rgb, vec3(0.2126, 0.7152, 0.0722)) * vec3(0.96, 1.0, 1.05), 0.40); // panes keep about half the colour of the sky they show (seven pages of tour.nd.edu, pane against sky)
        vec3 R = reflect(V, Ng), T = normalize(vec3(N.z, 0.0, -N.x)), H = P + R * min(26.0 / max(dot(R, N), 0.04), 170.0); float u = dot(H, T) + floor(dot(P, N) / 9.0) * 31.0, D = distance(P, cameraPosition), near = 1.0 - smoothstep(35.0, 90.0, D);
        float c = mN(vec2(u * 0.105, 3.5)), b = mN(vec2(u * 0.42, H.y * 0.42)), l = mix(0.5, mN(vec2(u, H.y) * 2.3), near), top = mix(3.0, 21.0, smoothstep(0.18, 0.72, c) * glTree) + (b - 0.5) * (2.0 + 4.0 * glTree) + (l - 0.5) * 1.6, e = 0.35 + 0.012 * D;
        float tree = (1.0 - smoothstep(top - e, top + e, H.y)) * smoothstep(-2.5, -0.5, H.y) * (1.0 - 0.7 * smoothstep(0.70, 0.86, b) * smoothstep(3.0, 7.0, H.y)), sunny = clamp(-dot(N, uGlSun) * 1.6, 0.0, 1.0);
        g.rgb = mix(g.rgb, mix(vec3(0.040, 0.050, 0.030), vec3(0.085, 0.092, 0.042), sunny * (0.25 + 0.75 * b)) * (0.55 + 0.9 * l), tree * 0.94); return g; }`;
export const glassUniforms = (sh) => { sh.uniforms.uSurr = MAS.cube; sh.uniforms.uSurrOn = MAS.on; sh.uniforms.uGlSun = MAS.sun; };

// Rooms behind the glass. uv: bays and storeys, rect: the opening inside one bay. emi = light coming out, cov = blind or curtain right behind the pane (lit by daylight)
export const ROOM_GLSL = NOISE + `
      float rmCurt = 1.0; // 1: a home with curtains, 0: panes of the plain glass, blinds only, -1: an office or classroom
      // insect screen before the lower sash: a dull grey that swallows most of the reflection
      float flyScreen(vec2 uv, vec4 rect, float seed) { return step(0.34, mH(vec2(seed, 33.0))) * step(fract(uv.y), mix(rect.y, rect.w, 0.49)); }
      void roomLook(vec2 uv, vec3 V, vec3 N, float seed, vec4 rect, float fine, out vec3 emi, out vec4 cov) {
        vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N));
        vec3 rd = vec3(dot(V, T) / uCell.x, V.y / uCell.y, max(dot(V, -N), 1e-3) / uCell.z); rd = sign(rd) * max(abs(rd), vec3(1e-4));
        vec2 cell = floor(uv) + seed; vec3 ro = vec3(fract(uv), 0.0);
        vec3 tt = (step(0.0, rd) - ro) / rd; float t = min(min(tt.x, tt.y), tt.z); vec3 hp = ro + rd * t;
        float r = mH(cell), r2 = mH(cell + 13.7), r3 = mH(cell + 29.1), r4 = mH(cell + 47.9), shd = 1.0 - clamp(dot(N, uGlSun) * 2.0, 0.0, 1.0), lit = step(mix(0.84, 0.62, shd), r), warm = step(0.45, r4);
        if (rmCurt < -0.5) warm = step(0.85, r4); // tubes in the ceiling, few desk lamps
        vec3 wall = rmCurt < -0.5 ? (r3 < 0.6 ? vec3(0.64, 0.62, 0.56) : vec3(0.60, 0.62, 0.62)) : r3 < 0.55 ? vec3(0.62, 0.58, 0.50) : r3 < 0.8 ? vec3(0.66, 0.67, 0.66) : r3 < 0.9 ? vec3(0.34, 0.42, 0.50) : vec3(0.52, 0.36, 0.26);
        vec3 col = wall; float glow = 0.0;
        if (t == tt.z) {
          float dx = hp.x - 0.5 - (r2 - 0.5) * 0.4;
          if (hp.y < 0.24 && abs(dx) < 0.22) col = vec3(0.16, 0.11, 0.07);                                           // desk
          if (rmCurt > -0.5 && hp.y > 0.38 && hp.y < 0.74 && r4 > 0.3 && abs(dx - 0.1) < 0.13) col = r2 < 0.4 ? vec3(0.05, 0.09, 0.22) : r2 < 0.7 ? vec3(0.62, 0.55, 0.40) : vec3(0.25, 0.07, 0.06);   // poster, picture
          if (r3 > 0.45 && r3 < 0.75 && hp.y < (rmCurt > -0.5 ? 0.72 : 0.26) && hp.x > 0.72) col = mix(vec3(0.20, 0.12, 0.07), vec3(0.10 + 0.4 * mH(floor(vec2(hp.x * 46.0, hp.y * 9.0)) + seed)), step(0.22, fract(hp.y * 9.0)) * fine);   // bookcase
          if (r3 < 0.3 && hp.y < 0.68 && hp.x < 0.24 && hp.x > 0.04) col = vec3(0.17, 0.10, 0.06);                     // door
          float q = length(vec2(hp.x - 0.5 - (r2 - 0.5) * 0.7, (hp.y - 0.36) * 1.2)); glow = lit * warm * (0.10 / (0.02 + q * q * 9.0)); // desk lamp on the wall
        } else if (t == tt.y) {
          if (rd.y > 0.0) { col = vec3(0.80); vec2 q = abs(fract(hp.xz * vec2(2.0, 2.0)) - 0.5); if (q.x < 0.10 && q.y < 0.34) glow = lit * (1.0 - warm) * 7.0; }
          else { col = r4 < 0.5 ? vec3(0.20, 0.13, 0.08) : vec3(0.24, 0.25, 0.27); if (r2 > 0.5 && abs(hp.x - 0.5) < 0.28 && hp.z > 0.3 && hp.z < 0.75) col = vec3(0.30, 0.10, 0.08); }
        } else if (rmCurt > -0.5 && hp.y < 0.5 && r2 > 0.6 && hp.z > 0.35 && hp.z < 0.8) col = vec3(0.20, 0.15, 0.11);               // wardrobe on the side wall
        vec3 lamp = mix(vec3(0.80, 0.92, 1.0), vec3(1.0, 0.66, 0.34), warm);
        emi = col * (vec3(0.055, 0.063, 0.070) * mix(1.35, 1.0, clamp(dot(N, uGlSun) * 2.0, 0.0, 1.0)) * (0.36 + 0.64 * exp(-hp.z * 2.6)) /* daylight thrown back from wall to wall: without it an unlit room under a half drawn blind was pure black */ + lamp * lit * (0.16 + glow) * (1.0 + 1.1 * shd) * (1.0 - 0.35 * hp.z)); // on the shaded side more people have a lamp on, and the eye has opened to it
        // what hangs in the window
        vec2 wq = clamp((ro.xy - rect.xy) / (rect.zw - rect.xy), 0.0, 1.0); float h = mH(cell + 61.3), a = 0.0; vec3 cc = vec3(0.70, 0.67, 0.60); float fold = 1.0;
        if (rmCurt < 0.5 && h > 0.76) h = h < 0.88 ? 0.5 : 0.0;
        if (h > 0.24 - 0.08 * shd && h < 0.76) { float drop = r2 < 0.22 ? 1.0 : 0.16 + 0.80 * r2 * r2, half2 = step(0.5, wq.x); if (r4 > 0.7) drop *= mix(0.55, 1.15, half2);     // shade or blind, each sash on its own
          a = step(1.0 - drop, wq.y); if (r3 > 0.5) { float sl = fract(ro.y * uCell.y * 21.0), sf = fine * (1.0 - smoothstep(0.12, 0.35, fwidth(uv.y) * uCell.y * 21.0)); fold = mix(0.86, 0.62 + 0.45 * sl, sf); a *= mix(0.94, step(0.10, sl), sf); cc = vec3(0.66, 0.65, 0.62); } }
        else if (h > 0.76 && h < 0.90 + 0.05 * shd) { float open = 0.10 + 0.34 * r2, d = min(wq.x, 1.0 - wq.x), ph = wq.x * 60.0 + sin(wq.y * 3.0 + r * 6.0) * 0.5; a = smoothstep(0.0, 0.02, open - d - 0.02 * sin(wq.y * 3.0 + r * 9.0)); fold = 0.78 + 0.22 * sin(ph) * fine;
          cc = r3 < 0.55 ? vec3(0.68, 0.64, 0.55) : r3 < 0.68 ? vec3(0.06, 0.10, 0.22) : r3 < 0.8 ? vec3(0.32, 0.30, 0.28) : r3 < 0.92 ? vec3(0.36, 0.24, 0.10) : vec3(0.10, 0.20, 0.12); }
        fold *= mix(0.42, 1.0, smoothstep(0.0, 0.20, 1.0 - wq.y)) * mix(0.70, 1.0, smoothstep(0.0, 0.14, min(wq.x, 1.0 - wq.x))); // shade of lintel and jambs
        cov = vec4(cc * fold * (0.44 + 0.86 * shd), a * 0.96); emi = mix(emi, cc * fold * lamp * lit * (0.10 + 0.10 * shd), cov.a); // shaded walls get two and a quarter times the baked light (WALLS in gi.js), what hangs behind their panes gets as much less the glass
      }`;

// Slate: the scan and its lichen are brown, the halls' roofs blue grey with green and purple slates (tour.nd.edu); most of the hue goes, the tint of each hall brings its own.
// Roof coverings: a second look at the same map far out of step hides the repeat; slopes in the shade grow lichen, copper runs dark below the seams.
export function roofSkin(mat, kind, key = '') {
  return patch(mat, 'roof' + kind + key, (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRfP, vRfN;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vRfP = (modelMatrix * vec4(transformed, 1.0)).xyz; vRfN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRfP, vRfN; float rfWet = 0.0;' + NOISE)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 n = normalize(vRfN); vec2 dn = length(n.xz) > 0.05 ? normalize(n.xz) : vec2(1.0, 0.0), w = vec2(dot(vRfP.xz, vec2(-dn.y, dn.x)), vRfP.y);
        float a = mN(vRfP.xz * 0.21) * 0.55 + mN(vRfP.xz * 0.83 + 7.0) * 0.45, run = mN(vec2(w.x * 2.9, w.y * 0.22)) * 0.6 + mN(vec2(w.x * 9.1, w.y * 0.45)) * 0.4, sh2 = smoothstep(0.0, 0.7, -n.z);
        ${kind === 'copper' ? `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.105, 0.06), smoothstep(0.52, 0.86, run) * 0.6); diffuseColor.rgb *= 0.8 + 0.4 * a; rfWet = run;`
    : kind === 'flat' ? 'diffuseColor.rgb *= 0.72 + 0.5 * a; diffuseColor.rgb *= 1.0 - 0.25 * smoothstep(0.55, 0.7, mN(vRfP.xz * 0.33 + 40.0));'
    : `${key === 'slate' || key === 'slateBand' ? 'diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(map, vMapUv, 9.0).rgb * (0.55 + 0.45 * dot(diffuseColor.rgb, vec3(1.0)) / max(dot(texture2D(map, vMapUv, 9.0).rgb, vec3(1.0)), 0.02)), 0.72);' : ''} ${kind === 'slate' ? 'diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.33)) * vec3(0.94, 1.0, 1.15), 0.8);' : ''} float cg = dot(texture2D(map, vMapUv * 0.173 + 0.37).rgb, vec3(0.333)) / max(dot(texture2D(map, vMapUv * 0.173 + 0.37, 6.0).rgb, vec3(0.333)), 0.02);
        diffuseColor.rgb *= mix(1.0, clamp(cg, 0.6, 1.5), 0.45) * (0.74 + 0.52 * a) * (1.0 - 0.22 * smoothstep(0.55, 0.9, run));
        float li = smoothstep(0.55, 0.78, mN(vRfP.xz * 1.7 + vRfP.y) * 0.6 + mN(vRfP.xz * 7.3 - vRfP.y * 3.0) * 0.4) * (0.35 + 0.65 * sh2); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.175, 0.10) + diffuseColor.rgb * 0.45, li * ${kind === 'slate' ? '0.22' : '0.55'});`} }`);
  });
}

// Shop fronts, doors and curtain walls without a room behind them: dark glass that mirrors the campus.
// A lit entrance hall behind the panes of a door (lobby() in signature/hardware.js): u metres along the wall, v metres over the floor + 100. Six metres deep, 3.3 high, side walls every 7 m;
// floor of tiles, a mat, a dado of oak, a pair of doors and a notice board on the back wall, light panels in the ceiling. All of it assumed
const LOBBY_GLSL = `
      vec3 lobbyLook(vec2 u, vec3 B, float on, vec3 V, vec3 N) { // B: width, height, depth; on: lamps lit, else only daylight
        if (dot(V, N) > 0.0) return vec3(0.0); vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N)), rd = vec3(dot(V, T), V.y, max(dot(V, -N), 1e-3)); rd = sign(rd) * max(abs(rd), vec3(1e-4));
        float W = B.x, H = B.y, D = B.z, id = floor(u.x / W); vec3 ro = vec3(u.x - id * W, clamp(u.y, 0.01, H - 0.01), 0.0), t3 = (step(0.0, rd) * vec3(W, H, D) - ro) / rd; float t = min(min(t3.x, t3.y), t3.z), px = t * 0.0022; vec3 p = ro + rd * t, c;
        float dado = H > 10.0 ? 0.0 : smoothstep(1.02 + px, 1.02 - px, p.y), light = 0.30;
        if (t == t3.y) {
          if (rd.y > 0.0) { vec2 q = abs(fract(p.xz / (vec2(2.33, 2.0) * H / 3.3)) - 0.5); float l = smoothstep(0.27, 0.25, q.x) * smoothstep(0.16, 0.14, q.y); c = mix(vec3(0.62, 0.61, 0.57), vec3(5.0, 4.6, 3.9), l * on); }
          else { vec2 q = abs(fract(p.xz / 0.61) - 0.5); c = mix(vec3(0.30, 0.255, 0.20), vec3(0.17, 0.15, 0.125), smoothstep(0.485 - px, 0.485 + px, max(q.x, q.y)) * smoothstep(0.03, 0.01, px)); if (p.z < 1.9) c = vec3(0.05, 0.05, 0.055); else light += 0.10 * smoothstep(0.5, 0.0, abs(fract(p.x / 2.33) - 0.5)); }
        } else {
          c = mix(vec3(0.60, 0.545, 0.44), vec3(0.22, 0.115, 0.05), dado); if (H > 5.0 && abs(p.y - 3.9) < 0.3) c *= 0.55; // the edge of an upper floor or gallery
          if (t == t3.z && H < 10.0) { float x = p.x - W * 0.5; vec2 d = vec2(abs(abs(x) - 0.48), p.y);
            if (abs(x) < 1.08 && p.y < 2.35) c = vec3(0.13, 0.065, 0.03); if (d.x < 0.45 && p.y < 2.2) { c = vec3(0.27, 0.13, 0.055); if (d.x < 0.27 && p.y > 1.0 && p.y < 1.95) c = vec3(0.55, 0.50, 0.40); }
            vec2 b = abs(vec2(abs(x) - 2.35, p.y - 1.72)); if (b.x < 0.62 && b.y < 0.46) { c = vec3(0.30, 0.19, 0.10); if (b.x < 0.57 && b.y < 0.41) { vec2 g = floor(vec2(x * 4.2, p.y * 3.4)); c = mix(vec3(0.38, 0.26, 0.15), 0.35 + 0.5 * vec3(mH(g + id), mH(g + 7.0 + id), mH(g + 19.0)), step(0.35, mH(g + 31.0 + id)) * step(0.12, fract(x * 4.2)) * step(0.14, fract(p.y * 3.4))); } }
          } else if (dado < 0.5 && abs(p.z - 3.2) < 0.9 && abs(p.y - 1.75) < 0.55) c = vec3(0.24, 0.27, 0.25);
          light *= 0.75 + 0.35 * smoothstep(H, 1.4, p.y); light *= 0.6 + 0.4 * smoothstep(0.0, 0.5, min(p.y, H - p.y));
        }
        return c * mix(vec3(0.86, 0.95, 1.0) * (0.22 + 0.5 * exp(-p.z * 0.4)), vec3(1.0, 0.90, 0.74), on) * light * mix(1.0, 0.62, p.z / D);
      }`;
// Tells every single pane of a builder of plain glass which window it is, so that rooms and blinds stand behind it: uv over the opening, colour = width, height, 10 + number. Doors, shop fronts and small lights stay as they are.
// big (not on phones): long bands of glass become several rooms side by side (uv.x counts them); glass more than a storey high and odd shapes over 1.5 m2 look into one hall: uv = metres along the wall and over its floor, colour = height, lamps on, -1 - number
export function furnishPanes(g, big = false) {
  const P = g.attributes.position.array, U = g.attributes.uv.array, C = g.attributes.color.array, n = P.length / 9, is = (t, ...v) => v.every((x, k) => Math.abs(U[t * 6 + k] - x) < 1e-6);
  for (let t = 0; t + 1 < n; t++) {
    if (!is(t, 0, 0, 1, 0, 1, 1) || !is(t + 1, 0, 0, 1, 1, 0, 1)) continue; const o = t * 9, q = o + 15, dx = P[o + 3] - P[o], dz = P[o + 5] - P[o + 2], w = Math.hypot(dx, dz), h = P[q + 1] - P[o + 1]; if (Math.abs(P[o + 4] - P[o + 1]) > 0.02 || Math.hypot(P[q] - P[o], P[q + 2] - P[o + 2]) > 0.02 || w < 0.35 || (w > 4.2 && !big) || h < 0.5 || h > 4.2) { t++; continue; }
    const m = w > 4.2 ? Math.round(w / 3.4) : 1;
    const id = 10 + Math.floor((((P[o] * 3.17 + P[o + 1] * 5.31 + P[o + 2] * 4.73 + 0.25) % 997) + 997) % 997) + (homeAt(P[o] + dx / 2, -P[o + 2] - dz / 2) ? 0 : 2000), put = (k) => { const x = P[k * 3] - P[o], z = P[k * 3 + 2] - P[o + 2]; U[k * 2] = (x * dx + z * dz) / (w * w) * m; U[k * 2 + 1] = (P[k * 3 + 1] - P[o + 1]) / h; C[k * 3] = w / m; C[k * 3 + 1] = h; C[k * 3 + 2] = id; };
    for (let j = t - 1; j >= 0 && C[j * 9 + 2] < 9; j--) { let on = true; for (let k = j * 3; k < j * 3 + 3; k++) { const x = P[k * 3] - P[o], z = P[k * 3 + 2] - P[o + 2], s = (x * dx + z * dz) / w, y = P[k * 3 + 1] - P[o + 1] - h; if (Math.abs(x * dz - z * dx) > 0.03 * w || s < -0.03 || s > w + 0.03 || y < -0.02 || y > w * 1.3) on = false; } if (!on) break; for (let k = 0; k < 3; k++) put(j * 3 + k); } // the pieces of an arched head, drawn just before it
    for (let k = 0; k < 6; k++) put(t * 3 + k); t++;
  }
  const side = (t) => { const o = t * 9, u = [P[o + 3] - P[o], P[o + 4] - P[o + 1], P[o + 5] - P[o + 2]], v = [P[o + 6] - P[o], P[o + 7] - P[o + 1], P[o + 8] - P[o + 2]], x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0], l = Math.hypot(x, y, z); if (l < 1e-6 || Math.abs(y) > 0.05 * l || C[o + 2] > 9 || U[t * 6 + 1] > 50 || U[t * 6] > 3500) return null; const q = Math.hypot(x, z), a = x / q, b = z / q; return [a, b, a * P[o] + b * P[o + 2], l / 2]; };
  const meet = (s, t) => { for (let i = 0; i < 9; i += 3) for (let j = 0; j < 9; j += 3) if (Math.abs(P[s * 9 + i] - P[t * 9 + j]) + Math.abs(P[s * 9 + i + 1] - P[t * 9 + j + 1]) + Math.abs(P[s * 9 + i + 2] - P[t * 9 + j + 2]) < 0.01) return true; return false; };
  if (big) for (let t = 0; t < n; t++) { const s = side(t); if (!s) continue; let e = t + 1, A = s[3], lo = 1e9, hi = -1e9; for (let q; e < n && (q = side(e)) && Math.abs(q[0] - s[0]) + Math.abs(q[1] - s[1]) + Math.abs(q[2] - s[2]) < 0.05 && meet(e - 1, e); e++) A += q[3];
    if (A > 1.5) { for (let i = t * 9 + 1; i < e * 9; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); } const N = ((Math.round(s[0] * 40) * 7 + Math.round(s[1] * 40) * 13 + Math.round(s[2])) % 97 + 97) % 97; // one wall, one hall
      if (hi - lo > 1.2) for (let k = t * 3; k < e * 3; k++) { U[k * 2] = P[k * 3] * s[1] - P[k * 3 + 2] * s[0]; U[k * 2 + 1] = P[k * 3 + 1] - lo + 0.3; C[k * 3] = Math.max(3.3, hi - lo + 0.6); C[k * 3 + 1] = N % 5 < 2 ? 1 : 0; C[k * 3 + 2] = -1 - N; } } t = e - 1; }
  return g;
}
export function plainGlass(mat, key = '', old = 0.35) {
  return patch(mat, 'plainglass' + key + old, (sh) => {
    glassUniforms(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPgP, vPgN; varying vec2 vPgU;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vPgU = uv; vPgP = (modelMatrix * vec4(transformed, 1.0)).xyz; vPgN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPgP, vPgN; varying vec2 vPgU; vec3 uCell = vec3(1.0);' + GLASS_GLSL + LOBBY_GLSL + ROOM_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 vPgV = vPgU; vec3 pgRoom = vec3(0.0); vec4 pgCov = vec4(0.0); float pgId = -1.0;
        #ifdef USE_COLOR
        if (vColor.z > 9.5) { // a window known to furnishPanes: width, height, 10 + its number
          vec3 v = normalize(vPgP - cameraPosition), n = normalize(vPgN); if (dot(v, n) > 0.0) n = -n; pgId = floor(vColor.z + 0.5) - 10.0; float pgWork = step(1500.0, pgId); pgId -= 2000.0 * pgWork; ${GeoBuilder.lite ? '' : 'float pgK = max(floor(vPgU.x - 1e-4), 0.0); vPgV.x = vPgU.x - pgK; pgId += pgK * 7.0;'} /* 2000 up: an office or classroom */ vec2 s = vColor.xy; uCell = vec3(s + vec2(1.2, 1.6), 5.5); rmCurt = -pgWork; vec4 r = vec4(vec2(0.6, 0.9), vec2(0.6, 0.9) + s) / uCell.xyxy;
          roomLook(min(mix(r.xy, r.zw, vPgV), vec2(0.995)), v, n, pgId, r, 1.0 - smoothstep(0.02, 0.07, length(fwidth(vPgU * s))), pgRoom, pgCov); diffuseColor.rgb = max(pgCov.rgb * pgCov.a, vec3(0.008));
        }${GeoBuilder.lite ? '' : ` else if (vColor.z < -0.5) { // a hall of more than a storey, a sports hall deeper and without doors in view
          float H = vColor.x; pgRoom = lobbyLook(vPgU, vec3(14.0, H, H > 10.0 ? 30.0 : 12.0), H > 10.0 ? 0.55 : vColor.y, normalize(vPgP - cameraPosition), normalize(vPgN)) * 0.8; diffuseColor.rgb = vec3(0.008);
        }`}
        #endif`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 v = normalize(vPgP - cameraPosition), n = normalize(vPgN); if (dot(v, n) > 0.0) n = -n; vec2 w = vec2(dot(vPgP.xz, vec2(n.z, -n.x)), vPgP.y), pn = floor(w * vec2(0.62, 0.36));
          if (abs(n.y) < 0.5) n = paneNormal(vPgP, n, pgId < 0.0 ? vec2(mH(pn), mH(pn + 5.3)) * 1.2 - 0.6 : winTilt(pgId) * 0.6, ${old.toFixed(2)}); vec4 gl = glassAt(vPgP, v, n, normalize(dot(v, vPgN) > 0.0 ? -vPgN : vPgN)); totalEmissiveRadiance += pgRoom * (1.0 - pgCov.a) * (1.0 - gl.a); if (vPgU.x > 3500.0) gl.rgb *= 0.38; if (vPgU.y > 50.0) totalEmissiveRadiance += lobbyLook(vPgU - vec2(0.0, 100.0), vec3(7.0, 3.3, 6.0), 1.0, v, normalize(vPgN)) * (1.0 - gl.a); totalEmissiveRadiance += gl.rgb * gl.a; }`);
  });
}
