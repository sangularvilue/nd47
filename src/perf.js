// Ties the performance modules to the running game. Budgets are in tools/PERF.md, the numbers come from tools/perf.cjs.
// For comparisons: ?nocull ?nosplit ?noearlyz ?nostream ?aotrans switch single measures off.
import { installCulling } from './cull.js';
import { splitInstances } from './tiles.js';
import { streamMural } from './stream.js';
export { warmUp, prefetch } from './boot.js';

export function installPerf({ renderer, scene, camera, csm, post, T, quality, lite, sys, data, TER }) {
  const Q = new URLSearchParams(location.search), stream = !lite && quality !== 'low' && !Q.has('nostream');
  const tiles = Q.has('nosplit') ? null : splitInstances(scene);
  const cull = installCulling({ renderer, scene, camera, csm, post, data, TER, pixels: lite || quality === 'low' ? 2 : 1.2, mirrorPixels: lite ? 6 : 3, texels: lite ? 2 : 1.5 });
  const mural = stream ? streamMural(renderer, scene, camera, 'assets/tex/word_of_life.webp') : null;
  let n = 0; const compose = post.composer.render.bind(post.composer);
  post.composer.render = (dt) => { if (mural && ++n % 30 === 0) mural.update(); compose(dt); };
  const refined = stream && T?.scan?.refine ? T.scan.refine() : Promise.resolve(); // full-size textures, now that nothing more urgent is loading
  return { cull, mural, tiles, refined, sys };
}
