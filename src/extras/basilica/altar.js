// The high altar with its tabernacle tower and the furnishings of the Lady Chapel (assets/basilica/altar.bin and lady.bin, made by tools/basilica/altar.mjs and lady.mjs): drawn as copies, in three levels of detail.
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { K, M } from './kit.js';
import { P, FLOOR as F } from './plan.js';

export const ALTAR = { x: 0, y: F + 0.455 + 0.7, z: P.apV };                 // middle of the foot of the table, on the top step
export const LADY = { x: 0, y: F, z: -26.7 }, LANTERNS = [2, 36, 144, 178], NICHE = 1.15, BRACKET = 8.0; // furnishings of the Lady Chapel (tools/basilica/lady.mjs); degrees round its end where the brackets hang, how far the Madonna stands above the sill of her niche, height of the brackets
export const LADY_FLAMES = [-1, 1].flatMap((s) => [[s * 1.185, F + 2.74, -26.47], ...[0.52, 0.86].map((x) => [s * x * 1.15, F + 2.01, -26.39]), ...[[-0.17, 0], [0, 0.1], [0.17, 0]].map(([x, h]) => { const c = Math.cos(-s * 0.25), q = Math.sin(-s * 0.25); return [s * 1.85 + 0.94 * (x * c + 0.14 * q), F + 0.34 + 0.94 * (2.68 + h), -26.55 + 0.94 * (0.14 * c - x * q)]; })]);
export const FRONT = [-1, 1].flatMap((s) => [[s * 1.845, F + 1.58 + 0.035 + 0.355, 7.802], [s * 1.995, F + 1.58 + 0.095 + 0.355, 7.698]]); // flames on the posts beside the front altar
export const STICKS = [-1, 1].flatMap((s) => [0.86, 1.2, 1.54].map((x) => [s * x, ALTAR.y + 1.0695 + 1.45 * 1.18, ALTAR.z + 0.36]));
const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, m = (k, c, r, q = 0) => ({ k, c: hex(c), r, m: q });
const MATS = [m(K.relic, '#ffcd62', 0.22, 0.8), m(K.relicg, '#ffc658', 0.32, 0.72), m(K.enamel, '#0d2a78', 0.1), m(K.metal, '#6b4214', 0.5, 0.5), m(K.metal, '#dcd8cf', 0.25, 0.9), m(K.poly, '#8a1f1c', 0.45), m(K.poly, '#1d3f78', 0.45), m(K.angel, '#cfcac0', 0.3, 0.75), M.wax, m(K.plain, '#4a1a12', 0.45), m(K.angel, '#d9d5cb', 0.28, 0.8), m(K.petal, '#173b1a', 0.34), m(K.petal, '#8c0a15', 0.5), m(K.petal, '#931142', 0.5), m(K.plain, '#1f160f', 0.95), m(K.petal, '#4d6b2c', 0.5), m(K.petal, '#ecc23a', 0.6),
  m(K.woodv, '#8a4a30', 0.34), m(K.velvet, '#3565b4', 0.66), m(K.marble, '#e9e4da', 0.24), m(K.plain, '#141211', 0.45, 0.6), m(K.plain, '#cfc2a6', 0.85), m(K.plain, '#2c2c31', 0.3), m(K.metal, '#c9ccd0', 0.18, 1), m(K.plain, '#efe9db', 0.75), m(K.marble, '#d3deec', 0.35), m(K.marble, '#f3e8d0', 0.35), m(K.relic, '#f0b850', 0.24, 0.85), m(K.plain, '#1c2024', 0.06), m(K.petal, '#d9798a', 0.5),
  m(K.plain, '#2b1607', 0.7), M.shaft, M.core, m(K.plain, '#a39aa0', 0.5), m(K.woodv, '#9a6a3a', 0.34), m(K.woodv, '#c08a50', 0.24), m(K.woodv, '#5a371d', 0.42), m(K.woodv, '#8d5228', 0.24), m(K.woodv, '#45220f', 0.26), m(K.metal, '#a7a6a4', 0.26, 1), m(K.plain, '#22386e', 0.4), M.gold, M.white]; // in the order of tools/basilica/ornament.mjs

export async function loadParts(url, O) { // O: where the asset's origin stands in the building
  const [b] = await Promise.all([fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); }), MeshoptDecoder.ready]), n = new Uint32Array(b, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n;
  return h.parts.map((p) => {
    const vb = new Uint8Array(p.v * 16); MeshoptDecoder.decodeVertexBuffer(vb, p.v, 16, new Uint8Array(b, o, p.vl)); o += p.vl; const u = new Uint16Array(vb.buffer), s = new Int16Array(vb.buffer), P3 = new Float32Array(p.v * 3), N = new Int8Array(p.v * 4), C = new Uint8Array(p.v * 4), A = new Uint8Array(p.v * 4);
    for (let i = 0; i < p.v; i++) { for (let k = 0; k < 3; k++) P3[i * 3 + k] = p.lo[k] + u[i * 8 + k] / 65535 * p.s; let x = s[i * 8 + 4] / 32760, y = s[i * 8 + 5] / 32760; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const t = x; x = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(t)) * (y < 0 ? -1 : 1); } const q = 127 / (Math.hypot(x, y, z) || 1); N[i * 4] = x * q; N[i * 4 + 1] = y * q; N[i * 4 + 2] = z * q;
      const t = MATS[vb[i * 16 + 12]]; for (let k = 0; k < 3; k++) C[i * 4 + k] = Math.sqrt(t.c[k]) * 255; C[i * 4 + 3] = vb[i * 16 + 6]; A[i * 4] = t.k; A[i * 4 + 1] = t.r * 255; A[i * 4 + 2] = (t.m || 0) * 255; A[i * 4 + 3] = vb[i * 16 + 7]; }
    const at = { position: new THREE.BufferAttribute(P3, 3), normal: new THREE.BufferAttribute(N, 4, true), uv: new THREE.BufferAttribute(new Uint8Array(p.v * 2), 2, true), aC: new THREE.BufferAttribute(C, 4, true), aP: new THREE.BufferAttribute(A, 4) };
    const lods = p.lods.map(([c, l]) => { const ix = new Uint8Array(c * 4); MeshoptDecoder.decodeIndexBuffer(ix, c, 4, new Uint8Array(b, o, l)); o += l; const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(at)) g.setAttribute(k, a); const I = new Uint32Array(ix.buffer); g.setIndex(new THREE.BufferAttribute(p.v < 65536 ? new Uint16Array(I) : I, 1)); return g; }); // the levels share their vertices
    const q = new THREE.Matrix4().makeTranslation(O.x, O.y, O.z); 
    if (O === LADY && p.name === 'bracket') p.at = LANTERNS.map((d) => { const a = d * Math.PI / 180, x = Math.cos(a) * P.lady.w, z = -Math.sin(a) * P.lady.w; return new THREE.Matrix4().makeRotationY(Math.atan2(-x, -z)).setPosition(x, BRACKET - O.y, P.lady.vc + z - O.z).toArray(); });
    if (O === LADY && (p.name === 'madonna' || p.name === 'plinth')) p.at = p.at.map((e) => e.map((x, i) => (i === 13 ? x + NICHE : x)));
    return { name: p.name, lods, at: p.at.map((e) => new THREE.Matrix4().fromArray(e).premultiply(q)) };
  });
}
// level by distance from the eye to the middle of the shrine, with a little play so that it does not flicker between two
export const altarLevel = (d, now) => { const a = [11.5, 24]; let l = d < a[0] ? 0 : d < a[1] ? 1 : 2; if (now >= 0 && l !== now) { const e = a[Math.min(l, now)]; if (Math.abs(d - e) < 0.6) l = now; } return l; };
