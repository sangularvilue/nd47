// The high altar and its tabernacle tower (assets/basilica/altar.bin, made by tools/basilica/altar.mjs): figures, columns, vases and flowers drawn as copies, in three levels of detail.
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { K, M } from './kit.js';
import { P, FLOOR as F } from './plan.js';

export const ALTAR = { x: 0, y: F + 0.455 + 0.7, z: P.apV };                 // middle of the foot of the table, on the top step
export const STICKS = [-1, 1].flatMap((s) => [0.86, 1.2, 1.54].map((x) => [s * x, ALTAR.y + 1.0695 + 1.45 * 1.18, ALTAR.z + 0.36]));
const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, m = (k, c, r, q = 0) => ({ k, c: hex(c), r, m: q });
const MATS = [m(K.relic, '#ffcf6e', 0.17, 1), m(K.relicg, '#ffc561', 0.27, 1), m(K.enamel, '#0d2a78', 0.1), m(K.plain, '#0b0705', 0.8), m(K.metal, '#dcd8cf', 0.25, 0.9), m(K.poly, '#8a1f1c', 0.45), m(K.poly, '#1d3f78', 0.45), m(K.angel, '#cfcac0', 0.3, 0.75), M.wax, m(K.plain, '#2a0c0a', 0.45), m(K.angel, '#d9d5cb', 0.28, 0.8), m(K.petal, '#24481f', 0.42), m(K.petal, '#a80f1c', 0.55), m(K.petal, '#d9707c', 0.55), m(K.plain, '#1f160f', 0.95), m(K.petal, '#4d6b2c', 0.5), m(K.petal, '#d98a1e', 0.7)];

export async function loadAltar(url) {
  const [b] = await Promise.all([fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); }), MeshoptDecoder.ready]), n = new Uint32Array(b, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n;
  return h.parts.map((p) => {
    const vb = new Uint8Array(p.v * 16); MeshoptDecoder.decodeVertexBuffer(vb, p.v, 16, new Uint8Array(b, o, p.vl)); o += p.vl; const u = new Uint16Array(vb.buffer), s = new Int16Array(vb.buffer), P3 = new Float32Array(p.v * 3), N = new Int8Array(p.v * 4), C = new Uint8Array(p.v * 4), A = new Uint8Array(p.v * 4);
    for (let i = 0; i < p.v; i++) { for (let k = 0; k < 3; k++) P3[i * 3 + k] = p.lo[k] + u[i * 8 + k] / 65535 * p.s; let x = s[i * 8 + 4] / 32760, y = s[i * 8 + 5] / 32760; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const t = x; x = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(t)) * (y < 0 ? -1 : 1); } const q = 127 / (Math.hypot(x, y, z) || 1); N[i * 4] = x * q; N[i * 4 + 1] = y * q; N[i * 4 + 2] = z * q;
      const t = MATS[vb[i * 16 + 12]]; for (let k = 0; k < 3; k++) C[i * 4 + k] = Math.sqrt(t.c[k]) * 255; C[i * 4 + 3] = vb[i * 16 + 6]; A[i * 4] = t.k; A[i * 4 + 1] = t.r * 255; A[i * 4 + 2] = (t.m || 0) * 255; A[i * 4 + 3] = vb[i * 16 + 7]; }
    const at = { position: new THREE.BufferAttribute(P3, 3), normal: new THREE.BufferAttribute(N, 4, true), uv: new THREE.BufferAttribute(new Uint8Array(p.v * 2), 2, true), aC: new THREE.BufferAttribute(C, 4, true), aP: new THREE.BufferAttribute(A, 4) };
    const lods = p.lods.map(([c, l]) => { const ix = new Uint8Array(c * 4); MeshoptDecoder.decodeIndexBuffer(ix, c, 4, new Uint8Array(b, o, l)); o += l; const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(at)) g.setAttribute(k, a); const I = new Uint32Array(ix.buffer); g.setIndex(new THREE.BufferAttribute(p.v < 65536 ? new Uint16Array(I) : I, 1)); return g; }); // the levels share their vertices
    const q = new THREE.Matrix4().makeTranslation(ALTAR.x, ALTAR.y, ALTAR.z); const back = { wedge: 2, table: 1 }[p.name] ?? -1; // the copy that faces the wall of the apse: never better than the middle level
    return { name: p.name, lods, back, at: p.at.map((e) => new THREE.Matrix4().fromArray(e).premultiply(q)) };
  });
}
// level by distance from the eye to the middle of the shrine, with a little play so that it does not flicker between two
export const altarLevel = (d, now) => { const a = [11.5, 24]; let l = d < a[0] ? 0 : d < a[1] ? 1 : 2; if (now >= 0 && l !== now) { const e = a[Math.min(l, now)]; if (Math.abs(d - e) < 0.6) l = now; } return l; };
