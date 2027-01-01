// Basilica of the Sacred Heart, walk-in interior. Entered through the real south doors; built when somebody comes near (its pictures and shapes take over 100 MB on the card), early enough to stand before the fastest walker gets there; drawn only
// from inside or from in front of the open portal. Parts: basilica/plan.js (dimensions, collision), model.js (geometry), shade.js
// (surfaces), light.js (sun through the glass). Light bake and picture atlas: tools/basilica/.
import { small } from '../small.js';
import { squeeze, squeezeEnd } from '../astc.js';
import { FILM } from '../level.js';
import * as THREE from 'three';
import { alone, compileWorld } from '../compile.js';
import { loadParts, ALTAR, LADY } from './basilica/altar.js';
import { FLOOR, ID, CX, P, toUV, fromUV, inRoom, inStep, segments, GRID, SHADE, roomOf, SUN, GI_SCALE, sunLocal, lowSegments, DOOR } from './basilica/plan.js';
import { buildModel } from './basilica/model.js';
import { plain, solid, glassMat, glowMat } from './basilica/shade.js';
import { fault } from '../health.js';
import { shootSun, makeBeams, makeDust } from './basilica/light.js';
import { personLight } from './basilica/person.js';
import { T as at, M, Mesher, lathe } from './basilica/kit.js';
import { LEAF, leafParts, basilicaLeaf } from './doors/basilica_leaf.js';
import { loadDoorTextures } from './doors/materials.js';
import { installMaterial } from '../materials.js';
import { LENS } from '../instances.js';

const DIR = new URL('../../assets/basilica/', import.meta.url).href;
const EXPOSURE = 2.0; // of the film curve, for eyes used to the dim nave
const pause = () => new Promise((r) => setTimeout(r, 0));

export async function build(ctx) {
  const { scene, renderer, sunDir, lite, quality } = ctx, { door } = P;
  // --- always there: walls with a doorway, the floor, the name
  ctx.replaceWalls(ID, segments()); ctx.colliders.push({ segs: lowSegments(), low: true }); // pews and altars stop the walker, not the camera
  const uvOf = (x, y) => toUV(x, y), ramp = (v) => (v < 49.75 ? FLOOR : FLOOR + (ctx.TER.h(...fromUV(0, 51.6)) - FLOOR) * (v - 49.75) / 1.85);
  const ceil = (x, y) => { const [u, v] = uvOf(x, y), a = Math.abs(u); return v > 42.3 ? 9 : v < -12 ? 11 : v > 38 && a < 5 ? 5.8 : a > 5.2 && (v > 18 || v < 6) ? 10.6 : 15; };
  const groundAt = (u, v) => { const a = Math.abs(u); return FLOOR + (v < -5.2 ? 0 : (a < 3.7 && v < 9.2) || (a < 4.75 && v < 4.7) ? 0.45 : (a < 4 && v < 9.7) || (a < 5.05 && v < 5) ? 0.3 : (a < 4.3 && v < 10.2) || (a < 5.35 && v < 5.3) ? 0.15 : 0); };
  ctx.rooms.push({ inside: (x, y) => { const q = uvOf(x, y); return q[1] > 40.2 && inRoom(...q); }, floorY: () => FLOOR, exposure: 3.4, ceilY: ceil, baked: true }, // under the tower it is dim, and the eye opens up
    { inside: (x, y) => inRoom(...uvOf(x, y)), floorY: (x, y) => groundAt(...uvOf(x, y)), exposure: EXPOSURE, ceilY: ceil, baked: true }, { inside: (x, y) => inStep(...uvOf(x, y)), floorY: (x, y) => ramp(uvOf(x, y)[1]), outdoor: true });
  ctx.areas.push({ name: 'Basilica of the Sacred Heart', inside: (x, y) => inRoom(...uvOf(x, y)) });

  const root = new THREE.Group(); root.name = 'basilica-interior'; root.visible = false;
  { const o = fromUV(0, 0), e = fromUV(1, 0), s = fromUV(0, 1); root.matrix.makeBasis(new THREE.Vector3(e[0] - o[0], 0, -(e[1] - o[1])), new THREE.Vector3(0, 1, 0), new THREE.Vector3(s[0] - o[0], 0, -(s[1] - o[1]))).setPosition(o[0], 0, -o[1]); root.matrixAutoUpdate = false; root.updateMatrixWorld(true); }
  scene.add(root);
  const inv = root.matrixWorld.clone().invert(), sunL = new THREE.Vector3(...sunLocal([sunDir.x, sunDir.y, sunDir.z]));
  const blank = (d) => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; void d; return t; };
  const U = { uGI: { value: null }, uG0: { value: new THREE.Vector3(...GRID.lo) }, uG1: { value: new THREE.Vector3(...GRID.n).multiplyScalar(GRID.step) }, uGS: { value: GI_SCALE }, uShade: { value: null }, uShR: { value: new THREE.Vector4(SHADE.u, SHADE.v, 1 / (SHADE.nx * SHADE.step), 1 / (SHADE.nz * SHADE.step)) }, uAmb: { value: 3.2 }, uHero: { value: 0 }, uPane: { value: blank() }, uDepth: { value: blank() }, uSunM: { value: new THREE.Matrix4() }, uSunL: { value: sunL }, uSunW: { value: sunDir.clone().normalize() }, uSunC: { value: new THREE.Vector3(...SUN) }, uWho: { value: new THREE.Vector3(1e4, 1e4, 0) }, uPx: { value: new THREE.Vector2() },
    uPaint: { value: null }, uScene: { value: null }, uHeaven: { value: null }, uHeavenOn: { value: 0 }, uAng: { value: Array.from({ length: 19 }, () => new THREE.Vector4()) }, uRoom: { value: null }, uRoomOn: { value: 0 }, uToL: { value: new THREE.Matrix3().setFromMatrix4(inv) }, uTime: { value: 0 }, uCam: { value: new THREE.Matrix4() }, uInv: { value: inv }, uOut: { value: root.matrixWorld.clone() }, uHaze: { value: 0.0006 }, uRes: { value: 1080 } };
  const doors = { open: 0, want: 0, leaves: [] }, stats = {};
  // --- the two leaves of the main doors, hung at the hinges from the start: the street side in the light of the campus, the church side in the interior's own
  const hung = new THREE.Group(), leaves = []; hung.name = 'basilica-doors'; hung.matrix.copy(root.matrixWorld); hung.matrixAutoUpdate = false; scene.add(hung); hung.updateMatrixWorld(true);
  const half = (g, out) => { // the triangles of one side of the leaf
    const f = g.index ? g.toNonIndexed() : g, P = f.attributes.position, keep = []; for (let t = 0; t < P.count; t += 3) if ((P.getZ(t) + P.getZ(t + 1) + P.getZ(t + 2) > 0) === out) keep.push(t, t + 1, t + 2);
    const q = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(f.attributes)) { const s = a.itemSize, d = new a.array.constructor(keep.length * s); keep.forEach((v, i) => { for (let c = 0; c < s; c++) d[i * s + c] = a.array[v * s + c]; }); q.setAttribute(n, new THREE.BufferAttribute(d, s, a.normalized)); } return q;
  };
  { const tex = await loadDoorTextures(renderer, lite);
    for (const s of [-1, 1]) {
      const hinge = new THREE.Group(), leaf = basilicaLeaf(s, tex); hinge.position.set(s * DOOR.u, DOOR.y, DOOR.v); hinge.add(leaf); hung.add(hinge); doors.leaves.push({ o: hinge, s }); leaf.traverse((o) => { if (o.isMesh) { o.geometry.userData.keep = true; o.castShadow = o.receiveShadow = true; o.geometry = half(o.geometry, true); if (ctx.stage) installMaterial(o.material, null); } });
      leaves.push({ inner(mat) { const p = leafParts(s), b = new Mesher(), hang = new THREE.Group(); hang.position.copy(hinge.position); for (const [n, g] of Object.entries(p)) { const q = half(g, false), c = q.attributes.color, start = b.count; q.setIndex([...Array(q.attributes.position.count).keys()]); b.add(q, n === 'wood' ? M.honey : { ...M.iron, r: 0.34, m: 0.1 }); for (let i = 0; i < c.count; i++) { const carved = c.getX(i) < 0.016 && q.attributes.position.getY(i) > 0.3; for (let k = 0; k < 3; k++) b.c[(start + i) * 4 + k] = Math.sqrt(Math.min(1, carved ? [0.062, 0.033, 0.021][k] : c.getComponent(i, k) * (n === 'wood' ? [0.62, 0.66, 0.72][k] : 1))) * 255; } /* the carving is dark brown wood on this side */ } hang.add(new THREE.Mesh(b.geometry(), mat)); root.add(hang); doors.leaves.push({ o: hang, s }); } });
    } }
  // the two leaves do not meet to the millimetre: while they are shut, a dark board behind them keeps the daylight of the shell out of the gap
  const board = new THREE.Mesh(new THREE.PlaneGeometry(DOOR.u * 2, DOOR.h1), new THREE.MeshBasicMaterial({ color: 0x060403, side: THREE.DoubleSide })); board.position.set(0, DOOR.y + DOOR.h1 / 2, DOOR.v - 0.16); board.name = 'basilica door board'; hung.add(board); board.updateMatrixWorld(true);
  const lit = personLight({ renderer, scene, toWorld: root.matrixWorld, amb: U.uAmb.value, hero: !lite && quality !== 'low' }); let body = null, feet = FLOOR;
  // Repeated pieces, sorted anew whenever the camera moves: what is out of view is not drawn, what is far away is drawn from a coarser level.
  const NEAR = { capA: [6, 14, 24], capX: [8, 18, 30], footA: [5, 12, 20], footX: [6, 13, 22], scap: [3.5, 9, 17], corb: [3, 8, 16], boss: [5, 13, 22], vine: [7, 12, 18], pewend: [2.6, 9], lamp: [3.5, 10, 20], saint0: [4, 12, 22], saint1: [4, 12, 22] }, crowd = [], eye = new THREE.Vector3(), frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), last = new Float32Array(17); let culling = false;
  const gather = (lods, at, near, mat, add) => { const n = at.length, M = new Float32Array(n * 16), ball = new Float32Array(n * 4), v = new THREE.Vector3(); lods[0].computeBoundingSphere(); const bs = lods[0].boundingSphere; at.forEach((m, i) => { m.toArray(M, i * 16); v.copy(bs.center).applyMatrix4(m); ball.set([v.x, v.y, v.z, bs.radius * m.getMaxScaleOnAxis()], i * 4); });
    return { M, ball, near, n, levels: lods.map((g) => { const o = new THREE.InstancedMesh(g, mat, n); o.instanceMatrix.array.set(M); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; return add(o); }) }; };
  function cull(cam) {
    pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(root.matrixWorld); let same = true; for (let i = 0; i < 16; i++) if (Math.abs(pm.elements[i] - last[i]) > 1e-6) { same = false; last[i] = pm.elements[i]; } if (same) return;
    frustum.setFromProjectionMatrix(pm); eye.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv); const zoom = 0.62 * cam.projectionMatrix.elements[5], P6 = frustum.planes;
    for (const q of crowd) { const cnt = q.levels.map(() => 0); for (let i = 0; i < q.n; i++) { const x = q.ball[i * 4], y = q.ball[i * 4 + 1], z = q.ball[i * 4 + 2], r = q.ball[i * 4 + 3]; if (q.south && eye.z < z - 5) continue; // hymnals stand on the south side of the pews
      let out = false; for (let j = 0; j < 6 && !out; j++) { const p = P6[j]; out = p.normal.x * x + p.normal.y * y + p.normal.z * z + p.constant < -r; } if (out) continue;
      const d = (Math.hypot(x - eye.x, y - eye.y, z - eye.z) - r) / Math.max(zoom, 0.7); let l = q.rear && eye.z < -21 ? 2 : 0; /* the back of the high altar, from the Lady Chapel */ while (l < q.near.length && d > q.near[l]) l++; const o = q.levels[l].instanceMatrix.array, a = cnt[l]++ * 16, b = i * 16; for (let e = 0; e < 16; e++) o[a + e] = q.M[b + e]; }
      q.levels.forEach((o, l) => { o.count = cnt[l]; o.visible = cnt[l] > 0; o.instanceMatrix.needsUpdate = true; }); }
  }
  let rooms = null, state = 0, beams = null, dust = null;

  async function raise() {
    state = 1; const t0 = performance.now(), mark = (n) => (stats.steps ||= []).push([n, Math.round(performance.now() - t0)]), hero = !lite && quality !== 'low', tl = new THREE.TextureLoader(), dir = DIR + (small(lite) ? '512/' : '');
    const tex = (n) => new Promise((ok, no) => tl.load(dir + n, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); ok(t); }, undefined, no));
    const [atlas, glass, paint, sceneTex, gi, shade, shrine, chapel, vault, carved] = await Promise.all([fetch(DIR + 'atlas.json').then((r) => r.json()).then((a) => (hero ? { ...a, ...a.hi } : a)), tex('glass.webp'), tex('paint.webp'), tex(hero ? 'vault.webp' : 'scene.webp'), giVolume(DIR + 'gi.webp'), shadeMap(DIR + 'shade.webp'), hero ? loadParts(DIR + 'altar.bin', ALTAR) : null, hero ? loadParts(DIR + 'lady.bin', LADY) : null, hero ? tex('heaven.webp') : null, hero ? loadParts(DIR + 'nave.bin', { x: 0, y: 0, z: 0 }) : null]); U.uShade.value = shade; if (vault) { U.uHeaven.value = vault; U.uHeavenOn.value = 1; }
    mark('files'); U.uHero.value = hero ? 1 : 0; U.uGI.value = gi; U.uPaint.value = paint; U.uScene.value = sceneTex; ['ang0', 'ang1', 'crown', 'glory', 'trinity', 'vision', 'seat0', 'seat1', 'seat2', 'seat3', 'wing0', 'wing1', 'wing2', 'wing3', 'heaven', 'seat4', 'seat5', 'seat6', 'seat7'].forEach((n, i) => U.uAng.value[i].fromArray(atlas[n] || atlas['seat' + (i - 15)]));
    const m = await buildModel(atlas, { lite: lite || quality === 'low', hero, tick: pause }); await pause(); mark('shapes');
    const S = solid(U), D = solid(U, { side: THREE.DoubleSide }), casters = [];
    const add = (o, cast) => { o.matrixAutoUpdate = false; o.castShadow = o.receiveShadow = false; root.add(o); if (cast) casters.push(o); return o; };
    const many = (geo, mat, list, extra) => { const q = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((x, i) => q.setMatrixAt(i, x)); if (extra) geo.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(extra), 1)); q.computeBoundingSphere(); return q; };
    rooms = [[], [], []]; { const q = m.solid.attributes.position, I = m.solid.index.array, part = {}; for (let i = 0; i < I.length; i += 3) { const z = (q.getZ(I[i]) + q.getZ(I[i + 1]) + q.getZ(I[i + 2])) / 3, x = (q.getX(I[i]) + q.getX(I[i + 1]) + q.getX(I[i + 2])) / 3, k = roomOf(z), c = !hero || k === 2 ? k : k ? k + (z > 6 ? (Math.abs(x) < 5.8 ? 'x' : x < 0 ? 'w' : 'e') : z > -6 ? 'c' : 'a') : k + 'n' + Math.min(3, Math.floor((z - 18) / 7)); (part[c] || (part[c] = [])).push(I[i], I[i + 1], I[i + 2]); } // cells small enough to fall out of view behind you
      Object.entries(part).forEach(([c, l]) => { const k = +c[0], g = new THREE.BufferGeometry(), b = new THREE.Box3(), v = new THREE.Vector3(); for (const [n, a] of Object.entries(m.solid.attributes)) g.setAttribute(n, a); g.setIndex(new THREE.BufferAttribute(new Uint32Array(l), 1)); for (const i of l) b.expandByPoint(v.fromBufferAttribute(q, i)); g.boundingBox = b; g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); rooms[k].push(add(new THREE.Mesh(g, S), true)); }); } add(new THREE.Mesh(m.chains, S));
    const split = (geo, mat, list, cast) => { for (let k = 0; k < 3; k++) { const l = list.filter((x) => roomOf(x.elements[14]) === k); if (l.length) rooms[k].push(add(many(geo, mat, l), cast)); } };
    if (hero) { const by = Object.fromEntries(carved.map((q) => [q.name, q.lods])); by.pewend = [by.pewend, by.pewend1, by.pewend2].map((l) => l[0]);
      for (const [n, at] of Object.entries(m.spots)) crowd.push(gather(by[n], at, NEAR[n].slice(0, by[n].length - 1), S, add)); for (const q of m.inst) crowd.push(Object.assign(gather(q.far ? [q.geo, q.far] : [q.geo], q.m, q.far ? [9] : [], S, add), { south: q.name.startsWith('hymnal') })); for (const c of crowd) casters.push(c.levels[Math.min(1, c.levels.length - 1)]); }
    else for (const q of m.inst) split(q.geo, S, q.m, q.name !== 'lamp'); for (const q of m.statues) split(q.geo, D, q.m, true);
    if (hero) { for (const [parts, near, rear] of [[shrine, (n) => (n === 'plant' || n === 'bouquet' ? [5, 9] : n === 'table' ? [12, 16, 26] : [9, 15, 19]), true], [chapel, (n) => (n === 'reredos' ? [5, 11, 17] : [3, 6.5, 13]), false]]) for (const q of parts) { const c = gather(q.lods, q.at, near(q.name).slice(0, q.lods.length - 1), S, add); c.rear = rear && q.name !== 'table'; crowd.push(c); casters.push(c.levels[1]); } }
    const panes = add(new THREE.Mesh(m.glass, glassMat(U, glass))); panes.frustumCulled = false;
    add(many(m.lampGlow.geo, glowMat(U, 0), m.lampGlow.m, m.lampGlow.m.map((_, i) => i * 0.137 % 1)));
    { const g = lathe([[0, 0.002], [0.02, 0], [0.03, 0.012], [0.034, 0.045], [0.031, 0.072]], 10); add(many(g, glowMat(U, 1), m.cups.map(([x, y, z]) => at(x, y, z)), m.cups.map((c) => c[3]))); const f = new THREE.PlaneGeometry(1, 1); f.translate(0, 0.32, 0); const fl = add(many(f, glowMat(U, 2), m.flames.map(([x, y, z]) => at(x, y - 0.02, z)), m.flames.map((_, i) => i * 0.618 % 1))); fl.renderOrder = 19; }
    for (const l of leaves) l.inner(S); // the church side of the doors takes the light of the church
    beams = makeBeams(U, lite ? 9 : quality === 'ultra' ? 36 : quality === 'high' ? 24 : 12); add(beams); if (!lite) { dust = makeDust(U, quality === 'ultra' ? 2600 : 1200); add(dust); }
    mark('placing'); await pause(); await compileWorld(renderer, scene, ctx.camera, { root }); mark('programs'); // in the driver's own threads, not in the first frame inside
    { const gl = renderer.getContext(), bad = [S, D].filter((m) => { const p = renderer.properties.get(m).currentProgram?.program, no = (p && !gl.getProgramParameter(p, gl.LINK_STATUS)) || /[?&]plainchurch/.test(location.search); if (no) fault('church shader ' + (p ? gl.getProgramInfoLog(p) : 'missing')); return no; }); if (bad.length) { for (const m of bad) plain(m); stats.plain = true; await compileWorld(renderer, scene, ctx.camera, { root }); } }
    shootSun(renderer, casters, m.glass, glass, sunL, U, lite ? 1024 : quality === 'ultra' ? 2560 : 2048); culling = hero;
    mark('sun'); if (!lite) await pause(), snapshot(); mark('reflections');
    if (!lite) { await pause(); for (const t of [glass, paint, sceneTex, vault]) if (t) { renderer.initTexture(t); squeeze(renderer, t); await pause(); } squeezeEnd(); }
    stats.ms = Math.round(performance.now() - t0); stats.tris = Math.round(root.children.reduce((s, o) => s + (o.geometry?.index ? o.geometry.index.count / 3 * (o.count || 1) : 0), 0)); stats.draws = root.children.length; state = 2;
  }
  function snapshot() { // one picture of the nave for polished stone, brass and gilding to reflect
    const rt = new THREE.WebGLCubeRenderTarget(quality === 'ultra' ? 256 : 128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(0.2, 90, rt); root.add(cam); cam.position.set(0, 4.2, 25); cam.updateMatrixWorld(true);
    const back = alone(scene, root), vis = root.visible, sh = renderer.shadowMap.autoUpdate, bg = scene.background, fog = scene.fog; root.visible = true; beams.visible = false; if (dust) dust.visible = false; scene.background = null; scene.fog = null; renderer.shadowMap.autoUpdate = false;
    try { cam.update(renderer, scene); U.uRoom.value = rt.texture; U.uRoomOn.value = 1; } finally { back(); root.visible = vis; beams.visible = true; if (dust) dust.visible = true; scene.background = bg; scene.fog = fog; renderer.shadowMap.autoUpdate = sh; root.remove(cam); }
  }
  async function shadeMap(url) { // soft shade in the corners, seen in plan at two heights
    const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; }), c = document.createElement('canvas'), w = SHADE.nx, h = SHADE.nz; c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
    const s = g.getImageData(0, 0, w, h).data, d = new Uint8Array(w * h * 2); for (let i = 0; i < w * h; i++) { d[i * 2] = s[i * 4]; d[i * 2 + 1] = s[i * 4 + 1]; }
    const t = new THREE.DataTexture(d, w, h, THREE.RGFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
  }
  async function giVolume(url) { // slices of the light bake, laid out on one sheet
    const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; }), [nx, ny, nz] = GRID.n, W = nx * 6, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
    const d = new Uint8Array(W * ny * nz * 4), cols = im.width / W; for (let z = 0; z < nz; z++) d.set(g.getImageData((z % cols) * W, Math.floor(z / cols) * ny, W, ny).data, z * W * ny * 4);
    const t = new THREE.Data3DTexture(d, W, ny, nz); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; lit.set(d); return t;
  }

  // --- older exterior models carry closed doors as part of the shell: take out whatever still fills the opening below the beam
  const cutDone = new WeakSet(), shells = []; let gqRoot = null;
  function portal() {
    gqRoot = gqRoot || scene.getObjectByName('godquad'); if (!gqRoot) return;
    for (const g of gqRoot.children) {
      if (!g.isGroup || cutDone.has(g) || !g.children.length) continue; cutDone.add(g); g.updateWorldMatrix(true, true); // just streamed in: not yet placed by a render
      const b = new THREE.Box3(); for (const m of g.children) if (m.geometry?.boundingBox) b.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld)); const c = b.getCenter(new THREE.Vector3()).applyMatrix4(inv);
      if (b.isEmpty() || Math.abs(c.x) > 4 || Math.abs(c.z - 12) > 14 || b.max.y < 40) continue; shells.push(g); for (const m of g.children.slice()) cut(g, m);
    }
  }
  const BOXES = [[[-3.42, 0.95, 40.6], [3.42, 9.3, 47.72]], [[-1.53, 0.95, 47.72], [1.53, DOOR.y + DOOR.h0, 48.2]]], EPS = 1e-4; // the room behind the doors, and the doorway
  function cut(g, me) { // remove everything inside the boxes
    const G = me.geometry, A = G.attributes, X = G.index, bb = G.boundingBox.clone().applyMatrix4(me.matrixWorld).applyMatrix4(inv); if (BOXES.every(([LO, HI]) => [0, 1, 2].some((k) => bb.min.getComponent(k) > HI[k] || bb.max.getComponent(k) < LO[k]))) return;
    const n = A.position.count, L = new Float32Array(n * 3), v = new THREE.Vector3(), mx = inv.clone().multiply(me.matrixWorld); for (let i = 0; i < n; i++) { v.fromBufferAttribute(A.position, i).applyMatrix4(mx); L[i * 3] = v.x; L[i * 3 + 1] = v.y; L[i * 3 + 2] = v.z; }
    const names = Object.keys(A).filter((k) => k !== 'position'), read = (i) => { const o = [L[i * 3], L[i * 3 + 1], L[i * 3 + 2]]; for (const k of names) for (let c = 0; c < A[k].itemSize; c++) o.push(A[k].getComponent(i, c)); return o; }, keep = [], ix = X.array; let hit = 0;
    for (let t = 0; t < X.count; t += 3) {
      const a = ix[t], b = ix[t + 1], c = ix[t + 2]; let polys = null;
      for (const [LO, HI] of BOXES) {
        if (!polys) { let out = false; for (let k = 0; k < 3 && !out; k++) { const p = L[a * 3 + k], q = L[b * 3 + k], r = L[c * 3 + k]; out = (p <= LO[k] && q <= LO[k] && r <= LO[k]) || (p >= HI[k] && q >= HI[k] && r >= HI[k]); } if (out) continue; polys = [[read(a), read(b), read(c)]]; }
        const next = []; for (let poly of polys) {
          if ([0, 1, 2].some((k) => poly.every((p) => p[k] <= LO[k] + EPS) || poly.every((p) => p[k] >= HI[k] - EPS))) { next.push(poly); continue; }
          const split = (k, lim, s) => { const I = [], O = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], dp = (p[k] - lim) * s, dq = (q[k] - lim) * s; (dp <= 0 ? I : O).push(p); if (dp <= 0 !== dq <= 0) { const f = dp / (dp - dq), e = p.map((x, j) => x + (q[j] - x) * f); I.push(e); O.push(e); } } if (O.length > 2) next.push(O); poly = I; };
          for (let k = 0; k < 3 && poly.length > 2; k++) { split(k, LO[k], -1); if (poly.length > 2) split(k, HI[k], 1); }
        }
        polys = next;
      }
      if (!polys) continue;
      hit++; ix[t + 1] = ix[t + 2] = a; for (const q of polys) for (let i = 1; i + 1 < q.length; i++) keep.push(q[0], q[i], q[i + 1]);
    }
    if (!hit) return; X.needsUpdate = true;
    const mesh = (l, dx) => { const q = new THREE.BufferGeometry(), p = new Float32Array(l.length * 3); l.forEach((o, i) => { p[i * 3] = o[0] - dx; p[i * 3 + 1] = o[1]; p[i * 3 + 2] = o[2] - (dx ? 47.8 : 0); }); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); let o = 3; const r = new THREE.Matrix3().setFromMatrix4(inv); for (const k of names) { const s = A[k].itemSize, d = new Float32Array(l.length * s); l.forEach((e, i) => { for (let c = 0; c < s; c++) d[i * s + c] = e[o + c]; if (k === 'normal') { v.set(e[o], e[o + 1], e[o + 2]).applyMatrix3(r); d.set([v.x, v.y, v.z], i * 3); } }); q.setAttribute(k, new THREE.BufferAttribute(d, s)); o += s; } const w = new THREE.Mesh(q, me.material); w.castShadow = w.receiveShadow = true; return w; };
    const holder = g.userData.portal || (g.userData.portal = Object.assign(new THREE.Group(), { matrixAutoUpdate: false })); if (!holder.parent) { holder.matrix.copy(root.matrixWorld); g.add(holder); holder.updateMatrixWorld(true); }
    if (keep.length) holder.add(mesh(keep, 0));
  }

  // --- nothing of the campus can be seen from deep inside: leave it out of the frame, whoever switches it on or off
  const gone = [], dim = []; let deep = false, me = null; const before = scene.onBeforeRender, after = scene.onAfterRender;
  const back = () => { for (const o of gone) o.visible = true; gone.length = 0; for (let i = 0; i < dim.length; i += 2) dim[i].intensity = dim[i + 1]; dim.length = 0; };
  scene.onBeforeRender = function (...a) { back(); /* should the last frame have broken off */ before.apply(this, a); if (culling && root.visible && a[2]?.isPerspectiveCamera) cull(a[2]); if (!deep || !root.visible || a[2]?.isOrthographicCamera) return; for (const o of scene.children) { if (o === root) continue; if (o.isDirectionalLight) { dim.push(o, o.intensity); o.intensity = 0; } else if (!o.isLight && o.visible && !(me && !o.isInstancedMesh && Math.abs(o.position.x - me.x) + Math.abs(o.position.z + me.y) < 0.4)) { o.visible = false; gone.push(o); } } };
  scene.onAfterRender = function (...a) { after.apply(this, a); back(); };

  const c = new THREE.Vector3(), p = [0, 0], was = new THREE.Vector3(); let near = 1e9, tries = 0, fast = 0;
  let cloth = null, drawn = false; // a flying camera may be inside before there is anything to see: a dark warm screen under the game's signs until it is, then half a second to let go
  const veil = (on) => { if (on === drawn) return; drawn = on; if (!cloth) { cloth = document.createElement('div'); cloth.id = 'church-veil'; cloth.style.cssText = 'position:fixed;inset:0;background:#1c130c;pointer-events:none;z-index:3;opacity:0'; document.body.appendChild(cloth); } cloth.style.transition = on ? 'none' : 'opacity .5s'; cloth.style.opacity = on ? 1 : 0; };
  function update(dt, cam, player) {
    const [px, py] = uvOf(player.x, player.y); p[0] = px; p[1] = py; c.copy(cam).applyMatrix4(inv); near = Math.min(Math.hypot(c.x, Math.max(0, c.z - 44, -28 - c.z), Math.max(0, c.y - 20)), Math.hypot(px, Math.max(0, py - 44, -28 - py)));
    if (state === 0) { const v = was.distanceTo(cam) / Math.max(dt, 1e-3); fast = v > 9 && v < 200 ? fast + dt : 0; was.copy(cam); } // a flight is there in seconds
    if (state === 0 && (ctx.stage || FILM || (fast > 0.4 && near < 600) || near < (lite ? 90 : quality === 'ultra' ? 420 : 210))) { state = 1; raise().catch((e) => { console.warn('basilica interior', e); stats.fault = String(e?.message || e).slice(0, 60); root.clear(); crowd.length = 0; doors.leaves.length = 2; rooms = beams = dust = null; culling = false; state = 3; if (tries++ < 6) setTimeout(() => { state = 0; }, 3000 * tries); }); }
    hung.visible = near < 260; if (!ctx.stage && state !== 2 && player.level == null && py < 48.6 && inRoom(px, py)) { const q = fromUV(px, 48.7); player.x = q[0]; player.y = q[1]; } // the doors stay shut until there is a church behind them
    const pin = player.level == null && inRoom(px, py);
    doors.want = state === 2 && ((pin && py > 43.5) || (Math.abs(px) < 4 && Math.abs(py - 48.5) < 6) || (Math.abs(c.x) < 6 && c.y < 9 && c.z > 38 && c.z < 66)) ? 1 : 0; /* for a flying camera too, from further off: it is fast */ doors.open += (doors.want - doors.open) * (1 - Math.exp(-dt * 2.6)); if (doors.want === 0 && doors.open < 0.004) doors.open = 0; for (const l of doors.leaves) l.o.rotation.y = l.s * doors.open * 1.55;
    for (let i = shells.length; i--;) if (!shells[i].parent) shells.splice(i, 1); // unloaded by godquad.js: let its arrays go now, not on the next visit
    { const dark = state !== 2 && tries < 7 && !ctx.stage && !FILM && c.y < 20 && c.y > -1 && inRoom(c.x, c.z); veil(dark); scene.userData.dark = dark; /* the canvas goes dark too (src/perf.js): a photo saved now must not show the bare walls */ }
    board.visible = doors.open === 0 && !inRoom(c.x, c.z); if (near < 45) portal(); if (state !== 2) { root.visible = false; deep = false; lit.rest(); return; }
    const cin = c.y < 18 && c.y > 0 && (inRoom(c.x, c.z) || (pin && Math.hypot(c.x - px, c.z - py) < 9)), front = c.z > 46 && c.z < 85 && Math.abs(c.x) < 3 + (c.z - 46) * 0.62 && c.y < 14;
    root.visible = ctx.stage || cin || (front && doors.open > 0); deep = !ctx.stage && cin && pin && c.z < 41 && doors.open === 0; me = player; for (const g of shells) if (cin) g.visible = false;
    if (!root.visible) { lit.rest(); return; }
    // one sees from the doors right through the gilded arch into the Lady Chapel, and back: the rooms are never switched off, only left out where they fall out of the picture
    U.uTime.value += dt; const who = pin && !ctx.stage; if (who) { const f = groundAt(px, py); feet += (f - feet) * (Math.abs(f - feet) > 0.6 ? 1 : 1 - Math.exp(-dt * 10)); if (!body?.parent || Math.abs(body.position.x - player.x) + Math.abs(body.position.z + player.y) > 0.4) body = scene.children.find((o) => o !== root && !o.isInstancedMesh && !o.isLight && (o.isGroup || o.isMesh) && o.visible && Math.abs(o.position.x - player.x) + Math.abs(o.position.z + player.y) < 0.4) || null; }
    lit.update(dt, who, px, feet, py, body); U.uWho.value.set(who ? px : 1e4, py, feet); U.uRes.value = renderer.getDrawingBufferSize(size).y * LENS.share; beams.visible = cin || !!ctx.stage; if (dust) dust.visible = beams.visible;
  }
  const size = new THREE.Vector2();
  if (ctx.stage) await raise();
  void CX; void door; void LEAF;
  return { update, stats, root, U, lit, ready: () => state === 2, busy: () => state === 1, doors, shells };
}
