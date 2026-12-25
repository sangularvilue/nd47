// The same hats in the one draw of a crowd figure (src/avatars.js): the old ones are taken out of its buffers, new ones are laid on the figure's own head,
// and every corner of hair learns where it goes while a hat is worn (aG.yzw).  fitHats(A, eye, folds) after the head got its final shape.
import * as THREE from 'three';
import { headOf, seatOf, buildHat, press, KIND } from './build.js';
import { foldTexture, seatUniforms, UNDER_GLSL } from './cloth.js';
export const REACH = 0.3; // metres that 0..1 of aG spans
export function fitHats(A, eye, F, { patch, light = false } = {}) {
  const at = A.attrs, P = at.position.array, K = at.aK.array, n0 = at.position.count, scale = A.child ? 0.80 : A.sex === 'f' ? 0.97 : 1, T = [], L = A.lods[0], q = (i) => [P[i * 3], P[i * 3 + 2] - eye[2], eye[1] - P[i * 3 + 1]], seed = [...A.name].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 9973, 7);
  for (let t = 0; t < L.length; t += 3) if (K[L[t] * 4] === 1) { const a = q(L[t]), b = q(L[t + 1]), c = q(L[t + 2]); if (Math.max(a[1], b[1], c[1]) > -0.10) T.push(...a, ...b, ...c); }
  const H = headOf(T, { scale }), add = { p: [], n: [], u: [], k: [], g: [] }, ix = [[], [], []]; A.hats = { H };
  for (const [name, kind] of Object.entries(KIND)) { const seat = seatOf(H, name), layers = F.layers(name), layer = layers[seed % layers.length]; A.hats[name] = seat;
    for (let l = light ? 1 : 0; l < 3; l++) { const B = buildHat(H, F, seat, { level: l, layer }), o = n0 + add.p.length / 3; for (let i = 0; i < B.part.length; i++) { const [x, y, z] = B.pos.subarray(i * 3), [a, b, c] = B.nor.subarray(i * 3); add.p.push(x, eye[1] - z, eye[2] + y); add.n.push(Math.round(a * 127), Math.round(-c * 127), Math.round(b * 127), 0); add.u.push(B.uv[i * 2], B.uv[i * 2 + 1]); add.k.push(3, kind, B.part[i], 255); add.g.push(0, B.ao[i] * 257, Math.round((layer + 0.5) / 16 * 65535), 0); } for (const i of B.index) ix[l].push(i + o); } }
  const n = add.p.length / 3, big = n0 + n > 65535 ? Uint32Array : Uint16Array, grow = (k, more) => { const a = at[k], o = new a.array.constructor((n0 + n) * a.itemSize); o.set(a.array); o.set(more, n0 * a.itemSize); at[k] = new THREE.BufferAttribute(o, a.itemSize, a.normalized); }, J = new Uint8Array(n * 4), W = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { J[i * 4] = 5; W[i * 4] = 255; }
  const old = (i) => K[i * 4] === 3 && (K[i * 4 + 1] === 1 || K[i * 4 + 1] === 2 || K[i * 4 + 1] === 9); A.lods = A.lods.map((l, k) => { const o = []; for (let t = 0; t < l.length; t += 3) if (!old(l[t])) o.push(l[t], l[t + 1], l[t + 2]); for (const i of ix[light ? Math.min(2, k + 1) : Math.min(2, k)]) o.push(i); return new big(o); });
  grow('position', add.p); grow('normal', add.n); grow('uv', add.u); grow('aJ', J); grow('aW', W); grow('aK', add.k); grow('aG', add.g); for (const k in at) if (!['position', 'normal', 'uv', 'aJ', 'aW', 'aK', 'aG'].includes(k)) grow(k, new Float32Array(n * at[k].itemSize));
  const G = at.aG.array, push = press(H, A.hats.cap, { port: true }); for (let i = 0; i < n0; i++) { const k = K[i * 4]; if (k !== 1 && k !== 2) continue; const d = push(...q(i), k === 2) || [0, 0, 0], e = (x) => Math.round((x / REACH + 0.5) * 65535); G[i * 4 + 1] = e(d[0]); G[i * 4 + 2] = e(-d[2]); G[i * 4 + 3] = e(d[1]); }
  Object.assign(A.u, { uHatFit: { value: 1 }, tFold: { value: foldTexture(F) }, uHatEye: { value: new THREE.Vector3(...eye.slice(0, 3)) }, ...seatUniforms(A.hats.cap, scale) });
  for (const m of [A.near, A.far]) { patch(m, 'hats', (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', () => `#include <lights_fragment_end>
    { float hatK = floor(vCW.w + 1e-4); if (hatK > 0.5 && vK.x > 0.5 && vK.x < 2.5) { vec2 uh = underHat(vec3(vCp.x, vCp.z - uHatEye.z, uHatEye.y - vCp.y), hatK); reflectedLight.indirectDiffuse *= uh.x; reflectedLight.indirectSpecular *= uh.x; reflectedLight.directDiffuse *= uh.y; reflectedLight.directSpecular *= uh.y; }
    else if (vK.x > 2.5 && vK.y < 2.5) { reflectedLight.indirectDiffuse *= hAO; reflectedLight.indirectSpecular *= 0.5 * hAO; } }`); }); m.needsUpdate = true; }
  return A;
}
export { UNDER_GLSL };
