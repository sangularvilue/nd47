// Getting to the first picture sooner, and keeping the tab alive on the way.
import * as THREE from 'three';
import { earlyZScene } from './earlyz.js';

const nap = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'emissiveMap', 'bumpMap'];

// Compile the shaders the game will really use, in the driver's own threads, and hand textures to the GPU a few at a time.
// three compiles for whatever target is bound. The world is drawn into the post chain's linear half-float buffer, so compiling with the
// canvas bound builds a second, never used set of programs and leaves the real ones to freeze the first frame.
export async function warmUp(renderer, scene, camera, onProgress) {
  scene.updateMatrixWorld(true); if (!/[?&]noearlyz/.test(location.search)) earlyZScene(scene);
  const like = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), back = renderer.getRenderTarget();
  renderer.setRenderTarget(like); let done; try { done = renderer.compileAsync(scene, camera); } finally { renderer.setRenderTarget(back); }
  const tex = new Set(); scene.traverse((o) => { for (const m of [].concat(o.material || [])) for (const s of SLOTS) if (m[s]?.image) tex.add(m[s]); });
  let t0 = performance.now(), n = 0;
  for (const t of tex) {
    n++; if (t.image.decode && t.image.complete) { try { await t.image.decode(); } catch (e) { /* the upload decodes it instead */ } }
    renderer.initTexture(t); if (performance.now() - t0 > 12) { onProgress?.(n, tex.size); await nap(); t0 = performance.now(); }
  }
  await done; like.dispose();
}
