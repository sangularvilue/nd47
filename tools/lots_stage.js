// &street on the test bench with buildings (tools/stage.html?bld=...): parked cars and tailgates in every lot, placed as people.js places them. window.__street holds the counts.
import * as THREE from 'three';
import { installMaterial } from '../src/materials.js';
import { Paint } from '../src/ground.js';
import { lotBays } from '../src/bays.js';
import { mulberry } from '../src/geo.js';
import { buildCars, loadCars } from '../src/cars.js';
import { layoutTailgates } from '../src/tailgate/layout.js';
import { buildTailgates, loadTailgates } from '../src/tailgate.js';

export async function build(scene, data, lite) {
  const rng = mulberry(5), set = layoutTailgates(data, { stadium: [437, -506], lawns: [], ok: () => true }), cars = [], grp = new THREE.Group();
  for (const bays of lotBays(data).values()) for (const b of bays) { if (set.isTaken(b) || rng() < 0.07) continue; const n = rng() < 0.8 ? 1 : -1; cars.push([b[0], b[1], Math.atan2(b[3] * n, b[2] * n), rng(), rng()]); }
  scene.add(grp); const pk = buildCars(cars, grp, await loadCars(lite), {}), tg = buildTailgates(set, grp, await loadTailgates(lite), { lite }), done = new Set(); grp.traverse((m) => { for (const q of [m.material].flat()) if (q && !done.has(q)) { done.add(q); installMaterial(q, null); } });
  // crossings as props.js draws them
  const z = new Paint(); for (const c of data.props) if (c.k === 'crossing') { const w = Math.max(4, c.w || 7), d = [Math.cos(c.a), Math.sin(c.a)]; for (let t = -w / 2 + 0.3; t < w / 2 - 0.2; t += 0.9) { const x = c.x - d[1] * t, y = c.y + d[0] * t; z.line([x - d[0] * 1.5, y - d[1] * 1.5], [x + d[0] * 1.5, y + d[1] * 1.5], 0.45, 0); } } const zm = z.mesh(); installMaterial(zm.material, null); zm.receiveShadow = true; scene.add(zm);
  window.__street = { grp, cars: cars.length, items: set.items.length, bays: [...lotBays(data)].filter(([a]) => a.rows).map(([a, l]) => [a.o[0], l.length, l.filter((b) => set.isTaken(b)).length]) };
  return (cam) => { pk.update(cam.position); tg.update(cam.position.x, -cam.position.z); };
}
