// Main Building, walk-in: up the steps, through the great door, along the hall and into the rotunda under the Dome. Built when somebody comes near, drawn only from inside or through the open door.
// Parts: mainhall/plan.js (sizes, sources, collision), model.js (geometry), shade.js (surfaces and light). Light bake: tools/mainhall.
import * as THREE from 'three';
import { ID, BASE, C, R, HALL, DOOR, GRIDS, SUN, sunLocal, floorAt, STAIR, offWell, uv, site, inRoom, segments, hanging } from './mainhall/plan.js';
import { buildModel, leafInside, leafOutside, backing } from './mainhall/model.js';
import { solid, orb } from './mainhall/shade.js';
import { guests } from './mainhall/guests.js';
import { personLight } from './basilica/person.js';
import { mainOutline, MAIN } from '../signature/mainwalk.js';

const DIR = new URL('../../assets/mainhall/', import.meta.url).href, pause = () => new Promise((r) => setTimeout(r, 0));

export async function build(ctx) {
  const { scene, renderer, sunDir, lite, quality, data } = ctx, o0 = data?.buildings?.find((b) => b.id === ID)?.o;
  if (o0) ctx.replaceWalls(MAIN, segments(mainOutline(o0)));
  const inside = (x, y) => inRoom(...uv(x, y));
  ctx.rooms.push({ inside, floorY: (x, y) => BASE + floorAt(...uv(x, y)), exposure: 2.2, ceilY: (x, y) => { const [t, e] = offWell(...uv(x, y)); return BASE + (e > 0.3 && t > STAIR.t0 && t < STAIR.t1 ? floorAt(...uv(x, y)) + 3.2 : 3.95); }, airY: (x, y) => { const [u, v] = uv(x, y); return BASE + (Math.hypot(u, v - C) < 6 ? 43 : v < C + R.h ? 18 : 4.6); }, baked: true, shut: () => !ctx.stage && state !== 2 });
  ctx.areas.push({ name: 'Main Building', inside: (x, y) => inside(x, y) && uv(x, y)[1] < 1 });

  const root = new THREE.Group(), hung = new THREE.Group(); root.name = 'mainhall'; hung.name = 'mainhall-doors'; root.visible = false;
  { const o = site(0, 0), e = site(1, 0), s = site(0, 1); root.matrix.makeBasis(new THREE.Vector3(e[0] - o[0], 0, -(e[1] - o[1])), new THREE.Vector3(0, 1, 0), new THREE.Vector3(s[0] - o[0], 0, -(s[1] - o[1]))).setPosition(o[0], BASE, -o[1]); hung.matrix.copy(root.matrix); root.matrixAutoUpdate = hung.matrixAutoUpdate = false; scene.add(root, hung); root.updateMatrixWorld(true); hung.updateMatrixWorld(true); }
  const inv = root.matrixWorld.clone().invert(), U = { uArt: { value: null }, uGA: { value: null }, uGB: { value: null }, uAmb: { value: 1 }, uDoor: { value: 0 }, uSunL: { value: new THREE.Vector3(...sunLocal([sunDir.x, sunDir.y, sunDir.z])) }, uSunW: { value: sunDir.clone().normalize() }, uSunC: { value: new THREE.Vector3(...SUN) }, uWho: { value: new THREE.Vector3(1e4, 1e4, 0) }, uHang: { value: hanging().map(({ p }) => new THREE.Vector3(p[0], p[1] - 0.16, p[2])) }, uRoomA: { value: null }, uRoomB: { value: null }, uRoomOn: { value: 0 }, uToL: { value: new THREE.Matrix3().setFromMatrix4(inv) } };
  GRIDS.forEach((g, i) => { U['u' + 'AB'[i] + '0'] = { value: new THREE.Vector3(...g.lo) }; U['u' + 'AB'[i] + '1'] = { value: new THREE.Vector3(...g.n).multiplyScalar(g.step) }; });
  if (U.uHang.value.length !== 19) console.warn('hall lamps', U.uHang.value.length);

  // the leaves hang there from the start, with the dark board behind the glass beside and above them
  const oak = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.0354, 0.0121, 0.005), roughness: 0.5, envMapIntensity: 0.4 }), dark = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.022, 0.018, 0.014), roughness: 0.9 }), brass = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.3, 0.18, 0.063), roughness: 0.35, metalness: 0.8 });
  const doors = { open: 0, want: 0, leaves: [] }, stats = {};
  for (const s of [-1, 1]) { const h = new THREE.Group(); h.position.set(s * DOOR.leaf, 0, DOOR.v); const [w, b] = leafOutside(s); for (const [g, m] of [[w, oak], [b, brass]]) { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; h.add(q); } hung.add(h); doors.leaves.push({ o: h, s }); }
  { const q = new THREE.Mesh(backing(), dark); q.receiveShadow = true; hung.add(q); }

  const lit = personLight({ renderer, scene, toWorld: root.matrixWorld, amb: 1, hero: false, grid: GRIDS[0], flat: true }); let body = null, state = 0, tries = 0;
  async function raise() {
    state = 1; const t0 = performance.now(), low = lite || quality === 'low'; const buf = new Uint8Array(await inflate(await fetch(DIR + (lite ? 'gi_lite.bin' : 'gi.bin')).then((r) => { if (!r.ok) throw Error('gi ' + r.status); return r.arrayBuffer(); })));
    let at = 0; GRIDS.forEach(({ n: [NX, NY, NZ] }, i) => { const cut = lite ? 2 : 1, nx = NX / cut, nz = NZ / cut, ny = i ? NY / cut : NY; const W = nx * 6, c = W * ny * nz, d = new Uint8Array(c * 4); for (let j = 0; j < c; j++) { d[j * 4] = buf[at + j]; d[j * 4 + 1] = buf[at + c + j]; d[j * 4 + 2] = buf[at + 2 * c + j]; } at += c * 3; const t = new THREE.Data3DTexture(d, W, ny, nz); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; U[i ? 'uGB' : 'uGA'].value = t; if (i) return; if (!lite) return lit.set(d);
      const e = new Uint8Array(c * 16); for (let z = 0; z < NZ; z++) for (let y = 0; y < ny; y++) for (let k = 0; k < 6; k++) for (let x = 0; x < NX; x++) { const a = (((z * ny + y) * 6 + k) * NX + x) * 4, b = ((((z >> 1) * ny + y) * 6 + k) * nx + (x >> 1)) * 4; for (let q = 0; q < 3; q++) e[a + q] = d[b + q]; } lit.set(e); }); // people read the full grid
    { const t = U.uArt.value = await new THREE.TextureLoader().loadAsync(DIR + 'paintings.webp'); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = lite ? 2 : 8; }
    await pause(); const m = buildModel({ lite: low }); await pause(); const S = solid(U), add = (o) => { o.matrixAutoUpdate = false; root.add(o); return o; }, many = (g, mat, l) => { const q = new THREE.InstancedMesh(g, mat, l.length); l.forEach((x, i) => q.setMatrixAt(i, x)); q.computeBoundingSphere(); return add(q); };
    add(new THREE.Mesh(m.solid, S)); add(new THREE.Mesh(m.glass, S)); for (const q of m.inst) many(q.geo, S, q.m); many(m.orbs.geo, orb(), m.orbs.m);
    for (const s of [-1, 1]) { const h = new THREE.Group(); h.position.set(s * DOOR.leaf, 0, DOOR.v); h.add(new THREE.Mesh(leafInside(s), S)); root.add(h); doors.leaves.push({ o: h, s }); }
    { const like = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), back = renderer.getRenderTarget(); let done; renderer.setRenderTarget(like); try { done = renderer.compileAsync(root, ctx.camera, scene); } finally { renderer.setRenderTarget(back); } await done; like.dispose(); }
    if (!lite) { await pause(); U.uRoomA.value = look([0, 1.6, C]); U.uRoomB.value = look([0, 1.6, -12]); U.uRoomOn.value = 1; }
    stats.ms = Math.round(performance.now() - t0); stats.tris = 0; root.traverse((o) => { if (o.isMesh) stats.tris += o.geometry.index.count / 3 * (o.count || 1); }); state = 2;
  }
  async function inflate(b) { return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
  function look(p) { // a picture of the room for the polished floor to mirror
    const rt = new THREE.WebGLCubeRenderTarget(quality === 'ultra' ? 256 : 128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(0.05, 60, rt); root.add(cam); cam.position.set(...p); cam.updateMatrixWorld(true);
    const hid = scene.children.filter((o) => o !== root && !o.isLight && o.visible), vis = root.visible, sh = renderer.shadowMap.autoUpdate, bg = scene.background, fog = scene.fog, tm = renderer.toneMapping; for (const o of hid) o.visible = false; root.visible = true; scene.background = null; scene.fog = null; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NoToneMapping;
    try { cam.update(renderer, scene); } finally { for (const o of hid) o.visible = true; root.visible = vis; scene.background = bg; scene.fog = fog; renderer.shadowMap.autoUpdate = sh; renderer.toneMapping = tm; root.remove(cam); } return rt.texture;
  }

  // with the doors shut nothing of the campus can be seen from inside: leave it out of the frame (the baked shell has floors of its own in the way of the rotunda)
  const gone = [], dim = [], before = scene.onBeforeRender, after = scene.onAfterRender; let deep = false, me = null;
  const back = () => { for (const o of gone) o.visible = true; gone.length = 0; for (let i = 0; i < dim.length; i += 2) dim[i].intensity = dim[i + 1]; dim.length = 0; };
  scene.onBeforeRender = function (...a) { back(); before.apply(this, a); if (!deep || !root.visible || a[2]?.isOrthographicCamera) return; for (const o of scene.children) { if (o === root || o.userData.crowd) continue; if (o.isDirectionalLight) { dim.push(o, o.intensity); o.intensity = 0; } else if (!o.isLight && o.visible && !(me && !o.isInstancedMesh && Math.abs(o.position.x - me.x) + Math.abs(o.position.z + me.y) < 0.4)) { o.visible = false; gone.push(o); } } };
  scene.onAfterRender = function (...a) { after.apply(this, a); back(); };

  let folk = null; const c = new THREE.Vector3();
  function update(dt, cam, player) {
    const [px, py] = uv(player.x, player.y); c.copy(cam).applyMatrix4(inv); const near = Math.min(Math.hypot(c.x, Math.max(0, c.z, -46 - c.z), Math.max(0, c.y - 10)), Math.hypot(px, Math.max(0, py, -46 - py)));
    if (state === 0 && (ctx.stage || near < 70)) raise().catch((e) => { console.warn('main building hall', e); root.clear(); doors.leaves.length = 2; U.uRoomOn.value = 0; state = 3; if (tries++ < 6) setTimeout(() => { state = 0; }, 3000 * tries); });
    hung.visible = near < 260; const pin = player.level == null && inRoom(px, py); if (!ctx.stage && state !== 2 && pin) { const q = site(px, 3.08); player.x = q[0]; player.y = q[1]; } // the doors stay shut until there is a hall behind them
    const cin = c.y < 40 && c.y > -0.5 && (inRoom(c.x, c.z) || (c.y > 4 && Math.hypot(c.x, c.z - C) < 6) || (pin && Math.hypot(c.x - px, c.z - py) < 9));
    doors.want = state === 2 && ((pin && py > -3.5) || (Math.abs(px) < 3.2 && py > 1 && py < 10) || (Math.abs(c.x) < 3.2 && c.y > -1 && c.y < 5 && c.z > -3.5 && c.z < 12)) ? 1 : 0; doors.open += (doors.want - doors.open) * (1 - Math.exp(-dt * 2.6)); if (!doors.want && doors.open < 0.004) doors.open = 0; for (const l of doors.leaves) l.o.rotation.y = -l.s * doors.open * 1.6; U.uDoor.value = Math.min(1, doors.open * 1.3);
    if (state === 2 && !ctx.stage && near < 70) { folk ||= guests({ engine: ctx.engine, people: ctx.people, n: lite || quality === 'low' ? 6 : 10 }); folk.enter(player.x, player.y); } folk?.update();
    for (const m of [oak, brass]) { m.envMap = scene.environment; m.envMapIntensity = scene.environmentIntensity * (1 - 0.85 * doors.open) * (m === oak ? 0.6 : 1); } // a leaf that has swung in no longer mirrors the sky
    root.visible = state === 2 && (!!ctx.stage || cin || (doors.open > 0 && c.z > 2 && c.z < 60));
    deep = !ctx.stage && cin && c.z < 2 && doors.open === 0; me = player; if (!root.visible) { lit.rest(); return; }
    if (pin && !ctx.stage && (!body?.parent || Math.abs(body.position.x - player.x) + Math.abs(body.position.z + player.y) > 0.4)) body = scene.children.find((o) => o !== root && !o.isInstancedMesh && !o.isLight && (o.isGroup || o.isMesh) && o.visible && Math.abs(o.position.x - player.x) + Math.abs(o.position.z + player.y) < 0.4) || null;
    lit.update(dt, pin && !ctx.stage, px, floorAt(px, py), py, body); U.uWho.value.set(pin && !ctx.stage ? px : 1e4, py, floorAt(px, py));
  }
  if (ctx.stage) { await raise(); renderer.toneMappingExposure = 2.2; } void HALL;
  return { update, stats, root, U, lit, doors, ready: () => state === 2, folk: () => folk };
}
