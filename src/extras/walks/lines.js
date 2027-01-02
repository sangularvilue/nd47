// Joints for phones, which have no slabs: the very lines the slabs are sawn along (joints.js), 16 bytes each, laid on the ground as thin strips. Only those
// round the eye are drawn: past some thirty metres a joint is far narrower than a pixel there, and it has faded before that.
import * as THREE from 'three';
import { decal, groundUniforms, TERR_GLSL } from '../../ground.js';
import { patch } from '../../materials.js';

const TILE = 24, NEAR = 42, STEP = 5, MOST = 4096, LONG = 3; // drawn within NEAR of the eye, chosen anew every STEP; pieces no longer than LONG, so that they follow the grade
export class Lines {
  constructor(L, one) { // ends of the joints, ax ay bx by one after the other, in steps of `one` metres
    const T = new Map(); for (let q = 0; q < L.length; q += 4) { const ax = L[q] * one, ay = L[q + 1] * one, bx = L[q + 2] * one, by = L[q + 3] * one, n = Math.ceil(Math.hypot(bx - ax, by - ay) / LONG); for (let i = 0; i < n; i++) { const s = [i, i + 1].flatMap((k) => [ax + (bx - ax) * k / n, ay + (by - ay) * k / n]), k = Math.floor((s[0] + s[2]) / 2 / TILE) * 1e4 + Math.floor((s[1] + s[3]) / 2 / TILE); (T.get(k) || T.set(k, []).get(k)).push(...s); } }
    let n = 0; for (const v of T.values()) n += v.length; this.all = new Float32Array(n); this.tiles = new Map(); n = 0; for (const [k, v] of T) { this.all.set(v, n); this.tiles.set(k, [n, v.length]); n += v.length; }
    const g = (this.g = new THREE.InstancedBufferGeometry()), pos = [], ix = []; for (let i = 0; i <= 3; i++) { pos.push(i / 3, -1, 0, i / 3, 1, 0); if (i < 3) { const o = i * 2; ix.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); this.a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aEnds', this.a); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, material()); this.mesh.name = 'joints'; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 1; this.mesh.userData.treatAsOpaque = true; this.mesh.userData.sight = { mirror: false }; this.x = this.y = 1e9;
  }
  update(cam) {
    const x = cam.x, y = -cam.z; if (Math.hypot(x - this.x, y - this.y) < STEP) return; this.x = x; this.y = y; const o = this.a.array, R = NEAR + STEP; let n = 0;
    const I = Math.floor(x / TILE), J = Math.floor(y / TILE), m = Math.ceil(R / TILE); for (let r = 0; r <= m; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const t = this.tiles.get((I + i) * 1e4 + J + j); if (!t) continue; for (let k = t[0]; k < t[0] + t[1] && n < MOST; k += 4) { const A = this.all; if (Math.hypot((A[k] + A[k + 2]) / 2 - x, (A[k + 1] + A[k + 3]) / 2 - y) > R) continue; o[n * 4] = A[k]; o[n * 4 + 1] = A[k + 1]; o[n * 4 + 2] = A[k + 2]; o[n * 4 + 3] = A[k + 3]; n++; } } // nearest first
    this.a.clearUpdateRanges(); if (n) this.a.addUpdateRange(0, n * 4); this.a.needsUpdate = true; this.g.instanceCount = n; this.mesh.visible = n > 0;
  }
}
function material() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, transparent: true, depthWrite: false });
  patch(m, 'joints', (sh) => {
    groundUniforms(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aEnds; varying float vOff; varying vec3 vGP;' + TERR_GLSL).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', 'vec2 pe = aEnds.zw - aEnds.xy; vOff = position.y * min(0.24, 0.065 + 0.006 * distance(cameraPosition.xz, vec2(aEnds.x, -aEnds.y))); vec2 pq = aEnds.xy + pe * position.x + vec2(-pe.y, pe.x) / max(length(pe), 0.001) * vOff; vec3 transformed = vec3(pq.x, terrH(pq) + 0.004, -pq.y); vGP = transformed;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOff; varying vec3 vGP; uniform sampler2D uGN, uGA; uniform vec4 uGBd;').replace('#include <map_fragment>', `{ vec2 q = vec2(vGP.x, -vGP.z), g = (textureLod(uGA, (q - uGBd.xy) / uGBd.zw, 0.0).rg - 0.5) * 4.0; if (g.r < 0.03 || g.g > 0.0) discard; // never on the lawn or a road
      float w = max(fwidth(vOff), 0.0004), n = texture2D(uGN, q / 0.31).b * 0.5 + texture2D(uGN, q / 1.7).r * 0.5, r = 0.0070 * (0.65 + 0.75 * n);
      float groove = clamp((r - abs(vOff)) / w + 0.5, 0.0, 1.0) * min(1.0, 2.0 * r / w), damp = 0.22 * (1.0 - smoothstep(0.35, 1.0, abs(vOff) / (0.015 + 0.05 * n + w))) * min(1.0, 0.09 / w); // the groove, and the dirt and damp along it
      diffuseColor.rgb = mix(vec3(0.080, 0.068, 0.052), vec3(0.16, 0.135, 0.10), smoothstep(0.45, 0.65, n)); diffuseColor.a = max(0.9 * groove, damp) * (1.0 - smoothstep(0.08, 0.20, w)); }`);
  });
  return decal(m);
}
