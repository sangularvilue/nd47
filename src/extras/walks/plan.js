// Plan geometry of the walks: turns the centre lines in data/campus.json into slabs that never overlap. No three.js here, so tools/walks/check.mjs can test it.
//   chains   ways joined end to end wherever one walk plainly runs on into the next, so joints keep their rhythm
//   pieces   convex polygons, each owned by one walk; where walks meet the more important one runs through and the others stop at its edge
//   edges    the stretches of outline that border on turf
//   corners  radiused fillers where two walks meet at an angle, and the trodden spots beside them
export const KIND = { concrete: 0, brick: 1, asphalt: 2, gravel: 3, iron: 4 };
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), key = (p) => Math.round(p[0] * 10) + ',' + Math.round(p[1] * 10);
export const rnd = (n) => { let h = Math.imul(n | 0, 374761393); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ---------- convex polygons ----------
// part of P where a x + b y <= c
export function half(P, a, b, c) {
  const out = []; for (let i = 0, n = P.length; i < n; i++) { const p = P[i], q = P[(i + 1) % n], d = a * p[0] + b * p[1] - c, e = a * q[0] + b * q[1] - c; if (d <= 0) out.push(p); if ((d < 0 && e > 0) || (d > 0 && e < 0)) { const t = d / (d - e); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return out;
}
export function areaOf(P) { let s = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) s += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return s / 2; }
export const boxOf = (P) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of P) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; } return [a, b, c, d]; };
const apart = (A, B) => A[0] >= B[2] || B[0] >= A[2] || A[1] >= B[3] || B[1] >= A[3];
// P minus the convex, counter-clockwise Q
export function minus(P, Q) {
  const out = []; let rest = P;
  for (let i = 0, n = Q.length; i < n; i++) { const p = Q[i], q = Q[(i + 1) % n], a = q[1] - p[1], b = p[0] - q[0], L = Math.hypot(a, b); if (L < 1e-9) continue; const A = a / L, B = b / L, c = A * p[0] + B * p[1]; const o = half(rest, -A, -B, -c); rest = half(rest, A, B, c); if (o.length > 2 && areaOf(o) > 1e-5) out.push(o); if (rest.length < 3 || areaOf(rest) < 1e-5) return out.length === 1 && areaOf(P) - areaOf(out[0]) < 1e-5 ? [P] : out; }
  return out;
}
const inside = (q, p) => q.every((a, i) => { const b = q[(i + 1) % q.length]; return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0; });
export class Grid { // convex cells by place
  constructor(s = 8) { this.s = s; this.m = new Map(); }
  add(o) { const b = o.box, s = this.s; for (let i = Math.floor(b[0] / s); i <= Math.floor(b[2] / s); i++) for (let j = Math.floor(b[1] / s); j <= Math.floor(b[3] / s); j++) { const k = i * 4099 + j; const l = this.m.get(k); if (l) l.push(o); else this.m.set(k, [o]); } }
  near(b) { const out = new Set(), s = this.s; for (let i = Math.floor(b[0] / s); i <= Math.floor(b[2] / s); i++) for (let j = Math.floor(b[1] / s); j <= Math.floor(b[3] / s); j++) for (const o of this.m.get(i * 4099 + j) || []) if (!apart(o.box, b)) out.add(o); return out; }
}

// ---------- chains ----------
export function chains(data, tags = {}) {
  const ways = [], ends = new Map(), through = new Map();
  for (const r of data.roads) {
    if (!r.f || r.p.length < 2) continue; const a = r.p[0], b = r.p.at(-1), g = tags[a + ',' + b] || {};
    if (r.t === 'path' && g.s == null) continue; // trodden trails belong to the ground
    if (g.s === 3) continue; // boardwalks
    const p = r.p.filter((q, i) => !i || len(q, r.p[i - 1]) > 0.02); if (p.length < 2) continue;
    ways.push({ p, w: r.w, kind: g.s === 1 ? KIND.asphalt : g.s === 2 ? KIND.gravel : KIND.concrete, gq: !!r.gq, steps: r.t === 'steps', x: !!g.x, trail: r.t === 'path' });
  }
  ways.forEach((w, i) => [0, 1].forEach((e) => { const p = e ? w.p.at(-1) : w.p[0], q = e ? w.p.at(-2) : w.p[1], L = len(p, q), k = key(p); (ends.get(k) || ends.set(k, []).get(k)).push({ i, e, d: [(q[0] - p[0]) / L, (q[1] - p[1]) / L] }); }));
  const link = new Map(); // way end -> way end
  for (const l of ends.values()) {
    const c = []; for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) { const A = ways[l[a].i], B = ways[l[b].i]; if (A === B || A.kind !== B.kind || A.gq !== B.gq || A.steps || B.steps || Math.abs(A.w - B.w) > 0.01) continue; const s = -(l[a].d[0] * l[b].d[0] + l[a].d[1] * l[b].d[1]); if (s > 0.8) c.push([s, a, b]); }
    c.sort((p, q) => q[0] - p[0]); const used = new Set(); for (const [, a, b] of c) { if (used.has(a) || used.has(b)) continue; used.add(a); used.add(b); link.set(l[a].i + '/' + l[a].e, l[b]); link.set(l[b].i + '/' + l[b].e, l[a]); }
  }
  const seen = new Set(), out = [];
  const walk = (i, e) => { // start at end e of way i and run on
    const p = [], x = []; let w = ways[i], from = e;
    for (;;) { if (seen.has(i)) break; seen.add(i); const q = from ? w.p.slice().reverse() : w.p; const s0 = p.length; p.push(...(p.length ? q.slice(1) : q)); if (w.x) x.push([Math.max(0, s0 - 1), p.length - 1]); const n = link.get(i + '/' + (1 - from)); if (!n) break; i = n.i; from = n.e; if (seen.has(i)) break; w = ways[i]; }
    return { p, x };
  };
  const push = (i, e) => { const w = ways[i], { p } = walk(i, e); if (p.length > 1) out.push({ p, w: w.w, kind: w.kind, gq: w.gq, steps: w.steps, trail: w.trail }); };
  for (let i = 0; i < ways.length; i++) for (const e of [0, 1]) if (!seen.has(i) && !link.has(i + '/' + e)) push(i, e);
  for (let i = 0; i < ways.length; i++) if (!seen.has(i)) push(i, 0);
  // sharp turns end a run of slabs
  const cut = []; for (const c of out) { let s = 0; for (let i = 1; i + 1 < c.p.length; i++) { const a = c.p[i - 1], b = c.p[i], d = c.p[i + 1], q = ((b[0] - a[0]) * (d[0] - b[0]) + (b[1] - a[1]) * (d[1] - b[1])) / (len(a, b) * len(b, d) || 1); if (q < 0.7) { cut.push({ ...c, p: c.p.slice(s, i + 1) }); s = i; } } cut.push({ ...c, p: c.p.slice(s) }); }
  for (const c of cut) c.L = c.p.reduce((s, q, i) => s + (i ? len(q, c.p[i - 1]) : 0), 0);
  cut.sort((a, b) => (a.kind === 0 ? 0 : 1) - (b.kind === 0 ? 0 : 1) || b.w - a.w || b.L - a.L); cut.forEach((c, i) => { c.rank = i; c.id = i; });
  return cut;
}
function simplify(p, tol) { const keep = new Uint8Array(p.length), st = [[0, p.length - 1]]; keep[0] = keep[p.length - 1] = 1; while (st.length) { const [a, b] = st.pop(); let m = tol, k = -1; const L = len(p[a], p[b]); for (let i = a + 1; i < b; i++) { const d = L < 0.1 ? len(p[i], p[a]) : Math.abs((p[i][0] - p[a][0]) * (p[b][1] - p[a][1]) - (p[i][1] - p[a][1]) * (p[b][0] - p[a][0])) / L; if (d > m) { m = d; k = i; } } if (k > 0) { keep[k] = 1; st.push([a, k], [k, b]); } } return p.filter((_, i) => keep[i]); }

// Cells of one walk between mitre lines. The run of each cell is measured between its two mitres, so joints fan round a bend as a crew would set them.
export function ribbon(c, node) {
  const hw = c.w / 2, loop = len(c.p[0], c.p.at(-1)) < 0.1; let p = simplify(c.p, 0.04);
  const ext = (a, b) => { const L = len(a, b) || 1, e = hw * 0.92; return [b[0] + (b[0] - a[0]) / L * e, b[1] + (b[1] - a[1]) / L * e]; };
  if (len(p[0], p.at(-1)) > 0.1) { if (node(c, c.p[0])) p = [ext(p[1], p[0]), ...p.slice(1)]; if (node(c, c.p.at(-1))) p = [...p.slice(0, -1), ext(p.at(-2), p.at(-1))]; }
  const build = () => {
    const n = p.length, m = p.map((q, i) => { const a = p[i ? i - 1 : loop ? n - 2 : 0], b = p[i ? i : loop ? n - 1 : 1], d = p[i + 1 < n ? i : loop ? 0 : n - 2], e = p[i + 1 < n ? i + 1 : loop ? 1 : n - 1], u = [(b[0] - a[0]) / (len(a, b) || 1), (b[1] - a[1]) / (len(a, b) || 1)], v = [(e[0] - d[0]) / (len(d, e) || 1), (e[1] - d[1]) / (len(d, e) || 1)], x = -(u[1] + v[1]), y = u[0] + v[0], l = Math.hypot(x, y) || 1, k = Math.max(0.5, (-x * u[1] + y * u[0]) / l); return [x / l / k, y / l / k]; });
    return m;
  };
  let m = build();
  for (let guard = 0; guard < 400; guard++) { // bends tighter than the walk is wide would fold a cell over: drop the point
    let bad = -1; for (let i = 0; i + 1 < p.length; i++) { const u = [(p[i + 1][0] - p[i][0]), (p[i + 1][1] - p[i][1])], L = Math.hypot(...u) || 1, a = (m[i][0] * u[0] + m[i][1] * u[1]) / L * hw, b = (m[i + 1][0] * u[0] + m[i + 1][1] * u[1]) / L * hw; if (L - Math.abs(b - a) < 0.12) { bad = i; break; } }
    if (bad < 0 || p.length < (loop ? 5 : 3)) break; const i = bad === 0 ? 1 : bad + 1 >= p.length - 1 ? bad : bad + 1; p.splice(i, 1); m = build();
  }
  const cells = []; let s = 0;
  for (let i = 0; i + 1 < p.length; i++) {
    const a = p[i], b = p[i + 1], L = len(a, b); if (L < 0.02) continue; const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], A = m[i], B = m[i + 1], at = (q, z, t) => [q[0] + z[0] * t, q[1] + z[1] * t];
    // outward normals of the two mitre lines, for measuring the run
    const na = [A[1], -A[0]], nb = [B[1], -B[0]], la = Math.hypot(...na), lb = Math.hypot(...nb); const s0 = s;
    // share of the way from one mitre to the other; the lines of equal run all pass through the point where the mitres meet, and sawn(e) is the one at run e
    const run = (x, y) => { const da = ((x - a[0]) * na[0] + (y - a[1]) * na[1]) / la, db = ((b[0] - x) * nb[0] + (b[1] - y) * nb[1]) / lb; return s0 + L * (da + db > 1e-6 ? Math.max(-3, Math.min(4, da / (da + db))) : 0.5); };
    const sawn = (e) => { const f = (e - s0) / L, x = (1 - f) * na[0] / la + f * nb[0] / lb, y = (1 - f) * na[1] / la + f * nb[1] / lb, l = Math.hypot(x, y) || 1; return [x / l, y / l, ((1 - f) * (a[0] * na[0] + a[1] * na[1]) / la + f * (b[0] * nb[0] + b[1] * nb[1]) / lb) / l]; };
    const cell = { c, i, d, a, b, A, B, s: s0, L, run, sawn, off: (x, y) => (x - a[0]) * -d[1] + (y - a[1]) * d[0], q: [at(a, A, -hw), at(b, B, -hw), at(b, B, hw), at(a, A, hw)] };
    cell.box = boxOf(cell.q); cells.push(cell); s += L;
  }
  return cells;
}

// ---------- the whole plan ----------
// opt.keep(x, y) -> false drops anything there (rooms, roads); opt.fillet turns corner radii on
export function plan(data, tags, opt = {}) {
  const list = opt.chains || chains(data, tags), nodes = new Map(), grid = new Grid(), keep = opt.keep || (() => true);
  for (const c of list) c.p.forEach((p, i) => { const k = key(p), n = nodes.get(k) || nodes.set(k, { p, arms: [], thru: 0, ch: new Set() }).get(k); n.ch.add(c); if (i && i + 1 < c.p.length) n.thru++; if (i) n.arms.push(arm(c, dir(p, c.p, i, -1))); if (i + 1 < c.p.length) n.arms.push(arm(c, dir(p, c.p, i, 1))); });
  // a walk that stops at a node nobody passes through reaches on by half its width and closes the corner
  const open = (c, p) => { const n = nodes.get(key(p)); return !n || !n.thru; };
  const cells = []; for (const c of list) { c.cells = c.steps ? [] : ribbon(c, open); for (const q of c.cells) { cells.push(q); grid.add(q); } }
  const beats = (o, q) => (o.c === q.c ? o.i < q.i && q.i - o.i > 1 && !(o.i === 0 && q.i === q.c.cells.length - 1 && len(q.c.p[0], q.c.p.at(-1)) < 0.1) : o.c.rank < q.c.rank);
  const pieces = [];
  for (const q of cells) { let f = [q.q]; for (const o of grid.near(q.box)) { if (o === q || !beats(o, q)) continue; f = f.flatMap((P) => minus(P, o.q)); if (!f.length) break; } for (const P of f) if (areaOf(P) > 0.002) pieces.push({ P, cell: q }); }
  const edges = [], corners = [], seams = [];
  if (opt.fillet !== false) for (const n of nodes.values()) {
    const arms = n.arms.filter((a) => !a.c.steps && !a.c.gq && a.c.kind !== KIND.gravel); if (arms.length < 2 || arms.length !== n.arms.length) continue;
    arms.forEach((a) => { a.t = Math.atan2(a.d[1], a.d[0]); }); arms.sort((a, b) => a.t - b.t);
    for (let i = 0; i < arms.length; i++) {
      const a = arms[i], b = arms[(i + 1) % arms.length]; let g = b.t - a.t; if (g <= 0) g += 2 * Math.PI; if (g < 0.5 || g > 2.6 || a.free < 1.5 || b.free < 1.5) continue;
      const ha = a.c.w / 2, hb = b.c.w / 2, sg = Math.sin(g), ka = (hb + ha * Math.cos(g)) / sg, kb = (ha + hb * Math.cos(g)) / sg; // run along each arm to the corner
      const C = [n.p[0] + a.d[0] * ka - a.d[1] * ha, n.p[1] + a.d[1] * ka + a.d[0] * ha], h = rnd(Math.round(C[0] * 10) * 31 + Math.round(C[1] * 10)), R = (0.8 + 1.3 * h) * Math.min(1, (ha + hb) / 2.6), T = Math.min(R / Math.tan(g / 2), 2.4, a.free - ka - 0.2, b.free - kb - 0.2), r = T * Math.tan(g / 2); if (T < 0.25) continue;
      const pa = [C[0] + a.d[0] * T, C[1] + a.d[1] * T], pb = [C[0] + b.d[0] * T, C[1] + b.d[1] * T], O = [pa[0] - a.d[1] * r, pa[1] + a.d[0] * r], t0 = Math.atan2(pa[1] - O[1], pa[0] - O[0]); let t1 = Math.atan2(pb[1] - O[1], pb[0] - O[0]); while (t1 > t0 + 0) t1 -= 2 * Math.PI; const m = Math.max(3, Math.ceil((t0 - t1) * r / 0.18)), arc = [];
      for (let k = 0; k <= m; k++) { const t = t0 + (t1 - t0) * k / m; arc.push([O[0] + Math.cos(t) * r, O[1] + Math.sin(t) * r]); }
      const own = a.c.rank > b.c.rank ? a : b; let best = null, bd = 1e9; const mid = arc[m >> 1]; for (const q of own.c.cells) { const s = Math.max(0, Math.min(q.L, (mid[0] - q.a[0]) * q.d[0] + (mid[1] - q.a[1]) * q.d[1])), d = Math.hypot(mid[0] - q.a[0] - q.d[0] * s, mid[1] - q.a[1] - q.d[1] * s); if (d < bd) { bd = d; best = q; } } if (!best) continue;
      const L = Math.hypot(mid[0] - C[0], mid[1] - C[1]) || 1; corners.push({ C, arc, ring: [C, ...arc], cell: best, r, out: [(mid[0] - C[0]) / L, (mid[1] - C[1]) / L], mid, h });
    }
  }
  const cg = new Grid(); // fillers give way to every slab and to each other
  corners.forEach((k, id) => { k.tri = []; for (let i = 0; i + 1 < k.arc.length; i++) { let T = [k.C, k.arc[i], k.arc[i + 1]]; if (areaOf(T) < 0) T = [T[0], T[2], T[1]]; if (areaOf(T) < 1e-5) continue; const o = { q: T, box: boxOf(T), id }; let f = [T]; for (const q of grid.near(o.box)) f = f.flatMap((P) => minus(P, q.q)); for (const q of cg.near(o.box)) if (q.id !== id) f = f.flatMap((P) => minus(P, q.q)); for (const P of f) if (areaOf(P) > 0.001) pieces.push({ P, cell: k.cell, corner: true }); k.tri.push(o); } for (const o of k.tri) cg.add(o); });
  // outline: what is left of each side once other slabs are taken away
  const strip = (a, b, n, cell, self) => {
    const L = len(a, b), x = (b[0] - a[0]) / L, y = (b[1] - a[1]) / L; if (L < 0.03) return; let iv = [[0, L]]; const cutBy = (Q) => { let lo = 0, hi = L; for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[(i + 1) % Q.length], A = q[1] - p[1], B = p[0] - q[0], l = Math.hypot(A, B); if (l < 1e-9) continue; const d0 = (A * (a[0] - p[0]) + B * (a[1] - p[1])) / l + 0.004, dv = (A * x + B * y) / l; if (Math.abs(dv) < 1e-9) { if (d0 > 0) return; } else if (dv > 0) hi = Math.min(hi, -d0 / dv); else lo = Math.max(lo, -d0 / dv); } if (hi - lo < 1e-3) return; iv = iv.flatMap(([p, q]) => (hi <= p || lo >= q ? [[p, q]] : [[p, lo], [hi, q]].filter((v) => v[1] - v[0] > 0.02))); };
    const box = boxOf([a, b]).map((v, i) => v + (i < 2 ? -0.1 : 0.1)), rim = grid.near(box), fill = cg.near(box); for (const o of rim) if (o !== cell) cutBy(o.q); for (const o of fill) if (o.id !== self) cutBy(o.q);
    if (self == null) { // where another slab butts against this one: a joint along the line, unless a third runs over it
      const free = iv; iv = [[0, L]]; for (const o of rim) if (o.c !== cell.c && o.c.rank < cell.c.rank) cutBy(o.q); let cut = iv; for (const [p, q] of free) cut = cut.flatMap(([u, v]) => (q <= u || p >= v ? [[u, v]] : [[u, p], [q, v]].filter((k) => k[1] - k[0] > 0.02)));
      for (const [p, q] of cut) { const P = [a[0] + x * p, a[1] + y * p], Q = [a[0] + x * q, a[1] + y * q], M = [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2]; if (![...rim].some((o) => o.c === cell.c && o !== cell && inside(o.q, M)) && keep(M[0], M[1])) seams.push({ a: P, b: Q, cell }); } iv = free;
    }
    for (const [p, q] of iv) { const k = Math.max(1, Math.ceil((q - p) / 1.6)); for (let i = 0; i < k; i++) { const s = p + (q - p) * i / k, e = p + (q - p) * (i + 1) / k, P = [a[0] + x * s, a[1] + y * s], Q = [a[0] + x * e, a[1] + y * e], M = [(P[0] + Q[0]) / 2 + n[0] * 0.06, (P[1] + Q[1]) / 2 + n[1] * 0.06]; if (keep(M[0], M[1])) edges.push({ a: P, b: Q, n, cell }); } }
  };
  for (const q of cells) { if (q.c.gq) continue; const [a, b, c, d] = q.q, n = [-q.d[1], q.d[0]]; strip(b, a, [-n[0], -n[1]], q); strip(d, c, n, q); if (q.i === 0 || q === q.c.cells[0]) if (open(q.c, q.c.p[0])) strip(a, d, [-q.d[0], -q.d[1]], q); if (q === q.c.cells.at(-1) && open(q.c, q.c.p.at(-1))) strip(c, b, q.d, q); }
  corners.forEach((k, id) => { for (let i = 0; i + 1 < k.arc.length; i++) { const a = k.arc[i], b = k.arc[i + 1], L = len(a, b) || 1, n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], s = n[0] * k.out[0] + n[1] * k.out[1] < 0 ? -1 : 1; strip(s > 0 ? b : a, s > 0 ? a : b, [n[0] * s, n[1] * s], k.cell, id); } });
  return { chains: list, cells, pieces, edges, seams, corners, nodes, grid, cg };
  function arm(c, d) { return { c, d, free: d.f }; }
  function dir(p, P, i, s) { let j = i + s, d = 0; while (j + s >= 0 && j + s < P.length && len(p, P[j]) < 1) j += s; const L = len(p, P[j]) || 1; let k = i, f = 0; while (k + s >= 0 && k + s < P.length) { const q = P[k + s], a = P[k], l = len(a, q) || 1; if (k !== i && ((q[0] - a[0]) * (P[j][0] - p[0]) + (q[1] - a[1]) * (P[j][1] - p[1])) / l / L < 0.97) break; f += l; k += s; if (f > 5) break; } return Object.assign([(P[j][0] - p[0]) / L, (P[j][1] - p[1]) / L], { f }); }
}

// Cut a convex piece along the terrain's own triangles (2 m grid, one diagonal), so its surface can follow the ground exactly.
export function drape(P, T, emit) {
  const [x0, y0, x1, y1] = boxOf(P), g = T.cs, X = T.x0 + g / 2, Y = T.y0 + g / 2;
  for (let i = Math.floor((x0 - X) / g); i <= Math.floor((x1 - X - 1e-9) / g); i++) {
    const col = half(half(P, -1, 0, -(X + i * g)), 1, 0, X + (i + 1) * g); if (col.length < 3) continue; const [, a, , b] = boxOf(col);
    for (let j = Math.floor((a - Y) / g); j <= Math.floor((b - Y - 1e-9) / g); j++) {
      const c = half(half(col, 0, -1, -(Y + j * g)), 0, 1, Y + (j + 1) * g); if (c.length < 3) continue; const k = X + i * g + Y + j * g + g;
      for (const t of [half(c, 1, 1, k), half(c, -1, -1, -k)]) if (t.length > 2 && areaOf(t) > 2e-5) emit(t);
    }
  }
}

// How far panel j of a walk stands off its nominal height at (s, t) [m]. Neighbours share the lie of the joint between them, so a step has one height
// along the whole joint: a millimetre or three as a rule, one or two centimetres at one joint in thirty.
const jointStep = (id, j) => { const k = id * 131 + j * 17, h = rnd(k + 3), v = h > 0.967 ? 0.011 + 0.009 * rnd(k + 7) : 0.0008 + 0.0050 * h * h; return rnd(k + 5) < 0.5 ? -v : v; };
export function panelRise(id, j, s, t, sp) {
  const lie = (i) => { const k = id * 131 + i * 17; return (rnd(k) - 0.5) * 0.006 + Math.max(-2, Math.min(2, t)) * (rnd(k + 9) - 0.5) * 0.004; }, u = Math.max(0, Math.min(1, s / sp - j));
  return (lie(j) + jointStep(id, j) / 2) * (1 - u) + (lie(j + 1) - jointStep(id, j + 1) / 2) * u;
}
