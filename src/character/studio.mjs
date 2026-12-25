import * as T from 'three';
import { cast } from './recipe.mjs';
import { character } from './nd47.mjs';
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(28, 1, 0.01, 100);
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(720, 720);
document.querySelector('main').append(renderer.domElement);
scene.background = new T.Color('#888b90');
const key = new T.DirectionalLight(0xfffaf3, 2.08);
key.position.set(-3, 5, 4);
scene.add(key, new T.HemisphereLight(0xfffaff, 0xbac2d2, 1.58));
const fill = new T.DirectionalLight(0xdce8ff, 1.54);
fill.position.set(1, 2, -3);
scene.add(fill);
let actor;
async function show(i = 0, level = 'studio', view = 'Face', time = 0, mode = 'Talk', edits = {}) {
  actor?.dispose();
  actor = await character({ ...cast[i], ...edits }, level);
  scene.add(actor.root);
  const state = actor.seek(time, mode, true);
  const target = actor.actor.head.getWorldPosition(new T.Vector3());
  target.y -= 0.025;
  if (view === 'Body') target.set(0, 0.91, 0);
  camera.position.copy(target).add(new T.Vector3(0, 0, view === 'Body' ? 4.45 : 0.77));
  camera.lookAt(target);
  renderer.render(scene, camera);
  return { eye: state.eye, tri: renderer.info.render.triangles };
}
window.test = { show };
await show();
window.ready = true;
