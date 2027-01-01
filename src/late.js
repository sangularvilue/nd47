// What may come after the first picture: the crowd, the cars, the tailgates and whoever sits in the stands. The visitor walks as soon as the campus stands; these are
// fetched, built, compiled and handed to the graphics card in small steps meanwhile, in a group nobody sees (the yard), and then shown at once in a slow dissolve.
import * as THREE from 'three';
import { finalize, FOLD } from './materials.js';
import { foldScene } from './fold.js';
import { earlyZScene } from './earlyz.js';
import { compileWorld } from './compile.js';
import { settle } from './memory.js';
import { PACE, turn, breather } from './breath.js';
import { PLACES } from './places.js';
import { fault } from './health.js';

// assets nobody needs before the crowd and the far places: fetched after the first picture
export const LATER = /^assets\/(people2?|faces|clothing|cars2|grotto)\//, HERO = /^assets\/people\/(Business_Male_01|anim\/)/;

// what moves into the scene: modules look for bodies and cars among its own children
export function open(scene, yard) { const list = [...yard.children]; yard.visible = true; for (const o of list) scene.add(o); return list; }

export function makeYard(scene) { const g = new THREE.Group(); g.name = 'yard'; g.visible = false; scene.add(g); return g; }

// the same care for the yard as src/boot.js takes of the scene before the first picture
export async function prepare(renderer, scene, camera, yard, { csm, lite, stacks = '' }) {
  yard.updateMatrixWorld(true); finalize(yard, csm); await turn(); if (!/[?&]noearlyz/.test(location.search)) earlyZScene(yard); await turn();
  if (FOLD.on) foldScene(yard, lite); await turn();
  await compileWorld(renderer, scene, camera, { root: yard, batch: 12 }); await compileWorld(renderer, scene, camera, { root: casters(yard), batch: 12 });
  await settle(renderer, yard, camera, { batch: lite ? 2e6 : 4e6, lite, small: true, stacks }); await compileWorld(renderer, scene, camera, { root: yard, batch: 12 });
}
// the shadow maps draw some of it with materials of their own: asked for as if they were the real ones
const KIN = ['isMesh', 'isInstancedMesh', 'isSkinnedMesh', 'isBatchedMesh', 'geometry', 'instanceMatrix', 'instanceColor', 'morphTexture', 'skeleton', 'receiveShadow', 'matrixWorld', 'layers'];
function casters(yard) { const list = []; yard.traverse((o) => { if (!o.customDepthMaterial) return; const q = { material: o.customDepthMaterial }; for (const k of KIN) q[k] = o[k]; list.push(q); }); return { traverse: (f) => list.forEach(f) }; }

// ---- the far places of src/places.js, one after the other, the nearest to the visitor first; a place somebody jumps to comes before all others, behind the loading veil.
// where(): the visitor, [x, y, on foot]; veil(name or null); show(yard, place, behind the veil): moves it into the scene
const NEAR = 150; // metres: closer than this nothing may come in unasked
export function makeArrivals({ renderer, scene, camera, kind, where, veil, show }) {
  let wish = null, mine = Promise.resolve(); const left = () => PLACES.list.filter((p) => !p.there), due = () => (wish ? left().filter((p) => p.far(wish[0], wish[1]) < NEAR || (wish[2] && p.far(wish[2], wish[3]) < 0)) : []);
  // two yards are never prepared at the same time: both would set up the same renderer
  const alone = (f) => { const r = mine.then(f); mine = r.catch(() => {}); return r; }, ready = (yard) => alone(() => prepare(renderer, scene, camera, yard, kind));
  const call = () => { const d = due(); if (d.length) { PACE.rush = true; veil(d[0].name); } else if (wish) { wish = null; PACE.rush = false; veil(null); } return d.length > 0; };
  // somebody is about to be at (x, y), perhaps looking at (tx, ty): true if something of it is not there yet
  const go = (x, y, tx, ty) => { const was = wish; wish = [x, y, tx, ty]; if (!was && !due().length) { wish = null; return false; } return call(); };
  async function run() {
    for (let list; (list = left()).length;) {
      const at = wish || where(), p = list.sort((a, b) => a.far(at[0], at[1]) - b.far(at[0], at[1]))[0], yard = makeYard(scene), breath = breather();
      // whoever walks faster than this gets on sees the veil, not a hole
      try { for (const wait of p.make(yard)) { const w = wait || breath(); if (!w) continue; await w; if (!wish) { const [x, y, foot] = where(); if (foot && p.far(x, y) < 60) go(x, y); } } await ready(yard); await show(yard, p, due().includes(p)); }
      catch (e) { console.warn('place failed: ' + p.name, e); fault('without ' + p.name + ': ' + e.message); }
      p.there = true; if (!yard.children.length) scene.remove(yard); call();
    }
  }
  return { run, ready, go };
}
