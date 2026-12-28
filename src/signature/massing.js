// Halls whose wings were laid anew from the lidar survey of 2017 (tools/roofcheck: fitted boxes, half a metre off either way). A box: [kind, u0, u1, v0, v1, eave, rise, top, colour];
// kind: 'f' flat, 'u' or 'v' a gabled roof with its ridge along that axis, 'h' hipped. top: height of a flat strip along the ridge, 0 for none. From the boxes come the roofs, every piece of wall
// that stands free over its neighbours, the outlines for the ground, and new places for the doors and for the dormers of the old boxes.
import { turn } from './eastparts.js';
import { inPoly } from '../geo.js';

const EPS = 0.12;
// the walks that ended at a door now end where it stands
export const walks = (data, d, to) => { for (const r of data.roads || []) for (const i of [0, r.p.length - 1]) { const q = r.p[i]; if (r.f && Math.hypot(q[0] - d[0], q[1] - d[1]) < 3 && Math.hypot(q[0] - to[0], q[1] - to[1]) > 0.6) { r.p = [...r.p]; if (i) r.p.push([...to]); else r.p.unshift([...to]); break; } } };
export function layBoxes(k, data, R, { doors = 6, rows = true, ax } = {}) {
  const b = k.b, back = turn(-b.ax), was = b.m, old = (b.rf || []).map((f) => { const m = was[f[1]], c = Math.cos(b.ax), s = Math.sin(b.ax), u = m[4] ? [-s, c] : [c, s]; return [f, m[0] + u[0] * f[2] - u[1] * f[3] - 0.5, m[1] + u[1] * f[2] + u[0] * f[3] + 0.5]; });
  const hue = (flat) => was.filter((m) => (m[6] === 0) === flat).sort((p, q) => q[2] * q[3] - p[2] * p[3])[0]?.[9] || (flat ? '8b8f92' : '70777d'), FLAT = hue(true), SLOPE = hue(false);
  if (ax != null) b.ax = ax; const P = turn(b.ax), uv = turn(-b.ax);
  b.m = R.map(([d, u0, u1, v0, v1, e, r = 0, top = 0, c]) => { const t = d === 'v' ? 1 : 0, hu = (u1 - u0) / 2, hv = (v1 - v0) / 2; return [...P(u0 + hu, v0 + hv), t ? hv : hu, t ? hu : hv, t, e, d === 'f' ? 0 : d === 'h' ? 2 : 1, d === 'f' ? 0 : r, d === 'f' ? 0 : top, c || (d === 'f' ? FLAT : SLOPE)]; });
  b.w = []; b.foot = R.map(([, u0, u1, v0, v1]) => [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)]); b.flush = true;
  R.forEach((q, i) => {
    const [d, u0, u1, v0, v1, e, r = 0] = q, cover = (u, v) => { let h = -1; for (let j = 0; j < R.length; j++) { const o = R[j]; if (j !== i && u > o[1] && u < o[2] && v > o[3] && v < o[4]) h = Math.max(h, o[5]); } return h; };
    for (const [a, c, n, end] of [[[u0, v0], [u1, v0], [0, -1], d === 'v'], [[u1, v0], [u1, v1], [1, 0], d === 'u'], [[u1, v1], [u0, v1], [0, 1], d === 'v'], [[u0, v1], [u0, v0], [-1, 0], d === 'u']]) {
      const L = Math.hypot(c[0] - a[0], c[1] - a[1]), t = [(c[0] - a[0]) / L, (c[1] - a[1]) / L], s0 = t[0] * a[0] + t[1] * a[1], cuts = [0, L]; for (const o of R) for (const x of t[0] ? [o[1], o[2]] : [o[3], o[4]]) { const s = x * (t[0] + t[1]) - s0; if (s > 0.05 && s < L - 0.05) cuts.push(s); } cuts.sort((x, y) => x - y);
      const at = (s) => [a[0] + t[0] * s, a[1] + t[1] * s], put = (s, g, z0, rise) => b.w.push([...P(...at(s)), ...P(...at(g)), z0, e, rise]), run = []; for (let j = 1; j < cuts.length; j++) { const m = at((cuts[j - 1] + cuts[j]) / 2), z = cover(m[0] + n[0] * EPS, m[1] + n[1] * EPS), l = run[run.length - 1]; if (cuts[j] - cuts[j - 1] < 0.02) continue; if (l && Math.abs(l[2] - z) < 0.05) l[1] = cuts[j]; else run.push([cuts[j - 1], cuts[j], z]); }
      const whole = run.length === 1 && run[0][2] < e - 0.3, m = at(L / 2), gable = end && r > 0 && !R.some((o, j) => j !== i && o[0] !== 'f' && o[5] > e - 0.8 && m[0] + n[0] > o[1] && m[0] + n[0] < o[2] && m[1] + n[1] > o[3] && m[1] + n[1] < o[4]);
      for (const [s, g, z] of run) if (z < e - 0.3) put(s, g, z, whole && gable ? r : 0); if (gable && !whole) put(0, L, e, r);
    }
  });
  // the outline on the plan follows the new walls: beds, grass and walkers go by it. Ground-floor walls joined end to end; if they do not close, the old outline stays
  { const S = b.w.filter((w) => w[4] <= 0).map((w) => [[w[0], w[1]], [w[2], w[3]]]), rings = []; while (S.length) { const r = [...S.pop()]; for (let go = true; go;) { const e = r[r.length - 1], i = S.findIndex((q) => Math.hypot(q[0][0] - e[0], q[0][1] - e[1]) < 0.35); go = i >= 0; if (go) r.push(S.splice(i, 1)[0][1]); if (Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) < 0.35) { r.pop(); rings.push(r); break; } } }
    const size = (r) => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + (p[0] * q[1] - q[0] * p[1]) / 2; }, 0), big = rings.sort((p, q) => Math.abs(size(q)) - Math.abs(size(p)))[0]; if (big && Math.abs(size(big)) > 0.6 * Math.abs(size(b.o))) { b.o = size(big) * size(b.o) < 0 ? big.reverse() : big; b.hl = rings.slice(1).filter((r) => size(r) < 0 && Math.abs(size(r)) > 4 && r.every((p) => inPoly(p, b.o, []))); } }
  // dormers and chimneys of the old boxes go where the survey shows them, on the roof that now lies there
  b.rf = rows ? old.flatMap(([f, x, y]) => { const [u, v] = uv(x, y), i = R.findIndex((q) => q[0] !== 'f' && u > q[1] - 0.6 && u < q[2] + 0.6 && v > q[3] - 0.6 && v < q[4] + 0.6 && f[f[0] === 2 ? 6 : 5] < q[5] + q[6] + 3); if (i < 0) return []; const m = b.m[i], [mu, mv] = uv(m[0], m[1]), g = [...f]; g[1] = i; g[2] = m[4] ? v - mv : u - mu; const c = m[4] ? mu - u : v - mv; g[3] = Math.sign(c) * Math.min(Math.abs(c), m[3] - 0.6); if (Math.abs(g[2]) > m[2] - f[4] / 2 - 0.4) return []; return [g]; }) : [];
  // each door to the nearest wall that looks its way
  if (data.doors) data.doors = data.doors.map((d) => { if (d[5] !== b.id) return d; let best = null; for (const w of b.w) { if (w[4] > 0) continue; const L = Math.hypot(w[2] - w[0], w[3] - w[1]), t = [(w[2] - w[0]) / L, (w[3] - w[1]) / L]; if (t[1] * d[2] - t[0] * d[3] < 0.8 || L < 2) continue; const s = Math.min(L - 1, Math.max(1, (d[0] - w[0]) * t[0] + (d[1] - w[1]) * t[1])), p = [w[0] + t[0] * s, w[1] + t[1] * s], D = Math.hypot(p[0] - d[0], p[1] - d[1]); if (D < doors && (!best || D < best[0])) best = [D, p, [t[1], -t[0]]]; } if (!best) return d; walks(data, d, best[1]); const q = [...d]; [q[0], q[1]] = best[1]; [q[2], q[3]] = best[2]; return q; });
}

// moves everything that stands on one line of the plan (axis u or v, at x) to another line: corners of walls and edges of roofs between a and c, the outline that beds and walkers go by, doors
export function shift(k, axis, x, to, a, c, data, only = 0) { // only: nothing but the box of this height
  const b = k.b, P = turn(b.ax), uv = turn(-b.ax), i = axis === 'u' ? 0 : 1, on = (p) => Math.abs(p[i] - x) < 0.12, among = (s) => s > a - 0.12 && s < c + 0.12;
  for (const w of b.w) if (!only || Math.abs(w[5] - only) < 0.05) for (const j of [0, 2]) { const p = uv(w[j], w[j + 1]); if (on(p) && among(p[1 - i])) { p[i] = to; [w[j], w[j + 1]] = P(...p); } }
  for (const r of only ? [] : [b.o, ...(b.hl || [])]) for (const o of r || []) { const p = uv(...o); if (Math.abs(p[i] - x) < 0.6 && among(p[1 - i])) { p[i] = to; [o[0], o[1]] = P(...p); } }
  for (const d of (!only && data?.doors) || []) if (d[5] === b.id) { const p = uv(d[0], d[1]); if (Math.abs(p[i] - x) < 0.6 && among(p[1 - i])) { p[i] = to; [d[0], d[1]] = P(...p); walks(data, d, [d[0], d[1]]); } }
  for (const m of b.m) { if (only && Math.abs(m[5] - only) > 0.05) continue; const p = uv(m[0], m[1]), h = (m[4] ? 1 - i : i) ? 3 : 2, H = m[5 - h], s = p[1 - i]; if (!among(s - H) || !among(s + H)) continue; for (const e of [-1, 1]) if (Math.abs(p[i] + e * m[h] - x) < 0.12) { const far = p[i] - e * m[h]; p[i] = (far + to) / 2; m[h] = Math.abs(to - far) / 2; [m[0], m[1]] = P(...p); break; } }
}
// the outline goes round a box that stands against one of its straight edges, so that beds and walkers do too
export function jut(k, u0, u1, v0, v1) {
  const b = k.b, P = turn(b.ax), uv = turn(-b.ax), B = [[u0, u1], [v0, v1]];
  for (let i = 0; i < b.o.length; i++) { const p = uv(...b.o[i]), q = uv(...b.o[(i + 1) % b.o.length]); for (const x of [0, 1]) { const y = 1 - x; if (Math.abs(p[x] - q[x]) > 0.5) continue; const s = Math.sign(q[y] - p[y]), lo = Math.max(B[y][0], Math.min(p[y], q[y])), hi = Math.min(B[y][1], Math.max(p[y], q[y])), side = B[x].findIndex((e) => Math.abs(e - p[x]) < 0.7); if (side < 0 || hi - lo < 0.8 * (B[y][1] - B[y][0])) continue;
    const far = B[x][1 - side], pt = (e, t) => P(...(x ? [t, e] : [e, t])), [a, c] = s > 0 ? [lo, hi] : [hi, lo]; b.o.splice(i + 1, 0, pt(p[x], a), pt(far, a), pt(far, c), pt(p[x], c)); return true; } }
  return false;
}
// a plain box with a flat roof put on or beside a hall: its four walls from height z up
export function crate(k, u0, u1, v0, v1, h, z = -1) { k.wing((u0 + u1) / 2, (v0 + v1) / 2, (u1 - u0) / 2, (v1 - v0) / 2, h); for (const q of [[u0, v0, u1, v0], [u1, v0, u1, v1], [u1, v1, u0, v1], [u0, v1, u0, v0]]) k.wall(...q, h, 0, z); }

// a gable wall that is drawn by hand up to its eave: only the triangle stays with the common walls
export const triangleOnly = (k, at, mid, axis = 'v') => { const uv = turn(-k.b.ax), i = axis === 'u' ? 0 : 1; for (const w of k.b.w) { const p = uv(w[0], w[1]), q = uv(w[2], w[3]); if (w[6] > 0 && Math.abs(p[i] - at) < 0.3 && Math.abs(q[i] - at) < 0.3 && Math.abs((p[1 - i] + q[1 - i]) / 2 - mid) < 1 && w[4] <= 0) { (k.b.cut ||= []).push([...w]); w[4] = w[5]; } } };
