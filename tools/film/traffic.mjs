// Game-day traffic for the film only: cars creeping nose to tail along Moose Krause Circle, both ways, stop and go. Position is a function of
// film time alone. Same models and paint as the parked cars.
import * as THREE from 'three';
import { buildCars, loadCars } from '/src/cars.js';
import { installMaterial } from '/src/materials.js';
import { TER } from '/src/terrain.js';

const LANE = 1.75, GAP = 8.6;
export async function traffic(N, data) {
  const roads = data.roads.filter((r) => r.n === 'Moose Krause Circle' && r.p.length > 20), root = new THREE.Group(), list = [], runs = []; N.scene.add(root);
  roads.forEach((r, ri) => { for (const dir of [1, -1]) {
    const p = dir > 0 ? r.p : [...r.p].reverse(), s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const len = s[s.length - 1], n = Math.floor(len / GAP * (dir > 0 ? 0.62 : 0.4)), run = { p, s, len, cars: [], k: ri * 2 + (dir > 0 ? 0 : 1) }; let h = 13 + run.k * 31; const rnd = () => (h = (h * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { const x = p[0][0] + i * 9, y = p[0][1] + run.k * 20; run.cars.push({ i: list.length, at: (i + rnd() * 0.35) * GAP + Math.floor(i / 5) * GAP * (1.2 + rnd() * 2), off: (rnd() - 0.5) * 0.3, lag: rnd() * 0.8 }); list.push([x, y, 0, rnd(), rnd()]); }
    runs.push(run);
  } });
  const C = buildCars(list, root, await loadCars(false), { lod: [40, 130], beyond: 600, cap: 30 }); root.traverse((o) => { if (o.isMesh) installMaterial(o.material, N.csm); });
  const place = (run, q) => { const w = ((q % run.len) + run.len) % run.len; let i = 1; while (i < run.s.length - 1 && run.s[i] < w) i++; const [ax, ay] = run.p[i - 1], [bx, by] = run.p[i], L = run.s[i] - run.s[i - 1] || 1, f = (w - run.s[i - 1]) / L; return [ax + (bx - ax) * f, ay + (by - ay) * f]; };
  const go = (t, k) => 2.3 * t + 3.1 * Math.sin(t * 0.42 + k * 1.9) + 0.9 * Math.sin(t * 0.17 + k); // walking pace, now and then nearly standing
  const up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), q = new THREE.Quaternion(), qs = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), away = new THREE.Vector3(1e6, 0, 0);
  return { root, count: list.length, update(t, cam) {
    for (const run of runs) for (const c of run.cars) {
      const s = c.at + go(t + 60 - c.at / GAP * 0.35 + c.lag, run.k), [ax, ay] = place(run, s - 1.4), [bx, by] = place(run, s + 1.4), l = Math.hypot(bx - ax, by - ay) || 1, dx = (bx - ax) / l, dy = (by - ay) / l, o = LANE + c.off, x = (ax + bx) / 2 + dy * o, y = (ay + by) / 2 - dx * o, a = C.all[c.i];
      n.set(TER.h(x - 1, y) - TER.h(x + 1, y), 2, TER.h(x, y + 1) - TER.h(x, y - 1)).normalize(); q.setFromUnitVectors(up, n).multiply(qs.setFromAxisAngle(up, Math.atan2(dy, dx) + Math.PI / 2)); a.x = x; a.y = y; a.m.compose(v.set(x, TER.h(x, y) + 0.05, -y), q, one);
    }
    C.update(away); C.update(cam);
  } };
}
