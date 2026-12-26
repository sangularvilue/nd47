// The edge of campus after OpenStreetMap's outline of the grounds: nobody walks past it, neither the visitor nor the crowd. Streets and houses beyond are only looked at.
import { inPoly, outset } from '../geo.js';

const size = (o) => Math.abs(o.reduce((s, p, i) => { const q = o[(i + 1) % o.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0));
export function campusRing(data) {
  if (data.edgeRing !== undefined) return data.edgeRing; let o = [...(data.campus || [])].sort((a, b) => size(b) - size(a))[0] || null;
  if (o) { const wide = outset(o, 2.2); if (size(wide) > size(o)) o = wide; else o = outset(o, -2.2); } // the walk along Angela Boulevard's kerb belongs to it
  Object.defineProperty(data, 'edgeRing', { value: o, enumerable: false }); return o;
}
export const onCampus = (data, x, y) => { const o = campusRing(data); return !o || inPoly([x, y], o); };
// short pieces, so that the hash of walls stays fine
export function edgeSegs(data) {
  const o = campusRing(data) || [], out = []; o.forEach((p, i) => { const q = o[(i + 1) % o.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 20)), at = (k) => [p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]; for (let k = 0; k < n; k++) out.push([at(k), at(k + 1)]); }); return out;
}
