// Small test scene: real terrain, survey data, sky and sun, but only the named module(s). window.__stage.shot([x,h,y],[tx,th,ty],fov) renders a frame.
import * as THREE from 'three';
import { makeSky, SUN } from '../src/sky.js';
import { installSoftShadows } from '../src/shadows.js';
import { OUTDOORS, useFilmToneMapping } from '../src/film.js';
import { Terrain, TER } from '../src/terrain.js';
import { buildExtras } from '../src/extras.js';
import { makeTextures } from '../src/textures.js';
import { loadScans } from '../src/scans.js';
import { createEngine } from '../src/engine.js';
import { installMaterial } from '../src/materials.js';
import { sunVector } from '../src/sun.js';
import { filmFiltering } from '../src/level.js';
import { GI, loadGI, setOutdoorLight } from '../src/gi.js';
const q = new URLSearchParams(location.search), at = (p) => new URL('../' + p, import.meta.url).href;
if (q.has('gq')) { const b = document.createElement('base'); b.href = at(''); document.head.append(b); } // modules load assets/... relative to the page
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true, preserveDrawingBuffer: true });
filmFiltering(renderer, THREE);
renderer.setSize(innerWidth, innerHeight); useFilmToneMapping(renderer); // the campus film curve and exposure
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; document.body.append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 30000);
const sunDir = new THREE.Vector3(...sunVector());
installSoftShadows(sunDir, q.get('q') || 'ultra', q.has('lite'));
const sky = makeSky(scene, renderer, sunDir, { clouds: at('assets/tex/clouds.webp') }); await sky.ready; scene.environmentIntensity = OUTDOORS.env;
scene.add(new THREE.HemisphereLight(OUTDOORS.sky, OUTDOORS.ground, OUTDOORS.hemi));
const sun = new THREE.DirectionalLight(SUN.color, SUN.direct); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.04; scene.add(sun, sun.target);
const T = makeTextures(); T.lite = q.has('lite'); T.scan = q.has('noscans') ? {} : await loadScans(renderer, () => {}, at('assets/tex/')).catch(() => ({}));  if (q.has('mural')) T.wordOfLife = T.scan.wordOfLife;
const data = await (await fetch(at('data/campus.json'))).json();
const bin = Uint8Array.from(atob(await (await fetch(at('data/dtm.b64.txt'))).text()), (c) => c.charCodeAt(0));
TER.t = new Terrain(bin.buffer, data.bounds); const wantGrotto = /(^|,)grotto(,|$)/.test(q.get('m') || ''); if (wantGrotto) TER.t.cutGrotto(); if (q.has('water')) TER.t.carveWater(data.areas.filter((a) => a.t === 'water' || a.t === 'fountain')); // water=1: lakes at their level
if (/(^|,)corby(,|$)/.test(q.get('m') || '')) { const { prepareCorby, grade } = await import('../src/extras/corby/plan.js'); prepareCorby(data); grade(TER.t); } // as on campus, before the walls are built
if (!q.has('nogi')) await loadGI({ lite: q.has('lite'), dir: at('assets/gi/') }).catch((e) => console.warn('no baked light', e.message));
const ground = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x4c5a30, roughness: 1 })); ground.receiveShadow = true; scene.add(ground); installMaterial(ground.material, null);
let WALLS = null; const engine = createEngine({ base: (x, y) => TER.h(x, y), walls: () => WALLS }), who = { x: 0, y: 0, h: 0, speed: 0, level: null }; // __stage.walk(x, y, vx, vy, sec) sends somebody through a door
let GQ = null, raiseGQ = null; if (q.has('gq')) { const { prepareGodQuad, buildGodQuad } = await import('../src/godquad.js'); await prepareGodQuad(data); raiseGQ = async () => { GQ = await buildGodQuad(data, scene, renderer, { quality: q.get('q') || 'ultra', lite: q.has('lite'), csm: null, lawn: null, leafTex: null }); }; if (!q.has('bld')) await raiseGQ(); } // gq=1: the real halls of God Quad, streamed as on campus
// bld=<OSM ids, or x,y,radius with r=1>: these buildings as buildWorld makes them, on the real ground, with their windows; the modules in m= then work as on campus. HALLS.md
let WORLD = null, WIN = null; if (q.has('bld')) {
  document.querySelector('base') || document.head.append(Object.assign(document.createElement('base'), { href: at('') }));
  const [{ buildWorld }, { loadMasonry }, { loadWalls }, { loadGround }, { buildWindows }, { G }] = await Promise.all(['world', 'masonry', 'extras/walls', 'ground', 'windows', 'materials'].map((f) => import(`../src/${f}.js`)));
  const v = q.get('bld').split(',').map(Number), near = (b) => Math.hypot(b.c[0] - v[0], b.c[1] - v[1]) < v[2]; data.buildings = data.buildings.filter((b) => (q.has('r') ? near(b) : v.includes(b.id))); if (q.get('tree') === 'data') { await (await import('../src/eztrees.js')).settleTrees(data, at('data/')); (await import('../src/signature/outdoors.js')).prepareOutdoors(data); if (wantGrotto) data.trees = (await import('../src/grotto/plan.js')).plantWood(data.trees); } window.__trees = q.get('tree') === 'data' ? data.trees.filter((t) => Math.hypot(t[0] - v[0], t[1] - v[1]) < (+q.get('tr') || v[2] * 1.15)) : []; if (T.lite && q.has('all')) window.__trees = await phoneTrees(data); data.trees = window.__trees; T.ultra = !T.lite; T.skipTrees = true;
  await Promise.all([loadMasonry(renderer, at('assets/tex/'), false), loadWalls(renderer, at('assets/'), false, 'ultra', ['buff', 'lime', 'brick', 'conc'])]); T.ground2 = await loadGround(renderer, T.lite); { const tt = TER.t.texture(); G.terr.value = tt.tex; G.terrB.value.copy(tt.bounds); }
  if (q.has('lib')) { data.libDoor = (await import('../src/library.js')).libraryDoor(data); const { forecourt } = await import('../src/libext.js'), lb = data.buildings.find((b) => b.id === 16109833); if (data.libDoor) for (const r of [lb.o, ...forecourt(data.libDoor)]) TER.t.flatten(r, lb.g - 223.0 - 0.04); }
  WORLD = buildWorld(data, T, scene, { sunDir }); if (q.get('tree') === 'data' && !(T.lite && q.has('all'))) window.__trees = data.trees; /* with those the halls' own planting adds */ data.trees = []; /* the ground has its rings round the trunks by now */ WIN = buildWindows(WORLD.windows, scene, { radius: 77, max: 2600, cast: true, mid: 200 });
  await raiseGQ?.(); // after the halls, as on campus: the doorways cut into the baked ones are known by now
}
if (q.has('lib')) { const { buildLibraryExterior } = await import('../src/libext.js'); if (data.libDoor) buildLibraryExterior(data, scene, T).traverse((o) => { for (const m of [o.material].flat()) if (m) installMaterial(m, null); }); } // lib=1 with bld=16109833,1185999646: the outside of the library, without the mural; mural=1 hangs it
let GRASS = null; if (WORLD && q.has('grass')) { const { buildGrass } = await import('../src/grass.js'); GRASS = buildGrass(scene, WORLD.maps, T.lite ? 'lite' : q.get('q') || 'ultra'); } // grass=1, with bld= and r=1: the blades round the camera, as on campus
const extras = await buildExtras({ engine, scene, T, data, L: null, world: WORLD, TER, renderer, camera, sunDir, quality: q.get('q') || 'ultra', lite: q.has('lite'), film: q.has('film'), stage: !WORLD }, (q.get('m') || '').split(',').filter(Boolean));
if (WORLD) WALLS = { polys: engine.cutWalls([...WORLD.colliders, ...extras.ctx.colliders]) }; // with bld= a walk meets the same walls as on campus
if (WORLD) scene.traverse((o) => { for (const m of [o.material].flat()) if (m?.userData?.patches || m?.isMeshStandardMaterial) installMaterial(m, null); });
if (wantGrotto) { // m=grotto: built with the landmarks on campus, on its own here
  const w = { colliders: [] }, L = (await import('../src/grotto.js')).buildGrotto([-98.4, 2.8], scene, w, -Math.PI / 2, T); await L.ready; L.group.traverse((o) => { if (o.material) installMaterial(o.material, null); }); window.__grotto = { ...L, colliders: w.colliders };
  if (q.has('trees')) { const { buildEzTrees } = await import('../src/eztrees.js'), { plantWood } = await import('../src/grotto/plan.js'), z = await buildEzTrees(plantWood([]), scene, renderer, { dir: at('assets/tex/'), sunDir, data }); extras.live.push({ name: 'trees', update: (dt, cam) => z.update(dt, cam, camera) }); }
}
if (q.has('tree')) { // tree=data with bld=x,y,radius&r=1: the surveyed ones round there. tree=x,y,h,species[;x,y,h,species...]: these trees with their litter and falling leaves
  document.querySelector('base') || document.head.append(Object.assign(document.createElement('base'), { href: at('') }));
  const { buildEzTrees } = await import('../src/eztrees.js'), { buildFallingLeaves } = await import('../src/ambient.js'), { G } = await import('../src/materials.js');
  if (!G.terr.value) { const tt = TER.t.texture(); G.terr.value = tt.tex; G.terrB.value.copy(tt.bounds); }
  const z = await buildEzTrees(q.get('tree') === 'data' ? window.__trees : q.get('tree').split(';').map((t) => { const [x, y, h, sp] = t.split(','); return [+x, +y, h / 16, 0, sp]; }), scene, renderer, { ...(T.lite ? { r0: 13, r1: 46, max0: 5, max1: 45, res: 96, frames: 6, share: 0.55, lite: true, dir: at('assets/tex/512/') } : { r0: +(q.get('r0') || 38), r1: +(q.get('r1') || 112), dir: at('assets/tex/') }), sunDir, data: WORLD || window.__trees?.length ? data : { buildings: [] } }), f = buildFallingLeaves(scene, T, T.lite ? 'high' : 'ultra'); window.__trees = z;
  scene.traverse((o) => { if (o.material?.userData?.patches) installMaterial(o.material, null); });
  console.warn('trees', z.variants.filter((v) => !/ x0 /.test(v)).join(' | ')); let first = true;
  extras.live.push({ name: 'trees', update: (dt, cam) => { z.update(first ? 1 : 0.8, cam, camera); f.update(cam, z); if (f.lying?.count && f.lying.count.join() !== window.__lying) { window.__lying = f.lying.count.join(); console.warn('lying leaves near, far', window.__lying); } } });
}
if (q.has('shrubs')) { // shrubs=1, with tree=: the clipped shrubs along the halls; __shrubs lists where each kind stands
  const { buildUndergrowth } = await import('../src/ambient.js'), u = buildUndergrowth(data, scene, T, (b) => b.build()); scene.traverse((o) => { if (o.material?.userData?.patches) installMaterial(o.material, null); });
  extras.live.push({ name: 'shrubs', update: (dt, cam) => u.update(cam) }); console.warn('shrubs', u.shrubs);
}
if (q.has('crowd')) window.__crowd = await (await import('./crowd_stage.js')).build({ scene, data, TER, renderer, sunDir, extras, camera, q }); // crowd=10000: that many people on the real walks and lawns
if (q.has('team')) window.__team = await (await import('./team/stage_team.js')).build({ scene, TER, q, sunDir });
if (q.has('gear')) window.__gear = await (await import('./gear/stage_gear.js')).build({ scene, q });
if (q.has('cars')) window.__cars = await (await import('./cars/stage_cars.js')).build({ scene, TER, q });
if (WORLD && q.has('street')) { const up = await (await import('./lots_stage.js')).build(scene, data, T.lite, WORLD.maps); extras.live.push({ name: 'street', update: (dt, p) => up({ position: p.position || p }) }); } // street=1: parked cars, tailgates, crossings
// lite=1 stands for a phone (the options are those of src/main.js); with all=1 it plants every tree a phone plants, for counting
async function phoneTrees(data) { const { farTrees } = await import('../src/signature/beyond.js'), { outskirts } = await import('../src/world.js'), { placeKey } = await import('../src/geo.js'); return data.trees.filter((t) => t[2] > 0.95 || placeKey(t) % 3 === 0).concat(farTrees(data.bounds, 2500, outskirts)); }
function lay(x, y, R = +(q.get('gr') || 70), n = 70) { // terrain patch around the subject
  const g = new THREE.PlaneGeometry(2 * R, 2 * R, n, n); g.rotateX(-Math.PI / 2); g.translate(x, 0, -y); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, TER.h(p.getX(i), -p.getZ(i)) - 0.02); g.computeVertexNormals(); ground.geometry.dispose(); ground.geometry = g; ground.visible = !q.has('noground') && !WORLD;
  const c = new THREE.Vector3(x, TER.h(x, y), -y), S = +(q.get('sr') || 30), s = sun.shadow.camera; sun.target.position.copy(c); sun.position.copy(c).addScaledVector(sunDir, 200); Object.assign(s, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 3400 }); s.updateProjectionMatrix(); sun.shadow.radius = 1 / (2 * S); sun.shadow.bias = -0.05 / 3400;
}
// surr=1: the panes mirror a cube of this scene, taken once as in the game. __stage.panes(): where the windows of the fitted halls stand in the last picture, [x0, y0, x1, y1] in pixels
if (q.has('surr')) { const { captureSurroundings } = await import('../src/masonry.js'), v = q.get('bld').split(',').map(Number); lay(v[0], v[1], 120); sky.update(0); await captureSurroundings(renderer, scene, new THREE.Vector3(v[0], TER.h(v[0], v[1]) + 5, -v[1]), { size: 128, sunDir }); }
const panes = async () => { const { openRect, CELL } = await import('../src/windows.js'), out = [], P = new THREE.Vector3(), w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight; for (const c of WIN?.cells || []) {
  if ((camera.position.x - c.cx) * -c.dz + (camera.position.z - c.cz) * c.dx < 2) continue; const r = openRect(c.k), W = CELL[c.k][0] * c.sx, H = CELL[c.k][1] * c.sy, b = [1e9, 1e9, -1e9, -1e9]; let ok = true;
  for (const u of [r[0], r[2]]) for (const v of [r[1], r[3]]) { P.set(c.x + c.dx * u * W, c.y + v * H, c.z + c.dz * u * W).project(camera); if (P.z > 1 || Math.abs(P.x) > 1 || Math.abs(P.y) > 1) ok = false; const X = (P.x + 1) / 2 * w, Y = (1 - P.y) / 2 * h; b[0] = Math.min(b[0], X); b[1] = Math.min(b[1], Y); b[2] = Math.max(b[2], X); b[3] = Math.max(b[3], Y); }
  if (ok) out.push(b.map((v) => Math.round(v * 10) / 10)); } return out; };
window.__stage = { panes, gq: GQ, GI, setOutdoorLight, engine, walk(x, y, vx, vy, sec) { who.x = x; who.y = y; for (let t = 0; t < sec; t += 1 / 60) { engine.move(vx, vy); engine.update(1 / 60, who); } return [who.x, who.y, engine.doors.list.map((d) => d.openness)]; }, scene, camera, renderer, extras, TER, THREE, sun, shot(e, t, fov = 50, steps = 3) {
  lay(t[0], t[2]); camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(e[0], TER.h(e[0], e[2]) + e[1], -e[2]); camera.lookAt(t[0], TER.h(t[0], t[2]) + t[1], -t[2]); camera.updateMatrixWorld();
  if (q.has('holes')) { const pink = new THREE.MeshBasicMaterial({ color: 0xff00ff, side: THREE.DoubleSide }); ground.material = pink; scene.background = new THREE.Color(0xff00ff); scene.traverse((o) => { if (o.isMesh && o.material?.isShaderMaterial) o.visible = false; }); } // whatever shows through a wall or floor shows pink
  WORLD?.updateGround?.(camera.position); GRASS?.update(camera); WIN?.update(camera.position); GQ?.update(1, camera.position); window.__cars?.update(camera.position, true); window.__team?.update(camera.position); window.__gear?.update(camera.position.x, -camera.position.z);
  for (let i = 0; i < steps; i++) extras.update(0.033, camera.position, { x: e[0], y: e[2] }); sky.update(0); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', 0.92); } };
