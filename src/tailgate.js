// Draws the tailgates laid out in tailgate/layout.js: one batched draw for everything solid (each thing in two to four stages of detail, culled one
// by one), one for the flags, one for the smoke.
import * as THREE from 'three';
import { TER } from './terrain.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Field, flagCloth, buildSmoke, loadGear } from './gear.js';
import { Q, PAT, merge, loadSurfaces, solidMaterial } from './extras/dressing/kit.js';
import { loadCloth, football, cloth } from './extras/dressing/models.js';
import { printSheet } from './extras/dressing/sheets.js';
import * as S from './tailgate/shapes.js';

// the pieces made by tools/gear (canopy, table, cloth, seats, cold boxes, grills, food, boards): two or three stages each, already in the attributes of the kit's material
async function loadPieces() {
  const b = await (await fetch(new URL('../assets/props/tailgate.bin', import.meta.url))).arrayBuffer(); await MeshoptDecoder.ready; const n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), out = {};
  const dec = (n1, size, [o, l], how) => { const a = new Uint8Array(n1 * size); MeshoptDecoder.decodeGltfBuffer(a, n1, size, new Uint8Array(b, 4 + n + o, l), how); return a; };
  for (const [k, lods] of Object.entries(H)) out[k] = lods.map((h) => { const p = new Int16Array(dec(h.n, 8, h.p, 'ATTRIBUTES').buffer), q = new Int8Array(dec(h.n, 4, h.q, 'ATTRIBUTES').buffer), u = new Int16Array(dec(h.n, 4, h.u, 'ATTRIBUTES').buffer), P = new Float32Array(h.n * 3), U = new Float32Array(h.n * 2); for (let i = 0; i < h.n; i++) { for (let j = 0; j < 3; j++) { P[i * 3 + j] = p[i * 4 + j] / 8000; } U[i * 2] = u[i * 2] / 2000; U[i * 2 + 1] = u[i * 2 + 1] / 2000; }
    const g = new THREE.BufferGeometry(), A = (name, a, s, nrm) => g.setAttribute(name, new THREE.BufferAttribute(a, s, nrm)); A('position', P, 3); A('normal', q, 4, true); A('uv', U, 2); A('aC', dec(h.n, 4, h.c, 'ATTRIBUTES'), 4, true); A('aP', dec(h.n, 4, h.x, 'ATTRIBUTES'), 4, true); g.setIndex(new THREE.BufferAttribute(new Uint32Array(dec(h.i, 4, h.ix, 'TRIANGLES').buffer), 1)); return g; });
  return out;
}
let SURF = null;
export async function loadTailgates(lite) { const [g, old, s] = await Promise.all([loadPieces(), loadGear(), loadSurfaces(lite), loadCloth()]); SURF = s; return { ...old, ...g }; }

export function buildTailgates(L, scene, gear, { lite = false, quality = 'ultra' } = {}) {
  if (!SURF) return { fields: [], update() {} };
  const few = lite || quality === 'low', K = lite ? 0.45 : few ? 0.6 : 1, geo = [], near = few ? -1 : 1;
  const cut = (f, d) => { Q.hi = d >= 0.99; Q.d = d; const g = merge(f().flat(Infinity).filter(Boolean)); Q.hi = true; Q.d = 1; geo.push(g); return geo.length - 1; };
  // type: near shape, distances at which it gives way (near -> middle -> plain), and where it goes out of sight
  const kind = (f, [a, b], cull, far = null, mid = 0.42) => { const lod = [], dist = []; if (near > 0) { lod.push(cut(f, 1)); dist.push(a); } lod.push(cut(f, mid)); if (far) { dist.push(b * K); lod.push(far()); } else { const m = lod.length - 1, l = cut(f, 0.12); if (geo[l].index.count < 0.7 * geo[lod[m]].index.count) { dist.push(Math.max(16, cull * 0.3) * K); lod.push(l); } else geo.pop(); } return { lod, dist, cull: cull * K }; };
  // the same for a packed piece; far: a plain shape made here, for things seen across the whole car park
  const pack = (k, a, cull, far = null) => { const ids = gear[k].slice(few ? 1 : 0).map((g) => geo.push(g) - 1); if (far) ids.push(far()); return { lod: ids, dist: a.slice(few ? 1 : 0).map((d) => d * K), cull: cull * K }; };
  const T = {
    sandbag: kind(S.sandbag, [9, 0], 45), bunting: kind(S.bunting, [16, 0], 90), balloons: kind(S.balloons, [14, 0], 140), pole: kind(S.pole, [14, 0], 260),
    griddle: kind(S.griddle, [9, 0], 110, null, 0.25), smoker: kind(S.smoker, [12, 0], 120), propane: kind(S.propane, [8, 0], 55), sack: kind(() => S.sack(), [8, 0], 45),
    wagon: kind(S.wagon, [8, 0], 80, null, 0.25), radio: kind(S.radio, [8, 0], 40), pack: kind(S.packs.backpack, [9, 0], 60), rubbish: kind(() => S.rubbish(), [9, 0], 70), recycling: kind(S.recycling, [7, 0], 50, null, 0.25), strays: kind(S.strays, [8, 0], 26), football: kind(() => [football()], [8, 0], 30), blanket: kind(() => [cloth('blanket', 'wool', '#ffffff', { r: 0.95, pat: PAT.dye })], [10, 0], 60), toilet: kind(S.toilet, [16, 0], 420),
  };
  Object.assign(T, { tent: pack('tent', [13, 40], lite ? 900 : 1500, () => cut(() => S.tentFar(), 0.42)), chair: pack('chair', [9, 24], 100, () => cut(() => S.chairFar(), 0.4)), lawnchair: pack('lawnchair', [8, 22], 85, () => cut(() => S.chairFar('#c6c9cb', 0.89), 0.4)), cover: pack('cover', [11, 28], 150, () => cut(S.coverFar, 0.4)), table: pack('table', [12, 30], 170), cooler: pack('cooler', [8, 26], 110), coolerOpen: pack('coolerOpen', [8, 26], 90), softcooler: pack('softcooler', [8, 24], 80), jug: pack('jug', [9, 24], 60), kettle: pack('kettle', [10, 26], 120), gas: pack('gas', [10, 26], 130), board: pack('board', [12, 32], 130), beanbag: pack('beanbag', [9], 40), bin: { lod: gear.bin.map((g) => cut(S.model(g), 0.5)).slice(few ? 1 : 0), dist: few ? [] : [16 * K], cull: 130 * K } }); for (const k of ['burgers', 'chips', 'chili', 'drinks', 'sweets']) T['food_' + k] = pack('food_' + k, [6], 36);
  // one closed box in three is a soft one, unless something stands on it
  for (const it of L.items) if (it.t === 'cooler' && it.k < 0.34 && !L.items.some((o) => o !== it && o.x === it.x && o.y === it.y)) it.t = 'softcooler';
  const items = L.items.filter((i) => T[i.t]), flags = L.items.filter((i) => i.t === 'flag').map((f) => ({ ...f, z: 0, a: -0.35, tilt: 0 })); let nv = 0, ni = 0; for (const g of geo) { nv += g.attributes.position.count; ni += g.index.count; }
  const mat = solidMaterial(SURF, printSheet(lite), lite), B = new THREE.BatchedMesh(items.length, nv, ni, mat); mat.userData.key += '|tailgate'; B.name = 'tailgates'; B.castShadow = B.receiveShadow = true; B.sortObjects = false; B.frustumCulled = false;
  const ids = geo.map((g) => { const i = B.addGeometry(g); const n = g.index.count / 3; g.dispose(); return [i, n]; }), M = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), qa = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), one = new THREE.Vector3(), c = new THREE.Color(), hsl = {};
  const flat = new Set(['tent', 'pole', 'balloons', 'bunting', 'toilet']);
  for (const it of items) {
    const h = it.h = TER.h(it.x, it.y); it.id = B.addInstance(ids[T[it.t].lod[0]][0]); it.at = -1; qa.setFromAxisAngle(up, it.a || 0); if (!flat.has(it.t)) { const e = 0.5; n.set(TER.h(it.x - e, it.y) - TER.h(it.x + e, it.y), 2 * e, -(TER.h(it.x, it.y - e) - TER.h(it.x, it.y + e))).normalize(); q.setFromUnitVectors(up, n); } else q.identity(); // things stand square on the slope, poles stay upright
    M.compose(p.set(it.x, h + (it.z || 0), -it.y), q.multiply(qa), one.setScalar(1)); B.setMatrixAt(it.id, M); c.set(it.tint || '#ffffff'); if (it.tint) { c.getHSL(hsl); c.setHSL(hsl.h, hsl.s * (0.78 + 0.24 * it.k), Math.min(0.95, hsl.l * (0.86 + 0.34 * ((it.k * 7.3) % 1)))); } B.setColorAt(it.id, c); B.setVisibleAt(it.id, false); // some have seen more summers than others
  }
  scene.add(B); const fields = [];
  if (flags.length) { const g = flagCloth(1.5, 0.9, 20); g.translate(0.02, 4.42, 0); fields.push(new Field([g], flags, scene, { cloth: true, cull: 420 * K })); }
  const smoke = buildSmoke(L.smoke, scene, lite ? 5 : 14);
  // stand everything on what has been laid since (surface.js)
  const settle = (at) => { for (const it of items) { const d = at(it.x, it.y) - it.h; if (Math.abs(d) < 0.002) continue; it.h += d; B.getMatrixAt(it.id, M); M.elements[13] += d; B.setMatrixAt(it.id, M); } };
  return { settle, mesh: B, fields, smoke, items, types: T, tri: (l) => ids[l][1], update(x, y) {
    for (const f of fields) f.update(x, y); let tris = 0;
    for (const it of items) { const k = T[it.t], d = Math.hypot(it.x - x, it.y - y); let l = -1; if (d < k.cull) { l = 0; while (l < k.lod.length - 1 && d > k.dist[l]) l++; } if (l >= 0) tris += ids[k.lod[l]][1]; if (l === it.at) continue; if (l < 0) B.setVisibleAt(it.id, false); else { if (it.at < 0) B.setVisibleAt(it.id, true); B.setGeometryIdAt(it.id, ids[k.lod[l]][0]); } it.at = l; }
    this.triangles = tris;
  } };
}
