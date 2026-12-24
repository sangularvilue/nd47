// Tailgate gear: canopies, chairs, tables with a spread, coolers, grills, flags, bins, bean-bag boards. One instanced draw per kind and detail level.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Field, tentShape, chairShape, coolerShape, ballShape, flagCloth, boardShape, spreadShape, clothTop, buildSmoke, piece, join, rod } from './gear.js';

export function buildTailgates(set, scene, gear, { lite = false } = {}) {
  const box = (x, y, z, s, r) => new RoundedBoxGeometry(x, y, z, s, r), F = [], add = (lods, items, o) => { if (lods && items.length) F.push(new Field(lods, items, scene, o)); }, k = lite ? 0.45 : 1, copy = (l) => l.map((i) => ({ ...i }));
  const t0 = tentShape(), t1 = tentShape(true), c0 = chairShape(), c1 = chairShape(true);
  add([t0.cloth, t1.cloth], set.tents, { cloth: true, dist: [55 * k], cull: 1500 }); add([t0.frame, t1.frame], copy(set.tents), { dist: [35 * k], cull: 260 * k });
  add([c0.cloth, c1.cloth], set.chairs, { cloth: true, dist: [32 * k], cull: 170 * k }); add([c0.frame, c1.frame], copy(set.chairs), { dist: [28 * k], cull: 90 * k });
  add([coolerShape(box)], set.coolers, { cull: 110 * k }); add([ballShape()], set.balls, { cull: 45 * k }); add([boardShape()], set.boards, { cull: 140 * k });
  add([clothTop()], set.tables.filter((t) => t.cover), { cloth: true, cull: 170 * k }); add([spreadShape(box)], set.tables.filter((t) => t.food).map((t) => ({ ...t, z: 0.752 })), { cull: 55 * k });
  add([join([piece(new THREE.CylinderGeometry(0.018, 0.028, 5.4, 10), '#c9ccce', { r: 0.35, m: 0.7, y: 2.7 }), piece(new THREE.SphereGeometry(0.04, 10, 8), '#c9a24a', { r: 0.3, m: 0.8, y: 5.43 }), piece(new THREE.BoxGeometry(0.5, 0.05, 0.07), '#3a3c3f', { r: 0.7, y: 0.025 }), piece(new THREE.BoxGeometry(0.07, 0.05, 0.5), '#3a3c3f', { r: 0.7, y: 0.025 })])], set.flags, { cull: 260 * k });
  { const g = flagCloth(1.5, 0.9, 20); g.translate(0.02, 4.42, 0); add([g], copy(set.flags).map((f) => ({ ...f, a: -0.35 })), { cloth: true, cull: 420 * k }); }
  if (gear) { add(gear.table, copy(set.tables), { dist: [18 * k, 45 * k], cull: 170 * k }); add(gear.kettle, set.kettles, { dist: [18 * k, 50 * k], cull: 130 * k }); add(gear.gas, set.gas, { dist: [18 * k, 50 * k], cull: 130 * k }); add(gear.bin, set.bins, { dist: [32 * k], cull: 150 * k }); }
  const smoke = buildSmoke(set.smoke, scene, lite ? 5 : 14);
  return { fields: F, smoke, update(x, y) { for (const f of F) f.update(x, y); } };
}
