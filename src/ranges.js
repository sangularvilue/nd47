// One mesh, one buffer, one or two draw calls, of which only the parts in view are drawn. Three can draw a single range of an index; the others follow
// straight after it with multiDrawElements while its program and buffers are still bound, so any material works unchanged.
// parts: [{ start, count (of the index), sphere (in the world), of?: the mesh it was, thin?: see cull.js }]
import * as THREE from 'three';
import { RULES, LENS } from './instances.js';

const frustum = new THREE.Frustum(), M = new THREE.Matrix4(); let ext, asked = false;
const there = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };

export class Ranges {
  constructor(mesh, parts) {
    this.mesh = mesh; this.parts = parts; this.start = new Int32Array(parts.length); this.count = new Int32Array(parts.length); this.n = 0; this.wide = mesh.geometry.index.array.BYTES_PER_ELEMENT; this.caster = null; mesh.userData.ranges = this; mesh.userData.extra = 0; mesh.frustumCulled = false;
    mesh.onBeforeRender = (r, s, c) => this.view(r, c); mesh.onAfterRender = (r) => this.rest(r); mesh.onBeforeShadow = (r, o, c, light) => { if (this.caster) this.pick(this.caster); else this.view(r, light); }; mesh.onAfterShadow = (r) => this.rest(r);
  }
  // main: the player's camera leaves out what is smaller than 1.2 pixels, a mirror below 3, as cull.js does with whole meshes
  view(r, cam) {
    frustum.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const e = cam.matrixWorld.elements, persp = cam.isPerspectiveCamera, main = persp && cam === LENS.camera, k = !persp ? 0 : main ? LENS.k / LENS.pixels : cam.projectionMatrix.elements[5] * (r.getRenderTarget()?.height ?? r.domElement.height) / 2 / LENS.mirrorPixels;
    this.pick((s, p) => { if (!frustum.intersectsSphere(s)) return false; if (!k || this.glows) return true; const d = Math.hypot(s.center.x - e[12], s.center.y - e[13], s.center.z - e[14]) - s.radius; return d < 40 || k * (main ? s.radius * 2 : Math.min(p.thin || Infinity, s.radius * 2)) > d; });
  }
  pick(sees) {
    const all = !RULES.ranges; let n = 0, end = -1, tris = 0;
    for (const p of this.parts) { if (p.of && !there(p.of)) continue; if (!all && !sees(p.sphere, p)) continue; if (p.start === end) this.count[n - 1] += p.count; else { this.start[n] = p.start; this.count[n++] = p.count; } end = p.start + p.count; tris += p.count / 3; }
    this.n = n; this.mesh.geometry.setDrawRange(n ? this.start[0] : 0, n ? this.count[0] : 0); this.mesh.userData.extra = n > 1 ? tris - this.count[0] / 3 : 0;
  }
  some(sees) { for (const p of this.parts) if ((!p.of || there(p.of)) && (!RULES.ranges || sees(p.sphere))) return true; return false; }
  rest(renderer) {
    const n = this.n - 1; if (n > 0) {
      const gl = renderer.getContext(), type = this.wide === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; if (!asked) { asked = true; ext = gl.getExtension('WEBGL_multi_draw'); }
      for (let i = 1; i <= n; i++) this.start[i] *= this.wide; // in bytes from here on
      if (ext) ext.multiDrawElementsWEBGL(gl.TRIANGLES, this.count, 1, type, this.start, 1, n); else for (let i = 1; i <= n; i++) gl.drawElements(gl.TRIANGLES, this.count[i], type, this.start[i]);
    }
    this.n = 0; this.mesh.geometry.setDrawRange(0, Infinity);
  }
}

// a mesh whose triangles lie about on the ground, its index put in the order of squares of `size` metres. The mesh stands at the origin.
export function tiled(mesh, size) {
  const g = mesh.geometry, I = g.index.array, P = g.attributes.position.array, of = new Map(); for (let t = 0; t < I.length; t += 3) { const v = I[t] * 3, k = Math.floor(P[v] / size) + ',' + Math.floor(P[v + 2] / size); (of.get(k) || of.set(k, []).get(k)).push(I[t], I[t + 1], I[t + 2]); }
  const out = new I.constructor(I.length), parts = [], box = new THREE.Box3(), v = new THREE.Vector3(); let o = 0;
  for (const [, l] of [...of].sort(([a], [b]) => { const [x, y] = a.split(',').map(Number), [u, w] = b.split(',').map(Number); return x - u || y - w; })) { box.makeEmpty(); for (const i of l) box.expandByPoint(v.fromArray(P, i * 3)); out.set(l, o); parts.push({ start: o, count: l.length, sphere: box.getBoundingSphere(new THREE.Sphere()) }); o += l.length; }
  g.setIndex(new THREE.BufferAttribute(out, 1)); new Ranges(mesh, parts); return mesh;
}

// ---- many still meshes of one material -> one mesh
// The old meshes stay in the scene as they are (names, visibility, levels of detail keep working) but are no longer drawn themselves: each is a part now, there as long as it is visible.
// Only what is listed here is taken: the ground and the plant beds, which never move.
const TAKE = /^\|?(groundc?(\||$)|mulch)/, OWN = ['onBeforeRender', 'onAfterRender', 'onBeforeShadow', 'onAfterShadow'];
const plain = (o) => o.isMesh && o.constructor === THREE.Mesh && !Array.isArray(o.material) && !o.customDepthMaterial && !o.customDistanceMaterial && !o.userData.ranges && !o.userData.dynamic && !o.userData.thing && !o.userData.allCascades && o.layers.mask === 1 && o.frustumCulled && !OWN.some((k) => Object.hasOwn(o, k));
const still = (g) => !g.isInstancedBufferGeometry && g.attributes.position && !Object.keys(g.morphAttributes).length && !g.userData.keep && g.drawRange.start === 0 && g.drawRange.count === Infinity && Object.values(g.attributes).every((a) => a.isBufferAttribute && !a.isInstancedBufferAttribute && !a.isGLBufferAttribute && a.usage === THREE.StaticDrawUsage && a.array?.length) && (!g.index || (g.index.usage === THREE.StaticDrawUsage && g.index.array.length));

export function fuse(scene, { take = TAKE, least = 3 } = {}) {
  const groups = new Map(), users = new Map(), all = [], uid = new Map(), no = (o) => (o ? uid.get(o) ?? uid.set(o, uid.size).get(o) : '');
  scene.updateMatrixWorld(true); scene.traverse((o) => { if (o.geometry) users.set(o.geometry, (users.get(o.geometry) || 0) + 1); });
  const go = (o) => {
    if (o.userData.dynamic) return; const S = o.userData.sight; if (S && (!o.isMesh || o.children.length)) return; // a rule for a whole group stays with the group
    if (plain(o) && take.test(o.material.userData.key || '') && still(o.geometry) && !o.material.transparent && !o.material.wireframe && o.matrixWorld.determinant() > 0) {
      const g = o.geometry, at = Object.keys(g.attributes).sort().map((k) => { const a = g.attributes[k]; return `${k}${a.itemSize}${a.normalized}${a.array.constructor.name}${a.gpuType}`; }).join(), key = [no(o.material), at, o.castShadow, o.receiveShadow, o.renderOrder, !!o.userData.treatAsOpaque, no(S), o.matrixWorld.elements.map((v) => +v.toFixed(5)).join()].join('|'); (groups.get(key) || groups.set(key, []).get(key)).push(o); }
    for (const c of o.children) go(c); };
  go(scene); const hold = new THREE.Box3();
  for (const list of groups.values()) {
    if (list.length < least) continue; const f = list[0], g = new THREE.BufferGeometry(); let nv = 0, ni = 0; for (const o of list) { nv += o.geometry.attributes.position.count; ni += (o.geometry.index || o.geometry.attributes.position).count; }
    for (const k in f.geometry.attributes) { const a = f.geometry.attributes[k], out = new a.array.constructor(nv * a.itemSize); let q = 0; for (const o of list) { const s = o.geometry.attributes[k]; out.set(s.array.subarray(0, s.count * s.itemSize), q); q += s.count * s.itemSize; } const b = new THREE.BufferAttribute(out, a.itemSize, a.normalized); b.gpuType = a.gpuType; g.setAttribute(k, b); }
    const I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), parts = []; let v0 = 0, i0 = 0; hold.makeEmpty();
    for (const o of list) { const h = o.geometry, n = (h.index || h.attributes.position).count; if (h.index) for (let i = 0, s = h.index.array; i < n; i++) I[i0 + i] = s[i] + v0; else for (let i = 0; i < n; i++) I[i0 + i] = i + v0;
      if (!h.boundingBox) h.computeBoundingBox(); if (!h.boundingSphere) h.computeBoundingSphere(); hold.union(h.boundingBox); parts.push({ start: i0, count: n, sphere: h.boundingSphere.clone().applyMatrix4(o.matrixWorld), of: o, thin: o.userData.thin, geometry: h, at: o.matrixWorld.clone() }); i0 += n; v0 += h.attributes.position.count; }
    g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingBox = hold.clone(); g.boundingSphere = hold.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(g, f.material), e = f.material; Object.assign(m, { castShadow: f.castShadow, receiveShadow: f.receiveShadow, renderOrder: f.renderOrder, matrixAutoUpdate: false }); m.matrix.copy(f.matrixWorld); m.matrixWorld.copy(f.matrixWorld); if (f.userData.treatAsOpaque) m.userData.treatAsOpaque = true; if (f.userData.sight) m.userData.sight = f.userData.sight;
    m.name = 'fused ' + (e.userData.key || '').replace(/^\|/, '').slice(0, 24); scene.add(m);
    const R = new Ranges(m, parts); R.glows = e.isMeshBasicMaterial || (e.emissive && e.emissiveIntensity * Math.max(e.emissive.r, e.emissive.g, e.emissive.b) > 0.05); all.push(R);
    for (const o of list) { o.layers.mask = 0; if (users.get(o.geometry) === 1) o.geometry.userData.fused = true; }
  }
  const F = { meshes: all, taken: all.reduce((n, R) => n + R.parts.length, 0),
    set(on) { for (const R of all) { R.mesh.visible = on; for (const p of R.parts) p.of.layers.mask = on ? 0 : 1; } }, // for comparisons, with ?keep
    changed() { const l = []; for (const R of all) for (const p of R.parts) { const o = p.of, w = o.geometry !== p.geometry ? 'geometry' : o.material !== R.mesh.material ? 'material' : !o.parent ? 'gone' : !o.matrixWorld.equals(p.at) ? 'moved' : ''; if (w) l.push(R.mesh.name + ' ' + o.name + ' ' + w); } return l; } }; // for tests: what is listed above must never change
  scene.userData.fused = F; return F;
}
