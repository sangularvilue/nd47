// Static walls, moving bodies and the ground under them. Plan metres (x east, y north), z up. No allocation once built.
const key = (gx, gy) => (gx + 4096) * 8192 + (gy + 4096);

// Wall segments in a flat grid. src: [{ o: ring, hl?: rings } | { segs: [[a, b], ...] }], the lists that Collider takes.
export class Solid {
  constructor(src, cell = 6) {
    this.cell = cell; const s = [];
    const add = (a, b) => { if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-4) s.push(a[0], a[1], b[0], b[1]); };
    for (const p of src) {
      if (p.segs) { for (const [a, b] of p.segs) add(a, b); continue; }
      for (const r of [p.o, ...(p.hl || [])]) for (let i = 0; i < r.length; i++) add(r[i], r[(i + 1) % r.length]);
    }
    this.s = new Float64Array(s); this.n = s.length / 4; this.index = new Map();
    const lists = [], pad = 0.01;
    for (let i = 0; i < this.n; i++) {
      const o = i * 4, x0 = Math.min(s[o], s[o + 2]) - pad, x1 = Math.max(s[o], s[o + 2]) + pad, y0 = Math.min(s[o + 1], s[o + 3]) - pad, y1 = Math.max(s[o + 1], s[o + 3]) + pad;
      for (let gx = Math.floor(x0 / cell); gx <= Math.floor(x1 / cell); gx++) for (let gy = Math.floor(y0 / cell); gy <= Math.floor(y1 / cell); gy++) { const k = key(gx, gy); let c = this.index.get(k); if (c === undefined) { this.index.set(k, c = lists.length); lists.push([]); } lists[c].push(i); }
    }
    this.start = new Int32Array(lists.length + 1); let t = 0; lists.forEach((l, i) => { this.start[i] = t; t += l.length; }); this.start[lists.length] = t;
    this.items = new Int32Array(t); t = 0; for (const l of lists) for (const i of l) this.items[t++] = i;
  }
  // push p = { x, y } out of every wall closer than r; true if anything moved
  push(p, r) {
    const c = this.cell, S = this.s; let moved = false;
    for (let gx = Math.floor((p.x - r) / c), gX = Math.floor((p.x + r) / c); gx <= gX; gx++) for (let gy = Math.floor((p.y - r) / c), gY = Math.floor((p.y + r) / c); gy <= gY; gy++) {
      const q = this.index.get(key(gx, gy)); if (q === undefined) continue;
      for (let k = this.start[q]; k < this.start[q + 1]; k++) { const o = this.items[k] * 4; if (pushSeg(p, S[o], S[o + 1], S[o + 2], S[o + 3], r)) moved = true; }
    }
    return moved;
  }
  // how far a circle at (x, y) reaches into a wall, 0 if clear
  depth(x, y, r) {
    const c = this.cell, S = this.s; let d = 0;
    for (let gx = Math.floor((x - r) / c), gX = Math.floor((x + r) / c); gx <= gX; gx++) for (let gy = Math.floor((y - r) / c), gY = Math.floor((y + r) / c); gy <= gY; gy++) {
      const q = this.index.get(key(gx, gy)); if (q === undefined) continue;
      for (let k = this.start[q]; k < this.start[q + 1]; k++) { const o = this.items[k] * 4; d = Math.max(d, r - segDist(x, y, S[o], S[o + 1], S[o + 2], S[o + 3])); }
    }
    return d;
  }
  // is the straight line clear of walls? (walks the grid cells along it)
  clear(x0, y0, x1, y1) {
    const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(L / (this.cell * 0.5))), S = this.s, c = this.cell; let last = -1;
    for (let i = 0; i <= n; i++) {
      const cx = Math.floor((x0 + (x1 - x0) * i / n) / c), cy = Math.floor((y0 + (y1 - y0) * i / n) / c), k0 = key(cx, cy); if (k0 === last) continue; last = k0;
      for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) {
        const q = this.index.get(key(gx, gy)); if (q === undefined) continue;
        for (let k = this.start[q]; k < this.start[q + 1]; k++) { const o = this.items[k] * 4; if (cross(x0, y0, x1, y1, S[o], S[o + 1], S[o + 2], S[o + 3])) return false; }
      }
    }
    return true;
  }
}
export function segDist(x, y, ax, ay, bx, by) {
  const ex = bx - ax, ey = by - ay, L2 = ex * ex + ey * ey; let t = L2 > 1e-12 ? ((x - ax) * ex + (y - ay) * ey) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(x - ax - ex * t, y - ay - ey * t);
}
export function pushSeg(p, ax, ay, bx, by, r) {
  const ex = bx - ax, ey = by - ay, L2 = ex * ex + ey * ey; if (L2 < 1e-12) return false;
  let t = ((p.x - ax) * ex + (p.y - ay) * ey) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
  const px = ax + ex * t, py = ay + ey * t, dx = p.x - px, dy = p.y - py, d2 = dx * dx + dy * dy; if (d2 >= r * r - 1e-9) return false;
  const d = Math.sqrt(d2);
  if (d > 1e-6) { p.x = px + dx / d * r; p.y = py + dy / d * r; } else { const l = Math.sqrt(L2); p.x = px - ey / l * r; p.y = py + ex / l * r; }
  return true;
}
function cross(x0, y0, x1, y1, ax, ay, bx, by) {
  const dx = x1 - x0, dy = y1 - y0, ex = bx - ax, ey = by - ay, den = dx * ey - dy * ex; if (Math.abs(den) < 1e-12) return false;
  const t = ((ax - x0) * ey - (ay - y0) * ex) / den, u = ((ax - x0) * dy - (ay - y0) * dx) / den; return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

// Cut a gap in every wall that runs across a door opening: { x, y, out, width, gap? }. Returns new lists, the input is left alone.
export function cutWalls(polys, doors) {
  const cuts = doors.map((d) => ({ x: d.x, y: d.y, nx: d.out[0], ny: d.out[1], w: d.width / 2, R: d.width / 2 + 1 }));
  if (!cuts.length) return polys;
  const rooms = doors.filter((d) => d.pocket).flatMap((d) => (d.recess ? [d, { x: d.x, y: d.y, nx: d.nx, ny: d.ny, tx: d.tx, ty: d.ty, hw: d.hw, front: d.recess }] : [d]));
  return polys.map((q) => {
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const r of rooms.length ? q.segs || [q.o, ...(q.hl || [])] : []) for (const v of r) { if (v[0] < a0) a0 = v[0]; if (v[0] > a1) a1 = v[0]; if (v[1] < b0) b0 = v[1]; if (v[1] > b1) b1 = v[1]; }
    const by = rooms.filter((d) => a0 <= d.x + 6 && a1 >= d.x - 6 && b0 <= d.y + 6 && b1 >= d.y - 6), p = by.length ? hollow(q, by) : q, rings = p.segs ? null : [p.o, ...(p.hl || [])]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    const seen = ([x, y]) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
    if (rings) rings.forEach((r) => r.forEach(seen)); else p.segs.forEach((s) => s.forEach(seen));
    const near = cuts.filter((c) => c.x > x0 - c.R && c.x < x1 + c.R && c.y > y0 - c.R && c.y < y1 + c.R); if (!near.length) return p;
    let segs = rings ? rings.flatMap((r) => r.map((a, i) => [a, r[(i + 1) % r.length]])) : p.segs, hit = false;
    for (const c of near) segs = segs.flatMap(([a, b]) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
      if (Math.abs(dx * c.nx + dy * c.ny) > 0.2) return [[a, b]];
      const s = (c.x - a[0]) * dx + (c.y - a[1]) * dy, off = Math.abs((c.x - a[0]) * -dy + (c.y - a[1]) * dx); if (off > 0.6 || s < -c.w || s > L + c.w) return [[a, b]];
      hit = true; const out = [], at = (k) => [a[0] + dx * k, a[1] + dy * k]; if (s - c.w > 0.02) out.push([a, at(s - c.w)]); if (s + c.w < L - 0.02) out.push([at(s + c.w), b]); return out;
    });
    return hit ? { ...p, o: undefined, hl: undefined, segs } : p;
  });
}

// the vestibule behind a pocket door is free of whatever outline runs through it, a porch or a wing of the house; its own walls are Door.fixedSegs()
function hollow(p, rooms) {
  const segs = p.segs || [p.o, ...(p.hl || [])].flatMap((r) => r.map((a, i) => [a, r[(i + 1) % r.length]])); let hit = false; const out = segs.flatMap((sg) => {
    let l = [sg]; for (const d of rooms) l = l.flatMap(([a, b]) => {
      if (Math.min(a[0], b[0]) > d.x + 6 || Math.max(a[0], b[0]) < d.x - 6 || Math.min(a[1], b[1]) > d.y + 6 || Math.max(a[1], b[1]) < d.y - 6) return [[a, b]];
      const f = (p) => [(p[0] - d.x) * d.tx + (p[1] - d.y) * d.ty, (d.x - p[0]) * d.nx + (d.y - p[1]) * d.ny], A = f(a), B = f(b), w = d.hw + d.beside; let t0 = 0, t1 = 1; // along the wall, and inwards
      for (const [k, lo, hi] of d.front ? [[0, -d.hw, d.hw], [1, -d.front - 0.05, 0.02]] : [[0, -w, w], [1, 0.02, d.pocket]]) { const e = B[k] - A[k]; if (Math.abs(e) < 1e-9) { if (A[k] <= lo || A[k] >= hi) return [[a, b]]; } else { const u = (lo - A[k]) / e, v = (hi - A[k]) / e; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } }
      if (t1 - t0 < 1e-6) return [[a, b]]; hit = true; const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], r = []; if (t0 > 1e-4) r.push([a, at(t0)]); if (t1 < 1 - 1e-4) r.push([at(t1), b]); return r; });
    return l; });
  return hit ? { ...p, o: undefined, hl: undefined, segs: out } : p;
}

export const STEP = 0.42; // the tallest thing a person walks up without noticing
// Things to stand on above the terrain: { x0, x1, y0, y1, h(x, y) -> world height or null }. The base ground is a function.
export class Ground {
  constructor(base, cell = 8) { this.base = base; this.cell = cell; this.map = new Map(); this.n = 0; }
  add(s) {
    this.n++; const c = this.cell;
    for (let gx = Math.floor(s.x0 / c); gx <= Math.floor(s.x1 / c); gx++) for (let gy = Math.floor(s.y0 / c); gy <= Math.floor(s.y1 / c); gy++) { const k = key(gx, gy), l = this.map.get(k); if (l) l.push(s); else this.map.set(k, [s]); }
  }
  // straight flight: foot centre (x, y), climbing along dir, n steps of rise x run, then a landing
  addSteps({ x, y, dir, width, rise = 0.16, run = 0.34, n, landing = 1.2, z, level = null }) {
    const L = n * run + landing, cx = [x - dir[1] * width / 2, x + dir[1] * width / 2, x + dir[0] * L - dir[1] * width / 2, x + dir[0] * L + dir[1] * width / 2], cy = [y + dir[0] * width / 2, y - dir[0] * width / 2, y + dir[1] * L + dir[0] * width / 2, y + dir[1] * L - dir[0] * width / 2];
    this.add({ level, climb: true, x0: Math.min(...cx), x1: Math.max(...cx), y0: Math.min(...cy), y1: Math.max(...cy), h: (px, py) => { const u = (px - x) * dir[0] + (py - y) * dir[1], v = (px - x) * -dir[1] + (py - y) * dir[0]; if (u < 0 || u > L || Math.abs(v) > width / 2) return null; return z + rise * Math.min(n, Math.floor(u / run) + 1); } });
  }
  // the surface a body whose feet are at z stands on; .wall is set when something too tall is in the way
  // climb: also the flights marked so, however high (passers-by, who keep no height of their own)
  at(x, y, level, z, climb = false) {
    const b = this.base(x, y, level); let best = b; this.wall = false;
    const l = this.n && this.map.get(key(Math.floor(x / this.cell), Math.floor(y / this.cell)));
    if (l) for (const s of l) { if ((s.level ?? null) !== level || x < s.x0 || x > s.x1 || y < s.y0 || y > s.y1) continue; const h = s.h(x, y); if (h == null || h <= best) continue; if (h <= Math.max(z, b) + STEP || (climb && s.climb)) best = h; else if (h < z + 2 && !s.open) this.wall = true; }
    return best;
  }
  // every surface at (x, y) in the open, the highest first, the bare ground last
  stack(x, y) {
    const b = this.base(x, y, null), out = [b], l = this.map.get(key(Math.floor(x / this.cell), Math.floor(y / this.cell)));
    if (l) for (const s of l) { if (s.level != null || x < s.x0 || x > s.x1 || y < s.y0 || y > s.y1) continue; const h = s.h(x, y); if (h != null && h > b + 0.02 && !out.some((q) => Math.abs(q - h) < 0.02)) out.push(h); } return out.sort((p, q) => q - p);
  }
  // is anything to stand on close by?
  near(x, y) { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (this.map.get(key(Math.floor(x / this.cell) + i, Math.floor(y / this.cell) + j))?.some((s) => s.level == null)) return true; return false; }
}

// Move a body by (dx, dy): short sub-steps, slides along walls and door leaves, climbs steps, never ends up inside anything.
// b: { x, y, z, vz, r, level }. leaves(p, r) pushes p out of door leaves, leafDepth(x, y, r) measures it.
const P = { x: 0, y: 0 };
const reach = (solid, doors, b, x, y) => Math.max(solid ? solid.depth(x, y, b.r) : 0, doors ? doors.depth(b, x, y, b.r) : 0);
function settle(b, solid, doors, x, y) {
  P.x = x; P.y = y;
  for (let i = 0; i < 10; i++) { const a = solid ? solid.push(P, b.r) : false, c = doors ? doors.push(b, P, b.r) : false; if (!a && !c) return true; }
  return reach(solid, doors, b, P.x, P.y) < 0.004;
}
export function moveBody(b, dx, dy, solid, ground, doors) {
  const L = Math.hypot(dx, dy), n = Math.max(1, Math.ceil(L / (b.r * 0.4))), was = reach(solid, doors, b, b.x, b.y);
  for (let i = 0; i < n; i++) {
    let sx = dx / n, sy = dy / n;
    if (ground && b.level == null && L > 0) { // a bank steeper than ~54 degrees cannot be climbed, only crossed
      const e = 0.6, slope = (f) => { gx = (f(b.x + e, b.y) - f(b.x - e, b.y)) / (2 * e); gy = (f(b.x, b.y + e) - f(b.x, b.y - e)) / (2 * e); return Math.hypot(gx, gy); }; let gx, gy, g = slope((x, y) => ground.base(x, y, null));
      if (g > 0.35 && ground.n) { const x = gx, y = gy, h = slope((x, y) => ground.at(x, y, null, b.z)); if (h < g) g = h; else { gx = x; gy = y; } } // a porch or a flight of steps bridges the bank: what counts is what the feet stand on
      if (g > 0.35) { const up = (sx * gx + sy * gy) / g; if (up > 0) { const k = g > 1.4 ? 1 : Math.min(0.75, (g - 0.35) * 0.7); sx -= gx / g * up * k; sy -= gy / g * up * k; } }
    }
    let ok = settle(b, solid, doors, b.x + sx, b.y + sy); let d = ok ? 0 : reach(solid, doors, b, P.x, P.y);
    if (!ok && was > 0.004 && d <= was + 1e-6) ok = true; // it started inside something: any way out will do
    if (ok && Math.hypot(P.x - b.x, P.y - b.y) > b.r * 0.9 && was <= 0.004) ok = false; // squeezed through a corner
    if (ok && ground) {
      ground.at(P.x, P.y, b.level, b.z);
      if (ground.wall) { // a step too high: slide along it
        const ux = P.x, uy = P.y; ok = false;
        for (let a = 0; a < 2 && !ok; a++) { const tx = a ? b.x : ux, ty = a ? uy : b.y; if (Math.abs(a ? ty - b.y : tx - b.x) < 1e-5) continue; if (!settle(b, solid, doors, tx, ty)) continue; ground.at(P.x, P.y, b.level, b.z); ok = !ground.wall; }
      }
    }
    if (!ok) continue; b.x = P.x; b.y = P.y;
    if (ground) { const g = ground.at(b.x, b.y, b.level, b.z); if (g > b.z) { b.z = g; b.vz = 0; } }
  }
  return b;
}
// Feet to the ground: stick to it going down kerbs and stairs, fall off anything higher.
export function fall(b, ground, h) {
  const g = ground.at(b.x, b.y, b.level, b.z);
  if (b.z - g <= STEP || b.z < g) { b.z = g; b.vz = 0; } else { b.vz -= 9.81 * h; b.z += b.vz * h; if (b.z <= g) { b.z = g; b.vz = 0; } }
}

// Moving people, hashed each tick into typed arrays.
export class AgentGrid {
  constructor(max = 1024, cell = 2.5) {
    this.max = max; this.cell = cell; this.n = 0; this.mask = 1023; this.head = new Int32Array(1024); this.next = new Int32Array(max);
    for (const k of ['x', 'y', 'vx', 'vy', 'r']) this[k] = new Float32Array(max); this.id = new Int32Array(max); this.level = new Int16Array(max); this.kind = new Uint8Array(max); this.out = new Int32Array(max);
    this.clear();
  }
  clear() { this.n = 0; this.head.fill(-1); }
  slot(gx, gy) { return ((gx * 73856093) ^ (gy * 19349663)) & this.mask; }
  add(x, y, vx, vy, r, level, id, kind) {
    if (this.n >= this.max) return -1; const i = this.n++; this.x[i] = x; this.y[i] = y; this.vx[i] = vx; this.vy[i] = vy; this.r[i] = r; this.level[i] = level == null ? -100 : level; this.id[i] = id; this.kind[i] = kind;
    const s = this.slot(Math.floor(x / this.cell), Math.floor(y / this.cell)); this.next[i] = this.head[s]; this.head[s] = i; return i;
  }
  // indices within R of (x, y) go to this.out; returns how many
  query(x, y, R) {
    const c = this.cell, x0 = Math.floor((x - R) / c), x1 = Math.floor((x + R) / c), y0 = Math.floor((y - R) / c), y1 = Math.floor((y + R) / c); let n = 0;
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 256) { for (let i = 0; i < this.n; i++) if ((this.x[i] - x) ** 2 + (this.y[i] - y) ** 2 < R * R) this.out[n++] = i; return n; }
    for (let gx = x0; gx <= x1; gx++) for (let gy = y0; gy <= y1; gy++) for (let i = this.head[this.slot(gx, gy)]; i >= 0; i = this.next[i]) if (Math.floor(this.x[i] / c) === gx && Math.floor(this.y[i] / c) === gy && (this.x[i] - x) ** 2 + (this.y[i] - y) ** 2 < R * R) this.out[n++] = i;
    return n;
  }
}

// Shortest way between two points on a half-metre grid, as a few straight legs. For wiring routes, not for every frame.
export function findPath(solid, a, b, r = 0.4, { cell = 0.5, pad = 14, max = 60000 } = {}) {
  const free = (x, y) => solid.depth(x, y, r) < 0.01;
  const x0 = Math.min(a[0], b[0]) - pad, y0 = Math.min(a[1], b[1]) - pad, W = Math.ceil((Math.abs(a[0] - b[0]) + 2 * pad) / cell), H = Math.ceil((Math.abs(a[1] - b[1]) + 2 * pad) / cell); if (W * H > max) return null;
  const at = (p) => Math.round((p[0] - x0) / cell) + Math.round((p[1] - y0) / cell) * W, X = (i) => x0 + (i % W) * cell, Y = (i) => y0 + Math.floor(i / W) * cell, s = at(a), t = at(b);
  const g = new Float32Array(W * H).fill(1e9), from = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H), open = [[0, s]]; g[s] = 0;
  const up = (e) => { open.push(e); let i = open.length - 1; while (i) { const p = (i - 1) >> 1; if (open[p][0] <= e[0]) break; open[i] = open[p]; i = p; } open[i] = e; };
  const pop = () => { const r0 = open[0], e = open.pop(); if (open.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1][0] < open[c][0]) c++; if (open[c][0] >= e[0]) break; open[i] = open[c]; i = c; } open[i] = e; } return r0; };
  while (open.length) {
    const [, i] = pop(); if (done[i]) continue; done[i] = 1; if (i === t) break; const cx = i % W, cy = Math.floor(i / W);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { if (!dx && !dy) continue; const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = nx + ny * W; if (done[j] || (j !== t && !free(X(j), Y(j)))) continue; if (dx && dy && !(free(X(j), Y(i)) && free(X(i), Y(j)))) continue; const c = g[i] + Math.hypot(dx, dy) * cell; if (c < g[j]) { g[j] = c; from[j] = i; up([c + Math.hypot(X(j) - b[0], Y(j) - b[1]), j]); } }
  }
  if (from[t] < 0 && s !== t) return null; const pts = [b]; for (let i = from[t]; i >= 0 && i !== s; i = from[i]) pts.push([X(i), Y(i)]); pts.push(a); pts.reverse();
  const wide = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l * r, ny = (q[0] - p[0]) / l * r; return solid.clear(p[0], p[1], q[0], q[1]) && solid.clear(p[0] + nx, p[1] + ny, q[0] + nx, q[1] + ny) && solid.clear(p[0] - nx, p[1] - ny, q[0] - nx, q[1] - ny); };
  const out = [a]; let i = 0; while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !wide(pts[i], pts[j])) j--; out.push(pts[j]); i = j; } return out;
}
