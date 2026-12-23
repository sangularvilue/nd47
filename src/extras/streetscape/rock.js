// A glacial fieldstone lying in the turf: faces split by a few planes, worn round by noise, scanned rock laid from three sides,
// moss and damp soil at the foot. Two levels of detail.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch } from '../../materials.js';
import { mulberry } from '../../geo.js';

const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t) => t * t * (3 - 2 * t), a = s(x - i), b = s(y - j), c = s(z - k), L = (p, q, t) => p + (q - p) * t; return L(L(L(hash(i, j, k), hash(i + 1, j, k), a), L(hash(i, j + 1, k), hash(i + 1, j + 1, k), a), b), L(L(hash(i, j, k + 1), hash(i + 1, j, k + 1), a), L(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), a), b), c); };

function shape(detail, [w, h, d], seed) {
  const rng = mulberry(seed), cuts = Array.from({ length: 11 }, (_, i) => { const y = 1 - 1.5 * (i + 0.5) / 11, a = i * 2.4 + rng() * 0.8, r = Math.sqrt(1 - y * y); return [r * Math.cos(a), y, r * Math.sin(a), 0.70 + rng() * 0.26]; });
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('normal').deleteAttribute('uv')), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let s = 1; for (const c of cuts) { const t = (x * c[0] + y * c[1] + z * c[2]) / c[3]; if (t > 0) s += t ** 26; }
    let R = 1.1 * s ** (-1 / 26); R += (noise(x * 2.1 + 9, y * 2.1, z * 2.1) - 0.5) * 0.20 + (noise(x * 6 + 3, y * 6, z * 6) - 0.5) * 0.07 + (noise(x * 17, y * 17 + 5, z * 17) - 0.5) * 0.022; R -= 0.045 * (1 - Math.min(1, Math.abs(noise(x * 1.7 + 4, y * 3.4, z * 1.7) - 0.5) / 0.04)); // and one or two old cracks
    p.setXYZ(i, x * R * w / 2, y * R * h, z * R * d / 2);
  }
  g.computeVertexNormals(); return g;
}

// size: width, height of the half above the middle, depth; the middle sits below the grass, so the sides go into the ground upright
export function fieldstone(T, { size = [1.35, 0.62, 1.05], sunk = 0.1, seed = 28, lite = false } = {}) {
  const s = T.scan?.rock_boulder_dry, m = new THREE.MeshStandardMaterial({ color: s ? 0xffffff : 0x7d7a74, roughness: 0.93 });
  if (s) patch(m, 'fieldstone', (sh) => {
    Object.assign(sh.uniforms, { fsC: { value: s.map }, fsN: { value: s.normal } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 fP, fN;').replace('#include <fog_vertex>', '#include <fog_vertex>\n fP = position; fN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 fP, fN; uniform sampler2D fsC, fsN; float fMoss;
      float fH(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float fV(vec3 p) { vec3 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(mix(fH(i), fH(i + vec3(1,0,0)), f.x), mix(fH(i + vec3(0,1,0)), fH(i + vec3(1,1,0)), f.x), f.y), mix(mix(fH(i + vec3(0,0,1)), fH(i + vec3(1,0,1)), f.x), mix(fH(i + vec3(0,1,1)), fH(i + vec3(1,1,1)), f.x), f.y), f.z); }
      vec3 fW() { vec3 w = pow(abs(normalize(fN)), vec3(5.0)); return w / (w.x + w.y + w.z); }`)
      .replace('#include <map_fragment>', `
        { vec3 w = fW(), q = fP / 1.1 + 0.37, c = texture2D(fsC, q.zy).rgb * w.x + texture2D(fsC, q.xz).rgb * w.y + texture2D(fsC, q.xy).rgb * w.z; float l = dot(c, vec3(0.3, 0.59, 0.11)), y = fP.y - ${sunk.toFixed(3)}, n = fV(fP * 7.0) * 0.6 + fV(fP * 23.0) * 0.4;
          c = mix(c, vec3(l), 0.35); c = pow(c, vec3(1.25)) * vec3(0.62, 0.59, 0.55); c *= 0.82 + 0.36 * fV(fP * 2.7 + 5.0); c = mix(c, vec3(0.27, 0.28, 0.23), 0.55 * smoothstep(0.66, 0.74, fV(fP * 11.0 + 3.0)) * smoothstep(0.1, 0.5, fN.y)); // lichen
          fMoss = (1.0 - smoothstep(0.03, 0.26, y - (n - 0.5) * 0.36)) * 0.95 + 0.6 * smoothstep(0.56, 0.68, n) * (1.0 - smoothstep(0.15, 0.42, y)); fMoss = clamp(fMoss, 0.0, 1.0);
          c = mix(c, mix(vec3(0.030, 0.045, 0.012), vec3(0.095, 0.12, 0.032), fV(fP * 60.0)) , fMoss); c *= mix(0.42, 1.0, smoothstep(-0.02, 0.13, y)); diffuseColor.rgb *= c; }`)
      .replace('#include <normal_fragment_maps>', `
        { vec3 w = fW(), q = fP / 1.1 + 0.37, N = normalize(fN), a = texture2D(fsN, q.zy).xyz * 2.0 - 1.0, b = texture2D(fsN, q.xz).xyz * 2.0 - 1.0, c = texture2D(fsN, q.xy).xyz * 2.0 - 1.0; float k = 1.7 * (1.0 - 0.6 * fMoss);
          vec3 r = normalize(N + k * (vec3(0.0, a.y, a.x) * w.x + vec3(b.x, 0.0, b.y) * w.y + vec3(c.xy, 0.0) * w.z)); normal = normalize(normal + normalize(normalMatrix * r) - normalize(normalMatrix * N)); }`);
    sh.fragmentShader = sh.fragmentShader.replace('varying vec3 fP, fN;', 'uniform mat3 normalMatrix; varying vec3 fP, fN;');
  });
  const o = new THREE.LOD(); [[lite ? 7 : 16, 0], [lite ? 3 : 6, 9]].forEach(([k, d]) => { const q = new THREE.Mesh(shape(k, size, seed), m); q.castShadow = q.receiveShadow = true; o.addLevel(q, d); });
  o.name = 'fieldstone'; o.userData.sunk = sunk; return o;
}
