// The halls' geometry for phones: without the faces nobody sees there, and each corner of a quad stored once. Shapes, colours and materials stay as they are.
import * as THREE from 'three';

export const SLIM = { cut: 0, was: 0, now: 0, meshes: 0 }; // triangles left out; bytes before and after welding

// Leaves out of the stone and metal parts: the flat tops of ledges under 10 cm more than 5 m up (over eye level; from the air a pixel or two). Thin upright faces
// stay: round turrets are made of them. ground(x, z): height of the terrain there
export function unseen(g, ground) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 9, keep = []; const L = (i, j) => Math.hypot(P[i] - P[j], P[i + 1] - P[j + 1], P[i + 2] - P[j + 2]);
  for (let t = 0; t < n;) {
    const o = t * 9, pair = t + 1 < n && [0, 1, 2].every((k) => P[o + 9 + k] === P[o + k] && P[o + 12 + k] === P[o + 6 + k]), a = o, b = o + 3, c = o + 6, d = pair ? o + 15 : o + 6;
    { // most faces are plainly to be seen: large enough and no flat top, without a square root
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], big = Math.max(Math.abs(uy * vz - uz * vy), Math.abs(uz * vx - ux * vz), Math.abs(ux * vy - uy * vx));
      if (big > 4e-7 && !(pair && N[a + 1] > 0.9)) { keep.push(t); if (pair) keep.push(t + 1); t += pair ? 2 : 1; continue; }
    }
    const ux = P[c] - P[a], uy = P[c + 1] - P[a + 1], uz = P[c + 2] - P[a + 2], area = (p) => { const vx = P[p] - P[a], vy = P[p + 1] - P[a + 1], vz = P[p + 2] - P[a + 2]; return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; };
    const A = area(b) + (pair ? area(d) : 0), long = Math.max(L(a, b), L(b, c), L(c, d), L(d, a)), wide = A / (long || 1); let out = A < 1e-7;
    if (!out && wide < 0.1) { const y = Math.min(P[a + 1], P[b + 1], P[c + 1], P[d + 1]) - ground(P[a], P[a + 2]); out = pair && y > 5 && N[a + 1] > 0.9; }
    if (!out) { keep.push(t); if (pair) keep.push(t + 1); } t += pair ? 2 : 1;
  }
  if (keep.length === n) return g; SLIM.cut += n - keep.length;
  for (const [name, a] of Object.entries(g.attributes)) { const s = a.itemSize * 3, src = a.array, dst = new src.constructor(keep.length * s); for (let i = 0; i < keep.length; i++) { const f = keep[i] * s; for (let k = 0; k < s; k++) dst[i * s + k] = src[f + k]; } g.setAttribute(name, new THREE.BufferAttribute(dst, a.itemSize, a.normalized)); }
  g.boundingSphere = null; return g; // whoever asks next gets a fresh one
}

// A corner equal in every attribute to one of the last few is not stored again. Quads need four instead of six, pipes and gutters fewer still
export function weld(g, back = 12) {
  const list = Object.entries(g.attributes), n = g.attributes.position?.count; if (g.index || !n || n < 300 || list.some(([, a]) => !a.isBufferAttribute || a.isInstancedBufferAttribute || a.isGLBufferAttribute || a.usage !== THREE.StaticDrawUsage || a.array.length !== a.count * a.itemSize || a.count !== n)) return false;
  const A = list.map(([, a]) => [a.array, a.itemSize]), P = g.attributes.position.array; // places first: most corners differ there
  const ix = new Uint32Array(n), from = new Uint32Array(n); let m = 0;
  for (let i = 0; i < n; i++) {
    let hit = -1; for (let j = m - 1, e = Math.max(0, m - back); j >= e && hit < 0; j--) { const f = from[j]; if (P[i * 3] !== P[f * 3] || P[i * 3 + 1] !== P[f * 3 + 1] || P[i * 3 + 2] !== P[f * 3 + 2]) continue; let same = true; for (let q = 0; q < A.length && same; q++) { const a = A[q][0], s = A[q][1]; for (let k = 0; k < s; k++) if (a[i * s + k] !== a[f * s + k]) { same = false; break; } } if (same) hit = j; }
    if (hit < 0) { from[m] = i; hit = m++; } ix[i] = hit;
  }
  if (m > n * 0.85) return false; // not worth an index
  for (const [name, a] of list) { const s = a.itemSize, src = a.array, dst = new src.constructor(m * s); for (let i = 0; i < m; i++) for (let k = 0, f = from[i] * s; k < s; k++) dst[i * s + k] = src[f + k]; SLIM.was += src.byteLength; SLIM.now += dst.byteLength; g.setAttribute(name, new THREE.BufferAttribute(dst, s, a.normalized)); }
  g.setIndex(new THREE.BufferAttribute(m <= 65535 ? new Uint16Array(ix) : ix, 1)); SLIM.now += g.index.array.byteLength; SLIM.meshes++; return true;
}

// Once nothing takes triangles out of the buildings any more (the roofs are the last to do so, src/extras/roofs.js)
const HALLS = /limestone|facade|(^|\|)wl,|plainglass|roof|beyond/;
export function weldHalls(scene, more = []) {
  const seen = new Set(), one = (g) => { if (!seen.has(g)) { seen.add(g); weld(g); } }; more.forEach(one);
  scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !o.isBatchedMesh && !Array.isArray(o.material) && HALLS.test(o.material.userData.key || '')) one(o.geometry); });
  return SLIM;
}
