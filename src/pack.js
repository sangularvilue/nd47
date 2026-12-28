// Vertex data in the smallest form that shows no difference, for phones. Positions stay as they are; everything else is stored four bytes to a step, because
// Metal cannot read tighter rows and the browser would pad a copy of its own.
import * as THREE from 'three';
import { gone } from './memory.js';

const done = new WeakMap(), kinds = { left: 0, was: 0, now: 0 };
const rows = (T, a, n, normalized, k) => { const N = a.count, w = T.BYTES_PER_ELEMENT * n, st = Math.ceil(w / 4) * 4 / T.BYTES_PER_ELEMENT, s = a.array, o = new T(N * st); for (let i = 0; i < N; i++) for (let c = 0; c < n; c++) o[i * st + c] = k === 1 ? s[i * n + c] : Math.round(s[i * n + c] * k); return new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(o, st), n, 0, normalized); };

function halves(a, n) { const N = a.count, st = n + (n & 1), s = a.array, d = new Uint16Array(N * st); for (let i = 0; i < N; i++) for (let c = 0; c < n; c++) d[i * st + c] = THREE.DataUtils.toHalfFloat(s[i * n + c]); const b = new THREE.InterleavedBuffer(d, st); b.isFloat16BufferAttribute = true; return new THREE.InterleavedBufferAttribute(b, n, 0); }

// edges of stone faces (GeoBuilder.face): distances from the left and the bottom, and what is left to the right and the top, in half centimetres below zero, which tells
// the shader in materials.js that they are these. A hundred is exact: it says that there is no edge. Buildings with a face over 63 metres stay as they are.
function edges(a) { const s = a.array, d = new Int16Array(s.length); for (let i = 0; i < s.length; i += 4) for (let c = 0; c < 4; c++) { const v = Math.round((c < 2 ? s[i + c] : s[i + c] - s[i + c - 2]) * 200); if (v < 0 || v > 32767) return null; d[i + c] = -v; } return new THREE.BufferAttribute(d, 4, true); }

function small(name, a) {
  if (done.has(a)) return done.get(a);
  if (gone.has(a) || !a.isBufferAttribute || a.isInstancedBufferAttribute || a.isGLBufferAttribute || a.usage !== THREE.StaticDrawUsage || !(a.array instanceof Float32Array) || a.count < 300 || name === 'position' || a.array.length !== a.count * a.itemSize) return a;
  const s = a.array, n = a.itemSize; let lo = Infinity, hi = -Infinity, whole = true; for (let i = 0; i < s.length; i++) { const v = s[i]; if (v < lo) lo = v; if (v > hi) hi = v; if (whole && v !== Math.floor(v)) whole = false; }
  let o = a;
  if (name === 'normal' && n === 3 && lo >= -1.001 && hi <= 1.001) o = rows(Int8Array, a, 3, true, 127);           // half a degree, as the baked halls have it
  else if (name === 'aEd') { const e = edges(a); if (e) o = e; }
  else if (whole && lo >= 0 && hi <= 255) o = rows(Uint8Array, a, n, false, 1);                                    // marks and numbers, exact
  else if (whole && lo >= 0 && hi <= 65535 && n > 1) o = rows(Uint16Array, a, n, false, 1);
  else if (lo >= 0 && hi <= 1 && n > 1) o = rows(Uint16Array, a, n, true, 65535);                                   // colours are linear: eight bits would band in the dark
  else if (n > 1 && Math.max(-lo, hi) <= (name === 'uv' ? 4 : 64)) o = halves(a, n);                                  // metres from an edge and the like; texture coordinates only where a step stays under a texel
  done.set(a, o); kinds.was += s.byteLength; kinds.now += (o.data || o).array.byteLength; return o;
}
export function pack(g) { if (Object.keys(g.morphAttributes).length || g.isInstancedBufferGeometry) return g; for (const k in g.attributes) { const a = g.attributes[k], b = small(k, a); if (a !== b) g.setAttribute(k, b); }
  const ix = g.index; if (ix && !gone.has(ix) && ix.array instanceof Uint32Array && ix.count > 300 && ix.usage === THREE.StaticDrawUsage && g.attributes.position.count <= 65535) { if (!done.has(ix)) { const b = new THREE.BufferAttribute(new Uint16Array(ix.array), 1); done.set(ix, b); } g.setIndex(done.get(ix)); } return g; }
export const packed = kinds;
