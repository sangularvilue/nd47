// Getting to the first picture sooner, and keeping the tab alive on the way.
import { earlyZScene } from './earlyz.js';
import { fuse } from './ranges.js';
import { settle } from './memory.js';
import { compileWorld } from './compile.js';
import { foldScene } from './fold.js';
import { FOLD } from './materials.js';

const nap = (ms = 0) => new Promise((r) => setTimeout(r, ms));

// Compile the shaders the game will really use (src/compile.js), and hand textures to the GPU a few at a time. On a desktop the driver compiles in its own threads
// meanwhile; a phone gets a few at a time, and nothing else on top.
export async function warmUp(renderer, scene, camera, { status = () => {}, maps, lite = false, stacks } = {}) {
  scene.updateMatrixWorld(true); if (!/[?&]noearlyz/.test(location.search)) earlyZScene(scene); if (!/[?&]nofuse/.test(location.search)) fuse(scene);
  if (FOLD.on && !/[?&]nofold/.test(location.search)) console.log('fold', JSON.stringify(foldScene(scene, lite))); // fewer programs
  const done = compileWorld(renderer, scene, camera, { batch: lite ? 60 : 0, onProgress: (n, m, first) => status(`${first ? 'Compiling' : 'Checking'} shaders… ${n}/${m}`) }); if (lite) await done;
  await nap();
  await settle(renderer, scene, camera, { maps, lite, small: true, stacks, onProgress: (n, m) => status(`Handing the campus to the graphics card… ${n}/${m}`) });
  status('Compiling shaders…'); await done;
}

// Files the loader will ask for minutes of parsing later are fetched from the first moment, so that a slow line and a slow processor work at
// the same time instead of in turns. assets/preload.json is written by `node tools/perf.cjs ultra high low --load-only --write-preload`.
// want(file): which of them now
export async function prefetch(set, want = () => true, lanes = 6) {
  if (navigator.connection?.saveData) return;
  let list; try { list = (await (await fetch('assets/preload.json')).json())[set]; } catch (e) { return; }
  if (!list) return; list = list.filter(want); let i = 0; const lane = async () => { while (i < list.length) { try { await (await fetch(list[i++], { priority: 'low' })).arrayBuffer(); } catch (e) { /* the loader will report it */ } } };
  await Promise.all(Array.from({ length: lanes }, lane));
}
