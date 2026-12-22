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

// Files the loader will ask for minutes of parsing later are fetched from the first moment, so that a slow line and a slow processor work at
// the same time instead of in turns. assets/preload.json is written by `node tools/perf.cjs ultra phone --load-only --write-preload`.
export async function prefetch(set, lanes = 6) {
  if (navigator.connection?.saveData) return;
  let list; try { list = (await (await fetch('assets/preload.json')).json())[set]; } catch (e) { return; }
  if (!list) return; let i = 0; const lane = async () => { while (i < list.length) { try { await (await fetch(list[i++], { priority: 'low' })).arrayBuffer(); } catch (e) { /* the loader will report it */ } } };
  await Promise.all(Array.from({ length: lanes }, lane));
}
