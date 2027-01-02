// Lines of the streets and lots: centre and edge lines, stop bars, bays and turn arrows.
import { Paint } from './ground.js';
import { lotBays, BAY as STALL } from './bays.js';

// crossings: bars side by side across the street, each lying along it (c.a is the direction of the street), where there is asphalt to paint
export function crossingBars(list, paint, ok = () => true) {
  let sum = 0; for (const c of list) { const w = Math.max(4, c.w || 7), dx = Math.cos(c.a), dy = Math.sin(c.a), n = Math.floor((w - 0.6) / 0.95) + 1; for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2) * 0.95, x = c.x - dy * t, y = c.y + dx * t; if (ok(x, y)) { const h = (c.b || 3) / 2; paint.line([x - dx * h, y - dy * h], [x + dx * h, y + dy * h], 0.5, 0); sum++; } } }
  return sum;
}
export function streetPaint(data, maps, lite) {
  const paint = new Paint(lite), clear = (x, y, own) => !(zebras.get(cell(x, y)) || []).some((c) => Math.hypot(c.x - x, c.y - y) < 3.2 || (c.b > 4 || c.w > 12) && Math.abs((x - c.x) * Math.cos(c.a) + (y - c.y) * Math.sin(c.a)) < (c.b || 3) / 2 + 1.5 && Math.abs((y - c.y) * Math.cos(c.a) - (x - c.x) * Math.sin(c.a)) < (c.w || 7) / 2) && !(joins.get(cell(x, y)) || []).some(([jx, jy, w, id]) => id !== own && Math.hypot(jx - x, jy - y) < w);
  const cell = (x, y, i = 0, j = 0) => (Math.round(x / 6) + i) * 100003 + Math.round(y / 6) + j, zebras = new Map();
  const crossings = data.props.filter((p) => p.k === 'crossing'), MAIN = ['primary', 'secondary', 'tertiary', 'trunk'], joins = new Map(), big = data.roads.filter((r) => !r.f && r.w >= 5);
  for (const r of big) for (const p of [r.p[0], r.p.at(-1)]) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const k = cell(p[0], p[1], i, j); (joins.get(k) || joins.set(k, []).get(k)).push([p[0], p[1], r.w / 2 + 3.5, r]); }
  for (const c of crossings) { const r = Math.max(3.2, Math.hypot((c.b || 3) / 2 + 1.5, (c.w || 7) / 2)), m = Math.ceil(r / 6) + 1; for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) { const k = cell(c.x, c.y, i, j); (zebras.get(k) || zebras.set(k, []).get(k)).push(c); } }
  // where two streets cross, no centre line runs through
  { const segs = big.filter((r) => r.t !== 'service').flatMap((r) => r.p.slice(1).map((q, i) => [r.p[i], q, r])), add = (x, y, r) => { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const k = cell(x, y, i, j); (joins.get(k) || joins.set(k, []).get(k)).push([x, y, r.w / 2 + 3.5, r]); } };
    segs.forEach(([a, b, r], i) => { for (let j = i + 1; j < segs.length; j++) { const [c, d, o] = segs[j]; if (o === r || Math.max(a[0], b[0]) < Math.min(c[0], d[0]) || Math.min(a[0], b[0]) > Math.max(c[0], d[0]) || Math.max(a[1], b[1]) < Math.min(c[1], d[1]) || Math.min(a[1], b[1]) > Math.max(c[1], d[1])) continue; const ux = b[0] - a[0], uy = b[1] - a[1], vx = d[0] - c[0], vy = d[1] - c[1], D = ux * vy - uy * vx, m = Math.hypot(ux, uy) * Math.hypot(vx, vy); if (Math.abs(D) < 0.35 * m) continue; /* two pieces of one street */ const t = ((c[0] - a[0]) * vy - (c[1] - a[1]) * vx) / D, u = ((c[0] - a[0]) * uy - (c[1] - a[1]) * ux) / D; if (t < 0 || t > 1 || u < 0 || u > 1) continue; const x = a[0] + ux * t, y = a[1] + uy * t; add(x, y, r); add(x, y, o); } }); }
  const runs = (r, off, dash, w, col) => { // follow the road, breaking at junctions and crosswalks
    let s = 0; for (let i = 0; i + 1 < r.p.length; i++) {
      const [ax, ay] = r.p[i], [bx, by] = r.p[i + 1], L = Math.hypot(bx - ax, by - ay); if (L < 0.01) continue; const ux = (bx - ax) / L, uy = (by - ay) / L, at = (t) => [ax + ux * t - uy * off, ay + uy * t + ux * off];
      for (let t = 0; t < L; t += 1.5) { const e = Math.min(L, t + 1.5), m = at((t + e) / 2); if (dash && (s + t) % 12 > 3) continue; if (clear(m[0], m[1], r) && maps.at(m[0], m[1])[1] < -0.25) paint.line(at(t), at(e), w, col); } s += L;
    }
  };
  for (const r of data.roads) {
    if (r.f || r.gq) continue;
    if (MAIN.includes(r.t)) { runs(r, 0.11, false, 0.1, 1); runs(r, -0.11, false, 0.1, 1); if (r.w >= 13) for (const o of [-3.6, 3.6]) runs(r, o, true, 0.1, 0); for (const o of [-1, 1]) runs(r, o * (r.w / 2 - 0.45), false, 0.1, 0); }
    else if (r.t === 'unclassified') { runs(r, 0.1, false, 0.1, 1); runs(r, -0.1, false, 0.1, 1); }
  }
  for (const c of crossings) { const w = Math.max(4, c.w || 7), dx = Math.cos(c.a), dy = Math.sin(c.a); if (w < 6.5) continue; for (const s of [-1, 1]) { const o = [c.x + dx * s * ((c.b || 3) / 2 + 1.6), c.y + dy * s * ((c.b || 3) / 2 + 1.6)], half = s > 0 ? [0.3, w / 2 - 0.5] : [-w / 2 + 0.5, -0.3]; const P = (t) => [o[0] - dy * t, o[1] + dx * t]; if (maps.at(...P((half[0] + half[1]) / 2))[1] < -0.3) paint.line(P(half[0]), P(half[1]), 0.4, 0); } } // stop bars
  crossingBars(crossings, paint, (x, y) => maps.at(x, y)[1] < -0.2);
  const done = new Set(), once = (a, b) => { const k = Math.round((a[0] + b[0]) * 1.5) * 100003 + Math.round((a[1] + b[1]) * 1.5); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (done.has(k + i * 100003 + j)) return; done.add(k); paint.line(a, b, 0.1, 0); };
  for (const list of lotBays(data).values()) for (const [x, y, hx, hy] of list) { const P = (d, w) => [x + hx * d - hy * w, y + hy * d + hx * w]; for (const s of [-1, 1]) once(P(-STALL.d / 2, s * STALL.w / 2), P(STALL.d / 2, s * STALL.w / 2)); once(P(STALL.d / 2, -STALL.w / 2), P(STALL.d / 2, STALL.w / 2)); }
  for (const [x, y, a, k] of data.arrows || []) { const c = Math.cos(a), s = Math.sin(a), P = (u, v) => [x + c * u - s * v, y + s * u + c * v]; paint.line(P(-1.5, 0), P(k ? 0.35 : 0.9, 0), 0.14, 0); if (k) paint.line(P(0.3, 0), P(0.75, k * 0.65), 0.14, 0); const o = k ? P(1.02, k * 1.05) : P(1.7, 0), h = a + k * 0.98; for (const e of [2.55, -2.55]) paint.line(o, [o[0] + Math.cos(h + e) * 0.75, o[1] + Math.sin(h + e) * 0.75], 0.2, 0); } // turn arrows (signature/paving.js)
  return paint;
}
