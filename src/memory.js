// Hands the world to the GPU in small batches behind the loading screen, then lets go of the copies in main memory.
// Left to itself three uploads everything a view needs inside one frame, and keeps every array for good.
import * as THREE from 'three';
import { longestEdge } from './earlyz.js';
import { TAKE } from './ranges.js';
import { pack, weld } from './pack.js';
import { PACE, spent, begin } from './breath.js';
import { choose, idle, squeeze, squeezeEnd, squeezed } from './astc.js';

const nap = () => new Promise((r) => setTimeout(r, 0)), test = navigator.webdriver, box = new THREE.Box3(), ball = new THREE.Sphere();
const bytes = (g) => { let n = g.index ? g.index.count * 4 : 0; for (const k in g.attributes) { const a = g.attributes[k]; n += a.count * a.itemSize * 4; } return n; }; // roughly

const KEEP = new URLSearchParams(location.search).has('keep'); // ?keep: for tests that read the drawn triangles
export const gone = new WeakSet(), extent = new WeakMap(); // released arrays; the bounds of a released position attribute, for a geometry that shares it and comes later
export function release(a) {
  if (KEEP) return; gone.add(a);
  const T = a.array.constructor; if (!test) { a.array = new T(0); return; }
  const empty = new T(0); let told = false; // test browsers say who still reads a released array
  Object.defineProperty(a, 'array', { configurable: true, get() { if (!told) { told = true; console.error('read after release: ' + new Error().stack.split('\n').slice(2, 5).join(' < ')); } return empty; }, set(v) { Object.defineProperty(a, 'array', { value: v, writable: true, configurable: true }); } });
}

function watch(t) { const v = t.version, id = setInterval(() => { if (t.version === v) return; clearInterval(id); console.error('update after release: texture ' + t.image.width + 'x' + t.image.height); }, 2000); }

// Still read while playing, so they stay: the God Quad's halls (the Basilica's doors are cut out of them), tree positions (squirrels climb the
// real trunk), anything animated on the CPU, and whatever sets geometry.userData.keep.
const moves = (g) => Object.values(g.attributes).some((a) => !a.isInstancedBufferAttribute && !a.isInterleavedBufferAttribute && !a.isGLBufferAttribute && a.usage !== THREE.StaticDrawUsage); // refilled while playing, index and all
const reads = (o, m) => o.isSkinnedMesh || moves(o.geometry) || o.geometry.userData.keep || o.geometry.morphAttributes.position || m?.wireframe;

// ---- phones: a picture is uploaded, then its decoded copy goes, one after the other
const photo = (im) => (typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap) || (typeof HTMLImageElement !== 'undefined' && im instanceof HTMLImageElement);
function shrink(t, max) { const im = t.image; if (!photo(im)) return; const k = max / Math.max(im.width, im.height), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); if (im.close) im.close(); t.source.data = c; t.userData.still = true; t.source.needsUpdate = true; t.needsUpdate = true; }
function letGo(t) { const im = t.image; if (!photo(im)) return; t.source.data = { width: im.width, height: im.height }; if (im.close) im.close(); }

export async function settle(renderer, scene, camera, { batch = 12e6, maps, lite = false, small = lite, stacks = '', onProgress = () => {} } = {}) {
  // ---- textures: the ones in material slots and the ones only shaders know
  const tex = new Set(), add = (t) => { if (t?.isTexture && t.image && !t.isRenderTargetTexture && !t.isVideoTexture) tex.add(t); }, geos = new Map(), mats = new Set();
  scene.traverse((o) => {
    for (const m of [].concat(o.material || [])) mats.add(m); if (!o.geometry || !o.isMesh || o.geometry.part) return; // a part of a larger mesh (src/ranges.js) comes with it
    let p = o; while (p && p.name !== 'godquad') p = p.parent; const key = [].concat(o.material)[0]?.userData.key || '', q = geos.get(o.geometry) || { keep: false, some: false, batched: !!o.isBatchedMesh };
    q.keep = q.keep || !!p || !!reads(o, o.material); q.some = q.some || /bark|leaf/.test(key); geos.set(o.geometry, q);
  });
  const fine = new Set(); if (lite) for (const m of mats) for (const k of ['normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap']) if (m[k]) fine.add(m[k]);
  for (const m of mats) { for (const k in m) add(m[k]); const u = renderer.properties.get(m).uniforms; if (u) for (const k in u) { const v = u[k]?.value; if (k === 'tAnim' && v?.isTexture) v.userData.live = true; /* the stands take poses out of the clips while playing (stadium/rise.js) */ if (Array.isArray(v)) v.forEach(add); else add(v); } }
  let left = batch, n = 0; const all = tex.size + geos.size, turn = async (b, read) => { n++; left -= b; if (left < 0 && !(PACE.live && !read && !spent() && left > -3 * batch)) { /* with time left in this picture up to four times as much */ left = batch; renderer.getContext().flush(); onProgress(n, all); await nap(); begin(); } };
  if (stacks) await idle(renderer); const picked = choose(tex, stacks);
  for (const t of tex) {
    const im = t.image, size = (im.width || im.naturalWidth || 0) * (im.height || im.naturalHeight || 0) * (im.depth || 1) * 4;
    if (lite && fine.has(t) && size > 512 * 512 * 4) shrink(t, 512);
    renderer.initTexture(t); const read = squeeze(renderer, t, stacks, false, picked); /* reads back from the card */ if (small) letGo(t);
    if (t.isDataTexture || t.isDataArrayTexture || t.isData3DTexture) if (size > 200000 && !t.userData.live) { t.source.data = { width: im.width, height: im.height, depth: im.depth, data: null }; for (const m of t.mipmaps) m.data = null; if (test) watch(t); }
    await turn(size, read);
  }
  squeezeEnd(); if (maps) maps.B = null; // only builders write it; A stays, the walk tiles around the eye are cut from it while playing
  if (squeezed.of) console.log(`squeezed ${squeezed.n} of ${squeezed.of} pictures, ${squeezed.s.toFixed(1)} s, ${Math.round(squeezed.was / 1048576)} MB -> ${Math.round(squeezed.now / 1048576)} MB${squeezed.left ? `; too slow here for the rest, ${Math.round(squeezed.left / 1048576)} MB left as they are` : ''}`, JSON.stringify(squeezed.check || [])); await hand(renderer, scene, camera, geos, turn, small);
  renderer.getContext().flush(); await nap();
}

// One function for all, outside of hand(): three keeps the callback of every attribute for good, and one made inside would keep what hand() knew, which is every array
// as it was before it was packed (on a phone 140 MB).
function sent() { release(this); }

// Uploads geometries and lets go of their arrays. geos: geometry -> { keep: the page still reads it, some: only its positions, batched }
async function hand(renderer, scene, camera, geos, turn, lite) {
  const shares = new Map(); for (const g of geos.keys()) for (const k in g.attributes) { const d = g.attributes[k].data || g.attributes[k]; shares.set(d, (shares.get(d) || 0) + 1); }
  if (lite) for (const [g, q] of geos) if (!q.keep && !q.batched) { const alone = !q.some && Object.values(g.attributes).every((a) => shares.get(a.data || a) === (a.data ? Object.values(g.attributes).filter((b) => b.data === a.data).length : 1)); longestEdge(g); pack(g); if (alone) weld(g); } // src/earlyz.js asks for the edges when the arrays are gone
  // ---- geometry: a stand-in with an invisible material makes three upload the buffers and draw nothing
  const stub = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ visible: false })), sc = new THREE.Scene(), done = new Set(); stub.frustumCulled = false; sc.add(stub);
  // every bound three would work out at first sight, before the first release: some geometries share arrays, and an empty array gives NaN
  for (const g of geos.keys()) { const P = g.attributes.position; if (!P) continue; const e = extent.get(P); if (e) { g.boundingBox ||= e[0]?.clone() || null; g.boundingSphere ||= e[1].clone(); } if (!g.boundingSphere) g.computeBoundingSphere(); if (!g.boundingBox && !g.isInstancedBufferGeometry) g.computeBoundingBox(); if (!e) extent.set(P, [g.boundingBox, g.boundingSphere]); }
  scene.traverse((o) => { if (!o.isBatchedMesh) return; for (let i = 0; i < o._geometryCount; i++) { o.getBoundingBoxAt(i, box); o.getBoundingSphereAt(i, ball); } if (!o.boundingSphere) o.computeBoundingSphere(); if (!o.boundingBox) o.computeBoundingBox(); });
  const kept = new Set(); for (const [g, q] of geos) if (q.keep) { if (g.index) kept.add(g.index); for (const k in g.attributes) kept.add(g.attributes[k].data || g.attributes[k]); }
  for (const [g, q] of geos) {
    const size = bytes(g);
    if (!q.keep) for (const k in g.attributes) { const a = g.attributes[k].data || g.attributes[k]; if (done.has(a) || kept.has(a) || gone.has(a) || a.isInstancedBufferAttribute || a.isInstancedInterleavedBuffer || a.isGLBufferAttribute || a.usage !== THREE.StaticDrawUsage || (q.some && k === 'position') || a.array.byteLength < 4096) continue; done.add(a); a.onUpload(sent); }
    if (!q.keep && !q.batched && g.index && !gone.has(g.index) && !done.has(g.index) && !kept.has(g.index) && g.index.usage === THREE.StaticDrawUsage && g.index.array.byteLength >= 4096) { done.add(g.index); g.index.onUpload(sent); }
    stub.geometry = g; renderer.render(sc, camera); await turn(size);
  }
  stub.material.dispose();
}

// The same for what has just been built, while the rest of the campus is still to come: on a phone the finished parts must not wait in main memory. What
// src/ranges.js will merge stays until then, and so does everything the final settle() would keep.
const before = new WeakSet();
export async function handOver(renderer, scene, camera) {
  scene.updateMatrixWorld(true); const geos = new Map(), users = new Map();
  scene.traverse((o) => { if (!o.isMesh || !o.geometry || o.geometry.part || before.has(o.geometry)) return; const list = users.get(o.geometry); if (list) list.push(o); else users.set(o.geometry, [o]); });
  for (const [g, list] of users) {
    if (list.some((o) => { if (o.isBatchedMesh || o.isInstancedMesh ) return true; for (let p = o; p; p = p.parent) if (p.name === 'godquad' || p.userData.later) return true; const m = [].concat(o.material); return reads(o, m[0]) || m.some((q) => TAKE.test(q?.userData?.key || '') || /bark|leaf|grottoRock/.test(q?.userData?.key || '')); })) continue;
    before.add(g); geos.set(g, { keep: false, some: false, batched: false });
  }
  let left = 12e6; await hand(renderer, scene, camera, geos, async (b) => { left -= b; if (left < 0) { left = 12e6; renderer.getContext().flush(); await nap(); } }, true); return geos.size;
}
