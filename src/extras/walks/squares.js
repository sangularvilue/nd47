// Open squares and the God Quad's network of walks, from their surveyed outlines. The 2020s public-domain aerial shows them all pale (a few squares by the
// stadium are asphalt, as the survey tags them), but at 40 cm to the pixel it cannot tell tan pavers from concrete: photographs from the ground show that many
// of the quad's walks are pavers, and pavers.js lays those. Elsewhere concrete is what we assume, not what the aerial proves. The distance map is rewritten
// here before the plan is drawn: what was "paving" becomes walk or asphalt, and the quad's hand-drawn floor gives way to the survey's outline.
import * as THREE from 'three';
import { inPoly } from '../../geo.js';
import { inGQ } from '../../godquad.js';
import { boxOf } from './plan.js';

const distTo = (R, x, y) => { let d = 1e9, s = 1; for (let i = 0, k = R.length - 1; i < R.length; k = i++) { const [ax, ay] = R[k], [bx, by] = R[i], ex = bx - ax, ey = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))); d = Math.min(d, (x - ax - ex * t) ** 2 + (y - ay - ey * t) ** 2); if ((ay > y) !== (by > y) && x < ax + (y - ay) * ex / ey) s = -s; } return s * Math.sqrt(d); };
const AROUND = 4.5, APRON = [6, -44, 32, -20]; // the quad's own floor is forgotten this far round the survey's outline, save the landing of the Main Building's steps

export function repave(data, maps, tags) {
  const { A, S, X0, Y0, W, H } = maps, list = data.areas.filter((a) => (a.t === 'plaza' || a.slabs) && (a.kind || !inGQ(...a.o[0]))).map((a) => ({ o: a.o, hl: a.hl || [], kind: a.kind || (tags.squares?.[a.o[0].join()] ? 2 : 10), whole: a.whole })), quad = tags.quad || [];
  const cells = (b, m, fn) => { for (let j = Math.max(0, Math.floor((b[1] - m - Y0) * S)); j <= Math.min(H - 1, (b[3] + m - Y0) * S); j++) for (let i = Math.max(0, Math.floor((b[0] - m - X0) * S)); i <= Math.min(W - 1, (b[2] + m - X0) * S); i++) fn((j * W + i) * 4, X0 + (i + 0.5) / S, Y0 + (j + 0.5) / S); };
  const boxes = list.map((q) => boxOf(q.o)); if (quad.length) boxes.push([-125, -335, 185, 95]);
  for (const b of boxes) cells(b, 2.5, (k) => { A[k + 2] = 0; });
  for (const a of data.areas) if (a.t === 'sand' || a.t === 'track') { const e = boxOf(a.o); if (boxes.some((q) => q[0] - 5 < e[2] && q[2] + 5 > e[0] && q[1] - 5 < e[3] && q[3] + 5 > e[1])) maps.poly(2, a.o, a.hl, 0.15); } // clay, sand and coloured ground under the wiped boxes: grass grew on the softball field
  for (const b of data.buildings) if (b.bt !== 'roof' && !b.part) { const e = boxOf(b.o); if (boxes.some((q) => q[0] - 5 < e[2] && q[2] + 5 > e[0] && q[1] - 5 < e[3] && q[3] + 5 > e[1])) for (const o of b.foot || [b.o]) maps.poly(2, o, b.foot || b.n === 'Notre Dame Stadium' ? [] : b.hl, 0.15); }
  if (quad.length) {
    for (const o of tags.beds || []) maps.poly(2, o, []);
    const R = quad[0].o; cells(boxOf(R), AROUND + 2, (k, x, y) => { if (x > APRON[0] && x < APRON[2] && y > APRON[1] && y < APRON[3]) return; const v = Math.max(0, Math.min(255, (0.5 + (distTo(R, x, y) - AROUND) / 4) * 255)); if (A[k] > v) A[k] = v; });
    for (const q of quad) maps.poly(0, q.o, q.hl);
    // walks of the survey that have lost their floor get it back at their own width
    for (const r of data.roads) if (r.f && r.gq && r.t !== 'path') for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.5)); let s = -1; for (let j = 0; j <= n; j++) { const at = (k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], d = maps.at(...at(Math.min(j, n - 1) + 0.5)), bare = j < n && d[0] > -0.4 && d[1] > 0 && d[2] > 0; if (bare && s < 0) s = j; if (!bare && s >= 0) { maps.seg(0, at(s), at(j), r.w / 2); s = -1; } } }
  }
  for (const q of list) maps.poly(q.kind === 2 ? 1 : 0, q.o, q.hl);
  const all = [...quad.map((q) => ({ ...q, kind: 10, quad: true })), ...list]; for (const q of all) q.box = boxOf(q.o);
  return { all, inside: (x, y) => all.find((q) => x > q.box[0] && x < q.box[2] && y > q.box[1] && y < q.box[3] && inPoly([x, y], q.o, q.hl)) };
}

// A survey line that runs through a square: where the paving either side of it is a walk's width it stays a walk, laid out from its outline; across open ground it goes, and the square's own slabs lie there
const NARROW = 6.5, GAP = 9;
export function thread(c, sq, D, recentre) {
  if (c.steps || c.own || c.trail || !c.p.some((p, i) => sq.inside(...p) || (i && sq.inside((p[0] + c.p[i - 1][0]) / 2, (p[1] + c.p[i - 1][1]) / 2)))) { if (c.gq && !c.steps) recentre(c, D); return [c]; }
  const st = []; for (let i = 0; i + 1 < c.p.length; i++) { const a = c.p[i], b = c.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.max(1, Math.round(l / 1.5)), N = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; for (let k = 0; k < n + (i + 2 === c.p.length ? 1 : 0); k++) st.push({ p: [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], n: N }); }
  for (const q of st) {
    const s = sq.inside(...q.p); q.k = s ? 2 : 0; if (!s || s.kind === 2 || s.whole) continue; let a = 0, b = 0; const on = (t) => D(q.p[0] + q.n[0] * t, q.p[1] + q.n[1] * t)[0] < 0; while (b < 5 && on(b + 0.2)) b += 0.2; while (a < 5 && on(-a - 0.2)) a += 0.2; if (a + b < NARROW) q.k = 1;
  }
  const runs = () => { const r = []; st.forEach((q, i) => { if (r.length && r.at(-1).k === q.k) r.at(-1).b = i; else r.push({ k: q.k, a: i, b: i }); }); return r; };
  for (const r of runs()) if (r.k !== 1 && r.a > 0 && r.b < st.length - 1 && st[r.a - 1].k === 1 && st[r.b + 1].k === 1 && (r.b - r.a) * 1.5 < GAP) for (let i = r.a; i <= r.b; i++) st[i].k = 1; // crossings
  for (const r of runs()) if (r.k !== 2 && (r.b - r.a) * 1.5 < 2.5) for (let i = r.a; i <= r.b; i++) st[i].k = r.k ? 2 : 0;
  const out = []; for (const r of runs()) { if (r.k === 2) continue; const p = st.slice(Math.max(0, r.a - (r.a && !r.k ? 1 : 0)), Math.min(st.length, r.b + 1 + (r.k ? 0 : 1))).map((q) => q.p); if (p.length < 2) continue; const e = { ...c, p, gq: c.gq || r.k === 1 }; if (e.gq) recentre(e, D); out.push(e); }
  return out;
}

// Whoever plans after us (lamps, benches, beds) goes by the survey's lines and its paved areas: tell them how wide the quad's walks really are, and where
export function publish(data, maps, sq) {
  for (const r of data.roads) if (r.f && r.gq) { const h = []; for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.max(1, Math.round(L / 3)); for (let k = 0; k < n; k++) { const f = (k + 0.5) / n, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f; if (!sq.inside(x, y)) continue; let m = 0; for (const s of [-1, 1]) { let t = 0; while (t < 6 && maps.at(x - (b[1] - a[1]) / L * s * t, y + (b[0] - a[0]) / L * s * t)[0] < 0) t += 0.2; m = Math.max(m, t); } h.push(m); } } if (h.length < 2) continue; h.sort((p, q) => p - q); const w = h[h.length >> 1]; if (w < 5.5) r.w = Math.max(r.w, w * 2); }
  for (const q of sq.all) if (q.quad) data.areas.push({ t: 'paved', o: q.o, hl: q.hl, n: '' });
}
