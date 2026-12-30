// The doors that halls draw for themselves, made to open without touching their drawings: when a hall has been drawn, its leaves are lifted out of the builders as they are,
// and whatever runs through the vestibule behind them is left out. Shut, nothing looks other than before. Which doors, and where their leaves are: OWN in doorlist.js
import { GeoBuilder, W } from '../../geo.js';
import { DEEP, SIDE } from '../../signature/openings.js';

const FRONT = 0.21, BACK = 0.06, T = 0.045; // what belongs to a leaf before and behind its plane; its thickness
// planes [a, b, c, m]: a s + b y + c o <= m, s along the wall from the middle of the opening, y over the foot of the hall, o outward from the leaves
export const box = (s0, s1, y0, y1, o0, o1) => [[-1, 0, 0, -s0], [1, 0, 0, s1], [0, -1, 0, -y0], [0, 1, 0, y1], [0, 0, -1, -o0], [0, 0, 1, o1]];
// cuts a flat piece (corners with everything that hangs on them) by the planes: what is inside, and the pieces outside; null where it stays clear of them
export function part(l, planes) {
  for (const [a, b, c, m] of planes) if (l.every((p) => a * p[0] + b * p[1] + c * p[2] >= m - 1e-6)) return null; const out = [];
  for (const [a, b, c, m] of planes) {
    const d = l.map((p) => a * p[0] + b * p[1] + c * p[2] - m); if (d.every((v) => v <= 1e-6)) continue; const i = [], o = [];
    l.forEach((p, k) => { const n = (k + 1) % l.length, u = d[k], v = d[n]; if (u <= 1e-6) i.push(p); if (u >= -1e-6) o.push(p); if ((u > 1e-6 && v < -1e-6) || (u < -1e-6 && v > 1e-6)) { const w = u / (u - v), q = p.map((x, j) => x + (l[n][j] - x) * w); i.push(q); o.push(q); } });
    if (o.length > 2) out.push(o); if (i.length < 3) return null; l = i; }
  return { in: l, out };
}
const SIZE = [['pos', 3], ['nor', 3], ['uv', 2], ['col', 3], ['ed', 4], ['cell', 10]];
function put(g, l) { for (let k = 1; k + 1 < l.length; k++) for (const p of [l[0], l[k], l[k + 1]]) { let j = 3; for (const [n, z] of SIZE) { if (g[n] && (n !== 'ed' || g.edges)) { g[n].room(z); for (let i = 0; i < z; i++) g[n].a[g[n].length++] = p[j + i]; } j += z; } } }

// builders: all that the hall was drawn into since marks (numbers of position values)
// plain: the front itself is not among them yet (world.js draws it later), and what the hall's walls carry across its panes goes: plinth, bands
export function liftLeaves(q, builders, marks, glass, plain = false) {
  const n = q.n || 2, w = q.half * 2 / n, y0 = q.up, y1 = q.up + q.high, X = q.half + (q.side ?? SIDE) + 0.1, back = q.back || BACK, deep = q.deep ?? DEEP, reach = q.half + deep + 2;
  const parts = q.parts = Array.from({ length: n }, () => ({ trim: new GeoBuilder(true), glass: new GeoBuilder() })), leaves = parts.map((_, i) => box(-q.half + w * i, -q.half + w * (i + 1), y0, y1, -BACK, FRONT));
  const foot = parts.map((_, i) => box(-q.half + w * i, -q.half + w * (i + 1), y0 - 0.06, y0, -BACK, 0.1)); // what is left of a leaf's upright faces under the threshold goes with it, or it lies there as a strip of wood when the door is open
  const drop = [box(-q.half, q.half, y0, y1, -deep - 0.1, -BACK), box(-X, X, y0 - 0.02, y1 + 0.26, -deep - 0.1, -back)]; if (q.clear) drop.push(box(-q.half, q.half, y0, y1, q.clear, 0.6));
  const PANES = plain ? box(-1.46, 1.46, y0, y0 + 2.88, -0.05, 0.6) : null, sheet = box(-q.half, q.half, y0, y1, -BACK, -T - 0.003); // a wall drawn close behind the leaves would show on their backs
  const band = box(-q.half, q.half, y0 + 0.02, y1 - 0.02, -BACK, 0.6); // top and underside of a band that ran across the leaves
  builders.forEach((g, b) => { const from = marks[b] / 3, end = g.count, keep = []; let hit = false;
    for (let t = from; t < end; t += 3) { const l = [], P = g.pos.a; let near = false;
      for (let v = t; v < t + 3; v++) { const x = P[v * 3] - q.x, y = -P[v * 3 + 2] - q.y; l.push([x * q.t[0] + y * q.t[1], P[v * 3 + 1], x * q.nx + y * q.ny]); }
      if (plain && !(l.every((p) => p[0] < -1.46) || l.every((p) => p[0] > 1.46) || l.every((p) => p[1] < y0) || l.every((p) => p[1] > y0 + 2.88) || l.every((p) => p[2] < -0.05) || l.every((p) => p[2] > 0.6))) near = true;
      near ||= !(l.every((p) => p[0] < -X) || l.every((p) => p[0] > X) || l.every((p) => p[1] <= y0 - 0.06) || l.every((p) => p[1] >= y1 + 0.26) || l.every((p) => p[2] < -deep - 0.1) || l.every((p) => p[2] > 0.6)); if (!near) { keep.push(t); continue; }
      l.forEach((p, i) => { for (const [n, z] of SIZE) for (let k = 0; k < z; k++) p.push(g[n] && (t + i) * z + k < g[n].length ? g[n].a[(t + i) * z + k] : 0); });
      let rest = [l], cut = false; const go = (planes, to) => { rest = rest.flatMap((r) => { const c = part(r, planes); if (!c) return [r]; cut = true; if (to) put(to, c.in); return c.out; }); };
      if (plain) go(PANES); if (q.clear) go(drop[2]); const lies = Math.max(...l.map((p) => p[1])) - Math.min(...l.map((p) => p[1])) < 1e-3; if (q.clear && lies) go(band); if (!lies) foot.forEach((p, i) => go(p, g === glass ? parts[i].glass : g.edges ? parts[i].trim : null)); go(sheet); leaves.forEach((p, i) => go(p, g === glass ? parts[i].glass : g.edges ? parts[i].trim : null)); go(drop[0]); go(drop[1]); if (cut) { hit = true; keep.push(rest); } else keep.push(t); }
    if (!hit) return; const old = {}; for (const [n, z] of SIZE) if (g[n] && (n !== 'ed' || g.edges)) { g[n].pad(end * z); old[n] = g[n].a.slice(from * z, end * z); g[n].length = from * z; }
    for (const k of keep) if (typeof k === 'number') { for (const [n, z] of SIZE) if (old[n]) { g[n].room(z * 3); g[n].a.set(old[n].subarray((k - from) * z, (k - from + 3) * z), g[n].length); g[n].length += z * 3; } } else for (const r of k) put(g, r); });
  parts.forEach((p, i) => behind(q, p, -q.half + w * i, -q.half + w * (i + 1), y0, y1));
}

// a leaf seen from within, which no hall has drawn: a board (assumed) of the colour of its front, open where the front has its panes, and the edges round it
export function behind(q, p, s0, s1, y0, y1) {
  const V = p.glass.pos, C = [0, 0, 0]; let holes = [], A = 0;
  for (let t = 0; t < V.length; t += 9) { const r = [1e9, 1e9, -1e9, -1e9, -1e9]; for (let v = t; v < t + 9; v += 3) { const x = V.a[v] - q.x, y = -V.a[v + 2] - q.y, s = x * q.t[0] + y * q.t[1], h = V.a[v + 1]; r[0] = Math.min(r[0], s); r[1] = Math.min(r[1], h); r[2] = Math.max(r[2], s); r[3] = Math.max(r[3], h); r[4] = Math.max(r[4], x * q.nx + y * q.ny); } holes.push(r); }
  const at = (g, v) => { const x = g.pos.a[v] - q.x, y = -g.pos.a[v + 2] - q.y; return [x * q.t[0] + y * q.t[1], g.pos.a[v + 1], x * q.nx + y * q.ny]; }, side = (a, b, x, y) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
  const wood = []; for (let v = 0; v < p.trim.pos.length; v += 9) wood.push([at(p.trim, v), at(p.trim, v + 3), at(p.trim, v + 6), v]);
  const over = (x, y, o) => ([a, b, c]) => { const i = side(a, b, x, y), j = side(b, c, x, y), k = side(c, a, x, y); return Math.abs(i + j + k) > 1e-6 && ((i >= 0 && j >= 0 && k >= 0) || (i <= 0 && j <= 0 && k <= 0)) && (a[2] + b[2] + c[2]) / 3 > o; }, covered = (x, y, o) => wood.some(over(x, y, o));
  holes = holes.filter((h) => [0.2, 0.4, 0.6, 0.8].some((u) => [0.15, 0.4, 0.6, 0.85].some((w) => !covered(h[0] + (h[2] - h[0]) * u, h[1] + (h[3] - h[1]) * w, h[4])))); // a sheet of glass that runs on behind the boards is no pane
  for (let on = true; on;) { on = false; for (let i = 0; i < holes.length && !on; i++) for (let j = i + 1; j < holes.length; j++) { const a = holes[i], b = holes[j]; if (a[0] < b[2] + 0.08 && b[0] < a[2] + 0.08 && a[1] < b[3] + 0.08 && b[1] < a[3] + 0.08) { holes[i] = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3]), Math.max(a[4], b[4])]; holes.splice(j, 1); on = true; break; } } } // panes with only a bar between them count as one
  holes = holes.map((h) => [Math.max(h[0], s0 + 0.05), Math.max(h[1], y0 + 0.05), Math.min(h[2], s1 - 0.05), Math.min(h[3], y1 - 0.05), h[4]]).filter((h) => h[2] - h[0] > 0.05 && h[3] - h[1] > 0.05);
  // many leaves are one board with the panes laid on it: open behind them, so that one looks out from within
  const F = p.trim, G = p.trim = new GeoBuilder(true), N = F.pos.a; F.ed.pad(F.count * 4); for (let t = 0; t < F.count; t += 3) { let r = [[0, 1, 2].map((i) => { const v = (t + i) * 3, x = N[v] - q.x, y = -N[v + 2] - q.y, l = [x * q.t[0] + y * q.t[1], N[v + 1], x * q.nx + y * q.ny]; for (const [n, z] of SIZE) for (let k = 0; k < z; k++) l.push(F[n] ? F[n].a[(t + i) * z + k] : 0); return l; })];
    for (const h of holes) r = r.flatMap((l) => { const c = part(l, box(h[0], h[2], h[1], h[3], -1, h[4] - 0.001)); return c ? c.out : [l]; }); for (const l of r) put(G, l); }
  // its colour is that of what one sees from the street, not of sheets that lie hidden behind the boards
  C.fill(0); A = 0; for (let i = 0; i < 6; i++) for (let j = 0; j < 9; j++) { const x = s0 + (s1 - s0) * (i + 0.5) / 6, y = y0 + (y1 - y0) * (j + 0.5) / 9; if (holes.some((h) => x > h[0] && x < h[2] && y > h[1] && y < h[3])) continue; let top = null, o = -1; for (const l of wood.filter(over(x, y, -1))) { const m = (l[0][2] + l[1][2] + l[2][2]) / 3; if (m > o) { o = m; top = l; } } if (top) { A++; for (let k = 0; k < 3; k++) C[k] += F.col.a[top[3] + k]; } }
  const c = A ? C.map((v) => v / A) : F.count ? [...F.col.a.slice(0, 3)] : [0.12, 0.06, 0.03], D = c.map((v) => v * 0.6), P = (s, y, o) => W([q.x + q.t[0] * s + q.nx * o, q.y + q.t[1] * s + q.ny * o], y), quad = (a, b, d, e, col) => G.quad(a, b, d, e, [0, 0], [1, 0], [1, 1], [0, 1], col); G.ed.pad(G.count * 4);
  const S = [...new Set([s0, s1, ...holes.flatMap((h) => [h[0], h[2]])])].sort((a, b) => a - b), Y = [...new Set([y0, y1, ...holes.flatMap((h) => [h[1], h[3]])])].sort((a, b) => a - b);
  for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j + 1 < Y.length; j++) { const a = S[i], b = S[i + 1], d = Y[j], e = Y[j + 1], x = (a + b) / 2, y = (d + e) / 2; if (!holes.some((h) => x > h[0] && x < h[2] && y > h[1] && y < h[3])) quad(P(b, d, -T), P(a, d, -T), P(a, e, -T), P(b, e, -T), c); }
  const up = (s, a, b) => quad(P(s, a, -T), P(s, a, 0.004), P(s, b, 0.004), P(s, b, -T), D), flat = (y, a, b) => quad(P(a, y, 0.004), P(b, y, 0.004), P(b, y, -T), P(a, y, -T), D); up(s0, y0, y1); up(s1, y0, y1); flat(y1, s0, s1); for (const h of holes) { up(h[0], h[1], h[3]); up(h[2], h[1], h[3]); flat(h[1], h[0], h[2]); flat(h[3], h[0], h[2]); }
}
