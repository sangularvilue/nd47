// Crowd renderer. Everyone is GPU-skinned from baked bone matrices in instanced draws, one per avatar and detail level, so the number of
// people never changes the number of draw calls. Levels cross-fade with a dither; the closest (most detailed) ones are capped.
import * as THREE from 'three';
import { TER } from './terrain.js';

export const ACTS = {
  walk: ['walk_neutral_01', 'walk_neutral_02', 'walk_neutral_03'], idle: ['idle_neutral_01', 'idle_neutral_03', 'idle_look_around_01'], talk: ['gestic_talk_relaxed_01', 'gestic_talk_neutral_01'],
  listen: ['gestic_listen_relaxed_01', 'gestic_listen_relaxed_01', 'gestic_laugh_low'], drink: ['drink_idle', 'drink_idle', 'drink_drinking'], phone: ['cell_phone_textmessage'], sit: ['sit_chair_idle_neutral_01', 'sit_chair_idle_relaxed_01'],
  cheer: ['cheer_01', 'cheer_02', 'claphands_01'], grill: ['work_table'],
};
// [colour, weight]; null keeps the garment as photographed
const TOPS = [['#1a2740', 24], ['#24344f', 9], ['#a5843c', 7], ['#c2a04c', 4], ['#264d38', 8], ['#33664a', 5], ['#cfccc2', 8], ['#7b7d80', 9], ['#3a3c40', 6], ['#573033', 2], ['#6a5e4e', 3], ['#4a5b6c', 4], [null, 30]];
const PANTS = [['#2a3444', 16], ['#46566b', 14], ['#1c1e22', 14], ['#8d7b5c', 12], ['#5b5a4b', 5], ['#4a4c50', 8], [null, 40]];
const HATS = [['#18243c', 45], ['#b0904a', 14], ['#264d38', 13], ['#d9d6cc', 8], ['#4c4e52', 10], ['#1a1b1d', 8]];
const pick = (list, r) => { const t = list.reduce((s, q) => s + q[1], 0); let v = r * t; for (const q of list) if ((v -= q[1]) <= 0) return q[0]; return list[0][0]; };

export function makeCrowd(kit, people, scene, { lod = [11, 30, 85], cap = [16, 80], far = 800, farMax = 4000, farShadow = true, lod0 = true } = {}) {
  const names = Object.keys(kit.avatars); if (!names.length) return null;
  const adults = names.filter((n) => !kit.avatars[n].child && !/Security/.test(n)), kids = names.filter((n) => kit.avatars[n].child), guards = names.filter((n) => /Security/.test(n));
  let seed = 99; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, col = new THREE.Color(), c8 = (hex) => { col.set(hex); return [col.r, col.g, col.b].map((v) => Math.round(Math.sqrt(v) * 255)); };

  // ---- casting
  const taken = new Map();
  for (const P of people) {
    const pool = P.role === 'child' && kids.length ? kids : P.role === 'guard' && guards.length ? guards : P.sex ? adults.filter((n) => kit.avatars[n].sex === P.sex) : adults;
    let n = pool[(rnd() * pool.length) | 0]; for (let k = 0; k < 6; k++) { const key = n + Math.round(P.x / 14) + ',' + Math.round(P.y / 14); if (!taken.has(key)) { taken.set(key, 1); break; } n = pool[(rnd() * pool.length) | 0]; } // no twins standing together
    const A = kit.avatars[n]; P.av = A; P.role ||= '';
    let list = (ACTS[P.act] || ACTS.idle).filter((c) => A.anim.clips[c]); if (!list.length) list = ACTS.idle.filter((c) => A.anim.clips[c]);
    const C = A.anim.clips[list[(rnd() * list.length) | 0]]; P.s ||= (A.child ? 0.86 + rnd() * 0.2 : 0.955 + rnd() * 0.1); P.wide = 0.95 + rnd() ** 2 * 0.17;
    if (P.w) P.speed = P.w.speed; P.rate = C.fps * (P.speed && C.speed ? P.speed / (C.speed * P.s) : 0.92 + rnd() * 0.16); P.row = C.row; P.frames = C.frames; P.phase = rnd() * C.frames; P.clip = C;
    const guard = P.role === 'guard', top = guard ? null : pick(TOPS, rnd()), bot = guard ? null : pick(PANTS, rnd()), r = rnd(), nohat = /_18|Delivery|Wood/.test(n) || guard;
    P.hat = nohat ? 0 : r < (A.sex === 'f' ? 0.14 : 0.36) ? 1 : r < (A.sex === 'f' ? 0.26 : 0.46) ? 2 : 0; P.prop = P.act === 'phone' ? 3 : P.act === 'drink' ? 4 : 0;
    P.dye = new Uint8Array([...(top ? c8(top) : [0, 0, 0]), top ? 255 : 0, ...(bot ? c8(bot) : [0, 0, 0]), bot ? 255 : 0, ...c8(pick(HATS, rnd())), 255]); P.tone = 0.84 + rnd() * 0.24; P.lod = -1; P.old = -1; P.fade = 1;
  }

  // ---- buffers: capacity follows how many people wear each avatar
  const wearing = new Map(); for (const P of people) wearing.set(P.av, (wearing.get(P.av) || 0) + 1);
  const all = []; const sets = new Map();
  for (const [A, n] of wearing) {
    const L = A.lods.map((ix, l) => {
      const size = Math.min(n, l === 0 ? cap[0] + 6 : l === 1 ? cap[1] : l === 2 ? 420 : farMax), g = new THREE.InstancedBufferGeometry(); for (const k in A.attrs) g.setAttribute(k, A.attrs[k]); g.setIndex(new THREE.BufferAttribute(ix, 1));
      const mk = (T, k, norm) => { const a = new THREE.InstancedBufferAttribute(new T(size * 4), 4, norm); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
      const b = { size, n: 0, iA: mk(Float32Array, 'iA'), iB: mk(Float32Array, 'iB'), iTop: mk(Uint8Array, 'iTop', true), iBot: mk(Uint8Array, 'iBot', true), iHat: mk(Uint8Array, 'iHat', true) }, low = l > 1;
      const m = b.m = new THREE.InstancedMesh(g, low ? A.far : A.near, size); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial = low ? A.depthFar : A.depth; m.castShadow = l < 3 || farShadow; m.receiveShadow = l < 3; m.frustumCulled = false; m.count = 0; m.visible = false; m.matrixAutoUpdate = false; scene.add(m); all.push(b); return b;
    }); sets.set(A, L);
  }
  // soft contact shade under feet (the sun shadow alone leaves people floating in open shade)
  const blobN = 220, blob = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 v; void main() { v = uv * 2.0 - 1.0; vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: '#include <common>\n#include <logdepthbuf_pars_fragment>\nvarying vec2 v; void main() {\n#include <logdepthbuf_fragment>\n float d = 1.0 - smoothstep(0.0, 1.0, length(v)); gl_FragColor = vec4(0.0, 0.0, 0.0, d * d * 0.55); }' }), blobN); blob.frustumCulled = false; blob.renderOrder = 2; blob.count = 0; scene.add(blob);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const place = (P) => m4.compose(p3.set(P.x, P.gy + (P.up || 0), -P.y), q.setFromAxisAngle(up, P.h), s3.set(P.s * P.wide, P.s, P.s * P.wide));
  let T = 1e9, R2 = far * far; const near = [], vis = [], moving = [], fading = [];
  function put(P, l, fade) {
    const b = sets.get(P.av)[l]; if (b.n >= b.size) return null; const i = b.n++; place(P).toArray(b.m.instanceMatrix.array, i * 16);
    let a = b.iA.array, o = i * 4; a[o] = P.row; a[o + 1] = P.frames; a[o + 2] = P.rate; a[o + 3] = P.phase; a = b.iB.array; a[o] = P.hat; a[o + 1] = P.prop; a[o + 2] = fade; a[o + 3] = P.tone;
    for (let k = 0; k < 4; k++) { b.iTop.array[o + k] = P.dye[k]; b.iBot.array[o + k] = P.dye[4 + k]; b.iHat.array[o + k] = P.dye[8 + k]; } return [b, i];
  }
  let ox = 1e9, oy = 0;
  function rebuild(cx, cy) {
    const cut = Math.hypot(cx - ox, cy - oy) > 12; ox = cx; oy = cy; // a jump (spawn, map) needs no cross-fade
    near.length = vis.length = moving.length = fading.length = 0;
    for (const P of people) { const dx = P.x - cx, dy = P.y - cy; P.d2 = dx * dx + dy * dy; if (P.d2 < R2) vis.push(P); else P.lod = -1; if (P.d2 < lod[1] * lod[1] * 1.3) near.push(P); }
    if (vis.length > farMax) R2 *= 0.9; else if (vis.length < farMax * 0.8 && R2 < far * far) R2 *= 1.08;
    near.sort((a, b) => a.d2 - b.d2); near.forEach((P, i) => { P.rank = i; });
    for (const b of all) b.n = 0;
    let bn = 0;
    for (const P of vis) {
      const d = Math.sqrt(P.d2), h = (l) => lod[l] * (P.lod >= 0 && P.lod <= l ? 1.08 : 1); let l = d < h(0) ? 0 : d < h(1) ? 1 : d < h(2) ? 2 : 3;
      if (l === 0 && (!lod0 || P.rank >= cap[0])) l = 1; if (l === 1 && P.rank >= cap[0] + cap[1]) l = 2;
      if (l !== P.lod) { P.old = P.lod; P.lod = l; P.fade = P.old < 0 || cut ? 1 : 0; }
      P.gy = P.z ?? TER.h(P.x, P.y); if (cut) P.fade = 1; P.slot = put(P, l, P.fade >= 1 ? 1 : Math.max(0.001, P.fade)); P.slot2 = P.fade < 1 && P.old >= 0 ? put(P, P.old, -Math.max(0.001, P.fade)) : null;
      if (P.w && P.slot) moving.push(P); if (P.fade < 1) fading.push(P);
      if (d < 45 && bn < blobN && !P.up) { s3.set(0.95 * P.s, 1, 0.8 * P.s); blob.setMatrixAt(bn++, m4.compose(p3.set(P.x, P.gy + 0.035, -P.y), q.setFromAxisAngle(up, P.h), s3)); }
    }
    for (const b of all) { b.m.count = b.n; b.m.visible = b.n > 0; if (!b.n) continue; for (const a of [b.m.instanceMatrix, b.iA, b.iB, b.iTop, b.iBot, b.iHat]) { a.clearUpdateRanges(); a.addUpdateRange(0, b.n * a.itemSize); a.needsUpdate = true; } }
    blob.count = bn; blob.instanceMatrix.needsUpdate = true;
  }
  function update(dt, cam) {
    kit.uT.value = (kit.uT.value + dt) % 7200; T += dt;
    if (T > 0.25 || Math.hypot(cam.x - ox, cam.z + oy) > 12) { T = 0; rebuild(cam.x, -cam.z); return; }
    for (const P of moving) { if (P.lod < 3) P.gy = P.z ?? TER.h(P.x, P.y); place(P); for (const s of [P.slot, P.slot2]) if (s) { m4.toArray(s[0].m.instanceMatrix.array, s[1] * 16); s[0].dirty = true; } }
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
  return { update, gait, counts, draws: () => all.filter((b) => b.n).length };
}
