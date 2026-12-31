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

// Corners that are the same in every number are stored once: walls come as loose triangles, six corners to a stone face where four do. Nothing is rounded. Only where it saves a tenth or more.
const weldable = (a) => a.isBufferAttribute && !a.isInstancedBufferAttribute && !a.isGLBufferAttribute && !gone.has(a) || (a.isInterleavedBufferAttribute && !a.data.isInstancedInterleavedBuffer && !gone.has(a.data));
export function weld(g) {
  if (g.index || g.isInstancedBufferGeometry || Object.keys(g.morphAttributes).length || !g.attributes.position || g.attributes.aK || g.attributes.aN /* people and needles count their corners */) return g; const N = g.attributes.position.count, tables = new Map(); if (N < 300 || N % 3) return g;
  for (const k in g.attributes) { const a = g.attributes[k]; if (!weldable(a)) return g; const d = a.data || a, T = d.array.BYTES_PER_ELEMENT, row = (d.stride || a.itemSize) * T; if (row & 3 || a.count !== N || d.array.byteOffset & 3 || d.array.byteLength < row * N || (a.usage ?? d.usage) !== THREE.StaticDrawUsage) return g; tables.set(d, { d, w: row >> 2, s: new Uint32Array(d.array.buffer, d.array.byteOffset, (row >> 2) * N) }); }
  const L = [...tables.values()], size = 1 << Math.ceil(Math.log2(N * 1.5)), at = new Int32Array(size).fill(-1), first = new Uint32Array(N), ix = new Uint32Array(N); let n = 0;
  for (let i = 0; i < N; i++) {
    let h = 0x811c9dc5; for (const { w, s } of L) for (let k = i * w, e = k + w; k < e; k++) h = Math.imul(h ^ s[k], 0x01000193) ^ h >>> 15; h = (h ^ h >>> 13) & size - 1;
    for (;; h = h + 1 & size - 1) { const j = at[h]; if (j < 0) { at[h] = n; first[n] = i; ix[i] = n++; break; } const f = first[j]; let same = true; for (const { w, s } of L) { for (let k = 0; k < w; k++) if (s[f * w + k] !== s[i * w + k]) { same = false; break; } if (!same) break; } if (same) { ix[i] = j; break; } }
  }
  const words = L.reduce((q, t) => q + t.w, 0) * 4, was = words * N, now = words * n + N * (n > 65535 ? 4 : 2); if (now > was * 0.9) return g;
  const made = new Map(); for (const { d, w, s } of L) { const o = new Uint32Array(n * w); for (let i = 0; i < n; i++) for (let k = 0, f = first[i] * w; k < w; k++) o[i * w + k] = s[f + k]; made.set(d, new d.array.constructor(o.buffer)); }
  const tab = new Map(); for (const k in g.attributes) { const a = g.attributes[k]; let b; if (a.data) { let t = tab.get(a.data); if (!t) { t = new THREE.InterleavedBuffer(made.get(a.data), a.data.stride); if (a.data.isFloat16BufferAttribute) t.isFloat16BufferAttribute = true; tab.set(a.data, t); } b = new THREE.InterleavedBufferAttribute(t, a.itemSize, a.offset, a.normalized); } else b = new THREE.BufferAttribute(made.get(a), a.itemSize, a.normalized); if (a.isFloat16BufferAttribute) b.isFloat16BufferAttribute = true; if (a.gpuType) b.gpuType = a.gpuType; g.setAttribute(k, b); }
  g.setIndex(new THREE.BufferAttribute(n > 65535 ? ix : new Uint16Array(ix), 1)); kinds.welded = (kinds.welded || 0) + was - now; return g;
}
