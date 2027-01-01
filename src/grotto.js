// The Grotto of Our Lady of Lourdes, rebuilt stone by stone from photographs: a mound of mortared granite fieldstones round a wide low cave, Our Lady in
// her niche, votive racks, fence and kneeler, the altar on its dark steps, a bank of loose boulders, and a court of sandstone flags.
//   grotto/plan.js      outline, arch, court, planting: the numbers            grotto/stones.js    fieldstones, voussoirs, mortar, cave
//   grotto/stairs.js    the steps on either side
//   grotto/court.js     the flags                                              grotto/fittings.js  candles, fence, altar, statues
// Position, height and direction come from the lidar. Local frame: +z out of the rock (west), +x to the south.
import { small } from './small.js';
import * as THREE from 'three';
import { mulberry } from './geo.js';
import { place } from './places.js';
import { TER } from './terrain.js';
import { SURF } from './surface.js';
import { claim } from './extras/walks.js';
import { patch } from './materials.js';
import { spray } from './eztrees.js';
import { COURT, CAVE_END, CLEAR, BED, DAIS, daisStep, clamp, ss, lerp, fbm, topAt, toPlan, toLocal, inBed, inRing, NICHE, SLOT, X0, FLIGHTS, onFlight, nosing, stepTop, flightRing, flightPoint, courtDist, pathDist } from './grotto/plan.js';
import { Rocks, boulder, layWall, buildWall, buildMortar, buildCave, buildHollow, bakeGlow, rockSkin } from './grotto/stones.js';
import { buildCourt, damp } from './grotto/court.js';
import { buildStairs } from './grotto/stairs.js';
import { buildRoots, buildIvy, needles } from './grotto/floor.js';
import { buildCandles, buildFence, buildAltar, buildStatues, FENCE, FZ, ALTAR, LECTERN } from './grotto/fittings.js';

claim(COURT.map((p) => (p[0] === CAVE_END ? [CAVE_END + 2.2, p[1]] : p))); // at the top level: walks are planned before anything here is built
for (const f of FLIGHTS) claim(flightRing(f));

const DIR = new URL('../assets/grotto/', import.meta.url).href;

export function buildGrotto(p, scene, world, facing, T) {
  const g = new THREE.Group(), lite = T.lite, floorY = TER.h(-104, p[1]) + 0.04, waits = [], loader = new THREE.TextureLoader(), files = {};
  const load = (f, srgb) => files[f] || (files[f] = (() => { let done; waits.push(new Promise((r) => { done = r; })); const t = loader.load(DIR + (small(lite) && f !== 'ivy' ? '512/' : '') + f + '.webp', done, undefined, done); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; })());
  const tex = (id, rep = 1) => { const c = load(id + '_c', true), n = load(id + '_n'), k = (t) => { if (rep === 1) return t; const q = t.clone(); q.repeat.set(rep, rep); waits.push(new Promise((r) => { const w = () => (t.image ? (q.needsUpdate = true, r()) : setTimeout(w, 50)); w(); })); return q; }; const nn = k(n); return { map: k(c), normalMap: nn }; };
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
    if (x > 10.5 && z > 0) h = lerp(ground(x, z) - 0.09, h, ss(-0.3, 0.45, courtDist(x, z))); if (x > 9.6 && x < 10.9 && daisStep(x, z)) h = -0.15; else if (x < -10.4 || x > 10.5) h = Math.max(h, ground(x, z) + 0.06 * ss(0, 0.4, courtDist(x, z)) - (FLIGHTS.some((f) => { const [s, t] = onFlight(f, ...toPlan(x, z)); return Math.abs(t) < f.hw && s > 0 && s < f.L; }) ? 0.3 : 0)); const p = open(x, z); return p < 3 ? lerp(ground(x, z) + 0.03, h, ss(1.5, 3, p)) : h;
  };
  const H = { x0: -29, x1: 21, z0: -13.5, z1: 10 }, rim = (x, z) => Math.min(x - H.x0, H.x1 - x, z - H.z0, H.z1 - z), hillAt = (x, z) => lerp(ground(x, z) + 0.03, bank(x, z), ss(0.4, 2.4, rim(x, z)));
  const fade = (x, z) => Math.min(ss(1.4, 3.6, open(x, z)), ss(0, 2.4, rim(x, z))); // how much of the litter lies: it thins out into the grass
  const onHill = (x, z) => { if (x < H.x0 || x > H.x1 || z < H.z0 || z > H.z1) return false; if (open(x, z) < 1.4) return false; if (x > -10.4 && x < 10.5) { if ((x > X0 && x < 6.3 && z > -1.5) || (x >= 6.3 && z > DAIS.back + 0.15 && (x < 9.6 || daisStep(x - 0.45, z) || courtDist(x, z) < -0.3)) || (x <= X0 && z > -0.1)) return false; } else if (courtDist(x, z) < -0.35) return false; return !FLIGHTS.some((f) => { const [s, t] = onFlight(f, ...toPlan(x, z)); return Math.abs(t) < f.hw - 0.5 && s > 0.4 && s < f.L - 0.1; }); };
  const PALE = [[3.35, 10.6, 0.54, 0.2], [3.45, 9.5, 0.4, 0.42], [5.2, 10.6, 0.55, 0.55], [6.2, 9.4, 0.5, 0.6], [4.75, 9.0, 0.3, 0.6]]; // the whitish stones at the edge of the bed, [x, z, r, how high]: one bumps into the large ones
  const k = buildCandles(g, lite), { cands, lit } = k; g.rotation.y = facing; g.position.set(p[0], floorY, -p[1]); g.name = 'grotto'; scene.add(g); g.userData.placed?.();

  const court = SURF.mesh(buildCourt(null, floorY)); court.rotation.copy(g.rotation); court.position.copy(g.position); // one stands on it from the start
  // ---------- everything there is to see but the candles: brought when its turn comes ----------
  place('The Grotto', [p[0], p[1], 32], function* (into) {
  const g = new THREE.Group(); g.rotation.y = facing; g.position.set(p[0], floorY, -p[1]); g.name = 'grotto stones';
  // the normal map carries roughness in blue; three rebuilds z from x and y
  const rockMat = (color, normal = 1.2, extra = {}, skin = {}) => { const m = new THREE.MeshStandardMaterial({ ...tex('granite'), color, vertexColors: true, roughness: 1, normalScale: new THREE.Vector2(normal, normal), ...extra }); m.userData.packed = true; rockSkin(m, skin); return m; };
  const stone = rockMat(0xffffff, 1.0), sooty = rockMat(0xffffff, 1.0, { envMapIntensity: 0.5 }, { age: 0 }), mortar = rockMat(0xffffff, 0.6, {}, { rep: 1.1, age: 0.6 });
  stone.color.setRGB(0.95, 0.98, 1.01);

  const lods = function* (make, at) { const l = new THREE.LOD(), first = lite ? 1 : 0; for (let i = first; i < 3; i++) { l.addLevel(make(i), i === first ? 0 : at[i - 1], 0.08); yield; } g.add(l); };
  const cells = layWall(), pick = mulberry(5);
  const candlelit = (m) => { bakeGlow(m.geometry, 0.8); return m; };
  yield* lods((k) => candlelit(buildWall(cells, k, stone)), [24, 60]); yield; g.add(candlelit(buildMortar(lite ? 0.2 : 0.14, mortar)));
  yield; yield* lods((k) => buildCave(k, sooty), [16, 45]);
  yield* lods((k) => { const q = new THREE.Group(); q.add(buildHollow(NICHE, 1.0, stone, 0.35, k), buildHollow(SLOT, 0.8, stone, 0.12, k)); return q; }, [24, 60]);
  { const st = lite ? 0.7 : 0.4, nu = Math.round((H.x1 - H.x0) / st), nv = Math.round((H.z1 - H.z0) / st), pos = [], id = new Map(), idx = [], ok = new Uint8Array((nu + 1) * (nv + 1)), X = (i) => lerp(H.x0, H.x1, i / nu), Z = (j) => lerp(H.z0, H.z1, j / nv);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) ok[j * (nu + 1) + i] = onHill(X(i), Z(j)) ? 1 : 0;
    const V = (k) => { let v = id.get(k); if (v == null) { const x = X(k % (nu + 1)), z = Z(Math.floor(k / (nu + 1))); id.set(k, v = pos.length / 3); pos.push(x, hillAt(x, z), z); } return v; };
    yield; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (ok[a] + ok[b] + ok[c] + ok[d] < 4) continue; idx.push(V(a), V(c), V(b), V(b), V(c), V(d)); }
    const m = new THREE.Mesh(litterSheet(pos, idx, (x, z) => { const f = fade(x, z); return f + (f > 0.999 ? needles(x, z) : 0); }), litterMat(T)); m.castShadow = m.receiveShadow = true; m.name = 'grotto hillside'; g.add(m); }
  yield; { let map = null; if (!lite) { let done; waits.push(new Promise((r) => { done = r; })); map = loader.load(DIR + '../tex/bark_pine_diff.webp', done, undefined, done); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; } g.add(buildRoots(H, (x, z) => (onHill(x, z) ? hillAt(x, z) : null), map)); }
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
    for (const [x, z, r, f] of PALE) put(x, z, r, f, 0, { pale: 1 });
    for (let t = 0; t < 700; t++) { const a = rng() * 6.283, q = Math.sqrt(rng()), x = BED.x + Math.cos(a) * q * (BED.a - 0.05), z = BED.z + Math.sin(a) * q * (BED.b - 0.05), r = 0.05 + rng() ** 2 * 0.15; if (free(x, z, r, 1.0)) put(x, z, r, 0.6, 0, { cob: 1 }); } }
  yield;
  const seat = (q) => (q.y != null ? q.y + (q.x > 2 && q.z > 8 ? ground(q.x, q.z) + 0.03 : 0) : hillAt(q.x, q.z));
  yield* lods((k) => { const R = new Rocks(); for (const q of rocks) { if (k && q.r < [0, 0.09, 0.2][k]) continue; const rng = mulberry(q.seed), e = 0.3, n = q.y == null ? [bank(q.x - e, q.z) - bank(q.x + e, q.z), 2 * e, bank(q.x, q.z - e) - bank(q.x, q.z + e)] : [0, 1, 0], l = Math.hypot(...n), N = [n[0] / l * 0.45, lerp(1, n[1] / l, 0.45), n[2] / l * 0.45], m = Math.hypot(...N); for (let i = 0; i < 3; i++) N[i] /= m; const c = Math.cos(q.yaw), s = Math.sin(q.yaw), d = c * N[0] + s * N[2]; let U = [c - d * N[0], -d * N[1], s - d * N[2]]; const ul = Math.hypot(...U); U = U.map((v) => v / ul); const V = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]]; boulder(R, { p: [q.x, seat(q) + q.b * (0.3 - (q.sink ?? (q.y == null && q.r < 0.3 ? 0.22 : 0))), q.z], U, V, N }, q.a, q.c, q.b, rng, { lod: Math.min(2, k + (q.r < 0.48 ? 1 : 0) + (q.cob ? 1 : 0)), moss: q.pale || q.cob ? 0.1 : 0.5, ...(q.pale ? { tone: [1.2, 1.16, 1.08] } : {}) }); } return R.mesh(stone); }, [22, 55]);

  // creeping juniper and yew between the boulders, and here and there a low box: mats of short sprays (assets/grotto/cover.webp) that lie over each other and
  // rise a little in the middle, standing close enough to run together
  yield; { const sprays = [[0, 0.5], [0.5, 0.5], [0, 0], [0.5, 0]], plant = (kinds, n, seed, size, rise) => { const r = mulberry(seed), pos = [], nor = [], uv = [], idx = []; for (let i = 0; i < n; i++) { const q = Math.sqrt((i + 0.5) / n), a = i * 2.39996 + r() * 0.8, X = Math.cos(a) * q * 0.8, Z = Math.sin(a) * q * 0.8, y = rise * (1 - q * q) * (0.6 + 0.6 * r()), d = a + (r() - 0.5) * 1.7, c = Math.cos(d), s = Math.sin(d), L = size * (0.75 + 0.5 * r()), up = L * lerp(0.55, 0.12, q) * (0.5 + r()), w = L * 0.44, roll = (r() - 0.5) * 0.5 * w, [u0, v0] = sprays[kinds[i % kinds.length]], b = pos.length / 3;
        for (const [t, h] of [[0, 0], [1, up]]) for (const k of [-1, 1]) { pos.push(X + c * t * L - s * k * w, y + 0.02 + h + k * roll, Z + s * t * L + c * k * w); nor.push(X * 0.9 + c * t * 0.35, 1, Z * 0.9 + s * t * 0.35); uv.push(u0 + 0.25 + k * 0.235, v0 + 0.015 + 0.47 * t); } idx.push(b, b + 1, b + 3, b, b + 3, b + 2); }
      const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.setIndex(idx); return o; };
    const map = load('cover', true), leaf = new THREE.MeshStandardMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75, envMapIntensity: 0.8 }), depth = new THREE.MeshDepthMaterial({ map, alphaTest: 0.4, depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    leaf.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '')).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= 2.8;'); }; // both sides of a spray take the light of the whole plant
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), N = new THREE.Vector3(), tilt = new THREE.Quaternion();
    for (const [kinds, n, size, rise, want, s0, s1, seed] of [[[0, 1], lite ? 22 : 50, 0.32, 0.2, lite ? 80 : 150, 0.5, 1.0, 3], [[2, 3, 3], lite ? 14 : 30, 0.3, 0.42, lite ? 30 : 60, 0.28, 0.5, 4]]) {
      const im = new THREE.InstancedMesh(plant(kinds, n, seed, size, rise), leaf, want); let k = 0;
      for (let t = 0; t < 30000 && k < want; t++) { const x = lerp(-24.5, 18.5, pick()), z = lerp(-9, 6, pick()), far = x < -12 && pick() < 0.45; if (far || (x > -8.4 && x < 6.9) || !onHill(x, z) || fbm(x * 0.55 + seed * 3, z * 0.55) < (kinds[0] ? 0.5 : 0.53) || fade(x, z) < 0.6 || (x < -10.4 || x > 10.9 ? courtDist(x, z) < 0.25 : z > 0.1)) continue;
        const sc = lerp(s0, s1, pick()); if (beside(x, z, sc * 0.4) || rocks.some((r) => (r.x - x) ** 2 + (r.z - z) ** 2 < (r.r * 0.85 + sc * 0.12) ** 2)) continue; N.set(bank(x - 0.3, z) - bank(x + 0.3, z), 0.6, bank(x, z - 0.3) - bank(x, z + 0.3)).normalize(); tilt.setFromUnitVectors(up, N); q.setFromAxisAngle(up, pick() * 6.28).premultiply(tilt); im.setMatrixAt(k, m.compose(new THREE.Vector3(x, bank(x, z) - 0.01, z), q, new THREE.Vector3(sc, sc, sc))); im.setColorAt(k++, kinds[0] ? c.setHSL(0.26 + pick() * 0.05, 0.12 + pick() * 0.12, 0.3 + pick() * 0.14) : c.setHSL(0.3 + pick() * 0.18, 0.1 + pick() * 0.14, 0.62 + pick() * 0.24)); }
      im.count = k; im.castShadow = im.receiveShadow = true; im.customDepthMaterial = depth; im.computeBoundingSphere(); g.add(im); yield; } }
  if (!lite) { yield; g.add(buildIvy(load('ivy', true), rocks, bank, (x, z) => onHill(x, z) && fade(x, z) > 0.7 && !beside(x, z, 0.35))); yield; }
  yield;
  // ---------- court and bed ----------
  const flag = new THREE.MeshStandardMaterial({ ...tex('sandstone'), vertexColors: true, color: 0xffffff, roughness: 1, normalScale: new THREE.Vector2(0.55, 0.55) }); packed(flag); damp(flag); flag.color.setRGB(1.36, 1.24, 1.03); court.material = flag; court.rotation.set(0, 0, 0); court.position.set(0, 0, 0); g.add(court);
  { const n = 48, pos = [BED.x, ground(BED.x, BED.z) + 0.13, BED.z], uv = [BED.x / 2, BED.z / 2], idx = []; for (let r = 1; r <= 4; r++) for (let i = 0; i < n; i++) { const a = i / n * 6.283, k = r / 4, x = BED.x + Math.cos(a) * BED.a * k, z = BED.z + Math.sin(a) * BED.b * k; pos.push(x, ground(x, z) + lerp(0.13, 0.02, k ** 3), z); uv.push(x / 2, z / 2); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(0, 1 + j, 1 + i); for (let r = 0; r < 3; r++) { const a = 1 + r * n, b = a + n; idx.push(a + i, a + j, b + i, a + j, b + j, b + i); } } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(idx); G.computeVertexNormals(); const m = new THREE.Mesh(G, new THREE.MeshStandardMaterial(T.scan?.gray_rocks ? T.scan.set('gray_rocks', 1, { color: 0xb3a08a }) : { color: 0x5a5044, roughness: 1 })); m.receiveShadow = true; g.add(m); }
  yield;
  // ---------- fittings ----------
  buildFence(g, k.iron); buildAltar(g, tex, k.iron); yield; buildStatues(g); yield; buildStairs(g, floorY, k.iron, hillAt, lite);
  into.add(g); yield Promise.all(waits);
  }, scene);


  // ---------- what you can bump into, stand on and use ----------
  const Q = (x, z) => toPlan(x, z), solid = (...r) => world.colliders.push({ o: r.map(([x, z]) => Q(x, z)).reverse(), hl: [], n: 'Grotto' }), rect = (x, z, w, d) => solid([x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]);
  solid([-13, 0.2], [-8.6, 0.35], [-3.85, 0.4], [-3.85, -5], [-13, -5]); solid([3.7, 0.45], [4.2, 1.0], [4.5, 2.35], [5.6, 2.3], [6.3, 0.95], [7, 0.45], [10.55, 0.4], [10.6, 4.1], [15.3, -0.9], [15.3, -5], [3.7, -5]); solid([-3.85, -2.0], [3.7, -2.0], [3.7, -5], [-3.85, -5]); // wall and bank, with the cave let in
  for (const s of k.solids) solid(...s); for (const [[ax, az], [bx, bz]] of FENCE) { const l = Math.hypot(bx - ax, bz - az), nx = (bz - az) / l * 0.05, nz = -(bx - ax) / l * 0.05; solid([ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]); }
  rect(-3.12, FZ + 0.36, 9.95, 0.24); rect(-3.05, 1.55, 0.95, 0.5); rect(3.35, 1.1, 0.8, 0.5); rect(ALTAR.x, ALTAR.z, 1.3, 0.75); rect(-0.4, 2.55, 0.8, 0.9);
  for (const [x, z, r] of PALE) if (r > 0.4) solid(...[0, 1, 2, 3, 4, 5].map((i) => [x + Math.cos(-i * 1.0472) * r * 1.05, z + Math.sin(-i * 1.0472) * r * 0.95]));
  const c0 = Q(DAIS.x - DAIS.a, DAIS.z + DAIS.b), c1 = Q(DAIS.x + DAIS.a, DAIS.back), grounds = [{ x0: Math.min(c0[0], c1[0]), x1: Math.max(c0[0], c1[0]), y0: Math.min(c0[1], c1[1]), y1: Math.max(c0[1], c1[1]), h: (x, y) => { const n = daisStep(...toLocal(x, y)); return n ? floorY + n * DAIS.rise : null; } }];
  for (const f of FLIGHTS) { // up and down the steps between the rails, and on the hillside beside them
    const R = flightRing(f, 0, 0), xs = R.map((q) => q[0]), ys = R.map((q) => q[1]); grounds.push({ x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), h: (x, y) => { const [s, t] = onFlight(f, x, y); return Math.abs(t) <= f.hw ? stepTop(f, s) : null; } });
    const end = f.cuts.at(-1) + 0.16; for (const m of [-1, 1]) world.colliders.push({ o: [[-0.16, f.hw - 0.12], [end, f.hw - 0.12], [end, f.hw - 0.04], [-0.16, f.hw - 0.04]].map(([s, t]) => flightPoint(f, s, t * m)), hl: [], n: '' }); }
  { const [a, b] = [Q(H.x1, H.z1), Q(H.x0, H.z0)]; grounds.push({ x0: a[0], y0: a[1], x1: b[0], y1: b[1], h: (x, y) => { const q = toLocal(x, y); return (q[0] > X0 - 1 && q[0] < 10.9 && q[1] > -5.6) || !onHill(...q) ? null : floorY + hillAt(...q); } }); }
  const at = cands.map(([x, , z]) => Q(x, z)), candles = { // votives that can still be lit: nearest one within r of a visitor
    unlit(x, y, r) { let b = -1, bd = r * r; for (let i = 0; i < at.length; i++) { if (lit[i]) continue; const d = (at[i][0] - x) ** 2 + (at[i][1] - y) ** 2; if (d < bd) { bd = d; b = i; } } return b; }, light: k.light };
  void clamp; void inBed; void inRing;
  return { x: p[0], y: p[1], candles, grounds, bank: (x, y) => { const q = toLocal(x, y); return onHill(...q) || ((q[0] - BED.x) / BED.a) ** 2 + ((q[1] - BED.z) / BED.b) ** 2 < 1; }, clear: [...CLEAR.map(([x, z, r]) => [...Q(x, z), r]), ...FLIGHTS.flatMap((f) => [-0.5, 2, 4.5, 7, 9.5, 12].filter((s) => s < f.L + 0.5).map((s) => [...flightPoint(f, s, 0), 2.6]))], group: g, get ready() { return Promise.all(waits); } };
}

// our normal maps keep roughness in the blue channel, so rebuild z and read the roughness from the same texel
function packed(m) {
  const own = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * texture2D(normalMap, vNormalMapUv).b;').replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0', 'vec3(texture2D( normalMap, vNormalMapUv ).xy * 2.0 - 1.0, 1.0)').replace('mapN.xy *= normalScale;', 'mapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy))); mapN.xy *= normalScale;')); };
  (m.userData.patches || (m.userData.patches = [])).push(own); m.userData.key = (m.userData.key || '') + '|grottoPacked';
}

// The hillside's ground. Its picture is laid on from above, or from the side where the slope is steep, so that nothing is drawn out long; `edge` thins it out.
function litterSheet(pos, idx, fade) {
  const E = [], G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setIndex(idx); G.computeVertexNormals(); const N = G.attributes.normal.array, P = [], M = [], U = [], I = [], ids = new Map();
  for (let i = 0; i < idx.length; i += 3) { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { x += N[idx[i + k] * 3]; y += N[idx[i + k] * 3 + 1]; z += N[idx[i + k] * 3 + 2]; } const side = Math.abs(y) > 1.9 ? 0 : Math.abs(x) > Math.abs(z) ? 1 : 2; // 1.9 of 3: about 50 degrees
    for (let k = 0; k < 3; k++) { const v = idx[i + k], key = v * 3 + side; let n = ids.get(key); if (n == null) { ids.set(key, n = E.length); const [a, b, c] = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]]; P.push(a, b, c); M.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); U.push((side === 1 ? c : a) / 2.6, (side ? -b : c) / 2.6); E.push(fade(a, c)); } I.push(n); } }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(M, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); o.setAttribute('edge', new THREE.Float32BufferAttribute(E, 1)); o.setIndex(I); return o;
}
// Grey-brown soil and old needles, damp in patches, with this autumn's leaves strewn over it out of the same picture as under the maples (src/ambient.js).
function litterMat(T) {
  const m = new THREE.MeshStandardMaterial({ ...(T.scan?.forest_leaves_02 ? T.scan.set('forest_leaves_02', 1, { color: 0xffffff }) : { color: 0x8a7a66, roughness: 1 }), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  return patch(m, 'grottoLitter', (sh) => {
    const none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true; sh.uniforms.uFallen = { value: spray.litter || none };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float edge; varying float vEdge; varying vec2 vLit;').replace('#include <uv_vertex>', '#include <uv_vertex>\n vEdge = edge; vLit = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uFallen; varying float vEdge; varying vec2 vLit; float gh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float gn(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + 1.0), f.x), f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float gl = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)), big = gn(vLit * 2.1 + 3.0) * 0.6 + gn(vLit * 5.7) * 0.4, fine = gn(vLit * 23.0) * 0.5 + gn(vLit * 61.0) * 0.5;
        diffuseColor.rgb = mix(diffuseColor.rgb, gl * vec3(1.16, 0.97, 0.78), 0.62) * mix(0.3, 0.62, big);
        float nd = clamp(vEdge - 1.0, 0.0, 1.0) * smoothstep(0.2, 0.5, big + 0.25 * vEdge - 0.25), px = max(length(dFdx(vLit)), length(dFdy(vLit))), st = 0.0; // under evergreens old needles, laid criss-cross, rust on top and grey-brown below, with bare earth where they are thin
        for (int i = 0; i < 4; i++) { float a = float(i) * 0.83 + 0.4; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * vLit; st = max(st, gn(q * vec2(34.0, 420.0) + float(i) * 17.0) * (0.7 + 0.1 * float(i))); }
        st = mix(smoothstep(0.42, 0.8, st), 0.5, smoothstep(0.0009, 0.004, px)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.052, 0.034, 0.022), vec3(0.2, 0.118, 0.066), st) * (0.55 + 0.9 * big), nd * 0.85);
        vec4 lf = texture2D(uFallen, vLit + vec2(0.37, 0.11)); float th = mix(0.86, 0.3, smoothstep(0.25, 0.75, gn(vLit * 1.3 + 9.0) * 0.6 + big * 0.4)) + 0.42 * nd, on = smoothstep(th - 0.03, th + 0.03, lf.a), kind = gh(vec2(floor(lf.a * 61.0), 7.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, lf.rgb * mix(vec3(0.34, 0.21, 0.11), mix(vec3(0.52, 0.31, 0.09), vec3(0.36, 0.12, 0.05), step(0.72, kind)), step(0.45, kind)) * 1.7, on);
        if (vEdge < 0.995 && vEdge + (big * 0.45 + fine * 0.4 + on * 0.3 + gl - 0.75) * 0.8 < 0.5) discard;`);
  });
}
