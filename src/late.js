// What may come after the first picture: the crowd, the cars, the tailgates and whoever sits in the stands. The visitor walks as soon as the campus stands; these are
// fetched, built, compiled and handed to the graphics card in small steps meanwhile, in a group nobody sees (the yard), and then shown at once in a slow dissolve.
import * as THREE from 'three';
import { finalize, FOLD } from './materials.js';
import { foldScene } from './fold.js';
import { earlyZScene } from './earlyz.js';
import { compileWorld } from './compile.js';
import { settle } from './memory.js';
import { PACE, respite, turn, breather } from './breath.js';
import { PLACES } from './places.js';
import { fault } from './health.js';

// assets nobody needs before the crowd and the far places: fetched after the first picture
export const LATER = /^assets\/(people2?|faces|clothing|cars2|grotto)\//, HERO = /^assets\/people\/(Business_Male_01|anim\/)/;

// what moves into the scene: modules look for bodies and cars among its own children
export function open(scene, yard) { const list = [...yard.children]; yard.visible = true; for (const o of list) scene.add(o); return list; }

export function makeYard(scene) { const g = new THREE.Group(); g.name = 'yard'; g.visible = false; scene.add(g); return g; }

// the same care for the yard as src/boot.js takes of the scene before the first picture
export async function prepare(renderer, scene, camera, yard, { csm, lite, stacks = '' }) {
  yard.updateMatrixWorld(true); finalize(yard, csm); await respite(); if (!/[?&]noearlyz/.test(location.search)) earlyZScene(yard); await respite();
  if (FOLD.on) foldScene(yard, lite); await respite();
  await compileWorld(renderer, scene, camera, { root: yard, batch: 12 }); await compileWorld(renderer, scene, camera, { root: casters(yard), batch: 12 });
  await settle(renderer, yard, camera, { batch: lite ? 2e6 : 4e6, lite, small: true, stacks }); await compileWorld(renderer, scene, camera, { root: yard, batch: 12 });
}
// The shadow maps draw some of it with materials of their own: asked for as if they were the real ones, with what three.js lends them from the real one before it draws
// (WebGLShadowMap). Without that a second set was compiled which nobody used.
const KIN = ['isMesh', 'isInstancedMesh', 'isSkinnedMesh', 'isBatchedMesh', 'geometry', 'instanceMatrix', 'instanceColor', 'morphTexture', 'skeleton', 'receiveShadow', 'matrixWorld', 'layers'], BACK = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
function casters(yard) {
  const list = []; yard.traverse((o) => { const d = o.customDepthMaterial; if (!d || !o.castShadow) return; const m = [].concat(o.material)[0]; d.side = m.shadowSide ?? BACK[m.side]; for (const k of ['alphaMap', 'alphaTest', 'map']) d[k] = m[k]; /* no clipping planes: none are used in the shadow maps */ d.clippingPlanes = null; const q = { material: d }; for (const k of KIN) q[k] = o[k]; list.push(q); });
  return { traverse: (f) => list.forEach(f) };
}

// ---- the far places of src/places.js, one after the other, the nearest to the visitor first; a place somebody jumps to comes before all others, behind the loading veil.
// where(): the visitor, [x, y, on foot]; veil(name or null); show(yard, places, behind the veil): moves it into the scene
const NEAR = 150; // metres: closer than this nothing may come in unasked
export function makeArrivals({ renderer, scene, camera, kind, where, veil, show }) {
  let wish = null; const left = () => PLACES.list.filter((p) => !p.there), due = () => (wish ? left().filter((p) => p.far(wish[0], wish[1]) < NEAR || (wish[2] && p.far(wish[2], wish[3]) < 0)) : []);
  const call = () => { const d = due(); if (d.length) { PACE.rush = true; veil(d[0].name); } else if (wish) { wish = null; PACE.rush = false; veil(null); } return d.length > 0; };
  // somebody is about to be at (x, y), perhaps looking at (tx, ty): true if something of it is not there yet
  const go = (x, y, tx, ty) => { const was = wish; wish = [x, y, tx, ty]; if (!was && !due().length) { wish = null; return false; } return call(); };
  const build = async (p, yard) => {
    const breath = breather(); // whoever walks there faster than this gets on sees the veil, not a hole
    for (const wait of p.make(yard)) { const w = wait || breath(); if (!w) continue; await w; if (!wish) { const [x, y, foot] = where(); if (foot && p.far(x, y) < 60) go(x, y); } }
  };
  async function run() {
    for (let list; (list = left()).length;) {
      // in one go as long as nobody asks for a place: what follows costs as much for three as for one
      const yard = makeYard(scene), some = []; let next;
      while ((next = list.filter((p) => !some.includes(p))).length && (!wish || !some.length || due().some((p) => !some.includes(p)))) {
        const at = wish || where(), p = next.sort((a, b) => a.far(at[0], at[1]) - b.far(at[0], at[1]))[0]; some.push(p);
        try { await build(p, yard); } catch (e) { console.warn('place failed: ' + p.name, e); fault('without ' + p.name + ': ' + e.message); }
      }
      try { await prepare(renderer, scene, camera, yard, kind); await show(yard, some, due().some((p) => some.includes(p))); } catch (e) { console.warn('places failed', e); fault('without far places: ' + e.message); }
      for (const p of some) p.there = true; if (!yard.children.length) scene.remove(yard); call();
    }
  }
  return { run, go };
}
