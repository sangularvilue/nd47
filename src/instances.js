// Per-instance culling for big moving batches (people, cars, their gear): three draws an InstancedMesh whole or not at all, in every pass.
// Each batch that asks for it gets one compact copy of its visible instances per pass: the view, and each shadow cascade. The copies share
// geometry and material with the batch; only instance data is copied. Nothing that could reach the picture is left out.
// Opt in with mesh.userData.instances = { shadowIndex?: index buffer of a coarser level, for every cascade after the first; pad?: metres }
import * as THREE from 'three';

const _c = new THREE.Vector3();
class Batch {
  constructor(o, slots) {
    const O = o.userData.instances, g = o.geometry; this.o = o; this.pad = O.pad ?? 0.6; if (!g.boundingSphere) g.computeBoundingSphere(); this.c = g.boundingSphere.center; this.r = g.boundingSphere.radius; this.copies = [];
    const names = Object.keys(g.attributes).filter((k) => g.attributes[k].isInstancedBufferAttribute); this.names = names; const cap = o.instanceMatrix.count;
    for (let s = 0; s < slots; s++) {
      const q = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) q.setAttribute(k, names.includes(k) ? fresh(g.attributes[k], cap) : g.attributes[k]); q.setIndex(s > 1 && O.shadowIndex ? O.shadowIndex : g.index); q.boundingSphere = g.boundingSphere; q.boundingBox = g.boundingBox;
      const m = new THREE.InstancedMesh(q, o.material, 0); m.instanceMatrix = fresh(o.instanceMatrix, cap); if (o.instanceColor) m.instanceColor = fresh(o.instanceColor, cap);
      Object.assign(m, { castShadow: o.castShadow, receiveShadow: o.receiveShadow, renderOrder: o.renderOrder, customDepthMaterial: o.customDepthMaterial, frustumCulled: false, matrixAutoUpdate: false, visible: false, count: 0, name: o.name }); m.layers.mask = o.layers.mask; m.userData = { copy: true, dynamic: true, treatAsOpaque: o.userData.treatAsOpaque }; this.copies.push(m);
    }
    o.parent.add(this.copies[0]);
  }
  // planes point inwards. toward: the way sunlight travels; then a plane only counts if the shadow moves away from the space it bounds
  fill(s, planes, n, toward, slack, eye, extra = 0, min = 0) {
    const o = this.o, m = this.copies[s], src = o.instanceMatrix.array, dst = m.instanceMatrix.array, W = o.matrixWorld.elements, C = this.c, col = o.instanceColor; let k = 0;
    m.matrixWorld.copy(o.matrixWorld);
    next: for (let i = 0, N = Math.min(o.count, o.instanceMatrix.count); i < N; i++) {
      const a = i * 16, sx = src[a] ** 2 + src[a + 1] ** 2 + src[a + 2] ** 2, sy = src[a + 4] ** 2 + src[a + 5] ** 2 + src[a + 6] ** 2, sz = src[a + 8] ** 2 + src[a + 9] ** 2 + src[a + 10] ** 2;
      const x = src[a] * C.x + src[a + 4] * C.y + src[a + 8] * C.z + src[a + 12], y = src[a + 1] * C.x + src[a + 5] * C.y + src[a + 9] * C.z + src[a + 13], z = src[a + 2] * C.x + src[a + 6] * C.y + src[a + 10] * C.z + src[a + 14];
      _c.set(W[0] * x + W[4] * y + W[8] * z + W[12], W[1] * x + W[5] * y + W[9] * z + W[13], W[2] * x + W[6] * y + W[10] * z + W[14]);
      const own = this.r * Math.sqrt(Math.max(sx, sy, sz)); if (own * 2 < min) continue; const r = own + this.pad + extra + (slack ? slack * _c.distanceTo(eye) : 0);
      for (let p = 0; p < n; p++) if ((!toward || planes[p].normal.dot(toward) <= 1e-4) && planes[p].distanceToPoint(_c) < -r) continue next;
      for (let e = 0, b = k * 16; e < 16; e++) dst[b + e] = src[a + e];
      for (const name of this.names) { const A = o.geometry.attributes[name], B = m.geometry.attributes[name], z2 = A.itemSize, f = A.array, t = B.array; for (let e = 0; e < z2; e++) t[k * z2 + e] = f[i * z2 + e]; }
      if (col) for (let e = 0; e < 3; e++) m.instanceColor.array[k * 3 + e] = col.array[i * 3 + e];
      k++;
    }
    m.count = k; if (!k) return m;
    const up = (a) => { a.clearUpdateRanges(); a.addUpdateRange(0, k * a.itemSize); a.needsUpdate = true; }; up(m.instanceMatrix); for (const name of this.names) up(m.geometry.attributes[name]); if (col) up(m.instanceColor);
    return m;
  }
}
const fresh = (a, n) => { const b = new THREE.InstancedBufferAttribute(new a.array.constructor(n * a.itemSize), a.itemSize, a.normalized, a.meshPerAttribute); b.gpuType = a.gpuType; return b.setUsage(THREE.DynamicDrawUsage); };

export class Instances {
  constructor(scene, cascades) { this.of = new Map(); this.shown = []; this.on = true; const list = []; scene.traverse((o) => { if (o.isInstancedMesh && o.userData.instances && !o.morphTexture) list.push(o); }); for (const o of list) this.of.set(o, new Batch(o, 1 + cascades)); }
  // the view: each batch steps aside for its copy until restore()
  view(planes) { for (const [o, b] of this.of) { if (!o.visible || !o.count || !o.layers.mask) continue; const m = b.fill(0, planes, 4); m.layers.mask = o.layers.mask; m.visible = m.count > 0; this.shown.push([o, m, o.layers.mask]); o.layers.mask = 0; } }
  restore() { for (const [o, m, mask] of this.shown) { o.layers.mask = mask; m.visible = false; } this.shown.length = 0; }
  // another camera asks in the middle of the view (a mirror): give it the whole batches
  aside(f) { const held = this.shown.map(([o, m, mask]) => [o, m, mask, m.visible]); for (const [o, m, mask] of held) { o.layers.mask = mask; m.visible = false; } try { return f(); } finally { for (const [o, m, , v] of held) { o.layers.mask = 0; m.visible = v; } } }
  cascade(i, o, planes, L, slack, eye, pad, min) { const m = this.of.get(o).fill(1 + i, planes, 6, L, slack, eye, pad, min); m.visible = true; return m; }
}
