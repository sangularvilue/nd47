// tools/stage.html?cars=X,Y: car park sample. At X,Y one new car, 14 m east the old one, 40 m north rows of each.
import * as THREE from 'three';
import { loadCars, buildCars } from '../../src/cars.js';
import { loadNear, nearSet } from '../../src/cars_near.js';
import { installMaterial } from '../../src/materials.js';
export async function build({ scene, TER, q }) {
  const [X, Y] = q.get('cars').split(',').map(Number), col = q.get('col') || '#2f5c92', car = await loadNear('suv'), S = nearSet(car, 12), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), list = [];
  const put = (x, y, h, hex, dirt) => { c.set(hex); const n = new THREE.Vector3(TER.h(x - 1, y) - TER.h(x + 1, y), 2, TER.h(x, y + 1) - TER.h(x, y - 1)).normalize(), Q = new THREE.Quaternion().setFromUnitVectors(up, n).multiply(new THREE.Quaternion().setFromAxisAngle(up, h)); list.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, TER.h(x, y), -y), Q, new THREE.Vector3(1, 1, 1)), look: [c.r, c.g, c.b].map((v) => Math.round(Math.sqrt(v) * 255)).concat(Math.round(dirt * 255)) }); };
  const H = +(q.get('hd') || 0), row = ['#e9eae8', '#0b0c0e', '#6a6f75', '#b4b8bb', '#96191d', '#e9eae8', '#1b2f59']; put(X, Y, H, col, .35); row.forEach((r, i) => put(X - 8 + i * 2.75, Y + 40, H, r, .15 + .1 * i)); S.set(list); S.meshes.forEach((m) => scene.add(m)); S.materials.forEach((m) => installMaterial(m, null));
  const old = buildCars([[X + 14, Y, H - Math.PI / 2, .1, .1, 'suv', col], ...row.map((r, i) => [X + 22 + i * 2.75, Y + 40, H - Math.PI / 2, .1, .1 + i * .13, null, r])], scene, await loadCars(false)); scene.traverse((o) => { if (o.material?.isMeshStandardMaterial) installMaterial(o.material, null); }); old.update(new THREE.Vector3(X + 14, 0, -Y - 20), true);
  const g = scene.children.find((o) => o.isMesh && o.geometry.type === 'BufferGeometry' && o.material.color?.getHex() === 0x4c5a30); if (g) { g.material.color.set(0x5b5a57); }
  return { old, S };
}
