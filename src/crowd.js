// Crowd renderer. Everyone is GPU-skinned from baked bone matrices in instanced draws, one per avatar and detail level, so the number of
// people never changes the number of draw calls. Levels cross-fade with a dither; the closest (most detailed) ones are capped.
import { SURF } from './surface.js';
import { attend } from './extras/facegen/attend.js';
import * as THREE from 'three';
import { TER } from './terrain.js';
import { plainRow, ROWS, ACC } from './extras/clothing/outfits.js';
import { specsOf } from './crowd/glasses.js';
import { ACTS, FAR_ONLY, hatFor, PROP, SEAT, SYNC, clipFor } from './crowd/acts.js';
import { gaze, notice } from './crowd/gaze.js';

export { ACTS };
export function makeCrowd(kit, people, scene, { lod = [11, 30, 85], cap = [16, 80], far = 800, farMax = 4000, farShadow = true, lod0 = true, masses = null } = {}) {
  const names = Object.keys(kit.avatars); if (!names.length) return null;
  const adults = names.filter((n) => !kit.avatars[n].child && !/Security/.test(n)), kids = names.filter((n) => kit.avatars[n].child), guards = names.filter((n) => /Security/.test(n));
  let seed = 99; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, W = kit.wardrobe, staff = plainRow(W, ROWS - 1); W.tex.needsUpdate = true;

  // ---- casting
  // nobody meets a double: the same face, or one of a look-alike pair, at least 20 m apart where people start and never within a party
  const ALIKE = { Male_Adult_14: 'Male_Adult_13', Wood_Male_01: 'Male_Adult_17', Security_Male_01: 'Male_Adult_03' }, BALD = /Male_Adult_1[34]$/, faceOf = (n) => ALIKE[n] || n, cells = new Map(), cell = (x, y) => Math.floor(x / 20) + ',' + Math.floor(y / 20), party = new Map();
  const double = (P, n) => { const f = faceOf(n), L = P.w?.lead || P; if (party.get(L)?.has(f)) return true; for (let i = -20; i <= 20; i += 20) for (let j = -20; j <= 20; j += 20) for (const [x, y, g] of cells.get(cell(P.x + i, P.y + j)) || []) if (g === f && Math.hypot(x - P.x, y - P.y) < 20) return true; return false; };
  const remember = (P, n) => { const f = faceOf(n), L = P.w?.lead || P, c = cell(P.x, P.y); if (!party.has(L)) party.set(L, new Set()); party.get(L).add(f); if (!cells.has(c)) cells.set(c, []); cells.get(c).push([P.x, P.y, f]); };
  for (const P of people) {
    const pool = P.role === 'child' && kids.length ? kids : P.role === 'guard' && guards.length ? guards : P.sex ? adults.filter((n) => kit.avatars[n].sex === P.sex) : adults;
    let n = pool[(rnd() * pool.length) | 0]; for (let k = 0; k < 12 && (double(P, n) || ((P.set || P.close) && FAR_ONLY.test(n)) || (BALD.test(n) && rnd() < 0.5) || (/Male_Adult_04$/.test(n) && rnd() < 0.65)); k++) n = pool[(rnd() * pool.length) | 0]; remember(P, n);
    const A = kit.avatars[n]; P.av = A; P.role ||= '';
    P.s ||= P.sync != null ? 1 : A.child ? (rnd() < 0.5 ? 0.78 + rnd() * 0.08 : 1.0 + rnd() * 0.12) : 0.955 + rnd() * 0.1; P.wide = 0.95 + rnd() ** 2 * 0.17; if (P.seat) P.up = Math.max(0, P.seat - SEAT * P.s);
    if (P.w) P.speed = P.w.speed; const u = rnd(); let C = A.anim.clips[clipFor(A.anim.clips, P.act, P.speed, P.s, u)];
    P.look = P.look ?? (P.role === 'guard' ? staff : W.outfit(n, { act: P.act, child: A.child })); if (W.data[(P.look * 8 + 7) * 4 + 3] & ACC.backpack) C = A.anim.clips[clipFor(A.anim.clips, P.act, P.speed, P.s, u, true)]; // a hand on the strap only where there is one
    P.rate = C.fps * (P.speed && C.speed ? P.speed / (C.speed * P.s) : SYNC.has(P.act) ? 1 : 0.92 + rnd() * 0.16); P.row = C.row; P.frames = C.frames; P.phase = (P.sync ?? rnd()) * C.frames; P.clip = C;
    const guard = P.role === 'guard', r = rnd() * (BALD.test(n) ? 0.6 : 1);
    P.hat = guard ? 0 : hatFor(A, r); P.prop = PROP[P.act] || 0;
    P.tone = 0.84 + rnd() * 0.24; P.face = P.face ?? (guard ? 0 : kit.gen?.pick(n, P.x * 3.1 + P.y * 7.7) ?? 0); P.specs = P.specs ?? specsOf(A, P.look, Math.round((P.tone - 0.84) * 1062.5)); if (P.face) P.tone = 0.93 + (P.tone - 0.84) * 0.45; P.lod = -1; P.old = -1; P.fade = 1;
  }

  { const at = new Map(), k = (x, y) => Math.floor(x / 4) + ',' + Math.floor(y / 4); for (const P of people) { P.eye = P.s * (P.av.child ? 1.1 : 1.62); const c = k(P.x, P.y); if (!at.has(c)) at.set(c, []); at.get(c).push(P); }
    for (const P of people) { const l = []; for (let i = -4; i < 5; i += 4) for (let j = -4; j < 5; j += 4) l.push(...(at.get(k(P.x + i, P.y + j)) || [])); P.gaze = gaze(P, l.filter((o) => o !== P && !o.w === !P.w), rnd()); } }

  // ---- buffers: capacity follows how many people wear each avatar
  const wearing = new Map(); if (masses) for (const A of Object.values(kit.avatars)) wearing.set(A, Math.ceil(masses.level.most / names.length * 4)); for (const P of people) wearing.set(P.av, (wearing.get(P.av) || 0) + 1);
  const all = []; const sets = new Map();
  for (const [A, n] of wearing) {
    const L = A.lods.map((ix, l) => {
      const size = Math.min(n, l === 0 ? cap[0] + 6 : l === 1 ? cap[1] : l === 2 ? 420 : farMax), g = new THREE.InstancedBufferGeometry(); for (const k in A.attrs) g.setAttribute(k, A.attrs[k]); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.1); // the points lie z up until they are posed: measured from them it was at foot level and a metre in front, and src/instances.js left out whoever stood close enough for their feet to be below the picture
      const mk = (T, k, norm) => { const a = new THREE.InstancedBufferAttribute(new T(size * 4), 4, norm); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
      const b = { size, n: 0, iA: mk(Float32Array, 'iA'), iB: mk(Float32Array, 'iB'), iC: mk(Float32Array, 'iC'), iD: mk(Float32Array, 'iD'), iLook: mk(Uint8Array, 'iLook', false) }, low = l > 1;
      const m = b.m = new THREE.InstancedMesh(g, low ? A.far : A.near, size); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial = low ? A.depthFar : A.depth; m.castShadow = l < 3 || farShadow || !!masses?.level.shadow; m.receiveShadow = l < 3; m.frustumCulled = false; m.count = 0; m.visible = false; m.matrixAutoUpdate = false; m.userData.instances = { mirrorFar: 60 }; scene.add(m); all.push(b); return b;
    }); sets.set(A, L); L.forEach((b, l) => Object.assign(b.m.userData.instances, { shadowIndex: L[l === 2 ? 2 : L.length - 1].m.geometry.index, farIndex: L[L.length - 1].m.geometry.index, ...(lod0 && l < 2 ? { closed: L[l + 1].m.geometry.index } : {}) })); // src/instances.js: distant cascades. The shadows of level 2 are seen in the second one (44-230 m); the levels before it stay within the first
  }
  // soft contact shade under feet (the sun shadow alone leaves people floating in open shade)
  const blobN = 220, blob = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 v; void main() { v = uv * 2.0 - 1.0; vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: '#include <common>\n#include <logdepthbuf_pars_fragment>\nvarying vec2 v; void main() {\n#include <logdepthbuf_fragment>\n float d = 1.0 - smoothstep(0.0, 1.0, length(v)); gl_FragColor = vec4(0.0, 0.0, 0.0, d * d * 0.55); }' }), blobN); blob.frustumCulled = false; blob.renderOrder = 2; blob.count = 0; scene.add(blob);

  for (const o of [blob, ...all.map((b) => b.m)]) o.userData.crowd = true; // a hall that hides the campus keeps its people
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const place = (P) => m4.compose(p3.set(P.x, P.gy + (P.up || 0), -P.y), q.setFromAxisAngle(up, P.h), s3.set(P.s * P.wide, P.s, P.s * P.wide));
  const under = (P) => { s3.set(0.95 * P.s, 1, 0.8 * P.s); blob.setMatrixAt(P.spot, m4.compose(p3.set(P.x, P.gy + 0.012, -P.y), q.setFromAxisAngle(up, P.h), s3)); };
  let T = 1e9, R2 = far * far; const near = [], vis = [], moving = [], fading = [];
  const next = (P, a, o) => { a[o] = P.nx.row; a[o + 1] = -(P.nx.frames + Math.min(0.999, P.mix)); a[o + 2] = P.nx.rate; a[o + 3] = P.nx.phase; }; // the clip that is coming and how far it has come
  function put(P, l, fade) {
    const b = sets.get(P.av)[l]; if (b.n >= b.size) return null; const i = b.n++; place(P).toArray(b.m.instanceMatrix.array, i * 16);
    let a = b.iA.array, o = i * 4; a[o] = P.row; a[o + 1] = P.frames; a[o + 2] = P.rate; a[o + 3] = P.phase; a = b.iB.array; a[o] = P.hat; a[o + 1] = P.prop; a[o + 2] = fade; a[o + 3] = P.tone; a = b.iC.array; for (let j = 0; j < 4; j++) a[o + j] = P.gaze ? P.gaze[j] : 0;
    if (P.nx) next(P, b.iD.array, o); else if (P.i != null && masses) masses.join(P, b.iD.array, o); else b.iD.array.fill(0, o, o + 4); a = b.iLook.array; a[o] = P.look & 255; a[o + 1] = P.look >> 8; a[o + 2] = P.face & 255; a[o + 3] = (P.face >> 8) & 3 | (P.specs || 0) << 2 | (P.att || 0) << 4; return [b, i];
  }
  let ox = 1e9, oy = 0; const guest = { x: null, y: 0, t: 0, k: 0 };
  function rebuild(cx, cy, high = 0) {
    const cut = Math.hypot(cx - ox, cy - oy) > 12; ox = cx; oy = cy; // a jump (spawn, map) needs no cross-fade
    near.length = vis.length = moving.length = fading.length = 0;
    for (const l of masses ? [people, masses.near(cx, cy, high)] : [people]) for (const P of l) { const dx = P.x - cx, dy = P.y - cy; P.d2 = dx * dx + dy * dy; if (P.d2 < R2) vis.push(P); else P.lod = -1; if (P.d2 < lod[1] * lod[1] * 1.3) near.push(P); }
    if (vis.length > farMax) R2 *= 0.9; else if (vis.length < farMax * 0.8 && R2 < far * far) R2 *= 1.08;
    near.sort((a, b) => a.d2 - b.d2); near.forEach((P, i) => { P.rank = i; }); attend(near);
    for (const b of all) b.n = 0;
    let bn = 0;
    for (const P of vis) {
      const d = Math.sqrt(P.d2), h = (l) => lod[l] * (P.lod >= 0 && P.lod <= l ? 1.08 : 1); let l = d < h(0) ? 0 : d < h(1) ? 1 : d < h(2) ? 2 : 3;
      if (l === 0 && (!lod0 || P.rank >= cap[0])) l = 1; if (l === 1 && P.rank >= cap[0] + cap[1]) l = 2;
      if (l !== P.lod) { P.old = P.lod; P.lod = l; P.fade = P.old < 0 || cut ? 1 : 0; }
      P.gy = P.z ?? SURF.at(P.x, P.y); if (cut) P.fade = 1; P.slot = put(P, l, P.fade >= 1 ? 1 : Math.max(0.001, P.fade)); P.slot2 = P.fade < 1 && P.old >= 0 ? put(P, P.old, -Math.max(0.001, P.fade)) : null;
      if (P.w && P.slot) moving.push(P); if (P.fade < 1) fading.push(P);
      P.spot = d < 45 && bn < blobN && !P.up ? bn++ : -1; if (P.spot >= 0) under(P);
    }
    for (const b of all) { b.m.count = b.n; b.m.visible = b.n > 0; if (!b.n) continue; for (const a of [b.m.instanceMatrix, b.iA, b.iB, b.iC, b.iD, b.iLook]) { a.clearUpdateRanges(); a.addUpdateRange(0, b.n * a.itemSize); a.needsUpdate = true; } }
    blob.count = bn; blob.instanceMatrix.needsUpdate = true;
  }
  function update(dt, cam, me) {
    kit.uT.value = (kit.uT.value + dt) % 7200; T += dt; masses?.step(dt, cam.x, -cam.z, me, (!me || me.level == null) && Math.abs(cam.y - TER.h(cam.x, -cam.z) - 1.2) < 1.5 ? [cam.x, -cam.z] : null); if (me && kit.uGuest) { const g = notice(guest, me, dt, me.level == null && Math.hypot(cam.x - me.x, cam.z + me.y) < 9); kit.uGuest.value.set(g.x, -g.y, g.t, g.k); }
    if (T > 0.25 || Math.hypot(cam.x - ox, cam.z + oy) > 12) { T = 0; rebuild(cam.x, -cam.z, masses ? Math.max(0, cam.y - TER.h(cam.x, -cam.z) - 2) : 0); return; }
    let soft = false; for (const P of moving) { if (P.retimed) { P.retimed = false; for (const s of [P.slot, P.slot2]) if (s) { const a = s[0].iA; a.array[s[1] * 4 + 2] = P.rate; a.array[s[1] * 4 + 3] = P.phase; a.needsUpdate = true; } } if (P.lod < 3) P.gy = P.z ?? SURF.at(P.x, P.y); if (P.spot >= 0) { under(P); soft = true; } /* the shade underfoot walks along */ place(P); for (const s of [P.slot, P.slot2]) if (s) { m4.toArray(s[0].m.instanceMatrix.array, s[1] * 16); s[0].dirty = true; } }
    if (masses) for (const P of masses.stir) { // those who do something else now, look elsewhere or are on their way: src/crowd/life.js
      if (P.lod < 0 || !P.slot) continue; if (P.w && !moving.includes(P)) moving.push(P); const go = P.free || P.turned || P.w; P.turned = false; if (go) { P.gy = P.z ?? P.gy; if (P.spot >= 0) { under(P); soft = true; } place(P); }
      for (const s of [P.slot, P.slot2]) if (s) { const [b, i] = s, o = i * 4, a = b.iA.array; if (go) { m4.toArray(b.m.instanceMatrix.array, i * 16); b.dirty = true; } a[o] = P.row; a[o + 1] = P.frames; a[o + 2] = P.rate; a[o + 3] = P.phase; if (P.nx) next(P, b.iD.array, o); else masses.join(P, b.iD.array, o); if (P.gaze) for (let j = 0; j < 4; j++) b.iC.array[o + j] = P.gaze[j]; b.iA.needsUpdate = b.iC.needsUpdate = b.iD.needsUpdate = true; } }
    if (soft) blob.instanceMatrix.needsUpdate = true;
    for (let i = fading.length; i--;) { const P = fading[i]; P.fade = Math.min(1, P.fade + dt / 0.3); if (P.slot) { P.slot[0].iB.array[P.slot[1] * 4 + 2] = Math.max(0.001, P.fade); P.slot[0].dirtyB = true; } if (P.slot2) { P.slot2[0].iB.array[P.slot2[1] * 4 + 2] = -Math.max(0.001, P.fade); P.slot2[0].dirtyB = true; } if (P.fade >= 1) fading.splice(i, 1); }
    for (const b of all) { if (b.dirty) { b.dirty = false; b.m.instanceMatrix.needsUpdate = true; } if (b.dirtyB) { b.dirtyB = false; b.iB.needsUpdate = true; } }
  }
  // speed of somebody the engine walks (0 = standing): changes clip or pace without a jump in the stride
  function gait(P, v) {
    const c = P.av.anim.clips, C = v ? P.clip : (P.stand ||= c[ACTS.idle[P.phase & 1]] || P.clip), t = kit.uT.value, f = (((t * P.rate + P.phase) / P.frames) % 1 + 1) % 1;
    P.rate = C.fps * (v && C.speed ? v / (C.speed * P.s) : 1); P.row = C.row; P.frames = C.frames; P.phase = (((f * C.frames - t * P.rate) % C.frames) + C.frames) % C.frames;
    for (const s of [P.slot, P.slot2]) if (s && P.lod >= 0) { const a = s[0].iA, o = s[1] * 4; a.array[o] = P.row; a.array[o + 1] = P.frames; a.array[o + 2] = P.rate; a.array[o + 3] = P.phase; a.needsUpdate = true; }
  }
  const counts = () => { const c = [0, 0, 0, 0]; for (const L of sets.values()) L.forEach((b, i) => { c[i] += b.n; }); return c; };
  return { update, gait, counts, blob, draws: () => all.filter((b) => b.n).length };
}
