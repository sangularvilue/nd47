// Doors: hinged (one or two leaves), sliding and revolving. State only; meshes follow through sync().
// Frame of a door: c = middle of the opening, n = out (unit, towards outside), t = to the right when you stand outside facing it.
// Hinged angle a: 0 closed, + swings in (away from someone outside), - swings out. Plan angles are counter-clockwise, as is rotation.y.
import { pushSeg, segDist, moveBody } from './solid.js';

const PATIENCE = 8, TH = 0.045, lvl = (l) => (l == null ? -100 : l), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

export class Door {
  constructor(o, id) {
    this.id = id; this.name = o.name || o.id || 'door ' + id; this.type = o.type || 'hinged'; this.x = o.x; this.y = o.y; const l = Math.hypot(o.out[0], o.out[1]); this.nx = o.out[0] / l; this.ny = o.out[1] / l; this.tx = -this.ny; this.ty = this.nx;
    this.width = o.width; this.height = o.height || 2.1; this.hw = o.width / 2; this.max = (o.max ?? 95) * Math.PI / 180; this.swing = o.swing || 'both'; this.auto = o.auto ?? this.type !== 'hinged'; this.sense = o.sense ?? (this.auto ? 2.6 : 0);
    this.hold = o.hold ?? (this.auto ? 1.6 : 0.9); this.locked = !!o.locked; this.manual = !!o.manual; this.latched = false; this.level = [lvl(o.level), lvl(o.inside === undefined ? o.level : o.inside)]; this.levels = [o.level ?? null, o.inside === undefined ? o.level ?? null : o.inside];
    this.pocket = o.pocket || 0; this.recess = o.recess || 0; this.beside = o.beside ?? 0.35; /* from the opening to the side walls of the pocket */ this.idle = 0; this.out = [this.nx, this.ny]; this.onMove = o.onMove; this.wallGap = o.wallGap !== false; this.prompt = !!o.prompt;
    const two = o.leaves ? o.leaves === 2 : this.type === 'sliding' || o.width > 1.35, sides = this.type === 'revolving' ? [] : two ? [1, -1] : [o.hinge === 'right' ? -1 : 1];
    this.leafLen = two ? this.hw : o.width; this.travel = o.travel ?? this.leafLen - 0.08;
    // s = +1: hinged (or parked) at the left jamb, -1 at the right
    this.leaves = sides.map((s, i) => { const px = this.x - this.tx * this.hw * s, py = this.y - this.ty * this.hw * s; return { s, px, py, a: 0, a0: 0, v: 0, blocked: 0, seg: new Float64Array([px, py, px + this.tx * s * this.leafLen, py + this.ty * s * this.leafLen]), mesh: null }; });
    this.want = false; this.occupied = false; this.dir = 1; this.quiet = 1e9; this.opened = false; this.ring = 0; this.ringT = 0; this.awake = false; this.holdUntil = -1; this.moves = 0; this.dirty = false;
    if (this.type === 'revolving') { this.R = this.hw; this.wings = o.wings || 4; this.phi = this.phi0 = o.phase ?? Math.atan2(this.ny, this.nx) + Math.PI / this.wings; this.rest = this.phi; this.w = 0; this.seg = new Float64Array(this.wings * 4); this.claims = new Int32Array(this.wings).fill(-1); this.wingSegs(this.phi, this.seg); }
    (o.meshes || (o.mesh ? [o.mesh] : [])).forEach((m, i) => { if (m) this.attach(i, m); });
  }
  // leaf i follows an Object3D whose origin is on its hinge (sliding: anywhere; revolving: on the axis), or { mesh: InstancedMesh, id } parts
  attach(i, m) {
    const parts = (Array.isArray(m) ? m : [m]).map((q) => (q.mesh ? { im: q.mesh, id: q.id, base: Array.from(q.mesh.instanceMatrix.array.slice(q.id * 16, q.id * 16 + 16)) } : { obj: q, ry: q.rotation.y, x: q.position.x, z: q.position.z }));
    if (this.type === 'revolving') this.mesh = parts; else this.leaves[i].mesh = parts;
  }
  on(level) { const l = lvl(level); return l === this.level[0] || l === this.level[1]; }
  onRaw(l) { return l === this.level[0] || l === this.level[1]; }
  get openness() { if (this.type === 'revolving') return 1; let a = 0; for (const l of this.leaves) a = Math.max(a, Math.abs(l.a)); return this.type === 'sliding' ? a : a / this.max; }
  // narrowest leaf counts: can somebody walk through now?
  get passable() { if (this.type === 'revolving') return true; for (const l of this.leaves) if (Math.abs(l.a) < (this.type === 'sliding' ? 0.6 : 1.05)) return false; return true; }
  get state() { if (this.type === 'revolving') return this.w > 0.01 ? 'turning' : 'still'; const o = this.openness; return o === 0 ? 'closed' : this.opened ? (o > 0.97 ? 'open' : 'opening') : 'closing'; }
  use() { if (this.locked) { this.ring = 1; this.ringT = 0; return false; } if (this.type === 'revolving') return true; this.latched = !this.opened; this.opened = this.latched; if (!this.opened) this.quiet = 1e9; this.awake = true; return true; }
  // lane right of the middle for someone who comes from side (+1 outside), used by the walkers
  lane(side, ahead, o) { const off = this.width >= 1.7 ? Math.min(this.hw - 0.42, 1.1) : 0; o.x = this.x + this.nx * side * ahead + this.tx * side * off; o.y = this.y + this.ny * side * ahead + this.ty * side * off; return o; }
  leafAt(l, a, seg) { // where leaf l is at angle (or slide fraction) a
    if (this.type === 'sliding') { const d = -a * this.travel * l.s; seg[0] = l.px + this.tx * d; seg[1] = l.py + this.ty * d; seg[2] = seg[0] + this.tx * l.s * this.leafLen; seg[3] = seg[1] + this.ty * l.s * this.leafLen; return; }
    const th = a * l.s, c = Math.cos(th), s = Math.sin(th), ux = this.tx * l.s, uy = this.ty * l.s; seg[0] = l.px; seg[1] = l.py; seg[2] = l.px + (ux * c - uy * s) * this.leafLen; seg[3] = l.py + (ux * s + uy * c) * this.leafLen;
  }
  wingSegs(phi, seg) { for (let k = 0; k < this.wings; k++) { const a = phi + k * 2 * Math.PI / this.wings, o = k * 4; seg[o] = this.x; seg[o + 1] = this.y; seg[o + 2] = this.x + Math.cos(a) * (this.R - 0.02); seg[o + 3] = this.y + Math.sin(a) * (this.R - 0.02); } }
  // walls that belong to the door itself: the drum of a revolving door, the closed vestibule behind a pocket door
  fixedSegs() {
    const out = [];
    if (this.type === 'revolving') { const a0 = Math.atan2(this.ny, this.nx), half = Math.PI / this.wings; for (const s of [0, Math.PI]) { const f = a0 + s + half, L = Math.PI - 2 * half; for (let i = 0; i < 6; i++) { const p = (k) => [this.x + Math.cos(f + L * k / 6) * this.R, this.y + Math.sin(f + L * k / 6) * this.R]; out.push([p(i), p(i + 1)]); } } }
    if (this.pocket) { const w = this.hw + this.beside, P = (s, d) => [this.x + this.tx * s - this.nx * d, this.y + this.ty * s - this.ny * d]; out.push([P(-w, 0.05), P(-w, this.pocket)], [P(-w, this.pocket), P(w, this.pocket)], [P(w, this.pocket), P(w, 0.05)], [P(-w, 0.05), P(-this.hw, 0.05)], [P(this.hw, 0.05), P(w, 0.05)]); }
    return out;
  }
  sync(k) { // meshes between the last two ticks
    if (this.type === 'revolving') { if (this.mesh) for (const p of this.mesh) turn(p, this.phi0 + (this.phi - this.phi0) * k - this.rest, this.x, this.y); this.onMove?.(this, 0, this.phi); return; }
    const wob = this.ring ? Math.sin(this.ringT * 34) * Math.exp(-this.ringT * 7) : 0;
    for (let i = 0; i < this.leaves.length; i++) {
      const l = this.leaves[i], a = l.a0 + (l.a - l.a0) * k;
      if (this.type === 'sliding') { const d = -(a + wob * 0.004) * this.travel * l.s; if (l.mesh) for (const p of l.mesh) shift(p, this.tx * d, -this.ty * d); this.onMove?.(this, i, a); } else { const th = (a + wob * 0.014 * this.dir) * l.s; if (l.mesh) for (const p of l.mesh) turn(p, th, l.px, l.py); this.onMove?.(this, i, th); }
    }
  }
}
function shift(p, dx, dz) { if (p.obj) { p.obj.position.x = p.x + dx; p.obj.position.z = p.z + dz; p.obj.updateMatrix(); return; } const m = p.im.instanceMatrix, o = p.id * 16; m.array[o + 12] = p.base[12] + dx; m.array[o + 14] = p.base[14] + dz; m.needsUpdate = true; }
function turn(p, th, x, y) { // about the vertical through (x, y): y-rotation by th of an object or of one instance
  if (p.obj) { p.obj.rotation.y = p.ry + th; if (!p.obj.matrixAutoUpdate) p.obj.updateMatrix(); return; }
  const m = p.im.instanceMatrix, o = p.id * 16, c = Math.cos(th), s = Math.sin(th), b = p.base, A = m.array, z = -y;
  for (let i = 0; i < 4; i++) { const k = i * 4, w = b[k + 3], bx = b[k] - x * w, bz = b[k + 2] - z * w; A[o + k] = c * bx + s * bz + x * w; A[o + k + 1] = b[k + 1]; A[o + k + 2] = -s * bx + c * bz + z * w; A[o + k + 3] = w; }
  m.needsUpdate = true;
}

const S4 = new Float64Array(4);
export class DoorSet {
  constructor(cell = 6) { this.list = []; this.cell = cell; this.map = new Map(); this.time = 0; this.live = []; }
  key(gx, gy) { return (gx + 4096) * 8192 + (gy + 4096); }
  add(o) {
    const d = new Door(o, this.list.length); this.list.push(d); const c = this.cell, R = d.width + 1;
    for (let gx = Math.floor((d.x - R) / c); gx <= Math.floor((d.x + R) / c); gx++) for (let gy = Math.floor((d.y - R) / c); gy <= Math.floor((d.y + R) / c); gy++) { const k = this.key(gx, gy), l = this.map.get(k); if (l) l.push(d); else this.map.set(k, [d]); }
    return d;
  }
  remove(d) { d.gone = true; for (const l of this.map.values()) { const i = l.indexOf(d); if (i >= 0) l.splice(i, 1); } }
  near(x, y) { return this.map.get(this.key(Math.floor(x / this.cell), Math.floor(y / this.cell))); }
  push(b, p, r) {
    const l = this.near(p.x, p.y); if (!l) return false; let m = false; r += TH / 2;
    for (const d of l) { if (!d.on(b.level)) continue; if (d.type === 'revolving') { const s = d.seg; for (let o = 0; o < s.length; o += 4) if (pushSeg(p, s[o], s[o + 1], s[o + 2], s[o + 3], r)) m = true; } else for (const f of d.leaves) if (pushSeg(p, f.seg[0], f.seg[1], f.seg[2], f.seg[3], r)) m = true; }
    return m;
  }
  depth(b, x, y, r) {
    const l = this.near(x, y); if (!l) return 0; let m = 0; r += TH / 2;
    for (const d of l) { if (!d.on(b.level)) continue; if (d.type === 'revolving') { const s = d.seg; for (let o = 0; o < s.length; o += 4) m = Math.max(m, r - segDist(x, y, s[o], s[o + 1], s[o + 2], s[o + 3])); } else for (const f of d.leaves) m = Math.max(m, r - segDist(x, y, f.seg[0], f.seg[1], f.seg[2], f.seg[3])); }
    return m;
  }
  // env: { grid, bodies[id], solid(level), ground }
  update(h, env) {
    this.time += h; this.live.length = 0; this.tick = (this.tick | 0) + 1;
    for (const d of this.list) {
      if (d.gone) continue; if (!d.awake) { if ((d.id + this.tick) % 6) continue; if (!env.grid.query(d.x, d.y, 9)) continue; d.awake = true; }
      this.live.push(d); d.dirty = true;
      if (d.type === 'revolving') this.revolve(d, h, env); else this.drive(d, h, env);
    }
  }
  scan(d, env) { // who is coming, who is in the way
    const g = env.grid, n = g.query(d.x, d.y, 8), W = d.hw; d.want = d.occupied = d.asked = false; let near = 1e9, side = 0; const lead = 0.75;
    for (let q = 0; q < n; q++) {
      const i = g.out[q]; if (!d.onRaw(g.level[i])) continue; const b = env.bodies[g.id[i]], x = (b ? b.x : g.x[i]) - d.x, y = (b ? b.y : g.y[i]) - d.y, r = g.r[i], lt = x * d.tx + y * d.ty, ln = x * d.nx + y * d.ny, an = Math.abs(ln), at = Math.abs(lt);
      if (at < W + r && an < r + 0.2) d.occupied = true;
      if (d.type === 'hinged') for (const l of d.leaves) { const u = lt * l.s + W; if (Math.abs(l.a) > 0.05 && -ln * Math.sign(l.a) > 0 && an < d.leafLen + r + 0.05 && u > -r && u < d.leafLen + r) d.occupied = true; } // standing where the leaf comes back
      if (b && b.isWalker && b.door !== d) continue; // walkers open only the door they mean to use
      const vx = g.vx[i], vy = g.vy[i], vn = vx * d.nx + vy * d.ny, vt = vx * d.tx + vy * d.ty, sp = Math.hypot(vx, vy); let come = false;
      if (d.auto && an < d.sense && at < W + 0.6) come = true;
      else if (b && b.isWalker && b.phase < 3 && an < 2.4 && at < W + 1.2) come = true;
      else if (sp > 0.15 && ln * vn < 0) { const tt = an / Math.abs(vn); come = an < 0.7 + sp * lead && Math.abs(lt + vt * tt) < W + 0.15 && (!d.manual || (b && b.isWalker)); }
      if (come) { d.want = true; if (b) d.asked = true; if (an < near) { near = an; side = ln >= 0 ? 1 : -1; } }
    }
    d.side = side;
  }
  drive(d, h, env) {
    this.scan(d, env); const slide = d.type === 'sliding'; if (!d.want) d.idle = 0; else if (d.asked) d.idle = 0; else if ((d.idle += h) > PATIENCE) d.want = false; // passers-by who seem to come and never do: the door gives up on them until they have gone
    if ((d.want || (d.occupied && d.openness > 0)) && !d.locked) { if (!d.opened) { d.opened = true; d.moves++; if (d.openness < 0.2) d.dir = d.swing === 'in' ? 1 : d.swing === 'out' ? -1 : d.side || 1; } d.quiet = 0; } else d.quiet += h;
    if (d.opened && !d.latched && d.quiet > d.hold && this.time > d.holdUntil) d.opened = false;
    let still = true;
    for (const l of d.leaves) {
      l.a0 = l.a; let a, stuck = false;
      if (slide) {
        const goal = d.opened ? 1 : 0, top = (d.opened ? 2.6 : 1.1) / d.travel, v = clamp((goal - l.a) * 5, -top, top); l.v += clamp(v - l.v, -8 * h, 8 * h); a = clamp(l.a + l.v * h, 0, 1); if (Math.abs(goal - a) < 0.002) a = goal;
        if (a < l.a && this.hits(d, l, a, env, h, false)) { a = l.a; l.v = 0; d.opened = true; d.quiet = 0; }
      } else {
        if (d.opened) { const goal = d.dir * d.max; l.v += (30 * (goal - l.a) - 11 * l.v) * h; l.v = clamp(l.v, -3.6, 3.6); } else { const s = Math.sign(l.a), m = Math.abs(l.a); l.v += (-s * (m < 0.14 ? 0.42 : Math.min(1.5, 0.35 + 1.25 * m)) - l.v) * Math.min(1, 7 * h); }
        a = l.a + l.v * h; if (d.opened && Math.abs(d.dir * d.max - a) < 0.003 && Math.abs(l.v) < 0.02) { a = d.dir * d.max; l.v = 0; } if (!d.opened && a * l.a <= 0) { if (l.a !== 0) { d.ring = 1; d.ringT = 0; } a = 0; l.v = 0; }
        if (a !== l.a && this.hits(d, l, a, env, h, d.opened)) { stuck = true; a = l.a; l.v = 0; }
        l.blocked = stuck ? l.blocked + h : 0;
      }
      l.a = a; this.set(d, l, a); if (l.a !== l.a0) still = false;
    }
    // a two-way door whose way is barred swings the other way instead
    if (!slide && d.opened && d.swing === 'both' && d.leaves.every((l) => l.blocked > 0.3 && Math.abs(l.a) < 0.9)) { d.dir = -d.dir; for (const l of d.leaves) l.blocked = 0; }
    if (d.ring) { d.ringT += h; if (d.ringT > 0.7) { d.ring = 0; } else still = false; }
    if (still && d.openness === 0 && !d.want && !d.latched && !env.grid.query(d.x, d.y, 9)) d.awake = false;
  }
  set(d, l, a) { d.leafAt(l, a, l.seg); }
  // would leaf l at a touch somebody it does not touch now? With shove, people it can move are pushed gently out of its way.
  hits(d, l, a, env, h, shove) {
    const g = env.grid, n = g.query(d.x, d.y, d.width + 1); d.leafAt(l, a, S4); const ax = S4[0], ay = S4[1], bx = S4[2], by = S4[3];
    for (let q = 0; q < n; q++) {
      const i = g.out[q]; if (!d.onRaw(g.level[i])) continue; const b = env.bodies[g.id[i]], x = b ? b.x : g.x[i], y = b ? b.y : g.y[i], r = g.r[i] + TH / 2 + 0.003;
      const now = segDist(x, y, ax, ay, bx, by); if (now >= r || now >= segDist(x, y, l.seg[0], l.seg[1], l.seg[2], l.seg[3]) - 1e-7) continue;
      if (!shove || !b || d.swing === 'both') return true;
      T.x = x; T.y = y; pushSeg(T, ax, ay, bx, by, r); const k = Math.hypot(T.x - x, T.y - y); if (k > 0.09) return true;
      moveBody(b, T.x - x, T.y - y, env.solid(b.level), env.ground, null); b.shoved = 0.12; if (segDist(b.x, b.y, ax, ay, bx, by) < r - 0.006) return true;
    }
    return false;
  }
  revolve(d, h, env) {
    this.scan(d, env); const g = env.grid, n = g.query(d.x, d.y, d.R + 0.4); let inside = false;
    for (let q = 0; q < n; q++) { const i = g.out[q]; if (d.onRaw(g.level[i])) inside = true; }
    const run = (d.want || inside) && !d.locked; d.phi0 = d.phi; const step = 2 * Math.PI / d.wings;
    let goal = run ? 0.75 : 0; if (!run) { const off = (d.phi - d.rest) % step, left = off < 1e-3 ? 0 : step - off; goal = left > 0 ? Math.min(0.4, 0.05 + left) : 0; if (left < 0.004) { d.w = 0; goal = 0; } }
    d.w += clamp(goal - d.w, -2.5 * h, 1.2 * h); let phi = d.phi + d.w * h; d.wingSegs(phi, R8.length >= d.seg.length ? R8 : (R8 = new Float64Array(d.seg.length)));
    for (let q = 0; q < n && d.w > 0; q++) { // the wings carry people along; if someone cannot give way they stop
      const i = g.out[q]; if (!d.onRaw(g.level[i])) continue; const b = env.bodies[g.id[i]], r = g.r[i] + TH / 2 + 0.003;
      for (let o = 0; o < d.seg.length; o += 4) {
        const x = b ? b.x : g.x[i], y = b ? b.y : g.y[i], now = segDist(x, y, R8[o], R8[o + 1], R8[o + 2], R8[o + 3]); if (now >= r || now >= segDist(x, y, d.seg[o], d.seg[o + 1], d.seg[o + 2], d.seg[o + 3]) - 1e-7) continue;
        if (b) { T.x = x; T.y = y; pushSeg(T, R8[o], R8[o + 1], R8[o + 2], R8[o + 3], r); moveBody(b, T.x - x, T.y - y, env.solid(b.level), env.ground, null); }
        if (!b || segDist(b.x, b.y, R8[o], R8[o + 1], R8[o + 2], R8[o + 3]) < r - 0.006) { d.w = 0; phi = d.phi; break; }
      }
    }
    d.phi = phi; d.wingSegs(phi, d.seg); if (!run && d.w === 0 && !env.grid.query(d.x, d.y, 9)) d.awake = false;
  }
  sync(k) { for (const d of this.list) if (d.dirty && !d.gone) { d.sync(d.awake ? k : 1); if (!d.awake) d.dirty = false; } }
}
const T = { x: 0, y: 0 }; let R8 = new Float64Array(16);
export { wrap, clamp, TH };
