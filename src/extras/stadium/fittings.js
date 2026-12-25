// What stands beside the field, in the tunnel and in the loge boxes: shapes from tools/stadium/fittings.py (assets/stadium/fittings.bin), three stages each, drawn in one batched call.
// Assumed: how many of each there are and where they stand; the sizes of posts and pylons are the rules' own.
import * as THREE from 'three';
import { loadSurfaces, solidMaterial } from '../dressing/kit.js';
import { printSheet } from '../dressing/sheets.js';
import { loadPieces } from '../dressing/pieces.js';

// near and middle stage give way at these distances; then where the thing goes out of sight
const TYPES = { goal: [16, 60, 900], pylon: [7, 24, 160], bench: [9, 34, 340], bottles: [5, 0, 45], towels: [5, 0, 50], drinks: [8, 28, 320], rack: [8, 28, 240], camera: [9, 34, 320], handrail: [7, 24, 90], cover: [10, 34, 420], loge: [3.6, 13, 330], logechair: [3.6, 13, 200] };

// items: { t, p: [x, y, z], yaw, pitch, sx, sz }
export async function makeFittings(items, { lite = false, quality = 'ultra' } = {}) {
  const [pieces, surf] = await Promise.all([loadPieces(new URL('../../../assets/stadium/fittings.bin', import.meta.url)), loadSurfaces(lite)]), few = lite || quality === 'low', K = lite ? 0.6 : few ? 0.75 : 1;
  let nv = 0, ni = 0; const T = {}, geo = []; for (const [t, [a, b, c]] of Object.entries(TYPES)) { const l = pieces[t].slice(few ? 1 : 0), d = [a, b].slice(0, pieces[t].length - 1).slice(few ? 1 : 0); T[t] = { lod: l.map((g) => { nv += g.attributes.position.count; ni += g.index.count; return geo.push(g) - 1; }), dist: d.map((v) => v * K), cull: c * K }; }
  const mat = solidMaterial(surf, printSheet(lite), lite), B = new THREE.BatchedMesh(items.length, nv, ni, mat); mat.userData.key += '|fittings'; B.name = 'stadium-fittings'; B.castShadow = B.receiveShadow = true; B.sortObjects = false; B.frustumCulled = false;
  const ids = geo.map((g) => { const n = g.index.count / 3, i = B.addGeometry(g); g.dispose(); return [i, n]; }), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), s = new THREE.Vector3(), white = new THREE.Color(1, 1, 1);
  for (const it of items) { it.id = B.addInstance(ids[T[it.t].lod[0]][0]); it.at = -1; B.setMatrixAt(it.id, M.compose(p.fromArray(it.p), q.setFromEuler(e.set(it.pitch || 0, it.yaw || 0, 0)), s.set(it.sx || 1, 1, it.sz || 1))); B.setColorAt(it.id, white); B.setVisibleAt(it.id, false); }
  const last = new THREE.Vector3(1e9, 0, 0);
  return { mesh: B, triangles: 0, update(cam) {
    if (last.distanceToSquared(cam) < 1) return; last.copy(cam); let n = 0;
    for (const it of items) { const k = T[it.t], d = Math.hypot(it.p[0] - cam.x, it.p[1] - cam.y, it.p[2] - cam.z); let l = -1; if (d < k.cull) { l = 0; while (l < k.lod.length - 1 && d > k.dist[l]) l++; n += ids[k.lod[l]][1]; } if (l === it.at) continue; if (l < 0) B.setVisibleAt(it.id, false); else { if (it.at < 0) B.setVisibleAt(it.id, true); B.setGeometryIdAt(it.id, ids[k.lod[l]][0]); } it.at = l; }
    this.triangles = n; B.visible = n > 0;
  } };
}
