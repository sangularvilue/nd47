// The finished plan, packed: every slab, edge, seam and piece of ironwork of the campus as flat arrays sorted by 32 m tile, and the code that turns one tile
// into triangles. Nothing here allocates while it works, and it stops after any item, so a tile can be built a millisecond at a time. No three.js: node can test it.
import { KIND, rnd } from './plan.js';
import { PITCH } from './joints.js';

export const TILE = 32, LIFT = 0.030; // slabs stand this far above the turf's soil line [m], give or take what each has settled
export const JOINT = PITCH;
export const MAXV = 65535, MAXI = MAXV * 3, SLOTS = 128; // vertices and indices of the largest tile; tiles alive at once
const SLAB = 0, FLAT = 1, RAW = 2, EDGE = 3, SEAM = 4, C = 14, Fr = 8; // item types; numbers per cell and per frame
// the seed keeps ten bits after the point, so the tile's slot can ride on the same float without disturbing it
export const seeded = (kind, h) => kind + (20 + Math.floor(950 * h)) / 1024;

class Buf { // typed array that grows while packing
  constructor(T, n = 1024) { this.T = T; this.a = new T(n); this.n = 0; }
  push(v) { if (this.n === this.a.length) { const b = new this.T(this.n * 2); b.set(this.a); this.a = b; } this.a[this.n++] = v; }
  done() { return this.a.slice(0, this.n); }
}

// ---------- plan polygons in flat arrays: n points, x y x y ... ----------
export function clip(P, n, out, a, b, c) { // part of P where a x + b y <= c
  let m = 0, x0 = P[0], y0 = P[1], d = a * x0 + b * y0 - c; const fx = x0, fy = y0, fd = d;
  for (let i = 1; i <= n; i++) {
    let x = fx, y = fy, e = fd; if (i < n) { x = P[2 * i]; y = P[2 * i + 1]; e = a * x + b * y - c; }
    if (d <= 0) { out[m++] = x0; out[m++] = y0; } if ((d < 0 && e > 0) || (d > 0 && e < 0)) { const t = d / (d - e); out[m++] = x0 + (x - x0) * t; out[m++] = y0 + (y - y0) * t; }
    x0 = x; y0 = y; d = e;
  } return m / 2;
}
const area = (P, n) => { let s = 0; for (let i = 0, j = n - 1; i < n; j = i++) s += P[2 * j] * P[2 * i + 1] - P[2 * i] * P[2 * j + 1]; return s / 2; };
const range = (P, n, k, max) => { let v = P[k]; for (let i = 1; i < n; i++) { const w = P[2 * i + k]; if (max ? w > v : w < v) v = w; } return v; };

// ---------- how far each panel stands off its nominal height ----------
// Neighbours share the lie of the joint between them, so a step has one height along the whole joint: a millimetre or three as a rule, one or two centimetres at one joint in thirty.
const jointStep = (id, j) => { const k = id * 131 + j * 17, h = rnd(k + 3), v = h > 0.967 ? 0.011 + 0.009 * rnd(k + 7) : 0.0008 + 0.0050 * h * h; return rnd(k + 5) < 0.5 ? -v : v; };
const lie = (id, j, t) => { const k = id * 131 + j * 17; return (rnd(k) - 0.5) * 0.006 + (t < -2 ? -2 : t > 2 ? 2 : t) * (rnd(k + 9) - 0.5) * 0.004; };
export function panelRise(id, j, s, t, sp) { let u = s / sp - j; u = u < 0 ? 0 : u > 1 ? 1 : u; return (lie(id, j, t) + jointStep(id, j) / 2) * (1 - u) + (lie(id, j + 1, t) - jointStep(id, j + 1) / 2) * u; }

export class Store {
  // terrain: the lidar grid; maps: the ground's distance map; relief: slabs cut into panels, with edges
  constructor(terrain, maps, bounds, relief) {
    Object.assign(this, { T: terrain, maps, relief, X: Math.floor(bounds[0] / TILE) * TILE, Y: Math.floor(bounds[1] / TILE) * TILE }); this.nx = Math.ceil((bounds[2] - this.X) / TILE); this.ny = Math.ceil((bounds[3] - this.Y) / TILE);
    this.b = { cell: new Buf(Float64Array), id: new Buf(Int32Array), frame: new Buf(Float64Array), type: new Buf(Uint8Array), ref: new Buf(Int32Array), at: new Buf(Uint32Array), n: new Buf(Uint8Array), flag: new Buf(Uint8Array), tile: new Buf(Uint32Array), v: new Buf(Float32Array, 65536) }; this.raws = [];
    // the work bench: one tile's worth of vertices, and room for the polygon under the knife
    this.P = new Float32Array(MAXV * 3); this.N = new Int8Array(MAXV * 4); this.F = new Float32Array(MAXV * 4); this.D = new Int8Array(MAXV * 4); this.I = new Uint16Array(MAXI); this.J = new Uint16Array(MAXI);
    this.nv = this.ni = this.nj = 0; this.d = new Float64Array(3); this.nor = new Float64Array(3); this.box = new Float64Array(6); this.k = Array.from({ length: 9 }, () => new Float64Array(256)); this.saw = new Float64Array(3);
  }
  // ---- packing ----
  cell(q) { const B = this.b.cell, na = [q.A[1], -q.A[0]], nb = [q.B[1], -q.B[0]], la = Math.hypot(...na), lb = Math.hypot(...nb); for (const v of [...q.a, ...q.b, ...q.d, na[0] / la, na[1] / la, nb[0] / lb, nb[1] / lb, q.r, q.R, q.c.w / 2, seeded(q.c.kind, rnd(q.c.id * 7 + 1))]) B.push(v); this.b.id.push(q.c.id); this.b.id.push(q.c.kind); return (q.idx = this.b.id.n / 2 - 1); }
  frame(dx, dy, r0, o0, k, hw, kk, up) { for (const v of [dx, dy, r0, o0, k, hw, kk, up]) this.b.frame.push(v); return this.b.frame.n / Fr - 1; }
  tileAt(x, y) { const i = Math.floor((x - this.X) / TILE), j = Math.floor((y - this.Y) / TILE); return i < 0 || j < 0 || i >= this.nx || j >= this.ny ? -1 : j * this.nx + i; }
  item(type, ref, flag, tile, pts) { if (tile < 0) return; const b = this.b; b.type.push(type); b.ref.push(ref); b.flag.push(flag); b.tile.push(tile); b.at.push(b.v.n / 2); b.n.push(pts.length); for (const p of pts) { b.v.push(p[0]); b.v.push(p[1]); } }
  poly(type, ref, flag, pts) { // a polygon, shared out among the tiles it lies in
    let A = [], B = [], n = pts.length; for (const p of pts) A.push(p[0], p[1]); const i0 = Math.floor(range(A, n, 0) / TILE), i1 = Math.floor(range(A, n, 0, 1) / TILE), j0 = Math.floor(range(A, n, 1) / TILE), j1 = Math.floor(range(A, n, 1, 1) / TILE);
    if (i0 === i1 && j0 === j1) return this.item(type, ref, flag, this.tileAt((i0 + 0.5) * TILE, (j0 + 0.5) * TILE), pts);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { B = []; let m = clip(A, n, B, -1, 0, -i * TILE); const c = []; m = clip(B, m, c, 1, 0, (i + 1) * TILE); if (m < 3) continue; B = []; m = clip(c, m, B, 0, -1, -j * TILE); if (m < 3) continue; const e = []; m = clip(B, m, e, 0, 1, (j + 1) * TILE); if (m < 3 || area(e, m) < 1e-4) continue; const Q = []; for (let k = 0; k < m; k++) Q.push([e[2 * k], e[2 * k + 1]]); this.item(type, ref, flag, this.tileAt((i + 0.5) * TILE, (j + 0.5) * TILE), Q); }
  }
  slab(P, q, flag) { this.poly(SLAB, q.idx, flag, P); } // flag 1: outline from the quad's own plan, 2: corner filler, 3: the last panel before another walk, without a joint down its middle
  flat(P, frame) { this.poly(FLAT, frame, 0, P); }
  edge(e) { this.item(EDGE, e.cell.idx, 0, this.tileAt((e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2), [e.a, e.b, e.n]); }
  seam(e) { this.item(SEAM, e.cell.idx, 0, this.tileAt((e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2), [e.a, e.b]); }
  raw(x, y, r) { this.raws.push(r); this.item(RAW, this.raws.length - 1, 0, this.tileAt(x, y), []); }
  // sort by tile, surfaces first, and let go of everything only packing needed
  seal() {
    const b = this.b, n = b.type.n, nt = this.nx * this.ny, start = new Uint32Array(nt + 1), at = new Uint32Array(nt), order = new Uint32Array(n), ty = b.type.a, tl = b.tile.a; for (let i = 0; i < n; i++) start[tl[i] + 1]++; for (let i = 0; i < nt; i++) { start[i + 1] += start[i]; at[i] = start[i]; }
    for (let k = SLAB; k <= SEAM; k++) for (let i = 0; i < n; i++) if (ty[i] === k) order[at[tl[i]]++] = i;
    const take = (B) => { const o = new B.T(n); for (let i = 0; i < n; i++) o[i] = B.a[order[i]]; return o; }; this.start = start; this.type = take(b.type); this.ref = take(b.ref); this.at = take(b.at); this.n = take(b.n); this.flag = take(b.flag); this.v = b.v.done(); this.c = b.cell.done(); this.id = b.id.done(); this.f = b.frame.done(); this.b = null;
    this.z = new Float32Array(nt); for (let j = 0, k = 0; j < this.ny; j++) for (let i = 0; i < this.nx; i++, k++) this.z[k] = this.T.h(this.X + (i + 0.5) * TILE, this.Y + (j + 0.5) * TILE); return this;
  }
  get bytes() { let n = 0; for (const k in this) { const a = this[k]; if (ArrayBuffer.isView(a)) n += a.byteLength; } for (const a of this.k) n += a.byteLength; return n; }

  // ---- reading the plan ----
  run(c, x, y) { const A = this.c, o = c * C, da = (x - A[o]) * A[o + 6] + (y - A[o + 1]) * A[o + 7], db = (A[o + 2] - x) * A[o + 8] + (A[o + 3] - y) * A[o + 9], w = da + db; let f = 0.5; if (w > 1e-6) { f = da / w; f = f < -3 ? -3 : f > 4 ? 4 : f; } return A[o + 10] + A[o + 11] * f; }
  off(c, x, y) { const A = this.c, o = c * C; return (y - A[o + 1]) * A[o + 4] - (x - A[o]) * A[o + 5]; }
  sawn(c, e) { const A = this.c, o = c * C, f = (e - A[o + 10]) / A[o + 11], g = 1 - f, x = g * A[o + 6] + f * A[o + 8], y = g * A[o + 7] + f * A[o + 9], l = Math.sqrt(x * x + y * y) || 1, S = this.saw; S[0] = x / l; S[1] = y / l; S[2] = (g * (A[o] * A[o + 6] + A[o + 1] * A[o + 7]) + f * (A[o + 2] * A[o + 8] + A[o + 3] * A[o + 9])) / l; }
  dist(x, y) { // distances to walk, road and paving into this.d, as GroundMaps.at() gives them
    const M = this.maps, o = this.d, u = (x - M.X0) * M.S - 0.5, v = (y - M.Y0) * M.S - 0.5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j; if (i < 0 || j < 0 || i >= M.W - 1 || j >= M.H - 1) { o[0] = o[1] = o[2] = 2; return; }
    const A = M.A, k = (j * M.W + i) * 4, w = M.W * 4; for (let c = 0; c < 3; c++) o[c] = (0.5 - ((A[k + c] * (1 - f) + A[k + 4 + c] * f) * (1 - g) + (A[k + w + c] * (1 - f) + A[k + w + 4 + c] * f) * g) / 255) * 4;
  }
  curb() { const f = this.d[1] / 0.35; return f < 0 ? 0 : f > 1 ? 1 : f; } // walks ramp down to meet a road
  top(c, x, y, j = -1) { // world height of a slab's surface; j: the panel meant, where a point lies on the joint between two
    const g = this.T.h(x, y); this.dist(x, y); const f = this.curb(); if (this.id[2 * c + 1] !== KIND.concrete) return g + LIFT * 0.7 * f;
    const sp = JOINT(this.c[c * C + 12]), s = this.run(c, x, y); return g + f * (LIFT + panelRise(this.id[2 * c], j < 0 ? Math.floor(s / sp) : j, s, this.off(c, x, y), sp));
  }
  // height of the slab, paver or plate that lies at a point, or null where none does. Each tile sorts its pieces into bins of 2 m the first time it is asked
  rest(x, y) {
    const t = this.tileAt(x, y); if (t < 0 || this.start[t] === this.start[t + 1]) return null; const B = TILE / 2, V = this.v, bins = (this.bins ||= new Map()); let l = bins.get(t);
    if (!l) { bins.set(t, l = Array.from({ length: B * B }, () => [])); const X = this.X + (t % this.nx) * TILE, Y = this.Y + Math.floor(t / this.nx) * TILE, c = (v) => Math.max(0, Math.min(B - 1, Math.floor(v / 2)));
      for (let i = this.start[t]; i < this.start[t + 1]; i++) { if (this.type[i] !== SLAB && this.type[i] !== FLAT) continue; const a = this.at[i] * 2, P = V.subarray(a, a + this.n[i] * 2), n = this.n[i]; for (let q = c(range(P, n, 0) - X), q1 = c(range(P, n, 0, 1) - X); q <= q1; q++) for (let r = c(range(P, n, 1) - Y), r1 = c(range(P, n, 1, 1) - Y); r <= r1; r++) l[r * B + q].push(i); } }
    let best = null; const X = x - this.X, Y = y - this.Y; for (const i of l[Math.floor((Y % TILE) / 2) * B + Math.floor((X % TILE) / 2)]) {
      const a = this.at[i] * 2, n = this.n[i]; let s = 0, k = 0; for (; k < n; k++) { const p = a + 2 * k, q = a + 2 * ((k + 1) % n), z = (V[q] - V[p]) * (y - V[p + 1]) - (V[q + 1] - V[p + 1]) * (x - V[p]); if (Math.abs(z) < 1e-7) continue; if (s && z > 0 !== s > 0) break; s = z; } if (k < n) continue;
      let h; if (this.type[i] === SLAB) h = this.top(this.ref[i], x, y); else { const up = this.f[this.ref[i] * Fr + 7]; this.dist(x, y); h = this.T.h(x, y) + (up || LIFT * this.curb()); } if (best == null || h > best) best = h; }
    return best;
  }
  normal(x, y) { // terrain normal, blended the way the ground mesh blends it
    const T = this.T, d = T.d, W = T.W, fx = (x - T.x0) / T.cs - 0.5, fy = (y - T.y0) / T.cs - 0.5, c = Math.max(1, Math.min(T.W - 3, Math.floor(fx))), r = Math.max(1, Math.min(T.H - 3, Math.floor(fy))), u = Math.max(0, Math.min(1, fx - c)), v = Math.max(0, Math.min(1, fy - r)); let gx = 0, gy = 0;
    for (let m = 0; m < 4; m++) { const i = m & 1, j = m >> 1, w = (i ? u : 1 - u) * (j ? v : 1 - v), k = (r + j) * W + c + i; gx += w * (d[k + 1] - d[k - 1]) / 4; gy += w * (d[k + W] - d[k - W]) / 4; }
    const l = Math.sqrt(gx * gx + gy * gy + 1), n = this.nor; n[0] = -gx / l; n[1] = 1 / l; n[2] = gy / l;
  }

  // ---- building ----
  begin(slot) { this.nv = this.ni = this.nj = 0; this.slot = slot * 16; const b = this.box; b[0] = b[1] = b[2] = 1e9; b[3] = b[4] = b[5] = -1e9; }
  vert(x, z, y, n0, n1, n2, s, t, hw, kk, dx, dy, low, apron) {
    const i = this.nv, a = i * 3, k = i * 4, P = this.P, N = this.N, F = this.F, D = this.D, b = this.box, w = -y; if (i >= MAXV) throw new Error('walk tile too large'); this.nv++;
    P[a] = x; P[a + 1] = z; P[a + 2] = w; N[k] = n0 * 127; N[k + 1] = n1 * 127; N[k + 2] = n2 * 127; F[k] = s; F[k + 1] = t; F[k + 2] = hw; F[k + 3] = kk + this.slot; D[k] = dx * 127; D[k + 1] = dy * 127; D[k + 2] = low * 127; D[k + 3] = apron * 127;
    if (x < b[0]) b[0] = x; if (z < b[1]) b[1] = z; if (w < b[2]) b[2] = w; if (x > b[3]) b[3] = x; if (z > b[4]) b[4] = z; if (w > b[5]) b[5] = w; return i;
  }
  rim(a, b, c) { const J = this.J, n = this.nj; J[n] = a; J[n + 1] = b; J[n + 2] = c; this.nj = n + 3; }
  // lay a polygon on the terrain's own triangles
  drape(P, n, type, ref, hw, kk, j, e) {
    const T = this.T, g = T.cs, X = T.x0 + g / 2, Y = T.y0 + g / 2, K = this.k, K0 = K[5], K1 = K[6], K2 = K[7], K3 = K[8], x0 = range(P, n, 0), x1 = range(P, n, 0, 1);
    for (let i = Math.floor((x0 - X) / g), ie = Math.floor((x1 - X - 1e-9) / g); i <= ie; i++) {
      let m = clip(P, n, K0, -1, 0, -(X + i * g)); if (m < 3) continue; m = clip(K0, m, K1, 1, 0, X + (i + 1) * g); if (m < 3) continue; const y0 = range(K1, m, 1), y1 = range(K1, m, 1, 1);
      for (let r = Math.floor((y0 - Y) / g), re = Math.floor((y1 - Y - 1e-9) / g); r <= re; r++) {
        let q = clip(K1, m, K0, 0, -1, -(Y + r * g)); if (q < 3) continue; q = clip(K0, q, K2, 0, 1, Y + (r + 1) * g); if (q < 3) continue; const k = X + i * g + Y + r * g + g;
        const u = clip(K2, q, K3, 1, 1, k); if (u > 2 && area(K3, u) > 2e-5) this.facet(K3, u, type, ref, hw, kk, j, e); const w = clip(K2, q, K3, -1, -1, -k); if (w > 2 && area(K3, w) > 2e-5) this.facet(K3, w, type, ref, hw, kk, j, e);
      }
    }
  }
  facet(Q, n, type, ref, hw, kk, j, e) { // one convex piece within one terrain triangle
    const d = this.d, N = this.nor, A = this.c, o = type === FLAT ? 0 : ref * C, fr = this.f, p = type === FLAT ? ref * Fr : 0, up = type === FLAT ? fr[p + 7] : 0; if (type !== SEAM && !up) { let cx = 0, cy = 0; for (let i = 0; i < n; i++) { cx += Q[2 * i]; cy += Q[2 * i + 1]; } this.dist(cx / n, cy / n); if (d[1] < -1.1 || ((kk < 1 || kk >= 2) && (hw > 0 || hw < -40) && d[2] < -1.1)) return; }
    const v0 = this.nv; for (let i = 0; i < n; i++) {
      const x = Q[2 * i], y = Q[2 * i + 1]; this.normal(x, y); let z, s = 0, t = 0, dx = A[o + 4], dy = A[o + 5];
      if (type === SLAB) { z = this.top(ref, x, y, j); s = this.run(ref, x, y); if (j >= 0) s = Math.max(j * e + 1e-4, Math.min((j + 1) * e - 1e-4, s)); t = this.off(ref, x, y); }
      else if (type === SEAM) { const c = this.mid; z = this.top(ref, x, y) + 0.003; t = (x - c[0]) * c[2] + (y - c[1]) * c[3] < 0 ? -1 : 1; dx = c[2] * t; dy = c[3] * t; } // the way out of the seam: surface.js keeps it a pixel wide
      else { dx = fr[p]; dy = fr[p + 1]; s = (x * dx + y * dy - fr[p + 2]) * fr[p + 4]; t = (y * dx - x * dy - fr[p + 3]) * fr[p + 4]; this.dist(x, y); z = this.T.h(x, y) + (up || LIFT * this.curb()); }
      this.vert(x, z, y, N[0], N[1], N[2], s, t, hw, kk, dx, dy, 0, 0);
    }
    if (type === SEAM) for (let i = 2; i < n; i++) this.rim(v0, v0 + i - 1, v0 + i); else for (let i = 2; i < n; i++) { this.I[this.ni++] = v0; this.I[this.ni++] = v0 + i - 1; this.I[this.ni++] = v0 + i; }
  }
  // build item i of the sorted list
  put(i) {
    const type = this.type[i], ref = this.ref[i], n = this.n[i], V = this.v, a = this.at[i] * 2, K = this.k;
    if (type === EDGE) return this.lip(ref, V[a], V[a + 1], V[a + 2], V[a + 3], V[a + 4], V[a + 5]);
    if (type === RAW) { const r = this.raws[ref], v0 = this.nv; for (let k = 0; k < r.v.length; k += 14) this.vert(r.v[k], r.v[k + 1], r.v[k + 2], r.v[k + 3], r.v[k + 4], r.v[k + 5], r.v[k + 6], r.v[k + 7], r.v[k + 8], r.v[k + 9], r.v[k + 10], r.v[k + 11], r.v[k + 12], r.v[k + 13]); for (let k = 0; k < r.i.length; k++) this.I[this.ni++] = v0 + r.i[k]; return; }
    let R = K[0]; if (type === SEAM) { const x0 = V[a], y0 = V[a + 1], x1 = V[a + 2], y1 = V[a + 3], L = Math.hypot(x1 - x0, y1 - y0) || 1, wx = (y1 - y0) / L * 0.0055, wy = -(x1 - x0) / L * 0.0055; R[0] = x0 + wx; R[1] = y0 + wy; R[2] = x1 + wx; R[3] = y1 + wy; R[4] = x1 - wx; R[5] = y1 - wy; R[6] = x0 - wx; R[7] = y0 - wy; this.mid = [x0, y0, wx / 0.0055, wy / 0.0055]; return this.drape(R, 4, SEAM, ref, 9, 8.5, -1, 0); }
    for (let k = 0; k < 2 * n; k++) R[k] = V[a + k]; if (type === FLAT) return this.drape(R, n, FLAT, ref, this.f[ref * Fr + 5], this.f[ref * Fr + 6], -1, 0);
    const o = ref * C, w = this.c[o + 12], kk = this.c[o + 13], fl = this.flag[i], hw = fl === 1 ? -w : fl === 2 ? -50 - w : fl === 3 ? 50 + w : w; if (this.id[2 * ref + 1] !== KIND.concrete || !this.relief) return this.drape(R, n, SLAB, ref, hw, kk, -1, 0);
    // concrete: sawn at every joint. A corner piece belongs to the walk's last panel and is cast in one
    const sp = JOINT(w); if (fl === 2) return this.drape(R, n, SLAB, ref, hw, kk, Math.floor((this.c[o + 10] + this.c[o + 11] / 2) / sp), sp); const S = this.saw; let lo = 1e9, hi = -1e9, m = n; for (let k = 0; k < n; k++) { const s = this.run(ref, R[2 * k], R[2 * k + 1]); if (s < lo) lo = s; if (s > hi) hi = s; }
    let rest = R, next = K[1]; const part = K[2]; for (let j = Math.floor(lo / sp + 1e-4); m > 2; j++) {
      const e = (j + 1) * sp; if (e >= hi - 1e-3) { this.drape(rest, m, SLAB, ref, hw, kk, j, sp); break; }
      this.sawn(ref, e); const A = S[0], B = S[1], c = S[2], p = clip(rest, m, part, A, B, c); if (p > 2) this.drape(part, p, SLAB, ref, hw, kk, j, sp); m = clip(rest, m, next, -A, -B, -c); const t = rest; rest = next; next = t; if (p > 2) this.step(ref, part, p, A, B, c, j, e, hw, kk);
    }
  }
  step(ref, Q, n, a, b, c, j, e, hw, kk) { // the riser between two panels: the higher slab's own concrete, dirty where it meets the lower
    let i0 = -1, i1 = -1, t0 = 1e9, t1 = -1e9; for (let i = 0; i < n; i++) if (Math.abs(a * Q[2 * i] + b * Q[2 * i + 1] - c) < 1e-5) { const t = this.off(ref, Q[2 * i], Q[2 * i + 1]); if (t < t0) { t0 = t; i0 = i; } if (t > t1) { t1 = t; i1 = i; } } if (i0 < 0 || i0 === i1) return;
    const x0 = Q[2 * i0], y0 = Q[2 * i0 + 1], X = Q[2 * i1] - x0, Y = Q[2 * i1 + 1] - y0, m = Math.max(1, Math.ceil(Math.hypot(X, Y) / 0.9)), dx = this.c[ref * C + 4], dy = this.c[ref * C + 5];
    for (let i = 0; i < m; i++) {
      const xa = x0 + X * i / m, ya = y0 + Y * i / m, xb = x0 + X * (i + 1) / m, yb = y0 + Y * (i + 1) / m, h00 = this.top(ref, xa, ya, j), h01 = this.top(ref, xa, ya, j + 1), h10 = this.top(ref, xb, yb, j), h11 = this.top(ref, xb, yb, j + 1), up = h00 + h10 > h01 + h11, s = up ? 1 : -1, r = e - s * 0.03, ta = this.off(ref, xa, ya), tb = this.off(ref, xb, yb);
      const v = this.vert(xa, Math.min(h00, h01) - 0.002, ya, s * dx, 0.4, -s * dy, r, ta, hw, kk, dx, dy, 0.55, -1); this.vert(xb, Math.min(h10, h11) - 0.002, yb, s * dx, 0.4, -s * dy, r, tb, hw, kk, dx, dy, 0.55, -1); this.vert(xb, Math.max(h10, h11), yb, s * dx, 0.4, -s * dy, r, tb, hw, kk, dx, dy, 0.1, -1); this.vert(xa, Math.max(h00, h01), ya, s * dx, 0.4, -s * dy, r, ta, hw, kk, dx, dy, 0.1, -1); // -1: a riser, see surface.js
      this.rim(v, v + 2, v + 1); this.rim(v, v + 3, v + 2); this.rim(v, v + 1, v + 2); this.rim(v, v + 2, v + 3); // both ways: the slabs' edges are cut at different points, and through the hair between them the dark ground would show
    }
  }
  lip(ref, ax, ay, bx, by, nx, ny) { // slab side, broken where its panels are, so each length of arris belongs to one of them
    if (this.id[2 * ref + 1] !== KIND.concrete) return this.arris(ref, ax, ay, bx, by, nx, ny, 0); const sp = JOINT(this.c[ref * C + 12]), s0 = this.run(ref, ax, ay) / sp, s1 = this.run(ref, bx, by) / sp, up = s1 > s0; let u0 = 0;
    if (Math.abs(s1 - s0) > 1e-6) for (let j = up ? Math.ceil(s0) : Math.floor(s0); up ? j <= s1 : j >= s1; j += up ? 1 : -1) { const u = (j - s0) / (s1 - s0); if (u <= 0.002 || u >= 0.998) continue; this.arris(ref, ax + (bx - ax) * u0, ay + (by - ay) * u0, ax + (bx - ax) * u, ay + (by - ay) * u, nx, ny, sp); u0 = u; }
    this.arris(ref, ax + (bx - ax) * u0, ay + (by - ay) * u0, bx, by, nx, ny, sp);
  }
  arris(ref, ax, ay, bx, by, nx, ny, sp) { // rounded, then a face that runs down into the soil
    const o = ref * C, hw = this.c[o + 12], kk = this.c[o + 13], dx = this.c[o + 4], dy = this.c[o + 5], j = sp ? Math.floor(this.run(ref, (ax + bx) / 2, (ay + by) / 2) / sp) : -1, N = this.nor, v = this.nv;
    for (let e = 0; e < 2; e++) {
      const x = e ? bx : ax, y = e ? by : ay, g = this.T.h(x, y), u = this.top(ref, x, y, j) - g, s = this.run(ref, x, y), t = this.off(ref, x, y), far = 0.035 + 0.055 * rnd(Math.round(x * 41) + Math.round(y * 37) * 1009); this.normal(x, y); const n0 = N[0], n1 = N[1], n2 = N[2];
      for (let r = 0; r < 5; r++) { const d = r === 0 ? 0 : r === 1 ? 0.007 : r === 2 ? 0.012 : r === 3 ? 0.014 : far, h = r === 0 ? u : r === 1 ? u - 0.004 : r === 2 ? u - 0.013 : r === 3 ? 0.005 : 0.002, low = r === 0 ? 0 : r === 1 ? 0.25 : r === 2 ? 0.55 : r === 3 ? 1 : 0.9, w = r === 4 ? 0 : r === 3 ? 0.35 : low * 1.3, X = n0 + nx * w, Z = n2 - ny * w, l = Math.sqrt(X * X + n1 * n1 + Z * Z); this.vert(x + nx * d, g + h, y + ny * d, X / l, n1 / l, Z / l, s, t, hw, kk, dx, dy, low, r === 4 ? 1 : 0); }
    }
    for (let i = 0; i < 4; i++) { this.rim(v + i, v + 5 + i, v + i + 1); this.rim(v + 5 + i, v + 6 + i, v + i + 1); }
  }
}
