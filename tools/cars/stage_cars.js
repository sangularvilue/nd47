// tools/stage.html?cars=X,Y: a car park sample. At X,Y one car (kind=, col=), 14 m east the same with its tailgate open, 40 m north a row in all colours (all: of all types; turn: tails to the sun), farther north a full car park.
import * as THREE from 'three';
import { loadCars, buildCars } from '../../src/cars.js';
import { installMaterial } from '../../src/materials.js';
export async function build({ scene, q }) {
  const [X, Y] = q.get('cars').split(',').map(Number), col = q.get('col') || '#6a6f75', kind = q.get('kind') || 'suv', h = (q.has('turn') ? 1 : -1) * Math.PI / 2, list = [[X, Y, h, .1, .1, kind, col], [X + 14, Y, h, .1, .1, kind + 'Open', q.get('col2') || '#e9eae8']];
  ['#e9eae8', '#0b0c0e', '#6a6f75', '#b4b8bb', '#7f1619', '#2a4a70', '#1b2f59', '#8f8672', '#2a3f33'].forEach((c, i) => list.push([X - 10 + i * 2.75, Y + 40, h, .1, .1, q.has('all') ? ['minivan', 'hatchback', 'pickup', 'compact', 'oldsuv', 'sedan', 'suv'][i % 7] : kind, c])); if (!q.has('few')) for (let r = 0; r < 6; r++) for (let i = 0; i < 26; i++) list.push([X - 36 + i * 2.75, Y + 58 + r * 11 + (i % 7) * .04, h + (r & 1) * Math.PI, (i * .377 + r * .61) % 1, (i * .731 + r * .27) % 1]);
  const C = buildCars(list, scene, await loadCars(q.has('lite')), q.has('lite') ? { lod: [6, 28], cap: 6, coat: false, shadowFar: false } : { lod: (q.get('lod') || '26,85').split(',').map(Number), cap: 70 }); scene.traverse((o) => { if (o.material?.isMeshStandardMaterial) installMaterial(o.material, null); if (o.material?.color?.getHex() === 0x4c5a30) o.material.color.set(0x5b5a57); });
  // the stage has no per-pass copies (src/instances.js): give the shadow pass the closed shell here
  scene.traverse((o) => { const I = o.userData.instances?.closed; if (!I) return; let was; o.onBeforeShadow = (r, m, c, sc, g) => { was = g.index; g.index = I; }; o.onAfterShadow = (r, m, c, sc, g) => { g.index = was; }; });
  return C;
}
