// The God Quad's paver walks: a field of tan pavers in square herringbone, a dark border (a stretcher and a soldier course) and a flush concrete strip
// against the lawn. Which walks: the plaza before the Main Building, the four diagonals, the middle walk with the ring round the Sacred Heart, and the walk
// that crosses it; the drive round them and the avenue south of the ring are concrete. Sizes and colours from looking at the place, lines from the survey.
import * as THREE from 'three';
import { boxOf, half, areaOf } from './plan.js';

export const FIELD = 12, COURSES = 13, UNIT = 0.1035; // surface kinds in surface.js; a paver is one unit by two
const STRIP = 0.15, DARK = 3 * UNIT, ROUND = 0.8;

// a ring with its corners eased, as the kerb line runs; paving stays on the same side
function eased(ring) {
  const n = ring.length, out = []; for (let i = 0; i < n; i++) {
    const p = ring[i], a = ring[(i + n - 1) % n], b = ring[(i + 1) % n], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), da = Math.min(ROUND, la * 0.48) / la, db = Math.min(ROUND, lb * 0.48) / lb;
    const A = [p[0] + (a[0] - p[0]) * da, p[1] + (a[1] - p[1]) * da], B = [p[0] + (b[0] - p[0]) * db, p[1] + (b[1] - p[1]) * db], turn = Math.acos(Math.max(-1, Math.min(1, ((p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1])) / la / lb))), m = Math.max(1, Math.ceil(turn / 0.22));
    for (let k = 0; k <= m; k++) { const t = k / m, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1]]); }
  } out.push(out[0].slice()); return out;
}

// k: front.js's way of laying things (lay, own, along, side, line, seed); quad: the survey's outline with its lawns
export function pavers(maps, quad, plan, k) {
  const { lay, own, along, side, line, seed } = k, wind = (r, s) => (Math.sign(areaOf(r)) === s ? r : r.slice().reverse());
  const outer = eased(wind(plan.o, 1)), lawns = plan.lawns.map((i) => eased(wind(quad.hl[i], -1))), bed = eased(wind(quad.hl[plan.bed], -1)), all = []; let n = 40;
  // edges first: they hold the field. Offsets run from the lawn inwards, so the soldier course is the outer one
  for (const r of [outer, ...lawns]) { const e = line(r, 1); all.push(e.map((q) => q.a)); along(side(e, 0, STRIP), 0, k.SLABS, n++, 0.5, -1.15); along(side(e, STRIP, STRIP + DARK), STRIP, COURSES, n++, 0, -3.5); }
  const b = line(bed, 1); all.push(b.map((q) => q.a)); along(side(b, 0, 2 * UNIT), 0, COURSES, n++, 0, -3.5); // one soldier course at the foot of the garden wall
  // the field, walk by walk, each with its bond square to the way it goes; the ring's is turned by half a right angle
  const flat = all.flat(), V = (r) => r.map((p) => new THREE.Vector2(...p)), tris = THREE.ShapeUtils.triangulateShape(V(all[0]), all.slice(1).map(V)).map((t) => { const T = t.map((i) => flat[i]); return areaOf(T) < 0 ? T.reverse() : T; });
  const put = (Z, d, o, kind = FIELD) => { const f = [d[0], d[1], o[0] * d[0] + o[1] * d[1], o[1] * d[0] - o[0] * d[1], -1, seed(kind, n++)], got = []; for (const T of tris) { let P = T; if (Z) for (let i = 0; i < Z.length && P.length > 2; i++) { const p = Z[i], q = Z[(i + 1) % Z.length]; P = half(P, q[1] - p[1], p[0] - q[0], (q[1] - p[1]) * p[0] + (p[0] - q[0]) * p[1]); } if (P.length < 3 || areaOf(P) < 1e-4) continue; lay(P, f); got.push(P); } got.forEach(own); };
  const dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, R = 2.4, dirs = plan.runs.map(([a, b]) => dir(a, b));
  const strip = (a, b, d, l, r) => [[a[0] + d[1] * l, a[1] - d[0] * l], [b[0] + d[1] * l, b[1] - d[0] * l], [b[0] - d[1] * r, b[1] + d[0] * r], [a[0] - d[1] * r, a[1] + d[0] * r]];
  for (const [a, b] of plan.mouths) { const d = dir(a, b); put(strip(a, b, d, 0, DARK), d, a, COURSES); }
  plan.runs.forEach(([a, b], i) => put(strip(a, b, dirs[i], R, R), dirs[i], a));
  const [x0, y0, x1, y1] = boxOf(all[0]), box = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]], axis = dirs[4], cross = dirs[5], h = Math.SQRT1_2, yr = -110;
  put(box(x0, y0, x1, yr), [(axis[0] - axis[1]) * h, (axis[1] + axis[0]) * h], [23.8, -134.1]); put(box(x0, -62, x1, y1), axis, plan.runs[4][0]); put(box(x0, yr, x1, -62), cross, plan.runs[5][0]);
  maps.poly(0, all[0], all.slice(1));
}
