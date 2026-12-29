// &street on the test bench with buildings (tools/stage.html?bld=...): parked cars and tailgates in every lot, placed as people.js places them. window.__street holds the counts.
import * as THREE from 'three';
import { installMaterial } from '../src/materials.js';
import { Paint } from '../src/ground.js';
import { crossingBars } from '../src/street_paint.js';
import { lotBays } from '../src/bays.js';
import { officers } from '../src/traffic_plan.js';
import { mulberry } from '../src/geo.js';
import { buildCars, loadCars } from '../src/cars.js';
import { layoutTailgates } from '../src/tailgate/layout.js';
import { buildTailgates, loadTailgates } from '../src/tailgate.js';

export async function build(scene, data, lite, maps) {
  const rng = mulberry(5), set = layoutTailgates(data, { stadium: [437, -506], lawns: [], ok: () => true }), cars = [], grp = new THREE.Group();
  for (const bays of lotBays(data).values()) for (const b of bays) { if (set.isTaken(b) || rng() < 0.07) continue; const n = rng() < 0.8 ? 1 : -1; cars.push([b[0], b[1], Math.atan2(b[3] * n, b[2] * n), rng(), rng()]); }
  cars.push(...officers(data)); scene.add(grp); const pk = buildCars(cars, grp, await loadCars(lite), {}), tg = buildTailgates(set, grp, await loadTailgates(lite), { lite }), done = new Set(); grp.traverse((m) => { for (const q of [m.material].flat()) if (q && !done.has(q)) { done.add(q); installMaterial(q, null); } });
  const z = new Paint(); const zs = data.props.filter((c) => c.k === 'crossing'), few = zs.map((c) => [Math.round(c.x), Math.round(c.y), c.w, crossingBars([c], z, (x, y) => maps.at(x, y)[1] < -0.2)]).filter((c) => c[3] < 3); const zm = z.mesh(); installMaterial(zm.material, null); zm.receiveShadow = true; scene.add(zm);
  window.__street = { grp, crossings: zs.length, few, cars: cars.length, items: set.items.length, bays: [...lotBays(data)].filter(([a]) => a.rows).map(([a, l]) => [a.o[0], l.length, l.filter((b) => set.isTaken(b)).length]) };
  return (cam) => { pk.update(cam.position); tg.update(cam.position.x, -cam.position.z); };
}
