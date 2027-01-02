// Wire fences with openings where a walk or a road goes through or ends at one, and at mapped gates. One list for the wire (world.js), the posts (lots.js) and what stops people.
export const FENCE_H = 1.6;

// t along p -> q where the line meets a -> b, or null
function meet(p, q, a, b) { const ux = q[0] - p[0], uy = q[1] - p[1], vx = b[0] - a[0], vy = b[1] - a[1], D = ux * vy - uy * vx; if (Math.abs(D) < 1e-6) return null; const t = ((a[0] - p[0]) * vy - (a[1] - p[1]) * vx) / D, s = ((a[0] - p[0]) * uy - (a[1] - p[1]) * ux) / D; return t >= 0 && t <= 1 && s >= 0 && s <= 1 ? { t, sin: Math.abs(D) / (Math.hypot(ux, uy) * Math.hypot(vx, vy)) } : null; }

// [[from, to, gate post at from, gate post at to] ...], straight pieces that are left standing
export function fenceRuns(data) {
  if (data.fenceRuns) return data.fenceRuns; const out = [];
  const boxes = data.roads.map((r) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of r.p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0 - 3, y0 - 3, x1 + 3, y1 + 3]; });
  for (const b of data.barriers) if (b.t === 'fence') for (let i = 0; i + 1 < b.p.length; i++) {
    const p = b.p[i], q = b.p[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.05) continue; const ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L, cut = [];
    const side = ([x, y]) => ({ s: (x - p[0]) * ux + (y - p[1]) * uy, e: Math.abs((y - p[1]) * ux - (x - p[0]) * uy) });
    for (let n = 0; n < boxes.length; n++) { const B = boxes[n]; if (Math.max(p[0], q[0]) < B[0] || Math.min(p[0], q[0]) > B[2] || Math.max(p[1], q[1]) < B[1] || Math.min(p[1], q[1]) > B[3]) continue; /* neither crosses nor ends within 2.5 m */ const r = data.roads[n], w = (r.w || 2) / 2 + 0.5, P = r.p; if (P.length < 2) continue;
      for (let k = 0; k + 1 < P.length; k++) { const m = meet(p, q, P[k], P[k + 1]); if (m) { const h = Math.min(w / Math.max(0.35, m.sin), 8); cut.push([m.t * L - h, m.t * L + h]); } }
      for (const [a, c] of [[P[0], P[1]], [P.at(-1), P.at(-2)]]) { const { s, e } = side(a), l = Math.hypot(a[0] - c[0], a[1] - c[1]); if (e < 2.5 && s > 0 && s < L && l > 0.1 && Math.abs(((a[0] - c[0]) * -uy + (a[1] - c[1]) * ux) / l) > 0.5) cut.push([s - w, s + w]); } } // a walk that ends at the fence ends at a gate
    for (const g of data.props || []) if (g.k === 'gate' || g.k === 'lift_gate') { const { s, e } = side([g.x, g.y]); if (e < 2 && s > -1 && s < L + 1) cut.push([s - 2, s + 2]); }
    cut.sort((a, c) => a[0] - c[0]); let s = 0, open = false; const put = (a, c, ga, gc) => { if (c - a > 0.3) out.push([[p[0] + ux * a, p[1] + uy * a], [p[0] + ux * c, p[1] + uy * c], ga, gc]); };
    for (const [a, c] of cut) { if (c <= s || a >= L) continue; if (a > s) put(s, a, open, true); s = Math.max(s, c); open = true; } if (s < L) put(s, L, open, false);
  }
  Object.defineProperty(data, 'fenceRuns', { value: out, enumerable: false }); return out;
}
