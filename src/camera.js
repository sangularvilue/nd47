// Camera feel: a third-person follow camera with a collision-aware boom, and an inertial fly camera (drone and photo mode).
// Plan coords as everywhere: x east, y north, up; world = (x, up, -y). Looking around is never filtered through the follow
// spring: orientation comes straight from the input, only the point the camera hangs from is damped.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
// Critically damped spring, exact for any time step. s = { x, v }
export function spring(s, target, omega, dt) {
  const d = s.x - target, e = Math.exp(-omega * dt), t = (s.v + omega * d) * dt;
  s.v = (s.v - omega * t) * e; s.x = target + (d + t) * e; return s.x;
}
// Look input: most of a movement lands on the very next frame, the rest is spread over a few so uneven mouse packets do not show.
export class Look {
  constructor() { this.x = this.y = 0; }
  add(dx, dy) { this.x += dx; this.y += dy; }
  clear() { this.x = this.y = 0; }
  take(dt) { const f = Math.max(0.6, 1 - Math.exp(-dt * 55)), o = [this.x * f, this.y * f]; this.x -= o[0]; this.y -= o[1]; if (Math.abs(this.x) + Math.abs(this.y) < 1e-5) this.clear(); return o; }
}
// Smooth, aperiodic wobble in about -1..1 (three incommensurate sines; no table, no allocation)
const wob = (t, s) => (Math.sin(t * 1.0 + s) + 0.6 * Math.sin(t * 2.17 + s * 1.7) + 0.35 * Math.sin(t * 4.31 + s * 2.9)) / 1.95;

// Tree trunks for the camera: a hash of circles
export class Posts {
  constructor(list, cell = 12) { this.cell = cell; this.g = new Map(); for (const p of list) { const k = this.key(p[0], p[1]); let l = this.g.get(k); if (!l) this.g.set(k, l = []); l.push(p); } }
  key(x, y) { return Math.floor(x / this.cell) * 100003 + Math.floor(y / this.cell); }
  // nearest post whose edge is within `pad` of (x, y), or null
  hit(x, y, pad) {
    const c = this.cell;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = this.g.get(this.key(x + i * c, y + j * c)); if (l) for (const p of l) if (Math.hypot(p[0] - x, p[1] - y) < p[2] + pad) return p; }
    return null;
  }
}

const PAD = 0.42;        // clearance that keeps the near plane (0.3 m) out of a wall at any angle
const SHOULDER = 0.52, EYE = 1.6;

export class FollowCamera {
  constructor({ reduced = false } = {}) {
    this.reduced = reduced; this.px = { x: 0, v: 0 }; this.py = { x: 0, v: 0 }; this.ph = { x: 0, v: 0 };
    this.dist = 4; this.side = SHOULDER; this.fov = 0; this.t = 0; this.move = 0; this.run = 0; this.stride = 0; this.occ = 0; this.intro = 0; this.ready = false;
    this.pos = [0, 0, 0]; this.pitch = 0; this.yaw = 0; this.roll = 0;
  }
  snap(x, y, h) { for (const [s, v] of [[this.px, x], [this.py, y], [this.ph, h]]) { s.x = v; s.v = 0; } this.dist = 99; this.occ = 0; this.ready = true; }
  // arrival: begin wide and high, settle on to the shoulder. The player already has control.
  arrive() { if (!this.reduced) this.intro = 1; }
  /** env: { ray(x0,y0,x1,y1) → 0..1, push?(x,y,r) → [x,y], ground(x,y), ceil?: number, posts?: Posts } */
  update(dt, p, env) {
    // a teleport is a cut, not a flight across campus
    if (!this.ready || Math.hypot(this.px.x - p.x, this.py.x - p.y) > 6 || Math.abs(this.ph.x - p.h) > 4) this.snap(p.x, p.y, p.h);
    this.t += dt;
    const run = p.speed > 3.2 ? 1 : 0;
    this.move = damp(this.move, clamp(p.speed / 1.9, 0, 1), 5, dt); this.run = damp(this.run, run, 3.2, dt);
    this.intro = this.intro > 0.002 ? this.intro * Math.exp(-dt * 1.5) : 0;
    spring(this.px, p.x, 16, dt); spring(this.py, p.y, 16, dt); spring(this.ph, p.h, 9, dt); // slower vertically: steps and kerbs do not jolt
    const it = this.intro, yaw = p.yaw, pitch = clamp(p.pitch + it * 0.07, -1.2, 1.25);
    const sy = Math.sin(yaw), cy = Math.cos(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const x0 = this.px.x, y0 = this.py.x, h0 = this.ph.x + EYE;
    // shoulder first: standing beside a wall pulls the camera in behind the head instead of through the masonry
    const wantS = SHOULDER * (1 - 0.25 * this.run), sr = env.ray(x0, y0, x0 + cy * (wantS + PAD), y0 + sy * (wantS + PAD));
    const s1 = Math.max(0, sr * (wantS + PAD) - PAD); this.side = s1 < this.side ? s1 : damp(this.side, s1, 5, dt);
    const ax = x0 + cy * this.side, ay = y0 + sy * this.side, ah = h0 + 0.06 + it * 1.6;
    // boom: plan direction away from the view is (sin yaw, -cos yaw)
    const want = p.dist * (1 + 0.1 * this.run) + it * 7, bx = sy * cp, by = -cy * cp;
    let d = want;
    for (const o of [0, -PAD * 0.8, PAD * 0.8]) {
      const L = want + PAD, ox = ax + cy * o, oy = ay + sy * o; // side rays start inside the shoulder clearance
      const t = env.ray(ox, oy, ox + bx * L, oy + by * L); if (t < 1) d = Math.min(d, t * L - PAD);
    }
    // terrain and ceiling: march out along the boom
    const under = (q) => ah + sp * q < env.ground(ax + bx * q, ay + by * q) + 0.36 || (env.ceil != null && ah + sp * q > env.ceil - 0.36);
    const N = 10; for (let i = 1; i <= N; i++) { const q = (d * i) / N; if (under(q)) { let a = (d * (i - 1)) / N, b = q; for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (under(m)) b = m; else a = m; } d = a; break; } }
    // trunks: never end up inside one; step in front of one that keeps hiding the agent
    if (env.posts) {
      let q = d, n = 0; while (q > 0.5 && n++ < 40 && env.posts.hit(ax + bx * q, ay + by * q, 0.4)) q -= 0.15; d = q;
      let block = 0; for (q = 0.8; q < d; q += 0.35) if (env.posts.hit(ax + bx * q, ay + by * q, 0.02)) { block = q; break; }
      this.occ = block ? Math.min(1.2, this.occ + dt) : Math.max(0, this.occ - dt * 2);
      if (block && this.occ > 0.7) d = Math.min(d, Math.max(0.6, block - 0.45));
    }
    d = Math.max(0.12, d);
    this.dist = d < this.dist ? d : damp(this.dist, d, 3.5, dt); // in at once, out gently
    // handheld: a slow drift standing still, a soft step-linked bob on the move
    let hx = 0, hy = 0, rx = 0, ry = 0, rz = 0;
    if (!this.reduced) {
      this.stride += p.speed * dt * (run ? 2.5 : 4.2);
      const m = this.move, r = this.run, k = 0.35 + 0.65 * m, t = this.t * (0.55 + 0.5 * m), room = clamp(this.dist / 2, 0, 1);
      hx = (wob(t, 1.3) * 0.010 * k + Math.sin(this.stride * 0.5) * 0.010 * m) * room; hy = (wob(t, 4.1) * 0.008 * k + Math.sin(this.stride) * (0.006 + 0.012 * r) * m) * room;
      rx = wob(t, 7.7) * 0.0022 * k + Math.sin(this.stride + 0.6) * 0.0011 * m; ry = wob(t * 0.9, 9.2) * 0.0026 * k; rz = wob(t * 0.8, 2.6) * 0.0026 * k + Math.sin(this.stride * 0.5) * 0.0016 * m;
    }
    this.pos[0] = ax + bx * this.dist + cy * hx; this.pos[1] = ah + sp * this.dist + hy; this.pos[2] = ay + by * this.dist + sy * hx;
    // last word: keep the lens off any wall it is sliding along, and on the agent's side of it
    if (env.push) {
      const q = env.push(this.pos[0], this.pos[2], 0.4), t = env.ray(x0, y0, q[0], q[1]);
      if (t < 1) { const L = Math.hypot(q[0] - x0, q[1] - y0) || 1, f = Math.max(0, t - 0.2 / L); q[0] = x0 + (q[0] - x0) * f; q[1] = y0 + (q[1] - y0) * f; }
      this.pos[0] = q[0]; this.pos[2] = q[1]; this.pos[1] = Math.max(this.pos[1], env.ground(q[0], q[1]) + 0.36);
    }
    this.yaw = yaw + ry; this.pitch = -pitch + rx; this.roll = rz;
    const base = p.aspect < 1 ? 64 : 50; // upright phones: a 50 degree frame would be a keyhole
    this.fov = base + 6 * this.run + (this.reduced ? 0 : it * 4);
    return this;
  }
  apply(camera) {
    camera.position.set(this.pos[0], this.pos[1], -this.pos[2]); camera.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ');
    if (Math.abs(camera.fov - this.fov) > 0.01) { camera.fov = this.fov; camera.updateProjectionMatrix(); }
  }
}

// Fly camera. Position lives outside (a world-space vector others may set at any time); only the velocity is kept here.
export class FlyCamera {
  constructor() { this.v = [0, 0, 0]; this.bank = 0; }
  stop() { this.v[0] = this.v[1] = this.v[2] = 0; this.bank = 0; }
  // input: ix, iy, iz in -1..1 (right, forward, up); yaw/pitch as a three.js YXZ camera
  update(dt, pos, yaw, pitch, ix, iy, iz, speed, { accel = 3.4, brake = 2.6, floor = null } = {}) {
    const cp = Math.cos(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw), v = this.v;
    const tx = (-sy * cp * iy + cy * ix) * speed, ty = (Math.sin(pitch) * iy + iz) * speed, tz = (-cy * cp * iy - sy * ix) * speed;
    const k = ix || iy || iz ? accel : brake;
    // position is integrated exactly for the exponential approach, so the feel does not depend on the frame rate
    const e = Math.exp(-k * dt), g = (1 - e) / k, T = [tx, ty, tz], ax = ['x', 'y', 'z'];
    for (let i = 0; i < 3; i++) { pos[ax[i]] += T[i] * dt + (v[i] - T[i]) * g; v[i] = T[i] + (v[i] - T[i]) * e; if (!T[i] && Math.abs(v[i]) < 1e-3) v[i] = 0; }
    if (floor) { const f = floor(pos.x, -pos.z); if (pos.y < f) { pos.y = f; if (v[1] < 0) v[1] = 0; } }
    const lateral = (v[0] * cy - v[2] * sy) / Math.max(1, speed); this.bank = damp(this.bank, -lateral * 0.045, 3, dt);
    if (Math.abs(this.bank) < 1e-4) this.bank = 0;
  }
}
