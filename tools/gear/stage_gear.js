// tools/stage.html?gear=X,Y: the tailgate gear on its own, with the campus' own drawing code (src/tailgate.js). X,Y: middle of the front row, looking north at it.
import { loadTailgates, buildTailgates } from '../../src/tailgate.js';
import { installMaterial } from '../../src/materials.js';
export async function build({ scene, q }) {
  const [X, Y] = q.get('gear').split(',').map(Number), lite = q.has('lite'), gear = await loadTailgates(lite), items = [], put = (t, x, y, tint, o = {}) => items.push({ t, x: X + x, y: Y + y, a: o.a || 0, tint, k: o.k ?? 0.35, z: o.z || 0, lean: o.lean, tilt: 0, unit: 0 });
  const row = (y, l) => l.forEach(([t, tint, o], i) => put(t, (i - (l.length - 1) / 2) * 1.9, y, tint, o));
  row(0, [['cooler', '#27405f', { a: .5 }], ['coolerOpen', '#8c2a24', { a: .4 }], ['chair', '#1d3f2e', { a: .5 }], ['lawnchair', '#2f6b3f', { a: .5 }], ['kettle', '#101113', { a: .4 }], ['gas', null, { a: .3 }], ['griddle', null, { a: .3 }]]);
  row(6, [['table', null], ['cover', '#1c2b52'], ['board', '#27405f', { a: 2.6 }], ['smoker', null, { a: .3 }], ['wagon', '#8c2a24', { a: .7 }], ['radio', null], ['softcooler', '#27405f', { a: .4 }]]); put('table', -3.8, 6); put('beanbag', -1.95, 5.8, '#8c2a24', { z: 0.222 - .2 * .198 - 1, lean: [Math.sin(2.6) * .198, -Math.cos(2.6) * .198] }); put('beanbag', -1.7, 4.9, '#2d4f86', { z: -1 }); put('jug', 3.6, 7.4, '#c8571f');
  Object.keys(q.has('old') ? { burgers: 1, chips: 1, chili: 1, drinks: 1, sweets: 1 } : { burgers: 1, chips: 1, chili: 1, drinks: 1, sweets: 1 }).forEach((k, i) => { put('table', (i - 2) * 2.4, 12); if (i % 2) put('cover', (i - 2) * 2.4, 12, ['#1c2b52', '#1d4a30', '#1c2b52'][i % 3]); put('food_' + k, (i - 2) * 2.4, 12); });
  put('tent', -5, 19, '#1c2b52'); put('tent', 0, 19, '#d8a52a'); put('tent', 5, 19, '#ece6d6'); put('table', 0, 19.6); put('cover', 0, 19.6, '#8c2a24'); put('food_burgers', 0, 19.6); put('chair', -1, 18, '#1c2b52', { a: 1 }); put('chair', 1, 18, '#1c2b52', { a: -1 }); put('sandbag', -1.47, 19 - 1.47); put('bunting', 5, 19);
  const T = buildTailgates({ items: items.filter((i) => i.t !== 'softcooler' || !q.has('old')).map((i) => ({ ...i, tint: i.tint || undefined })), smoke: [] }, scene, gear, { lite, quality: 'ultra' }); scene.traverse((o) => { if (o.material?.isMeshStandardMaterial) installMaterial(o.material, null); });
  const n = {}; for (const [k, t] of Object.entries(T.types)) n[k] = t.lod.map((l) => Math.round(T.tri(l))).join('/'); console.warn('GEAR ' + JSON.stringify(n)); T.update(X, Y); return T;
}
