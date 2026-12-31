// Work the GPU and the frame loop never need to do, decided in one place for every object in the scene:
//  - each shadow cascade gets only casters whose shadow can reach the slice of the view it covers, and that are big enough for its texels
//  - things smaller than a pixel are not drawn, with a coarser limit inside mirrors
//  - a mirror is only re-rendered while some of its water is actually on screen (asked with an occlusion query)
//  - objects that are standing still stop having their matrices rebuilt
// It hooks renderer.render and renderer.shadowMap.render, so builders need no changes. Opt-outs, on object.userData:
//  dynamic: moves now and then (never put to sleep) · allCascades: always a shadow caster
import * as THREE from 'three';
import { installHide, standing } from './hide.js';
import { Instances, travel, LENS, RULES } from './instances.js';

const _s = new THREE.Sphere(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _e = new THREE.Vector3(), _m = new THREE.Matrix4(), _pv = new THREE.Matrix4();

// Diameter of the largest single thing an object draws (one instance, not the whole batch), in metres. 1e9: unknown, never cull.
const sizes = new WeakMap();
function thingSize(o) {
  const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const r = g.boundingSphere.radius;
  if (!o.isInstancedMesh) return 2 * r * o.matrixWorld.getMaxScaleOnAxis();
  const a = o.instanceMatrix; let c = sizes.get(o); if (c && c.v === a.version && c.n === o.count) return c.d;
  if (c && ++c.changes > 4) return 1e9; // rebuilt by its owner as the camera moves
  let m = 0; const e = a.array; for (let i = 0, n = o.count * 16; i < n; i += 16) m = Math.max(m, e[i] ** 2 + e[i + 1] ** 2 + e[i + 2] ** 2, e[i + 4] ** 2 + e[i + 5] ** 2 + e[i + 6] ** 2, e[i + 8] ** 2 + e[i + 9] ** 2 + e[i + 10] ** 2);
  const d = 2 * r * Math.sqrt(m) * o.matrixWorld.getMaxScaleOnAxis(); if (c) Object.assign(c, { v: a.version, n: o.count, d }); else sizes.set(o, { v: a.version, n: o.count, d, changes: 0 }); return d;
}
function worldSphere(o) {
  if (o.boundingSphere !== undefined) { if (o.boundingSphere === null) o.computeBoundingSphere(); _s.copy(o.boundingSphere); } else { const g = o.geometry; if (g.boundingSphere === null) g.computeBoundingSphere(); _s.copy(g.boundingSphere); }
  return _s.applyMatrix4(o.matrixWorld);
}

export function installCulling({ renderer, scene, camera, csm, post, pixels = 1.2, mirrorPixels = 3, texels = 1.5, still = true, data = null, TER = null }) {
  const Q = new URLSearchParams(location.search); if (Q.has('nocull')) return null;
  const stats = { casters: [], small: 0, asleep: 0, mirrors: 0, mirrorsSkipped: 0 }, sm = renderer.shadowMap, renderShadows = sm.render, render = renderer.render, gl = renderer.getContext();
  Object.assign(LENS, { camera, pixels, mirrorPixels }); let fresh = true, depth = 0, on = true; const hidden = [], inst = Q.has('noinst') ? null : new Instances(scene, csm ? csm.lights.length : 0);

  // ---- one walk over the visible scene: shadow casters
  const casters = [];
  const walk = (o) => { if (!o.visible || o.userData.copy) return; if (inst?.of.has(o)) { if (o.castShadow && o.count) casters.push(o); return; } if ((o.isMesh || o.isLine || o.isPoints)) { if (o.castShadow && o.layers.mask && !(o.count === 0 && o.children.length)) casters.push(o); else if (o.children.length) for (const c of o.children) walk(c); return; } const k = o.children; for (let i = 0; i < k.length; i++) walk(k[i]); };

  // ---- shadow cascades
  // The slice of the view a cascade serves, as inward planes. A caster outside a plane whose shadow also travels away from it cannot matter.
  const planes = Array.from({ length: 6 }, () => new THREE.Plane()), root = new THREE.Group(), one = [null]; root.matrixAutoUpdate = false;
  function sides(cam) {
    const e = _pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements;
    for (let k = 0; k < 4; k++) { const j = k >> 1, s = k & 1 ? -1 : 1; planes[k].setComponents(e[3] + s * e[j], e[7] + s * e[4 + j], e[11] + s * e[8 + j], e[15] + s * e[12 + j]).normalize(); }
  }
  function sliceOf(i) {
    const far = Math.min(camera.far, csm.maxFar), b = csm.breaks, a0 = i ? b[i - 1] * far * 0.7 : 0, a1 = b[i] * far * 1.3 + 1; // cascades cross-fade, so each reaches past its own slice
    sides(camera); camera.getWorldDirection(_w); const d = _w.dot(_v.setFromMatrixPosition(camera.matrixWorld)); planes[4].normal.copy(_w); planes[4].constant = -(d + a0); planes[5].normal.copy(_w).negate(); planes[5].constant = d + a1;
  }
  // the lowest place a shadow can fall on, with a margin: no light has to be followed any further
  let floor = Infinity;
  { const box = new THREE.Box3(), low = (y, o) => { if (y < floor) { floor = y; stats.lowest = o.name || o.parent?.name || o.geometry.type; } }; scene.updateMatrixWorld(); scene.traverse((o) => { if (!o.isMesh || !o.receiveShadow || o.isSkinnedMesh || o.userData.copy || inst?.of.has(o)) return; if (o.isBatchedMesh) { if (o.boundingBox) low(box.copy(o.boundingBox).applyMatrix4(o.matrixWorld).min.y, o); return; } const g = o.geometry; if (!g.boundingBox) { if (g.isInstancedBufferGeometry) return; g.computeBoundingBox(); }
      if (!o.isInstancedMesh) { low(box.copy(g.boundingBox).applyMatrix4(o.matrixWorld).min.y, o); return; }
      const a = o.instanceMatrix.array, A = g.boundingBox.min, B = g.boundingBox.max; let y = Infinity; box.makeEmpty(); // the lowest corner of every instance, in the batch's own space
      for (let i = 0, n = o.count * 16; i < n; i += 16) { const m = a[i + 1], q = a[i + 5], r = a[i + 9]; y = Math.min(y, a[i + 13] + Math.min(m * A.x, m * B.x) + Math.min(q * A.y, q * B.y) + Math.min(r * A.z, r * B.z)); }
      if (y < Infinity && Math.abs(o.matrixWorld.elements[1]) + Math.abs(o.matrixWorld.elements[9]) < 1e-6) low(y * o.matrixWorld.elements[5] + o.matrixWorld.elements[13], o); }); floor = Number.isFinite(floor) ? floor - 2 : -Infinity; }
  function pick(i, light) {
    const list = root.children; list.length = 0; const cam = light.shadow.camera, w = cam.right - cam.left, texel = w / light.shadow.mapSize.x, min = texel * texels, L = csm.lightDirection, eye = _e.setFromMatrixPosition(camera.matrixWorld);
    const slack = light.shadow.autoUpdate ? 0.01 : 0.05, pad = 1.5 + texel * 3 + (light.shadow.autoUpdate ? 0 : w * 0.015); // a cascade refreshed every few frames must allow for the view moving meanwhile
    sliceOf(i);
    const cast = (s) => { if (s.radius * 2 < min) return false; const r = s.radius + pad + slack * s.center.distanceTo(eye), far = travel(s.center.y + s.radius, L, floor); for (const p of planes) { const t = p.normal.dot(L); if (p.distanceToPoint(s.center) + (t > 1e-4 ? t * far : 0) < -r) return false; } return true; };
    const lit = i > 0 && hide && RULES.hide ? camera.position : null; stats.unseen ||= []; stats.unseen[i] = 0;
    next: for (const o of casters) {
      if (lit && hide.dark(o, lit)) { stats.unseen[i]++; continue; }
      const R = o.userData.ranges; if (R) { R.caster = cast; if (R.some(cast)) list.push(o); continue; } // src/ranges.js draws the parts this cascade needs
      if (o.userData.choose) { if (o.userData.choose(cast, i)) list.push(o); continue; } // picks its own instances for this cascade (the crowns of src/eztrees.js)
      if (o.userData.thing < min) continue; // a batch that says how large one of its things is (the crowd's cards)
      if (inst?.on && inst.of.has(o)) { const m = inst.cascade(i, o, planes, L, slack, eye, pad, min, floor); if (m.count) list.push(m); continue; }
      if (!o.frustumCulled || o.userData.allCascades || o.isSkinnedMesh || o.children.length) { list.push(o); continue; }
      const s = worldSphere(o); if (s.radius * 2 < min || (o.isInstancedMesh && thingSize(o) < min)) continue;
      const r = s.radius + pad + slack * s.center.distanceTo(eye); const far = travel(s.center.y + s.radius, L, floor); for (const p of planes) { const t = p.normal.dot(L); if (p.distanceToPoint(s.center) + (t > 1e-4 ? t * far : 0) < -r) continue next; }
      list.push(o);
    }
    stats.casters[i] = list.length;
  }
  sm.render = function (lights, sc, cam) {
    if (!on || sc !== scene || cam !== camera || !csm || (sm.autoUpdate === false && !sm.needsUpdate)) return renderShadows.call(sm, lights, sc, cam);
    if (!fresh) return; fresh = false; // occlusion passes render the scene again: the maps are already done
    let due = false; for (const l of lights) due = due || l.shadow.autoUpdate || l.shadow.needsUpdate; if (!due) return;
    for (const [o, m] of away) o.layers.mask = m; // out of sight, but their shadows are not
    casters.length = 0; walk(scene);
    for (const l of lights) {
      if (!l.shadow.autoUpdate && !l.shadow.needsUpdate) continue;
      const i = csm.lights.indexOf(l); one[0] = l; if (i < 0) { renderShadows.call(sm, one, sc, cam); continue; }
      pick(i, l); renderShadows.call(sm, one, root, cam);
    }
    root.children.length = 0; for (const [o] of away) o.layers.mask = 0;
  };

  // ---- sub-pixel things
  // Many tiny things close together (litter, ivy) still colour the ground between them, so a batch may only go when it covers next to nothing.
  // They are rarely spread evenly (the Grotto's candles stand on racks), so the share is small; and what glows shows far below a pixel.
  const glows = (m) => m.isMeshBasicMaterial || (m.emissive && m.emissiveIntensity * Math.max(m.emissive.r, m.emissive.g, m.emissive.b) > 0.05);
  const sparse = (o, size) => !o.isInstancedMesh || o.count * size * size < 0.002 * 3.1 * _s.radius * _s.radius;
  // thin: something flat on the ground, that many metres high from the side. A mirror looks up at it from below the water and sees only that edge.
  const tiny = (o, s, k, lim, mirror) => { if (!o.isInstancedMesh) return k * (mirror && o.userData.thin ? Math.min(o.userData.thin, s.radius * 2) : s.radius * 2) < lim; const t = thingSize(o); return k * t < lim && sparse(o, t); };
  // userData.sight, on an object or a whole group: { mirror: false (never worth drawing in the water), hidden: (x, y, z) => something solid stands before it, seen from there,
  // level: (x, y, z) => this form is not the one for that distance }. Shadows are not affected.
  const pixelsAt = (cam) => cam.projectionMatrix.elements[5] * ((cam === camera && (LENS.tall || renderer.domElement.height)) /* the screen's lines, however many are worked out: no level changes with the sharpness */ || (renderer.getRenderTarget()?.height ?? renderer.domElement.height)) / 2; // of a metre, a metre away
  const away = []; let inWater = false;
  const vanish = (o, main) => { if (!o.visible) return; if (o.layers.mask) { const e = [o, o.layers.mask]; hidden.push(e); if (main) away.push(e); o.layers.mask = 0; } for (const c of o.children) vanish(c, main); };
  let hide = null; if (data && TER && !Q.has('nohide')) installHide({ renderer, scene, data, TER, things: standing(scene), sun: csm?.lightDirection }).then((h) => { hide = h; stats.asked = h.count; }).catch((e) => console.error('hide', e));
  function hideSmall(cam, limit) {
    const main = cam === camera && hide && RULES.hide; if (cam === camera) away.length = 0;
    const n0 = hidden.length, k = pixelsAt(cam), ex = cam.matrixWorld.elements[12], ey = cam.matrixWorld.elements[13], ez = cam.matrixWorld.elements[14];
    const go = (o) => {
      if (!o.visible) return; const S = o.userData.sight; if (S?.level?.(ex, ey, ez)) { vanish(o, false); return; } if (S && RULES.sight && ((inWater && S.mirror === false) || S.hidden?.(ex, ey, ez))) { vanish(o, cam === camera); return; }
      if (main && o.layers.mask && hide.out(o, cam.position)) { const e = [o, o.layers.mask]; hidden.push(e); away.push(e); o.layers.mask = 0; stats.behind++; }
      if (o.isMesh && o.frustumCulled && o.layers.mask && !o.isSkinnedMesh) { const s = worldSphere(o), c = s.center, d = Math.sqrt((c.x - ex) ** 2 + (c.y - ey) ** 2 + (c.z - ez) ** 2) - s.radius; if (d > 40 && tiny(o, s, k, limit * d, cam !== camera) && ![].concat(o.material).some(glows)) { hidden.push([o, o.layers.mask]); o.layers.mask = 0; } }
      const q = o.children; for (let i = 0; i < q.length; i++) go(q[i]);
    };
    if (main) stats.behind = 0; go(scene); stats.small = hidden.length - n0; return n0;
  }
  const show = (n0) => { while (hidden.length > n0) { const [o, m] = hidden.pop(); o.layers.mask = m; } };

  renderer.render = function (sc, cam) {
    if (!on || sc !== scene || !cam.isPerspectiveCamera) return render.call(renderer, sc, cam);
    const again = depth > 0 || (cam === camera && !fresh), auto = scene.matrixWorldAutoUpdate; if (again) scene.matrixWorldAutoUpdate = false; // nothing has moved since the first render of this frame
    else if (auto) { scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false; }
    if (cam.parent === null) cam.updateMatrixWorld();
    if (cam === camera) LENS.k = pixelsAt(cam);
    const n0 = hideSmall(cam, cam === camera ? pixels : mirrorPixels); depth++;
    const go = () => render.call(renderer, sc, cam), mine = inst?.on && cam === camera && !inst.shown.length;
    try { if (mine) { sides(cam); inst.view(planes); } return inst && cam !== camera && inst.shown.length ? (sides(cam), inst.aside(go, planes, _e.setFromMatrixPosition(cam.matrixWorld), pixelsAt(cam))) : go(); } finally { if (mine) inst.restore(); depth--; show(n0); scene.matrixWorldAutoUpdate = auto; }
  };

  // ---- mirrors: the water is drawn after everything else that is solid, inside an occlusion query. No pixels last time: keep the old picture.
  const mirrors = [];
  // looking elsewhere asks for the picture at once, unless buildings or the ground stand before every part of the water: then the query alone decides
  function dry(M) {
    if (!hide || !RULES.hide) return false; if (!M.parts) { const g = M.o.geometry, b = g.boundingBox || (g.computeBoundingBox(), g.boundingBox); if (!b || b.isEmpty()) { M.parts = []; return false; } const B = b.clone().applyMatrix4(M.o.matrixWorld), w = B.max.x - B.min.x, d = B.max.z - B.min.z, n = Math.ceil(w / 28), m = Math.ceil(d / 28); M.parts = []; if (n * m <= 400) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) M.parts.push(hide.H.spot(B.min.x + (i + 0.5) * w / n, -(B.min.z + (j + 0.5) * d / m), B.min.y, Math.hypot(w / n, d / m) / 2, B.max.y)); }
    const p = camera.position; return M.parts.length > 0 && M.parts.every((s) => hide.H.hidden(s, p.x, -p.z, p.y));
  }
  scene.traverse((o) => {
    if (!o.isMesh || !o.material.uniforms || !o.material.uniforms.mirrorSampler || o.onBeforeRender === THREE.Object3D.prototype.onBeforeRender) return;
    const M = { o, seen: true, q: null, wait: false, idle: 0 }, reflect = o.onBeforeRender, after = o.onAfterRender; mirrors.push(M); if (!o.material.transparent) o.renderOrder = Math.max(o.renderOrder, 1);
    o.onBeforeRender = function (r, s, c, ...rest) {
      if (!on) { reflect.call(o, r, s, c, ...rest); return; }
      if (c !== camera) { if (depth < 2) { const w = inWater; inWater = true; try { reflect.call(o, r, s, c, ...rest); } finally { inWater = w; } } return; } // an environment capture may look into it, another mirror may not
      if (M.wait && gl.getQueryParameter(M.q, gl.QUERY_RESULT_AVAILABLE)) { M.seen = gl.getQueryParameter(M.q, gl.QUERY_RESULT) > 0; M.wait = false; }
      if (M.seen && RULES.turns && csm?.frame % 2 === 0 && M.kept && M.at.distanceToSquared(c.position) < 0.25 && M.look.dot(_w.set(0, 0, -1).applyQuaternion(c.quaternion)) > 0.99) stats.mirrorsHeld++; // the picture of the frame before, put where it belongs by its own matrix
      else if (M.seen) { stats.mirrors++; M.kept = true; (M.at ||= new THREE.Vector3()).copy(c.position); (M.look ||= new THREE.Vector3()).set(0, 0, -1).applyQuaternion(c.quaternion); inWater = true; try { reflect.call(o, r, s, c, ...rest); } finally { inWater = false; } } else { stats.mirrorsSkipped++; M.kept = false; }
      M.open = !M.wait && !M.busy; if (M.open) { M.q = M.q || gl.createQuery(); gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, M.q); }
    };
    o.onAfterRender = function (...a) { if (M.open) { gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE); M.open = false; M.wait = true; } after.apply(o, a); };
  });
  // a jump of the camera makes the last answer worthless
  const eye = new THREE.Vector3(1e9, 0, 0), dir = new THREE.Vector3();

  // ---- sleeping matrices. Every frame a handful of objects is checked against the matrix they had; unchanged while the camera travelled: asleep.
  const pool = [], seen = new WeakMap(); let at = 0, listed = 0;
  const lively = (o) => { let y = false; o.traverse((c) => { if (c.isBone || c.isSkinnedMesh) y = true; }); return y; };
  function list() {
    pool.length = 0; const lights = new Set(csm ? csm.lights.map((l) => l.target) : []);
    const go = (o) => { if (o.isLight || o.isCamera || lights.has(o) || o.userData.dynamic) return; if ((o.isSkinnedMesh || o.isGroup) && lively(o) && (o.isSkinnedMesh || o.parent !== scene || o.children.length < 30)) return; pool.push(o); for (const c of o.children) go(c); };
    go(scene); listed = 0;
  }
  function audit(n) {
    if (++listed > 600 || !pool.length) { list(); at = 0; }
    const e = camera.position;
    for (let k = Math.min(n, pool.length); k--;) {
      const o = pool[at = (at + 1) % pool.length]; let r = seen.get(o); if (!r) { if (!o.matrixAutoUpdate) continue; seen.set(o, r = { n: 0, x: e.x, z: e.z, own: false }); }
      if (!o.matrixAutoUpdate && !r.own) continue; // its builder looks after it
      _m.compose(o.position, o.quaternion, o.scale); const same = _m.elements.every((v, i) => Math.abs(v - o.matrix.elements[i]) < 1e-6);
      if (!same) { r.n = 0; if (r.own) { r.own = false; o.matrixAutoUpdate = true; stats.asleep--; r.n = -6; } continue; }
      if (r.own || Math.abs(r.x - e.x) + Math.abs(r.z - e.z) < 4) continue; r.x = e.x; r.z = e.z;
      if (++r.n >= 2) { r.own = true; o.matrixAutoUpdate = false; stats.asleep++; }
    }
  }

  // once per frame, before the picture is composed
  const compose = post.composer.render.bind(post.composer);
  post.composer.render = (dt) => {
    fresh = true; stats.mirrors = stats.mirrorsSkipped = stats.mirrorsHeld = 0;
    camera.getWorldDirection(_w); if (eye.distanceToSquared(camera.position) > 9 || _w.dot(dir) < 0.97) for (const M of mirrors) { M.seen = !dry(M); M.wait = false; } /* an answer still under way belongs to the old view too */ eye.copy(camera.position); dir.copy(_w);
    if (hide && RULES.hide) hide.look(camera.position); scene.userData.fused?.check(40); if (still) audit(64);
    compose(dt); fresh = true;
  };
  // Transparent decals and glass never needed their own two extra scene renders to be kept out of the occlusion: they lie on what is shaded
  if (post.ao && !Q.has('aotrans')) { post.ao.autoDetectTransparency = false; post.ao.configuration.transparencyAware = false; }
  return { stats, mirrors, dry, list, inst, floor, rules: RULES, lens: LENS, get hide() { return hide; }, set pixels(v) { pixels = LENS.pixels = v; }, set on(v) { on = v; fresh = true; for (const M of mirrors) M.seen = true; }, get on() { return on; } }; // off: for comparisons
}
