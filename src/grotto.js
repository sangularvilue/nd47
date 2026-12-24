// The Grotto of Our Lady of Lourdes, rebuilt stone by stone from photographs: a mound of mortared granite fieldstones round a wide low cave, Our Lady in
// her niche, votive racks, fence and kneeler, the altar on its dark steps, a bank of loose boulders, and a court of sandstone flags.
//   grotto/plan.js      outline, arch, court, planting: the numbers            grotto/stones.js    fieldstones, voussoirs, mortar, cave
//   grotto/stairs.js    the steps on either side
//   grotto/court.js     the flags                                              grotto/fittings.js  candles, fence, altar, statues
// Position, height and direction come from the lidar. Local frame: +z out of the rock (west), +x to the south.
import * as THREE from 'three';
import { mulberry } from './geo.js';
import { TER } from './terrain.js';
import { claim } from './extras/walks.js';
import { COURT, CAVE_END, CLEAR, BED, DAIS, daisStep, clamp, ss, lerp, fbm, topAt, toPlan, toLocal, inBed, inRing, NICHE, SLOT, X0, FLIGHTS, onFlight, nosing, stepTop, flightRing, flightPoint, courtDist, pathDist } from './grotto/plan.js';
import { Rocks, boulder, layWall, buildWall, buildMortar, buildCave, buildHollow, bakeGlow, rockSkin } from './grotto/stones.js';
import { buildCourt, damp } from './grotto/court.js';
import { buildStairs } from './grotto/stairs.js';
import { buildCandles, buildFence, buildAltar, buildStatues, FENCE, FZ, ALTAR, LECTERN, BENCH } from './grotto/fittings.js';

claim(COURT.map((p) => (p[0] === CAVE_END ? [CAVE_END + 2.2, p[1]] : p))); // at the top level: walks are planned before anything here is built
for (const f of FLIGHTS) claim(flightRing(f));

const DIR = new URL('../assets/grotto/', import.meta.url).href;

export function buildGrotto(p, scene, world, facing, T) {
  const g = new THREE.Group(), lite = T.lite, floorY = TER.h(-104, p[1]) + 0.04, waits = [], loader = new THREE.TextureLoader(), files = {};
  const load = (f, srgb) => files[f] || (files[f] = (() => { let done; waits.push(new Promise((r) => { done = r; })); const t = loader.load(DIR + (lite ? '512/' : '') + f + '.webp', done, undefined, done); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; })());
  const tex = (id, rep = 1) => { const c = load(id + '_c', true), n = load(id + '_n'), k = (t) => { if (rep === 1) return t; const q = t.clone(); q.repeat.set(rep, rep); waits.push(new Promise((r) => { const w = () => (t.image ? (q.needsUpdate = true, r()) : setTimeout(w, 50)); w(); })); return q; }; const nn = k(n); return { map: k(c), normalMap: nn }; };
  // the normal map carries roughness in blue; three rebuilds z from x and y
  const rockMat = (color, normal = 1.2, extra = {}, skin = {}) => { const m = new THREE.MeshStandardMaterial({ ...tex('granite'), color, vertexColors: true, roughness: 1, normalScale: new THREE.Vector2(normal, normal), ...extra }); m.userData.packed = true; rockSkin(m, skin); return m; };
  const stone = rockMat(0xffffff, 1.0), sooty = rockMat(0xffffff, 1.0, { envMapIntensity: 0.5 }, { age: 0 }), mortar = rockMat(0xffffff, 0.6, {}, { rep: 1.1, age: 0.6 });
  stone.color.setRGB(0.95, 0.98, 1.01);

  const lods = (make, at) => { const l = new THREE.LOD(), first = lite ? 1 : 0; for (let i = first; i < 3; i++) l.addLevel(make(i), i === first ? 0 : at[i - 1], 0.08); g.add(l); return l; };
  const cells = layWall(), pick = mulberry(5);
  const candlelit = (m) => { bakeGlow(m.geometry, 0.8); return m; };
  lods((k) => candlelit(buildWall(cells, k, stone)), [24, 60]); g.add(candlelit(buildMortar(lite ? 0.2 : 0.14, mortar)));
  lods((k) => buildCave(k, sooty), [16, 45]);
  lods((k) => { const q = new THREE.Group(); q.add(buildHollow(NICHE, 1.0, stone, 0.35, k), buildHollow(SLOT, 0.8, stone, 0.12, k)); return q; }, [24, 60]);

  // ---------- the bank: natural ground carried over the back of the cave and down beside the wall ----------
  const natural = (x, z) => { const q = toPlan(x, z); return TER.t.uncut(...q) - floorY; }, ground = (x, z) => TER.h(...toPlan(x, z)) - floorY;
  const oldBank = (x, z) => {
    const N = natural(x, z), inWall = ss(X0 - 0.6, X0 + 0.8, x) * ss(7.3, 6.7, x) * ss(-0.7, -1.7, z), toe = lerp(0.35, 4.2, ss(10.4, 12.6, x)), ramp = Math.min(N, 0.3 + Math.max(0, toe - z) * 1.22), T0 = lerp(Math.min(N, topAt(x) - 0.9), N, ss(-2.4, -6, z));
    let h = lerp(ramp, Math.max(T0, lerp(topAt(x) - 0.95, N, ss(-1.6, -5.5, z))), inWall); h += 0.16 * (fbm(x * 0.8, z * 0.8) - 0.5); if (h < ground(x, z) + 0.12) h = ground(x, z) + 0.12; return h;
  };
  // Beyond the rock it is a hillside: the lidar's slope with some life in it, brought down to the edge of the court and up to the treads of the steps.
  const beside = (x, z, r = 0) => FLIGHTS.some((f) => { const [s, t] = onFlight(f, ...toPlan(x, z)); return Math.abs(t) < f.hw + (f.cheeks && s < f.cuts[f.runs[0]] ? 0.36 : 0.05) + r && s > -1.4 - r && s < f.L + 0.8; }) || pathDist(...toPlan(x, z)) < 1.5 + r;
  const open = (x, z) => { const q = toPlan(x, z), [s, t] = onFlight(FLIGHTS[0], ...q); return Math.min(pathDist(...q), s > 9 || x < 10 ? 9 : 5.4 + FLIGHTS[0].hw + t); }; // metres to the walks at the heads and, south of the altar, to the lawn
  const bank = (x, z) => {
    const w = Math.max(ss(-9.6, -11.6, x), ss(10.6, 12.6, x)); let h = w < 1 ? oldBank(x, z) : 0;
    if (w > 0) { const d = courtDist(x, z), g = ground(x, z), e = Math.min(natural(x, z) + 0.05, Math.max(0, d) * 1.1) + 0.5 * (fbm(x * 0.42 + 9, z * 0.42) - 0.5) * ss(0, 1.5, d); h = lerp(h, Math.max(e, g + lerp(-0.06, 0.12, ss(0, 0.9, d))), w); }
    for (const f of FLIGHTS) { const [s, t] = onFlight(f, ...toPlan(x, z)), u = Math.abs(t) - f.hw; if (u > 2.6 || s < -1 || s > f.L + 1.4) continue; h = lerp(h, nosing(f, Math.min(s, f.L)) - floorY - (u < 0 && s < f.L ? 0.45 : 0.1) + 0.05 * (fbm(x * 2, z * 2) - 0.5), (1 - ss(0.15, 2.4, u)) * ss(-1, 0.1, s) * ss(f.L + 1.4, f.L + 0.2, s)); }
    if (x > 10.5 && z > 0) h = lerp(ground(x, z) - 0.09, h, ss(-0.3, 0.45, courtDist(x, z))); if (x > 9.6 && x < 10.9 && daisStep(x, z)) h = -0.15; else if (x < -10.4 || x > 10.5) h = Math.max(h, ground(x, z) + 0.06 * ss(0, 0.4, courtDist(x, z)) - (FLIGHTS.some((f) => { const [s, t] = onFlight(f, ...toPlan(x, z)); return Math.abs(t) < f.hw && s > 0 && s < f.L; }) ? 0.3 : 0)); const p = open(x, z); return p < 3 ? lerp(ground(x, z) - 0.12, h, ss(1.4, 2.8, p)) : h;
  };
  const H = { x0: -29, x1: 21, z0: -13.5, z1: 10 }, hillAt = (x, z) => lerp(ground(x, z) - 0.12, bank(x, z), ss(0, 1.8, Math.min(x - H.x0, H.x1 - x, z - H.z0, H.z1 - z)));
  const onHill = (x, z) => { if (x < H.x0 || x > H.x1 || z < H.z0 || z > H.z1) return false; if (open(x, z) < 1.4) return false; if (x > -10.4 && x < 10.5) { if ((x > X0 && x < 6.3 && z > -1.5) || (x >= 6.3 && z > DAIS.back + 0.15 && (x < 9.6 || daisStep(x - 0.45, z) || courtDist(x, z) < -0.3)) || (x <= X0 && z > -0.1)) return false; } else if (courtDist(x, z) < -0.35) return false; return !FLIGHTS.some((f) => { const [s, t] = onFlight(f, ...toPlan(x, z)); return Math.abs(t) < f.hw - 0.5 && s > 0.4 && s < f.L - 0.1; }); };
  { const st = lite ? 0.7 : 0.4, nu = Math.round((H.x1 - H.x0) / st), nv = Math.round((H.z1 - H.z0) / st), pos = [], uv = [], id = new Map(), idx = [], ok = new Uint8Array((nu + 1) * (nv + 1)), X = (i) => lerp(H.x0, H.x1, i / nu), Z = (j) => lerp(H.z0, H.z1, j / nv);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) ok[j * (nu + 1) + i] = onHill(X(i), Z(j)) ? 1 : 0;
    const V = (k) => { let v = id.get(k); if (v == null) { const x = X(k % (nu + 1)), z = Z(Math.floor(k / (nu + 1))); id.set(k, v = pos.length / 3); pos.push(x, hillAt(x, z), z); uv.push(x / 2.6, z / 2.6); } return v; };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (ok[a] + ok[b] + ok[c] + ok[d] < 4) continue; idx.push(V(a), V(c), V(b), V(b), V(c), V(d)); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(idx); G.computeVertexNormals(); const m = new THREE.Mesh(G, new THREE.MeshStandardMaterial(T.scan?.forest_leaves_02 ? T.scan.set('forest_leaves_02', 1, { color: 0x5d5a50 }) : { color: 0x3a3021, roughness: 1 })); m.castShadow = m.receiveShadow = true; m.name = 'grotto hillside'; g.add(m); }
  // loose boulders over the bank, along the foot of the wall and round the bed
  const rocks = []; { const rng = mulberry(21), free = (x, z, r, k = 0.82) => rocks.every((q) => Math.hypot(q.x - x, q.z - z) > (q.r + r) * k), put = (x, z, r, flatness = 0.72, y = null, o = {}) => rocks.push({ x, z, r, a: r * (0.95 + rng() * 0.45), c: r * (0.8 + rng() * 0.3), b: r * (flatness + rng() * 0.22), y, yaw: rng() * 3.14, seed: rng() * 1e6 | 0, ...o });
    for (const [x, z, r] of [[8.4, -0.75, 0.52], [9.6, -1.1, 0.72], [10.9, -0.5, 0.62], [8.0, -2.1, 0.62], [9.2, -2.9, 0.66], [10.7, -2.5, 0.7], [7.9, -0.05, 0.36], [6.9, 0.55, 0.42], [11.9, 0.6, 0.66], [12.6, -1.6, 0.62]]) put(x, z, r);
    for (const [r0, r1, n] of [[0.42, 0.6, 400], [0.24, 0.38, 900], [0.12, 0.2, 700]]) for (let t = 0; t < n; t++) { const x = lerp(7.5, 14, rng()), z = lerp(-6.4, 3.4, rng()), r = lerp(r0, r1, rng()); if (z > lerp(0.25, 3.6, ss(10.8, 12.6, x)) || rng() < 0.25 * ss(-2, -6, z) || (z < -3.8 && x < 9.8) || beside(x, z, r * 0.75) || !free(x, z, r, 0.8)) continue; put(x, z, r); }
    for (let t = 0; t < 500; t++) { const x = lerp(4.1, 6.7, rng()), z = lerp(0.55, 2.3, rng()), r = 0.13 + rng() ** 2 * 0.24; if (Math.abs(x - LECTERN.x) < 0.3 + r && Math.abs(z - LECTERN.z) < 0.24 + r) continue; if (free(x, z, r, 0.86) && !daisStep(x, z - r * 0.3) && (x > 4.35 || z < 1.2)) put(x, z, r, 0.7, 0.45 * ss(2.4, 1.2, z)); }
    for (let y = 0.5, i = 0; y < 6.4; y += 0.52, i++) for (const z of [-0.95, -1.65, -2.35]) if (y > 0.4 + Math.max(0, -0.6 - z) * 1.1) rocks.push({ x: 7.0 + rng() * 0.22 - 0.07 * y, z: z - 0.05 * y + (i & 1) * 0.3, r: 0.36, a: 0.34 + rng() * 0.12, b: 0.27 + rng() * 0.08, c: 0.36 + rng() * 0.1, y: y - 0.1, yaw: rng() * 0.8, seed: rng() * 1e6 | 0 }); // the end of the wall, turned into the bank
    for (let t = 0; t < 400; t++) { const x = lerp(-13, -8.6, rng()), z = lerp(-4, 0.4, rng()), r = 0.16 + rng() ** 2 * 0.4; if (free(x, z, r, 0.95)) put(x, z, r); }
    // half-buried boulders on the hillside, and fieldstones packed along the steps
    for (const f of FLIGHTS) for (const [r0, r1, n, u1, big] of f.cheeks ? [[0.36, 0.66, 34, 3.6, 1], [0.18, 0.32, 90, 2.4, 0], [0.07, 0.15, 360, 1.5, 0]] : [[0.3, 0.6, 30, 3.0, 1], [0.14, 0.26, 90, 2.0, 0]]) for (let t = 0; t < n; t++) { const r = lerp(r0, r1, rng()), u = f.hw + (f.cheeks ? 0.1 : 0.05) + r * 0.8 + rng() ** 1.5 * u1, [x, z] = toLocal(...flightPoint(f, lerp(-0.2, f.L - 0.4, rng()), rng() < 0.5 ? u : -u)); if (beside(x, z, r * 0.75) || courtDist(x, z) < r * 0.6 || (x > 6 && x < 10.9 && z > -0.5) || !free(x, z, r, big ? 1.1 : 0.88)) continue; put(x, z, r, big ? 0.6 : 0.7, null, { sink: big ? 0.22 : 0.1, cob: r < 0.2 ? 1 : 0 }); }
    for (let t = 0; t < 60; t++) { const x = lerp(-20, -10.5, rng()), z = lerp(-9, 1.5, rng()), r = 0.2 + rng() ** 2 * 0.5; if (courtDist(x, z) > r && !beside(x, z, r) && free(x, z, r, 1.5)) put(x, z, r, 0.6, null, { sink: 0.25 }); }
    for (const [x, z, r, f] of [[3.35, 10.6, 0.54, 0.2], [3.45, 9.5, 0.4, 0.42], [5.2, 10.6, 0.55, 0.55], [6.2, 9.4, 0.5, 0.6], [4.75, 9.0, 0.3, 0.6]]) put(x, z, r, f, 0, { pale: 1 });
    for (let t = 0; t < 700; t++) { const a = rng() * 6.283, q = Math.sqrt(rng()), x = BED.x + Math.cos(a) * q * (BED.a - 0.05), z = BED.z + Math.sin(a) * q * (BED.b - 0.05), r = 0.05 + rng() ** 2 * 0.15; if (free(x, z, r, 1.0)) put(x, z, r, 0.6, 0, { cob: 1 }); } }
  const seat = (q) => (q.y != null ? q.y + (q.x > 2 && q.z > 8 ? ground(q.x, q.z) + 0.03 : 0) : hillAt(q.x, q.z));
  lods((k) => { const R = new Rocks(); for (const q of rocks) { if (k && q.r < [0, 0.09, 0.2][k]) continue; const rng = mulberry(q.seed), e = 0.3, n = q.y == null ? [bank(q.x - e, q.z) - bank(q.x + e, q.z), 2 * e, bank(q.x, q.z - e) - bank(q.x, q.z + e)] : [0, 1, 0], l = Math.hypot(...n), N = [n[0] / l * 0.45, lerp(1, n[1] / l, 0.45), n[2] / l * 0.45], m = Math.hypot(...N); for (let i = 0; i < 3; i++) N[i] /= m; const c = Math.cos(q.yaw), s = Math.sin(q.yaw), d = c * N[0] + s * N[2]; let U = [c - d * N[0], -d * N[1], s - d * N[2]]; const ul = Math.hypot(...U); U = U.map((v) => v / ul); const V = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]]; boulder(R, { p: [q.x, seat(q) + q.b * (0.3 - (q.sink ?? (q.y == null && q.r < 0.3 ? 0.22 : 0))), q.z], U, V, N }, q.a, q.c, q.b, rng, { lod: Math.min(2, k + (q.r < 0.48 ? 1 : 0) + (q.cob ? 1 : 0)), moss: q.pale || q.cob ? 0.1 : 0.5, ...(q.pale ? { tone: [1.2, 1.16, 1.08] } : {}) }); } return R.mesh(stone); }, [22, 55]);

  // low evergreens and creeping green between the boulders: sprays of yew and box (assets/grotto/cover.webp) lying out from the middle of each plant
  { const sprays = [[0, 0.5], [0.5, 0.5], [0, 0], [0.5, 0]], plant = (kinds, n, seed, lift) => { const r = mulberry(seed), pos = [], nor = [], uv = [], idx = []; for (let i = 0; i < n; i++) { const a = i * 2.39996 + r() * 0.5, c = Math.cos(a), s = Math.sin(a), up = lift * (0.35 + 0.9 * (i / n)), L = lerp(1, 0.55, i / n) * (0.8 + 0.4 * r()), w = 0.36 * L, [u0, v0] = sprays[kinds[i % kinds.length]], b = pos.length / 3;
        for (const [t, h] of [[0.04, 0.03], [0.55, up * 0.85], [1, up * 0.7]]) for (const q of [-1, 1]) { pos.push(c * t * L - s * q * w, h * L, s * t * L + c * q * w); nor.push(c * t * 0.7 - s * q * 0.25, 1, s * t * 0.7 + c * q * 0.25); uv.push(u0 + 0.25 + q * 0.235, v0 + 0.015 + 0.47 * t); } idx.push(b, b + 1, b + 3, b, b + 3, b + 2, b + 2, b + 3, b + 5, b + 2, b + 5, b + 4); }
      const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.setIndex(idx); return o; };
    const map = load('cover', true), leaf = new THREE.MeshStandardMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75, envMapIntensity: 0.8 }), depth = new THREE.MeshDepthMaterial({ map, alphaTest: 0.4, depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    leaf.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '')); }; // both sides of a spray take the light of the whole plant
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), N = new THREE.Vector3(), tilt = new THREE.Quaternion();
    for (const [kinds, n, lift, want, s0, s1, seed] of [[[0, 1], lite ? 7 : 11, 0.5, lite ? 90 : 230, 0.42, 0.85, 3], [[2, 3, 3], lite ? 5 : 8, 0.32, lite ? 130 : 400, 0.2, 0.42, 4]]) {
      const im = new THREE.InstancedMesh(plant(kinds, n, seed, lift), leaf, want); let k = 0;
      for (let t = 0; t < 30000 && k < want; t++) { const x = lerp(-24.5, 18.5, pick()), z = lerp(-9, 6, pick()), far = x < -12 && pick() < 0.45; if (far || (x > -8.4 && x < 6.9) || !onHill(x, z) || fbm(x * 0.55 + seed * 3, z * 0.55) < (kinds[0] ? 0.42 : 0.5) || (x < -10.4 || x > 10.9 ? courtDist(x, z) < 0.25 : z > 0.1)) continue;
        const sc = lerp(s0, s1, pick()); if (beside(x, z, sc * 0.4) || rocks.some((r) => (r.x - x) ** 2 + (r.z - z) ** 2 < (r.r * 0.85 + sc * 0.12) ** 2)) continue; N.set(bank(x - 0.3, z) - bank(x + 0.3, z), 0.6, bank(x, z - 0.3) - bank(x, z + 0.3)).normalize(); tilt.setFromUnitVectors(up, N); q.setFromAxisAngle(up, pick() * 6.28).premultiply(tilt); im.setMatrixAt(k, m.compose(new THREE.Vector3(x, bank(x, z) - 0.01, z), q, new THREE.Vector3(sc, sc, sc))); im.setColorAt(k++, c.setHSL(0.25 + pick() * 0.06, 0.06 + pick() * 0.16, (kinds[0] ? 0.34 : 0.62) + pick() * 0.22)); }
      im.count = k; im.castShadow = im.receiveShadow = true; im.customDepthMaterial = depth; im.computeBoundingSphere(); g.add(im); } }

  // ---------- court and bed ----------
  const flag = new THREE.MeshStandardMaterial({ ...tex('sandstone'), vertexColors: true, color: 0xffffff, roughness: 1, normalScale: new THREE.Vector2(0.55, 0.55) }); packed(flag); damp(flag); flag.color.setRGB(1.32, 1.32, 1.32); g.add(buildCourt(flag, floorY));
  { const n = 48, pos = [BED.x, ground(BED.x, BED.z) + 0.13, BED.z], uv = [BED.x / 2, BED.z / 2], idx = []; for (let r = 1; r <= 4; r++) for (let i = 0; i < n; i++) { const a = i / n * 6.283, k = r / 4, x = BED.x + Math.cos(a) * BED.a * k, z = BED.z + Math.sin(a) * BED.b * k; pos.push(x, ground(x, z) + lerp(0.13, 0.02, k ** 3), z); uv.push(x / 2, z / 2); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(0, 1 + j, 1 + i); for (let r = 0; r < 3; r++) { const a = 1 + r * n, b = a + n; idx.push(a + i, a + j, b + i, a + j, b + j, b + i); } } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(idx); G.computeVertexNormals(); const m = new THREE.Mesh(G, new THREE.MeshStandardMaterial(T.scan?.gray_rocks ? T.scan.set('gray_rocks', 1, { color: 0xb3a08a }) : { color: 0x5a5044, roughness: 1 })); m.receiveShadow = true; g.add(m); }

  // ---------- fittings ----------
  const k = buildCandles(g, lite), { cands, lit } = k; buildFence(g, k.iron); const top = buildAltar(g, tex, k.iron); buildStatues(g); buildStairs(g, floorY, k.iron, hillAt, lite);
  g.rotation.y = facing; g.position.set(p[0], floorY, -p[1]); g.name = 'grotto'; scene.add(g);

  // ---------- what you can bump into, stand on and use ----------
  const Q = (x, z) => toPlan(x, z), solid = (...r) => world.colliders.push({ o: r.map(([x, z]) => Q(x, z)).reverse(), hl: [], n: 'Grotto' }), rect = (x, z, w, d) => solid([x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]);
  solid([-13, 0.2], [-8.6, 0.35], [-3.85, 0.4], [-3.85, -5], [-13, -5]); solid([3.7, 0.45], [4.2, 1.0], [4.5, 2.35], [5.6, 2.3], [6.3, 0.95], [7, 0.45], [10.55, 0.4], [10.6, 4.1], [15.3, -0.9], [15.3, -5], [3.7, -5]); solid([-3.85, -2.0], [3.7, -2.0], [3.7, -5], [-3.85, -5]); // wall and bank, with the cave let in
  for (const s of k.solids) solid(...s); for (const [[ax, az], [bx, bz]] of FENCE) { const l = Math.hypot(bx - ax, bz - az), nx = (bz - az) / l * 0.05, nz = -(bx - ax) / l * 0.05; solid([ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]); }
  rect(-3.12, FZ + 0.36, 9.95, 0.24); rect(-3.05, 1.55, 0.95, 0.5); rect(3.35, 1.1, 0.8, 0.5); rect(ALTAR.x, ALTAR.z, 1.3, 0.75); rect(BENCH.x, BENCH.z - 0.05, 1.5, 0.5); rect(-0.4, 2.55, 0.8, 0.9);
  for (const q of rocks) if (q.pale && q.r > 0.4) solid(...[0, 1, 2, 3, 4, 5].map((i) => [q.x + Math.cos(-i * 1.0472) * q.r * 1.05, q.z + Math.sin(-i * 1.0472) * q.r * 0.95]));
  const c0 = Q(DAIS.x - DAIS.a, DAIS.z + DAIS.b), c1 = Q(DAIS.x + DAIS.a, DAIS.back), grounds = [{ x0: Math.min(c0[0], c1[0]), x1: Math.max(c0[0], c1[0]), y0: Math.min(c0[1], c1[1]), y1: Math.max(c0[1], c1[1]), h: (x, y) => { const n = daisStep(...toLocal(x, y)); return n ? floorY + n * DAIS.rise : null; } }];
  for (const f of FLIGHTS) { // up and down the steps between the rails, and on the hillside beside them
    const R = flightRing(f, 0, 0), xs = R.map((q) => q[0]), ys = R.map((q) => q[1]); grounds.push({ x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), h: (x, y) => { const [s, t] = onFlight(f, x, y); return Math.abs(t) <= f.hw ? stepTop(f, s) : null; } });
    const end = f.cuts.at(-1) + 0.16; for (const m of [-1, 1]) world.colliders.push({ o: [[-0.16, f.hw - 0.12], [end, f.hw - 0.12], [end, f.hw - 0.04], [-0.16, f.hw - 0.04]].map(([s, t]) => flightPoint(f, s, t * m)), hl: [], n: '' }); }
  { const [a, b] = [Q(H.x1, H.z1), Q(H.x0, H.z0)]; grounds.push({ x0: a[0], y0: a[1], x1: b[0], y1: b[1], h: (x, y) => { const q = toLocal(x, y); return (q[0] > X0 - 1 && q[0] < 10.9 && q[1] > -5.6) || !onHill(...q) ? null : floorY + hillAt(...q); } }); }
  const at = cands.map(([x, , z]) => Q(x, z)), candles = { // votives that can still be lit: nearest one within r of a visitor
    unlit(x, y, r) { let b = -1, bd = r * r; for (let i = 0; i < at.length; i++) { if (lit[i]) continue; const d = (at[i][0] - x) ** 2 + (at[i][1] - y) ** 2; if (d < bd) { bd = d; b = i; } } return b; }, light: k.light };
  void top; void clamp; void inBed; void inRing;
  return { x: p[0], y: p[1], candles, grounds, clear: [...CLEAR.map(([x, z, r]) => [...Q(x, z), r]), ...FLIGHTS.flatMap((f) => [-0.5, 2, 4.5, 7, 9.5, 12].filter((s) => s < f.L + 0.5).map((s) => [...flightPoint(f, s, 0), 2.6]))], seat: { p: Q(BENCH.x, BENCH.z + 0.02), stand: Q(BENCH.x, BENCH.z + 0.62) }, group: g, ready: Promise.all(waits) };
}

// our normal maps keep roughness in the blue channel, so rebuild z and read the roughness from the same texel
function packed(m) {
  const own = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * texture2D(normalMap, vNormalMapUv).b;').replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0', 'vec3(texture2D( normalMap, vNormalMapUv ).xy * 2.0 - 1.0, 1.0)').replace('mapN.xy *= normalScale;', 'mapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy))); mapN.xy *= normalScale;')); };
  (m.userData.patches || (m.userData.patches = [])).push(own); m.userData.key = (m.userData.key || '') + '|grottoPacked';
}
