// Compiles the shaders the game will really use. renderer.compile() takes three things from whatever was drawn last, and each wrong one builds a full set of
// programs that is never used while the real ones freeze the first frame: the output colour space (the world goes into the post chain's linear half-float
// buffer, not onto the canvas), and the number of clipping planes (one on every lit material, for the lake's mirror).
import * as THREE from 'three';
import { MIRROR_CLIP } from './materials.js';

const nap = () => new Promise((r) => setTimeout(r, 0));

// root: what to compile; scene: whose lights shine on it; batch: objects at a time, 0: all at once (the driver then works in its own threads while the page goes on)
export async function compileWorld(renderer, scene, camera, { root = scene, batch = 0 } = {}) {
  const sets = [[], []]; root.traverse((o) => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material) return; const m = [].concat(o.material); for (const k of [0, 1]) if (m.some((q) => !!q.clippingPlanes?.length === !!k)) sets[k].push(o); });
  const like = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), jobs = [], stub = new THREE.Scene(), dot = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(9, 3)), null), eye = new THREE.Camera(); dot.frustumCulled = false; stub.add(dot);
  const own = [null, [MIRROR_CLIP]].map((clippingPlanes) => new THREE.MeshBasicMaterial({ clippingPlanes }));
  for (const k of [0, 1]) for (let i = 0; i < sets[k].length;) {
    const part = batch ? sets[k].slice(i, i + batch) : sets[k]; i += part.length; const back = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate;
    renderer.setRenderTarget(like); renderer.shadowMap.autoUpdate = false; dot.material = own[k];
    try { renderer.render(stub, eye); /* leaves the right number of planes behind */ jobs.push(renderer.compileAsync({ traverse: (f) => part.forEach(f), traverseVisible() {} }, camera, scene)); } finally { renderer.setRenderTarget(back); renderer.shadowMap.autoUpdate = auto; }
    if (batch) { await jobs[jobs.length - 1]; await nap(); }
  }
  return Promise.all(jobs).then(() => { like.dispose(); own.forEach((m) => m.dispose()); dot.geometry.dispose(); });
}

// While the campus is built many small pictures are drawn (trees from afar, faces, shrubs), each with a material that is thrown away after its one use, and its
// program with it: the next one compiled the same shader again. Held back until the end, all of one kind share a program.
export function holdBakes() {
  const P = THREE.ShaderMaterial.prototype, own = Object.prototype.hasOwnProperty.call(P, 'dispose'), was = P.dispose, held = new Set();
  P.dispose = function () { held.add(this); };
  return () => { if (own) P.dispose = was; else delete P.dispose; for (const m of held) m.dispose(); held.clear(); };
}
