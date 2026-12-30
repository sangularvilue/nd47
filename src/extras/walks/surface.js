// The material every walk shares: broomed concrete, clay pavers, asphalt, gravel and the ironwork set in them, drawn in the walk's own frame
// (s = run along the walk, t = offset from its centre line), so joints, broom strokes and courses always sit square to the way it goes.
import * as THREE from 'three';
import { patch } from '../../materials.js';
import { groundUniforms, WATER_GLSL } from '../../ground.js';
import { SLOTS } from './store.js';

const LAYERS = ['concrete', 'brick', 'iron'];
export async function loadSurface(renderer, dir, N) {
  const n = LAYERS.length, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d', { willReadFrequently: true }), an = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const image = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('missing ' + u)); i.src = u; });
  const stack = async (k, srgb) => {
    const im = await Promise.all(LAYERS.map((l) => image(`${dir}${l}_${k}.webp`))), px = new Uint8Array(N * N * 4 * n); im.forEach((i, l) => { g.drawImage(i, 0, 0, N, N); px.set(g.getImageData(0, 0, N, N).data, l * N * N * 4); });
    const t = new THREE.DataArrayTexture(px, N, N, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = an; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; t.needsUpdate = true; return t;
  };
  const wear = async () => { const t = new THREE.Texture(await image(dir + 'wear.webp')); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const [c, m, w] = await Promise.all([stack('c', true), stack('n', false), wear()]); return { uWC: { value: c }, uWN: { value: m }, uWW: { value: w } };
}

export function walkMaterial(tex, far, fade) { // fade: how solid each tile slot is, 0 to 1
  const mat = new THREE.MeshStandardMaterial({ roughness: 1 }), uFar = { value: far };
  return patch(mat, 'ground walks', (sh) => { // 'ground' keeps src/earlyz.js off it: slabs are metres across, and at the feet depth set per vertex would sink them into the soil
    groundUniforms(sh); Object.assign(sh.uniforms, tex, { uFar, uFade: { value: fade } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aF, aD; varying vec4 vF; varying vec3 vGP, vGNw; varying vec2 vDir, vLow; varying float vFade; uniform vec4 uFade[' + SLOTS / 4 + '];')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\n vGP = (modelMatrix * vec4(transformed, 1.0)).xyz; vGNw = normalize(mat3(modelMatrix) * objectNormal); { float sl = floor(aF.w / 16.0); vF = vec4(aF.xyz, aF.w - sl * 16.0); vFade = uFade[int(sl) / 4][int(sl) % 4]; } vDir = aD.xy; vLow = aD.zw; if (sGrow.x > 0.0) vLow = vec2(sGrow.y, 0.0);')
      // the seam between two pours is a strip eleven millimetres wide: farther off than a few steps it is kept a pixel wide, and paler by as much, or it breaks up into dashes
      .replace('#include <begin_vertex>', `#include <begin_vertex>
 vec2 sGrow = vec2(0.0); if (mod(floor(aF.w), 16.0) == 8.0) { vec3 V = cameraPosition - (modelMatrix * vec4(transformed, 1.0)).xyz; float d = length(V), px = d * 2.0 / (projectionMatrix[1][1] * 900.0); V /= d; float a = dot(V.xz, vec2(aD.x, -aD.y)), w = clamp(0.6 * px * sqrt(1.0 + a * a / max(V.y * V.y, 0.004)), 0.0055, 0.045); transformed.xz += vec2(aD.x, -aD.y) * (w - 0.0055); sGrow = vec2(1.0, 0.0055 / w); }`)
      // far terrain is drawn coarser than the grid the slabs follow: lean them towards the eye with distance
      .replace('#include <project_vertex>', '#include <project_vertex>\n { float dv = length(mvPosition.xyz); gl_Position = projectionMatrix * vec4(mvPosition.xyz * (1.0 - 0.006 * smoothstep(60.0, 200.0, dv)), 1.0); }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray;
      varying vec4 vF; varying vec3 vGP, vGNw; varying vec2 vDir, vLow; uniform sampler2DArray uGC, uGM, uWC, uWN; uniform sampler2D uGA, uGB, uGN, uWW; uniform vec4 uGBd; uniform float uFar; varying float vFade;
      vec3 gNw; float gRough, gPool = 0.0, gRim = 0.0; ${WATER_GLSL}
      #ifndef GSLIM
        #define poolW(r) ((0.50196 - (r)) * 0.16 - 0.04)
      #endif
      float h12(vec2 p) { vec3 a = fract(vec3(p.xyx) * 0.1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
      vec2 h22(vec2 p) { vec3 a = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); a += dot(a, a.yzx + 33.33); return fract((a.xx + a.yz) * a.zy); }
      // share of a pixel w wide covered by a line of half-width r at distance d
      float tent(float x) { x = clamp(x, -1.0, 1.0); return 0.5 + x - 0.5 * x * abs(x); }
      // how much of a pixel w wide a line of half width r takes, d off its middle: a tent a pixel to each side, so a sloping hairline keeps one strength from pixel to pixel and does not bead; far off it pales
      float line(float d, float r, float w) { return (tent((r - d) / w) - tent((-r - d) / w)) * mix(0.3, 1.0, min(1.0, 2.0 * r / w)); }`)
      .replace('#include <map_fragment>', `
      {
        vec2 q = vec2(vGP.x, -vGP.z), dqx = dFdx(q), dqy = dFdy(q), guv = (q - uGBd.xy) / uGBd.zw; float dist = distance(cameraPosition, vGP), foot = max(length(dqx), length(dqy));
        float s = vF.x, t = vF.y, hw = vF.z, kind = floor(vF.w + 0.001), seed = floor(fract(vF.w) * 1024.0 + 0.5) / 1024.0 * 97.0; /* exact again after interpolation, or the hashes flicker from pixel to pixel */ vec2 dx = vec2(dFdx(t), dFdx(s)), dy = vec2(dFdy(t), dFdy(s)); float ws = max(length(vec2(dx.y, dy.y)), 1e-4), rise = 0.0;
        // the riser of a settled panel, millimetres high: from a few steps off a pixel hits it or misses it. There it takes the look of the joint at its foot
        if (vLow.y < -0.5) { vec3 V = normalize(cameraPosition - vGP); float px = length(vec2(dFdx(vGP.y), dFdy(vGP.y))), a = dot(V.xz, vec2(vDir.x, -vDir.y)); rise = smoothstep(0.0010, 0.0028, px); ws = mix(ws, px * sqrt(1.0 + a * a / max(V.y * V.y, 0.004)), rise); foot = max(foot, ws * rise); }
        vec2 low = vLow.y < -0.5 ? vec2(vLow.x * (1.0 - rise), 0.0) : vec2(vLow.x * mix(1.0, 0.3, smoothstep(0.0025, 0.008, foot)), vLow.y); float wt = max(length(vec2(dx.x, dy.x)), 1e-4);
        vec4 A = textureLod(uGA, guv, 0.0), B = texture2D(uGB, guv); float sW = (0.5 - A.r) * 4.0, sR = (0.5 - A.g) * 4.0, sP = (0.5 - A.b) * 4.0;
        if (kind < 3.5) {
          if (sR < 0.0) discard; // roads and squares are other hands' work
          if (kind == 1.0 ? sP > 0.0 : (sP < 0.0 || sW > (hw < 0.0 && hw > -40.0 ? 0.0 : 0.10))) discard;
        }
        bool grid = kind == 10.0; if (grid) { if (sW > 0.10) discard; kind = 0.0; } float solid = min(vFade, (1.0 - dist / uFar) / 0.20); if (solid < 1.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= solid) discard;
        bool plan = hw < 0.0; hw = abs(hw); bool whole = hw > 40.0 && hw < 60.0; if (whole) hw -= 50.0; // a corner piece, or a last panel: no joint down its middle
        float nr = 1.0 - smoothstep(16.0, 45.0, dist), mid = 1.0 - smoothstep(45.0, 110.0, dist);
        vec4 n1 = texture2D(uGN, q / 173.0), n2 = texture2D(uGN, q / 23.0), n3 = texture2D(uGN, q / 4.1), n4 = texture2D(uGN, q / 0.9), n5 = texture2D(uGN, q / 0.17);
        // depth inside the outline: exact across the walk, from the map where walks join
        float edM = -sW, ed = plan ? edM : edM > 0.32 ? edM : max(0.0, max(hw - abs(t), edM - 0.06)); if (kind == 1.0) ed = -sP; else if (plan && vF.z < -40.0) ed = max(edM + 0.10, 0.03); // a corner piece: the 1 m map knows its rim only roughly
        else if (!plan && ed < 0.4) { vec2 o = (q + vec2(-vDir.y, vDir.x) * sign(t) * (max(hw - abs(t), 0.0) + 0.25) - uGBd.xy) / uGBd.zw; ed = max(ed, 0.4 * smoothstep(-0.16, -0.06, (textureLod(uGA, o, 0.0).r - 0.5) * 4.0)); } // no lawn's edge where another walk goes on
        if (sR < 0.6) ed = max(ed, 0.3);
        vec2 T = vec2(-vDir.y, vDir.x), S = vDir, sl = vec2(0.0); vec3 k = vec3(0.3), c, n; float ro = 0.9, occ = 1.0;
        float damp0 = 1.0; vec4 W1 = texture2D(uWW, vec2(t + seed * 1.7, s) / 8.0);
        if (kind == 0.0) {
          float sp = grid ? hw : clamp(hw > 1.45 ? hw : 2.0 * hw, 1.5, 2.4) /* PITCH in joints.js */, u = s / sp, id = floor(u + 0.5), jd = plan && whole ? 9.0 : abs(u - id) * sp, pn = floor(u); jd *= 1.0 - rise; // nearest joint, panel number
          float side = 0.0, cj = 9.0; if (!plan && !whole && hw > 1.45) { cj = abs(t); side = step(0.0, t); } if (grid) { side = floor(t / sp + 0.5); cj = abs(t - side * sp); side = floor(t / sp); }
          float ex = step(4.5, mod(id + floor(seed), 6.0)); // every sixth joint is an isolation joint with a fibre strip
          vec2 pid = vec2(pn + side * 57.0, seed); float h1 = h12(pid), h2 = h12(pid + 11.3); vec2 of = h22(pid + 3.1);
          float jn = min(jd, cj), near = 1.0 - smoothstep(1.6, 5.5, dist), band = nr * (1.0 - smoothstep(0.050, 0.060, min(jn, ed + 0.008) + (n4.r - 0.5) * 0.008)); // edging tool: a smooth margin along joints and edges
          // the slab itself: cured, weathered paste; every panel shows its own piece of the scan, turned at random
          float turn = step(0.5, of.x); vec2 mu = mix(vec2(t, s), vec2(-s, t), turn) / 2.3 + of * 7.0, mx = mix(dx, vec2(-dx.y, dx.x), turn) / 2.3, my = mix(dy, vec2(-dy.y, dy.x), turn) / 2.3; c = textureGrad(uGC, vec3(mu, 2.0), mx, my).rgb * 5.0; n = textureGrad(uGM, vec3(mu, 2.0), mx, my).rgb; n.xy = (n.xy * 2.0 - 1.0) * 0.55;
          float cl2 = dot(c, vec3(0.333)); k = mix(vec3(1.0), mix(vec3(cl2), c, 0.6), 0.85) * vec3(0.455, 0.412, 0.345); if (grid && abs(hw - 1.25) < 0.01) k *= vec3(0.93, 1.01, 0.96); // pale, and warm in the sun, as the aerial and the quad itself show it
          if (near > 0.01) { vec2 uv = vec2(t, s) / 0.42 + of; vec3 bc = textureGrad(uWC, vec3(uv, 0.0), dx / 0.42, dy / 0.42).rgb * 5.0, bn = textureGrad(uWN, vec3(uv, 0.0), dx / 0.42, dy / 0.42).rgb; float bk = near * mix(1.0, 0.12, band); k *= mix(vec3(1.0), bc, 0.18 * bk); n.xy += (bn.xy * 2.0 - 1.0) * 0.32 * bk; } // the broom: strokes a couple of millimetres apart, gone a few steps away
          float fresh = step(0.955, h2), dark = step(0.90, h12(pid + 23.7)); // a panel replaced in the last few years; one from another mix
          k *= 1.0 + 0.30 * (h1 - 0.5) + 0.12 * (n2.r - 0.5) + 0.05 * band; if (grid) k *= 1.0 + 0.16 * (h12(floor(vec2(t, s) / (sp * vec2(3.0, 4.0))) + seed) - 0.5); /* a square is poured in strips, each from its own lorry */ k *= mix(vec3(1.0), vec3(1.05, 0.985, 0.90), h12(pid + 7.7)); k = mix(k, vec3(0.52, 0.480, 0.410) * mix(1.0, cl2, 0.5), fresh * 0.75); k *= 1.0 - 0.13 * dark;
          // rain films: grey, hard-edged, the last one's tide line a shade darker
          float film = n3.r * 0.55 + n2.b * 0.25 + n4.b * 0.20, tide = (1.0 - smoothstep(0.0, 0.010 + foot * 0.5, abs(film - 0.56))) * mid; k *= 1.0 - 0.055 * smoothstep(0.55, 0.57, film) - 0.06 * tide;
          // joints weep: damp and lime creep out of them by uneven lengths
          float along = cj < jd ? s : t, wp = texture2D(uGN, vec2(along / 1.1, (id + seed) * 0.137)).r * 0.6 + texture2D(uGN, vec2(along / 0.23, (id + seed) * 0.31)).g * 0.4, chip = smoothstep(0.60, 0.74, texture2D(uGN, vec2(along / 0.21, (id + seed) * 0.37)).b * 0.6 + n5.g * 0.4) * nr, reach = 0.007 + 0.10 * pow(clamp(wp - 0.42, 0.0, 1.0), 1.6), weep = 1.0 - smoothstep(reach * 0.75, reach + 0.006 + foot, jn); k *= mix(vec3(1.0), vec3(0.80, 0.78, 0.745), weep * mid * (1.0 - 0.7 * fresh));
          // tooled joints: a rounded groove 6 to 10 mm wide, a little more for the fibre strips; silt and moss in them
          float wv0 = (0.62 + 0.70 * wp) * (1.0 + 0.5 * chip), wd = mix(0.0052, 0.0074, ex) * wv0, jl = line(jd, wd, ws), cl = line(cj, 0.0052 * wv0, wt), silt = n4.g * 0.6 + n3.b * 0.5; vec3 fill = mix(vec3(0.100, 0.085, 0.066), mix(vec3(0.150, 0.123, 0.087), vec3(0.055, 0.075, 0.022), smoothstep(0.55, 0.75, n3.r)), smoothstep(0.45, 0.75, silt) * 0.45); fill = mix(fill, vec3(0.200, 0.168, 0.122) * (0.7 + 0.6 * n5.g), smoothstep(0.32, 0.60, wp) * 0.85); // long stretches silted up level, never one black line
          float shp = nr * (1.0 - smoothstep(0.0015, 0.0045, max(ws, cj < jd ? wt : ws))), su = (u - id) * sp, tuft = ex * smoothstep(0.60, 0.72, n3.r * 0.6 + n4.g * 0.4) * nr; jl = max(jl, tuft * line(jd, 0.006 + 0.016 * n5.r, ws)); fill = mix(fill, vec3(0.055, 0.082, 0.022) * (0.6 + n5.g), tuft);
          sl += S * sign(su) * smoothstep(0.019, 0.007, jd) * smoothstep(0.0, 0.004, jd) * -0.7 * shp; if (cj < 0.02) sl += T * sign(grid ? fract(t / sp + 0.5) - 0.5 : t) * smoothstep(0.019, 0.007, cj) * -0.8 * shp;
          float seam = max(jl, cl); 
          // panels settle a little: one side of some joints stands proud and shades the other
          float lip = (h12(vec2(id, seed + 5.0)) - 0.5) * 2.0; sl += (S * (h1 - 0.5) + T * (h2 - 0.5)) * 0.060; k *= 1.0 - 0.45 * smoothstep(0.55, 1.0, abs(lip)) * smoothstep(0.012, 0.004, jd) * step(0.0, su * lip) * shp;
          // cracks run out at the next joint
          vec2 cu = vec2(t, s) + of * 8.0; float crk = 0.0; if (h2 > 0.72 && fresh < 0.5 && mid > 0.0) { vec2 e = vec2(0.004, 0.0); float c0 = textureGrad(uWW, cu / 8.0, dx / 8.0, dy / 8.0).r; crk = smoothstep(0.10, 0.55, c0) * mid; sl += (T * (c0 - textureGrad(uWW, (cu + e) / 8.0, dx / 8.0, dy / 8.0).r) + S * (c0 - textureGrad(uWW, (cu + e.yx) / 8.0, dx / 8.0, dy / 8.0).r)) * -0.6 * shp; }
          k = mix(k, fill, max(seam * mix(0.94, 0.70, smoothstep(0.40, 0.70, wp)), crk * 0.72)); occ *= 1.0 - 0.25 * seam;
          // pitting where salt has lifted the skin
          float spall = smoothstep(0.62, 0.80, n2.g * 0.35 + n3.b * 0.35 + n5.b * 0.30) * step(0.5, h2) * nr; if (spall > 0.01) { vec3 a = textureGrad(uGC, vec3(q / 0.55, 6.0), dqx / 0.55, dqy / 0.55).rgb * 5.0; k = mix(k, a * vec3(0.21, 0.18, 0.14), spall * 0.55); n.xy += (textureGrad(uGM, vec3(q / 0.55, 6.0), dqx / 0.55, dqy / 0.55).rg * 2.0 - 1.0) * spall * 0.4; }
          sl += (T * n.x - S * n.y) * 0.8; ro = mix(0.90, n.z, 0.4) - 0.05 * band;
        } else if (kind == 1.0) {
          const float M = 1.35; float w = 0.0; 
          float bnd = plan ? 0.0 : 0.0, curb = clamp((0.16 - ed) / max(foot, 0.004) + 0.5, 0.0, 1.0); // a flush concrete band holds the edge
          vec2 uv = vec2(t, s) / M, bl = floor(uv + 0.5 * n1.rg); c = textureGrad(uWC, vec3(uv, 1.0), dx / M, dy / M).rgb * 5.0; n = textureGrad(uWN, vec3(uv, 1.0), dx / M, dy / M).rgb; n.xy = n.xy * 2.0 - 1.0;
          vec3 c2 = textureGrad(uWC, vec3(uv * vec2(-1.0, 1.0) + vec2(0.31, 0.4 + 0.0), 1.0), dx / M, dy / M).rgb * 5.0; // the turned copy lends its colours only
          k = c * mix(vec3(1.0), clamp(c2 / max(dot(c2, vec3(0.333)), 0.05), 0.6, 1.5), 0.45) * vec3(0.265, 0.178, 0.122) * (0.86 + 0.30 * n2.r);
          k = mix(k, k * vec3(0.72, 0.70, 0.66), smoothstep(0.55, 0.95, n2.b * 0.5 + n3.r * 0.5)); k = mix(k, vec3(dot(k, vec3(0.333))) * vec3(1.25, 1.16, 1.0), smoothstep(0.62, 0.9, n3.g * 0.6 + n2.a * 0.4) * 0.35); // salts
          float jt = 1.0 - smoothstep(0.35, 0.75, dot(c, vec3(0.333))); k = mix(k, vec3(0.040, 0.056, 0.017), jt * smoothstep(0.60, 0.75, n3.b * 0.5 + n2.g * 0.5) * 0.7);
          // the bed gives: broad dips that catch the light
          vec2 e = vec2(0.03, 0.0); sl += vec2(n3.g - texture2D(uGN, q / 4.1 + e).g, n3.g - texture2D(uGN, q / 4.1 + e.yx).g) * 0.10 * mid; sl += (T * n.x - S * n.y) * 0.8; ro = mix(0.9, n.z, 0.45);
          if (curb > 0.0) { vec3 kc = vec3(0.37, 0.325, 0.255) * (0.85 + 0.3 * n3.r) * mix(1.0, n5.a + 0.5, 0.15 * nr); kc *= 1.0 - 0.7 * line(abs(ed - 0.155), 0.005, max(foot, 0.002)); k = mix(k, kc, curb); sl *= 1.0 - curb; ro = mix(ro, 0.9, curb); }
        } else if (kind == 2.0) {
          c = textureGrad(uGC, vec3(q / 1.15, 3.0), dqx / 1.15, dqy / 1.15).rgb * 5.0; n = textureGrad(uGM, vec3(q / 1.15, 3.0), dqx / 1.15, dqy / 1.15).rgb; n.xy = n.xy * 2.0 - 1.0; k = c * mix(vec3(0.092, 0.088, 0.082), vec3(0.135, 0.128, 0.117), n1.r * 0.5 + n2.r * 0.5);
          float crk = smoothstep(0.10, 0.5, W1.r) * mid * smoothstep(0.35, 0.5, n2.g); k = mix(k, vec3(0.030, 0.027, 0.022), crk * 0.85); k = mix(k, k * vec3(0.95, 0.82, 0.62), smoothstep(0.5, 0.0, ed + (n3.r - 0.5) * 0.3) * 0.7); sl += n.xy * 0.7; ro = 0.9;
        } else if (kind == 3.0) {
          c = textureGrad(uGC, vec3(q / 0.62, 6.0), dqx / 0.62, dqy / 0.62).rgb * 5.0; n = textureGrad(uGM, vec3(q / 0.62, 6.0), dqx / 0.62, dqy / 0.62).rgb; n.xy = n.xy * 2.0 - 1.0; vec3 so = textureGrad(uGC, vec3(q / 1.3, 5.0), dqx / 1.3, dqy / 1.3).rgb * 5.0; float fines = smoothstep(0.30, 0.75, n3.g * 0.5 + n4.b * 0.5 + 0.12 * smoothstep(0.7, 0.1, abs(abs(t) - 0.5)));
          k = mix(c * vec3(0.230, 0.200, 0.158), so * vec3(0.205, 0.165, 0.115), fines * 0.8); k = mix(k, so * vec3(0.10, 0.082, 0.045), smoothstep(0.45, 0.0, ed + (n3.r - 0.5) * 0.5)); sl += n.xy * mix(0.9, 0.35, fines); ro = 0.95;
        } else if (kind == 9.0 || kind == 11.0) { // concrete pavers in running bond: three colours mixed on the Basilica's plaza, one dark one along the west walk
          bool dk = kind == 11.0; vec2 M = dk ? vec2(0.235, 0.100) : vec2(0.254, 0.127), st = vec2(s, t), dA = abs(dx.x) + abs(dx.y) > abs(dy.x) + abs(dy.y) ? dx.yx : dy.yx; k = vec3(0.0); vec2 id, f;
          for (int i = 0; i < 5; i++) { // a pixel far off takes in several units: look at five places along it
            vec2 g = (st + dA * (float(i) - 2.0) * 0.22) / M; g.x += 0.5 * mod(floor(g.y), 2.0); vec2 j = floor(g); if (i == 2) { id = j; f = g - j; } float h = h12(j + seed), v = h12(j * 1.7 + 31.3 + seed);
            vec3 one = dk ? mix(vec3(0.153, 0.116, 0.096), vec3(0.227, 0.176, 0.147), v) : h < 0.25 ? mix(vec3(0.222, 0.166, 0.137), vec3(0.292, 0.221, 0.184), v) : h < 0.50 ? mix(vec3(0.310, 0.232, 0.152), vec3(0.395, 0.298, 0.200), v) : mix(vec3(0.480, 0.393, 0.268), vec3(0.580, 0.482, 0.340), v); k += one * 0.2; }
          vec2 e = min(f, 1.0 - f) * M, sg = sign(0.5 - f), h = h22(id + seed); float near = 1.0 - smoothstep(4.0, 14.0, dist), shp = nr * (1.0 - smoothstep(0.004, 0.012, ws));
          vec2 mu = (vec2(t, s) + h * 5.0) / 0.80; c = textureGrad(uGC, vec3(mu, 2.0), dx / 0.80, dy / 0.80).rgb * 5.0; n = textureGrad(uGM, vec3(mu, 2.0), dx / 0.80, dy / 0.80).rgb; n.xy = n.xy * 2.0 - 1.0; float cl2 = dot(c, vec3(0.333)); k *= mix(1.0, cl2, 0.75) * (0.90 + 0.22 * n5.g * near + 0.12 * n4.r) * (0.90 + 0.20 * n2.r);
          k = mix(k, vec3(dot(k, vec3(0.333))) * vec3(1.35, 1.27, 1.12), smoothstep(0.55, 0.85, n3.g * 0.6 + n2.a * 0.4) * (dk ? 0.12 : 0.22)); // lime bloom
          float jt = max(line(e.x, 0.0024, ws), line(e.y, 0.0024, wt)); vec3 sand = mix(vec3(0.085, 0.066, 0.045), vec3(0.185, 0.148, 0.100), smoothstep(0.35, 0.7, n4.g * 0.6 + n3.b * 0.4)); if (dk) sand *= 0.6;
          k *= 1.0 - 0.30 * (1.0 - smoothstep(0.002, 0.008, min(e.x, e.y))) * shp; k = mix(k, sand, jt * 0.92); occ *= 1.0 - 0.25 * jt;
          sl += (S * (h.x - 0.5) + T * (h.y - 0.5)) * 0.055 * mid; sl -= (S * sg.x * smoothstep(0.0075, 0.0030, e.x) + T * sg.y * smoothstep(0.0075, 0.0030, e.y)) * 0.55 * shp; // laid by hand, edges eased
          vec2 dip = vec2(0.03, 0.0); sl += vec2(n3.g - texture2D(uGN, q / 4.1 + dip).g, n3.g - texture2D(uGN, q / 4.1 + dip.yx).g) * 0.08 * mid; sl += (T * n.x - S * n.y) * 0.45; ro = mix(0.88, n.z, 0.4);
        } else if (kind == 12.0 || kind == 13.0) { // the quad's walks: tan pavers in square herringbone; their dark border, a stretcher and a soldier course
          const float U = 0.1035; bool dk = kind == 13.0; vec2 st = vec2(s, t) / U, id, f, M; // f: place in the paver, M: its size, both in units
          if (dk) { float r = hw > 3.2 ? 3.0 - st.y : st.y; bool flat1 = r < 1.0; M = flat1 ? vec2(2.0, 1.0) : vec2(1.0, 2.0); vec2 g = vec2(st.x + (flat1 ? 0.5 : 0.0), flat1 ? r : r - 1.0) / M; id = vec2(floor(g.x), flat1 ? 3.0 : 7.0); f = vec2(fract(g.x), clamp(g.y, 0.0, 1.0)) * M; if (hw > 3.2) f.y = M.y - f.y; }
          else { vec2 i = floor(st), u = st - i; float m = mod(i.x - i.y, 4.0); if (m < 1.5) { float a = step(0.5, m); id = i - vec2(a, 0.0); f = u + vec2(a, 0.0); M = vec2(2.0, 1.0); } else { float a = step(m, 2.5); id = i - vec2(0.0, a) + 517.0; f = u + vec2(0.0, a); M = vec2(1.0, 2.0); } }
          vec2 e = min(f, M - f) * U, sg = sign(M * 0.5 - f), h = h22(id + seed); float v = h12(id * 1.7 + 31.3 + seed), v2 = h12(id + 5.9 + seed), far = max(ws, wt), one = 1.0 - smoothstep(0.035, 0.11, far), shp = nr * (1.0 - smoothstep(0.003, 0.010, far)), near = 1.0 - smoothstep(4.0, 14.0, dist);
          vec2 mu = (vec2(t, s) + h * 5.0) / 0.80; c = textureGrad(uGC, vec3(mu, 2.0), dx / 0.80, dy / 0.80).rgb * 5.0; n = textureGrad(uGM, vec3(mu, 2.0), dx / 0.80, dy / 0.80).rgb; n.xy = n.xy * 2.0 - 1.0; float cl2 = dot(c, vec3(0.333));
          k = dk ? mix(vec3(0.190, 0.146, 0.121), mix(vec3(0.153, 0.116, 0.096), vec3(0.227, 0.176, 0.147), v), one) : mix(vec3(0.522, 0.424, 0.284), mix(vec3(0.455, 0.363, 0.235), vec3(0.578, 0.479, 0.330), v), one);
          if (!dk) k = mix(k, vec3(0.500, 0.352, 0.232), one * 0.75 * smoothstep(0.86, 0.96, v2)); // here and there one the kiln left pinker
          k *= mix(1.0, cl2, 0.75) * (0.89 + 0.22 * mix(0.5, n5.g, near) + 0.10 * (n4.r - 0.5)) * (0.92 + 0.16 * n2.r); if (near > 0.0) k *= 1.0 - (dk ? 0.12 : 0.30) * near * smoothstep(0.66, 0.80, n5.b * 0.6 + n5.r * 0.4); // iron specks in the clay
          k = mix(k, vec3(dot(k, vec3(0.333))) * vec3(1.20, 1.14, 1.04), smoothstep(0.55, 0.85, n3.g * 0.6 + n2.a * 0.4) * (dk ? 0.10 : 0.18)); // lime bloom
          const float JW = 0.0022; float jt = mix(max(line(e.x, JW, dk ? ws : far), line(e.y, JW, dk ? wt : far)), 0.055, smoothstep(0.045, 0.10, far)); // close to: every joint; far off: the shade they add up to
          vec3 sand = mix(vec3(0.080, 0.064, 0.046), vec3(0.190, 0.155, 0.110), smoothstep(0.35, 0.7, n4.g * 0.6 + n3.b * 0.4)); if (dk) sand *= 0.55;
          k *= 1.0 - 0.28 * (1.0 - smoothstep(0.002, 0.008, min(e.x, e.y))) * shp; k = mix(k, sand, jt * 0.90); occ *= 1.0 - 0.25 * jt;
          sl += (S * (h.x - 0.5) + T * (h.y - 0.5)) * 0.050 * mid * one; sl -= (S * sg.x * smoothstep(0.0070, 0.0028, e.x) + T * sg.y * smoothstep(0.0070, 0.0028, e.y)) * 0.50 * shp;
          vec2 dip = vec2(0.03, 0.0); sl += vec2(n3.g - texture2D(uGN, q / 4.1 + dip).g, n3.g - texture2D(uGN, q / 4.1 + dip.yx).g) * 0.08 * mid; sl += (T * n.x - S * n.y) * 0.45; ro = mix(0.88, n.z, 0.4);
        } else if (kind == 8.0) { k = mix(vec3(0.045, 0.038, 0.030), vec3(0.15, 0.122, 0.085), smoothstep(0.5, 0.8, n4.g * 0.6 + n3.b * 0.4) * 0.5); k = mix(vec3(0.31, 0.28, 0.235) * (0.93 + 0.14 * n1.g) * (0.90 + 0.20 * n3.r), k, vLow.x); ro = 0.95;
        } else { // ironwork: one quarter of the sheet each
          float cell = kind - 4.0; vec2 ij = vec2(mod(cell, 2.0), floor(cell / 2.0)), uv = (ij + vec2(t, s) * 0.984 + 0.008) * 0.5; c = textureGrad(uWC, vec3(uv, 2.0), dx * 0.5, dy * 0.5).rgb; n = textureGrad(uWN, vec3(uv, 2.0), dx * 0.5, dy * 0.5).rgb; n.xy = n.xy * 2.0 - 1.0; k = c * (0.85 + 0.3 * n3.g); sl += T * n.x - S * n.y; ro = n.z; ed = 1.0;
        }
        // pale slabs and pavers after some years outdoors: in the sun two thirds of white, as photographs have them, and what is darker or lighter in them shows
        if (kind == 0.0 || kind == 9.0 || kind == 12.0) { float u = dot(k, vec3(0.2126, 0.7152, 0.0722)) / 0.38; k *= 0.63 * pow(clamp(u, 0.05, 1.8), 0.55) * (0.90 + 0.20 * n3.r) * (0.93 + 0.14 * n1.g); }
        if (kind < 3.5 || kind > 8.5) {
          // what October and a few thousand feet leave behind: tannin prints of leaves, gum, soil washed over the edge
          float trees = smoothstep(0.42, 0.72, n1.b * 0.35 + n2.a * 0.65); vec2 wv = vec2(t * 0.97 + s * 0.22, s * 0.97 - t * 0.22) + seed; float tan1 = texture2D(uWW, wv / 5.1).g * mid; k *= mix(vec3(1.0), vec3(0.62, 0.50, 0.36), tan1 * (0.25 + 0.65 * trees) * (kind == 0.0 ? 0.65 : 0.5));
          if (kind < 2.5) { float gum = W1.b * nr * smoothstep(0.3, 0.6, n2.r); k = mix(k, kind == 2.0 ? vec3(0.16) : vec3(0.060, 0.055, 0.050), gum * 0.72); sl *= 1.0 - gum * 0.6; }
          // soil washed over the edge in tongues, each with a firm outline, and crumbs of it along the arris
          float tg = texture2D(uGN, vec2(s / 1.7 + seed, t / 9.0)).g * 0.55 + texture2D(uGN, vec2(s / 0.31, t / 3.0)).r * 0.45, wsh = 1.0 - smoothstep(-0.006, 0.006 + foot, ed - 0.30 * max(0.0, tg - 0.42)), grain = smoothstep(0.35, 0.65, n5.r * 0.6 + n4.b * 0.4); if (kind > 0.5) wsh *= 0.6;
          k = mix(k, vec3(0.150, 0.118, 0.080) * (0.75 + 0.5 * n5.g), wsh * mid * (0.30 + 0.45 * grain)); float crumb = smoothstep(0.045, 0.0, ed + (n5.r - 0.5) * 0.05 + (n4.g - 0.5) * 0.07) * nr; k = mix(k, vec3(0.092, 0.068, 0.043) * (0.6 + 0.8 * n5.g), crumb * 0.8); ro = mix(ro, 0.97, max(crumb, wsh * 0.7));
          k *= 1.0 - 0.55 * smoothstep(-0.001, -0.02, hw - abs(t)) * (plan || kind == 1.0 ? 0.0 : 0.5); k = mix(k, vec3(0.118, 0.092, 0.058) * (0.75 + 0.7 * n5.g), smoothstep(0.35, 0.9, low.x)); k *= 1.0 - 0.22 * smoothstep(0.45, 1.0, low.x) * (1.0 - smoothstep(0.0, 0.16, low.y)); /* the contact line */ ro = mix(ro, 1.0, low.x); if (low.y > 0.25 + 1.1 * (n4.g * 0.5 + n5.b * 0.5)) discard; sl *= 1.0 - low.x; damp0 = 1.0 - low.x;
        }
        // this morning's shower: same puddles as the ground around
        float lw = B.a * 0.72 + (n2.r - 0.5) * 0.55 + (n3.g - 0.5) * 0.16, pud = smoothstep(0.80, 0.86, lw), damp = smoothstep(0.52, 0.80, lw); float in0 = smoothstep(0.1, 0.8, kind == 1.0 ? -sP : -sW); if (kind > 3.5 && kind < 8.5) in0 = 0.0; in0 *= damp0; pud *= in0; damp *= in0; if (kind == 3.0) pud *= 0.3;
        #ifdef GSLIM
        k *= 1.0 - (kind == 0.0 ? 0.26 : 0.42) * damp - 0.22 * pud; ro = mix(ro, 0.42, damp * 0.6); ro = mix(ro, 0.035, pud); sl *= 1.0 - 0.985 * pud; const float level = 0.0;
        #else
        float w = poolW(B.r) + (n3.g - 0.5) * 0.009 + (n4.r - 0.5) * 0.004, level; gRim = smoothstep(-0.010, -0.002, w) * in0; gRim = max(gRim, damp); w -= (dot(c, vec3(0.333)) - 1.0) * 0.004;
        pud = poolW(B.r) < -0.032 || kind == 3.0 ? 0.0 : clamp(w / max(fwidth(w), 0.0007) + 0.5, 0.0, 1.0) * in0; gPool = level = pud;
        k *= mix(1.0 - max((kind == 0.0 ? 0.26 : 0.42) * damp, 0.24 * gRim), 0.45, pud); ro = mix(mix(ro, mix(0.42, 0.70, gRim), max(damp * 0.6, gRim)), 0.03, step(0.5, pud)); sl *= 1.0 - pud;
        #endif
        diffuseColor.rgb = k * occ; gRough = ro; gNw = normalize(normalize(mix(vGNw, vec3(0.0, 1.0, 0.0), max(rise, level))) + vec3(sl.x, 0.0, -sl.y) * (1.0 - 0.6 * smoothstep(40.0, 200.0, dist)));
      }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gRough, 0.03, 1.0);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n #ifndef GSLIM\n material.specularColor = mix(material.specularColor, vec3(0.02), max(gPool, gRim)); { float r = 1.0 - 0.75 * gRim * (1.0 - gPool); material.specularColor *= r; material.specularF90 *= r; } /* damp, not wet: darker, with no glare against the sun */\n #endif')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n #ifndef GSLIM\n if (gPool > 0.0) { vec4 b = waterSees(vGP, uGB, uGN, uGBd); vec3 s = reflectedLight.indirectSpecular; s = mix(s, dot(s, vec3(0.25, 0.60, 0.15)) * vec3(0.96, 1.0, 1.05), 0.92) * mix(1.0, 1.5, smoothstep(0.30, 0.08, normalize(cameraPosition - vGP).y)); /* the lowest sky is the brightest, and the film curve washes the blue out of the bright sky, not out of its fainter image: done here, so that both match */ reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, mix(s, waterF(vGP) * b.rgb, b.a), gPool); }\n #endif')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize((viewMatrix * vec4(gNw, 0.0)).xyz);');
  });
}
