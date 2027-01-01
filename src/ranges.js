// One mesh, one buffer, one or two draw calls, of which only the parts in view are drawn. Three can draw a single range of an index; the others follow
// straight after it with multiDrawElements while its program and buffers are still bound, so any material works unchanged.
// parts: [{ start, count (of the index), sphere (in the world), of?: the mesh it was, thin?: see cull.js, coarse?: { start, count, from }: the same corners in fewer triangles, drawn from that many metres on }]
import * as THREE from 'three';
import { RULES, LENS } from './instances.js';

const frustum = new THREE.Frustum(), M = new THREE.Matrix4(); let ext, asked = false;
const there = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };

export class Ranges {
  constructor(mesh, parts) {
    this.mesh = mesh; this.parts = parts; this.start = new Int32Array(parts.length); this.count = new Int32Array(parts.length); this.n = 0; this.wide = mesh.geometry.index.array.BYTES_PER_ELEMENT; this.caster = null; this.sorted = false; this.wait = 0; this.at = new THREE.Vector3(1e9, 0, 0); this.eye = new THREE.Vector3(); mesh.userData.ranges = this; mesh.userData.extra = 0; mesh.frustumCulled = false;
    mesh.onBeforeRender = (r, s, c) => this.view(r, c); mesh.onAfterRender = (r) => this.rest(r); mesh.onBeforeShadow = (r, o, c, light) => { if (this.caster) this.pick(this.caster); else this.view(r, light); }; mesh.onAfterShadow = (r) => this.rest(r);
  }
  // Three sorts opaque things by material and then front to back; inside one mesh that is up to us, now and then as the eye moves
  sort(cam) {
    if (!this.sorted || this.wait-- > 0) return; const e = cam.matrixWorld.elements, l = this.at; if ((e[12] - l.x) ** 2 + (e[13] - l.y) ** 2 + (e[14] - l.z) ** 2 < 9) return; l.set(e[12], e[13], e[14]); this.wait = 8;
    for (const p of this.parts) p.d = Math.hypot(p.sphere.center.x - l.x, p.sphere.center.y - l.y, p.sphere.center.z - l.z) - p.sphere.radius; this.parts.sort((a, b) => a.d - b.d);
  }
  // main: the player's camera leaves out what is smaller than 1.2 pixels, a mirror below 3, as cull.js does with whole meshes
  view(r, cam) {
    frustum.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const e = cam.matrixWorld.elements, persp = cam.isPerspectiveCamera, main = persp && cam === LENS.camera, k = !persp || !LENS.camera ? 0 : main ? LENS.k / LENS.pixels : cam.projectionMatrix.elements[5] * (r.getRenderTarget()?.height ?? r.domElement.height) / 2 / LENS.mirrorPixels; if (main) this.sort(cam);
    const C = LENS.camera?.matrixWorld.elements || e; this.eye.set(C[12], C[13], C[14]); // which form a part has follows the player's eye, in mirrors too
    this.pick((s, p) => { if (!frustum.intersectsSphere(s)) return false; if (!k || this.glows) return true; const d = Math.hypot(s.center.x - e[12], s.center.y - e[13], s.center.z - e[14]) - s.radius; return d < 40 || k * (main ? s.radius * 2 : Math.min(p.thin || Infinity, s.radius * 2)) > d; });
  }
  pick(sees) {
    const all = !RULES.ranges; let n = 0, end = -1, tris = 0;
    for (const p of this.parts) { if (p.own || (p.of && !there(p.of))) continue; if (!all && !sees(p.sphere, p)) continue; const q = p.coarse && !all && p.sphere.center.distanceTo(this.eye) - p.sphere.radius > p.coarse.from ? p.coarse : p; if (q.start === end) this.count[n - 1] += q.count; else { this.start[n] = q.start; this.count[n++] = q.count; } end = q.start + q.count; tris += q.count / 3; }
    this.n = n; this.mesh.geometry.setDrawRange(n ? this.start[0] : 0, n ? this.count[0] : 0); this.mesh.userData.extra = n > 1 ? tris - this.count[0] / 3 : 0;
  }
  some(sees) { for (const p of this.parts) if (!p.own && (!p.of || there(p.of)) && (!RULES.ranges || sees(p.sphere))) return true; return false; }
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
// The old meshes stay in the scene as they are (names, visibility, levels of detail keep working) but no longer draw themselves: each is a part now, there as long as it is visible.
// Only what is listed here is taken: the ground, the plant beds, the roofs and patterned walls of the halls, which never move.
// A mesh with userData.levels = { geos, at } shows one of several geometries that share their corners and differ in their index only. Merged, all but the finest lie one after another in
// the common index; the finest, which only the few tiles round the viewer need, is made when it is asked for and drawn by the tile itself.
export function level(mesh, k) {
  const L = mesh.userData.levels, p = L.part; if (L.at === k) return; L.at = k; if (!p) { mesh.geometry = L.geos[k]; return; }
  if (p.own) { const g = p.view; for (const n in g.attributes) g.deleteAttribute(n); g.dispose(); p.view = p.far; p.own = false; } // without the corners, or dispose() would take them from everybody
  if (k) { const q = p.levels[k]; p.start = q.start; p.count = q.count; p.far.setDrawRange(q.start, q.count); }
  else { const g = new THREE.BufferGeometry(), a = p.levels[0], I = new Uint32Array(a.length); for (let i = 0; i < I.length; i++) I[i] = a[i] + p.v0; for (const n in p.far.attributes) g.setAttribute(n, p.far.attributes[n]); g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingBox = p.far.boundingBox; g.boundingSphere = p.far.boundingSphere; g.part = true; p.view = g; p.own = true; }
  mesh.geometry = p.view; mesh.layers.mask = p.shown() ? 0 : 1;
}
export const TAKE = /^\|?(groundc?(\||$)|mulch|roof-|facade\d|wl,0,,)/;
const OWN = ['onBeforeRender', 'onAfterRender', 'onBeforeShadow', 'onAfterShadow'];
const plain = (o) => o.isMesh && o.constructor === THREE.Mesh && !Array.isArray(o.material) && !o.customDepthMaterial && !o.customDistanceMaterial && !o.userData.ranges && !o.userData.dynamic && !o.userData.thing && !o.userData.allCascades && o.layers.mask === 1 && o.frustumCulled && !OWN.some((k) => Object.hasOwn(o, k));
const still = (g) => !g.isInstancedBufferGeometry && g.attributes.position && !Object.keys(g.morphAttributes).length && !g.userData.keep && !g.part && g.drawRange.start === 0 && g.drawRange.count === Infinity && Object.values(g.attributes).every((a) => a.isBufferAttribute && !a.isInstancedBufferAttribute && !a.isGLBufferAttribute && a.usage === THREE.StaticDrawUsage && a.array?.length) && (!g.index || (g.index.usage === THREE.StaticDrawUsage && g.index.array.length));

export function fuse(scene, { take = TAKE, least = 3 } = {}) {
  const groups = new Map(), users = new Map(), all = [], uid = new Map(), no = (o) => (o ? uid.get(o) ?? uid.set(o, uid.size).get(o) : '');
  scene.updateMatrixWorld(true); scene.traverse((o) => { if (o.geometry) users.set(o.geometry, (users.get(o.geometry) || 0) + 1); });
  const go = (o) => {
    if (o.userData.dynamic) return; const S = o.userData.sight; if (S && (!o.isMesh || o.children.length)) return; // a rule for a whole group stays with the group
    if (plain(o) && take.test(o.material.userData.key || '') && still(o.geometry) && !o.material.transparent && !o.material.wireframe && o.matrixWorld.determinant() > 0) {
      const g = o.geometry, at = Object.keys(g.attributes).sort().map((k) => { const a = g.attributes[k]; return `${k}${a.itemSize}${a.normalized}${a.array.constructor.name}${a.gpuType}`; }).join(), key = [no(o.material), at, o.castShadow, o.receiveShadow, o.renderOrder, !!o.userData.treatAsOpaque, no(S), o.matrixWorld.elements.map((v) => +v.toFixed(5)).join()].join('|'); (groups.get(key) || groups.set(key, []).get(key)).push(o); }
    for (const c of o.children) go(c); };
  go(scene); const hold = new THREE.Box3(); let on = true;
  for (const list of groups.values()) {
    if (list.length < least) continue; const f = list[0], g = new THREE.BufferGeometry(); let nv = 0, ni = 0; for (const o of list) { nv += o.geometry.attributes.position.count; const L = o.userData.levels; if (L) for (const h of L.geos.slice(1)) ni += h.index.count; else ni += (o.geometry.index || o.geometry.attributes.position).count; ni += o.userData.coarse?.index.length || 0; }
    for (const k in f.geometry.attributes) { const a = f.geometry.attributes[k], out = new a.array.constructor(nv * a.itemSize); let q = 0; for (const o of list) { const s = o.geometry.attributes[k]; out.set(s.array.subarray(0, s.count * s.itemSize), q); q += s.count * s.itemSize; } const b = new THREE.BufferAttribute(out, a.itemSize, a.normalized); b.gpuType = a.gpuType; g.setAttribute(k, b); }
    const I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), parts = []; let v0 = 0, i0 = 0; hold.makeEmpty();
    for (const o of list) { const h = o.geometry, L = o.userData.levels, at = []; let n = (h.index || h.attributes.position).count, s0 = i0;
      if (L) { at.push(L.geos[0].index.array); let e = i0; for (const { index: { array: s } } of L.geos.slice(1)) { at.push({ start: e, count: s.length }); for (let i = 0; i < s.length; i++) I[e + i] = s[i] + v0; e += s.length; } n = e - i0; }
      else if (h.index) for (let i = 0, s = h.index.array; i < n; i++) I[i0 + i] = s[i] + v0; else for (let i = 0; i < n; i++) I[i0 + i] = i + v0;
      if (!h.boundingBox) h.computeBoundingBox(); if (!h.boundingSphere) h.computeBoundingSphere(); hold.union(h.boundingBox); parts.push({ start: L ? at[L.at].start : s0, count: L ? at[L.at].count : n, levels: L && at, v0, sphere: h.boundingSphere.clone().applyMatrix4(o.matrixWorld), of: o, thin: o.userData.thin, world: o.matrixWorld.clone(), view: null }); i0 += n; const Q = o.userData.coarse; if (Q) { for (let i = 0; i < Q.index.length; i++) I[i0 + i] = Q.index[i] + v0; parts.at(-1).coarse = { start: i0, count: Q.index.length, from: Q.from }; i0 += Q.index.length; o.userData.coarse = null; } v0 += h.attributes.position.count; }
    g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingBox = hold.clone(); g.boundingSphere = hold.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(g, f.material), e = f.material; Object.assign(m, { castShadow: f.castShadow, receiveShadow: f.receiveShadow, renderOrder: f.renderOrder, matrixAutoUpdate: false }); m.matrix.copy(f.matrixWorld); m.matrixWorld.copy(f.matrixWorld); if (f.userData.treatAsOpaque) m.userData.treatAsOpaque = true; if (f.userData.sight) m.userData.sight = f.userData.sight;
    m.name = 'fused ' + (e.userData.key || '').replace(/^\|/, '').slice(0, 24); scene.add(m);
    const R = new Ranges(m, parts); R.sorted = true; R.glows = e.isMeshBasicMaterial || (e.emissive && e.emissiveIntensity * Math.max(e.emissive.r, e.emissive.g, e.emissive.b) > 0.05); all.push(R);
    for (const p of parts) { // from now on the old mesh shows its stretch of the common buffers: nothing is held twice, and it can draw itself again at any time
      const o = p.of, h = o.geometry, w = new THREE.BufferGeometry(); for (const k in g.attributes) w.setAttribute(k, g.attributes[k]); w.setIndex(g.index); w.setDrawRange(p.start, p.count); w.boundingBox = h.boundingBox; w.boundingSphere = h.boundingSphere; w.userData = h.userData; w.part = true; o.geometry = p.view = p.far = w; o.layers.mask = 0; if (users.get(h) === 1) h.dispose();
      if (p.levels) { const L = o.userData.levels; L.part = p; L.geos = null; p.shown = () => on && !p.own && !p.out; } }
  }
  users.clear(); groups.clear(); uid.clear(); // what follows lives as long as the scene, and would keep every old geometry with it
  // Whatever is moved, or given another material or geometry after all, draws itself again from then on. A few are looked at in every frame.
  let a = 0, b = 0; const out = [], gone = (R, p) => { const o = p.of; return o.geometry !== p.view ? 'geometry' : o.material !== R.mesh.material ? 'material' : !o.matrixWorld.equals(p.world) ? 'moved' : ''; };
  const F = { meshes: all, taken: all.reduce((n, R) => n + R.parts.length, 0), out,
    check(n = 1e9) { while (n-- > 0 && a < all.length) { const R = all[a]; if (b >= R.parts.length) { a++; b = 0; continue; } const p = R.parts[b], why = gone(R, p); if (!why) { b++; continue; } R.parts.splice(b, 1); p.out = true; p.of.layers.mask = 1; out.push(`${R.mesh.name} ${p.of.name} ${why}`); if (out.length < 9) console.warn('no longer merged:', out.at(-1)); } if (a >= all.length) a = 0; },
    set(v) { on = v; for (const R of all) { R.mesh.visible = v; for (const p of R.parts) p.of.layers.mask = v && !p.own ? 0 : 1; } }, get on() { return on; } }; // for comparisons
  scene.userData.fused = F; return F;
}
