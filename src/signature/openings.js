// The doors that open (src/extras/doors/opening.js), known before the walls are built: every wall that would run through a doorway or the vestibule behind it is left out there, and nowhere else.
// Each: { id, x, y, nx, ny, t, half, high, up } - the plane of its leaves, half its opening, its height, its threshold over the foot of the building
export const OPENINGS = [], DEEP = 2.8, SIDE = 0.35;
// rectangles [s from, y from, s to, y to] to leave out of a wall that runs from p along d with the outward normal n, standing o before that line
// base: the foot of the building the wall belongs to, where that may be another one than the door's
// len: how long the wall is; the door of another hall that stands in the same line is none of its own
export function doorHoles(p, d, n, o = 0, base = null, len = Infinity) {
  const l = []; for (const q of OPENINGS) { if (q.cut) continue; // cut out of the finished drawing (extras/doors/cutout.js)
    const dx = q.x - p[0], dy = q.y - p[1]; if (dx * dx + dy * dy > 10000 || q.nx * n[0] + q.ny * n[1] < 0.95) continue; const behind = dx * n[0] + dy * n[1] - o, s = dx * d[0] + dy * d[1]; if (behind < -0.06 || behind > (q.deep ?? DEEP)) continue;
    const here = behind < 0.12, w = here ? q.half : q.half + (q.side ?? SIDE) + 0.1; if (s + w <= 0 || s - w >= len) continue; const h = here ? 0 : 0.26, up = q.up + (base == null || q.base == null ? 0 : q.base - base); l.push([s - w, up - (h ? 0.02 : 0), s + w, up + q.high + h]); }
  return l;
}
// what is left of a sill or band [s0, s1] x [y0, y1] on the wall F beside the doors that open: [[from, to], ...]
export function beside(F, s0, s1, y0, y1) { const l = []; if (!OPENINGS.length) return [[s0, s1]]; around(doorHoles(F.p, F.d, F.n, 0, null, F.L), s0, s1, y0, y1, (a, c, p, q) => { if (p === y0 && q === y1) l.push([a, c]); }); return l; }
// draws a rectangle [a, c] x [y0, y1] of a wall round the holes in it, in one piece where there is none
export function around(holes, a, c, y0, y1, draw) {
  const l = holes.filter((h) => h[0] < c - 1e-4 && h[2] > a + 1e-4 && h[1] < y1 - 1e-4 && h[3] > y0 + 1e-4).sort((p, q) => p[0] - q[0]); if (!l.length) return draw(a, c, y0, y1);
  let s = a; for (const h of l) { const p = Math.max(s, h[0]), q = Math.min(c, h[2]); if (p - s > 1e-3) draw(s, p, y0, y1); if (q > p) { if (h[1] - y0 > 1e-3) draw(p, q, y0, h[1]); if (y1 - h[3] > 1e-3) draw(p, q, h[3], y1); } s = Math.max(s, q); } if (c - s > 1e-3) draw(s, c, y0, y1);
}
