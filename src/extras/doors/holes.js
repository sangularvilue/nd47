// The Library, which draws itself (src/libext.js outside, src/library.js within): its finished geometry is cut open where a portal of doors.js opens, and within the furnished
// ground floor a plain box stands round the vestibule (assumed), as a porch built into the room.
import * as THREE from 'three';
import { OPENINGS, DEEP, SIDE } from '../../signature/openings.js';
import { part, box } from './cutout.js';
const reach = (q) => q.half + (q.side ?? SIDE), regions = (q, room) => { const y0 = q.base + q.up, y1 = y0 + q.high, X = reach(q) + 0.1, D = -(q.deep ?? DEEP) - 0.1; return room ? [box(-X, X, y0 - 0.02, room, D, 0.12)] : [box(-q.half, q.half, y0, y1, D, 0.12), box(-X, X, y0 - 0.02, y1 + 0.26, D, -0.06)]; };
// g: a geometry, to: its matrix to the world (or none), room: height of the ceiling when it is cut from floor to ceiling. Untouched, it is given back as it came
export function openUp(g, id, to = null, room = 0) {
  const Q = OPENINGS.filter((q) => q.id === id && !q.own); if (!Q.length || !g) return g; const src = g.index ? g.toNonIndexed() : g, A = Object.entries(src.attributes), pos = src.attributes.position, V = new THREE.Vector3(), keep = [], W = []; let hit = false;
  for (let i = 0; i < pos.count; i++) { V.fromBufferAttribute(pos, i); if (to) V.applyMatrix4(to); W.push(V.x, V.y, V.z); }
  const cuts = Q.map((q) => regions(q, room));
  for (let t = 0; t < pos.count; t += 3) {
    let l = null, hitT = false; const near = Q.map((q, n) => [q, cuts[n]]).filter(([q]) => [0, 1, 2].some((k) => Math.hypot(W[(t + k) * 3] - q.x, W[(t + k) * 3 + 2] + q.y) < 90)); // corner: place in the frame of the door, place in the world, then all attributes
    if (near.length) l = [[0, 1, 2].map((k) => { const p = [0, 0, 0, W[(t + k) * 3], W[(t + k) * 3 + 1], W[(t + k) * 3 + 2]]; for (const [, a] of A) for (let j = 0; j < a.itemSize; j++) p.push(a.array[(t + k) * a.itemSize + j]); return p; })];
    for (const [q, C] of near) {
      for (const r of l) for (const p of r) { const x = p[3] - q.x, y = -p[5] - q.y; p[0] = x * q.t[0] + y * q.t[1]; p[1] = p[4]; p[2] = x * q.nx + y * q.ny; }
      for (const c of C) { const r = l.map((p) => part(p, c)); if (r.some(Boolean)) { hitT = true; l = l.flatMap((p, j) => (r[j] ? r[j].out : [p])); } }
    }
    const rest = hitT ? l : null;
    if (rest) hit = true; keep.push(rest);
  }
  if (!hit) return g; const out = new THREE.BufferGeometry(); let o = 6;
  for (const [name, a] of A) { const l = []; keep.forEach((r, k) => { if (!r) for (let j = 0; j < a.itemSize * 3; j++) l.push(a.array[k * 3 * a.itemSize + j]); else for (const p of r) for (let i = 1; i + 1 < p.length; i++) for (const q of [p[0], p[i], p[i + 1]]) for (let j = 0; j < a.itemSize; j++) l.push(q[o + j]); }); out.setAttribute(name, new THREE.Float32BufferAttribute(l, a.itemSize)); o += a.itemSize; }
  return out;
}
// the box round each vestibule as seen from the room: [middle x, y, width, depth, turn] of its three walls, and whether a place lies in or close to one
export const boxes = (id) => OPENINGS.filter((q) => q.id === id && !q.own).flatMap((q) => { const X = reach(q) + 0.09, D = (q.deep ?? DEEP) + 0.12, a = Math.atan2(q.t[1], q.t[0]), P = (s, o) => [q.x + q.t[0] * s + q.nx * o, q.y + q.t[1] * s + q.ny * o]; return [[...P(-X, -D / 2 - 0.05), 0.12, D, a], [...P(X, -D / 2 - 0.05), 0.12, D, a], [...P(0, -D), 2 * X + 0.12, 0.12, a]]; });
export const taken = (id, x, y, r) => OPENINGS.some((q) => { if (q.id !== id || q.own) return false; const s = (x - q.x) * q.t[0] + (y - q.y) * q.t[1], o = (x - q.x) * q.nx + (y - q.y) * q.ny; return Math.abs(s) < reach(q) + r && o > -(q.deep ?? DEEP) - r; });
