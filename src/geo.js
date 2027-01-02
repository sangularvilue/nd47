// Low-level geometry helpers. Plan coordinates are [x east, y north]; world is (x, height, -y).
import * as THREE from 'three';

// A growing list of 32-bit floats. Plain arrays of numbers take twice the room, and a phone's browser kills a tab that takes too much.
export class Floats {
  constructor() { this.a = new Float32Array(192); this.length = 0; }
  room(n) { const need = this.length + n; if (need > this.a.length) { const b = new Float32Array(Math.max(need, Math.ceil(this.a.length * 1.6))); b.set(this.a.subarray(0, this.length)); this.a = b; } }
  push(...v) { this.room(v.length); for (let i = 0; i < v.length; i++) this.a[this.length++] = v[i]; }
  pad(n) { if (n <= this.length) return; this.room(n - this.length); this.a.fill(0, this.length, n); this.length = n; }
  view() { return this.a.subarray(0, this.length); }
  take() { const r = this.a.slice(0, this.length); this.a = null; return r; } // hands the numbers over; the list is empty and closed after it
}

export class GeoBuilder {
  constructor(edges = false) { this.pos = new Floats(); this.nor = new Floats(); this.uv = new Floats(); this.col = new Floats(); this.edges = edges; this.ed = new Floats(); }
  // Triangle with flat normal; points are THREE.Vector3-like arrays [x,y,z]
  tri(a, b, c, ua, ub, uc, color = [1, 1, 1]) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const P = this.pos, N = this.nor, U = this.uv, C = this.col; P.room(9); N.room(9); U.room(6); C.room(9); let i = P.length, j = U.length;
    for (const p of [a, b, c]) { P.a[i] = p[0]; N.a[i] = nx; C.a[i++] = color[0]; P.a[i] = p[1]; N.a[i] = ny; C.a[i++] = color[1]; P.a[i] = p[2]; N.a[i] = nz; C.a[i++] = color[2]; }
    for (const p of [ua, ub, uc]) { U.a[j++] = p[0]; U.a[j++] = p[1]; } P.length = N.length = C.length = i; U.length = j;
  }
  quad(a, b, c, d, ua, ub, uc, ud, color) { this.tri(a, b, c, ua, ub, uc, color); this.tri(a, c, d, ua, uc, ud, color); }
  // the same with its edges measured, for the edge rounding in limestone(): fl = left (a-d), right (b-c), bottom (a-b), top (d-c), 0 where the face runs on or meets a wall; a fifth 1: not on phones
  face(a, b, c, d, color, fl = [1, 1, 1, 1]) {
    this.quad(a, b, c, d, [0, 0], [1, 0], [1, 1], [0, 1], color); if (!this.edges || (fl[4] && GeoBuilder.lite)) return;
    const e = this.ed, l = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), w = l(a, b), h = l(a, d), u = fl[0] ? 0 : 100, v = fl[2] ? 0 : 100, W = w + u + (fl[1] ? 0 : 100), H = h + v + (fl[3] ? 0 : 100);
    e.pad((this.count - 6) * 4); for (const [x, y] of [[0, 0], [w, 0], [w, h], [0, 0], [w, h], [0, h]]) e.push(u + x, v + y, W, H);
  }
  static lite = false;
  // a quad with a normal at each corner
  smooth(P, N, color) { const [a, b, c, d] = P; this.quad(a, b, c, d, [0, 0], [1, 0], [1, 1], [0, 1], color); let k = this.nor.length - 18; for (const i of [0, 1, 2, 0, 2, 3]) for (const x of N[i]) this.nor.a[k++] = x; }
  // facade cell frame for every vertex added since the last call: [x, y, z, bay, dx, dz, 0, floor, y0, y1]
  frame(f) { const c = this.cell || (this.cell = new Floats()); while (c.length < this.pos.length / 3 * 10) c.push(...f); }
  get count() { return this.pos.length / 3; } // still true after build()
  build(sphere = true) { // false: for who cuts it into tiles at once, which have spheres of their own
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.take(), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.take(), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv.take(), 2));
    g.setAttribute('color', new THREE.BufferAttribute(this.col.take(), 3));
    if (this.cell) { this.frame([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); const pick = (o, n) => { const a = new Float32Array(this.count * n); for (let i = 0; i < this.count; i++) for (let k = 0; k < n; k++) a[i * n + k] = this.cell.a[i * 10 + o + k]; return new THREE.BufferAttribute(a, n); }; g.setAttribute('aOrg', pick(0, 4)); g.setAttribute('aDir', pick(4, 4)); g.setAttribute('aSpan', pick(8, 2)); this.cell = null; }
    if (this.edges) { this.ed.pad(this.count * 4); g.setAttribute('aEd', new THREE.BufferAttribute(this.ed.take(), 4)); g.deleteAttribute('uv'); } // stone from world position: no uv
    if (sphere) g.computeBoundingSphere();
    return g;
  }
}

// closer than r? Asked of thousands of trees in a row: Math.hypot is slow, and hardly one is near enough to need it
export const closer = (x, y, a, b, r) => { const u = x - a, v = y - b; return u < r && u > -r && v < r && v > -r && Math.hypot(u, v) < r; };

export const W = (p, h) => [p[0], h, -p[1]];
export function area(r) { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return s / 2; }
export function centroid(r) { let x = 0, y = 0; for (const p of r) { x += p[0]; y += p[1]; } return [x / r.length, y / r.length]; }
export function pip(pt, r) {
  const n = r.length, x = pt[0], y = pt[1]; if (!n) return false; let c = false, q = r[n - 1], above = q[1] > y; // asked millions of times while loading: nothing is taken apart unless an edge crosses the height of the point
  for (let i = 0; i < n; i++) { const p = r[i], up = p[1] > y; if (up !== above) { if (x < ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]) + p[0]) c = !c; above = up; } q = p; }
  return c;
}
export function inPoly(pt, outer, holes = []) { if (!pip(pt, outer)) return false; for (const h of holes) if (pip(pt, h)) return false; return true; }

// Triangulate a polygon with holes into horizontal faces at height h.
export function capPoly(gb, outer, holes, h, uvScale, color, up = true, uvFn = null) {
  const contour = outer.map((p) => new THREE.Vector2(p[0], p[1]));
  const hs = (holes || []).map((r) => r.map((p) => new THREE.Vector2(p[0], p[1])));
  let faces;
  try { faces = THREE.ShapeUtils.triangulateShape(contour, hs); } catch (e) { return; }
  const all = contour.concat(...hs);
  for (const [i, j, k] of faces) {
    let a = all[i], b = all[j], c = all[k];
    const cr = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if ((cr < 0) === up) { const t = b; b = c; c = t; }
    const uv = uvFn || ((p) => [p.x / uvScale, p.y / uvScale]);
    gb.tri([a.x, h, -a.y], [b.x, h, -b.y], [c.x, h, -c.y], uv(a), uv(b), uv(c), color);
  }
}

// Convex hull + minimum-area oriented bounding rectangle
export function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
export function obb(pts) {
  const h = hull(pts);
  let best = null;
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue;
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
    let mnu = Infinity, mxu = -Infinity, mnv = Infinity, mxv = -Infinity;
    for (const p of h) { const u = p[0] * ux + p[1] * uy, v = -p[0] * uy + p[1] * ux; mnu = Math.min(mnu, u); mxu = Math.max(mxu, u); mnv = Math.min(mnv, v); mxv = Math.max(mxv, v); }
    const A = (mxu - mnu) * (mxv - mnv);
    if (!best || A < best.A) best = { A, ux, uy, mnu, mxu, mnv, mxv };
  }
  if (!best) return null;
  let { ux, uy, mnu, mxu, mnv, mxv } = best;
  let hu = (mxu - mnu) / 2, hv = (mxv - mnv) / 2;
  const cu = (mxu + mnu) / 2, cv = (mxv + mnv) / 2;
  const c = [cu * ux - cv * uy, cu * uy + cv * ux];
  // ensure u is the long axis
  if (hv > hu) { [hu, hv] = [hv, hu]; [ux, uy] = [-uy, ux]; }
  return { c, u: [ux, uy], v: [-uy, ux], hu, hv, A: best.A };
}

// Inset a CCW ring by d (inward). Returns null if the result degenerates.
export function inset(ring, d) {
  const n = ring.length, out = [];
  for (let i = 0; i < n; i++) {
    const p0 = ring[(i - 1 + n) % n], p1 = ring[i], p2 = ring[(i + 1) % n];
    const e0 = norm([p1[0] - p0[0], p1[1] - p0[1]]), e1 = norm([p2[0] - p1[0], p2[1] - p1[1]]);
    const n0 = [-e0[1], e0[0]], n1 = [-e1[1], e1[0]]; // left normals (inward for CCW)
    const bis = norm([n0[0] + n1[0], n0[1] + n1[1]]);
    const cos = bis[0] * n1[0] + bis[1] * n1[1];
    let m = d / Math.max(cos, 0.25);
    out.push([p1[0] + bis[0] * m, p1[1] + bis[1] * m]);
  }
  const a0 = area(ring), a1 = area(out);
  if (a1 <= 0 || a1 < a0 * 0.18) return null;
  // reject self-intersections
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    if (segX(out[i], out[(i + 1) % n], out[j], out[(j + 1) % n])) return null;
  }
  // each vertex must move inward roughly the same amount; reject flipped edges
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n], c = out[i], e = out[(i + 1) % n];
    if ((b[0] - a[0]) * (e[0] - c[0]) + (b[1] - a[1]) * (e[1] - c[1]) <= 0) return null;
  }
  return out;
}
export function outset(ring, d) {
  const n = ring.length, out = [];
  for (let i = 0; i < n; i++) {
    const p0 = ring[(i - 1 + n) % n], p1 = ring[i], p2 = ring[(i + 1) % n];
    const e0 = norm([p1[0] - p0[0], p1[1] - p0[1]]), e1 = norm([p2[0] - p1[0], p2[1] - p1[1]]);
    const n0 = [e0[1], -e0[0]], n1 = [e1[1], -e1[0]];
    const bis = norm([n0[0] + n1[0], n0[1] + n1[1]]);
    const cos = bis[0] * n1[0] + bis[1] * n1[1];
    const m = d / Math.max(cos, 0.35);
    out.push([p1[0] + bis[0] * m, p1[1] + bis[1] * m]);
  }
  return out;
}
export function norm(v) { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; }
function segX(a, b, c, d) {
  const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b) && o(a, b, c) !== 0 && o(c, d, a) !== 0;
}

// Ray from centre c at angle t intersected with ring; returns farthest hit distance.
export function rayRing(c, t, ring) {
  const dx = Math.cos(t), dy = Math.sin(t);
  let best = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x1, y1] = ring[j], [x2, y2] = ring[i];
    const ex = x2 - x1, ey = y2 - y1;
    const den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
    const s = ((x1 - c[0]) * ey - (y1 - c[1]) * ex) / den;
    const u = ((x1 - c[0]) * dy - (y1 - c[1]) * dx) / den;
    if (s > 0 && u >= 0 && u <= 1) best = Math.max(best, s);
  }
  return best;
}

// Simple deterministic hash
export function hash1(n) { let h = (n * 374761393) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
// a whole number below 2^18 from a place on the ground (to 10 cm): a tree keeps its kind, size and turn whatever else is added to or taken from the list. t.key: the place it was surveyed at, kept when it is moved
export function placeKey(t) { if (t.key != null) return t.key; let h = Math.imul(Math.round(t[0] * 10), 73856093) ^ Math.imul(Math.round(t[1] * 10), 19349663); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); return ((h ^ (h >>> 13)) >>> 0) & 262143; }
export { mulberry } from './rand.js';
