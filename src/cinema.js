// The film layer: composed title shots, true dissolves between them, and dissolves whenever the view cuts somewhere else.

import { there } from './places.js';

// Shots in plan metres: from and to are [x, height above ground, y]; the camera drifts between them, always on `look`.
// Every path was checked against the tree and building data for clearance and a clear line to the subject.
// needs: a place that may still be on its way (src/places.js); until it is there the shot is left out
export const SHOTS = (L) => [
  { name: 'The Golden Dome', sub: 'Main Building', from: [23, 6, -168], to: [21.5, 9, -118], look: [L.dome.x, 37, L.dome.y], fov: 34 },
  { name: 'Touchdown Jesus', sub: 'The Word of Life, Hesburgh Library', from: [432, 1.5, -171], to: [428, 1.3, -160], look: [426, 19.5, -98], fov: 52 },
  { name: 'Main Quad', sub: 'Late afternoon', from: [62, 1.9, -176], to: [58, 1.8, -186], look: [-60, 9, -262], fov: 42 },
  { name: 'Basilica of the Sacred Heart', sub: 'God Quad', from: [-20, 2.2, -130], to: [-26, 3, -112], look: [-46, 32, -60], fov: 46 },
  { name: "St. Mary's Lake", sub: 'Looking east to the Dome', from: [-640, 5, 20], to: [-604, 4.4, 11], look: [L.dome.x, 26, L.dome.y], fov: 26, needs: "St. Mary's Lake" },
  { name: 'Notre Dame Stadium', sub: 'From the south-west', from: [250, 95, -720], to: [300, 84, -760], look: [L.stadium.x, 5, L.stadium.y], fov: 34, needs: 'Notre Dame Stadium' },
  { name: 'The Grotto', sub: 'Our Lady of Lourdes', from: [-117.2, 1.75, 0.9], to: [-112.9, 1.65, 1.3], look: [-98.4, 3.0, 1.4], fov: 47, needs: 'The Grotto' },
];

export class Dissolve {
  constructor(canvas, reduced) { this.src = canvas; this.reduced = reduced; const c = (this.c = document.createElement('canvas')); c.id = 'dissolve'; canvas.after(c); this.g = c.getContext('2d'); this.timer = 0; this.slow = 0; this.frames = 0; }
  // running average of the real frame time; a machine that needs half a second a frame gets a plain cut
  frame(ms) { this.frames++; this.slow = this.slow ? this.slow * 0.8 + ms * 0.2 : ms; }
  // call before anything moves: `render` redraws the current view so its pixels can be read in the same task
  take(render, sec = 1.6, zoom = 1) {
    if (this.frames < 3 || this.slow > 160) return false;
    render(); const k = Math.min(1, 1920 / this.src.width), w = Math.round(this.src.width * k), h = Math.round(this.src.height * k), s = this.c.style;
    if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; }
    this.g.drawImage(this.src, 0, 0, w, h);
    s.transition = 'none'; s.opacity = '1'; s.transform = 'none'; void this.c.offsetWidth;
    // the outgoing frame keeps drifting at the speed the camera had, so the move carries through the dissolve
    s.transition = `opacity ${sec}s cubic-bezier(.45,0,.55,1), transform ${sec}s linear`; s.opacity = '0'; if (!this.reduced) s.transform = `scale(${zoom})`;
    clearTimeout(this.timer); this.timer = setTimeout(() => { this.c.width = this.c.height = 1; }, sec * 1000 + 200);
    return true;
  }
}

export class Director {
  constructor({ shots, camera, ground, dissolve, render, caption, reduced = false, dur = 11 }) { Object.assign(this, { shots, camera, ground, dissolve, render, caption, reduced, dur }); this.t = 0; this.i = -1; }
  pose(s, k) {
    const e = this.reduced ? 0.6 : k, m = (a, b) => a + (b - a) * e, x = m(s.from[0], s.to[0]), y = m(s.from[2], s.to[2]), c = this.camera;
    // the ground height is taken from the ends, so a path over uneven ground stays a clean line
    const h = m(s.from[1] + this.ground(s.from[0], s.from[2]), s.to[1] + this.ground(s.to[0], s.to[2]));
    c.position.set(x, Math.max(h, this.ground(x, y) + 0.8), -y); c.lookAt(s.look[0], s.look[1] + this.ground(s.look[0], s.look[2]), -s.look[2]);
    // wide screens: turn a little left, so the subject stands clear of the menu
    if (c.aspect > 1.2) c.rotateOnWorldAxis(c.up, Math.atan(Math.tan(s.fov * Math.PI / 360) * c.aspect) * 0.2);
    // upright screens: open the lens enough to keep the subject's width
    const f = c.aspect < 1 ? Math.min(75, s.fov * 1.55) : s.fov; if (c.fov !== f) { c.fov = f; c.updateProjectionMatrix(); }
  }
  // how much the subject grows per dissolve at this shot's speed
  zoom(s, sec) { const d = (p) => Math.hypot(p[0] - s.look[0], p[1] - s.look[1], p[2] - s.look[2]), v = (d(s.from) - d(s.to)) / this.dur; return Math.min(1.1, d(s.to) / Math.max(1, d(s.to) - v * sec)); }
  next() { this.t = (Math.floor(this.t / this.dur) + 1) * this.dur; }
  update(dt) {
    this.t += dt; const n = this.shots.length, at = () => Math.floor(this.t / this.dur) % n; for (let k = 0; k < n && at() !== this.i && this.shots[at()].needs && !there(this.shots[at()].needs); k++) this.next();
    const i = at(), s = this.shots[i];
    if (i !== this.i) {
      if (this.i >= 0) this.dissolve.take(this.render, 1.8, this.zoom(this.shots[this.i], 1.8));
      this.i = i; const c = this.caption; if (c) { c.classList.remove('on'); clearTimeout(this.ct); this.ct = setTimeout(() => { c.textContent = s.name; const e = document.createElement('small'); e.textContent = s.sub; c.append(e); c.classList.add('on'); }, 900); }
    }
    this.pose(s, (this.t % this.dur) / this.dur);
  }
}
