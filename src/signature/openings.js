// The doors that open (src/extras/doors/opening.js), known before the walls are built: every wall that would run through a doorway or the vestibule behind it is left out there, and nowhere else.
// Each: { id, x, y, nx, ny, t, half, high, up } - the plane of its leaves, half its opening, its height, its threshold over the foot of the building
export const OPENINGS = [], DEEP = 2.8, SIDE = 0.35;
// rectangles [s from, y from, s to, y to] to leave out of a wall that runs from p along d with the outward normal n, standing o before that line
export function doorHoles(p, d, n, o = 0) {
  const l = []; for (const q of OPENINGS) {
    const dx = q.x - p[0], dy = q.y - p[1]; if (dx * dx + dy * dy > 10000 || q.nx * n[0] + q.ny * n[1] < 0.95) continue; const behind = dx * n[0] + dy * n[1] - o, s = dx * d[0] + dy * d[1]; if (behind < -0.02 || behind > DEEP) continue;
    const w = behind < 0.12 ? q.half : q.half + SIDE + 0.02, h = behind < 0.12 ? 0 : 0.26; l.push([s - w, q.up - (h ? 0.02 : 0), s + w, q.up + q.high + h]); }
  return l;
}
