// Where planting goes. planBeds(data) walks every facade in the survey data and returns
//   beds   [{ o: ring, row: [[s, depth], ...], a, u, n, D(s), len, b }]   mulch beds, clear of doors, walks, paving and other buildings
//   plants [[type, x, y, turn, scale, stretch, tint, dy]]                 what stands in them
// It has no dependencies on the scene, so the grass mask can use the same rings (data.beds = planBeds(data).beds.map((b) => b.o)).
import { mulberry, inPoly, hash1 } from '../../geo.js';

const HARD = new Set(['plaza', 'paved', 'asphalt', 'parking', 'court', 'fountain', 'water', 'pitch', 'turf', 'track', 'playground', 'sand']);
const SKIP = new Set([16109833, 1185999646]);                               // Hesburgh Library has its own forecourt
const GQ = new Set(['Main Building', 'Basilica of the Sacred Heart']);      // measured on their models; the other God Quad halls carry b.gq at run time
const OPEN_AIR = /Stadium|Fire Station|Maintenance|Utilities|Batting|Hockey|Facilities Building/;
const SPORT = /Sports|Athletic|Arena|Tennis|Aquatic|Recreation|Laboratory|Engineering Research|Technology/;
const campusLike = (x, y) => x > -690 && x < 1070 && y > -1010 && y < 1030;
const DEEP = new Set([16460773, 16476186, 76245805]); // Walsh, Dillon, Law School: porches and steps drawn inside the outline
export const segD = (px, py, a, b) => { const ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * ex + (py - a[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(px - a[0] - ex * t, py - a[1] - ey * t); };

// ground-level wall lines of a building: the fitted wings where there are any, else the surveyed outline
export function facades(b, drawn = false) { // drawn: with the stretches of wall whose front is drawn by hand (b.cut), joined to their neighbours
  const raw = b.w && b.w.length ? b.w.filter((w) => w[4] <= 0).map((w) => [[w[0], w[1]], [w[2], w[3]], w[5]]) : b.o.map((p, i) => [p, b.o[(i + 1) % b.o.length], b.h]);
  const out = [];
  for (const [a, c, h] of raw) {
    const L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 0.3) continue; const u = [(c[0] - a[0]) / L, (c[1] - a[1]) / L];
    const p = out[out.length - 1];
    if (p && Math.hypot(p.c[0] - a[0], p.c[1] - a[1]) < 0.12 && p.u[0] * u[0] + p.u[1] * u[1] > 0.9995) { p.c = c; p.L = Math.hypot(c[0] - p.a[0], c[1] - p.a[1]); p.u = [(c[0] - p.a[0]) / p.L, (c[1] - p.a[1]) / p.L]; p.n = [p.u[1], -p.u[0]]; p.h = Math.min(p.h, h); continue; }
    out.push({ a, c, L, u, n: [u[1], -u[0]], h });
  }
  if (drawn && b.cut) {
    for (const w of b.cut) { const a = [w[0], w[1]], c = [w[2], w[3]], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 0.3) continue; const u = [(c[0] - a[0]) / L, (c[1] - a[1]) / L]; out.push({ a, c, L, u, n: [u[1], -u[0]], h: w[5] }); }
    for (let go = true; go;) { go = false; for (const p of out) { const i = out.findIndex((q) => q !== p && Math.hypot(p.c[0] - q.a[0], p.c[1] - q.a[1]) < 0.12 && p.u[0] * q.u[0] + p.u[1] * q.u[1] > 0.9995); if (i < 0) continue; const [q] = out.splice(i, 1); p.c = q.c; p.L = Math.hypot(p.c[0] - p.a[0], p.c[1] - p.a[1]); p.u = [(p.c[0] - p.a[0]) / p.L, (p.c[1] - p.a[1]) / p.L]; p.n = [p.u[1], -p.u[0]]; p.h = Math.min(p.h, q.h); go = true; break; } }
  }
  return out;
}

class Hash {
  constructor(s) { this.s = s; this.m = new Map(); }
  k(i, j) { return i * 100003 + j; }
  add(x0, y0, x1, y1, v) { const s = this.s; for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++) for (let j = Math.floor(y0 / s); j <= Math.floor(y1 / s); j++) { const k = this.k(i, j), l = this.m.get(k); if (l) l.push(v); else this.m.set(k, [v]); } }
  at(x, y) { return this.m.get(this.k(Math.floor(x / this.s), Math.floor(y / this.s))) || []; }
}
const box = (r) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of r) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; };

export function obstacles(data) {
  const walks = new Hash(10), polys = new Hash(12), doors = new Hash(10), ends = new Map(), K = (p) => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2);
  for (const r of data.roads) for (const p of [r.p[0], r.p[r.p.length - 1]]) ends.set(K(p), (ends.get(K(p)) || 0) + 1);
  const put = (a, b, w) => walks.add(Math.min(a[0], b[0]) - w - 1, Math.min(a[1], b[1]) - w - 1, Math.max(a[0], b[0]) + w + 1, Math.max(a[1], b[1]) + w + 1, [a, b, w]);
  for (const r of data.roads) {
    const n = r.p.length; for (let i = 0; i + 1 < n; i++) put(r.p[i], r.p[i + 1], r.w / 2);
    // a walk that simply stops leads to a door, listed or not: keep its line open up to the wall
    for (const [e, q] of [[r.p[0], r.p[1]], [r.p[n - 1], r.p[n - 2]]]) if (r.f && q && ends.get(K(e)) === 1) { const l = Math.hypot(e[0] - q[0], e[1] - q[1]) || 1; put(e, [e[0] + (e[0] - q[0]) / l * 4.5, e[1] + (e[1] - q[1]) / l * 4.5], r.w / 2 + 0.3); }
  }
  for (const a of data.areas) if (HARD.has(a.t)) { const q = box(a.o); polys.add(...q, [a, q]); }
  for (const b of data.buildings) if (b.bt !== 'roof' && b.a > 6) { const q = box(b.o); polys.add(...q, [b, q]); for (const o of b.way || []) { const r = box(o); polys.add(...r, [{ o, hl: [], t: 'way' }, r]); } } // way: porches, buttresses and the ways to their doors (signature/eastclear.js)
  for (const d of data.doors || []) doors.add(d[0] - 9, d[1] - 9, d[0] + 9, d[1] + 9, d);
  return { walks, polys, doors };
}

// ---------------- planting schemes ----------------
// Each scheme lays out one run: s along the wall from 0 to len, d out from the wall. put(type, s, d, scale, { stretch, tint, turn, jit })
const MUM = [1, 2, 3];                                                      // gold, white, deep bronze
const spaced = (len, step, m, fn) => { const n = Math.max(1, Math.round((len - 2 * m) / step)), g = (len - 2 * m) / n; for (let i = 0; i < n; i++) fn(m + g * (i + 0.5), i, n); };
// a row as it looks after some years: bushes of different sizes in groups that touch or grow into each other, a gap where one has died, none quite in line
const WIDE = { yew: 0.7, round: 0.6, dome: 0.58, viburnum: 0.65, hedge: 0.45, tip: 0.4, hydrangea: 0.5, euonymus: 0.6, grass: 0.35 };
export const HALF = { yew: 0.76, bigyew: 1.3, yewcone: 1.25, yewbroad: 1.5, round: 0.65, dome: 0.62, viburnum: 0.7, ball: 0.42 };
// a hedge's two ends; returns how far in from the end of the run its straight part starts
function hedgeEnds(type, len, d, rng, put) { if (len < 2.6) return 0.25; const e = 0.52; for (const s of [e, len - e]) put(type, s, d, 0.98 + 0.05 * rng(), { turn: rng() * 0.5 - 0.25 + (s > e ? Math.PI : 0) }); return e; }
function drift(len, rng, kinds, d, lo, hi, put) {
  let s = 0.15 + rng() * 0.4, left = 2 + (rng() * 4 | 0), t = kinds[(rng() * kinds.length) | 0], base = rng();
  while (true) {
    const k = lo + (hi - lo) * Math.min(1, 0.55 * base + 0.6 * rng()), long = 0.86 + rng() * 0.32, h = HALF[t] * k * long; if (s + 2 * h > len - 0.1) break;
    put(t, s + h, d + (rng() - 0.5) * 0.24 * HALF[t] - (1 - k) * 0.2, k, { long, turn: t === 'yew' ? (rng() - 0.5) * 0.24 : (rng() - 0.5) * 0.7 + (rng() < 0.5 ? Math.PI : 0) }); s += 2 * h - h * 0.3 * rng();
    if (--left < 1) { left = 1 + (rng() * 6 | 0); s += HALF[t] * (0.5 + rng() * 2.6); base = rng(); t = kinds[(rng() * kinds.length) | 0]; } else s += rng() < 0.3 ? rng() * 0.45 : 0;
  }
}
// the front of a bed in October: drifts of one kind after another, each three to nine plants, two deep where there is room, and bare bark between some of them
export const DRIFTS = [['aster', 0.5, [4, 6]], ['coral', 0.4, [9, 10]], ['sedum', 0.5, [7]], ['kale', 0.42, [6, 11]], ['mum', 0.55, [1, 3, 8]], ['pansy', 0.62, [0]], ['cover', 0.8, [0]], ['mum', 0.55, [1]]];
function edging(run, rng, put, s0 = 0.4, s1 = run.len - 0.4) {
  let s = s0, last = -1; while (s < s1) {
    let q; do q = (rng() * DRIFTS.length) | 0; while (q === last); last = q; const [t, step, tints] = DRIFTS[q], n = 3 + (rng() * 5 | 0), tint = tints[(rng() * tints.length) | 0], two = run.D(s) > 1.7 && rng() < 0.6;
    for (let i = 0; i < n && s < s1; i++, s += step * (0.92 + 0.16 * rng())) { const e = run.D(s) - 0.36; put(t, s, e + (rng() - 0.5) * 0.1, 0.86 + 0.28 * rng(), { tint }); if (two && i) put(t, s - step * 0.5, e - step * 0.85 + (rng() - 0.5) * 0.1, 0.9 + 0.28 * rng(), { tint }); }
    s += rng() < 0.45 ? 0.3 + rng() * 1.3 : 0.1;
  }
}
const SCHEMES = {
  shrubs({ len, D, put, rng }) { drift(len, rng, ['viburnum', 'viburnum', 'dome', 'round'], 0.84, 0.7, 1.12, put); if (D > 1.75) spaced(len, 1.1, 0.4, (s) => { if (rng() < 0.75) put(rng() < 0.6 ? 'hosta' : 'cover', s, 1.6, 0.85 + rng() * 0.3); }); },
  // yews, some clipped to loaves and some let go, with hostas between and in front (as along the walk to the Main Building)
  loaves({ len, D, put, rng, pick }) {
    drift(len, rng, pick < 0.45 ? ['yew'] : pick < 0.75 ? ['round', 'round', 'yew'] : ['dome', 'round', 'viburnum'], 0.86, 0.68, 1.16, put);
    if (D < 1.75) return; if (pick > 0.25 && pick < 0.7) return edging({ len, D: () => Math.min(D, 2.05) }, rng, put); spaced(len, 0.62, 0.45, (s, i) => { if (Math.floor(i / 5) % 2 || len < 7) put('hosta', s, Math.min(D - 0.42, 1.72) + (rng() - 0.5) * 0.14, 0.85 + rng() * 0.35); else put('cover', s, Math.min(D - 0.4, 1.7), 0.95); });
  },
  // one long hedge, low box balls or a mat of pachysandra in front
  hedge({ len, D, put, rng, pick }) {
    const e = hedgeEnds('tip', len, 0.72, rng, put), n = Math.max(1, Math.round((len - 2 * e) / 1.4)), g = (len - 2 * e) / n; for (let i = 0; i < n; i++) put('hedge', e + g * (i + 0.5), 0.72, 1, { long: g / 1.4, turn: i % 2 ? Math.PI : 0 });
    if (D < 1.75) return; if (pick < 0.3) drift(len, rng, ['ball'], 1.56, 0.62, 1.16, put); else if (pick < 0.75) edging({ len, D: () => D }, rng, put); else spaced(len, 0.8, 0.4, (s) => put('cover', s, 1.58 + (rng() - 0.5) * 0.1, 1.05));
  },
  // mixed border: burning bush, hydrangea, grasses and box in a repeating group
  mixed({ len, D, put, rng }) {
    const G = 7.6, n = Math.max(1, Math.round(len / G)), g = len / n;
    for (let k = 0; k < n; k++) {
      const o = k * g, q = g / G, m = k % 2 ? (s) => o + g - s * q : (s) => o + s * q;
      put('euonymus', m(1.05), 0.95, 0.95 + rng() * 0.18); if (q > 0.55) put('hydrangea', m(2.75), 0.95, 0.95 + rng() * 0.15); if (q > 0.8) put('hydrangea', m(3.95), 0.85, 0.85 + rng() * 0.15);
      if (q > 0.62) for (const [s, d] of [[5.1, 0.75], [5.95, 0.95], [6.8, 0.72]]) put('grass', m(s), d, 0.88 + rng() * 0.2);
      if (D > 1.7) { for (const s of [2.2, 3.0, 3.75, 4.35]) if (rng() < 0.85) put('ball', m(s + (rng() - 0.5) * 0.3), 1.58 + (rng() - 0.5) * 0.16, 0.6 + rng() * 0.45); for (const s of [4.95, 5.5, 6.05, 6.6, 7.15]) put('hosta', m(s), 1.66 + (rng() - 0.5) * 0.12, 0.8 + rng() * 0.3); for (const s of [0.35, 1.05]) put('cover', m(s), 1.7, 0.95); }
    }
  },
  // newer halls: a drift of feather reed grass behind a low clipped box hedge
  grasses({ len, D, put, rng }) {
    spaced(len, 0.92, 0.35, (s, i) => put('grass', s, 0.72 + (i % 2) * 0.16, 0.86 + rng() * 0.24));
    if (D < 1.6) return; const e = hedgeEnds('lowTip', len, 1.5, rng, put), n = Math.max(1, Math.round((len - 2 * e) / 1.4)), g = (len - 2 * e) / n; for (let i = 0; i < n; i++) put('low', e + g * (i + 0.5), 1.5, 1, { long: g / 1.4, turn: i % 2 ? Math.PI : 0 });
  },
  // the old halls of the South Quad: big dark yews grown round, taller than a person, a few paces apart, low green or a clipped loaf between them
  yews({ len, D, put, rng }) {
    if (D < 1.6) return drift(len, rng, ['round', 'yew'], 0.84, 0.72, 1.05, put);
    let s = 0.5 + 0.5 * rng(); while (s < len - 1.6) { const k = 1.45 + 0.6 * rng(), r = HALF.round * k; put('round', s + r, Math.max(1.02, r * 0.82), k, { long: 0.92 + 0.14 * rng() }); s += 2 * r + 0.25; const gap = 0.8 + 2.6 * rng(); if (s + gap > len - 0.4) break; if (gap > 2.1 && rng() < 0.6) put('yew', s + gap / 2, 0.9, 0.78 + 0.1 * rng(), { long: 1.1 }); else for (let q = 0.4; q < gap; q += 0.72) put('cover', s + q, D - 0.55 + 0.1 * rng(), 0.95); s += gap; }
  },
  // the halls of the nineties and after: a narrow strip of bark at the wall, small bushes far apart, some hostas
  spare({ len, D, put, rng }) { for (let s = 0.9 + rng(); s < len - 0.6; s += 1.9 + 2.6 * rng()) { put(['dome', 'viburnum', 'round'][(rng() * 3) | 0], s, 0.62, 0.5 + 0.26 * rng()); if (rng() < 0.55) for (let i = 0, n = 1 + (rng() * 3 | 0); i < n; i++) put('hosta', s + 0.75 + 0.55 * i, Math.min(D - 0.4, 0.75), 0.8 + 0.25 * rng()); } },
  // one low clipped hedge and nothing before it
  line({ len, put, rng }) { const e = hedgeEnds('lowTip', len, 0.8, rng, put), n = Math.max(1, Math.round((len - 2 * e) / 1.4)), g = (len - 2 * e) / n; for (let i = 0; i < n; i++) put('low', e + g * (i + 0.5), 0.8, 1.25, { long: g / 1.75, turn: i % 2 ? Math.PI : 0 }); },
  // a low even row under the windows of the ground floor
  foot({ len, D, put, rng }) { for (let s = 0.7; s < len - 0.5; s += 1.1 + 0.25 * rng()) put(rng() < 0.7 ? 'dome' : 'viburnum', s, 0.7, 0.56 + 0.14 * rng()); if (D > 1.4) for (let s = 0.6; s < len - 0.4; s += 0.95) if (rng() < 0.6) put('cover', s, D - 0.45, 0.9); },
};
const QUIET = new Set(['yews', 'spare', 'foot', 'line']), WANT = { mixed: 2.3, yews: 2.5, spare: 1.35, foot: 1.6, line: 1.5 }; // quiet: no flowers in school colours beside the doors
const LAWN = { 76245829: (n) => n[0] > 0.5 }; // Rockne Memorial: the lawn runs up to the arcade
const OWN = { 76245857: 'yews', 16476186: 'yews', 16460773: 'foot', 76245835: 'shrubs', 76245829: 'shrubs', 76245786: 'spare', 76245802: 'spare', 76245815: 'spare', 76245842: 'spare', 16217291: 'spare', // Alumni, Dillon; Walsh; South Dining, Rockne (assumed); McGlinn, Keough, Welsh Family, O'Neill, Duncan: after their pages (tour.nd.edu, residentiallife.nd.edu)
   152173977: 'shrubs', 152173956: 'shrubs', 152173981: 'shrubs' }; // Morrissey, Howard, Coleman-Morse: loose green bushes, as their pages show
Object.assign(OWN, { 152173979: 'shrubs', 16518932: 'foot', 152170417: 'foot', 16214779: 'spare' }); const SIDE = { 16214779: (n) => (n[1] < -0.9 ? 'line' : null) }; // Farley: loose shrubs of mixed height; Sorin, Breen-Phillips: low, the cellar windows free; Zahm: a low clipped hedge at the south end, the rest assumed
const schemeOf = (b) => { if (OWN[b.id]) return OWN[b.id]; const h = hash1(b.id | 0); if (b.bt === 'dormitory') return h < 0.4 ? 'loaves' : h < 0.66 ? 'hedge' : 'mixed'; return h < 0.24 ? 'loaves' : h < 0.48 ? 'hedge' : h < 0.74 ? 'mixed' : 'grasses'; };

export function plantRun(run, scheme, rng, put, ends = [false, false]) {
  const { len } = run, D = run.D(len / 2);
  // door ends get the show: mums and pansies in school colours, an upright yew to close the row
  let s0 = 0, s1 = len; const show = Math.min(2.5, len * 0.36);
  const end = (s, dir) => {
    const at = (t) => s + dir * t; if (QUIET.has(scheme)) { if (scheme !== 'yews') put('dome', at(0.8), 0.7, 0.78 + 0.12 * rng()); return; } const W = run.D(at(1.2)); const c = MUM[(rng() * 3) | 0], c2 = MUM[(c + (rng() < 0.5 ? 0 : 1)) % 3];
    put('cone', at(0.85), 0.72, 0.9 + rng() * 0.12);
    for (let i = 0; i < 4; i++) put('mum', at(1.62 + (i % 2) * 0.24 + (rng() - 0.5) * 0.05), 0.4 + i * 0.32, 0.92 + rng() * 0.2, { tint: c });
    if (W > 1.5) { for (let i = 0; i < 4; i++) put('mum', at(0.4 + i * 0.44 + (rng() - 0.5) * 0.06), 1.38, 0.86 + rng() * 0.2, { tint: i % 2 && c !== c2 ? c2 : c }); if (W > 1.75) for (let i = 0; i < 3; i++) put('pansy', at(0.45 + i * 0.6), 1.72, 1); }
  };
  const quiet = scheme === 'yews' ? 0.2 : 1.4; if (ends[0] && len > 3) { end(0, 1); s0 = QUIET.has(scheme) ? quiet : show; } if (ends[1] && len > 6) { end(len, -1); s1 = len - (QUIET.has(scheme) ? quiet : show); }
  const L = s1 - s0; if (L < 1.4) return;
  if (L < 3.2 && scheme !== 'hedge' && !QUIET.has(scheme)) { put('yew', s0 + L / 2, 0.86, Math.min(1, L / 1.9)); return; }
  SCHEMES[scheme]({ len: L, D, rng, pick: rng(), put: (t, s, d, k, o) => { if (d < run.D(s0 + s) - 0.12) put(t, s0 + s, d, k, o); } });
}

// halls: runs measured on the hall models. quad: the plants the quad has already. paved(x, y): distance to the nearest walk as drawn
export function planBeds(data, { halls = [], quad = [], paved = null } = {}) {
  const { walks, polys, doors } = obstacles(data), taken = new Hash(4), beds = [], plants = [], solid = [];
  const free = (x, y, b, pad, skip) => { // skip: the building whose own outline does not count, for it often lies half a metre before the wall the lidar found
    for (const [p, q, w] of walks.at(x, y)) if (segD(x, y, p, q) < w + 0.22 + pad) return false;
    for (const [o, q] of polys.at(x, y)) if (o !== skip && x > q[0] && x < q[2] && y > q[1] && y < q[3] && inPoly([x, y], o.o, o.t || o === b ? o.hl : [])) return false;
    for (const r of taken.at(x, y)) if (Math.hypot(r[0] - x, r[1] - y) < 0.55) return false;
    return true;
  };
  const own = new Hash(3); for (const q of quad) own.add(q[1] - 1.5, q[2] - 1.5, q[1] + 1.5, q[2] + 1.5, q);
  const trunk = new Hash(3); for (const t of data.trees || []) trunk.add(t[0] - 1.2, t[1] - 1.2, t[0] + 1.2, t[1] + 1.2, t);
  // one bed: its outline from the free depth every half metre, then what grows in it
  function lay(b, a0, f, len, dep, ends, scheme, rng) {
    const raw = dep.map((_, k) => Math.min(...dep.slice(Math.max(0, k - 1), k + 2)));
    const sm = raw.map((_, k) => { let a = 0, w = 0; for (let q = -2; q <= 2; q++) { const e = raw[Math.min(raw.length - 1, Math.max(0, k + q))]; a += e; w++; } return Math.min(a / w, raw[k]); }), ph = rng() * 6.28;
    const D = (s) => { const t = Math.max(0, Math.min(sm.length - 1.001, (s - 0.1) / 0.5)), k = t | 0, v = sm[k] + ((sm[k + 1] ?? sm[k]) - sm[k]) * (t - k), e = Math.min(1, Math.min(s, len - s) / 1.1); return Math.max(0.3, (v - 0.19 + 0.12 * Math.sin(s * 0.62 + ph) + 0.045 * Math.sin(s * 1.9 + ph * 3) + 0.025 * Math.sin(s * 4.3 + ph * 5)) * (0.3 + 0.7 * Math.sqrt(Math.max(0, 1 - (1 - e) ** 2)))); };
    const run = { a: a0, u: f.u, n: f.n, len, D, b, h: f.h }, P = (s, d) => [run.a[0] + f.u[0] * s + f.n[0] * d, run.a[1] + f.u[1] * s + f.n[1] * d];
    const front = []; for (let k = 0, m = Math.max(2, Math.round(len / 1)); k <= m; k++) front.push(P(len * k / m, D(len * k / m)));
    run.o = [P(0, 0.02), ...front, P(len, 0.02)]; beds.push(run);
    for (let s = 0.2; s < len; s += 0.45) for (let d = 0.2; d < D(s); d += 0.45) { const p = P(s, d); taken.add(p[0] - 0.55, p[1] - 0.55, p[0] + 0.55, p[1] + 0.55, p); }
    const base = Math.atan2(f.u[1], f.u[0]);
    const put = (t, s, d, k, o = {}) => {
      if (s < 0.05 || s > len - 0.05) return; if (d > D(s) - 0.1) { if (HALF[t] ? d > D(s) + 0.05 : true) return; } const p = P(s, d); for (const q of trunk.at(p[0], p[1])) if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.7) return;
      for (const q of own.at(p[0], p[1])) if (Math.hypot(q[1] - p[0], q[2] - p[1]) < (HALF[q[0]] || 0.35) * q[4] + (WIDE[t] || 0.25) * k) return;
      plants.push([t, p[0], p[1], base + (o.turn ?? (t === 'hedge' || t === 'low' || t === 'pansy' || t === 'cover' ? (rng() < 0.5 ? Math.PI : 0) : rng() * 6.283)), k, o.long || 1, o.tint ?? -1, rng()]);
      if (t === 'hedge' && k > 0.8) { const hw = 0.72 * (o.long || 1); solid.push([P(s - hw, 0), P(s + hw, 0), P(s + hw, d + 0.36), P(s - hw, d + 0.36)]); } else if (HALF[t] > 0.5) { const hw = HALF[t] * k * 0.75; solid.push([P(s - hw, 0), P(s + hw, 0), P(s + hw, d + 0.45 * k), P(s - hw, d + 0.45 * k)]); }
    };
    let there = false; for (let s = 0.3; s < len && !there; s += 0.6) for (const d of [0.5, 1.2]) if (own.at(...P(s, d)).some((q) => Math.hypot(q[1] - P(s, d)[0], q[2] - P(s, d)[1]) < 0.7)) there = true;
    if (there) edging(run, rng, put); else plantRun(run, scheme, rng, put, ends);
  }
  // the halls round the God Quad: measured beforehand from the models themselves (tools/planting/halls.mjs)
  for (const r of halls) {
    const b = data.buildings.find((q) => q.id === r.b); if (!b) continue; const rng = mulberry((r.a[0] * 100 | 0) * 7 + (r.a[1] * 100 | 0)), at = (s, d) => [r.a[0] + r.u[0] * s + r.n[0] * d, r.a[1] + r.u[1] * s + r.n[1] * d];
    const clear = (x, y) => (!paved || paved(x, y) > 0.3) && !walks.at(x, y).some(([p, q, w]) => segD(x, y, p, q) < w + 0.25) && !doors.at(x, y).some((e) => Math.hypot(e[0] - x, e[1] - y) < 2.3), m = r.dep.length;
    const dep = r.dep.map((v, k) => { let d = 0.2; while (d < v + 0.1 && clear(...at(k * 0.5, d)) && clear(...at(k * 0.5 + 0.5, d))) d += 0.1; return Math.min(v, d - 0.1); });
    for (let i = 0; i < m;) { if (dep[i] < 0.95) { i++; continue; } let j = i; while (j + 1 < m && dep[j + 1] >= 0.95) j++; if (j - i > 5) lay(b, at(i * 0.5, 0), r, (j - i + 1) * 0.5, dep.slice(i, j + 1), [i ? true : r.end[0], j < m - 1 ? true : r.end[1]], schemeOf(b) === 'grasses' ? 'loaves' : schemeOf(b), rng); i = j + 1; }
  }
  for (const b of data.buildings) {
    if (b.part || ((b.gq || b.baked) && !b.hand) || SKIP.has(b.id) || GQ.has(b.n) || b.k !== 0 || b.bt === 'roof' || b.a < 250 || !campusLike(b.c[0], b.c[1]) || OPEN_AIR.test(b.n)) continue;
    const rng = mulberry(b.id | 0), share = SPORT.test(b.n) ? 0.3 : b.n ? 0.74 : 0.5;
    for (const f of facades(b, true)) {
      if (b.bare?.some((r) => inPoly([(f.a[0] + f.c[0]) / 2 + f.n[0], (f.a[1] + f.c[1]) / 2 + f.n[1]], r))) continue; // porches and drives
      if (f.L < 3.2 || LAWN[b.id]?.(f.n)) continue; const scheme = SIDE[b.id]?.(f.n) || schemeOf(b);
      const at = (s, d) => [f.a[0] + f.u[0] * s + f.n[0] * d, f.a[1] + f.u[1] * s + f.n[1] * d], want = WANT[scheme] || 2.1, ST = 0.5, N = Math.floor((f.L - 0.5) / ST), dep = new Float32Array(N + 1), door = new Uint8Array(N + 1);
      for (let i = 0; i <= N; i++) {
        const s = 0.25 + i * ST; let d = 0.25; const q = at(s, 1);
        const blocked = doors.at(q[0], q[1]).some((e) => { const ex = q[0] - e[0], ey = q[1] - e[1], along = Math.abs(ex * -e[3] + ey * e[2]), out = ex * e[2] + ey * e[3]; return out > -3 && along < 2.5; });
        if (blocked) { door[i] = 1; continue; }
        while (d <= want + 0.3 && free(...at(s, d), d < 0.6 ? null : b, 0, d < 0.8 && !DEEP.has(b.id) ? b : null)) d += 0.3; dep[i] = Math.min(want, d - 0.4);
        if (dep[i] < 0.95) dep[i] = 0;
      }
      for (let i = 0; i <= N;) {
        if (!dep[i]) { i++; continue; } let j = i; while (j + 1 <= N && dep[j + 1]) j++;
        const st = 0.25 + i * ST - 0.1, len = (j - i) * ST + 0.2;
        const nearDoor = (k) => { for (let q = 1; q <= 6; q++) if (door[k * q + (k < 0 ? i : j)]) return true; return false; }, ends = [nearDoor(-1), nearDoor(1)];
        // lawn runs up to the wall in places, on the sports buildings mostly; entrances and the long sides of halls with a name are always planted (assumed where no picture shows the side)
        const dice = ends[0] || ends[1] || rng() < share; if (len > 2 && (dice || (len > 8 && b.n && !SPORT.test(b.n)))) lay(b, at(st, 0), f, len, Array.from(dep.subarray(i, j + 1)), ends, scheme, rng);
        i = j + 1;
      }
    }
  }
  return { beds, plants, solid };
}
