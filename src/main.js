import * as THREE from 'three';
import { CSM } from 'three/addons/csm/CSM.js';
import { makeSky, SUN } from './sky.js';
import { installSoftShadows, cascadeOptions, SunShadows } from './shadows.js';
import { Governor } from './governor.js';
import { startQuality, afterReset, fitStore, cardName, makeTiming, roomFor } from './fit.js';
import { OUTDOORS } from './film.js';
import { makePost } from './post.js';
import { finalize, G, FOLD } from './materials.js';
import { sunVector } from './sun.js';
import { GI, loadGI, setOutdoorLight, localLight } from './gi.js';
import { buildGrass } from './grass.js';
import { loadGround } from './ground.js';
import { buildProps } from './props.js';
import { Terrain, TER } from './terrain.js';
import { SURF } from './surface.js';
import { isTouch, setupTouch } from './touch.js';
import { loadGuard } from './guard.js';
import { GoogleReference } from './googletiles.js';
import { loadScans } from './scans.js';
import { loadMasonry, captureSurroundings } from './masonry.js';
import { loadWalls } from './extras/walls.js';
import { buildFallingLeaves, buildUndergrowth } from './ambient.js';
import { loadKit, loadHero, cloneAvatar } from './avatars.js';
import { enhancePeople, enhanceHero } from './extras/faces.js';
import { PAIR } from './extras/people2.js';
import { buildEzTrees, startTrees, settleTrees } from './eztrees.js';
import { libraryTrees, forecourt } from './libext.js';
import { buildLibrary, libraryDoor, floorName, LIB_BASE, LIB_TOWER } from './library.js';
import { makeTextures } from './textures.js';
import { worldSteps, outskirts } from './world.js';
import { breather, PACE, respite, turn } from './breath.js';
import { LATER, HERO, makeYard, makeArrivals, prepare, open as openYard } from './late.js';
import { PLACES } from './places.js';
import { watch, health, fault } from './health.js';
import { lakeEdge } from './signature/outdoors2.js';
import { farTrees } from './signature/beyond.js';
import { onCampus } from './signature/edge.js';
import { buildWindows } from './windows.js';
import { buildLandmarks } from './landmarks.js';
import { prepareOutdoors } from './signature/outdoors.js';
import { prepareCorby, grade as gradeCorby } from './extras/corby/plan.js';
import { prepareGodQuad, buildGodQuad, inGQ, gqPaved } from './godquad.js';
import { buildPeople } from './people.js';
import { loadCars } from './cars.js';
import { loadTailgates } from './tailgate.js';
import { makeAgent, animateAgent, makeRocketAgent, animateRocketAgent, Collider } from './player.js';
import { inPoly, placeKey } from './geo.js';
import { buildHud } from './hud.js';
import { warmUp, prefetch, installPerf } from './perf.js';
import { fetchPlans } from './plans.js';
import { compileWorld, holdBakes } from './compile.js';
import { foldContext } from './fold.js';
import { squeezeContext, tryOut } from './astc.js';
import { SMALL, small } from './small.js';
import { handOver } from './memory.js';
import { buildExtras } from './extras.js';
import { FILM, filmFiltering } from './level.js';
import { createEngine } from './engine.js';
import { wireCampus } from './engine/campus.js';
import { makeMeter } from './meter.js';
import { poseSeat } from './engine/pose.js';
import { FollowCamera, FlyCamera, Look, Posts } from './camera.js';
import { Director, Dissolve, SHOTS } from './cinema.js';
import { PhotoMode } from './photo.js';
import { makeAudio, Feet } from './audio.js';
import { parseLink } from './viewlink.js';

const $ = (id) => document.getElementById(id);
const guard = loadGuard(isTouch);
if (guard.was) $('loadmsg').insertAdjacentHTML('afterend', '<div id="loadwas" class="note"></div>'), $('loadwas').textContent = `The last start stopped at “${guard.was}”. Starting a lighter version.`;
let gone = false; // the graphics card gave up: whatever still loads stays quiet
const status = (t) => { if (gone) return; $('loadmsg').textContent = t; guard.stage(t); };
const tick = () => new Promise((r) => { if (!gone) setTimeout(r, 0); });
let roofed = false; const built = (name) => { roofed ||= name === 'roofs'; return LITE && roofed ? handOver(renderer, scene, camera) : null; }; // phones: what is finished goes to the graphics card at once; the roofs still cut into the buildings

// Quality: ultra · high · low. The start goes by the graphics card and by what held here before (src/fit.js); press O to cycle, or add #ultra / #high / #low to the URL. #film is ultra plus what only an offline render can afford (src/level.js).
const QUALITIES = ['ultra', 'high', 'low'];
// Phones get 'high': modern phones (A17/A18-class) handle AO, grass and cascaded shadows fine
const renderer = new THREE.WebGLRenderer({ antialias: false, stencil: false, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
filmFiltering(renderer, THREE);
watch(renderer);
const card = isTouch ? '' : cardName(renderer.getContext()), firstQ = startQuality({ film: FILM, hash: location.hash.slice(1), touch: isTouch, lean: guard.lean, saved: fitStore.get(), card });
SMALL.on = firstQ.q === 'low'; let quality = firstQ.q, chosen = firstQ.chosen; console.log(`quality ${quality}: ${firstQ.why}${card ? ', ' + card : ''}`);
// Phones render at ~1.2× (not the panel's native 3×) — each post-processing buffer scales with this squared
const LITE = isTouch; FOLD.on = LITE || (!FILM && !/[?&]nofold/.test(location.search)); if (FOLD.on) foldContext(renderer); const freeBakes = LITE ? (new URLSearchParams(location.search).has('nosqueeze') || squeezeContext(renderer), holdBakes()) : (FILM || /[?&]nosqueeze/.test(location.search) || squeezeContext(renderer, true), () => {});
const governor = new Governor((k) => post?.setShare(k), { enabled: !new URLSearchParams(location.search).has('nogov'), host: { fixed: () => firstQ.why === 'address',
  canDrop: () => !chosen && quality !== 'low', drop: (toLow) => { setQuality(toLow ? 'low' : QUALITIES[QUALITIES.indexOf(quality) + 1], true); if (!LITE) fitStore.auto(quality, card, firstQ.q); }, giveBack: () => { setQuality(firstQ.q, true); if (!LITE) fitStore.auto(quality, card); } } });
const timing = LITE || FILM || /[?&](fps|bench|nogov)/.test(location.search) ? null : makeTiming(renderer.getContext(), (ms) => { if (chosen || quality !== firstQ.q) return; const up = roomFor(quality, { ...ms, saved: fitStore.get() }); console.log('time for a frame', JSON.stringify(ms), up ? 'next visit ' + up : ''); if (up) fitStore.auto(up, card); }); // room to spare counts from the next visit on: textures, shadows and trees are chosen while loading
const pixelRatio = () => Math.min(devicePixelRatio, quality === 'ultra' ? 1.5 : quality === 'high' ? (LITE ? 1.2 : 1.25) : 1);
function applyResolution() { renderer.setPixelRatio(pixelRatio()); renderer.setSize(innerWidth, innerHeight); post?.setSize(innerWidth, innerHeight, governor.k); }
renderer.setPixelRatio(pixelRatio());
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NoToneMapping; // tone mapping runs in the post stack
renderer.localClippingEnabled = true; // for the lake mirror clip plane
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
// If the graphics card gives up (usually memory), start again one level lower and remember it; the second time say so and wait for the visitor
renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault(); if (gone) return; gone = held = true; const { reset, stop } = afterReset(quality, fitStore.get()?.reset); fitStore.put({ reset });
  const again = () => { history.replaceState(null, '', location.pathname + location.search); location.reload(); }, msg = $('loadmsg'); $('title').classList.add('hidden'); $('loading').classList.remove('hidden');
  if (!stop) { msg.textContent = `The graphics card ran out of room. Starting again at ${reset.q} quality…`; const go = () => setTimeout(again, 900); if (document.hidden) document.addEventListener('visibilitychange', go, { once: true }); else go(); return; }
  msg.textContent = 'This computer’s graphics gave up twice. Closing other tabs and programs may help.'; const b = document.createElement('button'); b.textContent = `Try again at ${reset.q} quality`; b.style.cssText = 'display:block;margin:18px auto 0'; b.onclick = again; msg.after(b);
});

// Everything before the first picture, as films and measurements need it. Tools that steer a browser get that too, unless they ask for ?live, which is what visitors have.
const WHOLE = FILM || /[?&](bench|whole)\b/.test(location.search) || (navigator.webdriver && !/[?&]live\b/.test(location.search)); PLACES.live = !WHOLE; let arrivals = null; let allIn; const settled = new Promise((r) => { allIn = r; }); // settled: nothing more is on its way
let post;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 30000); // near: at 0.3 m the camera cut the hood and collar of whoever stood right before it open; the depth is logarithmic, a smaller one costs no precision

// --- sky & sun: a late October afternoon, see src/sun.js
const sunDir = new THREE.Vector3(...sunVector());
const skyObj = makeSky(scene, renderer, sunDir, { clouds: small(LITE) ? 'assets/tex/512/clouds.webp' : 'assets/tex/clouds.webp' }); // also sets scene.environment
scene.fog = null; // atmosphere is a depth-based post effect (src/atmosphere.js)
// One strong warm sun, cool skylight from the environment map, and a little bounce off the lawns
installSoftShadows(sunDir, quality, LITE);
const csm = new CSM({ ...cascadeOptions(quality, LITE), parent: scene, camera, lightDirection: sunDir.clone().negate(), lightIntensity: SUN.direct });
csm.fade = true;
for (const l of csm.lights) l.color.copy(SUN.color);
const shadows = new SunShadows(csm, camera, renderer);
const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, OUTDOORS.hemi); scene.add(hemi);

// --- state
const keys = new Set();
let mode = 'title'; // title | play | drone | map | photo
let yaw = 0, pitch = 0.05, camDist = 4.2;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const follow = new FollowCamera({ reduced: calm }), fly = new FlyCamera(), look = new Look(), feet = new Feet(), dissolve = new Dissolve(renderer.domElement, calm);
let director, photo, audio, camCollider, posts, survey0 = null;
const redraw = () => post.composer.render(0);
let agent = makeAgent();
const player = { x: 25, y: -250, h: Math.PI, speed: 0, level: null };
const drone = new THREE.Vector3(), droneRot = { yaw: 0, pitch: -0.3 };
let world, L, people, props, hud, collider, grass, undergrowth, leaves, ezTrees, lib, gq, windows, worldObjs = [], footPts = [], extras = null, engine = null, campus = null, pace = 0, inT = 0;
// Start points: [label, [x, y] near, [x, y] to face]. Each snaps to the nearest walkway.
const SPAWNS = () => [
  ['Main Quad · Golden Dome', [25, -300], [L.dome.x, L.dome.y]],
  ['God Quad · Sacred Heart', [25, -170], [L.dome.x, L.dome.y]],
  ['Basilica & Grotto', [L.grotto.x - 15, L.grotto.y + 2], [L.grotto.x, L.grotto.y - 1]],
  ["St. Mary's Lake", [-428, 25.5], [L.dome.x, L.dome.y]],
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
  player.level = null; player.z = undefined;
  const [, near, face] = SPAWNS()[i];
  let best = near, bd = 1e9;
  for (const p of footPts) { const d = (p[0] - near[0]) ** 2 + (p[1] - near[1]) ** 2; if (d < bd) { bd = d; best = p; } }
  [player.x, player.y] = collider.resolve(best[0], best[1], 0.5);
  const fx = face[0] - player.x, fy = face[1] - player.y, l = Math.hypot(fx, fy) || 1;
  yaw = Math.atan2(-fx / l, fy / l); pitch = 0.05;
  player.h = Math.atan2(fx, -fy); player.speed = 0;
  flash(...SPAWNS()[i][0].split(' · ')); follow.ready = false; arrivals?.go(player.x, player.y);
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
  const plans = fetchPlans(LITE ? ['roads', 'walks'] : ['roads']); // worked out beforehand (src/plans.js)
  await tryOut(renderer);
  const treeQ = quality === 'ultra' ? { r0: 34, r1: 112, max0: 34, max1: 260, res: 176 } : LITE ? (quality === 'high' ? { r0: 13, r1: 46, max0: 5, max1: 45, res: 96, frames: 6, share: 0.55, lite: true } : { r0: 10, r1: 36, max0: 4, max1: 30, res: 80, frames: 6, share: 0.45, lite: true }) /* lighter than that, never the computers' own set: it weighs more */ : quality === 'high' ? ({ r0: 26, r1: 85, max0: 20, max1: 160, res: 144 }) : { r0: 14, r1: 52, max0: 8, max1: 70, res: 112, share: 0.8 };
  startTrees({ share: treeQ.share, lite: !!treeQ.lite, sunDir });
  status('Painting brick & limestone…'); await tick();
  const T = makeTextures();
  status('Loading campus survey (OpenStreetMap)…'); await tick();
  const data = await (await fetch('data/campus.json')).json();
  survey0 = data; await prepareGodQuad(data); prepareCorby(data); await settleTrees(data); prepareOutdoors(data);
  status('Loading scanned materials (Poly Haven, CC0)…'); await tick();
  T.lite = LITE; T.ultra = quality === 'ultra';
  T.scan = await loadScans(renderer, (d, n) => status(`Loading scanned materials… ${d}/${n}`), small(LITE) ? 'assets/tex/512/' : 'assets/tex/');
  T.wordOfLife = T.scan.wordOfLife; await Promise.all([loadMasonry(renderer, small(LITE) ? 'assets/tex/512/' : 'assets/tex/', LITE), loadWalls(renderer, 'assets/', LITE, quality, ['buff', 'lime', 'brick', 'conc'])]); T.ground2 = await loadGround(renderer, LITE);
  const before = new Set(scene.children), yard = makeYard(scene), later = [];
  status('Laying LiDAR terrain…'); await tick();
  const b64 = await (await fetch('data/dtm.b64.txt')).text();
  const bin = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
  TER.t = new Terrain(bin.buffer, data.bounds); TER.t.cutGrotto(); gradeCorby(TER.t);
  { const wet = data.areas.filter((a) => a.t === 'water' || a.t === 'fountain'), up = LITE ? null : wet.find((a) => a.n === 'Clark Memorial Fountain'); if (up) up.level = TER.h(up.o[0][0], up.o[0][1]); TER.t.carveWater(wet.filter((a) => a !== up)); } // its pool stands on the ground (src/extras/fountain.js)
  data.libDoor = libraryDoor(data); if (data.libDoor) data.trees.push(...libraryTrees(data.libDoor));
  { const lb = data.buildings.find((b) => b.id === LIB_BASE); if (lb && lb.g != null) TER.t.flatten(lb.o, lb.g - 223.0 - 0.04); if (lb && data.libDoor) for (const r of forecourt(data.libDoor)) TER.t.flatten(r, lb.g - 223.0 - 0.04); }
  { const tt = TER.t.texture(); G.terr.value = tt.tex; G.terrB.value.copy(tt.bounds); }
  GI.wanted = !new URLSearchParams(location.search).has('nogi'); await loadGI({ lite: LITE || quality === 'low' }).catch((e) => console.warn('no baked light, using the plain sky', e));
  status(`Raising ${data.buildings.length.toLocaleString()} buildings…`); await tick(); await plans;
  T.skipTrees = true;
  { const g = worldSteps(data, T, scene, { sunDir }), breath = breather(); for (let r; ;) { r = g.next(); if (r.done) { world = r.value; break; } await breath(); } }
  // Phones draw every tall tree but only some of the small ones; the outskirts are thinner too
  const survey = LITE ? data.trees.filter((t) => t[2] > 0.95 || placeKey(t) % 3 === 0) : data.trees, allTrees = survey.concat(farTrees(data.bounds, LITE ? 2500 : 9000, outskirts));
  status(`Growing ${survey.length.toLocaleString()} surveyed trees…`); await tick();
  try { ezTrees = await buildEzTrees(allTrees, scene, renderer, { ...treeQ, dir: small(LITE) ? 'assets/tex/512/' : 'assets/tex/', sunDir, csm, data }); console.log('trees', ezTrees.variants.join(' | ')); }
  catch (e) { console.warn('trees failed, using fallback trees', e); T.skipTrees = false; }
  windows = buildWindows(world.windows, scene, { radius: LITE ? 20 : quality === 'ultra' ? 77 : quality === 'high' ? 52.5 : 23, max: LITE ? 300 : 2600, cast: quality === 'ultra', mid: LITE ? 0 : quality === 'ultra' ? 200 : quality === 'high' ? 140 : 0 });
  status('Building God Quad…'); await tick();
  gq = await buildGodQuad(data, scene, renderer, { quality, lite: LITE, csm });
  status('Gilding the Dome…'); await tick();
  L = buildLandmarks(data, T, scene, world);
  void 0;
  status('Dressing the player…'); await tick();
  const self = await loadHero(LITE); if (!LITE) await enhanceHero(self, sunDir); { const ra = makeRocketAgent(self, cloneAvatar); if (ra) agent = ra; }
  footPts = [];
  for (const r of data.roads) if (r.f && r.w >= 2) for (let i = 0; i + 1 < r.p.length; i++) {
    const [ax, ay] = r.p[i], [bx, by] = r.p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 3));
    for (let k = 0; k <= n; k++) footPts.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]);
  }
  footPts = footPts.filter(([x, y]) => onCampus(data, x, y));
  const keep = SPAWNS().flatMap(([, n]) => [n, footPts.reduce((b, p) => (Math.hypot(p[0] - n[0], p[1] - n[1]) < Math.hypot(b[0] - n[0], b[1] - n[1]) ? p : b), footPts[0] || n)]).concat([PAIR]); // arrival points stay clear
  const early = { ...data }; for (const k in early) if (Array.isArray(early[k])) early[k] = early[k].map((v) => (Array.isArray(v) ? [...v] : v && typeof v === 'object' ? { ...v, ...(Array.isArray(v.p) && { p: [...v.p] }) } : v)); // who stands where is drawn by lot on the campus before src/extras.js adds to it: the same people every time
  status('Placing benches, lamps & crosswalks…'); await tick();
  props = buildProps(data, scene, null, { lite: LITE, quality });
  undergrowth = buildUndergrowth(data, scene, T, world.draped);
  // the first beds of undergrowth are replaced by those of extras/planting, which marks its own: marked here, they left strips of paving in the lawns
  grass = quality === 'low' ? null : buildGrass(scene, world.maps, LITE ? 'lite' : quality); if (grass) world.mirrorHide.push(grass.mesh);
  leaves = buildFallingLeaves(scene, T, quality);
  status('Opening Hesburgh Library…'); await tick();
  const libData = await (await fetch('data/library.json')).json().catch(() => null);
  lib = libData ? buildLibrary(data, libData, scene, T) : null;
  engine = createEngine({ base: baseY, walls: (lv) => (lv == null ? collider : lib && (lv === player.level ? lib.ensure(lv) : lib.levels[lv])?.collider) });
  SURF.steps = engine.ground; engine.onPrompt = (t) => { $('prompt').classList.toggle('hidden', !t); if (t) $('prompt').lastChild.textContent = ' ' + t; }; engine.onGait = (P, v) => people?.crowd?.gait?.(P, v);
  campus = wireCampus({ engine, data, scene, lib, L, people: null, world, lite: LITE, onElevator: openElevator }); engine.setCrowd([]);
  let outdoor = world.colliders.filter((c) => !lib || (c.id !== LIB_BASE && c.id !== LIB_TOWER));
  if (lib) { outdoor.push({ segs: lib.outdoorSegs }); outdoor.push(...lib.outdoorColliders); }
  extras = await buildExtras({ engine, scene, T, data, L, world, TER, renderer, camera, sunDir, quality, lite: LITE, film: FILM, stage: false, kit: null, after: later }, null, (n) => status('Dressing the campus: ' + n + '…'), built);
  // what stops people. Again when the crowd brings its cars and tables
  const walled = outdoor.filter((c) => c.id == null || !extras.ctx.walls.has(c.id)); for (const segs of extras.ctx.walls.values()) walled.push({ segs });
  const solids = () => [...walled, ...extras.ctx.colliders], wall = () => {
    const whole = solids(); collider = new Collider([...engine.cutWalls(whole), ...world.waterPolys.map((w) => lakeEdge(w.o))]);
    // The camera sees the same walls with the same doorways cut into them, but looks over what stands below eye height: planters, benches, rails, bins, hedges, thin fences
    const size = (c) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of c.segs ? c.segs.flat() : c.o) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return Math.max(x1 - x0, y1 - y0); };
    const low = new Set([...(lib ? lib.outdoorColliders : []), ...world.colliders.filter((c) => c.n === '' || c.n === 'fence' || c.n === 'bench'), ...extras.ctx.colliders.filter((c) => c.low || (c.o && size(c) < 2.6) || (c.segs && c.segs.length <= 2))]);
    camCollider = new Collider(engine.cutWalls(whole.filter((c) => !low.has(c))));
  };
  wall();
  posts = new Posts(data.trees.map((t) => [t[0], t[1], 0.1 + 0.16 * t[2]]));
  audio = makeAudio({ data, L, ground: TER.h.bind(TER), lite: LITE, paved: (x, y) => inGQ(x, y) && gqPaved(x, y) > 0 }); soundUi();
  hud = buildHud(data, L);
  $('mapClose').addEventListener('click', () => setMode(prevMode || 'play'));
  hud.mapInput((x, y) => {
    look.clear(); cut(0.8);
    if (prevMode === 'drone') { setMode('drone'); fly.stop(); drone.set(x, TER.h(x, y) + 60, -y + 90); droneRot.yaw = 0; droneRot.pitch = -0.5; arrivals?.go(x, y - 90, x, y); }
    else {
      // inside a building or on the water? Take the nearest walk instead
      let to = [x, y];
      if (!onCampus(data, x, y) || data.buildings.some((b) => inPoly(to, b.o, b.hl)) || world.waterPolys.some((w) => inPoly(to, w.o, w.hl))) { let bd = 1e9; for (const p of footPts) { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < bd) { bd = d; to = p; } } }
      player.level = null; player.z = undefined; [player.x, player.y] = collider.resolve(to[0], to[1], 0.5); player.speed = 0; follow.ready = false; setMode('play'); arrivals?.go(player.x, player.y); }
    flash(hud.nameAt(x, y) || 'On foot');
  });
  // ---- the crowd, its cars and tailgates and who sits in the stands: after the first picture, unless everything has to be there (films, measurements, tools)
  const say = (t) => (PACE.live ? guard.stage(t) : status(t)), pause = () => (PACE.live ? respite() : tick());
  const crowdIn = async () => {
    say('Dressing the crowd (Rocketbox avatars)…'); await pause();
    const kit = await loadKit((d, n) => say(`Dressing the crowd… ${d}/${n}`), { lite: LITE, hero: self }).catch((e) => { console.warn(e); return null; });
    if (kit) await enhancePeople(kit, { sunDir, lite: LITE }).catch((e) => console.warn('faces', e));
    say('Filling the lots for kickoff…'); await pause();
    const [carKit, gear] = await Promise.all([loadCars(LITE), loadTailgates(LITE).catch((e) => { console.warn(e); return null; })]);
    const askCrowd = Math.min(60000, +new URLSearchParams(location.search).get('crowd') || 0); // ?crowd=50000
    const folk = await buildPeople(early, world, L, yard, kit, LITE
      ? { keep, clear: L.grotto?.clear, lite: true, density: [0.5, 0.35, 0.15][guard.lean], masses: 'lite', total: askCrowd, near: [0, 9, 20], cars: carKit, gear, carOpts: { lod: [6, 28], cap: 6, coat: false, shadowFar: false }, crowd: { lod: [0, 9, 32], cap: [0, 10], far: 260, farMax: 900, farShadow: false, lod0: false } }
      : { keep, clear: L.grotto?.clear, cars: carKit, gear, quality, masses: quality, total: askCrowd, near: quality === 'ultra' ? [11, 30, 55] : quality === 'high' ? [7, 20, 40] : [4, 12, 24], density: quality === 'low' ? 0.7 : 1, carOpts: quality === 'ultra' ? { lod: [26, 85], cap: 70 } : quality === 'high' ? { lod: [16, 60], cap: 30, shadowFar: false } : { lod: [0, 35], cap: 1, coat: false, shadowFar: false },
        crowd: quality === 'ultra' ? { lod: [11, 30, 85], cap: [16, 80], far: 800, farMax: 4000 } : quality === 'high' ? { lod: [7, 20, 60], cap: [10, 45], far: 600, farMax: 2600, farShadow: false } : { lod: [4, 12, 40], cap: [4, 20], far: 400, farMax: 1500, farShadow: false } });
    await pause(); extras.ctx.colliders.push(...folk.set.colliders);
    say('Letting everybody in…'); await pause(); await folk.finish({ data, renderer, sunDir, TER, colliders: [...solids(), ...world.waterPolys.map((w) => ({ o: w.o }))], gates: extras.ctx.gates, rim: extras.ctx.fountain, beds: { ...extras.ctx.beds, bank: L.grotto?.bank } });
    for (const [name, f] of later) { say('Dressing the campus: ' + name + '…'); await pause(); try { await f({ ...extras.ctx, kit, scene: yard }); } catch (e) { console.warn('extra failed: ' + name, e); fault('without ' + name + ': ' + e.message); } }
    return () => { const list = openYard(scene, yard); people = extras.ctx.people = folk; engine.setCrowd(folk.around); campus.meet(folk); wall(); worldObjs.push(...list.filter((o) => !worldObjs.includes(o))); return list; };
  };
  if (WHOLE) (await crowdIn())();
  worldObjs = scene.children.filter((c) => !before.has(c));
  scene.add(agent);
  status('Compiling shaders…'); await tick();
  finalize(scene, csm); await skyObj.ready; await warmUp(renderer, scene, camera, { status, maps: world.maps, lite: LITE, stacks: LITE || FILM ? '' : quality === 'ultra' ? 'colour' : 'all' }); perfT = T; perfData = data;
  const cards = people?.masses?.group; if (cards) cards.visible = false; // the crowd does not belong in the reflections of one fixed place
  if (quality !== 'low') await captureSurroundings(renderer, scene, new THREE.Vector3(-60, TER.h(-60, -312) + 5, 312), { size: LITE ? 128 : FILM ? 768 : 384, sunDir, prepare: (p) => { camera.position.copy(p); camera.updateMatrixWorld(); csm.update(); ezTrees?.update(1, p, camera); if (undergrowth) undergrowth.update(p); skyObj.update(0, p); } });
  if (cards) cards.visible = true;
  post = makePost(renderer, scene, camera, quality, { sunDir, csm, lut: skyObj.lut, lite: LITE, film: FILM, groundY: TER.h(25, -300) });
  if (WHOLE) freeBakes(); await compileWorld(renderer, scene, camera); // what has changed since: the metals now mirror their surroundings
  // spawn on the main quad south of the Dome, facing it
  player.x = 25; player.y = -300; player.h = Math.PI; yaw = 0; // back to the camera, facing the Dome
  $('spawns').innerHTML = SPAWNS().map((s, i) => `<button class="spawn" data-i="${i}">${s[0]}</button>`).join('');
  for (const b of $('spawns').querySelectorAll('button')) b.addEventListener('click', () => { cut(1.4); spawnAt(+b.dataset.i); arrive(); });
  director = new Director({ shots: SHOTS(L), camera, ground: TER.h.bind(TER), dissolve, render: redraw, caption: $('shotCap'), reduced: calm });
  photo = new PhotoMode({ camera, renderer, lite: LITE, lens: (v) => post.setBlur(v), render: redraw, resize: () => { renderer.setSize(innerWidth, innerHeight); post.setSize(innerWidth, innerHeight, renderer.getPixelRatio() > pixelRatio() * 1.001 ? 1 : governor.k); }, onExit: () => setMode(photoFrom), place: () => hud.nameAt(camera.position.x, -camera.position.z), credit: () => (gref.mode === 'off' ? '' : 'Google · ' + gref.attributions()) });
  if (gone) return; $('loading').classList.add('hidden'); guard.ready();
  try { if (localStorage.getItem('nd47-report-key')) import('./report/queue.js').then((q) => q.watch(), () => {}); } catch (e) { /* no storage, nothing waits */ } // reports that could not be sent last time
  $('title').classList.remove('hidden');
  document.body.classList.add('cine');
  window.__nd = { GI, meter, setOutdoorLight, get campus() { return campus; }, get engine() { return engine; }, get trees() { return ezTrees; }, get extras() { return extras; }, get gq() { return gq; }, get windows() { return windows; }, get collider() { return collider; }, setTitleT: (t) => { director.t = t; }, get mode() { return mode; }, get audio() { return audio; }, get photo() { return photo; }, get director() { return director; }, get camCollider() { return camCollider; }, touch, get camDist() { return camDist; }, get quality() { return quality; }, get refMode() { return gref.mode; }, follow, dissolve, setLevel, get lib() { return lib; }, scene, camera, renderer, OUTDOORS, governor, skyObj, shadows, world, L, get people() { return people; }, settled: () => settled, player, setMode, drone, droneRot, setView, goView, openReport, get report() { return report; }, csm, get post() { return post; }, setQuality };
  // far places and the crowd are still to come: what somebody jumps to comes first, behind the veil if it is not there yet (src/places.js, src/late.js)
  const kind = { csm, lite: LITE, stacks: LITE ? '' : quality === 'ultra' ? 'colour' : 'all' }; let perf = null, told = () => {}; const still = async () => { while (mode === 'photo' || (dissolve.timer && dissolve.c.width > 1)) await turn(); }; // not into somebody's photograph, nor into another dissolve
  const adopt = (list) => { for (const o of list) { perf?.adopt(o); if (!worldObjs.includes(o)) worldObjs.push(o); } };
  if (!WHOLE) arrivals = makeArrivals({ renderer, scene, camera, kind,
    where: () => (mode === 'play' ? [player.x, player.y, player.level == null] : [camera.position.x, -camera.position.z, false]),
    veil: (name) => { if (name) $('loadmsg').textContent = name + '…'; if (name) $('loading').classList.remove('hidden'); else requestAnimationFrame(() => requestAnimationFrame(() => { if (!PACE.rush) $('loading').classList.add('hidden'); })); /* not before the new place is drawn */ },
    show: async (yard, some, veiled) => { await still(); if (!veiled && (mode !== 'play' || some.some((p) => p.far(player.x, player.y) < 150))) cut(1.6); adopt(openYard(scene, yard)); told('there now: ' + some.map((p) => p.name).join(', ')); } });
  { const v = parseLink(location.search); if (v) goView(v); }
  requestAnimationFrame(frame);
  return WHOLE ? null : async (p) => {
    perf = p; PACE.live = true; const t0 = performance.now(), f0 = dissolve.frames; told = (what) => console.log(`${what}, ${((performance.now() - t0) / 1000).toFixed(1)} s and ${dissolve.frames - f0} pictures after the title`); prefetch(LITE ? 'phone' : quality, (f) => LATER.test(f) && !HERO.test(f)); await turn();
    await arrivals.run(); const show = await crowdIn(); say('Compiling the crowd…'); await prepare(renderer, scene, camera, yard, kind); freeBakes(); await still();
    cut(2.4); adopt(show()); if (mode === 'play' && player.level == null) console.log('wait until nobody looks', people.hold(ahead)); PACE.live = false; guard.stage('playing'); told('everybody is here');
  };
}

// --- input
addEventListener('keydown', (e) => {
  if (held) return;
  keys.add(e.code);
  if (mode === 'photo') { if (e.code === 'KeyB' && !e.repeat) { openReport(); return; } photo.key(e.code); if (e.code === 'KeyP' || e.code === 'Escape') setMode(photoFrom); if (e.code === 'KeyN') $('mute').click(); if (e.code === 'Space' && e.target.tagName !== 'BUTTON') e.preventDefault(); return; }
  if (mode === 'title') { if (e.code === 'Enter' && document.activeElement === document.body) $('start').click(); if (e.code === 'Escape') panel(null); if (e.code !== 'KeyK' && e.code !== 'KeyO' && e.code !== 'KeyN') return; }
  if (e.code === 'KeyF' && (mode === 'play' || mode === 'drone')) setMode(mode === 'play' ? 'drone' : 'play');
  if (e.code === 'KeyM' && (mode === 'play' || mode === 'drone' || mode === 'map')) setMode(mode === 'map' ? (prevMode || 'play') : 'map');
  if (e.code === 'Tab') { e.preventDefault(); $('mission').classList.toggle('open'); }
  if (/Digit[1-9]/.test(e.code) && mode !== 'title') tour(+e.code.slice(5));
  if (e.target && e.target.tagName === 'INPUT') return;
  if (e.code === 'KeyP' && (mode === 'play' || mode === 'drone')) setMode('photo');
  if (e.code === 'KeyB' && !e.repeat && !e.metaKey) openReport();
  if (e.code === 'KeyN') $('mute').click();
  if (e.code === 'KeyG' && mode !== 'title') setRefMode(REF_MODES[(REF_MODES.indexOf(gref.mode) + 1) % REF_MODES.length]);
  if (e.code === 'KeyK') openRefPanel();
  if (e.code === 'KeyE' && mode === 'play' && !e.repeat) engine?.use(player);
  if (e.code === 'KeyO') setQuality(QUALITIES[(QUALITIES.indexOf(quality) + 1) % QUALITIES.length]);
});
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
renderer.domElement.addEventListener('click', () => { if (mode === 'title') { director?.next(); panel(null); } if (mode === 'play' || mode === 'drone') try { renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); } catch (e) {} });
let lockT = 0; document.addEventListener('pointerlockchange', () => { lockT = performance.now(); });
addEventListener('mousemove', (e) => {
  if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400 || performance.now() - lockT < 60) return; // browsers report one wild jump as the pointer locks
  if (document.pointerLockElement !== renderer.domElement && !(e.buttons & 1)) return; // drag-to-look fallback
  if (mode === 'play' || mode === 'drone' || mode === 'photo') look.add(e.movementX * 0.0025 * lens(), e.movementY * 0.0022 * lens());
});
const touch = setupTouch({
  mode: () => mode, wake: () => { if (audio?.ctx && audio.ctx.state !== 'running' && !document.hidden) audio.ctx.resume?.()?.catch?.(() => {}); },
  look: (dx, dy) => { if (mode === 'play' || mode === 'drone' || mode === 'photo') look.add(dx * 0.005 * lens(), dy * 0.004 * lens()); },
  zoom: (f) => { if (mode === 'photo') photo.zoom(-Math.log(f) / 0.0008); if (mode === 'play') camDist = THREE.MathUtils.clamp(camDist / f, 2.2, 14); },
  state: () => ({ quality, ref: gref.mode, muted: audio.muted || audio.volume === 0, volume: audio.volume, landmarks: VIEWS().map((v) => v[0]) }),
  act: (a, v) => {
    if (a === 'drone' && (mode === 'play' || mode === 'drone')) setMode(mode === 'play' ? 'drone' : 'play');
    if (a === 'map') setMode(mode === 'map' ? (prevMode || 'play') : 'map');
    if (a === 'photo') setMode(mode === 'photo' ? photoFrom : 'photo');
    if (a === 'tour') tour(v); if (a === 'obj') $('mission').classList.toggle('open'); if (a === 'report') openReport();
    if (a === 'quality') setQuality(v); if (a === 'ref') setRefMode(v); if (a === 'key') openRefPanel(); if (a === 'credits') $('openCredits').click();
    if (a === 'mute') $('mute').click(); if (a === 'volume') { $('vol').value = v; $('vol').dispatchEvent(new Event('input')); } if (a === 'title') toTitle();
  },
});
// what lies within 60 m before the eyes right now: nobody may appear there out of nothing (people.hold)
function ahead() { const { x, z } = camera.getWorldDirection(new THREE.Vector3()), l = Math.hypot(x, z) || 1, X = camera.position.x, Y = -camera.position.z, c = Math.cos(Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + 0.06); return (x1, y1) => { const dx = x1 - X, dy = y1 - Y, d = Math.hypot(dx, dy); return d < 60 && dx * x - dy * z > c * d * l; }; }
// a long lens turns slower, as it should
function lens() { return mode === 'play' ? 1 : Math.min(1, camera.fov / 50); }
addEventListener('wheel', (e) => { if (mode === 'photo') { photo.zoom(e.deltaY); return; } if (mode === 'play') camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.004, 2.2, 14); });
const lock = () => { if (!isTouch) try { renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); } catch (e) {} };
// dissolve from what is on screen now; call it before moving the camera
function cut(sec) { if (post && mode !== 'map') dissolve.take(redraw, sec, 1.015); }
function arrive() { setMode('play'); follow.arrive(); lock(); }
let begun = false; $('start').addEventListener('click', () => { cut(1.4); arrive(); if (!begun) flash('Main Quad', 'South of the Golden Dome'); begun = true; });
// back to the title. Its shots are outdoors: whoever is inside a building steps out to the nearest walk
function toTitle() { cut(1); if (player.level != null || room()) { let d = 1e9, to = null; for (const p of footPts) { const q = (p[0] - player.x) ** 2 + (p[1] - player.y) ** 2; if (q < d) { d = q; to = p; } } if (to) { player.level = null; player.z = undefined; [player.x, player.y] = to; } } begun = true; $('start').textContent = 'Continue'; panel(null); setMode('title'); }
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
addEventListener('resize', () => { if (touch.typing()) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); applyResolution(); sizeMaps(); });
// Runtime quality switch: AO, grass, resolution, shadow size and the smallest thing drawn (the number of cascades, textures and trees are fixed at load). own: the governor's doing, not the visitor's
function setQuality(q, own = false) {
  if (!own) { chosen = true; fitStore.choice(q); }
  quality = q; governor.restart(); applyResolution();
  if (!LITE) { const C = window.__perf?.cull; if (C) C.pixels = q === 'low' ? 2 : 1.2; shadows?.resize(cascadeOptions(q, false).shadowMapSize); }
  if (post.ao) { post.setAO(q !== 'low'); post.ao.configuration.halfRes = q !== 'ultra'; }
  if (grass) grass.mesh.visible = q !== 'low';
  flash('Graphics: ' + q, own ? 'Set for this computer · O to change' : '');
}
function sizeMaps() { const b = $('bigmap'), k = Math.min(2, devicePixelRatio || 1); b.width = innerWidth * k; b.height = innerHeight * k; if (mode === 'map') hud?.drawBig(); }
sizeMaps();

let prevMode = null, photoFrom = 'play', lowest = 9; // lowest: a saved view may lie below the drone's usual floor
function setMode(m) {
  if (m !== mode && m !== 'photo') lowest = 9;
  if (m === 'map') prevMode = mode;
  if (mode === 'photo' && m !== 'photo') { photo.leave(); if (m !== 'title') { camera.fov = photo.back; camera.updateProjectionMatrix(); } }
  if (m === 'photo') { photoFrom = mode; document.exitPointerLock?.(); keys.clear(); photo.enter(); }
  look.clear(); if (m !== mode) fly.stop();
  if ((m === 'drone' && mode === 'play') || (m === 'photo' && mode !== 'drone')) { camera.getWorldPosition(drone); const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ'); droneRot.yaw = e.y; droneRot.pitch = e.x; if (m === 'drone' && camera.aspect >= 1) { camera.fov = 50; camera.updateProjectionMatrix(); } }
  if (m === 'play' && mode !== 'map') follow.ready = false;
  mode = m;
  document.body.classList.toggle('cine', m === 'title');
  if (m !== 'title') $('fader').style.opacity = '0';
  document.body.classList.toggle('playing', m !== 'title');
  document.body.classList.toggle('drone', m === 'drone' || m === 'photo'); document.body.classList.toggle('photo', m === 'photo');
  $('title').classList.toggle('hidden', m !== 'title'); touch.mode(m);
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
function setView(p, t) { fly.stop(); look.clear(); p = [p[0], p[1] + TER.h(p[0], p[2]), p[2]]; t = [t[0], t[1] + TER.h(t[0], t[2]), t[2]]; drone.set(p[0], p[1], -p[2]); const d = new THREE.Vector3(t[0] - p[0], t[1] - p[1], -(t[2] - p[2])); droneRot.yaw = Math.atan2(-d.x, -d.z); droneRot.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); arrivals?.go(p[0], p[2], t[0], t[2]); }
// a saved view, from a report or from ?view= in the address (src/viewlink.js)
function goView({ p, t, fov, level = null, roll = 0 }) {
  cut(0.8); if (level != null && lib?.floors.includes(level)) setLevel(level, p[0], p[2]);
  setMode('drone'); setView(p, t); lowest = p[1] - 0.01; camera.fov = fov; camera.updateProjectionMatrix();
  if (roll) { setMode('photo'); photo.roll = roll; photo.show(); }
}
function tour(n) { const v = VIEWS()[n - 1]; if (!v) return; cut(0.9); if (mode !== 'drone') setMode('drone'); setView(v[1], v[2]); flash(v[0]); camera.fov = 45; camera.updateProjectionMatrix(); }
function flash(t, sub = '') { if (hud) hud.card(t, sub); }

// --- loop
const clock = new THREE.Clock();
const AO_ROOM = { aoRadius: 1.7, distanceFalloff: 0.8, intensity: 3 }, AO_FINE = { aoRadius: 0.8, distanceFalloff: 0.6, intensity: 1.6 }; // in the open the baked light leaves only fine contact to draw
let fpsT = 0, frames = 0, squint = 0, shadeEye = 1, eye = null; // eye: how far the picture has settled to the light of the place the player is in
const eyeAt = new THREE.Vector3(1e9, 0, 0), tmpV = new THREE.Vector3(), tmpE = new THREE.Euler(), tmpC = new THREE.Color();
const camEnv = {
  ray: (a, b, c, d) => { let t = walls().raycast(a, b, c, d); if (player.level === 1) t = Math.min(t, camCollider.raycast(a, b, c, d)); return Math.min(t, doorRay(a, b, c, d)); }, // on the library's ground floor the boom may reach out through the doors
  push: (x, y, r) => walls().resolve(x, y, r), ground: (x, y) => baseY(x, y, player.level), ceil: null, posts: null };
const walls = () => (player.level != null && lib ? activeCollider() : camCollider), rig = { x: 0, y: 0, h: 0, yaw: 0, pitch: 0, dist: 4, speed: 0, aspect: 1 };
// a leaf that has swung shut (or is still in the way) stops the boom like a wall; a revolving door always does once you are through it
function doorRay(x0, y0, x1, y1) {
  let t = 1; const dx = x1 - x0, dy = y1 - y0, cross = (ax, ay, bx, by) => { const ex = bx - ax, ey = by - ay, den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) return; const q = ((ax - x0) * ey - (ay - y0) * ex) / den, u = ((ax - x0) * dy - (ay - y0) * dx) / den; if (q >= 0 && q < t && u >= 0 && u <= 1) t = q; };
  for (const d of engine.doors.live) { if (d.gone || !d.on(player.level) || Math.abs(d.x - x0) + Math.abs(d.y - y0) > 24) continue;
    if (d.type === 'revolving') { if (Math.hypot(d.x - x0, d.y - y0) > d.R) cross(d.x - d.tx * d.hw, d.y - d.ty * d.hw, d.x + d.tx * d.hw, d.y + d.ty * d.hw); }
    else for (const l of d.leaves) cross(l.seg[0], l.seg[1], l.seg[2], l.seg[3]); }
  return t;
}
const flyFloor = (x, y) => { const r = extras?.room(x, y); return Math.max(TER.h(x, y) + Math.min(lowest, mode === 'photo' ? 0.35 : 1.5), r?.airY ? r.floorY(x, y) + 0.35 : -1e9); }; // a hall above the ground outside has a floor of its own
const meter = new URLSearchParams(location.search).has('fps') ? makeMeter(renderer, () => `${quality}, ${people?.masses?.count ?? people?.count ?? 0} people, ${people?.crowd?.counts?.().join('/') ?? ''} bodies near`) : null; // ?fps: measure a real computer
function frame(now) { requestAnimationFrame(frame); if (held) { clock.getDelta(); return; } meter?.begin(); loop(now); meter?.end(); }
function loop(now) {
  if (governor.frame(now)) { clock.getDelta(); return; } // an empty frame: how often does the display ask?
  const raw = clock.getDelta(), dt = Math.min(0.1, raw), wdt = mode === 'photo' ? 0 : dt; // photo mode holds the world still
  dissolve.frame(raw * 1000); if (PACE.rush) { PACE.ms = 40; return; } // the loading veil hides everything: no picture is drawn under it, all the time goes into what is missing
  PACE.ms = Math.max(mode === 'title' || mode === 'map' ? 12 : 5, Math.min(120, raw * 200)); // a fifth of the time where pictures come slowly: otherwise the crowd would take minutes there
  const [lx, ly] = look.take(dt);
  if (mode === 'title') {
    director.update(dt);
  } else if (mode === 'play' || mode === 'map') {
    yaw -= lx; pitch = THREE.MathUtils.clamp(pitch + ly, -0.7, 1.1);
    if (mode === 'play') movePlayer(dt);
    const inside = player.level != null && lib; camEnv.ceil = inside ? lib.ceilY(player.level) : room()?.ceilY?.(player.x, player.y) ?? null; camEnv.posts = inside ? null : posts;
    rig.x = player.x; rig.y = player.y; rig.h = groundY(); rig.yaw = yaw; rig.pitch = pitch; rig.dist = camDist; rig.speed = mode === 'play' ? player.speed : 0; rig.aspect = camera.aspect;
    follow.update(dt, rig, camEnv).apply(camera);
  } else if (mode === 'drone' || mode === 'photo') {
    const ph = mode === 'photo', on = (...k) => k.some((c) => keys.has(c)), ax = (a, b) => (a ? 1 : 0) - (b ? 1 : 0);
    droneRot.yaw -= lx; droneRot.pitch = THREE.MathUtils.clamp(droneRot.pitch - ly, -1.5, 1.4);
    const fast = on('ShiftLeft', 'ShiftRight') || touch.run, cl = THREE.MathUtils.clamp;
    const was = { x: drone.x, y: drone.y, z: drone.z }, out = !airRoom(was);
    fly.update(dt, drone, droneRot.yaw, droneRot.pitch, cl(ax(on('KeyD'), on('KeyA')) + touch.x, -1, 1), cl(ax(on('KeyW'), on('KeyS')) + touch.y, -1, 1), cl(ax(on('Space', 'KeyE'), on('ControlLeft', 'KeyQ')) + touch.up, -1, 1),
      ph ? (fast ? 14 : 3) : fast ? 180 : 45, { floor: flyFloor, accel: ph ? 6 : 2.6, brake: ph ? 7 : 1.9 });
    if (out && airRoom(drone)?.shut?.()) { drone.x = was.x; drone.y = was.y; drone.z = was.z; } // a hall that is still loading keeps its doors shut to the drone too
    camera.position.copy(drone); camera.rotation.set(droneRot.pitch, droneRot.yaw, ph ? THREE.MathUtils.degToRad(photo.roll) : calm ? 0 : fly.bank, 'YXZ');
    if (ph && camera.fov !== photo.fov) { camera.fov = photo.fov; camera.updateProjectionMatrix(); }
  }
  if (mode !== 'play') { engine.move(0, 0); engine.update(mode === 'photo' ? 0 : dt, player, { focus: { x: camera.position.x, y: -camera.position.z } }); } campus.update(dt, player); // doors and people go on without the player
  agent.position.set(player.x, groundY(), -player.y); agent.rotation.y = player.h;
  agent.visible = !(mode === 'play' || mode === 'map') || follow.dist > 0.75; // backed against a wall, the lens is inside his head
  if (lib) lib.update(dt, player, camera.position);
  { const here = !flying() ? room() : airRoom(), rm = here?.outdoor ? null : here, inside = rm != null || (player.level != null && !flying()), o = OUTDOORS; // a camera that flies into the Basilica sees it in its own light
    // the eye stops down when it faces the sun, and takes half a second to do it
    squint += (THREE.MathUtils.smoothstep(camera.getWorldDirection(tmpV).dot(sunDir), 0.72, 0.98) - squint) * (1 - Math.exp(-dt * 6));
    // and opens up under dense trees, judging by the light a few metres ahead
    { camera.getWorldDirection(tmpV); const l = localLight(camera.position.x + tmpV.x * 8, -camera.position.z - tmpV.z * 8), dark = THREE.MathUtils.clamp(0.7 / Math.max(l, 0.05) * (1.35 - 0.35 * THREE.MathUtils.smoothstep(l, 0.3, 0.5)), 1, 2.8), want = dark + (1 - dark) * THREE.MathUtils.smoothstep(camera.position.y - TER.h(camera.position.x, -camera.position.z), 5, 13); /* the light is known at the ground only: a camera over a roof is in the sun */ shadeEye += (want - shadeEye) * (eyeAt.distanceToSquared(camera.position) > 150 ? 1 : 1 - Math.exp(-dt * 1.6)); eyeAt.copy(camera.position); }
    // walking through a door the picture follows over about a second; after a jump (map, tour, drone, loading) it is there at once
    const aim = rm ? rm.exposure ?? 1.4 : inside ? (player.level <= 2 ? 1.8 : 1.45) : o.exposure, away = flying() || mode === 'title';
    if (!eye || away || eye.away || Math.hypot(player.x - eye.x, player.y - eye.y) > 4) eye = { exposure: aim, t: inside ? 1 : 0, baked: rm?.baked ? 1 : 0 };
    eye.x = player.x; eye.y = player.y; eye.away = away;
    eye.exposure *= (aim / eye.exposure) ** (1 - Math.exp(-dt * 4)); eye.t = THREE.MathUtils.clamp(eye.t + (inside ? dt : -dt), 0, 1); const k = THREE.MathUtils.smoothstep(eye.t, 0, 1);
    hemi.color.set(o.sky).lerp(tmpC.set(0xfff4e6), k); hemi.groundColor.set(o.ground).lerp(tmpC.set(0xd8cdbb), k); hemi.intensity = o.hemi + (1.1 - o.hemi) * k; scene.environmentIntensity = o.env + (0.25 - o.env) * k; if (!GI.hold) setOutdoorLight(1 - k);
    // a room with baked shading needs no contact shadows from the screen: they fade out on the way in, then the pass rests until the way out
    if (post.ao) { const AO_OUT = GI.ready ? AO_FINE : AO_ROOM; eye.baked = THREE.MathUtils.clamp(eye.baked + (rm?.baked ? dt : -dt), 0, 1); const on = quality !== 'low' && eye.baked < 1, a = (AO_OUT.intensity + (AO_ROOM.intensity - AO_OUT.intensity) * k) * (1 - THREE.MathUtils.smoothstep(eye.baked, 0, 1)); if (post.ao.enabled !== on) post.setAO(on); if (post.ao.configuration.intensity !== a) { const c = post.ao.configuration; c.intensity = a; c.aoRadius = AO_OUT.aoRadius + (AO_ROOM.aoRadius - AO_OUT.aoRadius) * k; c.distanceFalloff = AO_OUT.distanceFalloff + (AO_ROOM.distanceFalloff - AO_OUT.distanceFalloff) * k; } }
    post.setLook({ exposure: eye.exposure * (1 - 0.3 * squint * (1 - k)) * (shadeEye + (1 - shadeEye) * k), density: o.density * (1 - k), outdoors: eye.t < 1, room: k });
    if (post.volume && k > 0) for (const n of ['uShafts', 'uBeams']) post.atmo.uniforms.get(n).value *= 1 - k; }
  if (agent.userData.mixer) animateRocketAgent(agent, player.speed, wdt, player.h); else animateAgent(agent, player.speed, wdt);
  poseSeat(agent, player.seat || 0);
  people?.update(wdt, camera.position, player); props?.update(camera.position.x, -camera.position.z);
  if (world.water) world.water.material.uniforms.time.value += wdt;
  if (world.pool) world.pool.material.uniforms.time.value += wdt * 0.6;
  world.updateGround(camera.position);
  G.time.value += wdt;
  camera.updateMatrixWorld();
  if (audio.running) {
    const spot = room(), indoors = (player.level != null || (spot != null && !spot.outdoor)) && !flying() && mode !== 'title';
    if (mode === 'play' && !player.seat && feet.update(dt, agent, player.speed, groundY())) audio.step(player.x, player.y, player.speed > 3.2, indoors);
    audio.update(dt, { cam: camera.position, dir: camera.getWorldDirection(tmpV), inside: indoors, paused: mode === 'photo', doors: engine.doors.live, floor: groundY() });
  }
  shadows.update();
  if (leaves) { leaves.update(camera.position, ezTrees); if (!flying() && (player.level != null || (room() != null && !room().outdoor))) leaves.mesh.visible = false; }
  if (ezTrees) ezTrees.update(wdt, camera.position, camera);
  if (gq) gq.update(wdt || 1e-3, camera.position);
  if (extras) extras.update(wdt, camera.position, player);
  if (windows) windows.update(camera.position);
  if (undergrowth) undergrowth.update(camera.position);
  if (grass) { grass.update(camera); if (gref.mode === 'google') grass.mesh.visible = false; }
  skyObj.update(wdt);
  gref.update();
  governor.follow(camera, now); timing?.begin(governor.k === 1); post.composer.render(dt); timing?.end();
  if (gref.mode !== 'off') $('gattr').textContent = 'Google · ' + gref.attributions();
  else $('gattr').textContent = '';
  if (mode !== 'title' && mode !== 'photo') {
    const e = tmpE.setFromQuaternion(camera.quaternion, 'YXZ');
    const px = mode === 'drone' ? camera.position.x : player.x, py = mode === 'drone' ? -camera.position.z : player.y;
    hud.update(dt, px, py, e.y, mode);
  }
  frames++; fpsT += dt; if (fpsT > 1) { $('fps').textContent = `${frames} fps, ${quality}`; frames = 0; fpsT = 0; }
}
const flying = () => mode === 'drone' || mode === 'photo';
const baseY = (x, y, lv) => (lv != null && lib ? lib.floorY(lv) : extras?.room(x, y)?.floorY(x, y) ?? SURF.h(x, y));
const groundY = () => player.z ?? baseY(player.x, player.y, player.level); // the engine smooths steps and kerbs
const airRoom = (at = camera.position) => { const x = at.x, y = -at.z, h = at.y, r = extras?.room(x, y), top = r?.airY ?? r?.ceilY, c = r?.baked && (typeof top === 'function' ? top(x, y) : top); return c && h < c + 1 && h > r.floorY(x, y) - 0.5 ? r : null; };
const room = () => (extras && player.level == null ? extras.room(player.x, player.y) : null);
const activeCollider = () => (player.level != null && lib ? lib.ensure(player.level).collider : collider);
function setLevel(lv, x, y) {
  player.level = lv;
  if (lv != null && x != null) { const p = lib.arrive(lv, x, y); [player.x, player.y] = p; }
  player.z = undefined; follow.ready = false;
  if (lv != null) flash('Hesburgh Library', floorName(lv));
}
function openElevator() {
  if (!lib || player.level == null) return;
  document.exitPointerLock?.();
  $('elevList').innerHTML = lib.floors.slice().reverse().map((lv) => `<button data-lv="${lv}" class="${lv === player.level ? 'here' : ''}">${lv === -1 ? 'LL' : lv}</button>`).join('');
  for (const b of $('elevList').querySelectorAll('button')) b.addEventListener('click', () => { const lv = +b.dataset.lv; $('elev').classList.add('hidden'); if (lv !== player.level) setLevel(lv, player.x, player.y); });
  $('elev').classList.remove('hidden');
}
// report a problem (key B): the world stands still while src/report.js, loaded the first time, has the screen
let report = null, held = false;
$('phReport').addEventListener('click', openReport);
async function openReport() {
  if (held || !post || (mode !== 'play' && mode !== 'drone' && mode !== 'photo')) return;
  held = true; touch.clear(); const locked = !!document.pointerLockElement; document.exitPointerLock?.(); keys.clear(); look.clear();
  try {
    report ||= (await import('./report.js')).makeReport({ renderer, camera, scene, render: redraw, data: survey0, ground: (x, y) => TER.h(x, y), go: goView, people: () => people?.around || people?.people || [], say: flash,
      depthTexture: () => post.composer.inputBuffer.depthTexture || post.composer.outputBuffer.depthTexture,
      info: () => ({ mode, level: mode === 'play' || (mode === 'photo' && photoFrom === 'play') ? player.level : null, roll: mode === 'photo' ? photo.roll : 0, place: hud.nameAt(camera.position.x, -camera.position.z), quality, dpr: devicePixelRatio, scale: renderer.getPixelRatio(), health: health(extras), fps: 1000 / dissolve.slow, credit: gref.mode === 'off' ? '' : 'Google · ' + gref.attributions() }),
      closed: ({ back, saved }) => { held = false; keys.clear(); look.clear(); governor.reset(); if (saved) flash('Report saved', saved === 1 ? '1 in your list' : saved + ' in your list'); if (saved && mode === 'photo') $('phMsg').textContent = `Report saved, ${saved} in your list`; if (back && report.wasLocked && mode !== 'photo') lock(); } });
    report.wasLocked = locked; report.open();
  } catch (e) { console.warn('report', e); held = false; flash('Could not open the report', e.message); }
}
$('elevClose').addEventListener('click', () => $('elev').classList.add('hidden'));
$('prompt').addEventListener('click', () => engine?.use(player));
function movePlayer(dt) {
  let ix = 0, iy = 0;
  if (keys.has('KeyW')) iy += 1; if (keys.has('KeyS')) iy -= 1; if (keys.has('KeyA')) ix -= 1; if (keys.has('KeyD')) ix += 1;
  const push = Math.min(1, Math.hypot(touch.x, touch.y)); if (push > 0) { ix = touch.x; iy = touch.y; }
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.run || touch.rim, thumb = push < 0.8 ? 0.7 + 1.5 * push : 1.9 + 7.5 * (push - 0.8); // the stick: a stroll, a walk, a jog, and at the rim a run
  const target = ix || iy ? (run ? 5.6 : push > 0 ? thumb : 1.9) : 0;
  pace = THREE.MathUtils.lerp(pace, target, 1 - Math.exp(-dt * 8)); let vx = Math.sin(player.h) * pace, vy = -Math.cos(player.h) * pace;
  if (ix || iy) {
    // camera-relative: forward = away from camera
    const fwd = [-Math.sin(yaw), Math.cos(yaw)]; // in plan coordinates (x east, y north)
    const rt = [Math.cos(yaw), Math.sin(yaw)];
    let mx = fwd[0] * iy + rt[0] * ix, my = fwd[1] * iy + rt[1] * ix; const l = Math.hypot(mx, my); mx /= l; my /= l;
    const want = Math.atan2(mx, -my); // Rocketbox agent faces -z locally
    let d = want - player.h; d = Math.atan2(Math.sin(d), Math.cos(d));
    player.h += d * (1 - Math.exp(-dt * 12));
    vx = mx * pace; vy = my * pace;
  } else if (pace < 0.05) vx = vy = 0;
  if (player.seat && target === 0) pace = 0;
  engine.move(vx, vy); engine.update(dt, player, { active: true }); // walls, doors, steps, people
  // entering / leaving the library through the south doors
  if (lib) {
    // walked through, not teleported: only the floor changes; half a step of slack so the threshold does not flicker
    const s = lib.door.out, inside = lib.contains(player.x - (player.level === 1 ? s[0] * 0.3 : 0), player.y - (player.level === 1 ? s[1] * 0.3 : 0), player.level); inT -= dt;
    if (inside !== (player.level != null) && (player.level == null || player.level === 1)) { player.level = inside ? 1 : null; if (inT <= 0) inside ? flash('Hesburgh Library', floorName(1)) : flash('Library Quad'); inT = 4; }
  }
}

// culling, matrix sleep, texture streaming, early downloads: src/perf.js
let perfT = null, perfData = null;
prefetch(LITE ? 'phone' : quality, (f) => WHOLE || !LATER.test(f) || HERO.test(f));
init().then((rest) => { if (post && !gone) window.__perf = installPerf({ renderer, scene, camera, csm, post, T: perfT, data: perfData, TER, quality, lite: LITE, settled, sys: { trees: ezTrees, undergrowth, leaves, grass, hud, extras, props } }); (rest ? rest(window.__perf) : Promise.resolve()).catch((e) => { PACE.live = false; fault('without the crowd: ' + (e?.message || e)); guard.stage('playing'); console.error(e); }).then(allIn); if (post && new URLSearchParams(location.search).has('bench')) import('./bench.js').then((m) => { held = true; return m.runBench({ nd: window.__nd, perf: window.__perf, loop, clock, quality }); }).catch((e) => { console.error(e); held = false; requestAnimationFrame(frame); }); }).catch((e) => { console.error(e); status('Error: ' + e.message); });
