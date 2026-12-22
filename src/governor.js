// Adaptive quality: watches real frame times and walks a short ladder of render scales. Steps down when frames run long for a while,
// creeps back up when there is room, and remembers a level that did not hold so it cannot oscillate.
const LADDER = [1, 0.9, 0.8, 0.7, 0.6, 0.5];

export class Governor {
  constructor(apply, { enabled = true, slow = 1000 / 50, fast = 1000 / 56 } = {}) {
    Object.assign(this, { apply, enabled, slow, fast, level: 0, last: 0, buf: new Float32Array(90), n: 0, hold: 0, good: 0, retry: 12000, probing: false, floor: LADDER.length - 1, before: 0 });
    document.addEventListener('visibilitychange', () => this.reset()); addEventListener('resize', () => this.reset());
  }
  get scale() { return LADDER[this.level]; }
  reset(wait = 1500) { this.last = 0; this.n = 0; this.good = 0; this.hold = performance.now() + wait; }
  // back to full resolution after the player picks another quality
  restart() { this.level = 0; this.floor = LADDER.length - 1; this.retry = 12000; this.probing = false; this.reset(); }
  set(level, now) { this.level = level; this.apply(this.scale); this.n = 0; this.good = 0; this.last = 0; this.hold = now + 1200; } // let the new buffers settle before judging
  frame(now) {
    if (!this.enabled) return;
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
