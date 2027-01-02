// Compiles the shaders the game will really use. renderer.compile() takes three things from whatever was drawn last, and each wrong one builds a full set of
// programs that is never used while the real ones freeze the first frame: the output colour space (the world goes into the post chain's linear half-float
// buffer, not onto the canvas), and the number of clipping planes (one on every lit material, for the lake's mirror).
import * as THREE from 'three';
import { MIRROR_CLIP } from './materials.js';
import { PACE, spent, begin } from './breath.js';

const asked = new WeakSet(); const nap = () => new Promise((r) => setTimeout(r, 0));
// three.js asks the driver every 10 ms whether it is done, and never says anything again if one object of the set is lost on the way: no wait without an end. What is not ready then is waited for one by one below
let slow = false; const within = (p, ms) => { let t; return Promise.race([p.catch((e) => console.warn('compile', e)), new Promise((r) => { t = setTimeout(() => { slow = true; console.warn('compile: waited long enough'); r(); }, slow ? 1000 : ms); })]).finally(() => clearTimeout(t)); };

// objects that are alike in all that decides on a shader are asked for once: every batch costs a picture's time where pictures come slowly
const kind = (o, m) => { const g = o.geometry, A = g?.attributes || {}; return [...m.map((q) => q.uuid), o.type, +!!o.isInstancedMesh, +!!o.instanceColor, +!!o.instancingMorph, +!!o.morphTexture, +!!o.isSkinnedMesh, +!!o.isBatchedMesh, +!!o._colorsTexture, +!!o.receiveShadow, +!!o.castShadow, ...Object.keys(A).sort(), A.color?.itemSize, ...Object.entries(g?.morphAttributes || {}).map(([n, l]) => n + l.length)].join(); };
// root: what to compile; scene: whose lights shine on it; batch: objects at a time, 0: all at once (the driver then works in its own threads while the page goes on)
export async function compileWorld(renderer, scene, camera, { root = scene, batch = 0, onProgress = () => {} } = {}) {
  const sets = [[], []], kinds = new Set(); root.traverse((o) => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material) return; const m = [].concat(o.material); if (batch) { const k = kind(o, m); if (kinds.has(k)) return; kinds.add(k); } for (const k of [0, 1]) if (m.some((q) => !!q.clippingPlanes?.length === !!k)) sets[k].push(o); });
  const like = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), jobs = [], stub = new THREE.Scene(), dot = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(9, 3)), null), eye = new THREE.Camera(); dot.frustumCulled = false; stub.add(dot);
  const own = [null, [MIRROR_CLIP]].map((clippingPlanes) => new THREE.MeshBasicMaterial({ clippingPlanes }));
  // both stand-ins are drawn before anything else is asked for: the first use of a program waits for the driver, and behind hundreds of others the second one held the page until all were done
  { const back = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate; renderer.setRenderTarget(like); renderer.shadowMap.autoUpdate = false; try { for (const m of own) { dot.material = m; renderer.render(stub, eye); } } finally { renderer.setRenderTarget(back); renderer.shadowMap.autoUpdate = auto; } }
  for (const k of [0, 1]) for (let i = 0; i < sets[k].length;) {
    const part = batch ? sets[k].slice(i, i + batch) : sets[k]; i += part.length; const back = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate;
    renderer.setRenderTarget(like); renderer.shadowMap.autoUpdate = false; dot.material = own[k];
    try { renderer.render(stub, eye); /* leaves the right number of planes behind */ jobs.push(renderer.compileAsync({ traverse: (f) => part.forEach(f), traverseVisible() {} }, camera, scene)); } finally { renderer.setRenderTarget(back); renderer.shadowMap.autoUpdate = auto; }
    if (batch && PACE.live && !spent()) continue; // time left in this picture: ask for more
    if (batch) { await within(Promise.all(jobs.splice(0)), 15000); onProgress(k * sets[0].length + i, sets[0].length + sets[1].length, true); await nap(); begin(); }
  }
  if (jobs.length) await within(Promise.all(jobs), 90000); like.dispose(); own.forEach((m) => m.dispose()); dot.geometry.dispose();
  // The first use of a program waits until the driver has linked it, and three.js asks for all of them in the first frame: 60 s without an answer where the driver
  // cannot say when it is done. One at a time, with a breath whenever 30 ms are gone.
  const all = renderer.info.programs.filter((p) => !asked.has(p)); let t = performance.now(), n = 0;
  for (const p of all) { asked.add(p); n++; if (p.usedTimes > 0 && renderer.getContext().getProgramParameter(p.program, 35714 /* LINK_STATUS, waits */)) p.getUniforms(); /* one that fails says so when something is really drawn with it */ if (performance.now() - t > 30) { onProgress(n, all.length); await nap(); t = performance.now(); } }
}

// While the campus is built many small pictures are drawn (trees from afar, faces, shrubs), each with a material that is thrown away after its one use, and its
// program with it: the next one compiled the same shader again. Held back until the end, all of one kind share a program.
export function holdBakes() {
  const P = THREE.ShaderMaterial.prototype, own = Object.prototype.hasOwnProperty.call(P, 'dispose'), was = P.dispose, held = new Set();
  P.dispose = function () { held.add(this); };
  return () => { if (own) P.dispose = was; else delete P.dispose; for (const m of held) m.dispose(); held.clear(); };
}

// Everything but `keep` out of sight, for a picture of one room; returns what undoes it. The lamps stay, wherever they hang: a shader is written for a certain number
// of lights, and without the two candles of the Grotto every one of them was compiled again for that single picture.
export function alone(scene, keep) {
  const hid = [], lamps = new Set(); scene.traverse((l) => { if (l.isLight) for (let p = l; p; p = p.parent) lamps.add(p); });
  const go = (o) => { for (const c of o.children) { if (c === keep || c.isLight || !c.visible) continue; if (!lamps.has(c)) { hid.push([c]); c.visible = false; continue; } if (c.isMesh) { hid.push([c, c.layers.mask]); c.layers.mask = 0; } go(c); } };
  go(scene); return () => { for (const [o, m] of hid) if (m === undefined) o.visible = true; else o.layers.mask = m; };
}
