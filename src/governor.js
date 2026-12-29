// Adaptive quality: watches real frame times and walks a short ladder of render scales. Steps down when frames run long for a while,
// creeps back up when there is room, and remembers a level that did not hold so it cannot oscillate.
// The picture itself follows a level in one step (`k`; ten small ones made every leaf edge against the sky shimmer ten times), and only while the camera moves: a still picture never changes its sharpness under the player's eyes.
const LADDER = [1, 0.9, 0.8, 0.7, 0.6, 0.5], STEP = 0.1, PAUSE = 400;

export class Governor {
  constructor(apply, { enabled = true, slow = 1000 / 50, fast = 1000 / 56 } = {}) {
    Object.assign(this, { apply, enabled, slow, fast, level: 0, last: 0, buf: new Float32Array(90), n: 0, hold: 0, good: 0, retry: 12000, probing: false, floor: LADDER.length - 1, before: 0, k: 1, stepped: 0, eye: null });
    document.addEventListener('visibilitychange', () => this.reset()); addEventListener('resize', () => this.reset());
  }
  get scale() { return LADDER[this.level]; }
  reset(wait = 1500) { this.last = 0; this.n = 0; this.good = 0; this.hold = performance.now() + wait; }
  // back to full resolution after the player picks another quality
  restart() { this.level = 0; this.k = 1; this.floor = LADDER.length - 1; this.retry = 12000; this.probing = false; this.reset(); }
  // once a frame with the camera, before anything is drawn: one step towards the level when the picture is changing anyway, all of it at a cut
  follow(cam, now) {
    const p = cam.position, q = cam.quaternion, e = this.eye ||= { p: p.clone(), q: q.clone(), f: cam.fov }, d = e.p.distanceTo(p), a = e.q.angleTo(q), f = Math.abs(e.f - cam.fov); e.p.copy(p); e.q.copy(q); e.f = cam.fov;
    if (this.k === this.scale || !this.enabled) return; const cut = d > 4 || a > 0.7; if (!cut && (now - this.stepped < PAUSE || !(d > 0.012 || a > 0.0025 || f > 0.05))) return;
    const t = this.scale - this.k; this.k = cut || Math.abs(t) <= STEP * 1.01 ? this.scale : this.k + Math.sign(t) * STEP; this.stepped = now; this.apply(this.k); this.hold = now + 1200; this.last = 0;
  }
  set(level, now) { this.level = level; this.n = 0; this.good = 0; this.last = 0; this.hold = now + 1200; } // let the new buffers settle before judging
  frame(now) {
    if (!this.enabled) return; if (this.k !== this.scale) { this.last = 0; this.n = 0; return; } // on the way to a level: nothing to judge yet
    const ms = now - this.last; this.last = now;
    if (ms <= 0 || ms > 250 || document.hidden || now < this.hold) return; // stalls, tab switches and hand-stepped test frames say nothing about the GPU
    this.buf[this.n++] = ms; if (this.n < this.buf.length) return;
    this.n = 0; const s = this.buf.sort(), med = s[45], span = s.reduce((a, b) => a + b, 0);
    if (med > this.slow) {
      this.good = 0;
      if (this.probing) { this.probing = false; this.retry = Math.min(this.retry * 2, 240000); this.set(this.level + 1, now); return; } // the step up did not hold
      // two steps that bought nothing: the limit is the CPU or a capped display, so give the pixels back
      if (this.level >= 2 && this.before && med > this.before * 0.95) { this.floor = 0; this.before = 0; this.set(0, now); return; }
      if (this.level < this.floor) { if (this.level === 0) this.before = med; this.set(this.level + (med > 1.6 * this.slow && this.level + 2 <= this.floor ? 2 : 1), now); }
      return;
    }
    if (this.probing) { this.probing = false; this.retry = Math.max(12000, this.retry * 0.75); }
    this.good = med < this.fast ? this.good + span : 0;
    if (this.level > 0 && this.good > this.retry) { this.probing = true; this.set(this.level - 1, now); }
  }
}
