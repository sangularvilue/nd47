// New people (stage 1): two characters built by tools/people2, each a single instanced draw with GPU skinning.
import * as THREE from 'three';
import { personMaterial, personDepth } from '../people2/material.js';
import { makeHead } from '../people2/head.js';
import { addClips } from '../people2/clips.js';
import { GROUPS, SPOTS } from '../people2/quad.js';
import { loadFabrics } from './clothing/fabric.js';

const DIR = new URL('../../assets/people2/', import.meta.url).href;
const TYPES = { Int16Array, Int8Array, Uint16Array, Uint8Array, Float32Array, Uint32Array };
export async function loadPerson(name, shared) {
  const r = await fetch(DIR + name + '.bin.gz'); if (!r.ok) throw new Error('people2 ' + name + ' ' + r.status); let b = await r.arrayBuffer(); if (new Uint8Array(b, 0, 2)[0] === 0x1f && new Uint8Array(b, 1, 1)[0] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); // some hosts unpack .gz themselves
  const n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), get = (k) => { const [t, o, l] = H.parts[k]; return new TYPES[t](b, 4 + n + o, l); }, N = H.verts, D = H.drapes;
  // drapes: later ones are stored as differences from the first
  const p = get('pos'), ao = get('ao'), q = get('nrm'), rows = Math.ceil((N * 4) / 2048), dP = new Int16Array(2048 * rows * 4), dN = new Int8Array(2048 * rows * 4), f = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) for (let k = 0; k < D; k++) { const o = (i * 4 + k) * 4; for (let c = 0; c < 3; c++) { dP[o + c] = p[(k * 3 + c) * N + i] + (k ? p[c * N + i] : 0); dN[o + c] = q[(k * 3 + c) * N + i] + (k ? q[c * N + i] : 0); } dP[o + 3] = ao[k * N + i] + (k ? ao[i] : 0); }
  for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) f[i * 3 + c] = p[c * N + i] / 12000;
  const itex = (a, type, fmt) => { const t = new THREE.DataTexture(a, 2048, rows, THREE.RGBAIntegerFormat, type); t.internalFormat = fmt; t.unpackAlignment = 4; t.needsUpdate = true; return t; };
  const g = new THREE.InstancedBufferGeometry(), A = (k, s, norm) => new THREE.BufferAttribute(get(k), s, norm);
  g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('uv', A('uv', 2, true)); g.setAttribute('aJ', A('J', 4)); g.setAttribute('aW', A('W', 4, true)); g.setAttribute('aK', A('K', 4)); g.setIndex(A('ix', 1));
  const tl = new THREE.TextureLoader(), tex = async (f, srgb, an = 8) => { const t = await tl.loadAsync(DIR + f); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = an; return t; };
  const an = get('anim'), tA = new THREE.DataTexture(new Float32Array(an), H.bones * 3, an.length / (H.bones * 12), THREE.RGBAFormat, THREE.FloatType); tA.needsUpdate = true; H.anim = tA.image.height - 1;
  const pal = new Float32Array(H.pal.flat(2)), tP = new THREE.DataTexture(pal, H.pal[0].length, H.pal.length, THREE.RGBAFormat, THREE.FloatType); tP.needsUpdate = true;
  const [c, nm, hair, det] = await Promise.all([tex(name + '_c.webp', true), tex(name + '_n.webp', false), shared.hair, tex(name + '_d.webp', false)]);
  const u = { tAnim: { value: tA }, tPal: { value: tP }, tDrape: { value: itex(dP, THREE.ShortType, 'RGBA16I') }, tDrapeN: { value: itex(dN, THREE.ByteType, 'RGBA8I') }, tSkin: { value: c }, tSkinN: { value: nm }, tHair: { value: hair }, tDet: { value: det }, uDetS: { value: H.det }, uCap: { value: new THREE.Vector4(H.cap[0], H.cap[3], H.cap[2], H.cap[1]) }, tFab: { value: await shared.fab }, uSunW: { value: shared.sun }, uEye: { value: new THREE.Vector4(...H.eye) }, uIris: { value: new THREE.Vector3(...H.iris) }, uHand: { value: new THREE.Vector3(1, 1, 1) }, uSkinG: { value: 0.3 }, uRed: { value: 1 } };
  return { name, H, g, u, mat: personMaterial(u), depth: personDepth(u) };
}
// pose: 'stand', or a phase 0..1 of the walk. Row 0 of the animation is the stance, the rest is one stride
export function setPose(P, i, pose, one = null) {
  const A = P.g.attributes.iA, W = P.g.attributes.iW; if (pose === 'stand') { A.setXYZ(i, 0, 0, 0); W.setXYZW(i, 1, 0, 0, 0); } else {
    const w = P.H.walkw, n = P.tRows || (P.tRows = P.u.tAnim.value.image.height - 1), x = (((pose % 1) + 1) % 1) * n, a = Math.floor(x) % n, y = (x / n) * w.length, j = Math.floor(y) % w.length, k = (j + 1) % w.length, t = y - Math.floor(y), m = (c) => w[j][c] * (1 - t) + w[k][c] * t;
    A.setXYZ(i, 1 + a, 1 + ((a + 1) % n), x - Math.floor(x)); if (one === null) W.setXYZW(i, 0, m(0), m(1), m(2)); else W.setXYZW(i, 0, +(one === 0), +(one === 1), +(one === 2)); } // one: a single drape for the whole stride, to compare
  A.needsUpdate = W.needsUpdate = true;
}
export function shared(sunDir) { const tl = new THREE.TextureLoader(); return { sun: sunDir.clone().normalize(), fab: loadFabrics(false), hair: tl.loadAsync(DIR + 'hair.webp').then((t) => { t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t; }) }; }
// 1 bare-headed, 2 with the hat; or a list of set names (P.H.setNames). Same vertices, other sets of triangles
export function wear(P, set) { if (P.H.setNames && set === 2) set = [0, P.H.setNames.findIndex((n) => n.startsWith(P.H.head.name))]; if (Array.isArray(set)) return { ...P, g: join(P, set.map((k) => (typeof k === 'string' ? P.H.setNames.indexOf(k) : k))) }; const g = new THREE.InstancedBufferGeometry(); for (const k in P.g.attributes) if (!P.g.attributes[k].isInstancedBufferAttribute) g.setAttribute(k, P.g.attributes[k]); const ix = P.g.index.array, s = P.H.sets, o = [0]; s.forEach((n, i) => (o[i + 1] = o[i] + n)); const a = new ix.constructor(s[0] + s[set]); a.set(ix.subarray(0, s[0])); a.set(ix.subarray(o[set], o[set + 1]), s[0]); g.setIndex(new THREE.BufferAttribute(a, 1)); return { ...P, g }; }
function join(P, sets) { const g = new THREE.InstancedBufferGeometry(), ix = P.g.index.array, o = [0]; P.H.sets.forEach((n, i) => (o[i + 1] = o[i] + n)); for (const k in P.g.attributes) if (!P.g.attributes[k].isInstancedBufferAttribute) g.setAttribute(k, P.g.attributes[k]); const use = sets.filter((k) => k >= 0), a = new ix.constructor(use.reduce((n, k) => n + P.H.sets[k], 0)); let n = 0; for (const k of use) { a.set(ix.subarray(o[k], o[k + 1]), n); n += P.H.sets[k]; } g.setIndex(new THREE.BufferAttribute(a, 1)); return g; }
let count = 0; // everybody gets a tone of their own; gaze and expression follow from it
export function place(P, list, scene) { for (const p of list) p.tone ??= 0.90 + 0.13 * ((count++ * 0.618 + 0.3) % 1);
  // list: { x, y (plan metres), z (ground), h heading, pose, row }
  const n = list.length, g = P.g, m = new THREE.InstancedMesh(g, P.mat, n), M = new THREE.Matrix4(), iB = new Float32Array(n * 4);
  list.forEach((p, i) => { iB.set([p.row || 0, i * 0.37, p.tone ?? 0.97, 0], i * 4); m.setMatrixAt(i, M.makeRotationY(p.h).setPosition(p.x, p.z, -p.y)); });
  for (const k of ['iA', 'iW']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(iB, 4)); list.forEach((p, i) => setPose(P, i, p.pose, p.one ?? null));
  m.customDepthMaterial = P.depth; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); if (P.head) placeHead(P, list, scene, m); return m;
}
// the head follows the same animation rows as its body
function placeHead(P, list, scene, body) {
  const { g, mat, depth } = P.head, n = list.length, m = new THREE.InstancedMesh(g, mat, n), rows = P.H.anim, A = new Float32Array(n * 4), B = new Float32Array(n * 4), L = new Uint8Array(n * 4); m.instanceMatrix = body.instanceMatrix;
  list.forEach((p, i) => { A.set(p.pose === 'stand' ? [0, 1, 0, 0] : [1, rows, 0, (((p.pose % 1) + 1) % 1) * rows], i * 4); B.set([0, 0, 1, p.tone ?? 0.97], i * 4); const f = p.face ?? P.face ?? 0; L[i * 4 + 2] = f & 255; L[i * 4 + 3] = f >> 8; });
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('iLook', new THREE.InstancedBufferAttribute(L, 4)); m.customDepthMaterial = depth; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
}
export async function build(ctx) { // stage: man and woman standing, then mid-stride; ?old=1 adds today's Rocketbox people, ?shade=1 puts them in open shade; ?cycle=man|woman the walk in eight steps
  if (!ctx.stage) return campus(ctx);
  const Q = new URLSearchParams(location.search), S = shared(ctx.sunDir), X = 400, Y = -300, out = [], face = +(Q.get('h') ?? -0.25);
  const at = (dx, pose, h = face, dy = 0) => ({ x: X + dx, y: Y + dy, z: ctx.TER.h(X + dx, Y + dy) - 0.02, h, pose }), cyc = Q.get('cycle');
  if (cyc) { const P = await loadPerson(cyc, S), K = await campusHeads(ctx, Q), set = +(Q.get('set') ?? 1), one = Q.has('one') ? 0 : null; place({ ...wear(P, set), head: makeHead(K.avatars[P.H.head.name], P, set === 2) }, Array.from({ length: 8 }, (_, i) => ({ ...at(i * 1.6, i / 8, +(Q.get('h') ?? -0.7)), one })), ctx.scene); const { finalize } = await import('../materials.js'); finalize(ctx.scene, null); return { people: [P] }; }
  if (Q.has('near')) { // people as the campus shows them, unpicked: ?near=24&seed=47, all heads in turn; &walk=1 walking, &lod=1, &old=1 without the new clothes, &gap=1.2, &face=heading
    const { makeCrowd } = await import('../crowd.js'), n = +Q.get('near') || 24, K = await campusHeads(ctx, Q), gap = +(Q.get('gap') || 1.2), acts = Q.get('acts')?.split(',') || (Q.has('walk') ? ['walk'] : ['idle', 'talk', 'listen', 'drink', 'wait', 'phone', 'idle', 'laugh']); for (let i = +(Q.get('seed') || 0); i > 0; i--) K.wardrobe.outfit('Male_Adult_01');
    const list = Array.from({ length: n }, (_, i) => ({ x: X + (i - (n - 1) / 2) * gap, y: Y, h: +(Q.get('face') || 0), act: acts[i % acts.length], sex: i % 2 ? 'f' : 'm', role: '', ...(Q.has('walk') ? { speed: 1.3 } : {}) })); if (!Q.has('old')) { const { makeNear, carry } = await import('../people2/near.js'); carry.log = window.__carry = []; carry.sizes = []; carry.measure = (await import('../people2/sizes.js')).sizes; window.__sizes = carry.sizes; K.near = await makeNear(K, ctx.sunDir, { all: !Q.has('mix') }); }
    const l1 = Q.has('lod'), C = makeCrowd(K, list, ctx.scene, { lod: l1 ? [0, 60, 85] : [60, 61, 85], cap: [99, 99], far: 200, farMax: 200 }), cam = new THREE.Vector3(X, 101.6, -Y + 3); K.uT.value = +(Q.get('t') || 4); C.update(0.3, cam); C.tailor(999); C.update(0.3, cam); for (let i = 0; i < 24; i++) C.update(0.02, cam); console.warn('near', JSON.stringify(C.looks()), list.map((P) => `${P.nk} face${P.face} clip${P.row}`).join(' | ')); for (const l of window.__sizes || []) console.warn('size', JSON.stringify(l)); const { finalize } = await import('../materials.js'); finalize(ctx.scene, null); return { update() {} }; }
  if (Q.has('quad')) { // the people of God Quad in a row, group by group, or one group as it stands: ?quad=3
    const K = await campusHeads(ctx, Q), B = Object.fromEntries(await Promise.all(['man', 'woman'].map(async (n) => [n, await loadPerson(n, S)]))), n = Q.get('quad'), t0 = +(Q.get('t') || 3), all = [], put = (p, x, y, h) => all.push(makePerson(B[K.avatars[p.head].sex === 'f' ? 'woman' : 'man'], K.avatars[p.head], { ...p, x, y, z: ctx.TER.h(x, y), h }, ctx.scene)); let i = 0;
    if (n !== '') { const g = GROUPS[+n], c = SPOTS[+n]; for (const p of g.people) put(p, X + p.at[0] - c[0], Y + p.at[1] - c[1], Math.atan2(p.look[0] - p.at[0], -(p.look[1] - p.at[1]))); } else for (const g of GROUPS) for (const p of g.people) put({ ...p, clip: Q.get('clip') || p.clip }, X + i++ * 0.85, Y, face);
    console.log('people', all.length, 'tris', all.map((q) => q.tris + '/' + q.trisFar).join(' ')); K.uT.value = t0; const { finalize } = await import('../materials.js'); finalize(ctx.scene, null); return { people: all, update(dt, cam) { K.uT.value += dt; for (const q of all) q.update(K.uT.value, Math.hypot(q.p.x - cam.x, q.p.y + cam.z)); } }; }
  if (Q.get('heads')) { const n = Q.get('heads'), P = await loadPerson(n, S), K = await campusHeads(ctx, Q), sex = n[0] === 'w' ? 'Female_' : 'Male_', names = Object.keys(K.avatars).filter((k) => k.includes(sex) && !/Child/.test(k) && (sex !== 'Male_' || !k.includes('Female'))); names.forEach((k, i) => place({ ...wear(P, 1), head: makeHead(K.avatars[k], P, false) }, [at(i * 0.8, 'stand')], ctx.scene)); console.log(names.join()); const { finalize } = await import('../materials.js'); finalize(ctx.scene, null); return { people: [P] }; } // every head on one body
  // groups of three: today's person, the new one bare-headed, the new one with a hat. Standing man, standing woman, walking man, walking woman
  const old = Q.has('old'), ph = +(Q.get('ph') ?? 0.5), G = 3.6;
  const kit = await campusHeads(ctx, Q); kit.uT.value = +(Q.get('t') || 4.2); // between two blinks
  for (const [i, n] of ['man', 'woman'].entries()) { const P = await loadPerson(n, S); for (const set of [1, 2]) { const W = { ...wear(P, set), head: makeHead(kit.avatars[P.H.head.name], P, set === 2) }; out.push(W); place(W, [at(i * G + (set - 1) * 0.9, 'stand'), at((2 + i) * G + (set - 1) * 0.9, ph)], ctx.scene); } }
  let step = null; if (old) step = await rocketbox(kit, ctx, Q, [0, 1, 2, 3].map((k) => { const p = at(k * G - 0.9, 0); return { x: p.x, y: p.y, h: face, act: k < 2 ? 'idle' : 'walk', s: 1, f: k % 2 }; }));
  if (Q.has('shade')) { const b = new THREE.Mesh(new THREE.PlaneGeometry(40, 16), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })), c = new THREE.Vector3(X + 5, ctx.TER.h(X, Y), -Y); b.position.copy(c).addScaledVector(ctx.sunDir, 14); b.lookAt(c); b.castShadow = true; ctx.scene.add(b); } // open shade: an unseen wall between them and the sun
  const { finalize } = await import('../materials.js'); finalize(ctx.scene, null); return { people: out, update(dt, cam) { step?.(dt, cam); } };
}
// ---- one person: body, outfit colours, hat, what they hold, the head on top, and a clip they live in
const CLIPS = { idle: 'idle_neutral_01', idle3: 'idle_neutral_03', look: 'idle_look_around_01', talk: 'gestic_talk_relaxed_01', talk2: 'gestic_talk_neutral_01', listen: 'gestic_listen_relaxed_01', laugh: 'gestic_laugh_low', drink: 'drink_idle', sip: 'drink_drinking', phone: 'cell_phone_textmessage' };
export function makePerson(P, A, p, scene, sun) {
  if (!P.clips) { P.tRows = P.u.tAnim.value.image.height - 1; const c = A.anim.clips; addClips(P, A, Object.values(CLIPS).filter((n) => c[n])); }
  const u = { ...P.u, uHand: { value: new THREE.Vector3(1, 1, 1) }, uSkinG: { value: 0.3 }, uRed: { value: 1 } }, pal = new Float32Array(P.H.pal[0].flat()); for (const k in p.wear || {}) pal.set(p.wear[k], k * 4); if (p.holds === 'phone') pal.set([0.012, 0.013, 0.016, 4], 24);
  u.tPal = { value: new THREE.DataTexture(pal, 8, 1, THREE.RGBAFormat, THREE.FloatType) }; u.tPal.value.needsUpdate = true; const face = p.face || 0, B = { ...P, u, look: p.look }, C = P.clips, rows = ['talk', 'talk2', 'laugh'].map((k) => C[CLIPS[k]]?.row ?? -9), head = makeHead(A, B, p.hat || false, rows), hat = p.hat ? p.head + ':' + p.hat : null; if (hat && !P.H.setNames.includes(hat)) console.warn('people2: no hat', hat);
  const extra = [p.holds, hat].filter(Boolean), near = join(P, ['base', ...extra].map((n) => P.H.setNames.indexOf(n))), far = join(P, ['far', ...extra].map((n) => P.H.setNames.indexOf(n))), clip = C[CLIPS[p.clip]] || C[CLIPS.idle], tone = 0.90 + 0.13 * ((count++ * 0.618 + 0.3) % 1), phase = p.phase ?? ((count * 0.377) % 1) * clip.frames, rate = clip.fps * (0.94 + 0.12 * ((count * 0.73) % 1));
  const one = (v) => new THREE.InstancedBufferAttribute(new Float32Array(v), 4), iA = one([0, 0, 0, 0]), iW = one([1, 0, 0, 0]), iB = one([0, count * 0.37, tone, 0]), hA = one([clip.row, clip.frames, rate, phase]), hB = one([0, 0, 1, tone]), hL = new THREE.InstancedBufferAttribute(new Uint8Array([0, 0, face & 255, face >> 8]), 4);
  for (const g of [near, far]) { g.setAttribute('iA', iA); g.setAttribute('iW', iW); g.setAttribute('iB', iB); } for (const g of [head.g, head.gFar]) { g.setAttribute('iA', hA); g.setAttribute('iB', hB); g.setAttribute('iLook', hL); }
  const M = new THREE.Matrix4().makeRotationY(p.h).setPosition(p.x, p.z, -p.y).scale(new THREE.Vector3().setScalar(p.height || 1)), mesh = (g, m, d) => { const o = new THREE.InstancedMesh(g, m, 1); o.setMatrixAt(0, M); o.customDepthMaterial = d; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; scene.add(o); return o; }, body = mesh(near, personMaterial(u), P.depth), top = mesh(head.g, head.mat, head.depth), meshes = [body, top];
  return { p, meshes, tris: near.index.count / 3 + head.g.index.count / 3, trisFar: far.index.count / 3 + head.gFar.index.count / 3, update(t, d) {
    const show = d < 150; body.visible = top.visible = show; if (!show) return; body.castShadow = top.castShadow = d < 70; const lo = d > 20; body.geometry = lo ? far : near; top.geometry = lo ? head.gFar : head.g;
    const f = (((t * rate + phase) % clip.frames) + clip.frames) % clip.frames, a = Math.floor(f); iA.setXYZ(0, clip.row + a, clip.row + ((a + 1) % clip.frames), f - a); iA.needsUpdate = true; } };
}
// On the campus: the people of God Quad (people2/quad.js). ?people2=x,y instead lines some of them up there with six of the campus people
export const PAIR = [19, -77];
export const KEEP = SPOTS;
async function campus(ctx) {
  const { kit, scene, TER } = ctx; if (!kit?.faces || ctx.lite || ctx.quality === 'low') return null;
  const still = ctx.film || navigator.webdriver, sewing = makeNear(kit, ctx.sunDir).then((N) => { N.install = (m) => kit.install?.(m); N.all = still; kit.near = N; }).catch((e) => console.warn('people2: wardrobe', e)); // comes in after the start
  if (still) await sewing; // films and stills: everybody dressed in the first picture
  const S = shared(ctx.sunDir), spot = new URLSearchParams(location.search).get('people2')?.split(',').map(Number), bodies = Object.fromEntries(await Promise.all(['man', 'woman'].map(async (n) => [n, await loadPerson(n, S)]))), all = []; let row = null;
  const add = (p, x, y, h) => { const A = kit.avatars[p.head]; if (!A?.face) return console.warn('people2: no head', p.head); const face = p.seed != null && kit.gen ? kit.gen.pick(p.head, p.seed) : 0; all.push(makePerson(bodies[A.sex === 'f' ? 'woman' : 'man'], A, { ...p, face, look: face ? kit.gen.look(face) : null, x, y, z: TER.h(x, y), h }, scene)); };
  for (const g of GROUPS) for (const p of g.people) add(p, ...p.at, Math.atan2(p.look[0] - p.at[0], -(p.look[1] - p.at[1])));
  if (spot) { const [x, y] = spot, names = ['Male_Adult_08', 'Female_Adult_13', 'Male_Adult_04', 'Female_Adult_08', 'Male_Adult_01', 'Female_Adult_01'], { makeCrowd } = await import('../crowd.js'); [0, 1].forEach((i) => add(GROUPS[0].people[i], x + i * 0.75 - 0.375, y, -0.25));
    const crowds = names.map((n, i) => makeCrowd({ ...kit, avatars: { [n]: kit.avatars[n] } }, [{ x: x + (i < 3 ? i - 3.5 : i - 1.5) * 0.75, y, h: -0.25, act: i % 2 ? 'listen' : 'idle', s: 1 }], scene, { far: 60, farMax: 50 })); row = (cam) => { const t = kit.uT.value; for (const c of crowds) c.update(0.3, cam); kit.uT.value = t; }; }
  return { people: all, meshes: all.flatMap((q) => q.meshes), update(dt, cam) { for (const q of all) q.update(kit.uT.value, Math.hypot(q.p.x - cam.x, q.p.y + cam.z)); row?.(cam); } };
}
// the avatars the campus already loads: their heads go on the new bodies
export async function campusHeads(ctx) {
  const [{ loadKit }, { enhancePeople }] = await Promise.all([import('../avatars.js'), import('./faces.js')]), real = window.fetch, abs = (p) => (typeof p === 'string' && p.startsWith('assets/') ? '../' + p : p);
  window.fetch = (p, o) => real(abs(p), o); THREE.DefaultLoadingManager.setURLModifier(abs); const kit = await loadKit(null, { lite: false }); await (await enhancePeople(kit, { sunDir: ctx.sunDir, lite: false, crowd: false })).detail; window.fetch = real; return kit;
}
// comparison only: today's crowd people as the campus shows them
export async function rocketbox(kit, ctx, Q, people) {
  const { makeCrowd } = await import('../crowd.js');
  const names = (Q.get('cast') || 'Male_Adult_08,Female_Adult_01').split(','), crowds = people.map((P) => makeCrowd({ ...kit, avatars: { [names[P.f]]: kit.avatars[names[P.f]] } }, [P], ctx.scene, { far: 200, farMax: 50 }));
  return (dt, cam) => { for (const c of crowds) c.update(0.3, cam); };
}
