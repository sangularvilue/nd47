// New people (stage 1): two characters built by tools/people2, each a single instanced draw with GPU skinning.
import * as THREE from 'three';
import { personMaterial, personDepth } from '../people2/material.js';
import { makeHead } from '../people2/head.js';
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
// 1 bare-headed, 2 with the hat. Same vertices, another set of triangles
export function wear(P, set) { const g = new THREE.InstancedBufferGeometry(); for (const k in P.g.attributes) if (!P.g.attributes[k].isInstancedBufferAttribute) g.setAttribute(k, P.g.attributes[k]); const ix = P.g.index.array, s = P.H.sets, o = [0]; s.forEach((n, i) => (o[i + 1] = o[i] + n)); const a = new ix.constructor(s[0] + s[set]); a.set(ix.subarray(0, s[0])); a.set(ix.subarray(o[set], o[set + 1]), s[0]); g.setIndex(new THREE.BufferAttribute(a, 1)); return { ...P, g }; }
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
  // groups of three: today's person, the new one bare-headed, the new one with a hat. Standing man, standing woman, walking man, walking woman
  const old = Q.has('old'), ph = +(Q.get('ph') ?? 0.5), G = 3.6;
  const kit = await campusHeads(ctx, Q); kit.uT.value = +(Q.get('t') || 4.2); // between two blinks
  for (const [i, n] of ['man', 'woman'].entries()) { const P = await loadPerson(n, S); for (const set of [1, 2]) { const W = { ...wear(P, set), head: makeHead(kit.avatars[P.H.head.name], P, set === 2) }; out.push(W); place(W, [at(i * G + (set - 1) * 0.9, 'stand'), at((2 + i) * G + (set - 1) * 0.9, ph)], ctx.scene); } }
  let step = null; if (old) step = await rocketbox(kit, ctx, Q, [0, 1, 2, 3].map((k) => { const p = at(k * G - 0.9, 0); return { x: p.x, y: p.y, h: face, act: k < 2 ? 'idle' : 'walk', s: 1, f: k % 2 }; }));
  if (Q.has('shade')) { const b = new THREE.Mesh(new THREE.PlaneGeometry(40, 16), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })), c = new THREE.Vector3(X + 5, ctx.TER.h(X, Y), -Y); b.position.copy(c).addScaledVector(ctx.sunDir, 14); b.lookAt(c); b.castShadow = true; ctx.scene.add(b); } // open shade: an unseen wall between them and the sun
  const { finalize } = await import('../materials.js'); finalize(ctx.scene, null); return { people: out, update(dt, cam) { step?.(dt, cam); } };
}
// On the campus: a man and a woman, bare-headed, talking beside the walk below the Main Building. They stand still for now.
export const CAST = true; // needs the cast: built with the crowd
export const PAIR = [16.4, -76.4]; // on the lawn: the bed along the walk begins at x 18
async function campus(ctx) {
  const { kit, scene, TER } = ctx; if (!kit?.faces || ctx.lite || ctx.quality === 'low') return null;
  const S = shared(ctx.sunDir), spot = new URLSearchParams(location.search).get('people2')?.split(',').map(Number), meshes = [], man = await loadPerson('man', S), woman = await loadPerson('woman', S), bodies = [man, woman].map((P) => ({ ...wear(P, 1), head: makeHead(kit.avatars[P.H.head.name], P, false) }));
  const stand = (x, y, h) => ({ x, y, z: TER.h(x, y) - 0.02, h, pose: 'stand' }), from = scene.children.length, [px, py] = PAIR, lists = [[stand(px - 0.45, py, 1.15)], [stand(px + 0.5, py - 0.15, -1.35)]]; let row = null;
  if (spot) { // a look at everybody side by side: ?people2=x,y puts three of the campus people on either side of the pair
    const [x, y] = spot, names = ['Male_Adult_08', 'Female_Adult_13', 'Male_Adult_04', 'Female_Adult_08', 'Male_Adult_01', 'Female_Adult_01'], { makeCrowd } = await import('../crowd.js');
    lists[0].push(stand(x - 0.375, y, -0.25)); lists[1].push(stand(x + 0.375, y, -0.25));
    const crowds = names.map((n, i) => makeCrowd({ ...kit, avatars: { [n]: kit.avatars[n] } }, [{ x: x + (i < 3 ? i - 3.5 : i - 1.5) * 0.75, y, h: -0.25, act: i % 2 ? 'listen' : 'idle', s: 1 }], scene, { far: 60, farMax: 50 })); row = (cam) => { const t = kit.uT.value; for (const c of crowds) c.update(0.3, cam); kit.uT.value = t; };
  }
  bodies.forEach((P, i) => place(P, lists[i], scene)); for (const o of scene.children.slice(from)) if (o.geometry?.attributes.iW || o.geometry?.attributes.iLook && o.instanceMatrix.count <= 2 && bodies.some((P) => P.head.g === o.geometry)) meshes.push(o);
  const ats = lists.flat(); return { people: bodies, meshes, update(dt, cam) { const d = Math.min(...ats.map((p) => Math.hypot(p.x - cam.x, p.y + cam.z))); for (const m of meshes) { m.visible = d < 140; m.castShadow = d < 60; } row?.(cam); } };
}
// the avatars the campus already loads: their heads go on the new bodies
export async function campusHeads(ctx) {
  const [{ loadKit }, { enhancePeople }] = await Promise.all([import('../avatars.js'), import('./faces.js')]), real = window.fetch, abs = (p) => (typeof p === 'string' && p.startsWith('assets/') ? '../' + p : p);
  window.fetch = (p, o) => real(abs(p), o); THREE.DefaultLoadingManager.setURLModifier(abs); const kit = await loadKit(null, { lite: false }); await (await enhancePeople(kit, { sunDir: ctx.sunDir, lite: false, crowd: false })).detail; window.fetch = real; return kit;
}
// comparison only: today's crowd people as the campus shows them
async function rocketbox(kit, ctx, Q, people) {
  const { makeCrowd } = await import('../crowd.js');
  const names = (Q.get('cast') || 'Male_Adult_08,Female_Adult_01').split(','), crowds = people.map((P) => makeCrowd({ ...kit, avatars: { [names[P.f]]: kit.avatars[names[P.f]] } }, [P], ctx.scene, { far: 200, farMax: 50 }));
  return (dt, cam) => { for (const c of crowds) c.update(0.3, cam); };
}
