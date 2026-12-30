// Adaptive quality: watches real frame times. First it walks a short ladder of render scales; when fewer pixels do not help, or not enough, it drops a quality level (never one
// the visitor picked) without a reload. Pixels creep back when there is room; a level never comes back up during a visit, so nothing can swing to and fro.
// The picture itself follows a level in one step (`k`; ten small ones made every leaf edge against the sky shimmer ten times), and only while the camera moves: a still picture never changes its sharpness under the player's eyes.
const LADDER = [1, 0.9, 0.8, 0.7, 0.6, 0.5], STEP = 0.1, PAUSE = 400, LAST = LADDER.length - 1, BEATS = 12;

export class Governor {
  // host, all optional: canDrop() → may the quality fall? drop(toLow) lowers it, giveBack() undoes every drop, held() it has proved itself, fixed() long frames are not to be judged (test pages name their level)
  constructor(apply, { enabled = true, slow = 1000 / 50, fast = 1000 / 56, host = {} } = {}) {
    Object.assign(this, { apply, enabled, host, base: [slow, fast], last: 0, buf: new Float32Array(90), n: 0, span: 0, hold: 0, eye: null, stepped: 0, beat: 0, beatAt: -1e9, probe: null, drops: 0, first: 0, final: false, late: 0 }); this.clean();
    globalThis.document?.addEventListener('visibilitychange', () => this.reset()); globalThis.addEventListener?.('resize', () => this.reset());
  }
  clean() { Object.assign(this, { level: 0, k: 1, floor: LAST, retry: 12000, probing: false, before: 0, good: 0 }); }
  get scale() { return LADDER[this.level]; }
  get slow() { return Math.max(this.base[0], this.beat * 1.2); } // a display or a power saver that gives 30 pictures a second is not a slow computer
  get fast() { return Math.max(this.base[1], this.beat * 1.07); }
  reset(wait = 1500, now = performance.now()) { this.last = 0; this.n = this.span = this.late = 0; this.good = 0; this.probe = null; this.hold = now + wait; }
  // back to full resolution after another quality was set
  restart(now) { this.clean(); this.reset(1500, now); }
  // once a frame with the camera, before anything is drawn: one step towards the level when the picture is changing anyway, all of it at a cut
  follow(cam, now) {
    const p = cam.position, q = cam.quaternion, e = this.eye ||= { p: p.clone(), q: q.clone(), f: cam.fov }, d = e.p.distanceTo(p), a = e.q.angleTo(q), f = Math.abs(e.f - cam.fov); e.p.copy(p); e.q.copy(q); e.f = cam.fov;
    if (this.k === this.scale || !this.enabled) return; const cut = d > 4 || a > 0.7; if (!cut && (now - this.stepped < PAUSE || !(d > 0.012 || a > 0.0025 || f > 0.05))) return;
    const t = this.scale - this.k; this.k = cut || Math.abs(t) <= STEP * 1.01 ? this.scale : this.k + Math.sign(t) * STEP; this.stepped = now; this.apply(this.k); this.hold = now + 1200; this.last = 0;
  }
  set(level, now) { this.level = level; this.n = this.span = 0; this.good = 0; this.last = 0; this.hold = now + 1200; } // let the new buffers settle before judging
  // Once a frame, first thing. True: draw nothing this time. A dozen empty frames tell how often the display asks at all; the last picture stays up meanwhile
  frame(now) {
    if (!this.enabled) return false; const ms = now - this.last, had = this.last > 0; this.last = now;
    if (globalThis.document?.hidden) { this.probe = null; this.n = this.span = this.late = 0; return false; }
    if (this.probe) return this.empty(ms, now);
    if (this.k !== this.scale && !(ms > 60)) { this.n = this.span = 0; return false; } // on the way to a level: nothing to judge yet
    if (!had || ms <= 0 || now < this.hold) return false;
    if (ms > 250 && (this.host.fixed?.() || ms > 10000 || ++this.late < 4)) return false; // one long frame is a stall or a tab switch; a row of them is a computer that cannot keep up
    if (ms <= 250) this.late = 0;
    this.buf[this.n++] = ms; this.span += ms; if (this.n < this.buf.length && (this.span < 3000 || this.n < 9) && (this.span < 6000 || this.n < 3)) return false;
    const s = this.buf.slice(0, this.n).sort(), med = s[this.probing ? Math.floor(this.n * 0.86) : this.n >> 1] /* a step up has to hold for nearly every frame */, span = this.span; this.n = this.span = 0; this.judge(med, span, now); return !!this.probe;
  }
  empty(ms, now) {
    const P = this.probe; if (P.n++) P.t.push(ms); if (P.n <= BEATS && now - P.at < 1200) return true;
    const t = P.t.slice(2).sort((a, b) => a - b); this.beat = Math.min(40, t[t.length >> 1] || 0); this.beatAt = now; this.probe = null; this.last = 0; this.hold = now + 300; return false;
  }
  ask(now) { if (!this.may() || now - this.beatAt < 30000) return false; // hand-stepped test pages name their level and never get here
    this.probe = { n: 0, at: now, t: [] }; return true; }
  judge(med, span, now) {
    if (this.beat && med < this.beat * 0.9) this.beat = 0; // the display asks more often again
    if (med <= this.slow) {
      if (this.drops && !this.final) { this.final = true; this.host.held?.(); }
      if (this.probing) { this.probing = false; this.retry = Math.max(12000, this.retry * 0.75); }
      this.good = med < this.fast ? this.good + span : 0;
      if (this.level > 0 && this.good > this.retry) { this.probing = true; this.set(this.level - 1, now); }
      return;
    }
    this.good = 0;
    if (this.probing) { this.probing = false; this.retry = Math.min(this.retry * 2, 240000); this.set(this.level + 1, now); return; } // the step up did not hold
    if (this.floor === 0 && !this.may()) return; if (med < 200 && this.ask(now)) return; // no display is that slow; else judged again with the display's own beat known
    if (this.may() && med > 2.2 * this.slow) return this.fall(med, now, med > 4 * this.slow); // far too slow: sharpness is not the first thing to try
    // two steps that bought nothing: the limit is not the pixels, so give them back
    if (this.level >= 2 && this.before && med > this.before * 0.95) return this.stuck(med, now);
    if (this.level < (this.may() ? 3 : this.floor)) { if (this.level === 0) this.before = med; this.set(Math.min(this.floor, this.level + (med > 1.6 * this.slow ? 2 : 1)), now); return; }
    if (this.may()) this.fall(med, now);
  }
  may() { return !this.stopped && !!this.host.canDrop?.(); }
  stuck(med, now) {
    if (this.may()) return this.fall(med, now);
    if (this.drops && !this.final && med > this.first * 0.95 && med < 60) { this.drops = 0; this.stopped = true; this.host.giveBack?.(); this.restart(now); this.floor = 0; return; } // the lowest level bought nothing either
    this.before = 0; this.set(0, now); this.floor = 0;
  }
  fall(med, now, toLow = false) { if (!this.drops++) this.first = med; this.final = false; this.host.drop(toLow); this.restart(now); this.hold = now + 2500; }
}
