// The two flights of steps beside the Grotto: broad concrete ones to the north, rebuilt in 2019, and dark ones to the south, beyond the altar. Their lines and
// levels are in grotto/plan.js (FLIGHTS); src/terrain.js cuts the lidar ground out from under them, and src/grotto.js shapes the hillside up to their edges.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cast } from './court.js';
import { patch } from '../materials.js';
import { FLIGHTS, flightPoint, stepTop, toLocal, fbm, lerp, ss } from './plan.js';

const CH = 0.014; // worn arris
class Slabs { // concrete: position, normal, colour and uv in metres, in the Grotto's local frame
  constructor(f, floorY) { this.f = f; this.y = floorY; this.p = []; this.n = []; this.c = []; this.uv = []; this.i = []; const o = toLocal(...f.foot), a = toLocal(f.foot[0] + f.d[0], f.foot[1] + f.d[1]), b = toLocal(f.foot[0] + f.n[0], f.foot[1] + f.n[1]); this.S = [a[0] - o[0], a[1] - o[1]]; this.T = [b[0] - o[0], b[1] - o[1]]; }
  v(s, t, z, n, u, w, k) { const q = toLocal(...flightPoint(this.f, s, t)); this.p.push(q[0], z - this.y, q[1]); this.n.push(n[0] * this.S[0] + n[1] * this.T[0], n[2], n[0] * this.S[1] + n[1] * this.T[1]); this.uv.push(u, w); this.c.push(k, k * 0.985, k * 0.95); return this.p.length / 3 - 1; }
  quad(a, n) { // four corners [s, t, z, tone], turned to face n
    const [p, q, , r] = a, e = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], g = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], x = (e[1] * g[2] - e[2] * g[1]) * n[0] + (e[2] * g[0] - e[0] * g[2]) * n[1] + (e[0] * g[1] - e[1] * g[0]) * n[2];
    const flat = Math.abs(n[2]) > 0.8, id = a.map(([s, t, z, k = 1]) => this.v(s, t, z, n, (Math.abs(n[1]) > 0.8 ? s : t) / 2.4, (flat ? s : z) / 2.4, k)); if (x > 0) this.i.push(id[0], id[1], id[2], id[0], id[2], id[3]); else this.i.push(id[0], id[2], id[1], id[0], id[3], id[2]);
  }
  block(s0, s1, t0, t1, z0, z1, k = 1) { // a cast block with its upper edges broken
    const e = 0.018, H = Math.SQRT1_2, lo = k * 0.72, S = [s0, s1], T = [t0, t1]; this.quad([[s0 + e, t0 + e, z1, k], [s1 - e, t0 + e, z1, k], [s1 - e, t1 - e, z1, k], [s0 + e, t1 - e, z1, k]], [0, 0, 1]);
    for (const m of [0, 1]) { const g = m ? -e : e, u = m ? 1 : -1; this.quad([[S[m], t0, z0, lo], [S[m], t1, z0, lo], [S[m], t1, z1 - e, k], [S[m], t0, z1 - e, k]], [u, 0, 0]); this.quad([[S[m], t0, z1 - e, k], [S[m], t1, z1 - e, k], [S[m] + g, t1 - e, z1, k * 1.05], [S[m] + g, t0 + e, z1, k * 1.05]], [u * H, 0, H]);
      this.quad([[s0, T[m], z0, lo], [s1, T[m], z0, lo], [s1, T[m], z1 - e, k], [s0, T[m], z1 - e, k]], [0, u, 0]); this.quad([[s0, T[m], z1 - e, k], [s1, T[m], z1 - e, k], [s1 - e, T[m] + g, z1, k * 1.05], [s0 + e, T[m] + g, z1, k * 1.05]], [0, u * H, H]); }
  }
  mesh(mat) { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['uv', this.uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(this.i); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; }
}

function steps(f, floorY, mat, lite) {
  const B = new Slabs(f, floorY), n = f.cuts.length, r = f.rise, M = lite ? 3 : 8, H = Math.SQRT1_2, hw = f.hw;
  for (let i = 0; i < n; i++) {
    const a = f.cuts[i], b = i + 1 < n ? f.cuts[i + 1] : f.L, z = f.z0 + (i + 1) * r, cast = 0.95 + 0.1 * fbm(i * 3.7, 2.2), wide = b - a > 0.8, rows = wide ? [0, 0.3, 0.75, 1] : [0, 0.55, 1];
    const tone = (s, t) => { const q = (s - a) / (b - a), side = ss(hw - 0.55, hw, Math.abs(t)); return cast * (0.9 + 0.25 * (fbm(s * 1.3 + 3, t * 1.3, i) - 0.5) + 0.06 * (1 - ss(0, 0.12, s - a))) * lerp(1, 0.66, side * (0.5 + 0.5 * q)) * (i + 1 < n ? lerp(1, 0.7, ss(b - 0.09, b, s)) : 1); };
    for (let j = 0; j < M; j++) { const t0 = lerp(-hw, hw, j / M), t1 = lerp(-hw, hw, (j + 1) / M), rs = (t) => cast * (0.86 + 0.3 * (fbm(t * 2.2, i * 1.9) - 0.5));
      B.quad([[a, t0, z - r - 0.03, rs(t0) * 0.7], [a, t1, z - r - 0.03, rs(t1) * 0.7], [a, t1, z - CH, rs(t1)], [a, t0, z - CH, rs(t0)]], [-1, 0, 0]);
      B.quad([[a, t0, z - CH, 1.02], [a, t1, z - CH, 1.02], [a + CH, t1, z, 1.08], [a + CH, t0, z, 1.08]], [-H, 0, H]);
      for (let k = 0; k + 1 < rows.length; k++) { const s0 = lerp(a + CH, b + 0.004, rows[k]), s1 = lerp(a + CH, b + 0.004, rows[k + 1]); B.quad([[s0, t0, z, tone(s0, t0)], [s0, t1, z, tone(s0, t1)], [s1, t1, z, tone(s1, t1)], [s1, t0, z, tone(s1, t0)]], [0, 0, 1]); } }
    for (const m of [-1, 1]) B.quad([[a, hw * m, z - 0.75, 0.5], [b + 0.004, hw * m, z - 0.75, 0.5], [b + 0.004, hw * m, z, 0.85], [a, hw * m, z, 0.85]], [0, m, 0]);
    if (f.cheeks && i < f.runs[0]) for (const m of [-1, 1]) { const q = [hw * m + 0.004 * m, (hw + 0.32) * m].sort((p, w) => p - w); B.block(a - 0.03, b - 0.036, q[0], q[1], z - 0.95, z + 0.025, cast * 0.95); }
  }
  // two cast piers on the outer side, as in the photograph: broken arrises, a groove of the formwork below the top and round the foot, and a step light let into the face
  if (f.cheeks) for (const [s] of f.landings.slice(0, 2)) { const z = stepTop(f, s + 0.3), a = s + 0.12, b = s + 1.05, t0 = -hw - 0.34, t1 = -hw - 0.005, g = 0.011;
    B.block(a - 0.02, b + 0.02, t0 - 0.02, t1 + 0.012, z - 0.6, z + 0.055, 0.80); B.block(a + g, b - g, t0 + g, t1 - g, z + 0.05, z + 0.80, 0.90); B.block(a, b, t0, t1, z + 0.062, z + 0.785, 0.97); B.block(a, b, t0, t1, z + 0.797, z + 0.92, 1.03);
    if (!lite) { const c = (a + b) / 2, y = z + 0.36; B.quad([[c - 0.13, t1 + 0.002, y - 0.055, 0.16], [c + 0.13, t1 + 0.002, y - 0.055, 0.16], [c + 0.13, t1 + 0.002, y + 0.055, 0.10], [c - 0.13, t1 + 0.002, y + 0.055, 0.10]], [0, 1, 0]); for (let i = 0; i < 4; i++) B.block(c - 0.13, c + 0.13, t1, t1 + 0.012, y - 0.052 + i * 0.028, y - 0.040 + i * 0.028, 0.30); } }
  const m = B.mesh(mat); m.name = 'grotto steps ' + f.name; return m;
}

// flat black bars: a rail and a knee rail on square posts, sloping with the runs and level over the landings
function rails(f, floorY) {
  const out = [], [w, h] = f.bar, at = (s, t, z) => { const q = toLocal(...flightPoint(f, s, t)); return new THREE.Vector3(q[0], z - floorY, q[1]); }, up = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4();
  const bar = (a, b, bw, bh) => { const d = new THREE.Vector3().subVectors(b, a), l = d.length(); d.normalize(); const x = new THREE.Vector3().crossVectors(up, d); if (x.lengthSq() < 1e-6) x.set(f.d[1], 0, f.d[0]); x.normalize(); const y = new THREE.Vector3().crossVectors(d, x); out.push(new THREE.BoxGeometry(bw, bh, l + bh * 0.4).applyMatrix4(M.makeBasis(x, y, d).setPosition(a.clone().lerp(b, 0.5)))); };
  let k = 0; const S = []; for (const n of f.runs) { S.push([f.cuts[k] - 0.16, f.z0 + k * f.rise], [f.cuts[k + n - 1] + 0.16, f.z0 + (k + n) * f.rise]); k += n; }
  for (const m of [-1, 1]) { const t = m * (f.hw - 0.09);
    for (let i = 0; i < S.length; i++) { const [s, z] = S[i], foot = stepTop(f, s) ?? f.z0; bar(at(s, t, foot - 0.03), at(s, t, z + 0.90), 0.036, 0.036); bar(at(s, t, foot - 0.005), at(s, t, foot + 0.010), 0.105, 0.105); for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) bar(at(s + u * 0.037, t + v * 0.037, foot + 0.008), at(s + u * 0.037, t + v * 0.037, foot + 0.020), 0.014, 0.014); /* foot plate and its bolts */ if (!i) continue; const [q, y] = S[i - 1]; for (const e of [0.91, 0.47]) bar(at(q, t, y + e), at(s, t, z + e), w, h); if (s - q > 2.3) { const c = (s + q) / 2; bar(at(c, t, stepTop(f, c) - 0.03), at(c, t, (z + y) / 2 + 0.9), 0.036, 0.036); } } }
  return mergeGeometries(out);
}

function lamp(f, floorY, seat, iron) { // the lantern on its dark post beside the southern flight
  const [s, t] = f.lamp, q = toLocal(...flightPoint(f, s, t)), g = new THREE.Group(), L = (p, n) => new THREE.LatheGeometry(p.map((v) => new THREE.Vector2(...v)), n);
  const post = L([[0.2, -0.3], [0.2, 0.06], [0.15, 0.12], [0.13, 0.5], [0.08, 0.58], [0.062, 0.7], [0.048, 2.9], [0.075, 2.95], [0.05, 3.0], [0.1, 3.08], [0.13, 3.1], [0, 3.1]], 14), cap = L([[0.225, 3.56], [0.23, 3.59], [0.1, 3.74], [0.05, 3.78], [0.05, 3.83], [0.0, 3.9]], 8), glass = L([[0.12, 3.1], [0.205, 3.56]], 8);
  for (const geo of [post, cap]) { const m = new THREE.Mesh(geo, iron); m.castShadow = true; g.add(m); } const e = new THREE.Mesh(glass, new THREE.MeshStandardMaterial({ color: 0xcfc6b0, roughness: 0.3, emissive: 0xffc987, emissiveIntensity: 0.05, side: THREE.DoubleSide })); g.add(e); g.position.set(q[0], seat(q[0], q[1]), q[1]); return g;
}

const RAIL = new THREE.MeshStandardMaterial({ color: 0x23211f, metalness: 0.25, roughness: 0.42 }); // painted steel, rubbed smooth by hands: it takes the light on its upper edge
export function buildStairs(g, floorY, iron, seat, lite) {
  for (const f of FLIGHTS) {
    const mat = patch(cast(new THREE.MeshStandardMaterial({ color: f.color, roughness: 0.93, vertexColors: true })), 'grottoStep', (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `{ // outdoors for years under trees: runs down the faces, tannin where leaves have lain, a green bloom in the corners, blow holes of the casting
      vec3 cw = inverseTransformDirection(normal, viewMatrix); float cu = smoothstep(0.55, 0.85, cw.y), cr = cn(vCast * vec3(5.0, 0.6, 5.0) + 3.0) * 0.6 + cn(vCast * vec3(17.0, 1.4, 17.0)) * 0.4, cl = cn(vCast * 2.3 + 11.0) * 0.55 + cn(vCast * 9.0) * 0.45, ch0 = cn(vCast * 46.0);
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.60, 0.58, 0.53), (1.0 - cu) * smoothstep(0.46, 0.74, cr)); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.80, 0.745, 0.65), cu * smoothstep(0.40, 0.80, cl * 0.6 + cn(vCast * 31.0) * 0.25 + cn(vCast * 0.8) * 0.15)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.100, 0.052), 0.45 * (1.0 - cu) * smoothstep(0.60, 0.80, cl)); diffuseColor.rgb *= 1.0 - 0.45 * (1.0 - cu) * smoothstep(0.80, 0.88, ch0) * cFade; }
      #include <normal_fragment_maps>`); });
    g.add(steps(f, floorY, mat, lite)); const r = new THREE.Mesh(rails(f, floorY), RAIL); r.castShadow = r.receiveShadow = true; r.name = 'grotto step rails'; g.add(r); if (f.lamp) g.add(lamp(f, floorY, seat, iron));
  }
}
