// Shared by the asset builders: a small GLB reader, mesh helpers and the packed output format (u32 header size, JSON, 4-aligned arrays).
import fs from 'node:fs';
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';
await MeshoptSimplifier.ready;
const COMP = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function glb(f) {
  const b = fs.readFileSync(f), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n); for (const nd of j.nodes) nd.name = (nd.name || '').replace(/^Bip\d+/, 'Bip01');
  const acc = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], c = N[a.type], T = COMP[a.componentType], s = v.byteStride || c * T.BYTES_PER_ELEMENT, o = (v.byteOffset || 0) + (a.byteOffset || 0), out = new T(a.count * c), dv = new DataView(bin.buffer, bin.byteOffset);
    const g = { 5126: 'getFloat32', 5125: 'getUint32', 5123: 'getUint16', 5121: 'getUint8' }[a.componentType]; for (let k = 0; k < a.count; k++) for (let q = 0; q < c; q++) out[k * c + q] = dv[g](o + k * s + q * T.BYTES_PER_ELEMENT, true); return out; };
  const parent = new Array(j.nodes.length).fill(-1); j.nodes.forEach((nd, i) => (nd.children || []).forEach((c) => { parent[c] = i; })); return { j, acc, parent };
}
const locals = (G) => G.j.nodes.map((n) => { if (n.matrix) { const l = { t: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() }; new THREE.Matrix4().fromArray(n.matrix).decompose(l.t, l.q, l.s); return l; } return { t: new THREE.Vector3(...(n.translation || [0, 0, 0])), q: new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), s: new THREE.Vector3(...(n.scale || [1, 1, 1])) }; });
function worlds(G, L) { const W = []; const get = (i) => W[i] || (W[i] = (() => { const m = new THREE.Matrix4().compose(L[i].t, L[i].q, L[i].s); return G.parent[i] < 0 ? m : m.premultiply(get(G.parent[i])); })()); L.forEach((_, i) => get(i)); return W; }

function write(f, head, arrays) {
  let off = 0; head.parts = arrays.map((a) => { const p = [a.constructor.name, off, a.length]; off += Math.ceil(a.byteLength / 4) * 4; return p; });
  let h = Buffer.from(JSON.stringify(head)); h = Buffer.concat([h, Buffer.alloc((4 - h.length % 4) % 4, 32)]); const b = Buffer.alloc(4 + h.length + off); b.writeUInt32LE(h.length, 0); h.copy(b, 4);
  arrays.forEach((a, i) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).copy(b, 4 + h.length + head.parts[i][1])); fs.writeFileSync(f, b);
}

function prim(G, filter) { const L = locals(G), W = worlds(G, L), pos = [], nor = [], idx = []; G.j.nodes.forEach((nd, i) => { if (nd.mesh == null) return; for (const p of G.j.meshes[nd.mesh].primitives) { if (filter && !filter(G.j.meshes[nd.mesh].name, G.j.materials[p.material]?.name)) continue; const P = G.acc(p.attributes.POSITION), Q = G.acc(p.attributes.NORMAL), I = G.acc(p.indices), b = pos.length / 3, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(W[i]); for (let k = 0; k < P.length; k += 3) { v.fromArray(P, k).applyMatrix4(W[i]); pos.push(v.x, v.y, v.z); v.fromArray(Q, k).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); } for (const q of I) idx.push(q + b); } }); return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx) }; }
function shrink(g, tris) { const [ix] = MeshoptSimplifier.simplify(g.idx, g.pos, 3, tris * 3, 0.05, []); const map = new Map(), pos = [], nor = [], idx = []; for (const i of ix) { if (!map.has(i)) { map.set(i, map.size); pos.push(...g.pos.slice(i * 3, i * 3 + 3)); nor.push(...g.nor.slice(i * 3, i * 3 + 3)); } idx.push(map.get(i)); } return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx) }; }
function bbox(pos, f = () => true) { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i += 3) if (f(pos[i], pos[i + 1], pos[i + 2])) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], pos[i + k]); b[k + 3] = Math.max(b[k + 3], pos[i + k]); } return b; }
export { glb, locals, worlds, write, prim, shrink, bbox };
