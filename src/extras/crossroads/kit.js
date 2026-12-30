// Kit of parts for the three student-centre blocks at the stadium. A Front is one flat stretch of wall; its bays are placed by the tables in table.js.
// On a front, t runs to the right as seen from outside, o is metres out of the wall plane and h is world height.
import * as THREE from 'three';
import { GeoBuilder } from '../../geo.js';
import { OPENINGS } from '../../signature/openings.js';

const PALE = [0.590, 0.548, 0.462], PALE2 = [0.51, 0.47, 0.392], DARK = [0.04, 0.036, 0.032], BRONZE = [0.075, 0.056, 0.038], OAK = [0.37, 0.14, 0.042], PULL = [0.40, 0.33, 0.22], ONE = [1, 1, 1], ROOM = [4.3, 4.1];

export class Parts {
  constructor() { this.brick = new GeoBuilder(); this.stone = new GeoBuilder(true); this.glass = new GeoBuilder(); this.pane = []; this.grille = new GeoBuilder(); this.slots = new GeoBuilder(); this.near = new GeoBuilder(true); this.nearBrick = new GeoBuilder(); this.rain = []; this.roof = [new GeoBuilder(), new GeoBuilder(), new GeoBuilder()]; }
}
const NRM = { W: [-1, 0], E: [1, 0], N: [0, 1], S: [0, -1] };

export class Front {
  // at: local plan to campus plan; a, b: ends along the wall in local plan metres; h0, h1: bottom and top of the brick
  constructor(parts, at, side, plane, a, b, h0, h1) {
    const n = NRM[side]; Object.assign(this, { p: parts, at, side, plane, h0, h1, sg: side === 'W' || side === 'N' ? -1 : 1, ew: n[0] !== 0, sn: n[0] + n[1], holes: [] });
    this.t0 = Math.min(a * this.sg, b * this.sg); this.t1 = Math.max(a * this.sg, b * this.sg);
  }
  P(t, o, h) { const s = t * this.sg, q = this.plane + o * this.sn, c = this.ew ? this.at(q, s) : this.at(s, q); return [c[0], h, -c[1]]; }
  q(g, t0, t1, h0, h1, o, col = ONE) { g.quad(this.P(t0, o, h0), this.P(t1, o, h0), this.P(t1, o, h1), this.P(t0, o, h1), [t0, h0], [t1, h0], [t1, h1], [t0, h1], col); }
  // box standing on the wall: faces that show only
  box(g, t0, t1, h0, h1, o0, o1, col = PALE, { top = true, bot = true, ends = true, drop = 0 } = {}) {
    const P = (t, o, h) => this.P(t, o, h), h2 = h1 - drop, F = g.edges ? (a, b, c, d, uv, fl) => g.face(a, b, c, d, col, fl) : (a, b, c, d, uv) => g.quad(a, b, c, d, ...uv, col);
    F(P(t0, o1, h0), P(t1, o1, h0), P(t1, o1, h2), P(t0, o1, h2), [[t0, h0], [t1, h0], [t1, h2], [t0, h2]], [1, 1, bot ? 1 : 0, 1]);
    if (ends) { F(P(t0, o0, h0), P(t0, o1, h0), P(t0, o1, h2), P(t0, o0, h1), [[t0 + o0, h0], [t0 + o1, h0], [t0 + o1, h2], [t0 + o0, h1]], [0, 1, 1, 1]); F(P(t1, o1, h0), P(t1, o0, h0), P(t1, o0, h1), P(t1, o1, h2), [[t1 + o1, h0], [t1 + o0, h0], [t1 + o0, h1], [t1 + o1, h2]], [1, 0, 1, 1]); }
    if (top) F(P(t0, o1, h2), P(t1, o1, h2), P(t1, o0, h1), P(t0, o0, h1), [[t0, o1], [t1, o1], [t1, o0], [t0, o0]], [1, 1, 1, 0]);
    if (bot) F(P(t0, o0, h0), P(t1, o0, h0), P(t1, o1, h0), P(t0, o1, h0), [[t0, o0], [t1, o0], [t1, o1], [t0, o1]], [1, 1, 0, 1]);
  }
  // the wall itself, with the openings left out
  wall(g) {
    const { t0, t1, h0, h1, holes } = this, cut = new Set([t0, t1]);
    for (const h of holes) { const n = h.rise ? 10 : 1; for (let i = 0; i <= n; i++) cut.add(+(h.a + (h.b - h.a) * i / n).toFixed(5)); }
    const xs = [...cut].sort((a, b) => a - b), top = (h, t) => h.h1 + (h.rise ? arcAt(h, t) : 0); let run = null;
    const put = (a, b) => this.q(g, a, b, h0, h1, 0);
    for (let i = 0; i + 1 < xs.length; i++) {
      const a = xs[i], b = xs[i + 1], m = (a + b) / 2, L = holes.filter((h) => m > h.a && m < h.b).sort((p, q) => p.h0 - q.h0);
      if (!L.length) { run ??= a; continue; } if (run != null) { put(run, a); run = null; }
      let la = h0, lb = h0;
      const fill = (ya, yb) => { if (ya - la < 0.005 && yb - lb < 0.005) return; g.quad(this.P(a, 0, la), this.P(b, 0, lb), this.P(b, 0, yb), this.P(a, 0, ya), [a, la], [b, lb], [b, yb], [a, ya], ONE); };
      for (const h of L) { fill(h.h0, h.h0); la = top(h, a); lb = top(h, b); } fill(h1, h1);
    }
    if (run != null) put(run, t1);
  }
  glassPane(t0, t1, h0, h1, o, hi = null) { // hi: heights at the two top corners below an arch
    const g = this.p.glass, [a, b] = hi || [h1, h1], u = (t, h) => [t / ROOM[0], (h - this.h0) / ROOM[1]]; g.quad(this.P(t0, o, h0), this.P(t1, o, h0), this.P(t1, o, b), this.P(t0, o, a), u(t0, h0), u(t1, h0), u(t1, b), u(t0, a), ONE);
  }
  frameOf(x0, w, y0, h, list, lit = false) { for (const [x, y] of list) this.p.pane.push(x - x0, y - y0, lit ? -w : w, h); } // lit: a hall with its lamps on behind the glass

  // one window: [w, h0, h1, { rise, lights, trans: [heights], span: [[h0, h1]], sur, deep, frame }]
  window(t, w, y0, y1, { rise = 0, lights = 1, trans = [], span = [], sur = 0, deep = 0.46, sill = false, stoneJamb = false } = {}) {
    const p = this.p, a = t - w / 2, b = t + w / 2, hole = { a, b, h0: y0, h1: y1, rise }; this.holes.push(hole); const G = stoneJamb || sur ? p.stone : p.brick, face = (A, B, C, D, uv, fl) => (G.edges ? G.face(A, B, C, D, PALE2, fl) : G.quad(A, B, C, D, ...uv, ONE)), P = (x, o, h) => this.P(x, o, h);
    face(P(a, 0, y0), P(a, -deep, y0), P(a, -deep, y1), P(a, 0, y1), [[a, y0], [a + deep, y0], [a + deep, y1], [a, y1]], [1, 0, 0, 0]);
    face(P(b, -deep, y0), P(b, 0, y0), P(b, 0, y1), P(b, -deep, y1), [[b - deep, y0], [b, y0], [b, y1], [b - deep, y1]], [0, 1, 0, 0]);
    const N = rise ? 10 : 1, X = (i) => a + w * i / N, Y = (x) => y1 + (rise ? arcAt(hole, x) : 0);
    for (let i = 0; i < N; i++) { const x0 = X(i), x1 = X(i + 1); face(P(x0, -deep, Y(x0)), P(x1, -deep, Y(x1)), P(x1, 0, Y(x1)), P(x0, 0, Y(x0)), [[x0, 0], [x1, 0], [x1, deep], [x0, deep]], [0, 0, 0, 1]); }
    p.stone.face(P(a, 0, y0), P(b, 0, y0), P(b, -deep, y0 + 0.05), P(a, -deep, y0 + 0.05), PALE2, [0, 0, 1, 0]);
    // lights, storey by storey
    const cuts = [y0, ...span.flat(), y1].sort((m, n) => m - n), lw = w / lights, mw = lights > 1 ? 0.13 : 0;
    for (let k = 0; k < cuts.length; k += 2) {
      const lo = cuts[k], hi = cuts[k + 1], last = k + 2 >= cuts.length, tr = [lo, ...trans.filter((h) => h > lo + 0.2 && h < hi - 0.1), hi];
      for (let i = 0; i < lights; i++) for (let j = 0; j + 1 < tr.length; j++) {
        const x0 = a + lw * i + (i ? mw / 2 : 0), x1 = a + lw * (i + 1) - (i < lights - 1 ? mw / 2 : 0), arch = last && rise && j + 2 === tr.length, n = arch ? Math.max(2, Math.ceil(10 / lights)) : 1, H = arch ? 99 : tr[j + 1] - tr[j];
        for (let m = 0; m < n; m++) { const u0 = x0 + (x1 - x0) * m / n, u1 = x0 + (x1 - x0) * (m + 1) / n, ya = arch ? Y(u0) : tr[j + 1], yb = arch ? Y(u1) : tr[j + 1]; this.glassPane(u0, u1, tr[j], 0, -deep, [ya, yb]); this.frameOf(x0, x1 - x0, tr[j], H, [[u0, tr[j]], [u1, tr[j]], [u1, yb], [u0, tr[j]], [u1, yb], [u0, ya]]); }
      }
      if (rise || lights > 1) for (const h of tr.slice(1, -1)) this.box(p.stone, a, b, h - 0.06, h + 0.06, -deep, -deep + 0.13, PALE, { ends: false }); // transom
    }
    if (rise && lights > 1) this.box(p.stone, a, b, y1 - 0.06, y1 + 0.06, -deep, -deep + 0.13, PALE, { ends: false });
    for (let i = 1; i < lights; i++) { const x = a + lw * i; this.box(p.stone, x - mw / 2, x + mw / 2, y0, Y(x), -deep, -deep + 0.17, PALE, { top: false, bot: false }); }
    for (const [s0, s1] of span) this.spandrel(a, b, s0, s1, -deep, lights);
    if (sur) {
      this.box(p.stone, a - sur, a, y0 - 0.02, y1, 0, 0.06, PALE, { top: false }); this.box(p.stone, b, b + sur, y0 - 0.02, y1, 0, 0.06, PALE, { top: false });
      const R = (x, d) => { const s = (x - t) / (w / 2); return [t + s * (w / 2 + d), (rise ? Y(x) : y1) + d * (rise ? 0.94 : 1)]; };
      for (let i = 0; i < N; i++) { const [u0, v0] = R(X(i), 0), [u1, v1] = R(X(i + 1), 0), [m0, n0] = R(X(i), sur), [m1, n1] = R(X(i + 1), sur); p.stone.face(P(u0, 0.06, v0), P(u1, 0.06, v1), P(m1, 0.06, n1), P(m0, 0.06, n0), PALE, [0, 0, 1, 1]); p.stone.face(P(m0, 0.06, n0), P(m1, 0.06, n1), P(m1, 0, n1), P(m0, 0, n0), PALE, [0, 0, 1, 0]); }
      for (const s of [-1, 1]) this.box(p.stone, t + s * (w / 2 + sur / 2) - sur / 2, t + s * (w / 2 + sur / 2) + sur / 2, y1 - 0.001, y1 + sur * 0.9, 0, 0.058, PALE, { top: true });
    }
    if (sill) this.sill(a - 0.12, b + 0.12, y0);
  }
  sill(a, b, h) { const p = this.P((a + b) / 2, 0, h - 0.2), r = this.P((a + b) / 2, 1, h); this.p.rain.push(...p, Math.atan2(r[0] - p[0], r[2] - p[2]), b - a, Math.min(3.2, h - this.h0)); this.box(this.p.stone, a, b, h - 0.2, h + 0.01, 0, 0.11, PALE, { drop: 0.05 }); }
  // fluted stone panel between two storeys of one window
  spandrel(a, b, h0, h1, o, lights = 1) {
    this.box(this.p.stone, a, b, h0, h1, o, o + 0.09, PALE, { ends: false }); const w = (b - a) / lights;
    for (let i = 0; i < lights; i++) { const n = Math.max(3, Math.round((w - 0.3) / 0.17)), x0 = a + w * i + 0.14, s = (w - 0.28) / n; for (let k = 0; k < n; k++) this.box(this.p.near, x0 + s * k + 0.03, x0 + s * (k + 1) - 0.03, h0 + 0.12, h1 - 0.12, o + 0.09, o + 0.14, PALE, { bot: false }); }
  }
  // n windows side by side, rows from the bottom up: [h0, h1, options]
  group(t, { n = 3, w = 1.0, gap = 0.42, rows, lintel = false }) {
    const W = n * w + (n - 1) * gap;
    for (const [y0, y1, o = {}] of rows) {
      for (let i = 0; i < n; i++) { const x = t - W / 2 + w / 2 + i * (w + gap); if (o.grille) this.grille(x, w, y0, y1); else this.window(x, w, y0, y1, o); }
      this.sill(t - W / 2 - 0.14, t + W / 2 + 0.14, y0); if (lintel && !o.rise) this.box(this.p.stone, t - W / 2 - 0.14, t + W / 2 + 0.14, y1, y1 + 0.24, 0, 0.035, PALE);
    }
  }
  reveal(a, b, y0, y1, d, G = this.p.brick) { const P = (x, o, h) => this.P(x, o, h), f = (A, B, C, D) => (G.edges ? G.face(A, B, C, D, PALE2, [0, 0, 0, 0]) : G.quad(A, B, C, D, [0, 0], [d, 0], [d, y1 - y0], [0, y1 - y0], ONE)); f(P(a, 0, y0), P(a, -d, y0), P(a, -d, y1), P(a, 0, y1)); f(P(b, -d, y0), P(b, 0, y0), P(b, 0, y1), P(b, -d, y1)); f(P(a, -d, y1), P(b, -d, y1), P(b, 0, y1), P(a, 0, y1)); f(P(a, 0, y0), P(b, 0, y0), P(b, -d, y0), P(a, -d, y0)); }
  grille(t, w, y0, y1, d = 0.32) { const a = t - w / 2, b = t + w / 2, x = w > 1.4 ? 10 : 0; /* the shader tells wide ones (1.7) by this */ this.holes.push({ a, b, h0: y0, h1: y1 }); this.reveal(a, b, y0, y1, d); this.p.grille.quad(this.P(a, -d, y0), this.P(b, -d, y0), this.P(b, -d, y1), this.P(a, -d, y1), [x, 0], [x + w, 0], [x + w, y1 - y0], [x, y1 - y0], ONE); }
  slot(t, w, y0, y1, d = 0.7) { const a = t - w / 2, b = t + w / 2; this.holes.push({ a, b, h0: y0, h1: y1 }); this.reveal(a, b, y0, y1, d); this.p.stone.face(this.P(a, -d, y0), this.P(b, -d, y0), this.P(b, -d, y1), this.P(a, -d, y1), DARK, [0, 0, 0, 0]); this.box(this.p.stone, a - 0.08, b + 0.08, y0 - 0.16, y0, 0, 0.07, PALE); }
  // brick pier; steps: heights where it steps back under a sloping stone cap. It ends in a stepped precast cap
  pier(t, w, h0, h1, { out = 0.42, steps = [], cap = 0.42 } = {}) {
    const p = this.p; let y = h0, o = out, ww = w; const n = steps.length;
    for (let i = 0; i <= n; i++) {
      const top = i < n ? steps[i] : h1; this.box(p.brick, t - ww / 2, t + ww / 2, y, top, 0, o, ONE, { top: false, bot: false });
      if (i < n) { const o2 = Math.max(0.14, o - 0.13); this.box(p.stone, t - ww / 2 - 0.05, t + ww / 2 + 0.05, top, top + 0.42, o2 - 0.02, o + 0.06, PALE, { drop: 0.30 }); y = top; o = o2; }
    }
    this.box(p.stone, t - ww / 2 - 0.09, t + ww / 2 + 0.09, h1, h1 + 0.17, -0.42, o + 0.1, PALE); this.box(p.stone, t - ww / 2 + 0.05, t + ww / 2 - 0.05, h1 + 0.17, h1 + cap, -0.3, o - 0.02, PALE); this.box(p.stone, t - ww / 2 + 0.14, t + ww / 2 - 0.14, h1 + cap, h1 + cap + 0.16, -0.2, o - 0.1, PALE);
    const cy = h1 + cap, P = (x, o2, h) => this.P(x, o2, h); // backs of the caps, seen from above and behind
    for (const [k, a, b, z] of [[0.05, h1 + 0.17, cy, -0.3], [-0.09, h1, h1 + 0.17, -0.42]]) p.stone.face(P(t + ww / 2 - k, z, a), P(t - ww / 2 + k, z, a), P(t - ww / 2 + k, z, b), P(t + ww / 2 - k, z, b), PALE, [1, 1, 0, 1]);
  }
  // corbelled band of small upright slots; slots are drawn by a shader and stand out as bricks close by
  corbel(a, b, h, d = 0.10) {
    const { slots, brick, nearBrick } = this.p, H = 0.62; this.box(brick, a, b, h + H, h + H + 0.22, 0, d + 0.02, ONE, { top: true }); this.q(slots, a, b, h, h + H, 0.012);
    const n = Math.round((b - a) / 0.30); for (let i = 0; i < n; i++) { const x = a + (b - a) * (i + 0.5) / n; this.box(nearBrick, x - 0.075, x + 0.075, h, h + H, 0, d, ONE, { top: false }); }
  }
  belt(a, b, h, d = 0.09, H = 0.24, col = PALE) { this.box(this.p.stone, a, b, h, h + H, 0, d, col, { drop: 0.05 }); }
  // canted bay window in pale stone, storeys: [[glass h0, h1], ...]
  bayWindow(t, w, h0, h1, storeys, d = 1.05) {
    const p = this.p, c = 0.72, pts = [[t - w / 2, 0], [t - w / 2 + c, d], [t + w / 2 - c, d], [t + w / 2, 0]], P = (q, h) => this.P(q[0], q[1], h), lev = [h0, ...storeys.flat(), h1];
    for (let i = 0; i < 3; i++) {
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (s) => [a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L], nx = (b[1] - a[1]) / L, no = (b[0] - a[0]) / L, inn = (q, k) => [q[0] + nx * k, q[1] - no * k];
      for (let k = 0; k + 1 < lev.length; k += 2) p.stone.face(P(a, lev[k]), P(b, lev[k]), P(b, lev[k + 1]), P(a, lev[k + 1]), PALE, [1, 1, 1, 1]);
      const n = i === 1 ? 3 : 1, e = 0.15, lw = (L - 2 * e) / n;
      for (const [y0, y1] of storeys) {
        for (const [s0, s1] of [[0, e], ...Array.from({ length: n - 1 }, (_, j) => [e + lw * (j + 1) - 0.06, e + lw * (j + 1) + 0.06]), [L - e, L]]) p.stone.face(P(at(s0), y0), P(at(s1), y0), P(at(s1), y1), P(at(s0), y1), PALE, [1, 1, 0, 0]);
        const mid = y0 + (y1 - y0) * 0.68, A = inn(a, 0.14), B = inn(b, 0.14), M = (s) => [A[0] + (B[0] - A[0]) * s / L, A[1] + (B[1] - A[1]) * s / L];
        for (let j = 0; j < n; j++) for (const [v0, v1] of [[y0, mid], [mid, y1]]) { const s0 = e + lw * j - 0.02, s1 = s0 + lw + 0.04, u = (s, h) => [(t + s) / ROOM[0], (h - this.h0) / ROOM[1]]; p.glass.quad(P(M(s0), v0), P(M(s1), v0), P(M(s1), v1), P(M(s0), v1), u(s0, v0), u(s1, v0), u(s1, v1), u(s0, v1), ONE); this.frameOf(s0, s1 - s0, v0, v1 - v0, [[s0, v0], [s1, v0], [s1, v1], [s0, v0], [s1, v1], [s0, v1]]); }
      }
    }
    const lid = (h, up) => { const [a, b, c2, e] = pts.map((q) => P(q, h)); if (up) p.stone.face(a, b, c2, e, PALE2, [0, 0, 0, 0]); else p.stone.face(e, c2, b, a, PALE2, [0, 0, 0, 0]); }; lid(h1, true); lid(h0, false);
    this.box(p.stone, t - w / 2 + c - 0.1, t + w / 2 - c + 0.1, h1 - 0.3, h1 + 0.12, 0, d + 0.12, PALE); this.box(p.stone, t - w / 2 + c, t + w / 2 - c, h0 - 0.55, h0, 0, d * 0.55, PALE2);
  }
  // deep entrance: glazed doors behind a stone frame with a flat lintel
  entrance(t, w, h, { lights = 4, deep = 1.5, lintel = 0.75, jamb = 0.55, ground = this.h0, oak = false } = {}) {
    const p = this.p, a = t - w / 2, b = t + w / 2, y0 = ground, y1 = ground + h; this.holes.push({ a, b, h0: this.h0, h1: y1 }); this.reveal(a, b, y0 + 0.02, y1, deep, p.stone);
    this.box(p.stone, a - jamb, a, y0, y1, 0, 0.14, PALE, { top: false, bot: false }); this.box(p.stone, b, b + jamb, y0, y1, 0, 0.14, PALE, { top: false, bot: false }); this.box(p.stone, a - jamb - 0.12, b + jamb + 0.12, y1, y1 + lintel, 0, 0.2, PALE); this.box(p.stone, a - jamb - 0.2, b + jamb + 0.2, y1 + lintel, y1 + lintel + 0.16, 0, 0.3, PALE);
    const lw = w / lights, dh = y0 + 2.45;
    const z = -deep, FR = oak ? OAK : BRONZE, bar = (u0, u1, v0, v1, o0, o1, c, g = p.stone) => this.box(g, u0, u1, v0, v1, z + o0, z + o1, c);
    // the two middle leaves open: what belongs to them goes into builders of their own, the post between them half with each
    const M = this.P(t, z, 0), q = lights === 4 ? OPENINGS.find((k) => k.late && Math.hypot(k.x - M[0], k.y + M[2]) < 0.3) : null, own = q ? [1, 2].map(() => ({ trim: new GeoBuilder(true), glass: new GeoBuilder(), pane: [] })) : null, leafOf = (i) => (own && (i === 1 || i === 2) ? own[i - 1] : null);
    if (q) q.parts = own;
    for (let i = 0; i < lights; i++) for (const [v0, v1] of [[y0 + 0.03, dh], [dh, y1]]) { const x0 = a + lw * i, x1 = x0 + lw, L = v0 < dh ? leafOf(i) : null; if (L) { const v = dh - 0.05, at = this.p, u0 = i === 1 ? x0 + 0.05 : x0, u1 = i === 2 ? x1 - 0.05 : x1; this.p = L; this.glassPane(u0, u1, v0, v, z); this.frameOf(x0, lw, v0, v1 - v0, [[u0, v0], [u1, v0], [u1, v], [u0, v0], [u1, v], [u0, v]], true); this.p = at; continue; } this.glassPane(x0, x1, v0, v1, z); this.frameOf(x0, lw, v0, v1 - v0, [[x0, v0], [x1, v0], [x1, v1], [x0, v0], [x1, v1], [x0, v1]], true); }
    for (let i = 0; i <= lights; i++) { const s = a + lw * i, up = own && i === 2 ? dh - 0.05 : y0; bar(s - 0.05, s + 0.05, up, y1, 0, 0.12, FR); if (up > y0) for (const e of [0, 1]) bar(s - 0.05 + 0.05 * e, s + 0.05 * e, y0 + 0.02, up, 0, 0.12, FR, own[e].trim); } bar(a, b, dh - 0.05, dh + 0.08, 0, 0.12, FR);
    for (let i = 0; i < lights; i++) { // each leaf: two stiles, a deep foot rail with its kick plate, a head rail, a pull on both sides of the meeting stile
      const N = leafOf(i)?.trim || p.near, s = a + lw * i + 0.06, t = a + lw * (i + 1) - 0.06, k = oak ? 0.115 : 0.07, foot = y0 + (oak ? 0.3 : 0.24), top = dh - 0.06; for (const [u, v] of [[s, s + k], [t - k, t]]) bar(u, v, y0 + 0.02, top, 0, 0.06, FR, N); bar(s + k, t - k, y0 + 0.02, foot, 0, 0.055, FR, N); bar(s + k, t - k, top - 0.12, top, 0, 0.055, FR, N); bar(s + 0.05, t - 0.05, y0 + 0.04, y0 + 0.2, 0.055, 0.068, PULL, N);
      const x = i % 2 ? s + k / 2 : t - k / 2; bar(x - 0.017, x + 0.017, y0 + 0.8, y0 + 1.45, 0.1, 0.135, PULL, N); for (const y of [0.86, 1.36]) bar(x - 0.012, x + 0.012, y0 + y, y0 + y + 0.03, 0.05, 0.11, PULL, N); }
  }
  // painted steel door of a plant room or a stair: frame, leaves with hinges and a lever, a light over a single leaf
  steelDoor(t, w, y0, h, leaves = 1) {
    const p = this.p, a = t - w / 2, b = t + w / 2, y1 = y0 + h, d = 0.24, C = [0.50, 0.485, 0.44], F = [0.43, 0.415, 0.375], head = leaves === 1 ? y0 + 2.2 : y1 - 0.06; this.holes.push({ a, b, h0: this.h0, h1: y1 }); this.reveal(a, b, y0, y1, d, p.stone);
    const bar = (u0, u1, v0, v1, o0, o1, c, g = p.stone) => this.box(g, u0, u1, v0, v1, o0 - d, o1 - d, c); p.stone.face(this.P(a, -d, y0), this.P(b, -d, y0), this.P(b, -d, head), this.P(a, -d, head), F, [0, 0, 0, 0]); for (const [u, v] of [[a, a + 0.06], [b - 0.06, b]]) bar(u, v, y0, y1, 0, 0.09, F); bar(a, b, head, head + 0.06, 0, 0.09, F); bar(a, b, y1 - 0.06, y1, 0, 0.09, F);
    if (leaves === 1) { this.glassPane(a + 0.06, b - 0.06, head + 0.06, y1 - 0.06, -d); this.frameOf(a + 0.06, w - 0.12, head + 0.06, y1 - head - 0.12, [[a + 0.06, head + 0.06], [b - 0.06, head + 0.06], [b - 0.06, y1 - 0.06], [a + 0.06, head + 0.06], [b - 0.06, y1 - 0.06], [a + 0.06, y1 - 0.06]]); }
    const lw = (w - 0.12) / leaves; for (let i = 0; i < leaves; i++) { const u0 = a + 0.06 + lw * i + 0.006, u1 = u0 + lw - 0.012, k = i % 2 ? 1 : -1, x = i % 2 || leaves === 1 ? u0 + 0.09 : u1 - 0.09; void k; bar(u0, u1, y0 + 0.012, head - 0.006, 0, 0.045, C); bar(u0 + 0.04, u1 - 0.04, y0 + 0.05, y0 + 0.28, 0.045, 0.05, PULL, p.near);
      bar(x - 0.03, x + 0.03, y0 + 0.98, y0 + 1.16, 0.045, 0.06, BRONZE, p.near); bar(Math.min(x, x + (i % 2 || leaves === 1 ? 0.12 : -0.12)), Math.max(x, x + (i % 2 || leaves === 1 ? 0.12 : -0.12)), y0 + 1.06, y0 + 1.085, 0.085, 0.105, BRONZE, p.near); const hx = i % 2 || leaves === 1 ? u1 : u0; for (const y of [0.3, 1.1, head - y0 - 0.35]) bar(hx - 0.012, hx + 0.012, y0 + y, y0 + y + 0.12, 0.045, 0.065, F, p.near); }
    this.box(p.stone, a - 0.14, b + 0.14, y1, y1 + 0.24, 0, 0.05, PALE);
  }
  // tall stone ornament beside an entrance: a shaft with a foot, a middle block and a pointed head
  ornament(t, h0, h1) {
    const g = this.p.stone, s = (w, a, b, o, drop = 0) => this.box(g, t - w / 2, t + w / 2, a, b, 0, o, PALE, { drop }); s(0.34, h0, h0 + 0.3, 0.2); s(0.22, h0 + 0.3, h1 - 0.9, 0.12); s(0.36, (h0 + h1) / 2 - 0.35, (h0 + h1) / 2 + 0.35, 0.19); s(0.42, h1 - 0.9, h1 - 0.45, 0.24); s(0.26, h1 - 0.45, h1, 0.17); s(0.12, h1, h1 + 0.45, 0.1, 0.1);
  }
  // large wall lantern beside an entrance: plate, arm, six-sided body of lit panes between bronze bars, stepped hood and foot (its size read off an aerial at dusk, its form assumed)
  lamp(t, h, o = 0.95) {
    const g = this.p.near, C = [0.60, 0.50, 0.33]; this.box(g, t - 0.11, t + 0.11, h - 0.2, h + 0.75, o - 0.46, o - 0.36, BRONZE); this.box(g, t - 0.03, t + 0.03, h + 0.62, h + 0.68, o - 0.4, o, BRONZE);
    const ring = (r0, y0, r1, y1, col, e = 1) => { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, b = (i + 1) / 6 * Math.PI * 2, P = (q, r, y) => this.P(t + Math.sin(q) * r, o + Math.cos(q) * r, y); g.face(P(a, r0, y0), P(b, r0, y0), P(b, r1, y1), P(a, r1, y1), col, [e, e, e, e]); } };
    ring(0.13, h, 0.19, h + 0.5, C); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, x = Math.sin(a), z = Math.cos(a); for (const [r, y0, y1] of [[0.15, h, h + 0.25], [0.18, h + 0.25, h + 0.5]]) this.box(g, t + x * r - 0.012, t + x * r + 0.012, y0, y1, o + z * r - 0.012, o + z * r + 0.012, BRONZE, { top: false, bot: false }); }
    ring(0.205, h + 0.5, 0.205, h + 0.54, BRONZE); ring(0.205, h + 0.54, 0.09, h + 0.64, BRONZE); ring(0.09, h + 0.64, 0.02, h + 0.72, BRONZE); ring(0.05, h - 0.1, 0.15, h, BRONZE); ring(0.005, h - 0.18, 0.05, h - 0.1, BRONZE);
  }
}
const arcAt = (h, t) => { const w = (h.b - h.a) / 2, x = Math.min(1, Math.abs((t - (h.a + h.b) / 2) / w)), r = (w * w + h.rise * h.rise) / (2 * h.rise); return Math.sqrt(Math.max(0, r * r - x * x * w * w)) - (r - h.rise); };

// coping, back of the parapet and roof surface of one block; sides: which of W E N S have a parapet of their own
export function lid(parts, at, [x0, x1, y0, y1, roof], top, { sides = 'WENS', kind = 0 } = {}) {
  const W3 = (x, y, h) => { const c = at(x, y); return [c[0], h, -c[1]]; }, U = [[0, 0], [1, 0], [1, 1], [0, 1]]; parts.roof[kind].quad(W3(x0, y0, roof), W3(x1, y0, roof), W3(x1, y1, roof), W3(x0, y1, roof), ...U, ONE);
  for (const s of sides) {
    const ew = s === 'W' || s === 'E', f = new Front(parts, at, s, { W: x0, E: x1, N: y1, S: y0 }[s], ew ? y0 : x0, ew ? y1 : x1, roof, top), T = 0.36;
    f.box(parts.stone, f.t0 - 0.12, f.t1 + 0.12, top, top + 0.2, -T - 0.08, 0.14, PALE, { drop: 0.0 });
    parts.stone.face(f.P(f.t1, -T - 0.08, top), f.P(f.t0, -T - 0.08, top), f.P(f.t0, -T - 0.08, top + 0.2), f.P(f.t1, -T - 0.08, top + 0.2), PALE, [1, 1, 1, 1]);
    parts.brick.quad(f.P(f.t1, -T, roof), f.P(f.t0, -T, roof), f.P(f.t0, -T, top), f.P(f.t1, -T, top), [f.t1, roof], [f.t0, roof], [f.t0, top], [f.t1, top], ONE);
  }
}
