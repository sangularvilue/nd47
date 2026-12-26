// Duncan Hall, 2008. Pages looked at, nothing of them copied: tour.nd.edu/locations and residentiallife.nd.edu (Duncan Hall), both show the court north of the hall. From them: upright windows of small panes in pale bars
// with a stone sill and head, a stone course at the foot, copper gutters; the chapel wing on the west side of the court with two rows of two-light stone windows, two gabled dormers on its wall, and two gables one before
// the other at its north end, the taller with a cross, the lower with one narrow window over a blind pointed niche. Walls, eaves, ridges: lidar 2017 and the survey. Assumed: the number of windows away from the court.
import { Face, LIME, LIME_D, STONE_FRAME, U, arc, band, gable, shade, turn, win } from './eastparts.js';
import { reworker } from './easthalls.js';

export const DUNCAN = 16217291;
const near = (a, b, e = 0.4) => Math.abs(a - b) < e, PALE = 13, ROWS = [[1.05, 1.95], [4.75, 1.65], [8.3, 1.65]], COURSE = [0.78, 0.94];
const CH = { u0: -384.2, u1: -371.1, v0: -537.8, v1: -522.5, v2: -519.1, m: -375.75, h: 4.65, e: 8.2, r: 5.1 }; // the chapel: its walls, the plane of the taller gable, of the lower one, the lower one's middle, half width, eave and rise
const LIGHTS = [2.0, 4.9, 7.8, 11.4].map((s) => [s, 1.25, 2]).concat([[14.6, 0.55, 1]]), DORMERS = [[4.9, 2.5, 10.1, 12.1], [11.4, 3.2, 10.4, 13.0]]; // s from the corner of the court; [middle, width, eave, peak]

export function prepareDuncan(data) {
  reworker(data)(DUNCAN, (k) => {
    const b = k.b, inside = (u) => u > -376 && u < -370.6;
    k.dropWing(([u, v]) => (near(u, -373.3) && near(v, -528.4)) || (near(u, -377.9) && near(v, -520.8))); // the roof over the dormers and the lower gable as the survey has them: flat blocks
    k.drop((p, q, w) => Math.min(p[1], q[1]) > -538.1 && p[0] < -370.5 && q[0] < -370.5 && (near(w[5], 10.69, 0.02) || near(w[5], 5.82, 0.02) || (w[4] <= 0 && inside(p[0]) && inside(q[0]) && near(w[5], 8.2, 0.02)) || (near(p[1], CH.v1) && near(q[1], CH.v1) && !w[6])));
    const w = CH.m - CH.h; k.wall(CH.u1, CH.v0, CH.u1, CH.v2, CH.e); k.wall(CH.u1, -540.2, CH.u1, CH.v0, CH.e); k.wall(CH.u1, CH.v2, w, CH.v2, CH.e, CH.r); k.wall(w, CH.v2, w, CH.v1, CH.e); k.wall(w, CH.v1, CH.u0, CH.v1, CH.e);
    k.ridge(CH.m, (CH.v2 + CH.v1) / 2 - 1.5, (CH.v2 - CH.v1) / 2 + 1.5, CH.h, CH.e, CH.r);
    b.over = 0.25;
    const uv = turn(-b.ax);
    b.plan = ([x0, y0, x1, y1, z0, z1]) => {
      const L = Math.hypot(x1 - x0, y1 - y0), lo = Math.max(z0, 0), p = uv(x0, y0), q = uv(x1, y1), belts = z0 > 0 || z1 < 5 ? null : [COURSE], chapel = near(z1, CH.e, 0.05) && Math.max(p[0], q[0]) < -370.5 && Math.min(p[1], q[1]) > -541;
      if (chapel && near(p[0], CH.u1) && near(q[0], CH.u1) && L > 5) return { win: [], holes: chapelLights().map((h) => [h.a, h.y0, h.b, h.y1]), belts: [[1.12, 1.28]] };
      if (chapel && near(p[1], CH.v2) && near(q[1], CH.v2)) return { win: [[L / 2, 5.0, 0.95, 2.2, PALE]], belts: [[1.12, 1.28]] };
      if (chapel || z1 - lo < 2.4 || L < 2.4) return { win: [], belts };
      const N = Math.max(1, Math.round(L / 4)), B = L / N, out = []; for (const [y, h] of ROWS) if (y > lo + 0.3 && y + h < z1 - 0.3) for (let i = 0; i < N; i++) out.push([(i + 0.5) * B, y, 1.25, h, PALE]);
      return { win: out, belts };
    };
  });
}
const chapelLights = () => LIGHTS.flatMap(([s, w, n]) => [[1.35, 3.55], [4.6, 7.0]].filter(([y]) => n > 1 || y < 2).map(([a, b]) => win(s, w, a, b, { n, ny: n > 1 && a > 4 ? [b - 0.8] : [], ring: 0.16, frame: STONE_FRAME, w: 0.14, z: 0.2 })));

export function drawDuncan(b, gbs, tint) {
  if (b.id !== DUNCAN) return; const P = turn(b.ax), T = gbs.trim, E = new Face(P(CH.u1, CH.v0), P(CH.u1, CH.v2));
  for (const h of chapelLights()) { E.fill(gbs, h, 0, { ...h.k, rev: LIME_D, nx: h.k.n > 1 ? [0.5] : [] }); E.flat(T, h.a - 0.16, h.b + 0.16, h.y1, h.y1 + 0.2, 0.03, LIME); if (h.y0 > 4) E.flat(T, h.a - 0.12, h.a, h.y0, h.y1, 0.03, LIME), E.flat(T, h.b, h.b + 0.12, h.y0, h.y1, 0.03, LIME); }
  for (const [s, w, e, pk] of DORMERS) gable(E, gbs, s - w / 2, s + w / 2, -0.4, 0.06, CH.e - 0.35, e, pk, [win(s, w > 3 ? 1.1 : 0.55, CH.e + 0.35, e - 0.15, { n: w > 3 ? 2 : 1, ring: 0.14, z: 0.2 })], tint, { back: (pk - CH.e) / 1.096 + 0.35, kneel: false });
  for (const [s, w, e] of DORMERS) for (const k of [-1, 1]) { const x = s + k * (w / 2 - 0.02), d = (e - CH.e) / 1.096, uv = (o, y) => [o / 1.6, y / 1.6], t = [[0, CH.e - 0.3], [-d - 0.3, e], [0, e]]; if (k < 0) t.reverse(); gbs.plain.tri(...t.map(([o, y]) => E.P(x, o, y)), ...t.map(([o, y]) => uv(o, y)), tint); } // cheeks of the dormers
  { // the blind niche under the narrow window
    const F = new Face(P(CH.m + CH.h, CH.v2), P(CH.m - CH.h, CH.v2)), m = F.L / 2, h = { a: m - 0.6, b: m + 0.6, y0: 1.5, y1: 3.4, r: 1.05, pt: true }, c = arc(h, 10);
    F.flat(T, h.a, h.b, h.y0, h.y1, 0.02, shade(LIME, 0.85)); for (let i = 0; i < 10; i++) T.quad(F.P(c[i][0], 0.02, h.y1), F.P(c[i + 1][0], 0.02, h.y1), F.P(c[i + 1][0], 0.02, c[i + 1][1]), F.P(c[i][0], 0.02, c[i][1]), ...U, shade(LIME, 0.85));
    band(F, T, h, 0.07, 0, 0.2, LIME); for (const [a, d] of [[h.a - 0.2, h.a], [h.b, h.b + 0.2]]) F.box(T, a, d, 0, 0.07, h.y0, h.y1, LIME); F.box(T, h.a - 0.28, h.b + 0.28, 0, 0.14, h.y0 - 0.2, h.y0, LIME);
  }
  { const F = new Face(P(CH.u1, CH.v1), P(CH.u0, CH.v1)), m = F.L / 2, y = CH.e + 7.35; F.box(T, m - 0.3, m + 0.3, -0.45, 0.1, y - 0.2, y + 0.25, LIME); F.box(T, m - 0.12, m + 0.12, -0.3, -0.06, y + 0.25, y + 1.6, LIME); F.box(T, m - 0.45, m + 0.45, -0.3, -0.06, y + 0.9, y + 1.14, LIME); } // the cross on the peak
}
