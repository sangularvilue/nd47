// Per-instance culling for big moving batches (people, cars, their gear): three draws an InstancedMesh whole or not at all, in every pass.
// Each batch that asks for it gets one compact copy of its visible instances per pass: the view, each shadow cascade, and whatever else looks at the scene meanwhile (a mirror). The copies share
// geometry and material with the batch; only instance data is copied. Nothing that could reach the picture is left out.
// Opt in with mesh.userData.instances = { shadowIndex?: index buffer of a coarser level, for every cascade after the first, farIndex?: for the last, closed?: for the others and the first too; pad?: metres;
// for mirrors: mirrorIndex?: a coarser level, mirrorPixels?: smaller ones are left out, mirrorFar?: metres from the eye beyond which there are none (0: none at all) }
import * as THREE from 'three';

const P = new Float64Array(30);
// how many pixels something a metre long covers a metre away, in the main view: whoever picks a level by its size on the screen reads it here (kept by cull.js)
// tall: count for a screen of that many lines instead of the real one (tools)
export const LENS = { share: 1 /* of the screen's lines, see post.js */, k: 1000, tall: 0, camera: null, pixels: 1.2, mirrorPixels: 3 };
// what is simplified or left out where it cannot be seen; tools/compare.cjs switches single rules off to show the difference.
// ranges: only the parts in view (src/ranges.js). turf: only the squares of lawn in the picture.
// speck: a car no longer than this many pixels is drawn in its simplest form. sight: userData.sight counts. mirror: the mirror fields above count.
export const RULES = { speck: 14, sight: true, mirror: true, turf: true, ranges: true, hide: true, turns: true }; // hide: src/hide.js. turns: the far shadows and the water's reflection never in the same frame
// Small things in two forms at one place, chosen in every view by their size on the screen: near from px[0] pixels on, far below that, nothing below px[1] (kept by cull.js)
export function forms(near, far, at, size, px) {
  const p = (x, y, z) => size * LENS.k / Math.max(0.1, Math.hypot(x - at.x, y - at.y, z - at.z));
  for (const m of near) m.userData.sight = { level: (x, y, z) => RULES.sight && p(x, y, z) < px[0] };
  for (const m of far) m.userData.sight = { level: (x, y, z) => { const q = p(x, y, z); return !RULES.sight || q >= px[0] || q < px[1]; } };
}
// how far light passing the top of something goes on before it is below everything that could show a shadow
export const travel = (top, L, floor) => (L.y < -0.01 ? Math.max(0, top - floor) / -L.y : Infinity);
class Batch {
  constructor(o, slots) {
    const O = o.userData.instances, g = o.geometry; this.o = o; this.pad = O.pad ?? 0.6; if (!g.boundingSphere) g.computeBoundingSphere(); this.c = g.boundingSphere.center; this.r = g.boundingSphere.radius; this.copies = [];
    const names = Object.keys(g.attributes).filter((k) => g.attributes[k].isInstancedBufferAttribute); this.names = names; const cap = o.instanceMatrix.count;
    for (let s = 0; s < slots; s++) {
      const q = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) q.setAttribute(k, names.includes(k) ? fresh(g.attributes[k], cap) : g.attributes[k]); const mid = s > 1 && s < slots - 1, last = s > 2 && s === slots - 2; q.setIndex((last && O.farIndex) || (mid && O.shadowIndex) || (s > 0 && s < slots - 1 && O.closed) || (s === slots - 1 && O.mirrorIndex) || g.index); q.boundingSphere = g.boundingSphere; q.boundingBox = g.boundingBox;
      const m = new THREE.InstancedMesh(q, o.material, 0); m.instanceMatrix = fresh(o.instanceMatrix, cap); if (o.instanceColor) m.instanceColor = fresh(o.instanceColor, cap);
      Object.assign(m, { castShadow: o.castShadow, receiveShadow: o.receiveShadow, renderOrder: o.renderOrder, customDepthMaterial: o.customDepthMaterial, frustumCulled: false, matrixAutoUpdate: false, visible: false, count: 0, name: o.name }); m.layers.mask = o.layers.mask; m.userData = { copy: true, dynamic: true, treatAsOpaque: o.userData.treatAsOpaque }; this.copies.push(m);
    }
    o.parent.add(this.copies[0], this.copies[slots - 1]); this.at = new Float64Array(cap * 4); this.v = -1; this.W = new THREE.Matrix4();
  }
  // where every instance is, in the world, and how large: worked out once per change, shared by all passes
  place() {
    const o = this.o, W = o.matrixWorld.elements; if (this.v === o.instanceMatrix.version && this.n >= o.count && this.W.equals(o.matrixWorld)) return; this.v = o.instanceMatrix.version; this.W.copy(o.matrixWorld);
    const src = o.instanceMatrix.array, C = this.c, at = this.at, N = this.n = Math.min(o.count, o.instanceMatrix.count), k = this.r * o.matrixWorld.getMaxScaleOnAxis();
    for (let i = 0; i < N; i++) {
      const a = i * 16, sx = src[a] ** 2 + src[a + 1] ** 2 + src[a + 2] ** 2, sy = src[a + 4] ** 2 + src[a + 5] ** 2 + src[a + 6] ** 2, sz = src[a + 8] ** 2 + src[a + 9] ** 2 + src[a + 10] ** 2, b = i * 4;
      const x = src[a] * C.x + src[a + 4] * C.y + src[a + 8] * C.z + src[a + 12], y = src[a + 1] * C.x + src[a + 5] * C.y + src[a + 9] * C.z + src[a + 13], z = src[a + 2] * C.x + src[a + 6] * C.y + src[a + 10] * C.z + src[a + 14];
      at[b] = W[0] * x + W[4] * y + W[8] * z + W[12]; at[b + 1] = W[1] * x + W[5] * y + W[9] * z + W[13]; at[b + 2] = W[2] * x + W[6] * y + W[10] * z + W[14]; at[b + 3] = k * Math.sqrt(Math.max(sx, sy, sz));
    }
  }
  // planes point inwards. toward: the way sunlight travels; then a caster outside counts if its shadow can get back in before it meets the
  // lowest ground there is, floor
  fill(s, planes, n, toward, slack, eye, extra = 0, min = 0, floor = -Infinity, aside = null) {
    this.place(); const o = this.o, m = this.copies[s], src = o.instanceMatrix.array, dst = m.instanceMatrix.array, col = o.instanceColor, at = this.at; let k = 0; m.matrixWorld.copy(o.matrixWorld);
    for (let p = 0; p < n; p++) { const N = planes[p].normal, q = p * 5; P[q] = N.x; P[q + 1] = N.y; P[q + 2] = N.z; P[q + 3] = planes[p].constant; P[q + 4] = toward ? Math.max(0, N.dot(toward)) : 0; }
    next: for (let i = 0, N = this.n; i < N; i++) {
      const a = i * 16, x = at[i * 4], y = at[i * 4 + 1], z = at[i * 4 + 2], own = at[i * 4 + 3]; if (own * 2 < min) continue; if (aside) { const e = Math.hypot(x - aside.x, y - aside.y, z - aside.z); if (e > aside.far || own * 2 < aside.per * e) continue; }
      const r = own + this.pad + extra + (slack ? slack * Math.hypot(x - eye.x, y - eye.y, z - eye.z) : 0), far = toward ? travel(y + own, toward, floor) : 0;
      for (let q = 0; q < n * 5; q += 5) if (P[q] * x + P[q + 1] * y + P[q + 2] * z + P[q + 3] + (P[q + 4] > 1e-4 ? P[q + 4] * far : 0) < -r) continue next;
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
  constructor(scene, cascades) { this.of = new Map(); this.shown = []; this.on = true; this.last = 1 + cascades; this.add(scene); }
  add(root) { const list = []; root.traverse((o) => { if (o.isInstancedMesh && o.userData.instances && !o.morphTexture && !this.of.has(o)) list.push(o); }); for (const o of list) this.of.set(o, new Batch(o, 1 + this.last)); }
  // the view: each batch steps aside for its copy until restore()
  view(planes) { for (const [o, b] of this.of) { if (!o.visible || !o.count || !o.layers.mask) continue; const m = b.fill(0, planes, 4); m.layers.mask = o.layers.mask; m.visible = m.count > 0; this.shown.push([o, m, o.layers.mask]); o.layers.mask = 0; } }
  restore() { for (const [o, m, mask] of this.shown) { o.layers.mask = mask; m.visible = false; } this.shown.length = 0; }
  // another camera asks in the middle of the view (a mirror): each batch shows what that one sees
  aside(f, planes, eye, k) {
    const held = this.shown.map(([o, m, mask]) => {
      const O = o.userData.instances, on = RULES.mirror, limit = on && (O.mirrorPixels || O.mirrorFar) ? { x: eye.x, y: eye.y, z: eye.z, far: O.mirrorFar || Infinity, per: (O.mirrorPixels || 0) / k } : null;
      return [on && O.mirrorFar === 0 ? null : this.of.get(o).fill(this.last, planes, 4, null, 0, null, 0, 0, -Infinity, limit), m, mask, m.visible];
    });
    for (const [c, m, mask] of held) { m.visible = false; if (c) { c.layers.mask = mask; c.visible = c.count > 0; } }
    try { return f(); } finally { for (const [c, m, , v] of held) { if (c) c.visible = false; m.visible = v; } }
  }
  cascade(i, o, planes, L, slack, eye, pad, min, floor) { const m = this.of.get(o).fill(1 + i, planes, 6, L, slack, eye, pad, min, floor); m.visible = true; return m; }
}
