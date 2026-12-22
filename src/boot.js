// Getting to the first picture sooner, and keeping the tab alive on the way.
import * as THREE from 'three';
import { earlyZScene } from './earlyz.js';

const nap = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'emissiveMap', 'bumpMap'];

// Compile the shaders the game will really use, in the driver's own threads, and hand textures to the GPU a few at a time.
// three compiles for whatever target is bound. The world is drawn into the post chain's linear half-float buffer, so compiling with the
// canvas bound builds a second, never used set of programs and leaves the real ones to freeze the first frame.
export async function warmUp(renderer, scene, camera, root = scene, onProgress) {
  const like = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), back = renderer.getRenderTarget();
  root.updateMatrixWorld(true); if (!/[?&]noearlyz/.test(location.search)) earlyZScene(root);
  renderer.setRenderTarget(like); let done; try { done = root === scene ? renderer.compileAsync(scene, camera) : renderer.compileAsync(root, camera, scene); } finally { renderer.setRenderTarget(back); }
  const tex = new Set(); root.traverse((o) => { for (const m of [].concat(o.material || [])) for (const s of SLOTS) if (m[s]?.image) tex.add(m[s]); });
  let t0 = performance.now(), n = 0;
  for (const t of tex) {
    n++; if (t.image.decode && t.image.complete) { try { await t.image.decode(); } catch (e) { /* drawn from the canvas path anyway */ } }
    renderer.initTexture(t); if (performance.now() - t0 > 12) { onProgress?.(n, tex.size); await nap(); t0 = performance.now(); }
  }
  await done; like.dispose();
}

// Build part of the world while the title is already running. `build` gets a stand-in for the scene; what it adds appears in one go, with
// shaders compiled and materials installed, so nothing pops in half finished.
const jobs = new Set();
export function later({ renderer, scene, camera, install }, build) {
  const job = (async () => {
    const wing = new THREE.Group(); await nap(30); await build(wing);
    install(wing); await warmUp(renderer, scene, camera, wing); scene.add(wing); return wing;
  })();
  jobs.add(job); job.catch((e) => console.error('late build', e)).finally(() => jobs.delete(job));
  return job;
}
export const settled = () => jobs.size === 0;
