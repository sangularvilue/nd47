// A batch of lamps spread over the whole campus is one draw call that can never be culled: every pass pays for every lamp. Cut such batches
// into tiles, sharing geometry and material, so that frustum, cascade and mirror culling have something to work with.
import * as THREE from 'three';

const none = new THREE.Sphere(new THREE.Vector3(0, -1e7, 0), 0), _m = new THREE.Matrix4();
const span = (im) => { if (im.boundingSphere === null) im.computeBoundingSphere(); return im.boundingSphere.radius; };

// Static batches only: owners that refill their buffers mark them dynamic or switch frustum culling off.
export function splitInstances(root, { tile = 170, wide = 260, minTris = 6000 } = {}) {
  const list = [], cut = [];
  root.traverse((o) => { if (o.isInstancedMesh && o.frustumCulled && !o.userData.dynamic && !o.userData.tiled && !o.geometry.isInstancedBufferGeometry && !o.morphTexture && !Object.values(o.geometry.attributes).some((a) => a.isInstancedBufferAttribute) && o.count > 8 && o.instanceMatrix.usage !== THREE.DynamicDrawUsage && !o.children.length && o.onBeforeShadow === THREE.Object3D.prototype.onBeforeShadow && o.onBeforeRender === THREE.Object3D.prototype.onBeforeRender) list.push(o); });
  for (const im of list) {
    const g = im.geometry, tris = (g.index ? g.index.count : g.attributes.position.count) / 3 * im.count; if (tris < minTris || span(im) < wide) continue;
    const cells = new Map(), a = im.instanceMatrix.array; for (let i = 0; i < im.count; i++) { const k = Math.floor(a[i * 16 + 12] / tile) + ',' + Math.floor(a[i * 16 + 14] / tile); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(i); }
    if (cells.size < 3 || tris / cells.size < 150) continue; // more draw calls than it saves
    for (const l of cells.values()) {
      const t = new THREE.InstancedMesh(g, im.material, l.length); t.userData.tiled = true;
      l.forEach((i, j) => { im.getMatrixAt(i, _m); t.setMatrixAt(j, _m); });
      if (im.instanceColor) { const c = im.instanceColor, arr = new c.array.constructor(l.length * 3); l.forEach((i, j) => { for (let q = 0; q < 3; q++) arr[j * 3 + q] = c.array[i * 3 + q]; }); t.instanceColor = new THREE.InstancedBufferAttribute(arr, 3, c.normalized); }
      t.castShadow = im.castShadow; t.receiveShadow = im.receiveShadow; t.renderOrder = im.renderOrder; t.customDepthMaterial = im.customDepthMaterial; t.name = im.name; t.computeBoundingSphere(); im.add(t);
    }
    const whole = im.boundingSphere; let count = im.count, on = true; im.userData.tiled = true; // the original stays as the group its owner knows (visible, position)
    const set = (v) => { on = v; im.boundingSphere = on ? none : whole; for (const t of im.children) t.visible = on; }; cut.push(set); set(true);
    Object.defineProperty(im, 'count', { configurable: true, get: () => (on ? 0 : count), set(v) { count = v; if (on) { set(false); cut.splice(cut.indexOf(set), 1); } } }); // refilled by its owner after all: back to one batch
  }
  return { batches: cut.length, add(o) { this.batches += o.batches; cut.push(...o.cut); }, cut, set on(v) { for (const f of cut) f(v); } }; // off: for comparisons
}
