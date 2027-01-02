// Game day: who and what is where. Cars stand in the painted stalls of the mapped car parks, tailgates take over runs of stalls and the
// lawns by the stadium, walkers follow the real footpath network and everyone else stands about in groups.
import { breather, respite, PACE } from './breath.js';
import { devout, HUSH } from './crowd/devout.js'; import { toPlan } from './grotto/plan.js';
import { SURF } from './surface.js';
import { onCampus } from './signature/edge.js';
import * as THREE from 'three';
import { lotBays } from './bays.js';
import { obb, inPoly, mulberry, centroid } from './geo.js';
import { makeCrowd } from './crowd.js';
import { facesFirst } from './crowd/sheet.js';
import { fillCampus, TOTAL, WALKING } from './crowd/campus.js';
import { onSteps } from './crowd/steps.js';
import { atAnchor, gameDay } from './crowd/gameday.js';
import { buildTraffic } from './traffic.js';
import { officers } from './traffic_plan.js';
import { buildCars } from './cars.js';
import { buildTailgates } from './tailgate.js';
import { layoutTailgates } from './tailgate/layout.js';
import { PLACES, ANCHORS } from './extras/dressing/places.js';
import { horseshoe, sight } from './crowd/horseshoe.js';

export async function buildPeople(data, world, L, scene, kit, opts = {}) {
  const breath = breather();
  const rng = mulberry(2024), people = [], cars = [], D = opts.density ?? 1, many = kit && opts.masses ? opts.total || TOTAL[opts.masses] : 0; // many: thousands, drawn by crowd/masses.js once finish() is called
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
  const vacant = [...(opts.clear || []), ...HUSH.map(([x, z, r]) => [...toPlan(x, z), r]), ...PLACES.filter((v) => v.keep).map((v) => [v.x, v.y, v.keep])], stand = (x, y, h, act, role = '') => { if (!vacant.some((c) => Math.hypot(c[0] - x, c[1] - y) < c[2]) && free(x, y, 0.35) && !onWalk(x, y) && !elbow(x, y)) people.push({ x, y, h, act, role, knot }); }; let knot = 0;
  const elbow = (x, y) => { for (let i = people.length; i-- && people[i].knot === knot;) if (Math.hypot(people[i].x - x, people[i].y - y) < 0.62) return true; return false; };
  const manner = () => { const u = rng(); return u < 0.42 ? 'listen' : u < 0.68 ? 'drink' : u < 0.88 ? 'idle' : 'phone'; };
  function group(x, y, n, { child = 0.12, lawn = false } = {}) {
    if (n < 2 && rng() < 0.6) n = 2; // few come to a game alone
    knot++; if (n < 2) { const u = rng(); stand(x, y, rng() * 6.28, u < 0.5 ? 'phone' : u < 0.7 ? 'drink' : u < 0.85 ? 'call' : 'idle'); return; }
    if (n > 4) { const k = 2 + (rng() * (n - 3) | 0), a = rng() * 6.28, d = 1.25 + rng() * 0.7, id = knot; talk(x + Math.cos(a) * d, y + Math.sin(a) * d, k, child); knot = id; talk(x - Math.cos(a) * d, y - Math.sin(a) * d, n - k, child); return; }
    talk(x, y, n, child, lawn && rng() < 0.3);
  }
  function talk(x, y, n, child, down = false) { // down: they have sat down in the grass
    if (!down) { const spk = (rng() * n) | 0, to = sight(x, y); horseshoe(rng, n, { look: to && face(x, y, ...to), speaks: spk }).forEach((p, k) => { const small = k !== spk && rng() < child; stand(x + p.x, y + p.y, p.h, k === spk ? 'talk' : manner(), small ? 'child' : ''); }); return; }
    const a0 = rng() * 6.28, gap = 1 + rng() * 1.5, r = 0.78 + n * 0.09 + rng() * 0.12; for (let k = 0; k < n; k++) { const a = a0 + (6.28 - gap) * (k + (rng() - 0.5) * 0.3) / n, d = r * (0.86 + rng() * 0.3), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; stand(px, py, face(px, py, x, y) + (rng() - 0.5) * 0.4, 'ground', k && rng() < child ? 'child' : ''); }
  }
  // ---- the lawns the tailgates may use, then the tailgates themselves (tailgate/layout.js): what stands where, and the places people take
  const taken = [], clear = (x, y, r) => taken.every((t) => Math.hypot(t[0] - x, t[1] - y) > r + t[2]), lawns = [];
  for (const a of data.areas) { if (a.n !== 'Irish Green') continue; const o = obb(a.o); for (let k = 0, n = o.A / 170; k < n; k++) { const u = (rng() - 0.5) * 2 * o.hu, v = (rng() - 0.5) * 2 * o.hv, p = [o.c[0] + o.u[0] * u + o.v[0] * v, o.c[1] + o.u[1] * u + o.v[1] * v], an = Math.atan2(o.u[1], o.u[0]) + (rng() - 0.5) * 0.5 + (rng() < 0.5 ? Math.PI : 0); if (![[5, 0], [-5, 0], [0, 5], [0, -5]].every(([q, r]) => inPoly([p[0] + q, p[1] + r], a.o, a.hl || [])) || !free(...p, 4) || !clear(...p, 5.4)) continue; taken.push([...p, 5.4]); lawns.push([...p, an]); } }
  await breath(); const set = layoutTailgates(data, { stadium: S, lawns, ok: (x, y) => !inside(x, y) && !tree(x, y, 1.8) && lone(x, y, 4.5) });
  // some of the places are taken. Others may fill them: everything is in set.anchors
  const games = [];
  set.anchors.push(...ANCHORS);
  for (const a of set.anchors) { if (rng() > a.p * Math.min(1, 0.35 + 0.65 * D) || inside(a.x, a.y)) continue; a.used = true; people.push(atAnchor(a, set, rng, games)); }

  // ---- parking: the bays painted by world.js (bays.js), less the ones a tailgate has taken over
  await breath(); for (const [a, bays] of lotBays(data)) {
    await breath();
    const near = dS(...obb(a.o).c) < 1300;
    for (const b of bays) { const [x, y, hx, hy] = b; if (set.isTaken(b) || inside(x, y) || tree(x, y, 1.8) || !lone(x, y, 4.5)) continue;
      if (rng() < (near ? 0.07 : 0.38)) continue; const n = rng() < 0.8 ? 1 : -1, u = (rng() - 0.5) * 0.24, v = (rng() - 0.5) * 0.4;
      cars.push([x - hy * u + hx * v, y + hx * u + hy * v, Math.atan2(hy * n, hx * n) + (rng() - 0.5) * 0.035, rng(), rng()]);
    }
  }
  for (const c of officers(data)) cars.push(c); // where the streets are closed
  for (const c of data.kerbCars || []) if (free(c[0], c[1], 1)) cars.push([...c]); // along a street
  await breath(); people.push(...devout()); gameDay({ data, set, people, cars, games, taken, free, clear, S, Q, pairs: many ? 22 : 6 });
  // ---- lawns: groups on every lawn near the stadium and thickest on the quad below the library
  for (const a of data.areas) {
    await breath(); if (a.t !== 'grass' && a.t !== 'plaza') continue; const c = centroid(a.o), d = Math.min(dS(...c), Math.hypot(c[0] - Q[0], c[1] - Q[1]) * 0.8), o = obb(a.o); if (!o || d > 900) continue; const irish = a.n === 'Irish Green';
    const at = () => [o.c[0] + o.u[0] * (rng() - 0.5) * 2 * o.hu + o.v[0] * (rng() - 0.5) * 2 * o.hv, o.c[1] + o.u[1] * (rng() - 0.5) * 2 * o.hu + o.v[1] * (rng() - 0.5) * 2 * o.hv];
    // parties of every size with uneven room between them: the crowd thickens and thins across a lawn instead of filling it like a grid
    const paved = a.t === 'plaza', n = Math.min(360, o.A / (paved ? (d < 160 ? 20 : 70) : irish ? 60 : d < 160 ? 38 : d < 350 ? 170 : 600)) * D;
    for (let k = 0; k < n; k++) { const p = at(), busy = 0.5 + 0.28 * Math.sin(p[0] * 0.13 + 1.7 * Math.sin(p[1] * 0.071)) + 0.28 * Math.sin(p[1] * 0.17 + 1.3 * Math.sin(p[0] * 0.053) + 2); if (rng() > busy * 1.25) continue;
      const size = [1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5, 6][(rng() * 12) | 0], R = size < 2 ? 0.3 : size < 5 ? 1.2 : 2.6, gap = R + (paved ? 0.9 : 1.6) + rng() * rng() * (paved ? 4 : d < 160 ? 8 : 12); if (!inPoly(p, a.o, a.hl || []) || !free(...p, 0.7) || onWalk(...p, 0.4 + R * 0.6) || !clear(...p, gap)) continue; taken.push([...p, R]); group(p[0], p[1], size, { lawn: a.t === 'grass' }); }
  }

  const mix = {}; await breath();
  // ---- a big crowd: gatherings where people already are. Each is a few dozen small parties, close together in the middle and thinning outwards
  if (many) {
    const SHARE = { 'South Quad': 0.24, 'God Quad': 0.16, 'Debartolo Quad': 0.1 }, near0 = (a) => a.n || '', near = data.areas.filter((a) => a.t === 'grass' || a.t === 'plaza').map((a) => [a, obb(a.o), centroid(a.o)]).filter(([a, o, c]) => o && o.A > 120 && (SHARE[near0(a)] || Math.min(dS(...c), Math.hypot(c[0] - Q[0], c[1] - Q[1])) < 620)), pull = near.map(([a, o, c]) => [[a, o], Math.sqrt(o.A) * (a.t === 'plaza' ? 2.5 : 1) / (60 + Math.min(dS(...c), Math.hypot(c[0] - Q[0], c[1] - Q[1])))]);
    // the great quads get a fixed part of the gatherings, whatever their distance from the stadium
    { const sum = pull.reduce((v, q) => v + (SHARE[near0(q[0][0])] ? 0 : q[1]), 0) / (1 - Object.values(SHARE).reduce((v, q) => v + q, 0)); for (const n in SHARE) { const l = pull.filter((q) => q[0][0].n === n), all = l.reduce((v, q) => v + q[0][1].A, 0); for (const q of l) q[1] = sum * SHARE[n] * q[0][1].A / all; } }
    mix.before = people.length;
    for (let k = 0, want = Math.max(many * (1 - WALKING), people.length + many * 0.16); k < 12000 && people.length < want; k++) { if (!(k & 15)) await breath(); const [a, o] = wpick(pull), u = (rng() - 0.5) * 2 * o.hu, v = (rng() - 0.5) * 2 * o.hv, cx = o.c[0] + o.u[0] * u + o.v[0] * v, cy = o.c[1] + o.u[1] * u + o.v[1] * v; if (!inPoly([cx, cy], a.o, a.hl || [])) continue;
      const wide = 4 + rng() * 11, n = 4 + rng() * rng() * 26; for (let j = 0; j < n && people.length < want; j++) { const t = rng() * 6.28, r = wide * Math.sqrt(-Math.log(1 - rng() * 0.95)), p = [cx + Math.cos(t) * r, cy + Math.sin(t) * r], size = 1 + (rng() * rng() * 6 | 0), R = size < 2 ? 0.3 : size < 5 ? 1.2 : 2.6; if (!inPoly(p, a.o, a.hl || []) || !free(...p, 0.7) || onWalk(...p, 0.3 + R * 0.6) || !clear(...p, R + 0.7)) continue; taken.push([...p, R]); group(p[0], p[1], size, { lawn: a.t === 'grass' }); } }
  }

  mix.standing = people.length;

  // ---- walkers: a graph of the mapped footpaths, joined where they share points
  await breath(); const nodes = new Map(), key = (p) => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2), node = (p) => { const k = key(p); let n = nodes.get(k); if (!n) nodes.set(k, n = { x: p[0], y: p[1], e: [] }); return n; }, edges = [];
  for (const r of data.roads) { if (!r.f || r.w < 1.8) continue; for (let i = 0; i + 1 < r.p.length; i++) { const A = node(r.p[i]), B = node(r.p[i + 1]), len = Math.hypot(B.x - A.x, B.y - A.y); if (A === B || len < 0.3) continue; let bad = false; for (let s = 0; s <= 1 && !bad; s += Math.min(0.5, 3 / len)) { const x = A.x + (B.x - A.x) * s, y = A.y + (B.y - A.y) * s; bad = inside(x, y) || !onCampus(data, x, y); } if (bad) continue; const nx = (B.y - A.y) / len, ny = -(B.x - A.x) / len; let tight = false; for (let s = 0; s <= 1 && !tight; s += Math.min(0.5, 4 / len)) { const x = A.x + (B.x - A.x) * s, y = A.y + (B.y - A.y) * s; if (wet(x, y, 1.6)) { tight = true; bad = true; } else tight = wet(x + nx * r.w / 2, y + ny * r.w / 2, 1.8) || wet(x - nx * r.w / 2, y - ny * r.w / 2, 1.8); } if (bad) continue; const e = { A, B, len, w: tight ? 0.8 : r.w }; A.e.push(e); B.e.push(e); edges.push(e); } }
  const walkers = [], aim = (w) => { const e = w.e, a = w.fwd ? e.A : e.B, b = w.fwd ? e.B : e.A; w.ax = a.x; w.ay = a.y; w.ux = (b.x - a.x) / e.len; w.uy = (b.y - a.y) / e.len; w.off = Math.max(-e.w / 2 + 0.35, Math.min(e.w / 2 - 0.35, w.lane * e.w * 0.5)); };
  const onward = (w) => { const n = w.fwd ? w.e.B : w.e.A; let best = null, bs = -1e9; for (const e of n.e) { if (e === w.e) continue; const f = e.A === n, o = f ? e.B : e.A, c = ((o.x - n.x) * w.ux + (o.y - n.y) * w.uy) / e.len, s = c + Math.random() * 0.9 + e.w * 0.05; if (c > -0.75 && s > bs) { bs = s; best = [e, f]; } } if (best) { [w.e, w.fwd] = best; } else w.fwd = !w.fwd; aim(w); };
  for (const e of edges) {
    await breath();
    const x = (e.A.x + e.B.x) / 2, y = (e.A.y + e.B.y) / 2; if (x < -1900 || x > 1100 || y > 1000 || y < -1150) continue; const d = Math.min(dS(x, y), Math.hypot(x - Q[0], y - Q[1]) + 60), n = Math.floor(e.len * (d < 330 ? 1 / 9 : d < 800 ? 1 / 26 : 1 / 75) * Math.min(1.4, e.w / 3) * D + rng());
    for (let k = 0; k < n; k++) { const fwd = rng() < 0.5, s = rng() * e.len, size = e.w < 2.4 ? 1 : rng() < 0.42 ? 1 : rng() < 0.84 ? 2 : 3, speed = 1.05 + rng() * 0.45, w = { e, fwd, lane: 0.25 + rng() * 0.6, speed, turn: 0 }; aim(w);
      const P = { x: w.ax + w.ux * s + w.uy * w.off, y: w.ay + w.uy * s - w.ux * w.off, h: Math.atan2(w.ux, -w.uy), w, act: 'walk', role: '' }; people.push(P); walkers.push(P);
      for (let j = 1; j < size; j++) { const F = { x: P.x, y: P.y, h: P.h, act: 'walk', role: rng() < 0.16 ? 'child' : '', w: { lead: P, speed, side: (j === 1 ? -1 : 1) * (0.86 + rng() * 0.16), back: (rng() - 0.5) * 0.35 } }; people.push(F); walkers.push(F); } }
  }
  // ushers by the gates
  for (const p of data.props) if (p.k === 'gate' && dS(p.x, p.y) < 260) for (const s of [-1, 1]) { const x = p.x + s * 1.6, y = p.y; if (free(x, y, 0.5)) people.push({ x, y, h: face(x, y, S[0], S[1]) + Math.PI, act: 'idle', role: 'guard' }); }

  if (L.doe?.cars) { cars.push(...L.doe.cars); for (const t of L.doe.tents) set.items.push({ ...t, t: 'tent', k: 0.5 }); for (const t of L.doe.tables) set.items.push({ ...t, t: 'table', k: 0.5 }, { ...t, t: 'cover', k: 0.5 }); } // the research yard
  await breath(); const parked = buildCars(cars, scene, opts.cars || [], opts.carOpts); await breath(); const gear = buildTailgates(set, scene, opts.gear, opts);
  // a big crowd leaves this file: the walks fill from crowd/campus.js, and of the walkers here only some who are alone near the library stay, for src/engine/campus.js to send in
  let standing = []; if (many) { const lib = data.buildings.find((b) => b.id === 16109833), c = lib ? centroid(lib.o) : Q, alone = new Set(walkers); for (const P of walkers) if (P.w.lead) { alone.delete(P); alone.delete(P.w.lead); } const stay = [...alone].map((P) => [P, Math.hypot(P.x - c[0], P.y - c[1])]).sort((a, b) => a[1] - b[1]).slice(0, opts.lite ? 12 : 30).map((q) => q[0]); standing = people.filter((P) => !P.w); people.length = walkers.length = 0; people.push(...stay); walkers.push(...stay); }
  let crowd = kit && !many ? makeCrowd(kit, people, scene, opts.crowd) : null; const last = [1e9, 0]; const close = []; let fr = 0; walkers.forEach((P, i) => { P.id = i; });
  // steer towards a point a little ahead on the right-hand side of the walk; bodies turn at a human rate, so corners are rounded
  function step(P, dt, me) {
    const w = P.w; if (w.lead) { const l = w.lead, c = Math.cos(l.h), s = Math.sin(l.h), tx = l.x + c * w.side + s * w.back, ty = l.y + s * w.side - c * w.back, k = Math.min(1, dt * 2.5); P.x += (tx - P.x) * k + s * l.w.speed * dt * (1 - k); P.y += (ty - P.y) * k - c * l.w.speed * dt * (1 - k); let dh = l.h - P.h; dh -= Math.round(dh / 6.2832) * 6.2832; P.h += dh * Math.min(1, dt * 4); return; }
    const rx = P.x - w.ax, ry = P.y - w.ay, s = rx * w.ux + ry * w.uy; if (s > w.e.len - 0.9) onward(w);
    const s2 = Math.min(w.e.len, Math.max(0, (P.x - w.ax) * w.ux + (P.y - w.ay) * w.uy) + 2.6); let off = w.off, tx = w.ax + w.ux * s2 + w.uy * off, ty = w.ay + w.uy * s2 - w.ux * off;
    if (me) { const mx = me.x - P.x, my = me.y - P.y, md = mx * mx + my * my; if (md < 7) { const sd = Math.sin(P.h) * my + Math.cos(P.h) * mx, ah = Math.sin(P.h) * mx - Math.cos(P.h) * my; if (ah > -0.2) { const k = (sd > 0 ? -1 : 1) * 1.5 * (1 - md / 7); tx += Math.cos(P.h) * k; ty += Math.sin(P.h) * k; } } }
    let dh = Math.atan2(tx - P.x, -(ty - P.y)) - P.h; dh -= Math.round(dh / 6.2832) * 6.2832; const m = 1.9 * dt; P.h += Math.max(-m, Math.min(m, dh * Math.min(1, dt * 5))); P.x += Math.sin(P.h) * w.speed * dt; P.y -= Math.cos(P.h) * w.speed * dt;
  }
  function update(dt, cam, me) {
    dt = Math.min(dt, 0.1); fr++; for (let i = 0; i < walkers.length; i++) { const P = walkers[i], L = P.w.lead || P; if (P.eng) continue; P.due = (P.due || 0) + dt; if (!cam || P.lod !== -1 || (L.id & 7) === (fr & 7)) { step(P, P.due, me); P.due = 0; } } if (cam) { // parties near the viewer make room for each other when they meet or overtake
      close.length = 0; for (const P of walkers) if (!P.w.lead && !P.eng && P.lod >= 0 && P.lod < 2) close.push(P);
      for (const P of close) for (const O of close) { if (O === P) continue; const dx = O.x - P.x, dy = O.y - P.y, d2 = dx * dx + dy * dy; if (d2 > 4.4) continue; const c = Math.cos(P.h), s = Math.sin(P.h), side = dx * c + dy * s, k = (side > 0 || (side === 0 && O.id > P.id) ? -1 : 1) * (1 - d2 / 4.4) * 0.7 * dt; P.x += c * k; P.y += s * k; }
    }
    if (late && (rest += dt) > 0.3) { rest = 0; letIn(); } if (!cam) return;
    parked.update(cam); if (Math.hypot(cam.x - last[0], cam.z - last[1]) > 3) { last[0] = cam.x; last[1] = cam.z; gear.update(cam.x, -cam.z); } crowd?.update(dt, cam, me); api.filled?.play.update(kit.uT.value, cam); api.traffic?.update(dt, cam);
  }
  // those who would appear out of nothing before somebody's eyes wait until they are not looked at: see hold() in crowd/masses.js
  let late = null, view = null, rest = 0; const letIn = () => { const seen = view(), stay = late.filter((P) => seen(P.x, P.y)); for (const P of late) if (!stay.includes(P)) people.push(P); late = stay.length ? stay : null; };
  function hold(v) { const seen = v(), all = people.splice(0); view = v; late = []; for (const P of all) (seen(P.x, P.y) ? late : people).push(P); const c = late.length + (api.masses?.hold(v) || 0); if (!late.length) late = null; return c; }
  // once everything solid is known: { renderer, sunDir, TER, colliders, gates }
  async function finish(o) {
    data = o.data || data; // the campus with everything the extras have added
    gear.settle?.(SURF.h); if (!many) return; if (!opts.lite || PACE.live) await facesFirst(o.renderer, kit); if (!opts.lite) standing.push(...onSteps(data, o.rim)); const t = performance.now(), f = await fillCampus({ data, kit, scene, ...o, quality: opts.masses, total: many, standing, onWalk, cars, centre: S, quad: Q, games, units: set.units, spots: set.items, from: set.units.filter((u) => u.name !== 'toilets').map((u) => ({ x: u.x, y: u.y, w: 0.25 })) }); standing = []; crowd = api.crowd = makeCrowd(kit, people, scene, { ...opts.crowd, lod: opts.near || opts.crowd.lod, far: f.masses.level.reach + 40, farMax: f.masses.level.most + 60, masses: f.masses });
    if (PACE.live) await respite(); api.traffic = opts.traffic === false ? null : buildTraffic({ data, scene, models: opts.cars, carOpts: opts.carOpts, TER: o.TER, routes: { circuits: [...f.routes.circuits, ...f.flow.circuits] }, masses: f.masses, centre: S, share: opts.lite ? 0.35 : 1 });
    api.masses = f.masses; api.filled = f; api.count = people.length + f.masses.count; api.around = { *[Symbol.iterator]() { yield* people; yield* f.masses.out; } }; api.took = Math.round(performance.now() - t);
  }
  const api = { mix, update, finish, hold, get waiting() { return (late?.length || 0) + (api.masses?.waiting || 0); }, around: people, count: people.length, cars: cars.length, tents: set.items.reduce((s, i) => s + (i.t === 'tent'), 0), tailgates: gear, crowd, set, people, edges, aim, carList: cars }; return api;
}
