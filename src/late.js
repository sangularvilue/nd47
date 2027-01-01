// What may come after the first picture: the crowd, the cars, the tailgates and whoever sits in the stands. The visitor walks as soon as the campus stands; these are
// fetched, built, compiled and handed to the graphics card in small steps meanwhile, in a group nobody sees (the yard), and then shown at once in a slow dissolve.
import * as THREE from 'three';
import { finalize, FOLD } from './materials.js';
import { foldScene } from './fold.js';
import { earlyZScene } from './earlyz.js';
import { compileWorld } from './compile.js';
import { settle } from './memory.js';
import { turn } from './breath.js';

// assets nobody needs before the crowd: fetched after the first picture
export const LATER = /^assets\/(people2?|faces|clothing|cars2)\//, HERO = /^assets\/people\/(Business_Male_01|anim\/)/;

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
