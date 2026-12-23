// Test stand (tools/stage.html?m=doors): a brick wall behind every entrance, a window of each family beside it, and a 1.8 m figure for scale.
import * as THREE from 'three';
import { installMaterial } from '../../materials.js';
import { parts } from './windows.js';
import { doorGlass } from './materials.js';
export function dress({ scene, T, TER }, spots, tex, mats) {
  const S = T.scan, brick = new THREE.MeshStandardMaterial(S?.yellow_brick ? S.set('yellow_brick', 1 / 2.2, { color: 0xffffff }) : { color: 0x8a7350, roughness: 0.9 }), shape = (W, holes) => { const s = new THREE.Shape(); s.moveTo(-W, -2); s.lineTo(W, -2); s.lineTo(W, 7.5); s.lineTo(-W, 7.5); for (const h of holes) s.holes.push(h); return new THREE.ShapeGeometry(s); };
  const rect = { x0: -0.86, x1: 0.86, y0: 1.0, y1: 3.1, rise: 0 }, sash = { x0: -0.6, x1: 0.6, y0: 1.0, y1: 3.1, rise: 0.26 }, at = 3.9;
  const hole = (r, cx) => { const p = new THREE.Path(); p.moveTo(cx + r.x0, r.y0); p.lineTo(cx + r.x1, r.y0); p.lineTo(cx + r.x1, r.y1); for (let i = 1; i <= 8; i++) { const t = 1 - i / 8; p.lineTo(cx + r.x0 + (r.x1 - r.x0) * t, r.y1 + r.rise * 4 * t * (1 - t)); } return p; };
  const wall = shape(6.5, [hole(rect, -at), hole(sash, at)]), G = [doorGlass(tex, [3.4, 3.2, 5, 0]), doorGlass(tex, [3.4, 3.2, 5, 2])];
  for (const m of [brick, ...G]) installMaterial(m, null); const K = [parts(0, rect), parts(8, sash)].map((k) => ({ stone: k.stone.build(), metal: k.metal.build(), glass: k.glass.build() }));
  for (const s of spots) { const w = new THREE.Mesh(wall, brick), q = new THREE.Group(); w.receiveShadow = w.castShadow = true; q.add(w); K.forEach((k, i) => { for (const p of ['stone', 'metal', 'glass']) { const m = new THREE.Mesh(k[p], p === 'glass' ? G[i] : mats[p]); m.position.x = i ? at : -at; m.castShadow = m.receiveShadow = p !== 'glass'; q.add(m); } }); s.m.decompose(q.position, q.quaternion, q.scale); scene.add(q);
    const man = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 1.4, 4, 12), new THREE.MeshStandardMaterial({ color: 0x24364f, roughness: 0.8 })); const x = s.x + s.t[0] * 2.7 + s.nx * 1.3, y = s.y + s.t[1] * 2.7 + s.ny * 1.3; man.position.set(x, TER.h(x, y) + 0.9, -y); man.castShadow = true; scene.add(man); }
}
