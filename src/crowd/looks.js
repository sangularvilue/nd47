// The generated faces (src/extras/facegen) seen from afar: which face somebody has, and its skin and hair for the cards. A person keeps five bits:
// 0 is the avatar as it is, k the k-th face made for it. They ride in the high bits of the outfit row, which needs eleven.
import * as THREE from 'three';
import { hairOf } from './sheet.js';

export const FACES = 32;
const mixed = (x) => { const v = Math.sin(x * 12.9898 + 4.1414) * 43758.5453; return v - Math.floor(v); };
// which face, by any number that is this person's own
export function faceOn(kit, A, seed) { const n = Math.min(FACES - 1, kit.gen?.facesOf(A.name).length || 0); return n ? 1 + Math.floor(mixed(seed) * n) : 0; }
// its id for the bodies (iLook), and back
export const idOf = (kit, A, k) => (k ? kit.gen?.facesOf(A.name)[k - 1] ?? 0 : 0);
export const kOf = (kit, A, id) => (id ? Math.max(0, Math.min(FACES - 1, (kit.gen?.facesOf(A.name).indexOf(id) ?? -1) + 1)) : 0);
// a small table: column k, two rows per avatar: skin against that of the avatar itself, 1; hair as linear colour, 1 if cropped. fit(A): what is left between body and card, measured
export function lookTable(kit, all, fit = () => 1) {
  const d = new Float32Array(FACES * all.length * 8).fill(1), G = kit.gen;
  all.forEach((A, a) => { const own = A.face?.uSkin.value; hairOf(A).toArray(d, (a * 2 + 1) * FACES * 4); d[(a * 2 + 1) * FACES * 4 + 3] = 0; if (!G || !own) return; const o = own.toArray(); G.facesOf(A.name).slice(0, FACES - 1).forEach((id, i) => { const L = G.look(id), at = (a * 2 * FACES + i + 1) * 4, f = fit(A);
    for (let c = 0; c < 3; c++) { d[at + c] = L.skin[c] / o[c] * f; d[at + FACES * 4 + c] = L.hair[c]; } d[at + FACES * 4 + 3] = L.cropped ? 1 : 0; }); });
  const t = new THREE.DataTexture(d, FACES, all.length * 2, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
}
