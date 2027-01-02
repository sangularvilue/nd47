// Where cars park: bays on both sides of the mapped lot aisles (their real positions and headings), or simple rows where a lot has none.
// people.js fills them and world.js paints their lines, so the two agree. Bay count and width are standard sizes, not surveyed.
import { obb, inPoly } from './geo.js';
export const BAY = { w: 2.7, d: 5.4 };
let CACHE = null;
export function lotBays(data) {
  if (CACHE) return CACHE; const out = CACHE = new Map(), taken = new Map(), key = (x, y) => Math.round(x / 3) * 100003 + Math.round(y / 3);
  const free = (x, y, hx, hy) => { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const [a, b, c, d] of taken.get(key(x, y) + i * 100003 + j) || []) { const dx = Math.abs((a - x) * hx + (b - y) * hy), dy = Math.abs((b - y) * hx - (a - x) * hy), par = Math.abs(c * hx + d * hy) > 0.9; if (par ? dx < 5.1 && dy < 2.6 : Math.hypot(a - x, b - y) < 4.2) return false; } return true; };
  const near = (p, q, r) => { const ex = q[0] - p[0], ey = q[1] - p[1], t = Math.max(0, Math.min(1, ((r[0] - p[0]) * ex + (r[1] - p[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(r[0] - p[0] - ex * t, r[1] - p[1] - ey * t); };
  // a bay lies on asphalt all over: planted islands can be narrower than a bay is wide, so its corners alone do not tell. 0.25 m is left for the curb
  const PTS = []; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 5; j++) PTS.push([(i / 8 - 0.5) * (BAY.d + 0.5), (j / 5 - 0.5) * (BAY.w + 0.5)]);
  const planted = (x, y, hx, hy, hl) => { const near = (hl || []).filter((h) => h.some((p, i) => { const q = h[(i + 1) % h.length], ex = q[0] - p[0], ey = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * ex + (y - p[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(x - p[0] - ex * t, y - p[1] - ey * t) < 3.6; })); return near.length > 0 && PTS.some(([u, v]) => near.some((h) => inPoly([x + hx * u - hy * v, y + hy * u + hx * v], h))); };
  for (const a of data.areas) {
    if (a.t !== 'parking') continue; const o = obb(a.o); if (!o || o.A < 300) continue; const list = [], X = a.o.map((p) => p[0]), Y = a.o.map((p) => p[1]), bb = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)];
    const segs = []; for (const r of data.roads) if (!r.f) for (let i = 0; i + 1 < r.p.length; i++) { const p = r.p[i], q = r.p[i + 1]; if (Math.max(p[0], q[0]) > bb[0] && Math.min(p[0], q[0]) < bb[2] && Math.max(p[1], q[1]) > bb[1] && Math.min(p[1], q[1]) < bb[3]) segs.push([p, q, Math.max(r.w, 5) / 2]); } const boxes = segs.map(([p, q, w]) => [Math.min(p[0], q[0]) - w - 2.5, Math.max(p[0], q[0]) + w + 2.5, Math.min(p[1], q[1]) - w - 2.5, Math.max(p[1], q[1]) + w + 2.5]); // no street out of whose box a bay lies is near it
    const ok = (x, y, hx, hy) => [[0.48, 0.48], [0.48, -0.48], [-0.48, 0.48], [-0.48, -0.48]].every(([u, v]) => inPoly([x + hx * u * BAY.d - hy * v * BAY.w, y + hy * u * BAY.d + hx * v * BAY.w], a.o, a.hl)) && !segs.some(([p, q, w], n) => { const b = boxes[n]; return x > b[0] && x < b[1] && y > b[2] && y < b[3] && (near(p, q, [x, y]) < w + 2.2 || near(p, q, [x + hx * 2.4, y + hy * 2.4]) < w - 0.2 || near(p, q, [x - hx * 2.4, y - hy * 2.4]) < w - 0.2); }) && !planted(x, y, hx, hy, a.hl) && free(x, y, hx, hy);
    const put = (x, y, hx, hy) => { if (!ok(x, y, hx, hy)) return; list.push([x, y, hx, hy]); const k = key(x, y); (taken.get(k) || taken.set(k, []).get(k)).push([x, y, hx, hy]); };
    if (a.rows) { for (const [x0, y0, x1, y1] of a.rows) { const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L; for (let s = BAY.w / 2; s < L; s += BAY.w) put(x0 + ux * s, y0 + uy * s, -uy, ux); } out.set(a, list); continue; } // read off the aerial (signature/paving.js)
    const lines = segs.map(([p, q, w]) => [p, q, w, Math.hypot(q[0] - p[0], q[1] - p[1])]).filter((l) => l[3] > 14).sort((m, n) => n[3] - m[3]);
    for (const [p, q, w, L] of lines) { const ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L; for (const s of [-1, 1]) for (let t = 1.35; t < L; t += BAY.w) put(p[0] + ux * t - uy * s * (w + 2.75), p[1] + uy * t + ux * s * (w + 2.75), -uy * s, ux * s); }
    if (list.length < o.A / 400) for (let v = -o.hv + 3, k = 0; v < o.hv - 2.6; v += k++ % 2 ? BAY.d : 12) for (let u = -o.hu + 1.5; u < o.hu - 1.4; u += BAY.w) put(o.c[0] + o.u[0] * u + o.v[0] * v, o.c[1] + o.u[1] * u + o.v[1] * v, o.v[0] * (k % 2 ? 1 : -1), o.v[1] * (k % 2 ? 1 : -1));
    out.set(a, list);
  }
  return out;
}
