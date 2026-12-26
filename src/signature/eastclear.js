// Room before the new fronts: what the survey has growing or standing inside a porch, a buttress or a tower, or in the way to a door, goes. The beds and the street furniture keep off the same ground (b.way).
import { inPoly } from '../geo.js';

export function doorOf(b, x, y) { // the way out of a door: square to the nearest edge of the outline
  let best = null, d = 1e9; const o = b.o, n = o.length; for (let i = 0; i < n; i++) { const a = o[i], c = o[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 1.5) continue; const e = [(c[0] - a[0]) / L, (c[1] - a[1]) / L], t = Math.max(0, Math.min(L, (x - a[0]) * e[0] + (y - a[1]) * e[1])), p = [a[0] + e[0] * t, a[1] + e[1] * t], q = Math.hypot(x - p[0], y - p[1]); if (q < d) { d = q; const m = [(a[0] + c[0]) / 2 + e[1] * 0.3, (a[1] + c[1]) / 2 - e[0] * 0.3]; best = inPoly(m, o, []) ? [-e[1], e[0]] : [e[1], -e[0]]; } }
  return best;
}
const grow = (o, k) => { const c = o.reduce((a, p) => [a[0] + p[0] / o.length, a[1] + p[1] / o.length], [0, 0]); return o.map((p) => { const l = Math.hypot(p[0] - c[0], p[1] - c[1]) || 1; return [p[0] + (p[0] - c[0]) / l * k, p[1] + (p[1] - c[1]) / l * k]; }); };
export function clearFronts(data, solids, only) { // only: some of the halls
  const out = { trees: [], props: [] };
  const doors = new Map(); for (const d of data.doors || []) { const l = doors.get(d[5]); if (l) l.push(d); else doors.set(d[5], [d]); }
  for (const b of data.buildings) {
    if (only && !only(b)) continue; const l = solids(b); if (!l?.length && !b.ways) continue; b.way = (l || []).map((o) => grow(o, 0.7));
    for (const [x, y, w = 1.5, n = doorOf(b, x, y)] of [...(b.ways || []), ...(doors.get(b.id) || []).map((d) => [d[0], d[1], 1.2, [d[2], d[3]]])]) { const t = [-n[1], n[0]], q = (s, o) => [x + t[0] * s + n[0] * o, y + t[1] * s + n[1] * o]; b.way.push([q(-w, -1), q(w, -1), q(w, 5), q(-w, 5)]); }
    const hit = (x, y) => b.way.some((o) => inPoly([x, y], o, [])), keep = (list, at, bag) => (list || []).filter((t) => { const [x, y] = at(t); if (Math.abs(x - b.c[0]) > 150 || Math.abs(y - b.c[1]) > 150 || !hit(x, y)) return true; bag.push([b.id, x, y]); return false; });
    data.trees = keep(data.trees, (t) => t, out.trees); data.props = keep(data.props, (p) => [p.x, p.y], out.props);
  }
  return out;
}
