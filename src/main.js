import * as THREE from 'three';
import { CSM } from 'three/addons/csm/CSM.js';
import { makeSky } from './sky.js';
import { makePost } from './post.js';
import { finalize, G } from './materials.js';
import { buildGrass } from './foliage.js';
import { buildProps } from './props.js';
import { Terrain, TER } from './terrain.js';
import { isTouch, setupTouch } from './touch.js';
import { GoogleReference } from './googletiles.js';
import { loadScans } from './scans.js';
import { buildFallingLeaves, buildUndergrowth } from './ambient.js';
import { loadKit, cloneAvatar } from './avatars.js';
import { buildEzTrees } from './eztrees.js';
import { libraryTrees, forecourt } from './libext.js';
import { buildLibrary, libraryDoor, floorName, LIB_BASE, LIB_TOWER } from './library.js';
import { makeTextures } from './textures.js';
import { buildWorld, outskirts } from './world.js';
import { buildWindows } from './windows.js';
import { buildLandmarks } from './landmarks.js';
import { prepareGodQuad, buildGodQuad, inGQ, gqPaved } from './godquad.js';
import { buildPeople } from './people.js';
import { makeAgent, animateAgent, makeRocketAgent, animateRocketAgent, Collider } from './player.js';
import { inPoly } from './geo.js';
import { buildHud } from './hud.js';
import { FollowCamera, FlyCamera, Look, Posts } from './camera.js';
import { Director, Dissolve, SHOTS } from './cinema.js';
import { PhotoMode } from './photo.js';
import { makeAudio, Feet } from './audio.js';

const $ = (id) => document.getElementById(id);
const status = (t) => { $('loadmsg').textContent = t; };
const tick = () => new Promise((r) => setTimeout(r, 0));

// Quality: ultra (default on desktop) · high · low — press O to cycle, or add #high / #low to the URL.
const QUALITIES = ['ultra', 'high', 'low'];
// Phones get 'high': modern phones (A17/A18-class) handle AO, grass and cascaded shadows fine
let quality = QUALITIES.includes(location.hash.slice(1)) ? location.hash.slice(1) : isTouch ? 'high' : 'ultra';
const renderer = new THREE.WebGLRenderer({ antialias: false, stencil: false, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
// Phones render at ~1.2× (not the panel's native 3×) — each post-processing buffer scales with this squared
const LITE = isTouch;
const pixelRatio = () => Math.min(devicePixelRatio, quality === 'ultra' ? 1.5 : quality === 'high' ? (LITE ? 1.2 : 1.25) : 1);
renderer.setPixelRatio(pixelRatio());
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NoToneMapping; // tone mapping runs in the post stack
renderer.localClippingEnabled = true; // for the lake mirror clip plane
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
// If the GPU resets (usually memory pressure on phones), reload one quality step lower instead of freezing
renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  const next = { ultra: 'high', high: 'low', low: 'low' }[quality];
  document.getElementById('loadmsg').textContent = 'Graphics reset — reloading at ' + next.toUpperCase() + ' quality…';
  document.getElementById('loading').classList.remove('hidden');
  setTimeout(() => { location.hash = next; location.reload(); }, 900);
});

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.3, 30000);

// --- sky & sun: mid-October, ~2:30 pm, sun in the south-west
// Saturday Oct 17, ~4:45 pm EDT at Notre Dame: sun ~17° up, compass azimuth ~235° (SW) → three azimuth 305°
const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 17), THREE.MathUtils.degToRad(305));
const skyObj = makeSky(scene, renderer, sunDir);
scene.environment = skyObj.env; scene.environmentIntensity = 0.75;
scene.fog = null; // atmosphere is a depth-based post effect (src/atmosphere.js)
// Cascaded shadows: crisp near the camera, still present on distant buildings
const csm = new CSM({
  maxFar: quality === 'low' ? 500 : 1000, cascades: quality === 'low' || LITE ? 2 : 3, mode: 'practical', parent: scene, shadowMapSize: LITE ? 1536 : quality === 'ultra' ? 3072 : quality === 'high' ? 2048 : 1024,
  lightDirection: sunDir.clone().negate(), camera, lightIntensity: 4.2, lightNear: 1, lightFar: 3000, shadowBias: -0.00012,
});
csm.fade = true;
for (const l of csm.lights) { l.color.set(0xffc58f); l.shadow.normalBias = 0.35; }
const hemi = new THREE.HemisphereLight(0x9db6d8, 0x5e4a30, 0.62); scene.add(hemi);
let post;

// --- state
const keys = new Set();
let mode = 'title'; // title | play | drone | map | photo
let yaw = 0, pitch = 0.05, camDist = 4.2;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const follow = new FollowCamera({ reduced: calm }), fly = new FlyCamera(), look = new Look(), feet = new Feet(), dissolve = new Dissolve(renderer.domElement, calm);
let director, photo, audio, camCollider, posts;
const redraw = () => post.composer.render(0);
let agent = makeAgent();
const player = { x: 25, y: -250, h: Math.PI, speed: 0, level: null };
const drone = new THREE.Vector3(), droneRot = { yaw: 0, pitch: -0.3 };
let world, L, people, hud, collider, grass, undergrowth, leaves, ezTrees, lib, gq, windows, worldObjs = [], footPts = [];
// Start points: [label, [x, y] near, [x, y] to face]. Each snaps to the nearest walkway.
const SPAWNS = () => [
  ['Main Quad · Golden Dome', [25, -300], [L.dome.x, L.dome.y]],
  ['God Quad · Sacred Heart', [25, -170], [L.dome.x, L.dome.y]],
  ['Basilica & Grotto', [L.grotto.x - 15, L.grotto.y + 2], [L.grotto.x, L.grotto.y - 1]],
  ["St. Mary's Lake", [-420, 60], [L.dome.x, L.dome.y]],
  ['Touchdown Jesus', [L.mural.x + 3.6, L.mural.y - 81], [L.mural.x, L.mural.y]],
  ['Hesburgh Library doors', [L.mural.x, L.mural.y - 14], [L.mural.x, L.mural.y]],
  ['Library Quad · DOE site', [L.doe.x - 10, L.doe.y - 45], [L.doe.x, L.doe.y]],
  ['Nieuwland (physics)', [L.nieuwland.x, L.nieuwland.y - 55], [L.nieuwland.x, L.nieuwland.y]],
  ['Stadium · Rockne Gate', [436, -350], [L.stadium.x, L.stadium.y]],
  ['Tailgate lots', [560, -760], [L.stadium.x, L.stadium.y]],
  ['South Quad', [-200, -320], [-384, -332]],
  ['North Quad', [205, 60], [L.dome.x, L.dome.y]],
  ['West Quad', [-215, -690], [-190, -560]],
  ['Moreau Seminary', [-250, 640], [-150, 540]],
];
function spawnAt(i) {
  player.level = null;
  const [, near, face] = SPAWNS()[i];
  let best = near, bd = 1e9;
  for (const p of footPts) { const d = (p[0] - near[0]) ** 2 + (p[1] - near[1]) ** 2; if (d < bd) { bd = d; best = p; } }
  [player.x, player.y] = collider.resolve(best[0], best[1], 0.5);
  const fx = face[0] - player.x, fy = face[1] - player.y, l = Math.hypot(fx, fy) || 1;
  yaw = Math.atan2(-fx / l, fy / l); pitch = 0.05;
  player.h = Math.atan2(fx, -fy); player.speed = 0;
  flash(...SPAWNS()[i][0].split(' · ')); follow.ready = false;
}
// Google Photorealistic 3D Tiles reference (G cycles off → Google only → both; key entered in the Reference panel)
const gref = new GoogleReference(scene, camera, renderer);
const REF_MODES = ['off', 'google', 'both'];
function setRefMode(m) {
  if (m !== 'off' && !gref.key) { openRefPanel(); return; }
  if (m !== 'off' && !gref.start()) return;
  gref.mode = m;
  for (const o of worldObjs) o.visible = m !== 'google';
  if (gref.tiles) gref.tiles.group.visible = m !== 'off';
  $('refTag').textContent = m === 'off' ? '' : m === 'google' ? 'Reference: Google 3D Tiles' : 'Reference: Google with ours overlaid';
  flash(m === 'off' ? 'Reference off' : m === 'google' ? 'Google 3D Tiles' : 'Google and ours overlaid');
}
function openRefPanel() { $('refKey').value = gref.key; $('refPanel').classList.remove('hidden'); document.exitPointerLock?.(); }
$('refSave').addEventListener('click', () => { gref.setKey($('refKey').value.trim()); $('refPanel').classList.add('hidden'); if (gref.key) setRefMode('google'); });
$('refClear').addEventListener('click', () => { gref.setKey(''); $('refKey').value = ''; setRefMode('off'); });
$('refClose').addEventListener('click', () => $('refPanel').classList.add('hidden'));
$('refUp').addEventListener('click', () => gref.nudge(-0.5));
$('refDown').addEventListener('click', () => gref.nudge(0.5));
$('openRef').addEventListener('click', openRefPanel);
gref.onStatus = () => {
  $('refErr').textContent = gref.lastError ? 'Last error: ' + gref.lastError + (/400|403|Auth/.test(gref.lastError) ? ' — check the key and that the Map Tiles API is enabled.' : '') : '';
  if (/Auth/.test(gref.lastError || '')) { gref.dispose(); setRefMode('off'); openRefPanel(); }
};

async function init() {
  status('Painting brick & limestone…'); await tick();
  const T = makeTextures();
  status('Loading campus survey (OpenStreetMap)…'); await tick();
  const data = await (await fetch('data/campus.json')).json();
  await prepareGodQuad(data);
  status('Loading scanned materials (Poly Haven, CC0)…'); await tick();
  T.lite = LITE;
  T.scan = await loadScans(renderer, (d, n) => status(`Loading scanned materials… ${d}/${n}`), LITE ? 'assets/tex/512/' : 'assets/tex/');
  T.wordOfLife = T.scan.wordOfLife;
  const before = new Set(scene.children);
  status('Laying LiDAR terrain…'); await tick();
  const b64 = await (await fetch('data/dtm.b64.txt')).text();
  const bin = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
  TER.t = new Terrain(bin.buffer, data.bounds); TER.t.cutGrotto();
  TER.t.carveWater(data.areas.filter((a) => a.t === 'water' || a.t === 'fountain'));
  data.libDoor = libraryDoor(data); if (data.libDoor) data.trees.push(...libraryTrees(data.libDoor));
  { const lb = data.buildings.find((b) => b.id === LIB_BASE); if (lb && lb.g != null) TER.t.flatten(lb.o, lb.g - 223.0 - 0.04); if (lb && data.libDoor) for (const r of forecourt(data.libDoor)) TER.t.flatten(r, lb.g - 223.0 - 0.04); }
  { const tt = TER.t.texture(); G.terr.value = tt.tex; G.terrB.value.copy(tt.bounds); }
  status(`Raising ${data.buildings.length.toLocaleString()} buildings…`); await tick();
  T.skipTrees = true;
  world = buildWorld(data, T, scene, { sunDir });
  // Phones draw every tall tree but only some of the small ones; the outskirts are thinner too
  const survey = LITE ? data.trees.filter((t, i) => t[2] > 0.95 || i % 3 === 0) : data.trees, allTrees = survey.concat(outskirts(data.bounds, LITE ? 2500 : 9000));
  status(`Growing ${survey.length.toLocaleString()} surveyed trees (EZ-Tree)…`); await tick();
  try { ezTrees = await buildEzTrees(allTrees, scene, renderer, quality === 'ultra' ? { nearR: 115, nearMax: 420, res: 320 } : quality === 'high' ? (LITE ? { nearR: 55, nearMax: 120, res: 160, lite: true } : { nearR: 75, nearMax: 240, res: 256 }) : { nearR: 45, nearMax: 100, res: 192 }); console.log('trees', ezTrees.variants.join(' | ')); }
  catch (e) { console.warn('ez-tree failed, using fallback trees', e); T.skipTrees = false; }
  windows = buildWindows(world.windows, scene, { radius: LITE ? 20 : quality === 'ultra' ? 80 : quality === 'high' ? 55 : 24, max: LITE ? 300 : 2600, cast: quality === 'ultra' });
  status('Building God Quad…'); await tick();
  gq = await buildGodQuad(data, scene, renderer, { quality, lite: LITE, csm, leafTex: T.leaf });
  status('Gilding the Dome…'); await tick();
  L = buildLandmarks(data, T, scene, world);
  void 0;
  status('Filling the lots for kickoff…'); await tick();
  status('Dressing the crowd (Rocketbox avatars)…'); await tick();
  const kit = await loadKit((d, n) => status(`Dressing the crowd… ${d}/${n}`), { lite: LITE }).catch((e) => { console.warn(e); return null; });
  status('Filling the lots for kickoff…'); await tick();
  people = buildPeople(data, world, L, scene, kit, quality === 'ultra' ? { near: 140, nearR: 60, farTris: 1100 } : quality === 'high' ? (LITE ? { lite: true, near: 40, nearR: 35, farTris: 450, farMax: 2500, density: 0.45 } : { near: 90, nearR: 45, farTris: 800 }) : { near: 40, nearR: 30, farTris: 400 });
  if (kit) { const ra = makeRocketAgent(kit, cloneAvatar); if (ra) agent = ra; }
  status('Placing benches, lamps & crosswalks…'); await tick();
  buildProps(data, scene);
  undergrowth = buildUndergrowth(data, scene, T, world.draped);
  grass = quality === 'low' ? null : buildGrass(data, scene, LITE ? { patchSize: 26, density: 45 } : undefined);
  leaves = buildFallingLeaves(scene, T, quality === 'low' ? 300 : 900);
  status('Opening Hesburgh Library…'); await tick();
  const libData = await (await fetch('data/library.json')).json().catch(() => null);
  lib = libData ? buildLibrary(data, libData, scene, T) : null;
  const outdoor = world.colliders.filter((c) => !lib || (c.id !== LIB_BASE && c.id !== LIB_TOWER));
  if (lib) { outdoor.push({ segs: lib.outdoorSegs }); outdoor.push(...lib.outdoorColliders); }
  collider = new Collider([...outdoor, ...world.waterPolys.map((w) => ({ o: w.o, hl: [] }))]);
  // the camera ignores water, thin fences and the library's knee-high planters; it does see every wall
  camCollider = new Collider([...world.colliders.filter((c) => c.n !== '' && (!lib || (c.id !== LIB_BASE && c.id !== LIB_TOWER))), ...(lib ? [{ segs: lib.outdoorSegs }] : [])]);
  posts = new Posts(data.trees.map((t) => [t[0], t[1], 0.1 + 0.16 * t[2]]));
  audio = makeAudio({ data, L, ground: TER.h.bind(TER), lite: LITE, paved: (x, y) => inGQ(x, y) && gqPaved(x, y) > 0 }); soundUi();
  hud = buildHud(data, L);
  $('mapClose').addEventListener('click', () => setMode(prevMode || 'play'));
  hud.mapInput((x, y) => {
    look.clear(); cut(0.8);
    if (prevMode === 'drone') { setMode('drone'); fly.stop(); drone.set(x, TER.h(x, y) + 60, -y + 90); droneRot.yaw = 0; droneRot.pitch = -0.5; }
    else {
      // inside a building or on the water? Take the nearest walk instead
      let to = [x, y];
      if (data.buildings.some((b) => inPoly(to, b.o, b.hl)) || world.waterPolys.some((w) => inPoly(to, w.o, w.hl))) { let bd = 1e9; for (const p of footPts) { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < bd) { bd = d; to = p; } } }
      player.level = null; [player.x, player.y] = collider.resolve(to[0], to[1], 0.5); player.speed = 0; follow.ready = false; setMode('play'); }
    flash(hud.nameAt(x, y) || 'On foot');
  });
  worldObjs = scene.children.filter((c) => !before.has(c));
  scene.add(agent);
  status('Compiling shaders…'); await tick();
  finalize(scene, csm);
  post = makePost(renderer, scene, camera, quality, { sunDir, sunMesh: skyObj.sunMesh, groundY: TER.h(25, -300) });
  renderer.compile(scene, camera);
  // spawn on the main quad south of the Dome, facing it
  player.x = 25; player.y = -300; player.h = Math.PI; yaw = 0; // back to the camera, facing the Dome
  footPts = [];
  for (const r of data.roads) if (r.f && r.w >= 2) for (let i = 0; i + 1 < r.p.length; i++) {
    const [ax, ay] = r.p[i], [bx, by] = r.p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 3));
    for (let k = 0; k <= n; k++) footPts.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]);
  }
  $('spawns').innerHTML = SPAWNS().map((s, i) => `<button class="spawn" data-i="${i}">${s[0]}</button>`).join('');
  for (const b of $('spawns').querySelectorAll('button')) b.addEventListener('click', () => { cut(1.4); spawnAt(+b.dataset.i); arrive(); });
  director = new Director({ shots: SHOTS(L), camera, ground: TER.h.bind(TER), dissolve, render: redraw, caption: $('shotCap'), reduced: calm });
  photo = new PhotoMode({ camera, renderer, lite: LITE, render: redraw, resize: () => { renderer.setSize(innerWidth, innerHeight); post.setSize(innerWidth, innerHeight); }, onExit: () => setMode(photoFrom), place: () => hud.nameAt(camera.position.x, -camera.position.z), credit: () => (gref.mode === 'off' ? '' : 'Google · ' + gref.attributions()) });
  $('loading').classList.add('hidden');
  $('title').classList.remove('hidden');
  document.body.classList.add('cine');
  window.__nd = { get gq() { return gq; }, get windows() { return windows; }, get collider() { return collider; }, setTitleT: (t) => { director.t = t; }, get mode() { return mode; }, get audio() { return audio; }, get photo() { return photo; }, follow, get director() { return director; }, setLevel, get lib() { return lib; }, scene, camera, renderer, world, L, people, player, setMode, drone, droneRot, setView, csm, get post() { return post; }, setQuality };
  requestAnimationFrame(loop);
}

// --- input
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (mode === 'photo') { photo.key(e.code); if (e.code === 'KeyP' || e.code === 'Escape') setMode(photoFrom); if (e.code === 'KeyN') $('mute').click(); if (e.code === 'Space' && e.target.tagName !== 'BUTTON') e.preventDefault(); return; }
  if (mode === 'title') { if (e.code === 'Enter' && document.activeElement === document.body) $('start').click(); if (e.code === 'Escape') panel(null); if (e.code !== 'KeyK' && e.code !== 'KeyO' && e.code !== 'KeyN') return; }
  if (e.code === 'KeyF' && (mode === 'play' || mode === 'drone')) setMode(mode === 'play' ? 'drone' : 'play');
  if (e.code === 'KeyM' && (mode === 'play' || mode === 'drone' || mode === 'map')) setMode(mode === 'map' ? (prevMode || 'play') : 'map');
  if (e.code === 'Tab') { e.preventDefault(); $('mission').classList.toggle('open'); }
  if (/Digit[1-9]/.test(e.code) && mode !== 'title') tour(+e.code.slice(5));
  if (e.target && e.target.tagName === 'INPUT') return;
  if (e.code === 'KeyP' && (mode === 'play' || mode === 'drone')) setMode('photo');
  if (e.code === 'KeyN') $('mute').click();
  if (e.code === 'KeyG' && mode !== 'title') setRefMode(REF_MODES[(REF_MODES.indexOf(gref.mode) + 1) % REF_MODES.length]);
  if (e.code === 'KeyK') openRefPanel();
  if (e.code === 'KeyE' && !$('prompt').classList.contains('hidden')) openElevator();
  if (e.code === 'KeyO') setQuality(QUALITIES[(QUALITIES.indexOf(quality) + 1) % QUALITIES.length]);
});
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
renderer.domElement.addEventListener('click', () => { if (mode === 'title') { director?.next(); panel(null); } if (mode === 'play' || mode === 'drone') try { renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); } catch (e) {} });
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== renderer.domElement && !(e.buttons & 1)) return; // drag-to-look fallback
  if (mode === 'play' || mode === 'drone' || mode === 'photo') look.add(e.movementX * 0.0025 * lens(), e.movementY * 0.0022 * lens());
});
const touch = setupTouch({
  onLook: (dx, dy) => {
    if (mode === 'play' || mode === 'drone' || mode === 'photo') look.add(dx * 0.005 * lens(), dy * 0.004 * lens());
  },
  onButton: (a) => {
    if (a === 'drone' && (mode === 'play' || mode === 'drone')) setMode(mode === 'play' ? 'drone' : 'play');
    if (a === 'map') setMode(mode === 'map' ? (prevMode || 'play') : 'map');
    if (a === 'photo') setMode(mode === 'photo' ? photoFrom : 'photo');
    if (a === 'tour') { tourIdx = (tourIdx % VIEWS().length) + 1; tour(tourIdx); }
    if (a === 'obj') $('mission').classList.toggle('open');
  },
});
let tourIdx = 0;
// a long lens turns slower, as it should
function lens() { return mode === 'play' ? 1 : Math.min(1, camera.fov / 50); }
addEventListener('wheel', (e) => { if (mode === 'photo') { photo.zoom(e.deltaY); return; } if (mode === 'play') camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.004, 2.2, 14); });
const lock = () => { if (!isTouch) try { renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); } catch (e) {} };
// dissolve from what is on screen now; call it before moving the camera
function cut(sec) { if (post && mode !== 'map') dissolve.take(redraw, sec, 1.015); }
function arrive() { setMode('play'); follow.arrive(); lock(); }
$('start').addEventListener('click', () => { cut(1.4); arrive(); flash('Main Quad', 'South of the Golden Dome'); });
$('startDrone').addEventListener('click', () => { cut(1.4); setMode('drone'); fly.stop(); drone.set(-150, 180, 420); droneRot.yaw = -0.3; droneRot.pitch = -0.35; camera.fov = 50; camera.updateProjectionMatrix(); lock(); });
// title panels: one open at a time
function panel(id) { for (const b of document.querySelectorAll('#title [data-panel]')) { const on = b.dataset.panel === id && b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on); $(b.dataset.panel).classList.toggle('hidden', !on); } }
for (const b of document.querySelectorAll('#title [data-panel]')) b.addEventListener('click', () => panel(b.dataset.panel));
$('openCredits').addEventListener('click', () => { document.exitPointerLock?.(); $('credits').classList.remove('hidden'); $('crClose').focus(); });
$('crClose').addEventListener('click', () => $('credits').classList.add('hidden'));
$('credits').addEventListener('click', (e) => { if (e.target.id === 'credits') $('credits').classList.add('hidden'); });
addEventListener('keydown', (e) => { if (e.code === 'Escape') for (const id of ['credits', 'refPanel', 'elev']) $(id).classList.add('hidden'); });
// sound starts with the first gesture anywhere, never before
function soundUi() {
  const show = () => { $('sound').classList.toggle('muted', audio.muted || audio.volume === 0); $('mute').setAttribute('aria-pressed', !audio.muted); $('vol').value = Math.round(audio.volume * 100); };
  const wake = () => { audio.start(); if (audio.running) for (const t of ['pointerup', 'keydown', 'touchend']) removeEventListener(t, wake, true); };
  for (const t of ['pointerup', 'keydown', 'touchend']) addEventListener(t, wake, true);
  $('mute').addEventListener('click', () => { audio.setMuted(!audio.muted); show(); $('mute').blur(); }); $('vol').addEventListener('input', (e) => { audio.setVolume(e.target.value / 100); show(); }); $('vol').addEventListener('change', () => $('vol').blur()); show();
}
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); post?.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); csm.updateFrustums(); sizeMaps(); });
// Runtime quality switch: AO, grass and resolution (cascade count is fixed at load)
function setQuality(q) {
  quality = q; renderer.setPixelRatio(pixelRatio()); post.setSize(innerWidth, innerHeight);
  if (post.ao) { post.ao.enabled = q !== 'low'; post.ao.configuration.halfRes = q !== 'ultra'; }
  if (grass) grass.mesh.visible = q !== 'low';
  flash('Graphics: ' + q);
}
function sizeMaps() { const b = $('bigmap'), k = Math.min(2, devicePixelRatio || 1); b.width = innerWidth * k; b.height = innerHeight * k; if (mode === 'map') hud?.drawBig(); }
sizeMaps();

let prevMode = null, photoFrom = 'play';
function setMode(m) {
  if (m === 'map') prevMode = mode;
  if (mode === 'photo' && m !== 'photo') { photo.clean(false); if (m !== 'title') { camera.fov = photo.back; camera.updateProjectionMatrix(); } }
  if (m === 'photo') { photoFrom = mode; document.exitPointerLock?.(); keys.clear(); photo.enter(); }
  look.clear(); if (m !== mode) fly.stop();
  if ((m === 'drone' && mode === 'play') || (m === 'photo' && mode !== 'drone')) { camera.getWorldPosition(drone); const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ'); droneRot.yaw = e.y; droneRot.pitch = e.x; if (m === 'drone' && camera.aspect >= 1) { camera.fov = 50; camera.updateProjectionMatrix(); } }
  if (m === 'play' && mode !== 'map') follow.ready = false;
  mode = m;
  document.body.classList.toggle('cine', m === 'title');
  if (m !== 'title') $('fader').style.opacity = '0';
  document.body.classList.toggle('playing', m !== 'title');
  document.body.classList.toggle('drone', m === 'drone' || m === 'photo'); document.body.classList.toggle('photo', m === 'photo');
  $('title').classList.toggle('hidden', m !== 'title');
  $('hud').classList.toggle('hidden', m === 'title');
  $('bigmapWrap').classList.toggle('hidden', m !== 'map');
  $('modeTag').textContent = m === 'drone' ? 'Drone camera. Space up, Ctrl down, Shift faster, F to return' : '';
  if (m === 'map') { document.exitPointerLock?.(); const p = prevMode === 'drone' ? [drone.x, -drone.z, droneRot.yaw] : [player.x, player.y, yaw]; if (hud.view.s) [hud.view.x, hud.view.y] = p; hud.drawBig(...p); }
}
// cinematic viewpoints (keys 1–9)
const VIEWS = () => [
  ['The Golden Dome', [L.dome.x + 70, 45, L.dome.y - 110], [L.dome.x, 40, L.dome.y]],
  ['Basilica of the Sacred Heart', [L.basilica.x - 60, 30, L.basilica.y - 70], [L.basilica.x, 40, L.basilica.y]],
  ['Touchdown Jesus', [L.mural.x - 20, 14, L.mural.y - 150], [L.mural.x, 38, L.mural.y]],
  ['Notre Dame Stadium', [L.stadium.x - 260, 140, L.stadium.y - 230], [L.stadium.x, 0, L.stadium.y]],
  ['The Grotto', [L.grotto.x - 14, 2.4, L.grotto.y + 4], [L.grotto.x, 3, L.grotto.y - 1]],
  ["St. Mary's Lake", [-720, 16, -40], [L.dome.x, 30, L.dome.y]],
  ['Library Quad — DOE facility', [L.doe.x + 30, 50, L.doe.y - 90], [L.doe.x, 5, L.doe.y]],
  ['South Quad', [-360, 42, -300], [-60, 4, -330]],
];
function setView(p, t) { fly.stop(); look.clear(); p = [p[0], p[1] + TER.h(p[0], p[2]), p[2]]; t = [t[0], t[1] + TER.h(t[0], t[2]), t[2]]; drone.set(p[0], p[1], -p[2]); const d = new THREE.Vector3(t[0] - p[0], t[1] - p[1], -(t[2] - p[2])); droneRot.yaw = Math.atan2(-d.x, -d.z); droneRot.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); }
function tour(n) { const v = VIEWS()[n - 1]; if (!v) return; cut(0.9); if (mode !== 'drone') setMode('drone'); setView(v[1], v[2]); flash(v[0]); camera.fov = 45; camera.updateProjectionMatrix(); }
function flash(t, sub = '') { if (hud) hud.card(t, sub); }

// --- loop
const clock = new THREE.Clock();
let fpsT = 0, frames = 0;
const tmpV = new THREE.Vector3(), tmpE = new THREE.Euler();
const camEnv = { ray: (a, b, c, d) => walls().raycast(a, b, c, d), push: (x, y, r) => walls().resolve(x, y, r), ground: (x, y) => (player.level != null && lib ? lib.floorY(player.level) : TER.h(x, y)), ceil: null, posts: null };
const walls = () => (player.level != null && lib ? activeCollider() : camCollider), rig = { x: 0, y: 0, h: 0, yaw: 0, pitch: 0, dist: 4, speed: 0, aspect: 1 };
const flyFloor = (x, y) => TER.h(x, y) + (mode === 'photo' ? 0.35 : 1.5);
function loop() {
  requestAnimationFrame(loop);
  const raw = clock.getDelta(), dt = Math.min(0.1, raw), wdt = mode === 'photo' ? 0 : dt; // photo mode holds the world still
  dissolve.frame(raw * 1000);
  const [lx, ly] = look.take(dt);
  if (mode === 'title') {
    director.update(dt);
  } else if (mode === 'play' || mode === 'map') {
    yaw -= lx; pitch = THREE.MathUtils.clamp(pitch + ly, -0.7, 1.1);
    if (mode === 'play') movePlayer(dt);
    const inside = player.level != null && lib; camEnv.ceil = inside ? lib.ceilY(player.level) : null; camEnv.posts = inside ? null : posts;
    rig.x = player.x; rig.y = player.y; rig.h = groundY(); rig.yaw = yaw; rig.pitch = pitch; rig.dist = camDist; rig.speed = mode === 'play' ? player.speed : 0; rig.aspect = camera.aspect;
    follow.update(dt, rig, camEnv).apply(camera);
  } else if (mode === 'drone' || mode === 'photo') {
    const ph = mode === 'photo', on = (...k) => k.some((c) => keys.has(c)), ax = (a, b) => (a ? 1 : 0) - (b ? 1 : 0);
    droneRot.yaw -= lx; droneRot.pitch = THREE.MathUtils.clamp(droneRot.pitch - ly, -1.5, 1.4);
    const fast = on('ShiftLeft', 'ShiftRight') || touch.run, cl = THREE.MathUtils.clamp;
    fly.update(dt, drone, droneRot.yaw, droneRot.pitch, cl(ax(on('KeyD'), on('KeyA')) + touch.x, -1, 1), cl(ax(on('KeyW'), on('KeyS')) + touch.y, -1, 1), cl(ax(on('Space', 'KeyE'), on('ControlLeft', 'KeyQ')) + touch.up, -1, 1),
      ph ? (fast ? 14 : 3) : fast ? 180 : 45, { floor: flyFloor, accel: ph ? 6 : 2.6, brake: ph ? 7 : 1.9 });
    camera.position.copy(drone); camera.rotation.set(droneRot.pitch, droneRot.yaw, ph ? THREE.MathUtils.degToRad(photo.roll) : calm ? 0 : fly.bank, 'YXZ');
    if (ph && camera.fov !== photo.fov) { camera.fov = photo.fov; camera.updateProjectionMatrix(); }
  }
  agent.position.set(player.x, groundY(), -player.y); agent.rotation.y = player.h;
  agent.visible = !(mode === 'play' || mode === 'map') || follow.dist > 0.75; // backed against a wall, the lens is inside his head
  if (lib) lib.update(dt, player, camera.position);
  if (post?.atmo) { const inside = player.level != null && !flying();
    hemi.color.set(inside ? 0xfff4e6 : 0x9db6d8); hemi.groundColor.set(inside ? 0xd8cdbb : 0x5e4a30); hemi.intensity = inside ? 1.1 : 0.62; scene.environmentIntensity = inside ? 0.25 : 0.75;
    post.grade.uniforms.get('exposure').value = inside ? (player.level <= 2 ? 0.66 : 0.52) : 0.46; post.atmo.uniforms.get('uDensity').value = inside ? 0 : 0.00045; post.atmo.uniforms.get('uDebug').value = 0; if (post.rays) post.rays.blendMode.opacity.value = inside ? 0 : 1; }
  if (agent.userData.mixer) animateRocketAgent(agent, player.speed, wdt); else animateAgent(agent, player.speed, wdt);
  if (mode === 'photo' && (photoT += dt) > 0.5) { photoT = 0; people.crowd?.resort?.(); } // still choose which people are drawn in full
  people.update(wdt, camera.position);
  if (world.water) world.water.material.uniforms.time.value += wdt * 0.5;
  G.time.value += wdt;
  camera.updateMatrixWorld();
  if (audio.running) {
    if (mode === 'play' && feet.update(dt, agent, player.speed, groundY())) audio.step(player.x, player.y, player.speed > 3.2, player.level != null);
    audio.update(dt, { cam: camera.position, dir: camera.getWorldDirection(tmpV), inside: player.level != null && !flying() && mode !== 'title', paused: mode === 'photo' });
  }
  csm.update();
  if (leaves) { leaves.update(camera.position); if (player.level != null && !flying()) leaves.mesh.visible = false; }
  if (ezTrees) ezTrees.update(wdt, camera.position);
  if (gq) gq.update(dt, camera.position);
  if (windows) windows.update(camera.position);
  if (undergrowth) undergrowth.update(camera.position);
  if (grass) { grass.update(camera.position); if (gref.mode === 'google') grass.mesh.visible = false; }
  skyObj.update(wdt, camera.position);
  gref.update();
  post.composer.render(dt);
  if (gref.mode !== 'off') $('gattr').textContent = 'Google · ' + gref.attributions();
  else $('gattr').textContent = '';
  if (mode !== 'title' && mode !== 'photo') {
    const e = tmpE.setFromQuaternion(camera.quaternion, 'YXZ');
    const px = mode === 'drone' ? camera.position.x : player.x, py = mode === 'drone' ? -camera.position.z : player.y;
    hud.update(dt, px, py, e.y, mode);
  }
  frames++; fpsT += dt; if (fpsT > 1) { $('fps').textContent = `${frames} fps, ${quality}`; frames = 0; fpsT = 0; }
}
let photoT = 0;
const flying = () => mode === 'drone' || mode === 'photo';
const groundY = () => (player.level != null && lib ? lib.floorY(player.level) : TER.h(player.x, player.y));
const activeCollider = () => (player.level != null && lib ? lib.ensure(player.level).collider : collider);
function setLevel(lv, x, y) {
  player.level = lv;
  if (lv != null && x != null) { const p = lib.arrive(lv, x, y); [player.x, player.y] = p; }
  follow.ready = false;
  if (lv != null) flash('Hesburgh Library', floorName(lv));
}
function openElevator() {
  if (!lib || player.level == null) return;
  document.exitPointerLock?.();
  $('elevList').innerHTML = lib.floors.slice().reverse().map((lv) => `<button data-lv="${lv}" class="${lv === player.level ? 'here' : ''}">${lv === -1 ? 'LL' : lv}</button>`).join('');
  for (const b of $('elevList').querySelectorAll('button')) b.addEventListener('click', () => { const lv = +b.dataset.lv; $('elev').classList.add('hidden'); if (lv !== player.level) setLevel(lv, player.x, player.y); });
  $('elev').classList.remove('hidden');
}
$('elevClose').addEventListener('click', () => $('elev').classList.add('hidden'));
$('prompt').addEventListener('click', openElevator);
function movePlayer(dt) {
  let ix = 0, iy = 0;
  if (keys.has('KeyW')) iy += 1; if (keys.has('KeyS')) iy -= 1; if (keys.has('KeyA')) ix -= 1; if (keys.has('KeyD')) ix += 1;
  if (Math.hypot(touch.x, touch.y) > 0.15) { ix = touch.x; iy = touch.y; }
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.run || Math.hypot(touch.x, touch.y) > 0.92;
  const target = ix || iy ? (run ? 5.6 : 1.9) : 0;
  player.speed = THREE.MathUtils.lerp(player.speed, target, 1 - Math.exp(-dt * 8));
  if (ix || iy) {
    // camera-relative: forward = away from camera
    const fwd = [-Math.sin(yaw), Math.cos(yaw)]; // in plan coordinates (x east, y north)
    const rt = [Math.cos(yaw), Math.sin(yaw)];
    let mx = fwd[0] * iy + rt[0] * ix, my = fwd[1] * iy + rt[1] * ix; const l = Math.hypot(mx, my); mx /= l; my /= l;
    const want = Math.atan2(mx, -my); // Rocketbox agent faces -z locally
    let d = want - player.h; d = Math.atan2(Math.sin(d), Math.cos(d));
    player.h += d * (1 - Math.exp(-dt * 12));
    player.x += mx * player.speed * dt; player.y += my * player.speed * dt;
  } else if (player.speed > 0.05) {
    player.x += Math.sin(player.h) * player.speed * dt; player.y += -Math.cos(player.h) * player.speed * dt;
  }
  [player.x, player.y] = activeCollider().resolve(player.x, player.y, 0.35);
  // entering / leaving the library through the south doors
  if (lib) {
    const inside = lib.contains(player.x, player.y, player.level);
    if (inside && player.level == null) setLevel(1);
    else if (!inside && player.level === 1) setLevel(null);
    const near = player.level != null && lib.nearCore(player.x, player.y, player.level);
    $('prompt').classList.toggle('hidden', !near);
  }
}

init().catch((e) => { console.error(e); status('Error: ' + e.message); });
