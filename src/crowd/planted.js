// Where nobody sets foot: flower beds, shrubs, hedges and the bank over the Grotto. Everything comes from the data the plants are set out by:
// sheets = the God Quad's bark on a 25 cm plan (assets/planting/beds.json, made by tools/planting/beds.mjs), rings = outlines of the beds along
// the walls, spots = [x, y, r] of single shrubs, bank(x, y) = true on a planted slope.
import { makeBlocked } from './routes.js';

export function makePlanted({ sheets = null, shift = null, rings = [], spots = [], bank = null } = {}) {
  const inRing = makeBlocked({ rings: rings.map((o) => ({ o, m: 1e-6 })), posts: spots.map(([x, y, r]) => ({ x, y, r })) });
  // shift(x, y): how far the broad walk has pushed the bark at that place to the east (walks/front.js)
  const rows = (sheets?.rows || []).map((r, j) => { if (!shift) return r; const o = []; for (let k = 0; k < r.length; k += 2) { const d = shift(sheets.x + (r[k] + r[k + 1]) / 2 * sheets.c, sheets.y + (j + 0.5) * sheets.c) / sheets.c; o.push(Math.floor(r[k] + d), Math.ceil(r[k + 1] + d)); } return o; });
  // one bit of ground after the other, asked for a million times: a table instead of a search through the runs of the row
  let lo = Infinity, hi = -Infinity; for (const r of rows) for (let k = 0; k < r.length; k += 2) if (r[k + 1] > r[k]) { lo = Math.min(lo, r[k]); hi = Math.max(hi, r[k + 1]); } const wide = Math.max(0, hi - lo) || 0, map = new Uint8Array(wide * rows.length); rows.forEach((r, j) => { for (let k = 0; k < r.length; k += 2) if (r[k + 1] > r[k]) map.fill(1, j * wide + r[k] - lo, j * wide + r[k + 1] - lo); });
  const sheet = (x, y) => { const j = Math.floor((y - sheets.y) / sheets.c), i = Math.floor((x - sheets.x) / sheets.c) - lo; return j >= 0 && j < rows.length && i >= 0 && i < wide && map[j * wide + i] === 1; };
  const at = (x, y) => (rows.length > 0 && sheet(x, y)) || inRing(x, y) || !!bank?.(x, y), S = Math.SQRT1_2;
  return (x, y, m = 0) => at(x, y) || (m > 0 && (at(x + m, y) || at(x - m, y) || at(x, y + m) || at(x, y - m) || at(x + m * S, y + m * S) || at(x - m * S, y + m * S) || at(x + m * S, y - m * S) || at(x - m * S, y - m * S)));
}

// People in the way of a bed, a wall or a car step aside, a group together: to the nearest free place that is no path and has nobody on it. Returns
// who is left. bad(x, y, P) says whether P may not stand there
export function stepAside(people, bad, { reach = 9, room = 0.62 } = {}) {
  const cell = new Map(), key = (x, y) => Math.floor(x) * 65536 + Math.floor(y), put = (P) => { const k = key(P.x, P.y); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(P); }, out = [], units = new Map(), n = { moved: 0, dropped: 0 };
  const close = (x, y, own) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of cell.get(key(x + a, y + b)) || []) if (!own.has(q) && Math.hypot(q.x - x, q.y - y) < room) return true; return false; };
  for (const P of people) { put(P); const k = P.knot && !P.set ? P.knot : P; if (!units.has(k)) units.set(k, []); units.get(k).push(P); }
  for (const U of units.values()) {
    if (!U.some((P) => bad(P.x, P.y, P))) { out.push(...U); continue; }
    const own = new Set(U), far = U[0].set ? 1.5 : reach; let to = null;
    for (let r = 0.4; r <= far && !to; r += 0.4) for (let i = 0, m = Math.ceil(r * 7), t = U[0].x * 7; i < m && !to; i++) { const dx = Math.cos(t + i * 6.2832 / m) * r, dy = Math.sin(t + i * 6.2832 / m) * r; if (U.every((P) => !bad(P.x + dx, P.y + dy, P) && !close(P.x + dx, P.y + dy, own))) to = [dx, dy]; }
    if (!to) { n.dropped += U.length; for (const P of U) { const l = cell.get(key(P.x, P.y)); l.splice(l.indexOf(P), 1); } continue; }
    n.moved += U.length; for (const P of U) { const l = cell.get(key(P.x, P.y)); l.splice(l.indexOf(P), 1); P.x += to[0]; P.y += to[1]; put(P); out.push(P); }
  }
  return { people: out, ...n };
}
// Paths laid out as samples [x, y, height, room to either side]: less room beside a bed, and nobody (-1) where the line itself runs over one
export function keepOff(circuits, planted, m = 0.3) {
  let cut = 0, off = 0;
  for (const c of circuits) { const d = c.samples, n = c.len, less = []; for (let k = 0; k < n; k++) {
    if (d[k * 4 + 3] < 0) continue; const x = d[k * 4], y = d[k * 4 + 1]; if (planted(x, y, m)) { d[k * 4 + 3] = -1; off++; continue; }
    const a = c.open ? Math.max(0, k - 1) : (k + n - 1) % n, b = c.open ? Math.min(n - 1, k + 1) : (k + 1) % n, ux = d[b * 4] - d[a * 4], uy = d[b * 4 + 1] - d[a * 4 + 1], l = Math.hypot(ux, uy) || 1, nx = uy / l, ny = -ux / l, r = d[k * 4 + 3];
    let w = 0; while (w < r) { const t = Math.min(r, w + 0.2) + m; if (planted(x + nx * t, y + ny * t) || planted(x - nx * t, y - ny * t)) break; w = Math.min(r, w + 0.2); } if (w < r) { less.push(k, Math.max(Math.min(w, 0.25), w - 0.16)); cut++; } /* a hand's breadth less: the corner of a bed fits between two samples */
    // and once more half-way to the next sample, across the line as where() lays it there: the pointed end of a bed may lie wholly between the two
    if (b === k || d[b * 4 + 3] < 0) continue; const e = c.open ? Math.min(n - 1, b + 1) : (b + 1) % n, R = (r + d[b * 4 + 3]) / 2, X = (x + d[b * 4]) / 2, Y = (y + d[b * 4 + 1]) / 2, vx = ux + d[e * 4] - x, vy = uy + d[e * 4 + 1] - y, q = Math.hypot(vx, vy) || 1, px = vy / q, py = -vx / q;
    w = 0; while (w < R) { const t = Math.min(R, w + 0.2) + m; if (planted(X + px * t, Y + py * t) || planted(X - px * t, Y - py * t)) break; w = Math.min(R, w + 0.2); } if (w < R) { less.push(k, Math.max(Math.min(w, 0.25), w - 0.16)); cut++; } }
    for (let i = 0; i < less.length; i += 2) for (let e = -2; e < 3; e++) { const k = c.open ? Math.max(0, Math.min(n - 1, less[i] + e)) : (less[i] + e + n) % n; d[k * 4 + 3] = Math.min(d[k * 4 + 3], less[i + 1]); } } // in between two samples too
  return { cut, off };
}

/** Lines whose people would brush something draw aside: the line moves away from it over some metres and back again. bad(x, y): nobody walks here */
export function dodge(circuits, bad, height) {
  let moved = 0; const side = (d, n, k) => { const a = Math.max(0, k - 1) * 4, b = Math.min(n - 1, k + 1) * 4, ux = d[b] - d[a], uy = d[b + 1] - d[a + 1], l = Math.hypot(ux, uy) || 1; return [uy / l, -ux / l]; };
  for (const c of circuits) for (let pass = 0; pass < 5; pass++) { const d = c.samples, n = c.len, push = new Float32Array(n); let any = false;
    const hit = (k, o) => { const [nx, ny] = side(d, n, k), w = Math.min(2.4, Math.max(0, d[k * 4 + 3])); for (let t = 0; ; t = Math.min(w, t + 0.2)) { for (const m of [-0.5, 0, 0.5]) if (bad(d[k * 4] + nx * (o + t + m), d[k * 4 + 1] + ny * (o + t + m))) return true; if (t >= w) return false; } };
    for (let k = 7; k < n - 9; k++) { if (d[k * 4 + 3] < 0 || !hit(k, 0)) continue; let o = 0; for (let r = 0.2; r <= 2.4 && !o; r += 0.2) for (const s of [-1, 1]) if (!hit(k, r * s)) { o = r * s; break; } if (!o) { d[k * 4 + 3] = Math.max(0.25, d[k * 4 + 3] - 0.4); continue; } any = true; moved++; for (let e = -9; e <= 9; e++) { const q = k + e, v = o * (0.5 + 0.5 * Math.cos(e / 10 * Math.PI)); if (q > 3 && q < n - 5 && Math.abs(v) > Math.abs(push[q])) push[q] = v; } }
    if (!any) continue; const N = Array.from({ length: n }, (_, k) => side(d, n, k)); for (let k = 0; k < n; k++) if (push[k]) { d[k * 4] += N[k][0] * push[k]; d[k * 4 + 1] += N[k][1] * push[k]; d[k * 4 + 2] = height(d[k * 4], d[k * 4 + 1]); } }
  return moved;
}

/** Lines that lead across a bed go round it instead, or people would vanish at one edge and appear again at the other. over(x, y): the line may not be here;
 *  bad(x, y): nobody walks here. A line keeps its number of samples: the way round is spread over some metres more, so nobody has to hurry */
export function detour(circuits, over, bad, height) {
  let made = 0, left = 0; const C = 0.5;
  for (const c of circuits) { const d = c.samples, n = c.len; for (let k = 4; k < n - 5; k++) {
    if (!over(d[k * 4], d[k * 4 + 1])) continue; let e = k; for (let j = k; j < Math.min(n - 5, e + 6); j++) if (over(d[j * 4], d[j * 4 + 1])) e = j;
    let done = false; for (const more of [6, 12, 20, 32]) {
      let a = Math.max(3, k - more), b = Math.min(n - 4, e + more); while (a > 3 && bad(d[a * 4], d[a * 4 + 1])) a--; while (b < n - 4 && bad(d[b * 4], d[b * 4 + 1])) b++;
      const way = around(d, a, b, bad); if (!way) continue; let len = 0; const L = [0]; for (let i = 1; i < way.length; i++) L.push(len += Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1])); if (len / (b - a) > 1.2) continue;
      for (let j = a + 1, i = 1; j < b; j++) { const s = len * (j - a) / (b - a); while (L[i] < s) i++; const f = (s - L[i - 1]) / (L[i] - L[i - 1] || 1), x = way[i - 1][0] + (way[i][0] - way[i - 1][0]) * f, y = way[i - 1][1] + (way[i][1] - way[i - 1][1]) * f; d[j * 4] = x; d[j * 4 + 1] = y; d[j * 4 + 2] = height(x, y); }
      for (let j = a; j <= b; j++) { const ux = d[j * 4 + 4] - d[j * 4 - 4], uy = d[j * 4 + 5] - d[j * 4 - 3], l = Math.hypot(ux, uy) || 1, was = Math.max(0.25, d[j * 4 + 3]); let w = 0; while (w < was && !bad(d[j * 4] + uy / l * (w + 0.2), d[j * 4 + 1] - ux / l * (w + 0.2))) w += 0.2; d[j * 4 + 3] = Math.max(0.25, Math.min(was, w)); }
      for (let j = a - 8; j <= b + 8; j++) if (j > 3 && j < n - 3) d[j * 4 + 3] = Math.min(d[j * 4 + 3], d[j * 4 - 1] < 0 ? 9 : d[j * 4 - 1] + 0.15); for (let j = b + 8; j >= a - 8; j--) if (j > 2 && j < n - 4) d[j * 4 + 3] = Math.min(d[j * 4 + 3], d[j * 4 + 7] < 0 ? 9 : d[j * 4 + 7] + 0.15);
      done = true; made++; break; }
    if (!done) left++; k = e; } }
  return { made, left };
  // the shortest free way from sample a to sample b on a half-metre grid, its corners taken off
  function around(d, a, b, bad) {
    const A = [d[a * 4], d[a * 4 + 1]], B = [d[b * 4], d[b * 4 + 1]], x0 = Math.min(A[0], B[0]) - 14, y0 = Math.min(A[1], B[1]) - 14, W = Math.ceil((Math.abs(A[0] - B[0]) + 28) / C), H = Math.ceil((Math.abs(A[1] - B[1]) + 28) / C), at = (p) => Math.round((p[0] - x0) / C) + W * Math.round((p[1] - y0) / C), xy = (q) => [x0 + (q % W) * C, y0 + Math.floor(q / W) * C];
    const s = at(A), t = at(B), D = new Float32Array(W * H).fill(1e9), from = new Int32Array(W * H).fill(-1), free = new Int8Array(W * H).fill(-1), Q = [[0, s]]; D[s] = 0;
    const open = (q) => { if (free[q] < 0) { const p = xy(q); free[q] = q === s || q === t || !bad(p[0], p[1]) ? 1 : 0; } return free[q]; };
    while (Q.length) { let m = 0; for (let i = 1; i < Q.length; i++) if (Q[i][0] < Q[m][0]) m = i; const [, q] = Q[m]; Q[m] = Q[Q.length - 1]; Q.pop(); if (q === t) break; const x = q % W, y = Math.floor(q / W);
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const u = x + i, v = y + j, r = u + W * v; if ((!i && !j) || u < 0 || v < 0 || u >= W || v >= H || !open(r)) continue; const l = D[q] + C * Math.hypot(i, j); if (l < D[r] - 1e-4) { D[r] = l; from[r] = q; const p = xy(r); Q.push([l + Math.hypot(p[0] - B[0], p[1] - B[1]), r]); } } }
    if (from[t] < 0) return null; let P = [B]; for (let q = from[t]; q !== s && q >= 0; q = from[q]) P.push(xy(q)); P.push(A); P.reverse();
    const clear = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.ceil(l / 0.25); for (let i = 1; i < m; i++) if (bad(p[0] + (q[0] - p[0]) * i / m, p[1] + (q[1] - p[1]) * i / m)) return false; return true; };
    const R = [P[0]]; for (let i = 0; i < P.length - 1;) { let j = P.length - 1; while (j > i + 1 && !clear(P[i], P[j])) j--; R.push(P[j]); i = j; }
    const F = []; for (let i = 1; i < R.length; i++) { const l = Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]), m = Math.max(1, Math.round(l / 0.5)); for (let k = 0; k < m; k++) F.push([R[i - 1][0] + (R[i][0] - R[i - 1][0]) * k / m, R[i - 1][1] + (R[i][1] - R[i - 1][1]) * k / m]); } F.push(B);
    for (let r = 0; r < 24; r++) for (let i = 1; i < F.length - 1; i++) { const x = F[i][0] / 2 + (F[i - 1][0] + F[i + 1][0]) / 4, y = F[i][1] / 2 + (F[i - 1][1] + F[i + 1][1]) / 4; if (!bad(x, y)) F[i] = [x, y]; } return F;
  }
}
