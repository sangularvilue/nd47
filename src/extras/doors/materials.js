// Materials for entrances and windows, and the photographed rooms behind the glass.
import { small } from '../../small.js';
import * as THREE from 'three';
import { patch } from '../../materials.js';
import { GLASS_GLSL, glassUniforms } from '../../masonry.js';

export const ROOMS = ['dorm', 'suite', 'seminar room', 'office', 'stair hall', 'entrance hall', 'lobby', 'lounge'];
const load = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
const HERE = new URL('../../../assets/doors/', import.meta.url).href;

let cache = null;
// { rooms: DataArrayTexture (8 layers, 180 x 120 degrees, tone c/(1+c)), stone, oak, oakN }
export function loadDoorTextures(renderer, lite) {
  return cache || (cache = (async () => {
    const dir = HERE + (small(lite) ? '512/' : ''), aniso = lite ? 2 : 8, imgs = await Promise.all([...ROOMS.map((_, i) => `room_${i}`), 'stone', 'oak', 'oak_n'].map((n) => load(dir + n + '.webp')));
    const w = imgs[0].width, h = imgs[0].height, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d', { willReadFrequently: true }), buf = new Uint8Array(w * h * 4 * ROOMS.length);
    ROOMS.forEach((_, i) => { cx.drawImage(imgs[i], 0, 0); buf.set(cx.getImageData(0, 0, w, h).data, i * w * h * 4); });
    const rooms = new THREE.DataArrayTexture(buf, w, h, ROOMS.length); rooms.format = THREE.RGBAFormat; rooms.colorSpace = THREE.SRGBColorSpace; rooms.generateMipmaps = true; rooms.minFilter = THREE.LinearMipmapLinearFilter; rooms.magFilter = THREE.LinearFilter; rooms.anisotropy = lite ? 1 : 4; rooms.needsUpdate = true;
    rooms.onUpdate = () => { rooms.image.data = null; rooms.onUpdate = null; }; // the copy in main memory is not needed again
    const tx = (img, srgb) => { const t = new THREE.Texture(img); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
    return { rooms, stone: tx(imgs[8]), oak: tx(imgs[9], true), oakN: tx(imgs[10]) };
  })());
}

// A photographed interior wrapped onto the walls of a box, seen through the pane from any angle.
// p: point on the glass in metres from the middle of the room at floor level; v: view ray in the same frame (x right seen from outside, y up, z INTO the room);
// box: width, height, depth; layer: 0..7, see ROOMS. Returns linear light, 0.3 is a mid-grey wall. Needs: uniform highp sampler2DArray uRooms;
export const ROOM_PHOTO_GLSL = `
  vec3 roomPhoto(vec3 p, vec3 v, vec3 box, float layer) {
    v = sign(v) * max(abs(v), vec3(1e-4)); vec3 lo = vec3(-0.5 * box.x, 0.0, 0.0), hi = vec3(0.5 * box.x, box.y, box.z), t = (mix(lo, hi, step(0.0, v)) - p) / v;
    float k = min(t.x, min(t.y, t.z)); vec3 h = p + v * max(k, 0.0), d = h - vec3(0.0, box.y * 0.47, -0.45);
    vec2 uv = vec2(0.5 + atan(d.x, d.z) / 3.14159265, 0.5 - atan(d.y, length(d.xz)) / 2.0943951);
    vec3 c = texture(uRooms, vec3(clamp(uv, 0.002, 0.998), layer)).rgb; return c / (1.004 - c); }`;

const VARY = 'varying vec3 vDP, vDL, vDN; varying vec4 vDE; varying float vDS;';
const vertex = (sh, extra = '') => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aExt; ' + VARY + extra).replace('#include <fog_vertex>', `#include <fog_vertex>
    { mat4 dm = modelMatrix; vDS = 0.0;
    #ifdef USE_INSTANCING
      dm = modelMatrix * instanceMatrix; vDS = fract(dot(instanceMatrix[3].xz, vec2(0.173, 0.291)));
    #endif
      vDP = (dm * vec4(transformed, 1.0)).xyz; vDL = transformed; vDN = normalize(mat3(dm) * normal); vDE = aExt; }`);
};
const HASH = 'float dH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }\nfloat dN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(dH(i), dH(i + vec2(1, 0)), f.x), mix(dH(i + vec2(0, 1)), dH(i + vec2(1, 1)), f.x), f.y); }\n';

// Indiana limestone: oolitic grain and shallow pits from one tiling scan-like map on three planes, real joints, soot in the hollows, splash at the foot.
export function carvedStone(tex, { lite = false } = {}) {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), 'doorStone' + lite, (sh) => {
    sh.uniforms.uSt = { value: tex.stone }; vertex(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uSt; ' + VARY + HASH + 'vec3 dBump; float dTone;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 q = mod(vDP, 256.0), w = pow(abs(normalize(vDN)), vec3(6.0)); w /= w.x + w.y + w.z; const float K = 1.35;
          vec3 a = texture2D(uSt, q.zy * K).rgb, b = texture2D(uSt, q.xz * K).rgb, c = texture2D(uSt, q.xy * K).rgb; dTone = a.b * w.x + b.b * w.y + c.b * w.z;
          a.xy = a.xy * 2.0 - 1.0; b.xy = b.xy * 2.0 - 1.0; c.xy = c.xy * 2.0 - 1.0; dBump = vec3(0.0, a.y, a.x) * w.x + vec3(b.x, 0.0, b.y) * w.y + vec3(c.x, c.y, 0.0) * w.z;
          ${lite ? '' : 'float far = texture2D(uSt, (abs(vDN.y) > 0.5 ? q.xz : vec2(q.x + q.z, q.y)) * 0.21).b; dTone += (far - 0.5) * 0.9;'}
          vec2 al = abs(abs(vDN.x) - abs(vDN.z)) > 0.38 ? vec2(vDP.x + vDP.z, vDP.x - vDP.z) : vDP.xz * 1.414; // along the wall: x + z or x - z stands still on a wall at 45 degrees, and the runs under the head became stripes
          float occ = clamp(max(vColor.r, max(vColor.g, vColor.b)) / 0.5, 0.0, 1.0), wide = vDN.y > 0.5 ? dN(vDP.xz * 0.9) * 0.6 + dN(vDP.xz * 3.7) * 0.4 : dN(vec2(al.x, vDP.y) * 0.8);
          diffuseColor.rgb *= 0.70 + 0.60 * dTone; diffuseColor.rgb *= mix(vec3(0.62, 0.60, 0.58), vec3(1.0), smoothstep(0.30, 0.95, occ + (dTone - 0.5) * 0.5));
          float run = dN(vec2(al.x * 9.0, vDP.y * 0.5)) * dN(vec2(al.y * 31.0, vDP.y * 0.9 + 7.0)); diffuseColor.rgb *= 1.0 - 0.34 * smoothstep(0.28, 0.70, run) * smoothstep(-0.2, 0.3, abs(vDN.x) + abs(vDN.z) - 0.6);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.70, 0.69, 0.62), smoothstep(0.75, 0.05, vDL.y + wide * 0.35) * 0.55);
          if (vDN.y > 0.5) diffuseColor.rgb *= mix(vec3(1.0), vec3(0.80, 0.80, 0.76), wide);
          if (vDE.y > 0.0) { // joints between the blocks, and each block its own piece of the quarry
            vec2 fw = fwidth(vDE.xz) * vDE.yw + 1e-5, f = abs(fract(vDE.xz - 0.5) - 0.5) * vDE.yw; float jx = clamp((0.0025 - f.x) / fw.x + 0.5, 0.0, 1.0) * min(1.0, 0.005 / fw.x), jy = clamp((0.0025 - f.y) / fw.y + 0.5, 0.0, 1.0) * min(1.0, 0.005 / fw.y);
            float j = max(jx, vDE.w > 0.0 ? jy : 0.0); diffuseColor.rgb *= (0.93 + 0.14 * dH(floor(vDE.xz) + floor(vDS * 97.0))) * (1.0 - 0.45 * j); }
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness + (dTone - 0.5) * 0.22, 0.6, 1.0);')
      .replace('#include <normal_fragment_maps>', `{ float nk = 0.55 * (1.0 - smoothstep(8.0, 30.0, distance(cameraPosition, vDP))); normal = normalize(normal + mat3(viewMatrix) * dBump * nk); }`);
  });
}

// quarter-sawn oak under old stain and varnish; one tile is 1.1 m of board
export function stainedOak(tex, stain = 0xa58c70) {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, color: stain, roughness: 0.5, map: tex.oak }), 'doorOak', (sh) => {
    sh.uniforms.uOn = { value: tex.oakN }; vertex(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uOn; ' + VARY + HASH + 'vec3 dOn;')
      .replace('#include <map_fragment>', `vec2 ou = vMapUv * 0.9; vec3 ow = texture2D(map, ou).rgb; dOn = texture2D(uOn, ou).rgb; float og = dot(ow, vec3(0.3, 0.6, 0.1)); ow = mix(vec3(og), ow, 0.8) * (0.25 + og * 1.9);
        float age = dN(vDL.xy * vec2(3.0, 1.2) + vDS * 50.0), foot = smoothstep(0.75, 0.0, vDL.y + age * 0.3); diffuseColor.rgb *= ow * (0.80 + 0.35 * age); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.4))) * vec3(1.15, 1.05, 0.95) * 1.5, foot * 0.4);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(0.36 + (dOn.b - 0.4) * 0.6 + foot * 0.25 + age * 0.1, 0.25, 0.9);')
      .replace('#include <normal_fragment_maps>', `{ vec2 on = (dOn.xy * 2.0 - 1.0) * 0.9; vec3 ax = normalize(cross(vec3(0.0, 1.0, 0.0), normalize(vDN) + vec3(1e-4, 0.0, 0.0))); normal = normalize(normal + mat3(viewMatrix) * (ax * on.x + vec3(0.0, on.y, 0.0)) * (1.0 - smoothstep(6.0, 20.0, distance(cameraPosition, vDP)))); }`);
  });
}

// Iron, bronze, steel, paint and lit lantern panes in one material: aExt = metalness, roughness, glow
export function metalwork(tex) {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }), 'doorMetal', (sh) => {
    sh.uniforms.uSt = { value: tex.stone }; vertex(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uSt; ' + VARY + 'vec3 dHm;')
      .replace('#include <roughnessmap_fragment>', 'dHm = texture2D(uSt, (vDL.xy + vDL.zz * 0.7) * 2.6).rgb; float hm = vDE.x > 0.1 && vDE.x < 0.4 ? 1.0 : 0.25; float roughnessFactor = clamp(vDE.y + (dHm.b - 0.5) * 0.7 * hm, 0.12, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vDE.x;')
      .replace('#include <normal_fragment_maps>', '{ vec2 h = (dHm.xy * 2.0 - 1.0) * hm * 0.5 * (1.0 - smoothstep(4.0, 14.0, distance(cameraPosition, vDP))); normal = normalize(normal + vec3(h, 0.0)); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor * vDE.z * (0.75 + 0.5 * dHm.b);');
  });
}

// Panes. aExt = lead pattern (0 plain, 1 squares, 2 diamonds), quarry width, height, waviness. room: vec4 width, height, depth, layer
export function doorGlass(tex, room, light = 0.34, mirror = 1) { // mirror: share of the surroundings a pane shows; little deep inside a house
  const m = new THREE.MeshStandardMaterial({ color: 0x000000, vertexColors: true, roughness: 0.045, metalness: 0, envMapIntensity: 0 });
  return patch(m, 'doorGlass', (sh) => {
    sh.uniforms.uRooms = { value: tex.rooms }; sh.uniforms.uRoom = { value: new THREE.Vector4(...room) }; sh.uniforms.uLight = { value: light }; sh.uniforms.uMirror = { value: mirror }; glassUniforms(sh); vertex(sh, 'varying vec3 vDV;');
    sh.vertexShader = sh.vertexShader.replace('vDE = aExt; }', 'vDE = aExt; vDV = transpose(mat3(dm)) * (vDP - cameraPosition); }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform highp sampler2DArray uRooms; uniform vec4 uRoom; uniform float uLight, uMirror; varying vec3 vDV; ' + VARY + HASH + GLASS_GLSL + ROOM_PHOTO_GLSL + 'float dLead; vec3 dTilt;')
      .replace('#include <map_fragment>', `dLead = 0.0; dTilt = vec3(0.0); { vec2 id = vec2(0.0);
          if (vDE.x > 0.5) { vec2 q = vDL.xy / vDE.yz, k; float s; if (vDE.x > 1.5) { q = vec2(q.x + q.y, q.x - q.y); s = vDE.y * vDE.z / length(vDE.yz); } else s = 1.0; id = floor(q); vec2 f = 0.5 - abs(fract(q) - 0.5), m2 = vDE.x > 1.5 ? vec2(s) : vDE.yz, fw = fwidth(q) * m2 + 1e-5;
            k = clamp((0.0042 - f * m2) / fw + 0.5, 0.0, 1.0) * min(vec2(1.0), 0.0084 / fw); dLead = max(k.x, k.y); }
          vec2 wv = vDL.xy * 9.0 + id * 3.1; dTilt = vec3((vec2(dH(id + 0.7), dH(id + 5.3)) - 0.5) * 0.045 * step(0.5, vDE.x) + (vec2(dN(wv), dN(wv + 40.0)) - 0.5) * 0.022 * vDE.w, 0.0); }
        diffuseColor.rgb = vec3(0.05) * dLead;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.6, dLead);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + mat3(viewMatrix) * (normalize(cross(vec3(0.0, 1.0, 0.0), vDN)) * dTilt.x + vec3(0.0, dTilt.y, 0.0)));')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor = vec3(0.08);') // two faces
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 v = normalize(vDV); v.xy += dTilt.xy * (vDE.x > 0.5 ? 0.6 : 0.3); float on = 0.6 + 0.8 * vDS; vec3 wn = normalize(vDN), wv = normalize(vDP - cameraPosition); vec4 gl = glassLook(wv, normalize(wn + normalize(cross(vec3(0.0, 1.0, 0.0), wn)) * dTilt.x + vec3(0.0, dTilt.y, 0.0))); gl.a *= uMirror; vec4 rb = uRoom; vec3 how = vec3(1.0); float aside = 0.0; // the inner door of a vestibule carries its own view: -1, layer (+ 8 from the right, + 16 from the left, both nearer), brightness (below nought: mirrored)
          if (vDE.x < -0.5) { float L = floor(vDE.y + 0.5), C = floor(L / 8.0 + 0.01); L -= 8.0 * C; rb = L > 6.5 ? vec4(7.0, 3.2, 8.0, L) : L > 5.5 ? vec4(10.0, 3.5, 8.0, L) : L > 4.5 ? vec4(4.6, 3.3, 8.0, L) : L > 3.5 ? vec4(5.5, 3.3, 7.0, L) : vec4(7.0, 3.4, 7.0, L); how = vec3(vDE.z < 0.0 ? -1.0 : 1.0, abs(vDE.z), L > 6.5 ? 0.45 : L > 4.5 && L < 5.5 ? 0.4 : 0.7); if (C > 0.5) { aside = (C < 1.5 ? 0.3 : -0.3) * rb.x; rb.z *= 0.7; } }
          vec3 rm = roomPhoto(vec3(vDL.x * how.x + aside, vDL.y, 0.0), vec3(v.x * how.x, v.y, -v.z), rb.xyz, rb.w); rm = mix(vec3(dot(rm, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.05, 1.0, 0.9), rm, how.z) * how.y;
          totalEmissiveRadiance += min(rm, vec3(6.0)) * uLight * on * vec3(0.90, 0.96, 0.92) * (1.0 - gl.a) * (1.0 - dLead) + gl.rgb * gl.a * (1.0 - dLead); }`);
  });
}
