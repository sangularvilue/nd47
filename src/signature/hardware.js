// What a hand and a foot meet at a door: hinges, pulls, a lock, a kick plate, a metal sill, a mat, beads round the panes. Drawn only close by (gbs.fine).
// Plain on purpose: no source shows the fittings of these doors; brass gone brown on oak, brushed steel on dark metal are assumed.
export const BRASS = [0.30, 0.205, 0.085], PLATE = [0.21, 0.15, 0.07], STEEL = [0.46, 0.455, 0.44], BLACK = [0.028, 0.027, 0.026], RUBBER = [0.042, 0.04, 0.038], RIB = [0.075, 0.071, 0.066];
const sorted = (a, b) => (a < b ? [a, b] : [b, a]);
// one leaf a..b (hinged at a when dir > 0) on the face o; y0 foot, y1 head; pane [s0, s1, y0, y1]
export function leaf(F, gbs, a, b, y0, y1, o, dir, { metal = BRASS, plate = PLATE, pane, bead = [0.1, 0.05, 0.025], panel, pull = 0.34 } = {}) {
  const g = gbs.fine || gbs.trim, B = (s0, s1, o0, o1, p, q, c) => F.box(g, ...sorted(s0, s1), o + o0, o + o1, p, q, c), free = dir > 0 ? b : a, hinge = dir > 0 ? a : b, x = free - dir * 0.1;
  if (plate) B(a + 0.05, b - 0.05, 0, 0.012, y0 + 0.03, y0 + 0.24, plate);
  B(x - 0.03, x + 0.03, 0, 0.01, y0 + 0.88, y0 + 1.3, metal); B(x - 0.011, x + 0.011, 0.055, 0.077, y0 + 0.92, y0 + 0.92 + pull, metal); for (const y of [0.95, 0.89 + pull]) B(x - 0.009, x + 0.009, 0.01, 0.06, y0 + y - 0.009, y0 + y + 0.009, metal); B(x - 0.013, x + 0.013, 0.01, 0.018, y0 + 1.33 - 0.06, y0 + 1.33 - 0.035, BLACK); // plate, bar on two studs, keyhole
  for (const y of [y0 + 0.28, (y0 + y1) / 2, y1 - 0.26]) B(hinge + dir * 0.005, hinge + dir * 0.03, 0, 0.022, y - 0.06, y + 0.06, metal);
  const ring = ([p, q, r, t], w, h, c) => { B(p - w, p, 0, h, r - w, t + w, c); B(q, q + w, 0, h, r - w, t + w, c); B(p, q, 0, h, t, t + w, c); B(p, q, 0, h, r - w, r, c); };
  if (pane) ring(pane, 0.028, 0.03, bead); if (panel) ring(panel, 0.022, 0.02, bead);
}
// the metal sill and the mat before n leaves between a and b; out = how far the flat floor goes on in front of the leaves
export function sill(F, gbs, a, b, y, o, out, { mat = true, w = Math.min(b - a - 0.1, 1.7) } = {}) {
  const g = gbs.fine || gbs.trim, m = (a + b) / 2, d = Math.min(0.8, out - 0.16); F.box(g, a, b, o, o + 0.11, y, y + 0.016, STEEL); if (!mat || d < 0.35) return;
  F.box(g, m - w / 2, m + w / 2, o + 0.15, o + 0.15 + d, y, y + 0.014, RUBBER); for (let i = 0, n = Math.round(d / 0.055); i < n; i++) { const p = o + 0.15 + d * (i + 0.3) / n; g.quad(F.P(m - w / 2 + 0.04, p + 0.02, y + 0.017), F.P(m + w / 2 - 0.04, p + 0.02, y + 0.017), F.P(m + w / 2 - 0.04, p, y + 0.017), F.P(m - w / 2 + 0.04, p, y + 0.017), [0, 0], [1, 0], [1, 1], [0, 1], RIB); }
}
// a hanging lantern: warm panes in an iron cage under a cap, on a rod; s, o its middle, y its foot
export function cage(F, gbs, s, o, y, { w = 0.13, h = 0.4, top = y + 1, glow = [0.9, 0.62, 0.3] } = {}) {
  const g = gbs.trim, f = gbs.fine || g, B = (t, a, b, c, d, p, q, k) => F.box(t, s + a, s + b, o + c, o + d, p, q, k);
  B(g, -w + 0.012, w - 0.012, -w + 0.012, w - 0.012, y, y + h, glow); B(g, -w - 0.03, w + 0.03, -w - 0.03, w + 0.03, y + h, y + h + 0.035, BLACK); B(f, -w * 0.6, w * 0.6, -w * 0.6, w * 0.6, y + h + 0.035, y + h + 0.1, BLACK); B(f, -w * 0.25, w * 0.25, -w * 0.25, w * 0.25, y + h + 0.1, y + h + 0.15, BLACK); B(g, -w - 0.012, w + 0.012, -w - 0.012, w + 0.012, y - 0.025, y, BLACK); B(f, -0.03, 0.03, -0.03, 0.03, y - 0.07, y - 0.025, BLACK); B(g, -0.012, 0.012, -0.012, 0.012, y + h, top, BLACK);
  for (const i of [-1, 1]) { for (const j of [-1, 1]) B(f, i * w - 0.013, i * w + 0.013, j * w - 0.013, j * w + 0.013, y, y + h, BLACK); B(f, i * w * 0.97 - 0.006, i * w * 0.97 + 0.006, -0.006, 0.006, y, y + h, BLACK); B(f, -0.006, 0.006, i * w * 0.97 - 0.006, i * w * 0.97 + 0.006, y, y + h, BLACK); }
  for (const k of [0.3, 0.68]) { B(f, -w, w, -w - 0.004, -w + 0.012, y + h * k, y + h * k + 0.012, BLACK); B(f, -w, w, w - 0.012, w + 0.004, y + h * k, y + h * k + 0.012, BLACK); B(f, -w - 0.004, -w + 0.012, -w, w, y + h * k, y + h * k + 0.012, BLACK); B(f, w - 0.012, w + 0.004, -w, w, y + h * k, y + h * k + 0.012, BLACK); }
}
// glass with a lit hall behind it: the uv carries metres along the wall and metres over the floor + 100, which plainGlass() in masonry.js reads as the sign to draw the room
// calm: glass set back or dark, which mirrors less of the sky (told by 7000 m added along the wall, a thousand rooms)
export function lobby(F, gbs, s0, s1, y0, y1, o, floor, calm) {
  const g = gbs.glass, a = y0 - floor + 100, b = y1 - floor + 100, u = calm ? 7000 : 0; (g || gbs.units).quad(F.P(s0, o, y0), F.P(s1, o, y0), F.P(s1, o, y1), F.P(s0, o, y1), ...(g ? [[s0 + u, a], [s1 + u, a], [s1 + u, b], [s0 + u, b]] : [[0, 0], [1, 0], [1, 1], [0, 1]]), [1, 1, 1]);
}
