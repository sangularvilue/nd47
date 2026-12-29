// The ground against the aerial: concrete, asphalt and islands the survey does not have (signature/paving.data.js says where they come from).
// LOTS are real lots with their bays, BEDS the planted strips along the big lots, ZEBRAS painted crossings, WIDE streets broader than surveyed.
// 'plaza' is laid as a square with joints, 'paved' is concrete that the walks through it are cast with (walks/squares.js lays both, or an old walk would show as a second one on the new), 'asphalt' joins the streets and lots without being a lot itself: nobody parks or grills on it.
import { inPoly, hash1 } from '../geo.js';
import { MASTS } from './lots.js';
import { PLAZA, PAVED, ASPHALT, ISLANDS, LOTS, BEDS, ZEBRAS, ARROWS, WIDE, STRIPS, ROWS, PITS, FANS, BROAD } from './paving.data.js';

// The promenade between the stadium and the Joyce Center: benches [x, y, looks towards], bollards, lamps by their shadows and evergreens, all by the same aerial. Their models are the campus' own.
const W = 0, E = Math.PI, BENCHES = [[568.2, -555.3, W], [568.2, -559.8, W], [561, -494.5, W], [561, -503.5, W], [561, -512.5, W], [577.5, -522, E], [577.8, -526, E], [586.4, -538.8, Math.PI / 2], [591.6, -539, Math.PI / 2], [585.2, -556, E], [585.6, -559, E], [585.3, -455.7, 2.95], [586.6, -451, 2.95], [564, -475.9, W], [563.7, -479.7, W], [613.5, -634.3, E], [613.5, -638, E], [613.9, -641.4, E]],
  POSTS = [[570.5, -591], [570.4, -595], [570.1, -598.7], [569.8, -602.5], [572.7, -572.5], [575.7, -572.4], [578.7, -572.3], [581.7, -572.2], [602.6, -623], [604.8, -623.7], [607.4, -624.3]], LAMPS = [[587, -606], [579, -538.7], [578, -473], [561.6, -639.3], [576.5, -641], [585.8, -640.7], [593, -646]], FIRS = [[588.5, -424], [586, -440], [589.5, -448], [595.5, -436]];

const ring = (s) => { const v = s.split(','), o = []; for (let i = 0; i < v.length; i += 2) o.push([v[i] / 10, v[i + 1] / 10]); return o; };

export function preparePaving(data) {
  if (data.paving) return; data.paving = true; for (const r of data.roads) if (!r.f && !r.gq && WIDE[r.n] && r.w < WIDE[r.n]) r.w = WIDE[r.n];
  for (const [t, l] of [['plaza', PLAZA], ['paved', PAVED], ['asphalt', ASPHALT]]) for (const [o, ...hl] of l) data.areas.push({ t, n: '', slabs: t === 'paved', o: ring(o), hl: hl.map(ring) });
  for (const l of LOTS) data.areas.push({ t: 'parking', n: '', o: ring(l.o), hl: l.hl.map(ring), rows: l.rows });
  data.arrows = ARROWS; for (const [x, y, a, w] of ZEBRAS) data.props.push({ k: 'crossing', x, y, a, w }); for (const [x, y, w, b] of BROAD) { const c = data.props.find((p) => p.k === 'crossing' && Math.hypot(p.x - x, p.y - y) < 4); if (c) Object.assign(c, { x, y, w, b }); }
  // trees of the 2017 survey well inside asphalt laid since are gone; at an edge or in concrete they may stand in a pit
  const lots = data.areas.filter((a) => a.t === 'asphalt').map((a) => ({ a, b: [Math.min(...a.o.map((p) => p[0])), Math.min(...a.o.map((p) => p[1])), Math.max(...a.o.map((p) => p[0])), Math.max(...a.o.map((p) => p[1]))] }));
  data.trees = data.trees.filter(([x, y]) => !lots.some(({ a, b }) => x > b[0] + 1 && x < b[2] - 1 && y > b[1] + 1 && y < b[3] - 1 && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([i, j]) => inPoly([x + i, y + j], a.o, a.hl))));
  for (const s of ISLANDS) { const o = ring(s), a = data.areas.find((q) => q.t === 'parking' && o.every((p) => inPoly(p, q.o))); if (a) (a.hl ||= []).push(o); }
  for (const [x, y, a] of BENCHES) data.props.push({ k: 'bench', x, y, a }); for (const [x, y] of POSTS) data.props.push({ k: 'bollard', x, y, a: 0 }); for (const [x, y] of LAMPS) data.props.push({ k: 'lamp', x, y, a: 0 });
  data.trees = data.trees.filter((t) => !FIRS.some((f) => Math.hypot(t[0] - f[0], t[1] - f[1]) < 3) && !LAMPS.some((f) => Math.hypot(t[0] - f[0], t[1] - f[1]) < 1.2)); for (const [x, y] of FIRS) data.trees.push([x, y, 1, 1]);
  // low shrubs in bark, in staggered rows, as the aerial shows them; the kinds are assumed
  for (const [x0, y0, x1, y1] of BEDS) { const long = y1 - y0 > x1 - x0, L = long ? y1 - y0 : x1 - x0, B = long ? x1 - x0 : y1 - y0, n = Math.max(1, Math.round(B / 1.15)), o = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; { const a = { t: 'track', n: '', o, hl: [], col: 0x4a3a2a, len: 5, lift: 0.05 }; data.areas.push(a); data.outdoors.push(a); } (data.mulch ||= []).push(o);
    for (let j = 0; j < n; j++) for (let s = 0.6 + j % 2 * 0.65; s < L - 0.4; s += 1.3) { const e = (j + 0.5) * B / n, x = x0 + (long ? e : s), y = y0 + (long ? s : e), r = hash1(x * 3 + y); if (r < 0.06 || data.trees.some((t) => Math.hypot(t[0] - x, t[1] - y) < 0.9) || MASTS.some((m) => Math.hypot(m[0] - x, m[1] - y) < 0.8)) continue; data.plants.push([r < 0.74 ? 'low' : r < 0.82 ? 'grass' : r < 0.92 ? 'coral' : 'sedum', x + (r - 0.5) * 0.2, y + (hash1(y * 5 + x) - 0.5) * 0.2, r * 6.28, r < 0.74 ? 0.7 + r * 0.3 : 0.55 + (r * 41 % 1) * 0.25, 1, -1, r]); } }
  const bark = (o) => { const a = { t: 'track', n: '', o, hl: [], col: 0x4a3a2a, len: 5, lift: 0.05 }; data.areas.push(a); data.outdoors.push(a); (data.mulch ||= []).push(o); }, low = (x, y) => { const r = hash1(x * 3 + y); if (!data.trees.some((t) => Math.hypot(t[0] - x, t[1] - y) < 0.8)) data.plants.push(['low', x, y, r * 6.28, 0.6 + r * 0.25, 1, -1, r]); };
  for (const [x0, y0, x1, y1, n] of STRIPS) { const L = Math.hypot(x1 - x0, y1 - y0), u = [(x1 - x0) / L, (y1 - y0) / L], P = (s, e) => [x0 + u[0] * s - u[1] * e, y0 + u[1] * s + u[0] * e]; bark([P(0, -0.7), P(L, -0.7), P(L, 0.7), P(0, 0.7)]); data.trees = data.trees.filter((t) => { const s = (t[0] - x0) * u[0] + (t[1] - y0) * u[1], e = (t[1] - y0) * u[0] - (t[0] - x0) * u[1]; return s < -1 || s > L + 1 || Math.abs(e) > 3; });
    for (let i = 0; i < n; i++) data.trees.push(Object.assign([...P(L * (i + 0.5) / n, 0), 0.3 + hash1(x0 + i) * 0.1, 0], { pit: true })); for (let s = 0.7; s < L - 0.4; s += 0.95) low(...P(s, (hash1(s * 7 + x0) - 0.5) * 0.5)); }
  for (const [x, y] of PITS) bark([[x - 0.75, y - 0.75], [x + 0.75, y - 0.75], [x + 0.75, y + 0.75], [x - 0.75, y + 0.75]]);
  for (const { o, rows } of FANS) { bark(o); for (const r of rows) for (let i = 0; i + 1 < r.length; i++) { const [a, b] = [r[i], r[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.7)); for (let k = 0; k < n; k++) low(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); } }
  for (const [x0, y0, x1, y1] of ROWS) { const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 2.1); for (let i = 0; i <= n; i++) data.props.push({ k: 'bollard', x: x0 + (x1 - x0) * i / n, y: y0 + (y1 - y0) * i / n, a: 0 }); }
}
