// Basilica of the Sacred Heart, walk-in interior. Entered through the real south doors; built when somebody comes near, drawn only
// from inside or from in front of the open portal. Parts: basilica/plan.js (dimensions, collision), model.js (geometry), shade.js
// (surfaces), light.js (sun through the glass). Light bake and picture atlas: tools/basilica/.
import * as THREE from 'three';
import { FLOOR, ID, CX, P, toUV, fromUV, inRoom, inStep, segments, GRID, SUN, GI_SCALE, sunLocal } from './basilica/plan.js';
import { buildModel } from './basilica/model.js';
import { solid, glassMat, glowMat } from './basilica/shade.js';
import { shootSun, makeBeams, makeDust } from './basilica/light.js';
import { box, outline, T as at, M, Mesher, Wall, lathe } from './basilica/kit.js';

const DIR = new URL('../../assets/basilica/', import.meta.url).href;
const pause = () => new Promise((r) => setTimeout(r, 0));

export async function build(ctx) {
  const { scene, renderer, sunDir, lite, quality } = ctx, { door } = P;
  // --- always there: walls with a doorway, the floor, the name
  ctx.replaceWalls(ID, segments());
  const uvOf = (x, y) => toUV(x, y), ramp = (v) => (v < 49.75 ? FLOOR : FLOOR + (ctx.TER.h(...fromUV(0, 51.6)) - FLOOR) * (v - 49.75) / 1.85);
  ctx.rooms.push({ inside: (x, y) => inRoom(...uvOf(x, y)), floorY: () => FLOOR, exposure: 0.46, ceilY: 12 }, { inside: (x, y) => inStep(...uvOf(x, y)), floorY: (x, y) => ramp(uvOf(x, y)[1]), exposure: 0.46, outdoor: true });
  ctx.areas.push({ name: 'Basilica of the Sacred Heart', inside: (x, y) => inRoom(...uvOf(x, y)) });

  const root = new THREE.Group(); root.name = 'basilica-interior'; root.visible = false;
  { const o = fromUV(0, 0), e = fromUV(1, 0), s = fromUV(0, 1); root.matrix.makeBasis(new THREE.Vector3(e[0] - o[0], 0, -(e[1] - o[1])), new THREE.Vector3(0, 1, 0), new THREE.Vector3(s[0] - o[0], 0, -(s[1] - o[1]))).setPosition(o[0], 0, -o[1]); root.matrixAutoUpdate = false; root.updateMatrixWorld(true); }
  scene.add(root);
  const inv = root.matrixWorld.clone().invert(), sunL = new THREE.Vector3(...sunLocal([sunDir.x, sunDir.y, sunDir.z]));
  const blank = (d) => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; void d; return t; };
  const U = { uGI: { value: null }, uG0: { value: new THREE.Vector3(...GRID.lo) }, uG1: { value: new THREE.Vector3(...GRID.n).multiplyScalar(GRID.step) }, uGS: { value: GI_SCALE }, uAmb: { value: 5 }, uPane: { value: blank() }, uDepth: { value: blank() }, uSunM: { value: new THREE.Matrix4() }, uSunL: { value: sunL }, uSunW: { value: sunDir.clone().normalize() }, uSunC: { value: new THREE.Vector3(...SUN) }, uWho: { value: new THREE.Vector3(1e4, 1e4, 0) }, uPx: { value: new THREE.Vector2() },
    uPaint: { value: null }, uAng: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uRoom: { value: null }, uRoomOn: { value: 0 }, uToL: { value: new THREE.Matrix3().setFromMatrix4(inv) }, uTime: { value: 0 }, uCam: { value: new THREE.Matrix4() }, uInv: { value: inv }, uOut: { value: root.matrixWorld.clone() }, uHaze: { value: 0.0042 }, uRes: { value: 1080 } };
  const doors = { open: 0, want: 0, leaves: [] }, stats = {};
  let state = 0, beams = null, dust = null;

  async function raise() {
    state = 1; const t0 = performance.now(), tl = new THREE.TextureLoader(), dir = DIR + (lite ? '512/' : '');
    const tex = (n) => new Promise((ok, no) => tl.load(dir + n, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); ok(t); }, undefined, no));
    const [atlas, glass, paint, gi] = await Promise.all([fetch(DIR + 'atlas.json').then((r) => r.json()), tex('glass.webp'), tex('paint.webp'), giVolume(DIR + 'gi.webp')]);
    U.uGI.value = gi; U.uPaint.value = paint; U.uAng.value[0].fromArray(atlas.ang0); U.uAng.value[1].fromArray(atlas.ang1);
    const m = await buildModel(atlas, { lite: lite || quality === 'low', tick: pause }); await pause();
    const S = solid(U, {}), I = solid(U, { grain: 1 }), D = solid(U, { side: THREE.DoubleSide, grain: 1 }), casters = [];
    const add = (o, cast) => { o.matrixAutoUpdate = false; o.castShadow = o.receiveShadow = false; root.add(o); if (cast) casters.push(o); return o; };
    const many = (geo, mat, list, extra) => { const q = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((x, i) => q.setMatrixAt(i, x)); if (extra) geo.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(extra), 1)); q.computeBoundingSphere(); return q; };
    const body = add(new THREE.Mesh(m.solid, S), true); body.frustumCulled = false; add(new THREE.Mesh(m.chains, I));
    for (const q of m.inst) add(many(q.geo, I, q.m), q.name !== 'lamp'); for (const q of m.statues) add(many(q.geo, D, q.m), true);
    const panes = add(new THREE.Mesh(m.glass, glassMat(U, glass))); panes.frustumCulled = false;
    add(many(m.lampGlow.geo, glowMat(U, 0), m.lampGlow.m, m.lampGlow.m.map((_, i) => i * 0.137 % 1)));
    { const g = lathe([[0, 0.002], [0.02, 0], [0.03, 0.012], [0.034, 0.045], [0.031, 0.072]], 10); add(many(g, glowMat(U, 1), m.cups.map(([x, y, z]) => at(x, y, z)), m.cups.map((c) => c[3]))); const f = new THREE.PlaneGeometry(1, 1); f.translate(0, 0.32, 0); const fl = add(many(f, glowMat(U, 2), m.flames.map(([x, y, z]) => at(x, y - 0.02, z)), m.flames.map((_, i) => i * 0.618 % 1))); fl.renderOrder = 19; }
    // the inside faces of the main doors
    for (const s of [-1, 1]) { const b = new Mesher(), w = new Wall([s > 0 ? 0 : -1.5, 0], [s > 0 ? 1.5 : 0, 0]); b.add(box(1.5, 4.03, 0.06), M.dark, at(s * 0.75, FLOOR + 2.02, 0)); for (const q of [0, 1]) for (const z of [-1, 1]) { const h = new Wall(z > 0 ? [w.A[0], 0] : [w.B[0], 0], z > 0 ? [w.B[0], 0] : [w.A[0], 0]); b.add(h.sweepArch(0.39 + q * 0.72, 0.27, FLOOR + 3.1, 0.42, [[-0.03, -0.03], [-0.02, 0.03], [0.02, 0.03], [0.04, -0.03]], 0.035, FLOOR + 1.35, 6), M.oak); b.add(h.panel(FLOOR + 0.35, FLOOR + 1.1), { ...M.oak, r: 0.5 }, at(0, 0, z * 0.034)); } b.add(box(0.05, 0.5, 0.12), M.iron, at(s * 0.12, FLOOR + 1.25, 0)); const g = b.geometry(); g.translate(-s * 1.5, 0, 0); const p = new THREE.Mesh(g, S); p.position.set(s * 1.5, 0, 47.62); root.add(p); doors.leaves.push({ o: p, s }); }
    beams = makeBeams(U, lite ? 9 : quality === 'ultra' ? 44 : quality === 'high' ? 26 : 12); add(beams); if (!lite) { dust = makeDust(U, quality === 'ultra' ? 2600 : 1200); add(dust); }
    await pause(); shootSun(renderer, casters, m.glass, glass, sunL, U, lite ? 1024 : quality === 'ultra' ? 2560 : 2048);
    if (!lite) await pause(), snapshot();
    stats.ms = Math.round(performance.now() - t0); stats.tris = Math.round(root.children.reduce((s, o) => s + (o.geometry?.index ? o.geometry.index.count / 3 * (o.count || 1) : 0), 0)); stats.draws = root.children.length; state = 2;
  }
  function snapshot() { // one picture of the nave for polished stone, brass and gilding to reflect
    const rt = new THREE.WebGLCubeRenderTarget(quality === 'ultra' ? 256 : 128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(0.2, 90, rt); root.add(cam); cam.position.set(0, 4.2, 25); cam.updateMatrixWorld(true);
    const hid = scene.children.filter((o) => o !== root && !o.isLight && o.visible), vis = root.visible, sh = renderer.shadowMap.autoUpdate, bg = scene.background, fog = scene.fog; for (const o of hid) o.visible = false; root.visible = true; beams.visible = false; if (dust) dust.visible = false; scene.background = null; scene.fog = null; renderer.shadowMap.autoUpdate = false;
    try { cam.update(renderer, scene); U.uRoom.value = rt.texture; U.uRoomOn.value = 1; } finally { for (const o of hid) o.visible = true; root.visible = vis; beams.visible = true; if (dust) dust.visible = true; scene.background = bg; scene.fog = fog; renderer.shadowMap.autoUpdate = sh; root.remove(cam); }
  }
  async function giVolume(url) { // slices of the light bake, laid out on one sheet
    const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; }), [nx, ny, nz] = GRID.n, W = nx * 6, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
    const d = new Uint8Array(W * ny * nz * 4), cols = im.width / W; for (let z = 0; z < nz; z++) d.set(g.getImageData((z % cols) * W, Math.floor(z / cols) * ny, W, ny).data, z * W * ny * 4);
    const t = new THREE.Data3DTexture(d, W, ny, nz); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
  }

  // --- the exterior model's portal: cut its closed doors out, hang the same leaves on hinges
  const cutDone = new WeakSet(), shells = []; let gqRoot = null;
  function portal() {
    gqRoot = gqRoot || scene.getObjectByName('godquad'); if (!gqRoot) return;
    for (const g of gqRoot.children) {
      if (!g.isGroup || cutDone.has(g) || !g.children.length) continue; cutDone.add(g);
      const b = new THREE.Box3(); for (const m of g.children) if (m.geometry?.boundingBox) b.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld)); const c = b.getCenter(new THREE.Vector3()).applyMatrix4(inv);
      if (b.isEmpty() || Math.abs(c.x) > 4 || Math.abs(c.z - 12) > 14 || b.max.y < 40) continue; shells.push(g); for (const m of g.children.slice()) cut(g, m);
    }
    for (let i = shells.length; i--;) if (!shells[i].parent) { const g = shells.splice(i, 1)[0]; doors.leaves = doors.leaves.filter((l) => l.g !== g); }
  }
  const LO = [-1.53, 0.93, 40.6], HI = [1.53, 4.93, 48.2];
  function cut(g, me) { // remove everything inside the doorway box; what lies on the door plane becomes two leaves
    const G = me.geometry, A = G.attributes, X = G.index, bb = G.boundingBox.clone().applyMatrix4(me.matrixWorld).applyMatrix4(inv); if ([0, 1, 2].some((k) => bb.min.getComponent(k) > HI[k] || bb.max.getComponent(k) < LO[k])) return;
    const n = A.position.count, L = new Float32Array(n * 3), v = new THREE.Vector3(), mx = inv.clone().multiply(me.matrixWorld); for (let i = 0; i < n; i++) { v.fromBufferAttribute(A.position, i).applyMatrix4(mx); L[i * 3] = v.x; L[i * 3 + 1] = v.y; L[i * 3 + 2] = v.z; }
    const names = Object.keys(A).filter((k) => k !== 'position'), read = (i) => { const o = [L[i * 3], L[i * 3 + 1], L[i * 3 + 2]]; for (const k of names) for (let c = 0; c < A[k].itemSize; c++) o.push(A[k].getComponent(i, c)); return o; }, keep = [], leaf = [[], []], ix = X.array; let hit = 0;
    for (let t = 0; t < X.count; t += 3) {
      const a = ix[t], b = ix[t + 1], c = ix[t + 2]; let out = false; for (let k = 0; k < 3 && !out; k++) { const p = L[a * 3 + k], q = L[b * 3 + k], r = L[c * 3 + k]; out = (p <= LO[k] && q <= LO[k] && r <= LO[k]) || (p >= HI[k] && q >= HI[k] && r >= HI[k]); } if (out) continue;
      let poly = [read(a), read(b), read(c)]; const parts = [], split = (k, lim, s) => { const I = [], O = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], dp = (p[k] - lim) * s, dq = (q[k] - lim) * s; (dp <= 0 ? I : O).push(p); if (dp <= 0 !== dq <= 0) { const f = dp / (dp - dq), e = p.map((x, j) => x + (q[j] - x) * f); I.push(e); O.push(e); } } if (O.length > 2) parts.push(O); poly = I; };
      for (let k = 0; k < 3 && poly.length > 2; k++) { split(k, LO[k], -1); if (poly.length > 2) split(k, HI[k], 1); } if (poly.length < 3) continue;
      hit++; ix[t + 1] = ix[t + 2] = a; for (const q of parts) for (let i = 1; i + 1 < q.length; i++) keep.push(q[0], q[i], q[i + 1]); const z = poly.reduce((s, p) => s + p[2], 0) / poly.length; if (z > 47.74) { const s = poly.reduce((q, p) => q + p[0], 0) > 0 ? 1 : 0; for (let i = 1; i + 1 < poly.length; i++) leaf[s].push(poly[0], poly[i], poly[i + 1]); }
    }
    if (!hit) return; X.needsUpdate = true;
    const mesh = (l, dx) => { const q = new THREE.BufferGeometry(), p = new Float32Array(l.length * 3); l.forEach((o, i) => { p[i * 3] = o[0] - dx; p[i * 3 + 1] = o[1]; p[i * 3 + 2] = o[2] - (dx ? 47.8 : 0); }); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); let o = 3; const r = new THREE.Matrix3().setFromMatrix4(inv); for (const k of names) { const s = A[k].itemSize, d = new Float32Array(l.length * s); l.forEach((e, i) => { for (let c = 0; c < s; c++) d[i * s + c] = e[o + c]; if (k === 'normal') { v.set(e[o], e[o + 1], e[o + 2]).applyMatrix3(r); d.set([v.x, v.y, v.z], i * 3); } }); q.setAttribute(k, new THREE.BufferAttribute(d, s)); o += s; } const w = new THREE.Mesh(q, me.material); w.castShadow = w.receiveShadow = true; return w; };
    const holder = g.userData.portal || (g.userData.portal = Object.assign(new THREE.Group(), { matrixAutoUpdate: false })); if (!holder.parent) { holder.matrix.copy(root.matrixWorld); g.add(holder); holder.updateMatrixWorld(true); }
    if (keep.length) holder.add(mesh(keep, 0)); leaf.forEach((l, i) => { if (!l.length) return; const s = i ? 1 : -1, o = mesh(l, s * 1.5); o.position.set(s * 1.5, 0, 47.8); holder.add(o); doors.leaves.push({ o, s, g }); });
  }

  // --- nothing of the campus can be seen from deep inside: leave it out of the frame, whoever switches it on or off
  const gone = [], dim = []; let deep = false, me = null; const before = scene.onBeforeRender, after = scene.onAfterRender;
  scene.onBeforeRender = function (...a) { before.apply(this, a); if (!deep || !root.visible || a[2]?.isOrthographicCamera) return; for (const o of scene.children) { if (o === root) continue; if (o.isDirectionalLight) { dim.push(o, o.intensity); o.intensity = 0; } else if (!o.isLight && o.visible && !(me && !o.isInstancedMesh && Math.abs(o.position.x - me.x) + Math.abs(o.position.z + me.y) < 0.4)) { o.visible = false; gone.push(o); } } };
  scene.onAfterRender = function (...a) { after.apply(this, a); for (const o of gone) o.visible = true; gone.length = 0; for (let i = 0; i < dim.length; i += 2) dim[i].intensity = dim[i + 1]; dim.length = 0; };

  const c = new THREE.Vector3(), p = [0, 0]; let near = 1e9;
  function update(dt, cam, player) {
    const [px, py] = uvOf(player.x, player.y); p[0] = px; p[1] = py; c.copy(cam).applyMatrix4(inv); near = Math.min(Math.hypot(c.x, Math.max(0, c.z - 44, -28 - c.z), Math.max(0, c.y - 20)), Math.hypot(px, Math.max(0, py - 44, -28 - py)));
    if (state === 0 && (ctx.stage || near < (lite ? 32 : 62))) { state = 1; raise().catch((e) => { state = 3; console.warn('basilica interior', e); }); }
    if (state !== 2) { root.visible = false; deep = false; return; }
    const pin = player.level == null && inRoom(px, py), cin = c.y < 18 && c.y > 0 && (inRoom(c.x, c.z) || (pin && Math.hypot(c.x - px, c.z - py) < 9)), front = c.z > 46 && c.z < 85 && Math.abs(c.x) < 3 + (c.z - 46) * 0.62 && c.y < 14;
    if (near < 45) portal();
    doors.want = (pin && py > 43.5) || (Math.abs(px) < 4 && Math.abs(py - 48.5) < 6) ? 1 : 0; doors.open += (doors.want - doors.open) * (1 - Math.exp(-dt * 2.6)); if (doors.want === 0 && doors.open < 0.004) doors.open = 0; for (const l of doors.leaves) l.o.rotation.y = -l.s * doors.open * 1.62;
    root.visible = ctx.stage || cin || (front && doors.open > 0); deep = !ctx.stage && cin && pin && c.z < 41 && doors.open === 0; me = player; for (const g of shells) if (cin) g.visible = false;
    if (!root.visible) return;
    U.uTime.value += dt; U.uWho.value.set(pin && !ctx.stage ? px : 1e4, py, FLOOR); U.uRes.value = renderer.getDrawingBufferSize(size).y; beams.visible = cin || !!ctx.stage; if (dust) dust.visible = beams.visible;
  }
  const size = new THREE.Vector2();
  if (ctx.stage) await raise();
  void CX; void outline; void door;
  return { update, stats, root, U, ready: () => state === 2, doors };
}
