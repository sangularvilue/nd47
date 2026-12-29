// Bare-earth terrain from USGS 3DEP LiDAR (2 m grid). Heights are metres relative to DATUM.
import * as THREE from 'three';
import { pip, inPoly, Floats } from './geo.js';
import { FLIGHTS, onFlight, nosing, levelFlights, courtDist, toLocal } from './grotto/plan.js';

export const DATUM = 223.0; // ≈ median campus grade (ft ≈ 731.6)
// Global accessor so every module can place things on the ground: TER.h(x, y) with plan coords.
export const TER = { t: null, h: (x, y) => (TER.t ? TER.t.h(x, y) : 0) };
export const baseOf = (b) => (b.g != null ? b.g - DATUM : TER.h(b.c[0], b.c[1]));

// The lidar was flown while the Duncan Student Center was being built and has its open pit, 3.5 m deep, under the north half and along the north wall.
// Within this frame (x1, y1, x2, y2 in plan metres) the ground is drawn anew from the heights along the frame. For the Hall of Architecture see level().
const PITS = [[302, -486, 352, -428]];
export function fillPits(raw, W, cs, x0, y0) {
  for (const [ax, ay, bx, by] of PITS) {
    const c0 = Math.floor((ax - x0) / cs), r0 = Math.floor((ay - y0) / cs), c1 = Math.floor((bx - x0) / cs), r1 = Math.floor((by - y0) / cs), rim = []; if (c0 < 2 || r0 < 2 || (r1 + 2) * W > raw.length) continue;
    const mid = (c, r) => { const v = []; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const cc = c + i, rr = r + j; if (cc <= c0 || cc >= c1 || rr <= r0 || rr >= r1) v.push(raw[rr * W + cc]); } return v.sort((p, q) => p - q)[v.length >> 1]; };
    for (let c = c0; c <= c1; c++) rim.push([c, r0, mid(c, r0)], [c, r1, mid(c, r1)]); for (let r = r0 + 1; r < r1; r++) rim.push([c0, r, mid(c0, r)], [c1, r, mid(c1, r)]);
    for (let r = r0 + 1; r < r1; r++) for (let c = c0 + 1; c < c1; c++) { let s = 0, k = 0; for (const [i, j, h] of rim) { const w = 1 / ((c - i) ** 2 + (r - j) ** 2) ** 1.5; s += h * w; k += w; } raw[r * W + c] = s / k; }
  }
}

export class Terrain {
  constructor(buf, bounds) {
    const dv = new DataView(buf);
    this.W = dv.getUint32(0, true); this.H = dv.getUint32(4, true);
    const med = dv.getFloat32(8, true);
    this.cs = 2; this.x0 = bounds[0]; this.y0 = bounds[1];
    const n = this.W * this.H, raw = new Float32Array(n);
    for (let i = 0; i < n; i++) raw[i] = med + dv.getInt16(12 + i * 2, true) / 10 - DATUM;
    fillPits(raw, this.W, this.cs, this.x0, this.y0);
    // light 3×3 blur: LiDAR ground is noisy at 2 m and roads would visibly wobble
    this.d = new Float32Array(n);
    for (let r = 0; r < this.H; r++) for (let c = 0; c < this.W; c++) {
      let s = 0, k = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= this.H || cc >= this.W) continue; s += raw[rr * this.W + cc]; k++; }
      this.d[r * this.W + c] = s / k;
    }
  }
  h(x, y) {
    const fx = (x - this.x0) / this.cs - 0.5, fy = (y - this.y0) / this.cs - 0.5;
    const c = Math.max(0, Math.min(this.W - 2, Math.floor(fx))), r = Math.max(0, Math.min(this.H - 2, Math.floor(fy)));
    const tx = Math.max(0, Math.min(1, fx - c)), ty = Math.max(0, Math.min(1, fy - r));
    const i = r * this.W + c, d = this.d;
    // the same two triangles the mesh draws, so whatever stands on the ground touches it
    return tx + ty <= 1 ? d[i] + (d[i + 1] - d[i]) * tx + (d[i + this.W] - d[i]) * ty : d[i + this.W + 1] + (d[i + this.W] - d[i + this.W + 1]) * (1 - tx) + (d[i + 1] - d[i + this.W + 1]) * (1 - ty);
  }
  // The Grotto is a vertical rock face over a cave. The smoothed 2 m grid turns it into a bank, so put the level court and the cut back:
  // under the built wall and one sample of the grid beyond the end of the cave (so its slope starts behind the rock), beside it (south) only as far as the altar steps reach. What was there before stays known to uncut().
  cutGrotto() {
    const floor = this.h(-104, 3), was = this.was = new Map();
    for (let r = 0; r < this.H; r++) { const y = this.y0 + (r + 0.5) * this.cs; if (y < -8.5 || y > 16.5) continue;
      for (let c = 0; c < this.W; c++) { const x = this.x0 + (c + 0.5) * this.cs; if (x < -110 || x > (y > -3.6 && y < 10 ? -89.5 : -96)) continue; const i = r * this.W + c; if (this.d[i] > floor) { was.set(i, this.d[i]); this.d[i] = floor; } } }
    // nor may the lidar's slope run up under the flags at the edge of the court: they would fold
    for (let r = Math.floor((-14 - this.y0) / this.cs), re = r + 21; r < re; r++) for (let c = Math.floor((-128 - this.x0) / this.cs), ce = c + 19; c < ce; c++) { const i = r * this.W + c; if (this.d[i] > floor && courtDist(...toLocal(this.x0 + (c + 0.5) * this.cs, this.y0 + (r + 0.5) * this.cs)) < 1.7) { if (!was.has(i)) was.set(i, this.d[i]); this.d[i] = floor; } }
    // the steps on both sides are let into the slope: under and beside them the grid stays well below the treads, and src/grotto.js carries the hillside up to their edges
    levelFlights(floor, (x, y) => this.uncut(x, y));
    for (const f of FLIGHTS) for (let r = Math.floor((Math.min(f.foot[1], f.to[1]) - 8 - this.y0) / this.cs), re = r + Math.ceil((Math.abs(f.to[1] - f.foot[1]) + 16) / this.cs); r <= re; r++) for (let c = Math.floor((f.foot[0] - 6 - this.x0) / this.cs), ce = c + Math.ceil((f.to[0] - f.foot[0] + 12) / this.cs); c <= ce; c++) {
      const [s, t] = onFlight(f, this.x0 + (c + 0.5) * this.cs, this.y0 + (r + 0.5) * this.cs); if (Math.abs(t) > f.hw + (s < 0 ? 2.9 : 2.1) || s < -4.5 || s > f.L + 1.6) continue; const i = r * this.W + c, to = s < 3 ? floor : s > f.L - 1.2 ? f.z1 - 0.08 : nosing(f, s) - 0.34;
      if (this.d[i] > to) { if (!was.has(i)) was.set(i, this.d[i]); this.d[i] = to; } }
    return floor;
  }
  uncut(x, y) { // height as the lidar has it, without the Grotto's cut
    const fx = (x - this.x0) / this.cs - 0.5, fy = (y - this.y0) / this.cs - 0.5, c = Math.floor(fx), r = Math.floor(fy), tx = fx - c, ty = fy - r, at = (i) => this.was?.get(i) ?? this.d[i], i = r * this.W + c;
    return (at(i) * (1 - tx) + at(i + 1) * tx) * (1 - ty) + (at(i + this.W) * (1 - tx) + at(i + this.W + 1) * tx) * ty;
  }
  // Give every water body a level from its shoreline and carve a bed below it.
  carveWater(waterAreas) {
    for (const a of waterAreas) {
      const v = a.o.map((p) => this.h(p[0], p[1])).sort((p, q) => p - q);
      a.level = v[Math.floor(v.length * 0.2)] - 0.15;
    }
    for (const a of waterAreas) {
      let mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9;
      for (const [x, y] of a.o) { mnx = Math.min(mnx, x); mny = Math.min(mny, y); mxx = Math.max(mxx, x); mxy = Math.max(mxy, y); }
      const c0 = Math.max(0, Math.floor((mnx - this.x0) / this.cs)), c1 = Math.min(this.W - 1, Math.ceil((mxx - this.x0) / this.cs));
      const r0 = Math.max(0, Math.floor((mny - this.y0) / this.cs)), r1 = Math.min(this.H - 1, Math.ceil((mxy - this.y0) / this.cs));
      const deep = Math.abs(a.o.length) > 20 ? 2.5 : 0.8;
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const x = this.x0 + (c + 0.5) * this.cs, y = this.y0 + (r + 0.5) * this.cs;
        if (inPoly([x, y], a.o, a.hl)) this.d[r * this.W + c] = Math.min(this.d[r * this.W + c], a.level - deep);
      }
      if (a.o.length > 20) this.bank(a, r0 - 6, r1 + 6, c0 - 6, c1 + 6);
    }
  }
  // Shores: an even slope through the water line, so the lake edge is where ground and water really meet
  bank(a, r0, r1, c0, c1) {
    const rings = [a.o, ...(a.hl || [])], RNG = 9, w = c1 - c0 + 1, D = new Float32Array(w * (r1 - r0 + 1)).fill(RNG);
    for (const ring of rings) for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
      const [ax, ay] = ring[k], ex = ring[i][0] - ax, ey = ring[i][1] - ay, ll = ex * ex + ey * ey || 1e-6, C = (v) => Math.floor((v - this.x0) / this.cs), Q = (v) => Math.floor((v - this.y0) / this.cs);
      for (let r = Math.max(r0, Q(Math.min(ay, ay + ey) - RNG)); r <= Math.min(r1, Q(Math.max(ay, ay + ey) + RNG)); r++) for (let c = Math.max(c0, C(Math.min(ax, ax + ex) - RNG)); c <= Math.min(c1, C(Math.max(ax, ax + ex) + RNG)); c++) {
        const x = this.x0 + (c + 0.5) * this.cs - ax, y = this.y0 + (r + 0.5) * this.cs - ay, t = Math.max(0, Math.min(1, (x * ex + y * ey) / ll)), d = Math.hypot(x - ex * t, y - ey * t), q = (r - r0) * w + c - c0; if (d < D[q]) D[q] = d;
      }
    }
    for (let r = Math.max(0, r0); r <= Math.min(this.H - 1, r1); r++) for (let c = Math.max(0, c0); c <= Math.min(this.W - 1, c1); c++) {
      const d = D[(r - r0) * w + c - c0]; if (d >= RNG) continue; const i = r * this.W + c, inside = inPoly([this.x0 + (c + 0.5) * this.cs, this.y0 + (r + 0.5) * this.cs], a.o, a.hl);
      if (inside) this.d[i] = a.level - Math.min(2.5, 0.16 * d + 0.03 * d * d); else this.d[i] = Math.max(a.level + Math.min(0.13 * d, 0.45), Math.min(this.d[i], a.level + 0.13 * d + 0.075 * d * d));
    }
  }
  // Keep the terrain just below y inside a polygon (so interior floors never z-fight with grade)
  flatten(poly, y) {
    let mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9;
    for (const [x, yy] of poly) { mnx = Math.min(mnx, x); mny = Math.min(mny, yy); mxx = Math.max(mxx, x); mxy = Math.max(mxy, yy); }
    for (let r = Math.max(0, Math.floor((mny - this.y0) / this.cs)); r <= Math.min(this.H - 1, Math.ceil((mxy - this.y0) / this.cs)); r++)
      for (let c = Math.max(0, Math.floor((mnx - this.x0) / this.cs)); c <= Math.min(this.W - 1, Math.ceil((mxx - this.x0) / this.cs)); c++) {
        const x = this.x0 + (c + 0.5) * this.cs, yy = this.y0 + (r + 0.5) * this.cs;
        if (inPoly([x, yy], poly, [])) this.d[r * this.W + c] = Math.min(this.d[r * this.W + c], y);
      }
  }
  // Ground the survey caught dug up (a pit, a heap of earth): inside the box it runs straight from the north edge to the south edge, and over 10 m into what lies east and west
  level(x0, x1, y0, y1) {
    const c0 = Math.ceil((x0 - this.x0) / this.cs), c1 = Math.floor((x1 - this.x0) / this.cs), r0 = Math.ceil((y0 - this.y0) / this.cs), r1 = Math.floor((y1 - this.y0) / this.cs), W = this.W, d = this.d;
    for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) { const t = (r - r0) / (r1 - r0), w = Math.min(1, (Math.min(c - c0, c1 - c) + 1) * this.cs / 10), i = r * W + c; d[i] += w * (d[r0 * W + c] * (1 - t) + d[r1 * W + c] * t - d[i]); }
  }
  // Flatten a pad under each building so walls sit on level grade.
  padBuildings(buildings) {
    for (const b of buildings) {
      if (b.part || b.bt === 'roof') continue;
      b.base = b.g != null ? b.g - DATUM : this.h(b.c[0], b.c[1]);
    }
  }
  texture() {
    const t = new THREE.DataTexture(this.d, this.W, this.H, THREE.RedFormat, THREE.FloatType);
    t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
    return { tex: t, bounds: new THREE.Vector4(this.x0, this.y0, this.W * this.cs, this.H * this.cs) };
  }
}

// Split triangles until no edge exceeds maxLen, then lift vertices onto the terrain.
export function drapeTriangles(pos, uv, terrain, maxLen = 6) {
  const outP = new Floats(), outU = new Floats();
  const rec = (a, b, c, ua, ub, uc, depth) => {
    const d = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]);
    const ab = d(a, b), bc = d(b, c), ca = d(c, a), m = Math.max(ab, bc, ca);
    if (m <= maxLen || depth > 17) { for (const [p, u] of [[a, ua], [b, ub], [c, uc]]) { outP.push(p[0], terrain.h(p[0], -p[2]) + p[1], p[2]); outU.push(u[0], u[1]); } return; }
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], mu = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    if (m === ab) { const e = mid(a, b), ue = mu(ua, ub); rec(a, e, c, ua, ue, uc, depth + 1); rec(e, b, c, ue, ub, uc, depth + 1); }
    else if (m === bc) { const e = mid(b, c), ue = mu(ub, uc); rec(a, b, e, ua, ub, ue, depth + 1); rec(a, e, c, ua, ue, uc, depth + 1); }
    else { const e = mid(c, a), ue = mu(uc, ua); rec(a, b, e, ua, ub, ue, depth + 1); rec(e, b, c, ue, ub, uc, depth + 1); }
  };
  for (let i = 0; i < pos.length; i += 9) {
    const t = i / 9;
    rec([pos[i], pos[i + 1], pos[i + 2]], [pos[i + 3], pos[i + 4], pos[i + 5]], [pos[i + 6], pos[i + 7], pos[i + 8]], [uv[t * 6], uv[t * 6 + 1]], [uv[t * 6 + 2], uv[t * 6 + 3]], [uv[t * 6 + 4], uv[t * 6 + 5]], 0);
  }
  return { pos: outP.take(), uv: outU.take() };
}
