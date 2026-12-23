// The Grotto court: rectangular sandstone flags in mixed sizes, each one a real slab with worn arrises, laid on the lidar ground.
import * as THREE from 'three';
import { mulberry } from '../geo.js';
import { TER } from '../terrain.js';
import { patch } from '../materials.js';
import { COURT, toLocal, toPlan, inBed, inRing, fbm, lerp, daisStep, MOUTH, RACKS } from './plan.js';

const LIFT = 0.045, U = 0.28, JOINT = 0.005, WEAR = 0.006; // top above the ground shader's plane; module; half a joint; how far the edge is worn down
const TONES = [[1.12, 0.97, 0.74, 24], [1.16, 1.04, 0.85, 24], [1.05, 0.86, 0.62, 13], [1.14, 0.93, 0.79, 14], [0.95, 0.91, 0.83, 9], [0.84, 0.85, 0.85, 4], [1.24, 1.15, 0.98, 12], [0.9, 0.75, 0.6, 5]], TW = TONES.reduce((s, t) => s + t[3], 0);
const SIZES = [[4, 2, 18], [3, 2, 22], [3, 1, 10], [2, 2, 12], [2, 1, 16], [4, 1, 6], [3, 3, 5], [1, 1, 3], [5, 2, 6]];

const slice = (P, a, b, c) => { const o = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], d = a * p[0] + b * p[1] - c, e = a * q[0] + b * q[1] - c; if (d <= 0) o.push(p); if ((d < 0 && e > 0) || (d > 0 && e < 0)) { const t = d / (d - e); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return o; };

export function buildCourt(mat, floorY) {
  const L = COURT.map((p) => toLocal(...p)), rng = mulberry(1896); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of L) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const nx = Math.ceil((x1 - x0) / U), nz = Math.ceil((z1 - z0) / U), used = new Uint8Array(nx * nz), pos = [], col = [], uv = [], nor = [], idx = [];
  const V = (x, h, z, c, u, v, n) => { const [px, py] = toPlan(x, z); pos.push(x, TER.h(px, py) - floorY + LIFT + h, z); col.push(...c); uv.push(u, v); nor.push(...n); return pos.length / 3 - 1; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (used[j * nx + i]) continue; let w = 1, d = 1; // the largest thing the dice and the free ground allow
    for (let t = 0; t < 5; t++) { let r = rng() * 98, q = SIZES[0]; for (const k of SIZES) if ((r -= k[2]) <= 0) { q = k; break; } let ok = i + q[0] <= nx && j + q[1] <= nz; for (let b = 0; b < q[1] && ok; b++) for (let a = 0; a < q[0]; a++) if (used[(j + b) * nx + i + a]) { ok = false; break; } if (ok) { [w, d] = q; break; } }
    for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) used[(j + b) * nx + i + a] = 1;
    const a0 = x0 + i * U, a1 = a0 + w * U, b0 = z0 + j * U, b1 = b0 + d * U, cx = (a0 + a1) / 2, cz = (b0 + b1) / 2;
    if ((cz < -0.6 && !inRing(cx, 1.2, MOUTH) && Math.abs(cx) > 3.6) || cz < -5 || (cx > 6.4 && cz < 0.7) || inBed(cx, cz, -0.45) || daisStep(cx, cz) > 1) continue;
    let r = rng() * TW, tone = TONES[0]; for (const t of TONES) if ((r -= t[3]) <= 0) { tone = t; break; } const g = (cz < -0.2 ? 0.4 : 1) * (0.84 + rng() * 0.34) * (0.9 + 0.25 * fbm(cx * 0.3, cz * 0.3)), h = (rng() - 0.5) * 0.007, tx = (rng() - 0.5) * 0.004, tz = (rng() - 0.5) * 0.004, ox = rng() * 9, oz = rng() * 9, c = tone.slice(0, 3).map((q) => q * g), dirt = c.map((q, k) => q * [0.42, 0.4, 0.36][k]), sand = [0.4, 0.36, 0.29];
    const at = (x, y, z, k, n) => V(x, y + h + (x - cx) * tx + (z - cz) * tz, z, k, (x + ox) / 1.6, (z + oz) / 1.6, n), up = [0, 1, 0];
    const corners = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]], inside = corners.filter((p) => inRing(p[0], p[1], L)).length;
    { const q = corners.map((p) => (inside === 4 ? V(p[0], -0.02, p[1], sand, p[0], p[1], up) : 0)); if (inside === 4) idx.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
    if (inside === 4) {
      const S = 0.7071, ring = (e, y, k, s) => [[a0 + e, b0 + e, -1, -1], [a1 - e, b0 + e, 1, -1], [a1 - e, b1 - e, 1, 1], [a0 + e, b1 - e, -1, 1]].map((p) => at(p[0], y, p[1], k, s ? [p[2] * 0.5, S, p[3] * 0.5] : up)), T = ring(JOINT + WEAR * 1.6, 0, c, 0), E = ring(JOINT + WEAR * 1.6, 0, c, 1), M = ring(JOINT, -WEAR, dirt, 1), B = ring(JOINT, -0.035, sand, 1);
      idx.push(T[0], T[2], T[1], T[0], T[3], T[2]); for (const [P, Q] of [[E, M], [M, B]]) for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; idx.push(P[k], P[n], Q[n], P[k], Q[n], Q[k]); }
    } else { // cut to the outline
      let P = L; const e = JOINT; for (const [a, b, q] of [[-1, 0, -(a0 + e)], [1, 0, a1 - e], [0, -1, -(b0 + e)], [0, 1, b1 - e]]) { P = slice(P, a, b, q); if (P.length < 3) break; } if (P.length < 3) continue;
      const pts = P.map((p) => new THREE.Vector2(...p)), turn = (t) => (P[t[1]][0] - P[t[0]][0]) * (P[t[2]][1] - P[t[0]][1]) - (P[t[1]][1] - P[t[0]][1]) * (P[t[2]][0] - P[t[0]][0]) > 0, id = P.map((p) => at(p[0], 0, p[1], c, up)), lo = P.map((p) => at(p[0], -0.06, p[1], dirt, up)), ccw = THREE.ShapeUtils.area(pts) > 0; for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) idx.push(...(turn(t) ? [id[t[0]], id[t[2]], id[t[1]]] : [id[t[0]], id[t[1]], id[t[2]]]));
      for (let k = 0; k < P.length; k++) { const n = (k + 1) % P.length; if (ccw) idx.push(id[k], id[n], lo[n], id[k], lo[n], lo[k]); else idx.push(id[k], lo[n], id[n], id[k], lo[k], lo[n]); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = 'grotto court'; void lerp; return m;
}

// Damp patches: stains that run across the flags, darker and with a dull shine where water has stood
export const damp = (mat) => patch(mat, 'grottoDamp', (sh) => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlag;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vFlag = position.xz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
    varying vec2 vFlag; float gDamp;
    float fh(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float fn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(fh(i), fh(i + vec2(1, 0)), f.x), mix(fh(i + vec2(0, 1)), fh(i + 1.0), f.x), f.y); }`)
    .replace('#include <map_fragment>', `#include <map_fragment>
    { float a = fn(vFlag * 0.45) * 0.6 + fn(vFlag * 1.3 + 4.0) * 0.28 + fn(vFlag * 5.0) * 0.12; gDamp = smoothstep(0.5, 0.68, a); float st = fn(vFlag * 2.2 + 9.0) * fn(vFlag * 7.0);
      diffuseColor.rgb *= mix(1.0, 0.62, gDamp) * mix(1.0, 0.72, smoothstep(0.34, 0.6, st)); }`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    if (vFlag.y < 5.0 && vFlag.y > -5.5) { float w = 0.0, d; ${RACKS.map(([x, z, , , n]) => `d = dot(vFlag - vec2(${x.toFixed(2)}, ${(z - 0.2).toFixed(2)}), vFlag - vec2(${x.toFixed(2)}, ${(z - 0.2).toFixed(2)})); w += ${(n / 9).toFixed(2)} * pow(0.75 + d, -1.5);`).join(' ')} totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.42, 0.12) * w * 0.55; } // candlelight, as on the stones`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.36, gDamp * 0.85);');
});
