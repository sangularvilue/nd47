// Where the joints of the concrete walks lie. No three.js here: tools/walks/joints.mjs tests it over the whole campus.
// As crews lay it, and as public aerials of campus walks at 7 cm to the pixel show it: joints run straight across a walk, square to its edges, about as far apart
// as it is wide. Where two walks meet the more important one keeps its rhythm; the other butts against it with one joint, and its last panel takes in
// the rounded corners. Between two such ends the panels are shared out evenly. A square has one square grid along its longest side.
import { areaOf, half, boxOf, Grid } from './plan.js';
export const PITCH = (hw) => Math.max(1.5, Math.min(2.4, hw > 1.45 ? hw : 2 * hw)); // walks wider than 2.9 m have a joint down the middle too; surface.js knows the same rule

const TINY = 0.02, PAST = 0.025;
const union = (l) => { l.sort((a, b) => a[0] - b[0]); const o = []; for (const [a, b] of l) if (o.length && a <= o.at(-1)[1] + 0.05) o.at(-1)[1] = Math.max(o.at(-1)[1], b); else o.push([a, b]); return o; };
const both = (A, B) => { const o = []; for (const a of A) for (const b of B) { const p = Math.max(a[0], b[0]), q = Math.min(a[1], b[1]); if (q - p > 0.01) o.push([p, q]); } return union(o); };
// the part of segment a-b inside the convex, counter-clockwise Q, as shares of its length
function within(Q, a, b) { let lo = 0, hi = 1; for (let i = 0, n = Q.length; i < n; i++) { const p = Q[i], q = Q[(i + 1) % n], A = q[1] - p[1], B = p[0] - q[0], d0 = A * (a[0] - p[0]) + B * (a[1] - p[1]), dv = A * (b[0] - a[0]) + B * (b[1] - a[1]); if (Math.abs(dv) < 1e-12) { if (d0 > 0) return null; } else if (dv > 0) hi = Math.min(hi, -d0 / dv); else lo = Math.max(lo, -d0 / dv); if (hi <= lo) return null; } return [lo, hi]; }

// One walk: gives its cells the run in panels instead of metres. rivals(q): convex cells that take ground away from q; fans: stretches [s0, s1] whose sides are rounded corners of this walk
export function rhythm(c, rivals, fans) {
  const Q = c.cells; if (!Q.length) return Q; const hw = c.w / 2, w = hw > 1.45 ? hw : c.w, sp = PITCH(hw), end = Q.at(-1).s + Q.at(-1).L, side = [[], [], [], [], []]; // what others cover of its two edges, its middle and between
  for (const q of Q) for (const o of rivals(q)) for (const k of [0, 1, 2, 3, 4]) { const t = (k / 2 - 1) * (hw - TINY), f = within(o.q, [q.a[0] + q.A[0] * t, q.a[1] + q.A[1] * t], [q.b[0] + q.B[0] * t, q.b[1] + q.B[1] * t]); if (f) side[k].push([q.s + f[0] * q.L, q.s + f[1] * q.L]); }
  const full = side.map(union).reduce(both).filter((z) => z[1] - z[0] > 0.05 || z[0] < 0.1 || z[1] > end - 0.1), zone = union([...side.flat(), ...fans.map((f) => f.slice())]).map((z) => ({ a: Math.max(0, z[0]), b: Math.min(end, z[1]), full: full.filter((f) => f[1] > z[0] && f[0] < z[1]) }));
  // ends of the free stretches: a joint where the walk is still whole, the next one under the walk that cuts it
  const at = [[0, 0]], put = (s, kind) => { at.push([s, kind]); }; // kind 0: hidden or at the lawn, 1: seen
  for (const z of zone) {
    if (!z.full.length && side.flat().some((v) => v[1] > z.a && v[0] < z.b)) { if (z.b > end - 0.1) z.full = [[end, end]]; else if (z.a < 0.1) z.full = [[0, 0]]; } // ends before it is quite under the other
    if (!z.full.length) { if (z.a > TINY && z.b < end - TINY) continue; if (z.a <= TINY) { if (z.b < 1.9 * w) put(z.b, 1); } else if (end - z.a < 1.9 * w) put(z.a, 1); continue; } // only brushed: the rhythm runs on
    const deep = (f) => Math.min(0.25 * w, 0.45 * (f[1] - f[0])), f0 = z.full[0][0] + deep(z.full[0]), f1 = z.full.at(-1)[1] - deep(z.full.at(-1)) /* well under the other walk, no tip looks out */, lone = side.flat().filter((v) => v[1] > z.a - 0.01 && v[0] < z.b + 0.01), g0 = Math.min(f0, ...lone.map((v) => v[0])), g1 = Math.max(f1, ...lone.map((v) => v[1])), fan = (a, b) => fans.some((f) => f[1] > a + 0.05 && f[0] < b - 0.05), arm = (s, f, d) => { const g = d > 0 ? g0 : g1, wedge = Math.abs(f - g); // from s, where the walk is still whole, to f, where it is gone; from g on the other walk's edge cuts it at a slant: no joint in there
      if (Math.abs(f - s) < 0.3 * w && !fan(Math.min(s, f), Math.max(s, f))) return [[f, 0]]; if (Math.abs(s - g) < 0.35 * w) s = Math.max(0, Math.min(end, g - d * Math.min(0.35 * w, 0.4 * (d > 0 ? g : end - g))));
      const l = Math.abs(g - s), m = Math.max(1, Math.round((l + wedge / 2) / (1.25 * w))), o = [[s, 1]]; for (let i = 1; i < m; i++) { const u = (l + wedge / 2) * i / m; if (u < l - 0.12 * w) o.push([s + d * u, 1]); } o.push([f, 0]); return d > 0 ? o : o.reverse(); };
    if (z.a > TINY) for (const p of arm(z.a, f0, 1)) put(...p); else put(f0, 0);
    for (let i = 0; i + 1 < z.full.length; i++) { put(z.full[i][1], 0); put(z.full[i + 1][0], 0); }
    if (z.b < end - TINY) for (const p of arm(z.b, f1, -1)) put(...p); else put(f1, 0);
  }
  put(end, 0); at.sort((a, b) => a[0] - b[0]);
  const J = []; for (const p of at) { const q = J.at(-1); if (q && p[0] - q[0] < 0.45 * sp) { const cov = full.some((f) => f[0] <= q[0] + 0.03 && f[1] >= p[0] - 0.03); if (cov) { if (p[0] - q[0] > 0.08) J.push(p.slice()); else if (p[0] > end - 1e-6 && J.length > 1) q[0] = end; continue; } if (q[1] && p[1]) q[0] = (q[0] + p[0]) / 2; else if (q[1] && !p[1]) { q[0] = p[0]; q[1] = 0; } } else J.push(p.slice()); }
  if (J.at(-1)[0] < end - 1e-6) { if (J.length > 1 && end - J.at(-1)[0] < 0.08) J.at(-1)[0] = end; else J.push([end, 0]); }
  // panels between them, and the walk's cells cut wherever the length of a panel changes
  const U = [0]; for (let i = 1; i < J.length; i++) { const l = J[i][0] - J[i - 1][0], mid = (J[i][0] + J[i - 1][0]) / 2, cov = l < 3 * c.w && zone.some((z) => z.full.length && z.a < mid && z.b > mid); U.push(U[i - 1] + (cov ? 1 : Math.max(1, Math.round(l / sp)))); }
  // the length of a panel changes a finger's breadth past a joint, not on it: so every joint, and every edge of the other walk, lies within a cell
  const N = [[0, 0]]; for (let i = 1; i < J.length; i++) { const last = i === J.length - 1, l = J[i][0] - J[i - 1][0], d = last ? 0 : Math.min(PAST, 0.3 * l, 0.3 * (J[i + 1][0] - J[i][0])); N.push([J[i][0] + d, sp * (U[i] + (l > 1e-9 ? d * (U[i] - U[i - 1]) / l : 0))]); }
  const r = (s) => { let i = 1; while (i < N.length - 1 && s > N[i][0]) i++; const a = N[i - 1], b = N[i]; return b[0] - a[0] > 1e-9 ? a[1] + (b[1] - a[1]) * (s - a[0]) / (b[0] - a[0]) : b[1]; };
  const K = []; for (let i = 0; i < J.length; i++) { K.push(J[i][0]); if (i + 1 < J.length) for (let j = 1, m = U[i + 1] - U[i]; j < m; j++) K.push(J[i][0] + (J[i + 1][0] - J[i][0]) * j / m); }
  const tips = hw > 1.45 ? zone.filter((z) => z.full.length).flatMap((z) => { const f0 = z.full[0][0], f1 = z.full.at(-1)[1]; return [[Math.max(0, ...K.filter((k) => k < f0 - 0.06)) + PAST, f0 + PAST], [f1 - PAST, Math.min(end, ...K.filter((k) => k > f1 + 0.06)) - PAST]]; }) : [], more = tips.flat(); // the panels that butt: no joint down their middle, it would meet the other walk at a slant
  const out = []; for (const q of Q) {
    const cut = [0, ...[...N.map((p) => p[0]), ...more].map((s) => s - q.s).filter((s) => s > TINY && s < q.L - TINY).sort((a, b) => a - b).filter((s, i, A) => !i || s - A[i - 1] > 1e-4), q.L], mix = (f) => { if (f === 0) return [q.a, q.A]; if (f === 1) return [q.b, q.B]; const p = [q.a[0] + (q.b[0] - q.a[0]) * f, q.a[1] + (q.b[1] - q.a[1]) * f], l = -(q.sawn0(f)[1]) * 0, n = q.sawn0(f), t = [-n[1], n[0]], k = t[0] * -q.d[1] + t[1] * q.d[0]; return [p, [t[0] / k + l, t[1] / k]]; };
    for (let i = 0; i + 1 < cut.length; i++) { const [a, A] = mix(cut[i] / q.L), [b, B] = mix(cut[i + 1] / q.L), s0 = q.s + cut[i], s1 = q.s + cut[i + 1]; const m = q.remake(a, b, A, B, r(s0 + 1e-7), r(s1 - 1e-7), s0); m.bare = tips.some((t) => (s0 + s1) / 2 > t[0] && (s0 + s1) / 2 < t[1]); out.push(m); }
  }
  out.forEach((q, i) => { q.i = i; }); return (c.cells = out);
}

// a square: its grid lies along its longest side and fills its depth with whole panels
export function squareGrid(o) {
  const n = o.length, runs = []; for (let i = 0; i < n; i++) { const a = o[i], b = o[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) continue; let t = Math.atan2(b[1] - a[1], b[0] - a[0]); const m = runs.find((r) => Math.abs(Math.sin(2 * (r.t - t))) < 0.05); if (m) m.l += Math.abs(Math.cos(m.t - t)) > 0.7 ? l * 1.001 : l; else runs.push({ t, l, one: 0 }); }
  if (!runs.length) return null; const best = runs.reduce((a, b) => (b.l > a.l ? b : a)); let d = [Math.cos(best.t), Math.sin(best.t)], e = [1e9, -1e9, 1e9, -1e9]; for (const p of o) { const s = p[0] * d[0] + p[1] * d[1], t = p[1] * d[0] - p[0] * d[1]; e = [Math.min(e[0], s), Math.max(e[1], s), Math.min(e[2], t), Math.max(e[3], t)]; }
  if (e[3] - e[2] > e[1] - e[0]) { d = [-d[1], d[0]]; e = [e[2], e[3], -e[1], -e[0]]; }
  const D = e[3] - e[2], g = D / Math.max(1, Math.round(D / 2.2)), l = e[1] - e[0], m = Math.floor(l / g + 1e-6), rest = l - m * g, s0 = rest < 0.02 * g ? e[0] : rest > 0.5 * g ? e[0] : e[0] + (rest + g) / 2; // two shorter columns rather than one sliver
  return { d, g, s0, t0: e[2], box: e };
}

// All joints as segments [ax, ay, bx, by, kind]: 0 across a walk, 1 down its middle, 2 where a walk butts against another, 3 in a square
// wide: the quad's own walks reach this much past their nominal edge, up to their surveyed outline
export function jointLines(P, squares = [], keep = () => true, wide = 0) {
  const out = [], add = (a, b, k) => { if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.04 && keep((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) out.push([a[0], a[1], b[0], b[1], k]); };
  const past = (q, v, d) => { let t = 0; for (; t < wide; t += 0.05) { const x = v[0] + d[0] * (t + 0.05), y = v[1] + d[1] * (t + 0.05); for (const o of P.grid.near([x, y, x, y])) if (o.c !== q.c && within(o.q, [x - 1e-4, y], [x + 1e-4, y])) return t; } return wide; }; // but never into another walk
  const onLine = (poly, a, b, c, k, q) => { const h = half(poly, a, b, c), v = h.filter((p) => Math.abs(a * p[0] + b * p[1] - c) < 1e-6); if (v.length < 2 || h.length === poly.length && areaOf(h) > areaOf(poly) - 1e-6) return; let m = 0, x = v[0], y = v[1]; for (const p of v) for (const q of v) { const l = Math.hypot(p[0] - q[0], p[1] - q[1]); if (l > m) { m = l; x = p; y = q; } } if (q && wide && m > 0.1) { const o = (v, w) => Math.abs(q.off(...v)) > q.c.w / 2 - 0.05 ? past(q, v, [(v[0] - w[0]) / m, (v[1] - w[1]) / m]) / m : 0, u = o(x, y), v = o(y, x), X = x, Y = y; x = [X[0] + (X[0] - Y[0]) * u, X[1] + (X[1] - Y[1]) * u]; y = [Y[0] + (Y[0] - X[0]) * v, Y[1] + (Y[1] - X[1]) * v]; } add(x, y, k); };
  for (const p of P.pieces) { const q = p.cell; if (q.c.kind || p.corner) continue; const hw = q.c.w / 2, sp = PITCH(hw), r = p.P.map((v) => q.run(...v)), hi = Math.max(...r); for (let e = (Math.floor(Math.min(...r) / sp + 1e-3) + 1) * sp; e < hi - 2e-3; e += sp) onLine(p.P, ...q.sawn(e), 0, q.c.gq ? q : null); if (hw > 1.45 && !q.bare && !q.c.gq) { const f = within(p.P, q.a, q.b); if (f) add([q.a[0] + (q.b[0] - q.a[0]) * f[0], q.a[1] + (q.b[1] - q.a[1]) * f[0]], [q.a[0] + (q.b[0] - q.a[0]) * f[1], q.a[1] + (q.b[1] - q.a[1]) * f[1]], 1); } }
  for (const s of P.seams) add(s.a, s.b, 2);
  for (const { G, parts } of squares) for (const T of parts) { const s = T.map((p) => p[0] * G.d[0] + p[1] * G.d[1]), t = T.map((p) => p[1] * G.d[0] - p[0] * G.d[1]); for (let i = Math.ceil((Math.min(...s) - G.s0) / G.g - 1e-6); G.s0 + i * G.g < Math.max(...s); i++) onLine(T, G.d[0], G.d[1], G.s0 + i * G.g, 3); for (let i = Math.ceil((Math.min(...t) - G.t0) / G.g - 1e-6); G.t0 + i * G.g < Math.max(...t); i++) onLine(T, -G.d[1], G.d[0], G.t0 + i * G.g, 3); }
  return out;
}
export const partsOf = (tris, minus, near) => tris.flatMap((T) => { let f = [T]; for (const o of near(boxOf(T))) { f = f.flatMap((A) => minus(A, o.q)); if (!f.length) break; } return f; });
// The survey's outline flares wider at a junction than the walks' own edges tell: a seam that would end in the middle of such a flare runs on to the lawn, or to the next seam. off(x, y): distance to the edge of the paving, negative on it
export function reach(P, off, MAX = 2.6) {
  const G = new Grid(4), segs = P.seams.map((s) => ({ s, box: boxOf([s.a, s.b]).map((v, i) => v + (i < 2 ? -0.1 : 0.1)) })), more = []; for (const o of segs) G.add(o);
  const hit = (x, y, me, r) => [...G.near([x, y, x, y])].some(({ s }) => { if (s === me) return false; const ex = s.b[0] - s.a[0], ey = s.b[1] - s.a[1], l = ex * ex + ey * ey || 1e-9, u = Math.max(0, Math.min(1, ((x - s.a[0]) * ex + (y - s.a[1]) * ey) / l)); return Math.hypot(x - s.a[0] - ex * u, y - s.a[1] - ey * u) < r; });
  for (const { s } of segs) { const l = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); if (l < 0.25) continue; for (const [p, k] of [[s.a, -1], [s.b, 1]]) { const d = [(s.b[0] - s.a[0]) / l * k, (s.b[1] - s.a[1]) / l * k]; if (hit(...p, s, 0.06) || off(p[0] + d[0] * 0.08, p[1] + d[1] * 0.08) > -0.06) continue; for (let t = 0.1; t <= MAX; t += 0.05) { const x = p[0] + d[0] * t, y = p[1] + d[1] * t, out = off(x, y) > -0.02; if (!out && !hit(x, y, s, 0.03)) continue; more.push({ a: p, b: [x, y], cell: s.cell }); break; } } }
  P.seams.push(...more); return more.length;
}
// The same for finished lines of every kind (phones draw just these): one that ends in open paving runs on, straight, to the lawn, the road or the next line
export function finish(L, off, MAX = 3) {
  const G = new Grid(4); L.forEach((s, i) => G.add({ i, s: s.slice(), box: [Math.min(s[0], s[2]) - 0.1, Math.min(s[1], s[3]) - 0.1, Math.max(s[0], s[2]) + 0.1, Math.max(s[1], s[3]) + 0.1] }));
  const hit = (x, y, me, r) => { for (const { i, s } of G.near([x, y, x, y])) { if (i === me) continue; const ex = s[2] - s[0], ey = s[3] - s[1], u = Math.max(0, Math.min(1, ((x - s[0]) * ex + (y - s[1]) * ey) / (ex * ex + ey * ey))); if (Math.hypot(x - s[0] - ex * u, y - s[1] - ey * u) < r) return true; } return false; };
  let n = 0; L.forEach((s, i) => { const l = Math.hypot(s[2] - s[0], s[3] - s[1]); if (l < 0.15) return; const d = [(s[2] - s[0]) / l, (s[3] - s[1]) / l];
    for (const [e, k] of [[0, -1], [2, 1]]) { const x = s[e], y = s[e + 1], X = d[0] * k, Y = d[1] * k; if (off(x + X * 0.06, y + Y * 0.06) > -0.02 || hit(x, y, i, 0.05)) continue; for (let t = 0.05; t <= MAX; t += 0.05) { const a = x + X * t, b = y + Y * t; if (off(a, b) > -0.02 || hit(a, b, i, 0.03)) { s[e] = a; s[e + 1] = b; n++; break; } } } });
  return n;
}
