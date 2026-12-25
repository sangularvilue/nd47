// Which car stands where, in what colour and at what level of detail. The seven types are our own designs (tools/cars), drawn by src/cars_near.js.
import * as THREE from 'three';
import { TER } from './terrain.js';
import { loadNear, openGate, carLevels } from './cars_near.js';
import { LENS, RULES } from './instances.js';

// [colour, weight, flake]: what stands in a Midwestern car park
const PAINT = [['#e9eae8', 26, 0.05], ['#b4b8bb', 17, 0.65], ['#6a6f75', 17, 0.5], ['#0b0c0e', 13, 0.25], ['#2a4a70', 7, 0.45], ['#1b2f59', 5, 0.35], ['#7f1619', 6, 0.3], ['#6a1417', 3, 0.3], ['#8f8672', 2, 0.5], ['#2a3f33', 2, 0.35], ['#c9c3b3', 1, 0.3], ['#a04a1a', 0.5, 0.4]];
const KINDS = [['suv', 34], ['sedan', 20], ['pickup', 15], ['minivan', 11], ['hatchback', 9], ['compact', 5], ['oldsuv', 4]];
const pick = (r, list) => { let v = r * list.reduce((s, q) => s + q[1], 0); for (const q of list) if ((v -= q[1]) <= 0) return q; return list[0]; };

export const loadCars = (lite) => Promise.all(KINDS.map(([k]) => loadNear(k, lite).catch((e) => { console.warn('car failed', k, e); return null; })));

// cars: [x, y, heading, r0, r1] with two random numbers for colour and shape; a kind and a colour of PAINT may follow
export function buildCars(cars, scene, models, { lod = [24, 80], cap = 60, shadowFar = true, coat = true } = {}) {
  if (cars.some((c) => /Open$/.test(c[5]))) models = models.flatMap((m) => (m?.H?.open ? [m, openGate(m)] : [m]));
  const M = new Map(models.filter(Boolean).map((m) => [m.name, m])); if (!M.size) return { count: 0, update() {}, sizes: {} };
  const kinds = KINDS.filter((k) => M.has(k[0])), q = new THREE.Quaternion(), qs = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
  const near = new Map(), jump = (r, k) => (r + k * 0.6180339) % 1; // no twins in neighbouring bays: neither the same model nor the same colour
  const choose = (x, y, r0, r1, kind, tone) => {
    const gx = Math.round(x / 7), gy = Math.round(y / 7), by = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of near.get((gx + a) + ',' + (gy + b)) || []) if (Math.hypot(o.x - x, o.y - y) < 6.6) by.push(o);
    let k, col; for (let t = 0; t < 14; t++) { k = pick(jump(r1, t), kinds)[0]; if (!by.some((o) => o.k === k)) break; } for (let t = 0; t < 14; t++) { col = pick(jump(r0, t), PAINT); if (!by.some((o) => o.col === col && Math.hypot(o.x - x, o.y - y) < 3.4)) break; }
    if (M.has(kind)) k = kind; if (tone) col = PAINT.find((p) => p[0] === tone) || col; const c = gx + ',' + gy; if (!near.has(c)) near.set(c, []); near.get(c).push({ x, y, k, col }); return [k, col]; };
  const all = cars.map(([x, y, h, r0, r1, kind, tone], i) => {
    const g = TER.h(x, y); n.set(TER.h(x - 1, y) - TER.h(x + 1, y), 2, TER.h(x, y + 1) - TER.h(x, y - 1)).normalize(); // sit on the slope
    q.setFromUnitVectors(up, n).multiply(qs.setFromAxisAngle(up, h + Math.PI / 2)); const m = new THREE.Matrix4().compose(p.set(x, g + 0.045, -y), q, one), [k, col] = choose(x, y, r0, r1, kind, tone); c.set(col[0]);
    const f = 0.9 + ((i * 7919) % 97) / 97 * 0.2, dirt = ((i * 104729) % 101) / 101; return { x, y, k, m, look: [c.r * f, c.g * f, c.b * f].map((v) => Math.min(255, Math.round(Math.sqrt(v) * 255))).concat(Math.round((0.10 + dirt * dirt * dirt * 0.8) * 255)) };
  });
  const sets = {};
  for (const [name, car] of M) {
    const list = all.filter((a) => a.k === name), S = sets[name] = { list, long: car.H.size[2], ...carLevels(car, list.length, { cap: Math.min(cap, 12), coat, shadowFar }) }; scene.add(...new Set(S.L.flatMap((b) => (b.twin ? [b.m, b.twin] : [b.m]))), S.ground);
  }
  const last = new THREE.Vector3(1e9, 0, 0), m4 = new THREE.Matrix4(), first = new Float32Array(16); let lens = 0;
  return { count: all.length, sizes: Object.fromEntries([...M].map(([k, v]) => [k, v.size])), all, update(cam, moved) {
    if (!moved && last.distanceToSquared(cam) < 6 && Math.abs(LENS.k / lens - 1) < 0.05) return; last.copy(cam); lens = LENS.k;
    let r0 = lod[0], c = 0; for (const k in sets) if (sets[k].L[0].twin) for (const a of sets[k].list) { // how far the twelfth nearest car is, of whatever kind
      const d = Math.hypot(a.x - cam.x, a.y + cam.z), N = Math.min(cap, 12); if (d >= lod[0] || (c >= N && d >= first[N - 1])) continue; let i = Math.min(c, N - 1); while (i > 0 && first[i - 1] > d) { first[i] = first[i - 1]; i--; } first[i] = d; if (++c >= N) r0 = first[N - 1]; }
    for (const k in sets) { const S = sets[k], { list, L } = S, N = L[0].twin ? L[0].size : 0, dot = L[3] ? S.long * lens / RULES.speck : 1e9; for (const b of L) b.n = 0; S.gn = 0; // the close-up mesh goes to the few nearest cars only
        for (const a of list) { const d = Math.hypot(a.x - cam.x, a.y + cam.z), b = L[N && d <= r0 && L[0].n < N && d < lod[0] ? 0 : d < lod[1] ? 1 : d < dot ? 2 : 3]; a.m.toArray(b.m.instanceMatrix.array, b.n * 16); b.look.array.set(a.look, b.n * 4); if (a.brake) b.look.array[b.n * 4 + 3] = 255; b.n++; if (d < 110 && S.gn < S.ground.instanceMatrix.count) S.ground.setMatrixAt(S.gn++, m4.multiplyMatrices(a.m, S.lift)); }
        for (const b of L) { b.m.count = b.n; b.m.visible = b.n > 0; b.m.instanceMatrix.needsUpdate = b.look.needsUpdate = true; if (b.twin) { b.twin.count = b.n; b.twin.visible = b.n > 0; } } S.ground.count = S.gn; S.ground.instanceMatrix.needsUpdate = true; }
  } };
}
