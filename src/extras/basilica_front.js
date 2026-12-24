// The Basilica's south entrance and tower, built by hand over the baked model. Shapes: doors/basilica_portal.js, basilica_tower.js; what they replace: basilica_carve.js.
// The opening door leaves (doors/basilica_leaf.js) are hung by basilica.js.
import * as THREE from 'three';
import { installMaterial } from '../materials.js';
import { fromUV, toUV } from './basilica/plan.js';
import { loadDoorTextures, carvedStone, stainedOak, metalwork, doorGlass } from './doors/materials.js';
import { portal, STEP, RAIL } from './doors/basilica_portal.js';
import { tower } from './doors/basilica_tower.js';
import { paintedSheet } from './doors/basilica_paint.js';
import { turrets, AXIS, FOOT } from './doors/basilica_turret.js';

const pause = () => new Promise((r) => setTimeout(r, 0));
export async function build(ctx) {
  const { scene, renderer, lite, quality, TER } = ctx, gq = scene.getObjectByName('godquad'); if (!gq?.userData.matOf) return null;
  const tex = await loadDoorTextures(renderer, lite), root = new THREE.Group(); root.name = 'basilica-front';
  { const o = fromUV(0, 0), e = fromUV(1, 0), s = fromUV(0, 1); root.matrix.makeBasis(new THREE.Vector3(e[0] - o[0], 0, -(e[1] - o[1])), new THREE.Vector3(0, 1, 0), new THREE.Vector3(s[0] - o[0], 0, -(s[1] - o[1]))).setPosition(o[0], 0, -o[1]); root.matrixAutoUpdate = false; }
  const metal = metalwork(tex), sheet = paintedSheet(tex), stone = carvedStone(tex, { lite }), mats = { stone, band: stone, wood: stainedOak(tex, 0xffffff), metal, gold: metal, clock: metal, relief: metal, glass: doorGlass(tex, [6.4, 9.5, 9, 5], 0.2), brick: await gq.userData.matOf('brick'), slate: await gq.userData.matOf('slate2'), cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }) };
  if (ctx.stage) for (const m of [...Object.values(mats), sheet]) installMaterial(m, null);
  const ground = TER.h(...fromUV(0, STEP.nose[4] + 0.4)) + 0.02, stats = {};
  const group = (K, own = {}) => { const g = new THREE.Group(); let tris = 0; for (const [k, geo] of Object.entries(K)) { if (!geo.p.length) continue; tris += geo.tris; const baked = k === 'brick' || k === 'slate', b = geo.build(!baked && k !== 'cloth');
    if (baked) { const n = geo.p.length / 3, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.set(k === 'slate' ? [0.445, 0.46, 0.50] : [0.51, 0.5075, 0.5], i * 3); b.setAttribute('color', new THREE.BufferAttribute(col, 3)); b.setAttribute('aRough', new THREE.BufferAttribute(new Float32Array(n).fill(k === 'slate' ? 0.5 : 0.88), 1)); b.setAttribute('aMetal', new THREE.BufferAttribute(new Float32Array(n), 1)); }
    const m = new THREE.Mesh(b, own[k] || mats[k]); m.castShadow = k !== 'glass' && k !== 'relief' && k !== 'band'; m.receiveShadow = true; m.matrixAutoUpdate = false; g.add(m); } g.visible = false; g.matrixAutoUpdate = false; root.add(g); return { g, tris }; };
  const sets = []; for (const [name, make, far] of [['portal', (l) => portal(l, ground), quality === 'ultra' ? 60 : 40], ['tower', tower, quality === 'ultra' ? 150 : 100], ['turrets', turrets, quality === 'ultra' ? 110 : 70]]) { const L = []; for (const l of lite ? [1] : [0, 1]) { L.push(group(make(l), name === 'portal' ? {} : { metal: sheet, relief: sheet })); await pause(); } sets.push({ L, far }); stats[name] = L.map((q) => q.tris); }
  scene.add(root); root.updateMatrixWorld(true);
  // the new buttresses, the feet of the turrets and the rails stop people
  const segs = [], line = (...p) => { for (let i = 0; i + 1 < p.length; i++) segs.push([fromUV(...p[i]), fromUV(...p[i + 1])]); };
  for (const s of [-1, 1]) { line([s * 3.29, 49.4], [s * 3.29, 52.34], [s * 5.43, 52.34], [s * 5.43, 49.4]); line(...RAIL.map(([x, z]) => [s * x, z])); const [a, b] = AXIS, f = FOOT + 0.07; line([s * 10.3, b - f], [s * (a + f), b - f], [s * (a + f), b + f], [s * (a - f), b + f], [s * (a - f), 42.9]); } ctx.colliders.push({ segs });
  const show = (cam) => { const [u, v] = toUV(cam.x, -cam.z), d = Math.hypot(u, v - 48, Math.max(0, cam.y - 45)); for (const { L, far } of sets) { const i = L.length > 1 && d > far ? 1 : 0; L.forEach((q, k) => { q.g.visible = k === i; }); } };
  show({ x: 0, y: 0, z: 0 });
  return { update: (dt, cam) => show(cam), stats, root };
}
