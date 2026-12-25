// The glass of the lanterns: six seeded panes to a lamp, see-through, with the dust and rain marks of some years. One instanced mesh over the lamps close by.
import * as THREE from 'three';
import { patch } from '../../materials.js';

const Y = 4.06, H = 0.56, R0 = 0.125, R1 = 0.225, NX = 4, NY = 7; // the lantern of tools/street/street.py
function glass() {
  const P = [], N = [], U = [], I = [], v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), at = (k, t, o) => { const g = k * Math.PI / 3, r = R0 + (R1 - R0) * t - 0.002; return o.set(Math.sin(g) * r, Y + 0.014 + (H - 0.036) * t, Math.cos(g) * r); };
  for (let k = 0; k < 6; k++) { const o = P.length / 3, m = (k + 0.5) * Math.PI / 3, s = (R1 - R0) * Math.cos(Math.PI / 6) / H; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const t = j / NY, u = i / NX; v.copy(at(k, t, a)).lerp(at(k + 1, t, b), u); P.push(v.x, v.y, v.z); v.set(Math.sin(m), -s, Math.cos(m)).normalize(); N.push(v.x, v.y, v.z); U.push(k + u, t); if (i < NX && j < NY) { const q = o + j * (NX + 1) + i; I.push(q, q + 1, q + NX + 2, q, q + NX + 2, q + NX + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
export class Panes {
  constructor(scene, most = 24) {
    this.mat = patch(new THREE.MeshStandardMaterial({ color: 0xe9e4d6, roughness: 0.14, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.2 }), 'panes', (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPu; varying float vPs;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPu = uv; vPs = fract(instanceMatrix[3].x * 0.3717 + instanceMatrix[3].z * 0.1931);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vPu; varying float vPs; float pH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float pN(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(pH(i), pH(i + vec2(1, 0)), f.x), mix(pH(i + vec2(0, 1)), pH(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `{ vec2 q = vec2(fract(vPu.x), vPu.y), s = vec2(vPu.x * 7.0 + vPs * 90.0, vPu.y * 9.0); float e = min(min(q.x, 1.0 - q.x) * 0.5, min(q.y, 1.0 - q.y)), big = pN(s * 0.7), mid = pN(s * 3.1), run = pN(vec2(s.x * 6.0, s.y * 0.35));
          float dust = 0.30 * smoothstep(0.16, 0.0, e + 0.05 * (mid - 0.5)) + 0.22 * smoothstep(0.34, 0.0, q.y + 0.12 * (big - 0.5)) + 0.16 * smoothstep(0.55, 0.85, run) * q.y;
          diffuseColor.a = clamp(0.26 + 0.10 * big + dust, 0.0, 0.85); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.54, 0.42), clamp(dust * 1.3, 0.0, 1.0)); }`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec2 s = vec2(vPu.x * 9.0 + vPs * 70.0, vPu.y * 24.0); vec2 w = vec2(pN(s) - pN(s + 0.35), pN(s + 7.7) - pN(s + 8.05)); normal = normalize(normal + 0.16 * vec3(w, 0.0)); }'); // drawn glass is never flat
    });
    this.mesh = new THREE.InstancedMesh(glass(), this.mat, most); this.mesh.name = 'lamp panes'; this.mesh.frustumCulled = false; this.mesh.receiveShadow = false; this.mesh.count = 0; this.mesh.visible = false; scene.add(this.mesh); this.most = most;
  }
  show(list) { const n = Math.min(list.length, this.most); for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, list[i]); this.mesh.count = n; this.mesh.visible = n > 0; this.mesh.instanceMatrix.needsUpdate = true; }
}
