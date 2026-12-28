// Where nobody sets foot: flower beds, shrubs, hedges and the bank over the Grotto. Everything comes from the data the plants are set out by:
// sheets = the God Quad's bark on a 25 cm plan (assets/planting/beds.json, made by tools/planting/beds.mjs), rings = outlines of the beds along
// the walls, spots = [x, y, r] of single shrubs, bank(x, y) = true on a planted slope.
import { makeBlocked } from './routes.js';

export function makePlanted({ sheets = null, shift = null, rings = [], spots = [], bank = null } = {}) {
  const inRing = makeBlocked({ rings: rings.map((o) => ({ o, m: 1e-6 })), posts: spots.map(([x, y, r]) => ({ x, y, r })) });
  // shift(x, y): how far the broad walk has pushed the bark at that place to the east (walks/front.js)
  const rows = (sheets?.rows || []).map((r, j) => { if (!shift) return r; const o = []; for (let k = 0; k < r.length; k += 2) { const d = shift(sheets.x + (r[k] + r[k + 1]) / 2 * sheets.c, sheets.y + (j + 0.5) * sheets.c) / sheets.c; o.push(Math.floor(r[k] + d), Math.ceil(r[k + 1] + d)); } return o; });
  const sheet = (x, y) => { const r = rows[Math.floor((y - sheets.y) / sheets.c)]; if (!r) return false; const i = Math.floor((x - sheets.x) / sheets.c); for (let k = 0; k < r.length; k += 2) if (i >= r[k] && i < r[k + 1]) return true; return false; };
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
    let w = 0; while (w < r) { const t = Math.min(r, w + 0.2) + m; if (planted(x + nx * t, y + ny * t) || planted(x - nx * t, y - ny * t)) break; w = Math.min(r, w + 0.2); } if (w < r) { less.push(k, Math.max(Math.min(w, 0.25), w - 0.16)); cut++; } /* a hand's breadth less: the corner of a bed fits between two samples */ }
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
