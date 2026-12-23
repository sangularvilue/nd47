// Game day: who and what is where. Cars stand in the painted stalls of the mapped car parks, tailgates take over runs of stalls and the
// lawns by the stadium, walkers follow the real footpath network and everyone else stands about in groups.
import * as THREE from 'three';
import { lotBays } from './bays.js';
import { obb, inPoly, mulberry, centroid } from './geo.js';
import { makeCrowd } from './crowd.js';
import { buildCars } from './cars.js';
import { buildTailgates } from './tailgate.js';

const TENTS = [['#1a2740', 5], ['#b08c3e', 2], ['#e6e3da', 3], ['#264d38', 2], ['#8d9196', 1]], CHAIRS = ['#1a2740', '#1a2740', '#264d38', '#5b5f64', '#7a2a2c', '#b08c3e', '#24262a'];

export function buildPeople(data, world, L, scene, kit, opts = {}) {
  const rng = mulberry(2024), people = [], cars = [], set = { tents: [], chairs: [], tables: [], coolers: [], kettles: [], gas: [], bins: [], balls: [], flags: [], boards: [], smoke: [] }, D = opts.density ?? 1;
  const S = [L.stadium.x, L.stadium.y], Q = [423, -180], dS = (x, y) => Math.hypot(x - S[0], y - S[1]), wpick = (l) => { let v = rng() * l.reduce((s, q) => s + q[1], 0); for (const q of l) if ((v -= q[1]) <= 0) return q[0]; return l[0][0]; }, any = (l) => l[(rng() * l.length) | 0];

  // ---- where nobody can stand: buildings and water (coarse grid of outlines), trunks
  const solid = new Map(), cell = 40; for (const b of [...data.buildings, ...(world.waterPolys || [])]) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of b.o) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++) for (let j = Math.floor(y0 / cell); j <= Math.floor(y1 / cell); j++) { const k = i + ',' + j; if (!solid.has(k)) solid.set(k, []); solid.get(k).push(b); } }
  const inside = (x, y) => { const l = solid.get(Math.floor(x / cell) + ',' + Math.floor(y / cell)); return !!l && l.some((b) => inPoly([x, y], b.o, b.hl || [])); };
  const trunks = new Map(); for (const t of data.trees) { const k = Math.floor(t[0] / 4) + ',' + Math.floor(t[1] / 4); if (!trunks.has(k)) trunks.set(k, []); trunks.get(k).push(t); }
  const tree = (x, y, r) => { const i = Math.floor(x / 4), j = Math.floor(y / 4); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const t of trunks.get(a + ',' + b) || []) if (Math.hypot(t[0] - x, t[1] - y) < r) return true; return false; };
  const pools = [...(world.waterPolys || []), ...data.areas.filter((a) => a.t === 'water' || a.t === 'fountain')].map((w) => ({ o: w.o, b: w.o.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9]) }));
  const wet = (x, y, m) => pools.some(({ o, b }) => { if (x < b[0] - m || y < b[1] - m || x > b[2] + m || y > b[3] + m) return false; if (inPoly([x, y], o)) return true; for (let i = 0, j = o.length - 1; i < o.length; j = i++) { const ex = o[i][0] - o[j][0], ey = o[i][1] - o[j][1], t = Math.max(0, Math.min(1, ((x - o[j][0]) * ex + (y - o[j][1]) * ey) / (ex * ex + ey * ey || 1))); if (Math.hypot(x - o[j][0] - ex * t, y - o[j][1] - ey * t) < m) return true; } return false; }); // pools have a stone rim
  const keep = opts.keep || [], lone = (x, y, r) => keep.every((k) => Math.hypot(k[0] - x, k[1] - y) > r);
  const free = (x, y, r = 0.7) => lone(x, y, 1.6 + r) && !wet(x, y, 1.8 + r) && !tree(x, y, r) && !inside(x, y) && !inside(x + r, y) && !inside(x - r, y) && !inside(x, y + r) && !inside(x, y - r);
  const lanes = new Map(); for (const r of data.roads) if (r.w >= 1.8) for (let i = 0; i + 1 < r.p.length; i++) { const [ax, ay] = r.p[i], [bx, by] = r.p[i + 1], s = [ax, ay, bx - ax, by - ay, r.w / 2], len = Math.hypot(s[2], s[3]), seen = new Set(); for (let t = 0, n = Math.ceil(len / 5) || 1; t <= n; t++) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = (Math.floor((ax + s[2] * t / n) / 10) + a) + ',' + (Math.floor((ay + s[3] * t / n) / 10) + b); if (seen.has(k)) continue; seen.add(k); if (!lanes.has(k)) lanes.set(k, []); lanes.get(k).push(s); } }
  const onWalk = (x, y, m = 0.45) => (lanes.get(Math.floor(x / 10) + ',' + Math.floor(y / 10)) || []).some(([ax, ay, ex, ey, h]) => { const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(x - ax - ex * t, y - ay - ey * t) < h + m; }); // nobody stops to talk in the middle of a path
  const face = (x, y, tx, ty) => Math.atan2(tx - x, -(ty - y)); // models face +z, plan north is -z

  // People who have stopped to talk: a pair stands at an angle, three or more make a loose open arc with uneven gaps, bigger parties break
  // into two conversations, and now and then somebody hangs back.
  const stand = (x, y, h, act, role = '') => { if (!(opts.clear || []).some((c) => Math.hypot(c[0] - x, c[1] - y) < c[2]) && free(x, y, 0.35) && !onWalk(x, y) && !people.some((q) => q.knot === knot && Math.hypot(q.x - x, q.y - y) < 0.62)) people.push({ x, y, h, act, role, knot }); }; let knot = 0;
  const manner = () => { const u = rng(); return u < 0.48 ? 'listen' : u < 0.68 ? 'drink' : u < 0.93 ? 'idle' : 'phone'; };
  function group(x, y, n, { child = 0.12 } = {}) {
    knot++; if (n < 2) { const u = rng(); stand(x, y, rng() * 6.28, u < 0.4 ? 'phone' : u < 0.6 ? 'drink' : 'idle'); return; }
    if (n > 4) { const k = 2 + (rng() * (n - 3) | 0), a = rng() * 6.28, d = 1.25 + rng() * 0.7, id = knot; talk(x + Math.cos(a) * d, y + Math.sin(a) * d, k, child); knot = id; talk(x - Math.cos(a) * d, y - Math.sin(a) * d, n - k, child); return; }
    talk(x, y, n, child);
  }
  function talk(x, y, n, child) {
    const a0 = rng() * 6.28, back = n > 2 && rng() < 0.3 ? (rng() * n) | 0 : -1, gaps = Array.from({ length: n }, () => 0.75 + rng() * 0.75), open = n < 3 ? 0 : 1 + rng() * 1.5, sum = gaps.reduce((s, g) => s + g, 0) - gaps[0], arc = n === 2 ? 1.9 + rng() * 1.24 : 6.28 - open - 6.28 / (n + 1) * 0.5; // the arc is left open on one side
    const r0 = n === 2 ? 0.62 + rng() * 0.14 : 0.62 + n * 0.09 + rng() * 0.16, spk = (rng() * n) | 0, pts = []; let a = a0; for (let k = 0; k < n; k++) { if (k) a += arc * gaps[k] / sum; const d = r0 * (0.86 + rng() * 0.3) + (k === back ? 0.45 : 0); pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d]); }
    pts.forEach(([px, py], k) => { const [sx, sy] = pts[spk], w = k === spk ? 0 : 0.35 + rng() * 0.45, small = k !== spk && rng() < child; stand(px, py, face(px, py, x + (sx - x) * w, y + (sy - y) * w) + (rng() - 0.5) * (k === back ? 1.1 : 0.45), k === spk ? 'talk' : k === back && rng() < 0.4 ? 'phone' : manner(), small ? 'child' : ''); });
  }
  // a tailgate in its own frame: +u along the row, +v away from the aisle; about 7 x 5 m
  function tailgate(cx, cy, ang, lawn) {
    const cu = Math.cos(ang), su = Math.sin(ang), at = (u, v) => [cx + cu * u - su * v, cy + su * u + cu * v], T = any([wpick(TENTS), '#1a2740']), rough = (k) => (rng() - 0.5) * k;
    const tent = rng() < 0.85, s = rng() < 0.5 ? 1 : -1; if (tent) { const [x, y] = at(-0.4 * s, 0); set.tents.push({ x, y, a: ang + rough(0.06), tint: T }); }
    { const [x, y] = at(-0.4 * s, 0.85); set.tables.push({ x, y, a: ang + rough(0.1), tint: rng() < 0.5 ? '#1a2740' : '#b08c3e', k: rng(), cover: rng() < 0.62, food: true }); if (rng() < 0.35) { const [x2, y2] = at(-0.4 * s - 1.55 * s, -0.2); set.tables.push({ x: x2, y: y2, a: ang + Math.PI / 2 + rough(0.1), tint: '#e6e3da', k: rng(), cover: rng() < 0.3, food: rng() < 0.6 }); }
      const n = 1 + (rng() * 2.2 | 0); for (let k = 0; k < n; k++) { const px = -0.4 * s + (k - (n - 1) / 2) * 0.8, [x1, y1] = at(px, 0.1 + rough(0.2)); people.push({ x: x1, y: y1, h: face(x1, y1, ...at(px, 1)), act: rng() < 0.6 ? 'grill' : 'drink', role: '' }); } }
    { const [x, y] = at(2.55 * s, 1.35), g = rng() < 0.5; (g ? set.kettles : set.gas).push({ x, y, a: ang + (g ? rng() * 6 : 0), tint: any(['#101113', '#101113', '#5a1414', '#14263f']) }); if (rng() < 0.6) set.smoke.push({ x, y, z: g ? 0.95 : 1.05 }); const [cx1, cy1] = at(2.5 * s, 0.66); people.push({ x: cx1, y: cy1, h: face(cx1, cy1, x, y), act: 'grill', sex: rng() < 0.7 ? 'm' : 'f' }); }
    for (let k = 0, n = 1 + (rng() * 2.5 | 0); k < n; k++) { const [x, y] = at((1.35 + k * 0.05) * s, 1.75 - k * 0.55); set.coolers.push({ x, y, a: ang + Math.PI / 2 + rough(0.3), tint: any(['#2a4a78', '#8c2020', '#2a4a78', '#3b5d49', '#55595e']) }); }
    const n = 2 + (rng() * 4 | 0); for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * 0.92 + rough(0.15), v = -1.55 - Math.abs(k - (n - 1) / 2) * -0.16 + rough(0.15), [x, y] = at(u, v), h = face(x, y, ...at(0, 0.6)) + rough(0.35); set.chairs.push({ x, y, a: h, s: 1.07, tint: any(CHAIRS) }); if (rng() < 0.68 * Math.max(D, 0.6)) people.push({ x: x - Math.sin(h) * 0.1, y: y + Math.cos(h) * 0.1, h, act: 'sit', up: -0.045, s: 0.98, role: '' }); }
    if (rng() < 0.8) { const [x, y] = at((2.6 + rough(0.6)) * s, -0.9 + rough(0.6)); group(x, y, 2 + (rng() * 2.4 | 0)); }
    if (rng() < 0.42) { const [x, y] = at(-3.1 * s, 2.0); set.flags.push({ x, y, a: 0, k: (Math.floor(rng() * 3) + 0.5) / 4 }); }
    if (rng() < 0.4) { const [x, y] = at(-2.6 * s, 1.5); set.bins.push({ x, y, a: ang + rough(0.4), tint: any(['#4d5257', '#24435e', '#2c4a38']) }); }
    if (rng() < 0.3) { const [x, y] = at(rough(4), -0.7 + rough(1)); set.balls.push({ x, y, z: 0.086, a: rng() * 6 }); }
    if (lawn && rng() < 0.45) { const [x, y] = at(0, -7), dx = Math.cos(ang), dy = Math.sin(ang), W = 3.6; for (const e of [-1, 1]) { const bx = x + dx * W * e, by = y + dy * W * e, a = Math.atan2(dx * e, -dy * e); set.boards.push({ x: bx, y: by, a, tint: e > 0 ? '#1a2740' : '#b08c3e' }); for (const q of [-1, 1]) { const px = bx - dy * 0.75 * q, py = by + dx * 0.75 * q; people.push({ x: px, y: py, h: face(px, py, x, y), act: rng() < 0.4 ? 'cheer' : 'drink' }); } } }
  }

  // ---- parking: the bays painted by world.js (bays.js); a tailgate takes over three neighbouring ones
  for (const [a, bays] of lotBays(data)) {
    const o = obb(a.o), d0 = dS(...o.c), near = d0 < 1300, next = (p, q) => q && Math.hypot(q[0] - p[0], q[1] - p[1]) < 2.9 && p[2] * q[2] + p[3] * q[3] > 0.9;
    const stalls = bays.filter(([x, y]) => !inside(x, y) && !tree(x, y, 1.8) && lone(x, y, 4.5));
    for (let i = 0; i < stalls.length; i++) {
      const [x, y, hx, hy] = stalls[i], nx = stalls[i + 1], nn = stalls[i + 2];
      if (near && next(stalls[i], nx) && next(nx, nn) && rng() < 0.085 * (d0 < 800 ? 1.25 : 0.7)) { tailgate(nx[0], nx[1], Math.atan2(-hx, hy), false); i += 2; continue; }
      if (rng() < (near ? 0.07 : 0.38)) continue; const n = rng() < 0.8 ? 1 : -1, u = (rng() - 0.5) * 0.24, v = (rng() - 0.5) * 0.4;
      cars.push([x - hy * u + hx * v, y + hx * u + hy * v, Math.atan2(hy * n, hx * n) + (rng() - 0.5) * 0.035, rng(), rng()]);
    }
  }
  // ---- lawns: tailgates on the Irish Green, groups on every lawn near the stadium and thickest on the quad below the library
  const taken = []; const clear = (x, y, r) => taken.every((t) => Math.hypot(t[0] - x, t[1] - y) > r + t[2]);
  for (const a of data.areas) {
    if (a.t !== 'grass' && a.t !== 'plaza') continue; const c = centroid(a.o), d = Math.min(dS(...c), Math.hypot(c[0] - Q[0], c[1] - Q[1]) * 0.8), o = obb(a.o); if (!o || d > 900) continue; const irish = a.n === 'Irish Green';
    const at = () => [o.c[0] + o.u[0] * (rng() - 0.5) * 2 * o.hu + o.v[0] * (rng() - 0.5) * 2 * o.hv, o.c[1] + o.u[1] * (rng() - 0.5) * 2 * o.hu + o.v[1] * (rng() - 0.5) * 2 * o.hv];
    if (irish) for (let k = 0, n = o.A / 260; k < n; k++) { const p = at(), an = Math.atan2(o.u[1], o.u[0]) + (rng() - 0.5) * 0.5 + (rng() < 0.5 ? Math.PI : 0); if (![[5, 0], [-5, 0], [0, 5], [0, -5]].every(([q, r]) => inPoly([p[0] + q, p[1] + r], a.o, a.hl || [])) || !free(...p, 4) || !clear(...p, 5.2)) continue; taken.push([...p, 5.2]); tailgate(p[0], p[1], an, true); }
    // parties of every size with uneven room between them: the crowd thickens and thins across a lawn instead of filling it like a grid
    const paved = a.t === 'plaza', n = Math.min(360, o.A / (paved ? (d < 160 ? 20 : 70) : irish ? 60 : d < 160 ? 38 : d < 350 ? 170 : 600)) * D;
    for (let k = 0; k < n; k++) { const p = at(), busy = 0.5 + 0.28 * Math.sin(p[0] * 0.13 + 1.7 * Math.sin(p[1] * 0.071)) + 0.28 * Math.sin(p[1] * 0.17 + 1.3 * Math.sin(p[0] * 0.053) + 2); if (rng() > busy * 1.25) continue;
      const size = [1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5, 6][(rng() * 12) | 0], R = size < 2 ? 0.3 : size < 5 ? 1.2 : 2.6, gap = R + (paved ? 0.9 : 1.6) + rng() * rng() * (paved ? 4 : d < 160 ? 8 : 12); if (!inPoly(p, a.o, a.hl || []) || !free(...p, 0.7) || onWalk(...p, 0.4 + R * 0.6) || !clear(...p, gap)) continue; taken.push([...p, R]); group(p[0], p[1], size); }
  }

  // ---- walkers: a graph of the mapped footpaths, joined where they share points
  const nodes = new Map(), key = (p) => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2), node = (p) => { const k = key(p); let n = nodes.get(k); if (!n) nodes.set(k, n = { x: p[0], y: p[1], e: [] }); return n; }, edges = [];
  for (const r of data.roads) { if (!r.f || r.w < 1.8) continue; for (let i = 0; i + 1 < r.p.length; i++) { const A = node(r.p[i]), B = node(r.p[i + 1]), len = Math.hypot(B.x - A.x, B.y - A.y); if (A === B || len < 0.3) continue; let bad = false; for (let s = 0; s <= 1 && !bad; s += Math.min(0.5, 3 / len)) bad = inside(A.x + (B.x - A.x) * s, A.y + (B.y - A.y) * s); if (bad) continue; const nx = (B.y - A.y) / len, ny = -(B.x - A.x) / len; let tight = false; for (let s = 0; s <= 1 && !tight; s += Math.min(0.5, 4 / len)) { const x = A.x + (B.x - A.x) * s, y = A.y + (B.y - A.y) * s; if (wet(x, y, 1.6)) { tight = true; bad = true; } else tight = wet(x + nx * r.w / 2, y + ny * r.w / 2, 1.8) || wet(x - nx * r.w / 2, y - ny * r.w / 2, 1.8); } if (bad) continue; const e = { A, B, len, w: tight ? 0.8 : r.w }; A.e.push(e); B.e.push(e); edges.push(e); } }
  const walkers = [], aim = (w) => { const e = w.e, a = w.fwd ? e.A : e.B, b = w.fwd ? e.B : e.A; w.ax = a.x; w.ay = a.y; w.ux = (b.x - a.x) / e.len; w.uy = (b.y - a.y) / e.len; w.off = Math.max(-e.w / 2 + 0.35, Math.min(e.w / 2 - 0.35, w.lane * e.w * 0.5)); };
  const onward = (w) => { const n = w.fwd ? w.e.B : w.e.A; let best = null, bs = -1e9; for (const e of n.e) { if (e === w.e) continue; const f = e.A === n, o = f ? e.B : e.A, c = ((o.x - n.x) * w.ux + (o.y - n.y) * w.uy) / e.len, s = c + Math.random() * 0.9 + e.w * 0.05; if (c > -0.75 && s > bs) { bs = s; best = [e, f]; } } if (best) { [w.e, w.fwd] = best; } else w.fwd = !w.fwd; aim(w); };
  for (const e of edges) {
    const x = (e.A.x + e.B.x) / 2, y = (e.A.y + e.B.y) / 2; if (x < -1900 || x > 1100 || y > 1000 || y < -1150) continue; const d = Math.min(dS(x, y), Math.hypot(x - Q[0], y - Q[1]) + 60), n = Math.floor(e.len * (d < 330 ? 1 / 9 : d < 800 ? 1 / 26 : 1 / 75) * Math.min(1.4, e.w / 3) * D + rng());
    for (let k = 0; k < n; k++) { const fwd = rng() < 0.5, s = rng() * e.len, size = e.w < 2.4 ? 1 : rng() < 0.42 ? 1 : rng() < 0.84 ? 2 : 3, speed = 1.05 + rng() * 0.45, w = { e, fwd, lane: 0.25 + rng() * 0.6, speed, turn: 0 }; aim(w);
      const P = { x: w.ax + w.ux * s + w.uy * w.off, y: w.ay + w.uy * s - w.ux * w.off, h: Math.atan2(w.ux, -w.uy), w, act: 'walk', role: '' }; people.push(P); walkers.push(P);
      for (let j = 1; j < size; j++) { const F = { x: P.x, y: P.y, h: P.h, act: 'walk', role: rng() < 0.16 ? 'child' : '', w: { lead: P, speed, side: (j === 1 ? -1 : 1) * (0.86 + rng() * 0.16), back: (rng() - 0.5) * 0.35 } }; people.push(F); walkers.push(F); } }
  }
  // ushers by the gates
  for (const p of data.props) if (p.k === 'gate' && dS(p.x, p.y) < 260) for (const s of [-1, 1]) { const x = p.x + s * 1.6, y = p.y; if (free(x, y, 0.5)) people.push({ x, y, h: face(x, y, S[0], S[1]) + Math.PI, act: 'idle', role: 'guard' }); }

  if (L.doe?.cars) { cars.push(...L.doe.cars); set.tents.push(...L.doe.tents); set.tables.push(...L.doe.tables); } // the research yard
  const parked = buildCars(cars, scene, opts.cars || [], opts.carOpts), gear = buildTailgates(set, scene, opts.gear, opts);
  const crowd = kit ? makeCrowd(kit, people, scene, opts.crowd) : null, last = [1e9, 0]; const close = []; let fr = 0; walkers.forEach((P, i) => { P.id = i; });
  // steer towards a point a little ahead on the right-hand side of the walk; bodies turn at a human rate, so corners are rounded
  function step(P, dt, me) {
    const w = P.w; if (w.lead) { const l = w.lead, c = Math.cos(l.h), s = Math.sin(l.h), tx = l.x + c * w.side + s * w.back, ty = l.y + s * w.side - c * w.back, k = Math.min(1, dt * 2.5); P.x += (tx - P.x) * k + s * l.w.speed * dt * (1 - k); P.y += (ty - P.y) * k - c * l.w.speed * dt * (1 - k); let dh = l.h - P.h; dh -= Math.round(dh / 6.2832) * 6.2832; P.h += dh * Math.min(1, dt * 4); return; }
    const rx = P.x - w.ax, ry = P.y - w.ay, s = rx * w.ux + ry * w.uy; if (s > w.e.len - 0.9) onward(w);
    const s2 = Math.min(w.e.len, Math.max(0, (P.x - w.ax) * w.ux + (P.y - w.ay) * w.uy) + 2.6); let off = w.off, tx = w.ax + w.ux * s2 + w.uy * off, ty = w.ay + w.uy * s2 - w.ux * off;
    if (me) { const mx = me.x - P.x, my = me.y - P.y, md = mx * mx + my * my; if (md < 7) { const sd = Math.sin(P.h) * my + Math.cos(P.h) * mx, ah = Math.sin(P.h) * mx - Math.cos(P.h) * my; if (ah > -0.2) { const k = (sd > 0 ? -1 : 1) * 1.5 * (1 - md / 7); tx += Math.cos(P.h) * k; ty += Math.sin(P.h) * k; } } }
    let dh = Math.atan2(tx - P.x, -(ty - P.y)) - P.h; dh -= Math.round(dh / 6.2832) * 6.2832; const m = 1.9 * dt; P.h += Math.max(-m, Math.min(m, dh * Math.min(1, dt * 5))); P.x += Math.sin(P.h) * w.speed * dt; P.y -= Math.cos(P.h) * w.speed * dt;
  }
  function update(dt, cam, me) {
    dt = Math.min(dt, 0.1); fr++; for (let i = 0; i < walkers.length; i++) { const P = walkers[i], L = P.w.lead || P; if (P.eng) continue; if (cam && P.lod === -1 ? (L.id & 7) === (fr & 7) : true) step(P, cam && P.lod === -1 ? dt * 8 : dt, me); } if (cam) { // parties near the viewer make room for each other when they meet or overtake
      close.length = 0; for (const P of walkers) if (!P.w.lead && !P.eng && P.lod >= 0 && P.lod < 2) close.push(P);
      for (const P of close) for (const O of close) { if (O === P) continue; const dx = O.x - P.x, dy = O.y - P.y, d2 = dx * dx + dy * dy; if (d2 > 4.4) continue; const c = Math.cos(P.h), s = Math.sin(P.h), side = dx * c + dy * s, k = (side > 0 || (side === 0 && O.id > P.id) ? -1 : 1) * (1 - d2 / 4.4) * 0.7 * dt; P.x += c * k; P.y += s * k; }
    }
    if (!cam) return;
    parked.update(cam); if (Math.hypot(cam.x - last[0], cam.z - last[1]) > 3) { last[0] = cam.x; last[1] = cam.z; gear.update(cam.x, -cam.z); } crowd?.update(dt, cam);
  }
  return { update, count: people.length, cars: cars.length, tents: set.tents.length, crowd, set, people, edges, aim, carList: cars };
}
