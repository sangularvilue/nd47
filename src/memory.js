// Hands the world to the GPU in small batches behind the loading screen, then lets go of the copies in main memory.
// Left to itself three uploads everything a view needs inside one frame, and keeps every array for good.
import * as THREE from 'three';

const nap = () => new Promise((r) => setTimeout(r, 0)), test = navigator.webdriver, box = new THREE.Box3(), ball = new THREE.Sphere();
const bytes = (g) => { let n = g.index ? g.index.count * 4 : 0; for (const k in g.attributes) { const a = g.attributes[k]; n += a.count * a.itemSize * 4; } return n; }; // roughly

const KEEP = new URLSearchParams(location.search).has('keep'); // ?keep: for tests that read the drawn triangles
export function release(a) {
  if (KEEP) return;
  const T = a.array.constructor; if (!test) { a.array = new T(0); return; }
  const empty = new T(0); let told = false; // test browsers say who still reads a released array
  Object.defineProperty(a, 'array', { configurable: true, get() { if (!told) { told = true; console.error('read after release: ' + new Error().stack.split('\n').slice(2, 5).join(' < ')); } return empty; }, set(v) { Object.defineProperty(a, 'array', { value: v, writable: true, configurable: true }); } });
}

function watch(t) { const v = t.version, id = setInterval(() => { if (t.version === v) return; clearInterval(id); console.error('update after release: texture ' + t.image.width + 'x' + t.image.height); }, 2000); }

// Still read while playing, so they stay: the God Quad's halls (the Basilica's doors are cut out of them), tree positions (squirrels climb the
// real trunk), anything animated on the CPU, and whatever sets geometry.userData.keep.
const moves = (g) => Object.values(g.attributes).some((a) => !a.isInstancedBufferAttribute && !a.isInterleavedBufferAttribute && !a.isGLBufferAttribute && a.usage !== THREE.StaticDrawUsage); // refilled while playing, index and all
const reads = (o, m) => o.isSkinnedMesh || moves(o.geometry) || o.geometry.userData.keep || o.geometry.morphAttributes.position || m?.wireframe;

export async function settle(renderer, scene, camera, { batch = 12e6, maps, onProgress = () => {} } = {}) {
  // ---- textures: the ones in material slots and the ones only shaders know
  const tex = new Set(), add = (t) => { if (t?.isTexture && t.image && !t.isRenderTargetTexture && !t.isVideoTexture) tex.add(t); }, geos = new Map(), mats = new Set();
  scene.traverse((o) => {
    for (const m of [].concat(o.material || [])) mats.add(m); if (!o.geometry || !o.isMesh) return;
    let p = o; while (p && p.name !== 'godquad') p = p.parent; const key = [].concat(o.material)[0]?.userData.key || '', q = geos.get(o.geometry) || { keep: false, some: false, batched: !!o.isBatchedMesh };
    q.keep = q.keep || !!p || !!reads(o, o.material); q.some = q.some || /bark|leaf/.test(key); geos.set(o.geometry, q);
  });
  for (const m of mats) { for (const k in m) add(m[k]); const u = renderer.properties.get(m).uniforms; if (u) for (const k in u) { const v = u[k]?.value; if (k === 'tAnim' && v?.isTexture) v.userData.live = true; /* the stands take poses out of the clips while playing (stadium/rise.js) */ if (Array.isArray(v)) v.forEach(add); else add(v); } }
  let left = batch, n = 0; const all = tex.size + geos.size, turn = async (b) => { n++; left -= b; if (left < 0) { left = batch; renderer.getContext().flush(); onProgress(n, all); await nap(); } };
  for (const t of tex) {
    const im = t.image, size = (im.width || im.naturalWidth || 0) * (im.height || im.naturalHeight || 0) * (im.depth || 1) * 4;
    renderer.initTexture(t);
    if (t.isDataTexture || t.isDataArrayTexture || t.isData3DTexture) if (size > 200000 && !t.userData.live) { t.source.data = { width: im.width, height: im.height, depth: im.depth, data: null }; for (const m of t.mipmaps) m.data = null; if (test) watch(t); }
    await turn(size);
  }
  if (maps) maps.B = null; // only builders write it; A stays, the walk tiles around the eye are cut from it while playing
  // ---- geometry: a stand-in with an invisible material makes three upload the buffers and draw nothing
  const stub = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ visible: false })), sc = new THREE.Scene(), done = new Set(); stub.frustumCulled = false; sc.add(stub);
  // every bound three would work out at first sight, before the first release: some geometries share arrays, and an empty array gives NaN
  for (const g of geos.keys()) { if (!g.attributes.position) continue; if (!g.boundingSphere) g.computeBoundingSphere(); if (!g.boundingBox && !g.isInstancedBufferGeometry) g.computeBoundingBox(); }
  scene.traverse((o) => { if (!o.isBatchedMesh) return; for (let i = 0; i < o._geometryCount; i++) { o.getBoundingBoxAt(i, box); o.getBoundingSphereAt(i, ball); } if (!o.boundingSphere) o.computeBoundingSphere(); if (!o.boundingBox) o.computeBoundingBox(); });
  const kept = new Set(), used = new Set(); for (const [g, q] of geos) if (q.keep) { if (g.index) kept.add(g.index); for (const k in g.attributes) kept.add(g.attributes[k].data || g.attributes[k]); }
  for (const g of geos.keys()) if (!g.userData.fused) for (const a of [g.index, ...Object.values(g.attributes)]) if (a) used.add(a);
  for (const [g, q] of geos) {
    if (g.userData.fused) { if (!q.keep) for (const a of [g.index, ...Object.values(g.attributes)]) if (a && !used.has(a) && !kept.has(a) && !done.has(a) && a.array.byteLength >= 4096) { done.add(a); release(a); } continue; } // drawn as part of a larger mesh (src/ranges.js), never uploaded itself
    const size = bytes(g);
    if (!q.keep) for (const k in g.attributes) { const a = g.attributes[k].data || g.attributes[k]; if (done.has(a) || kept.has(a) || a.isInstancedBufferAttribute || a.isInstancedInterleavedBuffer || a.isGLBufferAttribute || a.usage !== THREE.StaticDrawUsage || (q.some && k === 'position') || a.array.byteLength < 4096) continue; done.add(a); a.onUpload(function () { release(this); }); }
    if (!q.keep && !q.batched && g.index && !done.has(g.index) && !kept.has(g.index) && g.index.usage === THREE.StaticDrawUsage && g.index.array.byteLength >= 4096) { done.add(g.index); g.index.onUpload(function () { release(this); }); }
    stub.geometry = g; renderer.render(sc, camera); await turn(size);
  }
  stub.material.dispose(); renderer.getContext().flush(); await nap();
}
