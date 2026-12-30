// node tools/test_doors.mjs [-v why, -d what stands there, -l where to stand] : every door of the campus can be walked to. From the nearest walk to a step before the leaf: no wall, post, tree, planted bed or piece of furniture in the way, no step
// too high; the end lies on the drawn ground, the leaf is drawn there and nothing is drawn before it. About fifteen seconds. Left out: the Library, the Basilica and Corby Hall, whose doors have walls of their own.
import { campus, src, json } from './nodeworld.mjs';
const V = process.argv.includes('-v'), C = await campus(), { data, SURF, world, tris } = C, { Solid, Ground, findPath } = await src('engine/solid.js'), { baseOf } = await src('terrain.js'), { KITS } = await src('extras/doors/kits.js'), D = await src('extras/doors.js');
const { inPoly } = C.geo, { ownsDoor } = await src('buildings.js').then((m) => (m.ownsDoor ? m : src('extras/doors.js'))), { bedPlan } = await src('extras/planting.js'), { DRAWN } = await src('signature/drawndoors.js'), place = await src('extras/streetscape/place.js'), room = await src('extras/streetscape/solid.js');
const { OPENINGS } = await src('signature/openings.js');
const R = 0.35, SKIP = /Hesburgh Library|Basilica of the Sacred Heart|Corby Hall/;
// known and left, each with its reason
const LEFT = {
  986070427: [[743.2, 459.25]], // East plant: no walk of the survey comes near it
  76245825: [[-467, -348.8]], // Burke garage: its drive is there, but the edge of the campus, where a walker stops, runs along the fence before it
};
// doors of the survey that nothing draws, or that a file draws which builds no plain triangles here: known, each with its reason
const UNDRAWN = {
  'Notre Dame Stadium': 'the open gates of the bowl, drawn with it',
  '#1185999646': 'inside the Library, under the tower', 'Hesburgh Library': 'the two ends of the south front: no picture at hand shows the ground floor there; the survey points lie on the edge of the floor above, 3.4 m in front of the drawn wall (src/libext.js, LOW)',
  'Loftus Sports Center': [850.74, -271.06, 'in the corner with the Guglielmino entrance, 2.6 m away: one walk ends there for both'],
};
const ELSEWHERE = new Set([16108956, 16075175, 16108939, 16058814, 16109833, 1185999646]); // drawn by files that build no plain triangles here: the student centre's three blocks, the soccer stadium, the Library's wing
let bad = 0; const ok = (n, v, note = '') => { if (!v) bad++; console.log((v ? 'ok   ' : 'FAIL ') + n + (note ? '  ' + note : '')); };

// ---- what stops a walker
const beds = await bedPlan({ data, stage: false }), solids = [...world.colliders, ...(world.waterPolys || []).map((w) => ({ o: w.o })), ...data.doorKits.map((s) => ({ segs: D.portalSegs(s) })), ...beds.plan.solid.map((o) => ({ o }))];
const ring = (x, y, r, n = 6) => ({ o: Array.from({ length: n }, (_, i) => [x + r * Math.cos(i * 2 * Math.PI / n), y + r * Math.sin(i * 2 * Math.PI / n)]) }), WIDE = { round: 0.55, dome: 0.52, viburnum: 0.5, cone: 0.42 }; for (const [t, x, y, , k] of beds.quad) if (WIDE[t]) solids.push(ring(x, y, WIDE[t] * k));
for (const t of data.trees) solids.push(ring(t[0], t[1], 0.1 + 0.16 * t[2]));
const none = { getObjectByName: () => null }, gear = place.plan(data, new place.Site(data), { solid: room.gather({ data, world, colliders: solids, scene: none, TER: C.TER }, beds), density: 1, lift: { road: 0, path: 0 } }); // as src/extras/streetscape.js does
for (const it of gear.items) { const s = room.SIZE[it.t]; if (!s || /hoop|bike|blade|grate|manhole/.test(it.t)) continue; const c = Math.cos(it.a || 0), n = Math.sin(it.a || 0); solids.push({ o: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [it.x + c * s[0] * i + n * s[1] * j, it.y + n * s[0] * i - c * s[1] * j]) }); }
const rings = solids.filter((c) => c.o), held = (x, y) => rings.some((c) => inPoly([x, y], c.o, c.hl || [])), solid = new Solid(solids), ground = new Ground((x, y) => SURF.h(x, y)); for (const g of D.porchGrounds(data)) ground.add(g); for (const s of data.doorKits) if (s.n) ground.addSteps(D.portalSteps(s));
{ const { plainSteps } = await src('engine/campus.js'); for (const d of data.doors) { const s = plainSteps(d, data.buildings.find((b) => b.id === d[5]), (x, y) => SURF.h(x, y)); if (s) ground.addSteps(s); } }

// ---- the doors: portals of src/extras/doors.js where they were set, and those the halls draw themselves
const by = new Map(data.buildings.map((b) => [b.id, b])), doors = data.doorKits.map((s) => ({ x: s.x, y: s.y, nx: s.nx, ny: s.ny, id: s.id, kit: s, out: Math.max(1.1, KITS[s.kit].depth + R + 0.05) }));
for (const d of data.doors) { const b = by.get(d[5]); if (!b || data.doorKits.some((s) => s.id === d[5] && Math.hypot(s.x - d[0], s.y - d[1]) < 5 && s.nx * d[2] + s.ny * d[3] > 0.9 && !d.own)) continue; const own = d.own || ownsDoor(d, b); doors.push({ x: d[0], y: d[1], nx: d[2], ny: d[3], id: d[5], own, plain: !own, out: 1.1 }); }
const list = doors.filter((d) => { d.b = by.get(d.id); d.n = d.b?.n || '#' + d.id; return !SKIP.test(d.n); });

// ---- every door of the survey is drawn by somebody: a portal, a hall's own drawing (own, ownDoors), the baked halls or the plain doors of world.js, which needs fitted walls
{ const { ownDoor } = await src('extras/crossroads/table.js'), lost = [], known = [], name = (b) => b.n || '#' + b.id;
  for (const d of data.doors) { const b = by.get(d[5]); if (!b || b.gq || d.own || ownDoor(d, b) || (b.m && b.k !== 1 && !ownsDoor(d, b)) || data.doorKits.some((s) => s.nx * d[2] + s.ny * d[3] > 0.9 && Math.hypot(s.x - d[0], s.y - d[1]) < (s.id === d[5] ? 5 : 1))) continue; // a portal of a wing set before the hall counts too
    const u = UNDRAWN[name(b)]; (u && (typeof u === 'string' || Math.hypot(u[0] - d[0], u[1] - d[1]) < 1) ? known : lost).push(d); }
  for (const d of V ? [...lost, ...known] : lost) { const b = by.get(d[5]), u = UNDRAWN[name(b)]; console.log(`     ${lost.includes(d) ? '  ' : 'left'} survey door not drawn: ${name(b)} (${d[0].toFixed(1)}, ${d[1].toFixed(1)})${known.includes(d) ? ': ' + (typeof u === 'string' ? u : u[2]) : ''}`); }
  ok('every door of the survey is drawn', !lost.length, `${data.doors.length} doors, ${known.length} known and left`); }

// ---- triangles near a door
const cell = new Map(), key = (x, y) => Math.floor(x / 4) * 100003 + Math.floor(y / 4); for (const d of list) { d.t = []; for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) { const k = key(d.x + i * 4, d.y + j * 4); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(d); } }
const seen = new Set(); tris((q) => { const x0 = Math.min(q[0], q[3], q[6]), x1 = Math.max(q[0], q[3], q[6]), y0 = Math.min(q[1], q[4], q[7]), y1 = Math.max(q[1], q[4], q[7]); if (x1 - x0 > 400 || y1 - y0 > 400) return; seen.clear();
  for (let gx = Math.floor(x0 / 4); gx <= Math.floor(x1 / 4); gx++) for (let gy = Math.floor(y0 / 4); gy <= Math.floor(y1 / 4); gy++) for (const d of cell.get(gx * 100003 + gy) || []) if (!seen.has(d) && x0 < d.x + 5 && x1 > d.x - 5 && y0 < d.y + 5 && y1 > d.y - 5) { seen.add(d); d.t.push(q.slice()); } });
// heights of what is drawn over (x, y), faces that look up
const over = (l, x, y) => { const out = []; for (const q of l) { const a = (q[3] - q[0]) * (q[7] - q[1]) - (q[4] - q[1]) * (q[6] - q[0]); if (Math.abs(a) < 1e-6) continue; const u = ((x - q[0]) * (q[7] - q[1]) - (y - q[1]) * (q[6] - q[0])) / a, v = ((q[3] - q[0]) * (y - q[1]) - (q[4] - q[1]) * (x - q[0])) / a; if (u < 0 || v < 0 || u + v > 1) continue;
  const nx = (q[4] - q[1]) * (q[8] - q[2]) - (q[5] - q[2]) * (q[7] - q[1]), ny = (q[5] - q[2]) * (q[6] - q[0]) - (q[3] - q[0]) * (q[8] - q[2]); if (Math.abs(a) > 0.7 * Math.hypot(nx, ny, a)) out.push(q[2] + u * (q[5] - q[2]) + v * (q[8] - q[2])); } return out; };
// how far out along the door's own line (at sideways s, height z) something upright is drawn, metres before the leaf
const along = (d, s, z) => { const X = d.x - d.ny * s, Y = d.y + d.nx * s, out = []; for (const q of d.t) { const e = [q[3] - q[0], q[4] - q[1], q[5] - q[2]], f = [q[6] - q[0], q[7] - q[1], q[8] - q[2]], p = [d.ny * f[2], -d.nx * f[2], d.nx * f[1] - d.ny * f[0]], det = e[0] * p[0] + e[1] * p[1] + e[2] * p[2]; if (Math.abs(det) < 1e-7) continue;
  const t = [X - q[0], Y - q[1], z - q[2]], u = (t[0] * p[0] + t[1] * p[1] + t[2] * p[2]) / det; if (u < 0 || u > 1) continue; const r = [t[1] * e[2] - t[2] * e[1], t[2] * e[0] - t[0] * e[2], t[0] * e[1] - t[1] * e[0]], v = (d.nx * r[0] + d.ny * r[1]) / det; if (v < 0 || u + v > 1) continue; out.push((f[0] * r[0] + f[1] * r[1] + f[2] * r[2]) / det); } return out; };

// ---- the walks
const walk = new Map(); for (const r of data.roads) if (r.f && r.t !== 'steps') for (let i = 0; i + 1 < r.p.length; i++) { const [ax, ay] = r.p[i], [bx, by2] = r.p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by2 - ay))); for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, y = ay + (by2 - ay) * k / n, q = key(x, y); if (!walk.has(q)) walk.set(q, []); walk.get(q).push([x, y]); } }
const starts = (x, y, far = 10) => { const l = []; for (let i = -far; i <= far; i++) for (let j = -far; j <= far; j++) for (const p of walk.get(key(x + i * 4, y + j * 4)) || []) l.push([Math.hypot(p[0] - x, p[1] - y), p]); l.sort((a, b) => a[0] - b[0]); const out = [];
  for (const [, p] of l) { if (out.length > 4) break; if (!out.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 4) && solid.depth(p[0], p[1], R) < 0.01 && !held(...p)) out.push(p); } return out.length || far > 10 ? out : starts(x, y, 24); };
// up the way p from height z: the height at its end, null when a step on it is too high
const climb = (p) => { let z = ground.at(p[0][0], p[0][1], null, SURF.h(...p[0])); for (let i = 1; i < p.length; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.1)); for (let k = 1; k <= n; k++) { z = ground.at(ax + (bx - ax) * k / n, ay + (by - ay) * k / n, null, z); if (ground.wall) return null; } } return z; };
const len = (p) => p.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);

for (const d of list) {
  const E = [d.x + d.nx * d.out, d.y + d.ny * d.out], why = d.why = []; d.end = E;
  if (solid.depth(E[0], E[1], R) > 0.02 || held(...E)) { why.push('stands in something'); }
  const S = starts(...E); let best = null; if (!S.length) why.push('no walk within 100 m');
  else if (!why.length) { // straight there, or over the foot of the steps before the door
    const via = [0, 2, 3.5, 5, 7].map((o) => [E[0] + d.nx * o, E[1] + d.ny * o]).filter((m, i) => !i || (solid.depth(...m, R) < 0.01 && !held(...m) && solid.clear(...m, ...E) && [-1, 1].every((k) => solid.clear(m[0] - d.ny * R * k, m[1] + d.nx * R * k, E[0] - d.ny * R * k, E[1] + d.nx * R * k)))); let any = false;
    all: for (const a of S) for (const m of via) { const p = findPath(solid, a, m, R, { cell: 0.25, pad: 8, max: 250000 }) || findPath(solid, a, m, R, { cell: 0.4, pad: 45, max: 250000 }); if (!p) break; any = true; const q = m === via[0] ? p : [...p, E], z = climb(q); if (z != null) { best = { p: q, z, L: len(q) }; break all; } }
    if (!best) why.push(any ? 'a step too high on the way' : 'no way from the walk'); }
  const z = d.z = best ? best.z : ground.stack(...E)[0]; d.L = best?.L;
  const top = Math.max(-1e9, ...over(d.t, ...E).filter((h) => h > z - 0.5 && h < z + 1.3)); if (!d.kit && !d.b.gq && top > z + 0.13) why.push(`feet ${(top - z).toFixed(2)} m under the drawn floor`);
  if (!d.kit && !d.b.gq && z > SURF.h(...E) + 0.1 && top < z - 0.13) why.push('stands on air');
  const hit = d.b.gq || ELSEWHERE.has(d.id) || d.n === 'Notre Dame Stadium' ? [] : [0.7, 1.2, 1.7].map((h) => [-0.3, 0.3].map((s) => along(d, s, z + h))).flat(); // the baked halls are not among the builders
  if (hit.length) { if (!d.kit && hit.filter((l) => l.some((o) => o > -1.9 && o < 0.3)).length < 3 && !OPENINGS.some((q) => q.id === d.id && q.parts?.every((p) => p.trim.count > 60) && Math.hypot(q.x - d.x, q.y - d.y) < (q.cut ? 1.8 : 1)) && !data.doorKits.some((s) => s.opens && Math.hypot(s.x - d.x, s.y - d.y) < 1)) why.push('no leaf drawn here'); /* a leaf that opens stands in builders of its own */ const f = [0.7, 1.2, 1.7].every((h) => { const [a, b, c, e, g] = [-0.6, -0.3, 0, 0.3, 0.6].map((s) => along(d, s, z + h).some((o) => o > 0.36 && o < 2.4)); return c || (a && b) || (e && g); }); if (f) why.push('something drawn before the leaf, ' + Math.min(...hit.flat().filter((o) => o > 0.36)).toFixed(2) + ' m'); }
}
const id = (d) => `${d.n.slice(0, 40)} (${d.x.toFixed(1)}, ${d.y.toFixed(1)})`, left = (d) => LEFT[d.id]?.some(([x, y]) => Math.hypot(x - d.x, y - d.y) < 1.5), wrong = list.filter((d) => d.why.length);
for (const d of wrong) if (V || !left(d)) console.log(`     ${left(d) ? 'left' : '  '} ${d.kit ? 'portal' : d.plain ? 'plain ' : 'drawn '} ${id(d)} n ${d.nx.toFixed(2)},${d.ny.toFixed(2)}: ${d.why.join('; ')}`);
ok('every door can be walked to', !wrong.some((d) => !left(d)), `${list.length - wrong.length} of ${list.length} doors, ${wrong.filter(left).length} known and left`);
// ---- the doors that open: the walls are open in the doorway, nothing of any hall and no ground shows in the vestibule, and a visitor walks in as far as the inner door and out again over the real steps and walls
{ const { DEEP, SIDE } = await src('signature/openings.js'), { createEngine } = await src('engine.js'), { CLEAR, vestibule, pocketGround } = await src('extras/doors/opening.js'), { DOORS, OWN, find } = await src('extras/doors/doorlist.js'), quiet = [];
  let col = null; const e = createEngine({ base: (x, y) => SURF.h(x, y), walls: () => col }); for (const g of D.porchGrounds(data)) e.addGround(g); for (const s of data.doorKits) if (s.n) e.addSteps(D.portalSteps(s));
  const all = OPENINGS.map((q) => { const s = q.own ? null : data.doorKits.find((k) => k.opens && k.x === q.x && k.y === q.y), z = s ? CLEAR[s.kit][2] : 0, b = by.get(q.id), floor = baseOf(b) + q.up, at = { ...q, floor }; e.addGround(pocketGround(at, q.half, z)); const d = e.registerDoor({ x: q.x + q.nx * z, y: q.y + q.ny * z, out: [q.nx, q.ny], width: q.half * 2, height: q.high, leaves: s?.kit === 'gothic' ? 1 : 2, swing: 'in', max: 90, hold: 1.4, pocket: DEEP + 0.05, beside: q.side, recess: s ? KITS[s.kit].depth - z : q.recess || 0 }); return { q, s, b, floor, n: `${b.n || '#' + b.id} ${s?.kit || 'own'} (${q.x.toFixed(1)}, ${q.y.toFixed(1)})`, d }; });
  col = { polys: e.cutWalls(solids) }; for (const { q, s, b, floor, n, d } of all) { const why = []; let drawn = 0, wall = 0, up = -9; const X = q.half + (q.side ?? SIDE), porch = find(q.id, q.x, q.y)?.[3]?.porch, f = (x, y, z) => { const dx = x - q.x, dy = y - q.y; return [dx * q.t[0] + dy * q.t[1], dx * q.nx + dy * q.ny, z - floor]; };
    const clip = (l, box) => { for (const [k, g, m] of box) { const r = []; l.forEach((a, i) => { const c = l[(i + 1) % l.length], u = g * a[k] - m, v = g * c[k] - m; if (u <= 0) r.push(a); if (u * v < 0) { const w = u / (u - v); r.push(a.map((o, j) => o + (c[j] - o) * w)); } }); l = r; if (l.length < 2) return false; } return true; };
    const room = [[0, 1, X - 0.03], [0, -1, X - 0.03], [1, 1, -(q.back || 0.06) - 0.01], [1, -1, DEEP - 0.05], [2, 1, q.high + 0.2], [2, -1, -0.02]], way = [[0, 1, q.half - 0.03], [0, -1, q.half - 0.03], [1, 1, s ? 0.005 : -0.05], [1, -1, 0.09], [2, 1, q.high - 0.03], [2, -1, -0.02]];
    for (const t of list.find((k) => Math.hypot(k.x - q.x, k.y - q.y) < 1)?.t || []) { const l = [f(t[0], t[1], t[2]), f(t[3], t[4], t[5]), f(t[6], t[7], t[8])]; if (clip(l, room)) drawn++; if (!porch && clip(l, way)) wall++; } if (drawn) why.push(drawn + ' pieces drawn in the vestibule'); if (wall) why.push('the wall runs through the doorway');
    const across = (a, c) => Math.abs(a[1] - c[1]) < 0.12 * Math.abs(a[0] - c[0]) && Math.min(a[0], c[0]) < -X && Math.max(a[0], c[0]) > X; // the front of the hall itself, behind the leaves of a porch: cut out with them
    const RING = 16075176; // the Joyce ring: world.js draws its outline round the holes; the drums of the domes stand inside it, hidden to their eaves
    for (const h of data.buildings) { if ((q.id === RING && h !== b) || Math.abs(h.c[0] - q.x) > 250 || Math.abs(h.c[1] - q.y) > 250) continue; const ws = h.w?.length ? h.w : h.o.map((p, i) => [...p, ...h.o[(i + 1) % h.o.length], 0, h.h || 9]), g = baseOf(h); if (ws.some((v) => !(q.cut && h === b && across(f(v[0], v[1], 0), f(v[2], v[3], 0))) && g + (v[4] || 0) < floor + q.high && g + (v[5] ?? 9) > floor && clip([f(v[0], v[1], floor + 1), f(v[2], v[3], floor + 1)], [[0, 1, X], [0, -1, X], [1, 1, -0.15], [1, -1, DEEP]]))) why.push(`comes out through a wall${h === b ? '' : ' of ' + h.n}`); }
    if (!q.own && (b.gq || (!b.m && b.id !== RING))) why.push('its wall is drawn elsewhere');
    for (let o = 0.1; o < DEEP; o += 0.2) for (let k = -X; k <= X; k += 0.2) up = Math.max(up, SURF.h(q.x + q.t[0] * k - q.nx * o, q.y + q.t[1] * k - q.ny * o) - floor); if (up > -0.03) why.push(`ground ${up.toFixed(3)} m against the floor`);
    for (const o of all) if (o.q !== q && Math.hypot(o.q.x - q.x, o.q.y - q.y) < 6) { const [u, v] = f(o.q.x, o.q.y, floor); if (Math.abs(u) < X + o.q.half + (o.q.side ?? SIDE) && Math.abs(v) < DEEP && o.q.nx * q.nx + o.q.ny * q.ny > -0.9) why.push('its vestibule runs into that of ' + o.n); }
    const P = { x: 0, y: 0, h: 0, speed: 0, level: null }, off = () => (P.x - d.x) * q.nx + (P.y - d.y) * q.ny, side = () => (P.x - d.x) * q.t[0] + (P.y - d.y) * q.t[1], go = (sec, v) => { for (let t = 0; t < sec; t += 1 / 60) { const c = -side() * 2; e.move(q.nx * v + q.t[0] * c, q.ny * v + q.t[1] * c); e.update(1 / 60, P, {}); } };
    let far = 4; while (far > 1.6 && e.solid(null).depth(d.x + q.nx * far, d.y + q.ny * far, R) > 0) far -= 0.2; P.x = d.x + q.nx * far; P.y = d.y + q.ny * far; go(0.1, 0); e.land(P.x, P.y, null); P.x = e.me.x; P.y = e.me.y; go(7, -1.4); const a = off(), z = P.z - floor; go(5, 0); const shut = d.state; go(9, 1.4); const o = off(); go(4, 0); if (!(a < -DEEP + 0.4 && a > -DEEP)) why.push(`gets in to ${a.toFixed(2)} m only`); if (Math.abs(z) > 0.05) why.push(`feet ${z.toFixed(2)} m over the floor`); if (shut !== 'closed') why.push('does not shut behind'); if (o < Math.min(1.3, far - 0.1)) why.push(`gets out to ${o.toFixed(2)} m only`); if (d.state !== 'closed') why.push('stays open');
    if (why.length) quiet.push([n, why]); }
  // the streams of people (src/crowd/campus.js) go on their circuits, up to 2 m to the right of the middle
  { const { makeBlocked, buildCircuits, where } = await src('crowd/routes.js'), blocked = makeBlocked({ rings: [...data.buildings, ...solids.flatMap((k) => (k.o ? [{ o: k.o, hl: k.hl, m: 0.3 }] : (k.segs || []).map((g) => ({ o: g, m: 0.3 }))))], posts: [] }), C = buildCircuits(data, { blocked, layers: [{ within: () => true }] }), o = [0, 0, 0, 0], inside = new Set(); let n = 0;
    for (const c of C.circuits) for (let s = 0; s < c.len; s += 0.4) { where(C, c.base, c.len, s, 0, o); if (!all.some(({ q }) => Math.abs(o[0] - q.x) < 5 && Math.abs(o[1] - q.y) < 5)) continue; for (const lane of [0, 0.5, 1, 1.5, 2]) { where(C, c.base, c.len, s, lane, o); n++; for (const { q, n, d } of all) { const u = (o[0] - d.x) * q.t[0] + (o[1] - d.y) * q.t[1], v = (o[0] - d.x) * q.nx + (o[1] - d.y) * q.ny; if (v < 0 && v > -d.leafLen - 0.3 && Math.abs(u) < q.half + 0.3) inside.add(n); } } }
    ok('nobody in the streams gets into the swing of a leaf', n > 100 && !inside.size, `${n} places near them; ${[...inside].slice(0, 12).join('; ')}`); }
  for (const [n, w] of quiet) console.log(`        ${n}: ${w.join('; ')}`);
  const shut = DOORS.filter((q) => q[3]?.shut); ok('every door that opens lets a visitor in to the inner door and out, and shows nothing but its vestibule', !quiet.length && all.length === DOORS.length - shut.length + 1 + OWN.length, `${all.length - quiet.length} of ${all.length}; ${shut.length} stay shut`);
  const V = vestibule({ w: 0.98, high: 2.34 }); console.log(`     a vestibule has ${V.metal.tris + V.glass.tris} triangles`); }
const halls = data.buildings.filter((b) => b.n && !b.part && !SKIP.test(b.n)), can = (f) => halls.filter((b) => list.some((d) => d.id === b.id && !d.why.length && f(d))).length, late = (d) => DRAWN.some((q) => q[0] === d.id && Math.hypot(q[2] - d.x, q[3] - d.y) < 0.3);
ok('the doors of src/signature/drawndoors.js are all in the list', DRAWN.every((q) => data.doors.some((d) => d[5] === q[0] && Math.hypot(d[0] - q[2], d[1] - q[3]) < 1.7)), `${DRAWN.length} doors`);
console.log(`     named halls with a door that can be reached: ${can(() => true)} of ${halls.length}; without the drawn doors ${can((d) => !late(d))}`);
if (process.argv.includes('-d')) for (const d of wrong) { // what stands there: for whoever mends it
  const near = solids.map((c) => [new Solid([c]).depth(d.end[0], d.end[1], 1.4), c]).filter((q) => q[0] > 0.01).sort((a, b) => b[0] - a[0]).slice(0, 5).map(([k, c]) => (1.4 - k).toFixed(2) + ' ' + (c.n || '') + (c.id ? '#' + c.id : '') + (c.segs ? ' segs' + c.segs.length : ' ring' + c.o.length)); let free = d.out; while (free < 8 && solid.depth(d.x + d.nx * free, d.y + d.ny * free, R) > 0.01) free += 0.1;
  const prof = (s) => { const X = d.x - d.ny * s, Y = d.y + d.nx * s; return [0.3, 0.6, 0.9, 1.2, 1.5, 1.8, 2.1, 2.5, 3, 3.5, 4].map((o) => { const x = X + d.nx * o, y = Y + d.ny * o, g = SURF.h(x, y), t = Math.max(...over(d.t, x, y).filter((h) => h > g - 0.6 && h < g + 2.6), -99), f = ground.stack(x, y)[0]; return (t > -99 ? (t - g).toFixed(2) : '-') + (f > g + 0.03 ? '/' + (f - g).toFixed(2) : '') + (solid.depth(x, y, 0.05) > 0 ? '#' : ''); }).join(' '); };
  if (!d.kit) for (const s of [0, -1.2, 1.2]) console.log('      height drawn/walked, # solid; s ' + s + ': ' + prof(s));
  if (/before/.test(d.why)) for (const h of [0.7, 1.2, 1.7]) console.log('      drawn at height ' + h + ': ' + [-0.6, -0.3, 0, 0.3, 0.6].map((s) => along(d, s, d.z + h).filter((o) => o > -1.5 && o < 2.5).map((o) => o.toFixed(2)).sort().join(',')).join(' | '));
  console.log('  ? ' + id(d), 'free from', free.toFixed(1), '| z', d.z.toFixed(2), 'ground', SURF.h(...d.end).toFixed(2), 'base', baseOf(d.b).toFixed(2), 'drawn', over(d.t, ...d.end).map((h) => h.toFixed(2)).slice(0, 5).join(' '), '|', near.join(' ; ')); }
if (process.argv.includes('-l')) for (const d of list) if (late(d) || d.id === 16075175) console.log('  @ ' + [d.n, ...d.end.map((v) => v.toFixed(1)), d.z.toFixed(2)].join('|')); // where a walk test may stand
if (V) console.log('     without a door: ' + halls.filter((b) => !list.some((d) => d.id === b.id)).map((b) => b.n).join(', '));
process.exit(bad ? 1 : 0);
