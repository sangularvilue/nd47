// People who go somewhere: a route is a list of steps { x, y } | { door, side } | { wait, face? } | { hide } and the walker steers itself along it,
// round other people and the player, in single file through narrow doors, holding the door for whoever is next.
import { moveBody, fall } from './solid.js';
import { clamp, wrap } from './doors.js';

const TGT = { x: 0, y: 0 }, SPOT = { x: 0, y: 0 };
export class Walkers {
  constructor(engine) { this.e = engine; this.list = []; this.free = []; this.stats = { stuck: 0, crossed: 0, held: 0 }; }
  add({ x, y, h = 0, level = null, speed = 1.25, route = [], person = null, done = null, r = 0.26 }) {
    let w = this.free.pop();
    if (!w) { w = { isWalker: true, id: this.e.bodies.length }; this.e.bodies.push(w); }
    Object.assign(w, { x, y, z: 0, zs: 0, vz: 0, h, px: x, py: y, pz: 0, ph: h, level, speed, r, sp: speed, wx: 0, wy: 0, route, ri: 0, door: null, phase: 0, side: 1, sector: -1, wait: 0, fx: 0, fy: 0, face: false, hidden: false, person, done, stuckT: 0, mark: 1e9, jink: 0, jinkS: 1, jinks: 0, holding: 0, shoved: 0, far: false, gait: -1 });
    w.z = w.zs = w.pz = this.e.ground.at(x, y, level, 1e9); this.list.push(w); return w;
  }
  remove(w) { const i = this.list.indexOf(w); if (i < 0) return; this.list.splice(i, 1); this.leave(w); this.free.push(w); w.x = w.px = 1e7; w.person = null; }
  leave(w) { if (w.door && w.door.claims && w.sector >= 0) w.door.claims[w.sector] = -1; w.door = null; w.phase = 0; w.sector = -1; }
  next(w) { w.ri++; w.stuckT = 0; w.mark = 1e9; w.jink = 0; w.jinks = 0; if (w.ri >= w.route.length && w.done) { const f = w.done; w.done = null; f(w); } }

  step(w, h) {
    const e = this.e; w.px = w.x; w.py = w.y; w.pz = w.zs; w.ph = w.h; w.wx = w.wy = 0; if (w.shoved > 0) w.shoved -= h;
    const s = w.route[w.ri], d2 = (w.x - e.focus.x) ** 2 + (w.y - e.focus.y) ** 2, solid = e.solid(w.level); w.far = d2 > 95 * 95 || !solid;
    if (w.hidden) { w.wait -= h; if (w.wait <= 0) { w.hidden = false; w.wait = 0; this.next(w); } return; }
    if (!s) { w.sp = 0; return; }
    if (w.wait > 0) { w.wait -= h; w.sp = 0; if (w.face) this.turn(w, Math.atan2(w.fx - w.x, -(w.fy - w.y)), h); if (w.wait <= 0) this.next(w); else this.part(w, h, solid); return; }
    if (s.wait != null) { w.wait = s.wait; w.face = !!s.face; if (s.face) [w.fx, w.fy] = s.face; return; }
    if (s.hide != null) { w.hidden = true; w.wait = s.hide; return; }
    if (w.far) return this.cruise(w, s, h);
    let go = true; TGT.x = s.x; TGT.y = s.y; let near = 0.45;
    if (s.door) { go = s.door.type === 'revolving' ? this.spin(w, s, h) : this.portal(w, s, h); if (w.route[w.ri] !== s) return; near = 0.2; }
    else { const nx = w.route[w.ri + 1]; if (Math.hypot(s.x - w.x, s.y - w.y) < (nx && nx.door ? 0.6 : nx && nx.wait != null ? 0.25 : near)) { this.next(w); return; } }
    this.steer(w, TGT.x, TGT.y, go, h, solid);
  }
  // out of sight: straight along the route, doors do not matter
  cruise(w, s, h) {
    let x = s.x, y = s.y; if (s.door) { s.door.lane(-s.side, 1.1, SPOT); x = SPOT.x; y = SPOT.y; }
    const dx = x - w.x, dy = y - w.y, l = Math.hypot(dx, dy), st = w.speed * h; if (l <= st + 0.05) { w.x = x; w.y = y; if (s.door) { w.level = s.door.levels[s.side > 0 ? 1 : 0]; this.leave(w); } this.next(w); } else { w.x += dx / l * st; w.y += dy / l * st; w.h = Math.atan2(dx, -dy); }
    w.sp = w.speed; w.z = w.zs = this.e.ground.at(w.x, w.y, w.level, 1e9);
  }
  turn(w, to, h) { const d = wrap(to - w.h), m = 3.4 * h; w.h += clamp(d * Math.min(1, 7 * h), -m, m); return d; }
  steer(w, tx, ty, go, h, solid) {
    const e = this.e, g = e.grid; let dx = tx - w.x, dy = ty - w.y; const L = Math.hypot(dx, dy); let want = go ? w.speed : 0; if (L > 1e-3) { dx /= L; dy /= L; } if (L < 0.12) want = 0; else if (s2(w)) want *= clamp(L / 0.7, 0.25, 1);
    const narrow = w.door && w.phase === 2 && w.door.width < 1.7; let ax = 0;
    if (want > 0 && w.jink > 0) { w.jink -= h; ax += 1.1 * w.jinkS; }
    const n = g.query(w.x, w.y, 2.4);
    for (let q = 0; q < n; q++) {
      const i = g.out[q]; if (g.id[i] === w.id || g.level[i] !== (w.level == null ? -100 : w.level)) continue; const rx = g.x[i] - w.x, ry = g.y[i] - w.y, f = rx * dx + ry * dy, side = rx * -dy + ry * dx, R = w.r + g.r[i]; if (f < 0.02 || Math.abs(side) > R + 0.3) continue;
      const same = g.vx[i] * dx + g.vy[i] * dy;
      if (same > 0.35 || narrow) { if (f < R + 0.95 && Math.abs(side) < R + 0.1) want = Math.min(want, Math.max(0, same) + clamp((f - R - 0.25) * 1.6, 0, 2)); }
      else if (go) { ax += (side > 0.05 ? -1 : side < -0.05 ? 1 : -1) * 1.15 * (1 - f / 2.4) * (1 - Math.abs(side) / (R + 0.3) * 0.5); if (f < R + 0.12 && Math.abs(side) < R * 0.7) want = Math.min(want, 0.35); }
    }
    if (ax) { ax = clamp(ax, -1.3, 1.3); const nx = dx - dy * ax, ny = dy + dx * ax, l = Math.hypot(nx, ny), x = nx / l, y = ny / l; if (!solid || solid.clear(w.x, w.y, w.x + x * 0.7, w.y + y * 0.7)) { dx = x; dy = y; } else { const mx = dx + dy * ax, my = dy - dx * ax, m = Math.hypot(mx, my); if (solid.clear(w.x, w.y, w.x + mx / m * 0.7, w.y + my / m * 0.7)) { dx = mx / m; dy = my / m; } } }
    const off = want > 0 ? this.turn(w, Math.atan2(dx, -dy), h) : w.phase === 1 && w.door ? this.turn(w, Math.atan2(w.door.x - w.x, -(w.door.y - w.y)), h) : 0, c = Math.max(0, Math.cos(off));
    w.sp += (want * c * c - w.sp) * Math.min(1, 7 * h); if (w.sp < 0.02 && want === 0) w.sp = 0; w.wx = Math.sin(w.h) * w.sp; w.wy = -Math.cos(w.h) * w.sp;
    const ox = w.x, oy = w.y; moveBody(w, w.wx * h, w.wy * h, solid, e.ground, e.doors); this.part(w, h, solid); fall(w, e.ground, h); w.zs += (w.z - w.zs) * Math.min(1, 14 * h);
    w.sp = Math.min(w.sp, Math.hypot(w.x - ox, w.y - oy) / h + 0.15);
    if (go && L > 0.3) { if (L < w.mark - 0.2) { w.mark = L; w.stuckT = 0; w.jinks = 0; } else if ((w.stuckT += h) > 1.6) { w.stuckT = 0; w.mark = L; w.jink = 0.9; w.jinkS = -w.jinkS; this.stats.stuck++; if (++w.jinks > 4 && !(w.door && w.phase === 2)) { w.jinks = 0; const s = w.route[w.ri]; if (s && !s.door) this.next(w); } } } else w.stuckT = 0;
  }
  // nobody stands inside anybody else
  part(w, h, solid) {
    const g = this.e.grid, n = g.query(w.x, w.y, 0.9); let x = 0, y = 0;
    for (let q = 0; q < n; q++) { const i = g.out[q]; if (g.id[i] === w.id || g.level[i] !== (w.level == null ? -100 : w.level)) continue; const b = this.e.bodies[g.id[i]], dx = w.x - (b ? b.x : g.x[i]), dy = w.y - (b ? b.y : g.y[i]), d = Math.hypot(dx, dy), R = w.r + g.r[i] + 0.04; if (d >= R) continue; const k = (R - d) * (b && b.isWalker ? 0.5 : 1); if (d > 1e-4) { x += dx / d * k; y += dy / d * k; } else { x += k * (w.id & 1 ? 1 : -1); } }
    const l = Math.hypot(x, y); if (l < 1e-5) return; const m = Math.min(l, 1.6 * h); moveBody(w, x / l * m, y / l * m, solid, this.e.ground, this.e.doors);
  }

  // hinged and sliding doors: queue, wait until it is open and nobody comes the other way, go through, maybe hold it
  portal(w, s, h) {
    const d = s.door, o = s.side, ln = (w.x - d.x) * d.nx + (w.y - d.y) * d.ny, lt = (w.x - d.x) * d.tx + (w.y - d.y) * d.ty, narrow = d.width < 1.7;
    if (w.door !== d) { w.door = d; w.phase = 0; w.side = o; }
    if (w.phase <= 1) {
      let ahead = d.swing === 'both' || d.type !== 'hinged' || (d.swing === 'in') === (o > 0) ? 0.95 : d.leafLen + 0.55, k = 0, against = false; const mine = Math.abs(ln) + Math.abs(lt) * 0.2;
      for (const v of this.list) { if (v === w || v.door !== d || v.far) continue; if (v.phase === 2 || (v.phase === 3 && v.side !== o)) { if (v.side !== o && narrow) against = true; if (v.side === o && v.phase === 2) { const vn = ((v.x - d.x) * d.nx + (v.y - d.y) * d.ny) * o; if (vn > -0.1) k = Math.max(k, 0.5); } } else if (v.phase <= 1 && v.side === o) { const vm = Math.abs((v.x - d.x) * d.nx + (v.y - d.y) * d.ny) + Math.abs((v.x - d.x) * d.tx + (v.y - d.y) * d.ty) * 0.2; if ((narrow || (d.width < 3)) && (vm < mine - 0.02 || (Math.abs(vm - mine) <= 0.02 && v.id < w.id))) k++; } }
      const me = this.e.me, mn = (me.x - d.x) * d.nx + (me.y - d.y) * d.ny, mt = (me.x - d.x) * d.tx + (me.y - d.y) * d.ty; if (narrow && d.on(me.level) && Math.abs(mn) < 1.4 && Math.abs(mt) < d.hw + 0.3 && mn * o < 0.35) against = true;
      d.lane(o, ahead + k * 0.75, TGT); if (against) { const q = o * (d.hw + 0.4); TGT.x += d.tx * q; TGT.y += d.ty * q; }
      const at = Math.hypot(TGT.x - w.x, TGT.y - w.y); w.phase = at < 0.4 || (k === 0 && !against && Math.abs(lt) < d.hw + 0.3 && ln * o < ahead + 0.3) ? 1 : 0;
      if (w.phase === 1 && k === 0 && !against && d.passable) { w.phase = 2; w.mark = 1e9; } else return at > 0.15;
    }
    if (w.phase === 2) {
      const f = ln * o, lat = d.width >= 1.7 ? Math.min(d.hw - 0.42, 1.1) * o : 0; // line up first, then straight through
      if (f > 0.5 && Math.abs(lt - lat) > 0.14) d.lane(o, Math.max(0.5, f - 0.35), TGT); else d.lane(o, -1.15, TGT);
      if (f < 0) w.level = d.levels[o > 0 ? 1 : 0];
      if (f < -0.85) {
        this.stats.crossed++; if (d.type === 'hinged' && !d.latched && this.follower(w, d, o, f)) { w.phase = 3; w.holding = 2.6; this.stats.held++; } else { this.leave(w); this.next(w); } }
      return true;
    }
    // hold the door: stand past the tip of the open leaf, clear of the way through, and look back
    w.holding -= h; const l = d.leaves[d.leaves.length > 1 ? (o > 0 ? 1 : 0) : 0], f = d.leafLen + 0.42; TGT.x = l.px - d.nx * o * f - d.tx * l.s * 0.12; TGT.y = l.py - d.ny * o * f - d.ty * l.s * 0.12;
    if (w.holding <= 0 || !this.follower(w, d, o, -9)) { this.leave(w); this.next(w); return true; }
    d.holdUntil = this.e.time + 0.35; if (Math.hypot(TGT.x - w.x, TGT.y - w.y) < 0.25) { this.turn(w, Math.atan2(d.x - w.x, -(d.y - w.y)), h); return false; } return true;
  }
  follower(w, d, o) {
    const near = (x, y) => { const n = ((x - d.x) * d.nx + (y - d.y) * d.ny) * o; return n > -0.5 && n < 3.6 && Math.abs((x - d.x) * d.tx + (y - d.y) * d.ty) < d.hw + 1.4; };
    for (const v of this.list) if (v !== w && v.door === d && v.side === o && v.phase < 3 && near(v.x, v.y)) return true;
    const m = this.e.me; return d.on(m.level) && near(m.x, m.y) && (m.wx * d.nx + m.wy * d.ny) * o < -0.3;
  }
  // revolving door: wait for an empty compartment, walk round with it
  spin(w, s, h) {
    const d = s.door, o = s.side, st = 2 * Math.PI / d.wings, entry = Math.atan2(d.ny * o, d.nx * o);
    if (w.door !== d) { w.door = d; w.phase = 0; w.side = o; w.sector = -1; }
    if (w.phase <= 1) {
      let k = 0; const m = Math.hypot(w.x - d.x, w.y - d.y); for (const v of this.list) if (v !== w && v.door === d && v.side === o && v.phase <= 1 && Math.hypot(v.x - d.x, v.y - d.y) < m) k++;
      const a = d.R + 0.42 + k * 0.8; TGT.x = d.x + d.nx * o * a; TGT.y = d.y + d.ny * o * a; const at = Math.hypot(TGT.x - w.x, TGT.y - w.y); w.phase = at < 0.3 ? 1 : 0;
      if (w.phase === 1 && k === 0 && d.w > 0.4) for (let q = 0; q < d.wings; q++) { const off = wrap(d.phi + (q + 0.5) * st - entry); if (off > -0.75 && off < -0.4 && d.claims[q] < 0 && this.roomIn(d, d.phi + (q + 0.5) * st, w)) { d.claims[q] = w.id; w.sector = q; w.phase = 2; w.mark = 1e9; break; } }
      if (w.phase < 2) return at > 0.12;
    }
    if (w.phase === 2) {
      const c = d.phi + (w.sector + 0.5) * st, off = wrap(c - entry - Math.PI), rho = d.R * 0.6;
      if (Math.abs(off) < 0.5) { w.phase = 4; d.claims[w.sector] = -1; w.sector = -1; w.level = d.levels[o > 0 ? 1 : 0]; } else { TGT.x = d.x + Math.cos(c + 0.12) * rho; TGT.y = d.y + Math.sin(c + 0.12) * rho; w.stuckT = 0; return true; }
    }
    const a = d.R + 0.7; TGT.x = d.x - d.nx * o * a; TGT.y = d.y - d.ny * o * a; if (Math.hypot(TGT.x - w.x, TGT.y - w.y) < 0.35) { this.stats.crossed++; this.leave(w); this.next(w); } return true;
  }
  roomIn(d, c, w) { const g = this.e.grid, n = g.query(d.x + Math.cos(c) * d.R * 0.6, d.y + Math.sin(c) * d.R * 0.6, 0.75); for (let q = 0; q < n; q++) if (g.id[g.out[q]] !== w.id) return false; return true; }
}
const s2 = (w) => { const s = w.route[w.ri]; return (w.door && w.phase !== 2 && w.phase !== 4) || (s && !s.door && (!w.route[w.ri + 1] || w.route[w.ri + 1].wait != null)); };
