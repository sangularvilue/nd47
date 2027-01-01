// The game-day crowd on the campus: who stands where comes from src/people.js (tailgates, groups on the lawns, places kept by the dressing),
// this file adds the queues at the stadium gates and the people on the walks, and hands everybody to masses.js.
// How many by default, per quality; ?crowd=50000 in the address asks for another number (the stands are apart: extras/stadium/crowd.js).
import { PLACES } from '../extras/dressing/places.js';
import { makeMasses, LEVELS } from './masses.js'; import { sight } from './horseshoe.js';
import { makeBlocked, circuitSteps, random } from './routes.js';
import { flowSteps } from './flow.js';
import { breather } from '../breath.js';
import { makePlanted, stepAside, keepOff, dodge, detour } from './planted.js';
import { drawTogether } from './draw.js';
import { party } from './party.js';
import { share, stream, strollers } from './streams.js';
import { reasons, streetOf } from './reasons.js';
import { makeGather } from './gather.js';
import { isSit, GRASS } from './acts.js';
import { SURF } from '../surface.js';
import { GROUND } from '../ground.js';
import { onCampus } from '../signature/edge.js';
import { makePlay } from './play.js';
import { ENCLOSURE, hush } from './devout.js';
import { makeAloof } from './aloof.js';

const SOUTH = [['S', 440, -661.8, 0, -1, 12], ['S', 433.3, -661.8, 0, -1, 12], ['S', 446.7, -661.8, 0, -1, 12]];
export const TOTAL = { ultra: 20000, high: 14000, low: 8000, lite: 3000 }, WALKING = 0.45;
const FULL = 1.32, EXTRA = 0.035, MARCH = [[21, -72], [19, -120], [18, -160]]; // share of the total that comes on top on the main walk; where it begins
// is anybody within r metres? list: { x, y }; add() puts down one more
export function apart(list, r) { const g = new Map(), k = (x, y) => Math.floor(x) * 65536 + Math.floor(y), f = (x, y) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const p of g.get(k(x + a, y + b)) || []) if (Math.hypot(p.x - x, p.y - y) < r) return true; return false; }; f.add = (p) => { const q = k(p.x, p.y); if (!g.has(q)) g.set(q, []); g.get(q).push(p); }; list.forEach(f.add); return f; }
export async function fillCampus({ data, kit, scene, renderer, sunDir, TER, quality, total, standing, colliders, cars, gates, centre, quad, from, units = [], games = [], beds = null, spots = [], onWalk = () => false }) {
  // the south doors: three pairs under the tents before Joyce Drive. Queues are short there, the street begins 14 m out
  if (gates?.length) { const ring = gates.ring; gates = [...gates, ...SOUTH]; gates.ring = ring; }
  const breath = breather(), steps = async (g) => { for (;;) { const r = g.next(); if (r.done) return r.value; await breath(); } }, rnd = random(47), level = LEVELS[quality] || LEVELS.ultra, water = data.areas.filter((a) => a.t === 'water' || a.t === 'fountain').map((w) => ({ ...w, m: 0.8 })), dist = (x, y, p) => Math.hypot(x - p[0], y - p[1]), D = (x, y) => Math.min(dist(x, y, centre), dist(x, y, quad) + 60);
  const things = []; for (const c of colliders) if (c.o) { const [w, h] = [0, 1].map((k) => Math.max(...c.o.map((p) => p[k])) - Math.min(...c.o.map((p) => p[k]))); things.push({ o: c.o, hl: c.hl, m: Math.hypot(w, h) < 3.5 && Math.hypot(w, h) > 1.2 ? 0.52 : 0.3 }); } /* a barrier or a bench is thinner than the metre between two samples of a walk: it was stepped over */ else for (const s of c.segs || []) things.push({ o: s, m: 0.3 });
  things.push({ o: ENCLOSURE, m: 0.2 }, { o: [[-204.5, -175], [-197, -175], [-197, -167.5], [-204.5, -167.5]], m: 0.3 }); // the enclosure, and Bond Hall's front steps
  const aloof = makeAloof({ data, colliders }), halls = data.buildings.filter((b) => !(Array.isArray(b.m) && b.m.length)); // those made of boxes come as colliders, their porches are open
  for (const g of games) if (g.b) { const dx = g.b[0] - g.a[0], dy = g.b[1] - g.a[1], l = Math.hypot(dx, dy), u = dx / l, v = dy / l; things.push({ o: [[-0.6, -0.5], [l + 0.6, -0.5], [l + 0.6, 0.5], [-0.6, 0.5]].map(([a, b]) => [g.a[0] + u * a - v * b, g.a[1] + v * a + u * b]), m: 0.3 }); } // nobody walks through a ball game
  const posts = [...data.trees.map((t) => ({ x: t[0], y: t[1], r: 0.45 })), ...data.props.filter((p) => p.k !== 'gate').map((p) => ({ x: p.x, y: p.y, r: 0.45 }))], parked = cars.map(([x, y, a]) => { const c = Math.cos(a), s = Math.sin(a); return { m: 0.15, o: [[2.4, 0.95], [-2.4, 0.95], [-2.4, -0.95], [2.4, -0.95]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]) }; });
  const planted = makePlanted(beds || {}), wet = makeBlocked({ rings: water.map((w) => ({ ...w, m: 0.3 })) }), solid = makeBlocked({ rings: [...data.buildings, ...water, ...things, ...parked], posts }), blocked = (x, y) => solid(x, y) || planted(x, y, 0.35);
  await breath(); const routes = await steps(circuitSteps(data, { blocked, height: SURF.at, layers: [{ within: (x, y) => D(x, y) < 380 && onCampus(data, x, y) }, { within: (x, y) => D(x, y) < 900 && onCampus(data, x, y) }, { within: (x, y) => onCampus(data, x, y) }] }));
  // before kick-off most people are on their way in: open lines to the gates (flow.js) share the texture of the circuits
  await breath(); const flow = await steps(flowSteps(data, { blocked, height: SURF.at, gates: gates || [], centre, base0: routes.count, lines: quality === 'lite' ? 70 : 170, pulls: [{ x: quad[0] + 1, y: quad[1] - 38, w: 26 }, { x: quad[0] - 14, y: quad[1] - 20, w: 9 }, ...(from || []), { x: 66, y: -880, w: 26 }, { x: 34, y: -600, w: 14 }, { x: 655, y: -648, w: 12 }] })); // the main circle, the avenue, the south doors of the Joyce Center
  // the main walk: from the Dome and the Basilica down God Quad and across to the stadium, the way everybody takes on such a morning. Lines of their own, so that the others stay as they are
  await breath(); const small = quality === 'lite', march = flow.count ? await steps(flowSteps(data, { blocked, height: SURF.at, gates, centre, base0: routes.count + flow.count, lines: small ? 10 : 26, back: 0.1, seed: 47, pulls: MARCH.map(([x, y]) => ({ x, y, w: 1e4 })) })) : { count: 0, circuits: [] };
  for (const c of march.circuits) { const b = (c.base - routes.count - flow.count) * 4; c.samples = march.data.subarray(b, b + c.len * 4); } for (const c of march.circuits) { await breath(); dodge([c], blocked, SURF.at); } // round trunks, lamps and beds, before the texture is written
  for (const f of [flow, march]) if (f.count) { const d = new Float32Array(routes.data.length + f.data.length); d.set(routes.data); d.set(f.data, routes.data.length); routes.data = d; routes.count += f.count; }
  let ring = null; if (gates?.ring && quality !== 'lite') { const { pts, h, w } = gates.ring, d = new Float32Array(routes.data.length + pts.length * 4); d.set(routes.data); pts.forEach((p, i) => d.set([p[0], p[1], h, w], routes.data.length + i * 4)); ring = { base: routes.count, len: pts.length, layer: 9 }; routes.data = d; routes.count += pts.length; ring.samples = d.subarray(ring.base * 4); } // round the concourse of the stadium
  await breath(); const lines = [...routes.circuits, ...flow.circuits, ...march.circuits]; for (const c of lines) c.samples = routes.data.subarray(c.base * 4, (c.base + c.len) * 4); const round = { made: 0, left: 0 }, kept = { cut: 0, off: 0 };
  for (const c of flow.circuits) { await breath(); const r = detour([c], (x, y) => planted(x, y, 0.3) || wet(x, y), (x, y) => solid(x, y) || planted(x, y, 0.6), SURF.at); round.made += r.made; round.left += r.left; }
  for (const c of lines) { await breath(); const r = keepOff([c], (x, y, m) => planted(x, y, m) || wet(x, y)); kept.cut += r.cut; kept.off += r.off; } keepOff(march.circuits, solid, 0.1); // where the line cannot move far enough its people draw together
  await breath(); const left_ = {}; let drawn = null; const within = (x, y, o) => { let c = false; for (let i = 0, j = o.length - 1; i < o.length; j = i++) if (o[i][1] > y !== o[j][1] > y && x < ((o[j][0] - o[i][0]) * (y - o[i][1])) / (o[j][1] - o[i][1]) + o[i][0]) c = !c; return c; };
  // places kept by tailgates and dressing (P.set) may touch what they belong to, but nobody's place is in a bed
  standing = standing.filter((P) => onCampus(data, P.x, P.y) // nobody past the edge of campus
    && (P.set || P.at || P.sync != null || P.role === 'guard' || dist(P.x, P.y, [quad[0], quad[1] - 10]) > 75 || Math.abs(Math.sin(Math.floor(P.x / 7) * 12.9898 + Math.floor(P.y / 7) * 78.233) * 43758.5453) % 1 > 0.4)); // the library lawn does not hold everybody: two parties in five are somewhere else (reasons.js)
  await breath(); const aside = stepAside(standing, (x, y, P) => (P.set ? planted(x, y) : blocked(x, y) || (!P.up && !P.at && P.sync == null && P.role !== 'guard' && aloof(x, y)) || (onWalk(x, y) && !onWalk(P.x, P.y)))); standing = aside.people;
  { const away = (x, y) => { for (let k = 0; k < 8; k++) if (onWalk(x + Math.cos(k * 0.785) * 3.5, y + Math.sin(k * 0.785) * 3.5)) return false; return !onWalk(x, y); }, rr = random(1842), lawn = data.areas.filter((a) => a.t === 'grass').map((a) => ({ o: a.o, b: a.o.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9]) })), green = (x, y) => lawn.some((l) => x > l.b[0] && y > l.b[1] && x < l.b[2] && y < l.b[3] && within(x, y, l.o));
    drawn = drawTogether(standing, { rnd: rr, loose: (P) => !P.set && P.sync == null && !P.at && !P.up && !P.seat && !isSit(P.act) && !['ground', 'toss', 'bag', 'direct'].includes(P.act) && P.role !== 'guard' && green(P.x, P.y) && away(P.x, P.y), free: (x, y) => !blocked(x, y) && !aloof(x, y) && !hush(x, y) && !SURF.kerb(x, y) && away(x, y) }); } // on the quads
  // nobody lingers with a foot on the kerb stone or inside a table, a grill or a bin: half a step to the side is enough
  await breath(); { const inside = makeBlocked({ rings: [...halls, ...things].map((r) => ({ ...r, m: 0.02 })) }), bad = (x, y) => SURF.kerb(x, y) || inside(x, y); for (const P of standing) { if (isSit(P.act) || P.up || !bad(P.x, P.y)) continue; const near = !P.set && P.role !== 'guard' && aloof; const by = standing.filter((O) => O !== P && Math.abs(O.x - P.x) < 1.6 && Math.abs(O.y - P.y) < 1.6);
    find: for (let r = 0.2; r < 1.3; r += 0.15) for (let k = 0; k < 12; k++) { const x = P.x + Math.cos(k * 0.5236) * r, y = P.y + Math.sin(k * 0.5236) * r; if (bad(x, y) || planted(x, y) || (near && near(x, y)) || by.some((O) => Math.hypot(O.x - x, O.y - y) < 0.42)) continue; P.x = x; P.y = y; break find; } } }
  // no two in one place: whoever came second takes half a step to where there is room
  await breath(); { const inside = makeBlocked({ rings: [...halls, ...things].map((q) => ({ ...q, m: 0.1 })), posts }), at = [...standing].sort((a, b) => !!b.set - !!a.set), done = []; let near = apart(done, 0.5); left_.close = 0;
    for (const P of at) { if (!isSit(P.act) && !P.up && near(P.x, P.y)) find: for (let r = 0.2; r < 1.6; r += 0.15) for (let k = 0; k < 12; k++) { const x = P.x + Math.cos(k * 0.5236) * r, y = P.y + Math.sin(k * 0.5236) * r; if (near(x, y) || inside(x, y) || (!P.set && aloof(x, y)) || planted(x, y) || SURF.kerb(x, y)) continue; P.x = x; P.y = y; left_.close++; break find; } near.add(P); } }
  // whoever is by themselves has a reason to be: a message, a call, a picture. Nobody talks to the air or just hangs their arms
  await breath(); { const r = random(977); for (const P of standing) { if (!['idle', 'wait', 'listen', 'talk', 'laugh', 'drink'].includes(P.act) || P.role === 'guard' || P.at || P.sync != null || P.up || standing.some((O) => O !== P && Math.abs(O.x - P.x) < 2.3 && Math.abs(O.y - P.y) < 2.3)) continue; const u = r(); P.act = P.role === 'child' ? 'wave' : u < 0.62 ? 'phone' : u < 0.8 ? 'call' : 'photo'; } }
  // close to a walk only those stand whose hair bears it (acts.js)
  await breath(); const path = new Set(), pk = (x, y) => Math.floor(x / 3) * 65536 + Math.floor(y / 3); for (const c of lines) for (let k = 0; k < c.len; k += 2) { const x = c.samples[k * 4], y = c.samples[k * 4 + 1]; for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) path.add(pk(x + a * 3, y + b * 3)); }
  const beside = (x, y) => { for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) path.add(pk(x + a * 3, y + b * 3)); }; for (const r of data.roads) if (r.f) r.p.forEach((q, i) => { if (!i) return; const [x, y] = r.p[i - 1], n = Math.ceil(Math.hypot(q[0] - x, q[1] - y) / 2) || 1; for (let k = 0; k <= n; k++) beside(x + (q[0] - x) * k / n, y + (q[1] - y) * k / n); });
  for (const p of data.props) if (p.k === 'bench' || p.k === 'gate') beside(p.x, p.y);
  const byWay = (x, y) => path.has(pk(x, y)) || dist(x, y, [-104, 6]) < 40 || (gates || []).some((g) => dist(x, y, [g[1], g[2]]) < 60); // the Grotto and the gates as a whole
  await breath(); const masses = makeMasses({ kit, renderer, scene, routes, sunDir, max: standing.length + Math.ceil(total * (WALKING + EXTRA)) + total * (FULL - 1) + 1500 | 0, level, blocked, sight, stays: (x, y, G) => !SURF.kerb(x, y) && (!onWalk(x, y) || onWalk(G.x, G.y)) }), left = { ...left_, blocked: aside.dropped, moved: aside.moved, narrowed: kept.cut, closed: kept.off, rounded: round.made, across: round.left, queue: 0, march: 0, gathered: 0 }, still = standing.map((P) => ({ x: P.x, y: P.y }));
  for (const P of standing) { await breath(); masses.stand(P.x, P.y, P.z ?? SURF.feet(P.x, P.y, P.h), P.h, P.act, { role: P.role, up: P.up || (P.act === 'ground' ? GRASS : 0), /* in the grass, not on its tips */ seat: P.seat, phase: P.sync ?? null, at: P.at, close: !!P.set || byWay(P.x, P.y) }); }
  if (quality !== 'lite') GROUND.maps?.tread?.(standing); // the lawn under their feet

  // ---- queues at the open gates: lanes that start 2 m before the opening, two abreast here and there, fraying towards the end
  const taken2 = apart(still.slice(), 0.6);
  await breath(); for (const [, gx, gy, nx, ny, far = 99] of gates || []) for (const lane of far < 99 ? [-1.1, 1.1] : [-3.2, -1.1, 1.1, 3.2]) {
    const n = Math.round((12 + rnd() * 16) * (quality === 'lite' ? 0.4 : 1)); let d = 2, bend = 0;
    for (let i = 0; i < n; i++) { d += 0.62 + rnd() * 0.45 + (rnd() < 0.1 ? 0.8 : 0); if (d > far) break; bend += (rnd() - 0.5) * 0.12 * Math.min(1, i / 8); for (const s of rnd() < 0.3 ? [-0.33, 0.33] : [0]) { const o = lane * (1 + d * 0.02) + bend + s + (rnd() - 0.5) * 0.16, x = gx + nx * d - ny * o, y = gy + ny * d + nx * o; if (blocked(x, y) || SURF.kerb(x, y) || taken2(x, y)) continue; const u = rnd(); left.queue++; still.push({ x, y }); { const a = Math.atan2(-nx, ny) + (rnd() - 0.5) * (u < 0.3 ? 1.9 : 0.5); masses.stand(x, y, SURF.feet(x, y, a), a, u < 0.12 ? 'phone' : u < 0.3 ? 'talk' : 'idle', { close: true }); } } }
  }

  // ---- on the walks: every party by itself, never one train behind the other (streams.js). Most are on the lines to
  // the gates, the others stroll round the circuits
  const all = Math.round(Math.max(total * 0.4, Math.min(total * WALKING, total - masses.count))), // however full the car parks are, the streams to the gates stay
     stroll = flow.count ? 0.24 : 1; const taken = new Map(), likes = (x, y) => (x > -10 && x < 80 && y > -930 && y < -340 ? 1 : 0.22) /* up the avenue towards the Dome, where everybody arrives */, fill = (C, k, home) => strollers(C, k, { rnd, party, walk: masses.walk, home, taken, likes });
  await breath(); [0.5, 0.36, 0.14].forEach((v, l) => fill(routes.circuits.filter((c) => c.layer === l), all * stroll * v, false)); const came = (C, k, home) => stream(C, share(C, k, { gates, most: small ? 1.8 : 3.6 * (home ? 0.15 : 1) }), { rnd, party, walk: masses.walk, home, taken });
  // those who come in and those of the main walk share the same paths, so they are counted together
  await breath(); if (flow.count) { const C = [...flow.circuits, ...march.circuits], k = Math.min(all * (1 - stroll) + total * EXTRA, total * 0.16); /* the lines would hold more, but then nobody is left to stand anywhere for a reason */ left.march = came(C.filter((c) => !c.home), k, false) + came(C.filter((c) => c.home), k * 0.12, true); }
  // ---- the main walk and the gates get groups of their own beside them, after everybody else has a place
  await breath(); if (march.count) { const r = random(1887);
    const solidly = (x, y) => !PLACES.some((v) => v.keep && (v.x - x) ** 2 + (v.y - y) ** 2 < (v.keep + 1.2) ** 2) && !blocked(x, y) && !aloof(x, y) && !planted(x, y, 0.5) && !SURF.kerb(x, y) && !hush(x, y) && !street(x, y), street = streetOf(data), gather = makeGather({ lines, others: still, free: solidly }), put = (...a) => { for (const p of gather(...a)) { left.gathered++; still.push(p); masses.stand(p.x, p.y, SURF.feet(p.x, p.y, p.h), p.h, p.act, { role: p.child ? 'child' : '', sex: p.sex, up: p.act === 'ground' ? GRASS : 0, close: byWay(p.x, p.y) }); } };
    for (const [, gx, gy, nx, ny] of gates) for (let i = 0; i < (small ? 5 : 14); i++) { const d = 5 + r() * 26, o = (r() < 0.5 ? -1 : 1) * (5.5 + r() * 9); put(gx + nx * d - ny * o, gy + ny * d + nx * o, Math.atan2(-nx, ny), r, 3); } // beside the queues
    // beside the walk, wherever it goes: more of them near its beginning, where people meet
    for (let i = 0; i < (small ? 24 : 80); i++) { await breath(); const c = march.circuits[(r() * march.circuits.length) | 0], k = 4 + Math.floor((c.len - 40) * r() ** 1.3), t = (c.home ? c.len - 1 - k : k), d = c.samples, a = t * 4, ux = d[a + 4] - d[a], uy = d[a + 5] - d[a + 1], l = Math.hypot(ux, uy) || 1, o = (r() < 0.5 ? -1 : 1) * (3 + r() * 4.5); put(d[a] + uy / l * o, d[a + 1] - ux / l * o, Math.atan2(ux, -uy), r, 2.5); }
    // ---- and whoever is still missing is somewhere for a reason (reasons.js): one place after the other gets its share of them
    const missing = Math.max(0, Math.round(total * (small ? 1.1 : FULL)) - masses.count), why = left.why = {}, rr = random(733); for (const w of reasons(data, { units, gates, ways: march.circuits.filter((c) => !c.home), quad, near: centre })) { const n0 = left.gathered, want = n0 + missing * w.share; for (let t = 0; t < missing && left.gathered < want; t++) { if (!(t & 15)) await breath(); const p = w.next(rr); if (p) put(p[0], p[1], p[2], rr, p[4], p[3]); } why[w.name] = left.gathered - n0; }
    if (ring) fill([ring], 240, false);
    // the smaller walks between the halls and round the lakes: couples and families in no hurry, over and above the count, or they lie empty all morning
    if (!small) [[1, 0.016], [2, 0.036]].forEach(([l, k]) => fill(routes.circuits.filter((c) => c.layer === l), Math.round(total * k), false));
    flow.circuits.push(...march.circuits); }
  if (quality !== 'lite') left.dry = GROUND.maps?.drain?.([...still, ...spots], things).length;
  left.drawn = drawn; masses.build(); const h = (p) => [p[0], p[1], SURF.feet(...p), p[2]], play = makePlay(kit, scene, games.map((g) => ({ phase: g.phase, a: h(g.a), ...(g.b ? { b: h(g.b) } : { to: [g.to[0], SURF.h(g.to[0], g.to[1]) + 0.3, -g.to[1]] }) })));
  return { masses, routes, flow, play, blocked, planted, left };
}
