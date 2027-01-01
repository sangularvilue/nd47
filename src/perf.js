// Ties the performance modules to the running game. Budgets are in tools/PERF.md, the numbers come from tools/perf.cjs.
// For comparisons: ?nocull ?nosplit ?noearlyz ?nostream ?aotrans switch single measures off.
import { installCulling } from './cull.js';
import { splitInstances } from './tiles.js';
import { streamMural } from './stream.js';
export { warmUp, prefetch } from './boot.js';

// the pictures that materials of the scene hold, in their own slots or in the uniforms of what was patched into them
function shown(scene, renderer) {
  const S = new Set(), see = (v) => { for (const t of Array.isArray(v) ? v : [v]) if (t?.isTexture) S.add(t.source); };
  scene.traverse((o) => { for (const m of [o.material, o.customDepthMaterial].flat()) if (m) { for (const k in m) see(m[k]); const u = m.uniforms || renderer.properties.get(m).uniforms; for (const k in u || {}) see(u[k]?.value); } });
  return (s) => S.has(s);
}
export function installPerf({ renderer, scene, camera, csm, post, T, quality, lite, sys, data, TER, settled = Promise.resolve() }) {
  const Q = new URLSearchParams(location.search), stream = !lite && quality !== 'low' && !Q.has('nostream');
  const tiles = Q.has('nosplit') ? null : splitInstances(scene);
  const cull = installCulling({ renderer, scene, camera, csm, post, data, TER, pixels: lite || quality === 'low' ? 2 : 1.2, mirrorPixels: lite ? 6 : 3, texels: lite ? 2 : 1.5 });
  const mural = stream ? streamMural(renderer, scene, camera, 'assets/tex/word_of_life.webp') : null;
  let n = 0; const compose = post.composer.render.bind(post.composer);
  const dim = () => { const gl = renderer.getContext(); renderer.setRenderTarget(null); gl.disable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true); gl.clearColor(28 / 255, 19 / 255, 12 / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT); renderer.resetState(); };
  post.composer.render = (dt) => { if (scene.userData.dark) return dim(); /* inside a church that is not built yet (extras/basilica.js) */ if (mural && ++n % 30 === 0) mural.update(); compose(dt); };
  const refined = settled.then(() => (stream && T?.scan?.refine ? T.scan.refine(undefined, shown(scene, renderer)) : null)); // full-size textures, once nothing more urgent is loading
  return { cull, mural, tiles, refined, sys, adopt(root) { if (!Q.has('nosplit')) tiles.add(splitInstances(root)); cull?.inst?.add(root); } }; // adopt: what came later
}
