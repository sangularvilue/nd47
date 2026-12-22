// Ties the performance modules to the running game. See tools/PERF.md for the budgets and tools/perf.cjs for the numbers.
import * as THREE from 'three';
import { installCulling } from './cull.js';
import { splitInstances } from './tiles.js';
import { streamMural } from './stream.js';

export function installPerf({ renderer, scene, camera, csm, post, T, quality, lite }) {
  const Q = new URLSearchParams(location.search);
  if (!Q.has('nosplit')) splitInstances(scene);
  const cull = installCulling({ renderer, scene, camera, csm, post, pixels: lite || quality === 'low' ? 2 : 1.2, mirrorPixels: lite ? 6 : 3, texels: lite ? 2 : 1.5 });
  let mural = null; if (!lite && quality !== 'low' && !Q.has('nostream')) mural = streamMural(renderer, scene, camera, 'assets/tex/word_of_life.webp');
  let n = 0; const compose = post.composer.render.bind(post.composer);
  post.composer.render = (dt) => { if (mural && ++n % 30 === 0) mural.update(); compose(dt); };
  return {
    cull, mural,
    // after more of the world has been added
    refresh(root) { if (root && !Q.has('nosplit')) splitInstances(root); cull?.list(); },
    // full-size textures, once nothing more urgent is loading
    refine: () => (lite || quality === 'low' || !T.scan.refine ? null : T.scan.refine()),
  };
}
