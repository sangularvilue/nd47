// What lies and creeps under the trees of the Grotto: surface roots round the old trunks, ivy on the crest of the rock, on the bank beside it and round the boulders.
// Where the photographs show ivy is followed, how far each patch reaches is by eye; the roots are assumed.
import * as THREE from 'three';
import { mulberry } from '../geo.js';
import { WOOD, FLIGHTS, toLocal, toPlan, onFlight, courtDist, frame, topAt, fbm, lerp, ss, X0 } from './plan.js';

// trunks that stand on the hillside, in local x and z, with the radius of the foot
export const STEMS = WOOD.map(([x, y, h, kind]) => ({ at: toLocal(x, y), r: 0.045 + h * (/hemlock|spruce/.test(kind) ? 0.014 : 0.017), ever: /hemlock|spruce/.test(kind), h }));
// how far a spot is under evergreens, 0 to 1: needles lie there, and few leaves
export const needles = (x, z) => { let m = 0; for (const s of STEMS) if (s.ever) m = Math.max(m, ss(1.25, 0.35, Math.hypot(s.at[0] - x, s.at[1] - z) / (0.8 + s.h * 0.24))); return m; };
const onStep = (x, z, m) => FLIGHTS.some((f) => { const [s, t] = onFlight(f, ...toPlan(x, z)); return s > -1 && s < f.L + 0.6 && Math.abs(t) < f.hw + m; });

export function buildRoots(H, on, map) {
  const P = [], N = [], U = [], C = [], I = [], rng = mulberry(77), S = 6;
  for (const s of STEMS) {
    const [X, Z] = s.at; if (X < H.x0 + 1 || X > H.x1 - 1 || Z < H.z0 + 1 || Z > H.z1 - 1 || s.h < 7) continue;
    const n = 4 + Math.floor(rng() * 3), a0 = rng() * 6.283;
    for (let k = 0; k < n; k++) {
      let a = a0 + (k + 0.6 * (rng() - 0.5)) / n * 6.283, x = X + Math.cos(a) * s.r * 0.5, z = Z + Math.sin(a) * s.r * 0.5; const L = (0.7 + 1.5 * rng()) * (0.5 + s.r * 2.6), m = 9, b = P.length / 3, r0 = s.r * (0.3 + 0.16 * rng()), dip = rng() * 6.283; let rows = 0;
      for (let i = 0; i <= m; i++) {
        const f = i / m, r = r0 * (1 - f) ** 1.25 + 0.008, y = on(x, z); if (y == null || courtDist(x, z) < 0.12 || onStep(x, z, 0.15)) break;
        const c = Math.cos(a), q = Math.sin(a), h = y + r * (0.45 - 1.1 * f * f + 0.55 * Math.sin(f * 9 + dip) * f) + 0.06 * ss(0.25, 0, f), shade = 0.75 + 0.35 * fbm(x * 5, z * 5);
        for (let j = 0; j <= S; j++) { const u = -0.35 + (j / S) * 3.84, e = Math.cos(u) * r, v = Math.sin(u) * r * 0.85; P.push(x - q * e, h + v, z + c * e); N.push(-q * Math.cos(u), Math.sin(u), c * Math.cos(u)); U.push(j / S * 0.5 + k * 0.13, f * L * 0.8); C.push(shade, shade * 0.94, shade * 0.86); }
        rows++; a += (rng() - 0.5) * 0.75; x += Math.cos(a) * L / m; z += Math.sin(a) * L / m;
      }
      for (let i = 0; i + 1 < rows; i++) for (let j = 0; j < S; j++) { const p = b + i * (S + 1) + j, o = p + S + 1; I.push(p, p + 1, o, p + 1, o + 1, o); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, color: map ? 0xffffff : 0x4b4038, vertexColors: true, roughness: 1 })); o.castShadow = o.receiveShadow = true; o.name = 'grotto roots'; return o;
}

// A mat of ivy: runners that wander out from the middle with leaves on both sides, every leaf tipped outwards; 0.9 m across, z is out of the surface, y up it
function mat(seed, runners, long) {
  const r = mulberry(seed), P = [], N = [], U = [], C = [], I = [];
  for (let i = 0; i < runners; i++) {
    let a = i / runners * 6.283 + r() * 0.6, x = 0, y = 0; const n = Math.round(long * (0.6 + 0.6 * r()));
    for (let k = 0; k < n; k++) {
      a += (r() - 0.5) * 0.55; x += Math.cos(a) * 0.043; y += Math.sin(a) * 0.043; const f = k / n, s = (0.062 + 0.045 * r()) * (1 - 0.45 * f), d = a + (k % 2 ? 1 : -1) * (0.5 + 0.7 * r()), c = Math.cos(d), q = Math.sin(d), z = 0.02 + 0.05 * r() * (1 - f * 0.7), up = 0.1 + 0.45 * r(), roll = (r() - 0.5) * 0.7, b = P.length / 3, g = (0.62 + 0.5 * r()) * lerp(0.8, 1.15, f);
      for (const [u, v] of [[-0.5, 0], [0.5, 0], [-0.5, 1], [0.5, 1]]) { P.push(x + c * v * s - q * u * s, y + q * v * s + c * u * s, z + v * s * up + u * s * roll); N.push(-c * up * 0.8 + q * roll, -q * up * 0.8 - c * roll, 1); U.push(u + 0.5, v); C.push(g, g, g); } I.push(b, b + 1, b + 3, b, b + 3, b + 2);
    }
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); o.setIndex(I); return o;
}
export function buildIvy(map, rocks, ground, free) {
  const spots = [], rng = mulberry(311), B = new THREE.Matrix4(), v = (a) => new THREE.Vector3(...a);
  const put = (p, up, out, s) => { const n = v(out).normalize(), t = v(up).addScaledVector(n, -v(up).dot(n)).normalize(), e = new THREE.Vector3().crossVectors(t, n), a = (rng() - 0.5) * 1.2, x = e.clone().multiplyScalar(Math.cos(a)).addScaledVector(t, Math.sin(a)), y = t.clone().multiplyScalar(Math.cos(a)).addScaledVector(e, -Math.sin(a)); spots.push(B.clone().makeBasis(x.multiplyScalar(s), y.multiplyScalar(s), n.multiplyScalar(s)).setPosition(...p)); };
  // over the crest from behind: thick on the back, a fringe over the edge above the arch and at the left end, the face of the rock left as it is
  for (let i = 0; i < 260 && spots.length < 95; i++) { const u = lerp(X0 + 1, 6.4, rng()), T = topAt(u), over = 0.75 * ss(0.5, 0.72, fbm(u * 0.55 + 4, 2.7)), s = T + lerp(-over, 1.5, rng() ** 0.8), F = frame(u, s); if (fbm(u * 0.7 + 11, s * 0.5) < 0.42) continue; put([F.p[0] + F.N[0] * 0.08, F.p[1] + F.N[1] * 0.08, F.p[2] + F.N[2] * 0.08], F.V, F.N, 0.6 + 0.6 * rng()); }
  // over the boulders right of the rock and on the banks at both ends
  for (const q of rocks) { if (q.y != null || q.r < 0.36 || q.pale || q.x < 6.9 || q.x > 17 || rng() < 0.45) continue; const a = rng() * 6.283, k = 0.35 + 0.35 * rng(), x = q.x + Math.cos(a) * q.r * k, z = q.z + Math.sin(a) * q.r * k; put([x, ground(q.x, q.z) + q.b * (0.62 + 0.3 * (1 - k)), z], [Math.cos(a) * -1, 0.4, Math.sin(a) * -1], [Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6], 0.5 + 0.5 * rng()); }
  for (let i = 0; i < 9000 && spots.length < 330; i++) { const x = lerp(-21, 17, rng()), z = lerp(-8, 3, rng()); if (!free(x, z) || courtDist(x, z) < 0.35 || fbm(x * 0.42 + 21, z * 0.42) < 0.54) continue; const e = 0.25; put([x, ground(x, z) + 0.01, z], [0.2, 0.3, -1], [ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)], 0.7 + 0.7 * rng()); }
  const leaf = new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.62, envMapIntensity: 0.8 }), depth = new THREE.MeshDepthMaterial({ map, alphaTest: 0.45, depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), out = new THREE.Group(), c = new THREE.Color();
  leaf.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '')).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= 2.8;'); };
  for (let k = 0; k < 3; k++) { const S = spots.filter((_, i) => i % 3 === k), m = new THREE.InstancedMesh(mat(50 + k, 9, 11), leaf, S.length); S.forEach((q, i) => { m.setMatrixAt(i, q); m.setColorAt(i, c.setHSL(0.25 + 0.06 * rng(), 0.2 + 0.2 * rng(), 0.6 + 0.2 * rng()).multiplyScalar(2.2)); }); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = depth; m.computeBoundingSphere(); m.name = 'grotto ivy'; out.add(m); }
  return out;
}
