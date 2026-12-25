import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// the pieces made by tools/gear (tailgates) and tools/stadium (what stands beside the field): two or three stages each, already in the attributes of the kit's material
export async function loadPieces(url) {
  const b = await (await fetch(url)).arrayBuffer(); await MeshoptDecoder.ready; const n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), out = {};
  const dec = (n1, size, [o, l], how) => { const a = new Uint8Array(n1 * size); MeshoptDecoder.decodeGltfBuffer(a, n1, size, new Uint8Array(b, 4 + n + o, l), how); return a; };
  for (const [k, lods] of Object.entries(H)) out[k] = lods.map((h) => { const p = new Int16Array(dec(h.n, 8, h.p, 'ATTRIBUTES').buffer), q = new Int8Array(dec(h.n, 4, h.q, 'ATTRIBUTES').buffer), u = new Int16Array(dec(h.n, 4, h.u, 'ATTRIBUTES').buffer), P = new Float32Array(h.n * 3), U = new Float32Array(h.n * 2); for (let i = 0; i < h.n; i++) { for (let j = 0; j < 3; j++) { P[i * 3 + j] = p[i * 4 + j] / (h.s || 8000); } U[i * 2] = u[i * 2] / 2000; U[i * 2 + 1] = u[i * 2 + 1] / 2000; }
    const g = new THREE.BufferGeometry(), A = (name, a, s, nrm) => g.setAttribute(name, new THREE.BufferAttribute(a, s, nrm)); A('position', P, 3); A('normal', q, 4, true); A('uv', U, 2); A('aC', dec(h.n, 4, h.c, 'ATTRIBUTES'), 4, true); A('aP', dec(h.n, 4, h.x, 'ATTRIBUTES'), 4, true); g.setIndex(new THREE.BufferAttribute(new Uint32Array(dec(h.i, 4, h.ix, 'TRIANGLES').buffer), 1)); return g; });
  return out;
}
