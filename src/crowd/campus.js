// The game-day crowd on the campus: who stands where comes from src/people.js (tailgates, groups on the lawns, places kept by the dressing),
// this file adds the queues at the stadium gates and the people on the walks, and hands everybody to masses.js.
// How many by default, per quality; ?crowd=50000 in the address asks for another number (the stands are apart: extras/stadium/crowd.js).
import { makeMasses, LEVELS } from './masses.js';
import { makeBlocked, buildCircuits, random } from './routes.js';
import { buildFlow } from './flow.js';
import { makePlanted, stepAside, keepOff } from './planted.js';
import { party } from './party.js';
import { makePlay } from './play.js';

export const TOTAL = { ultra: 20000, high: 14000, low: 8000, lite: 3000 }, WALKING = 0.45;
export function fillCampus({ data, kit, scene, renderer, sunDir, TER, quality, total, standing, colliders, cars, gates, centre, quad, from, games = [], beds = null, onWalk = () => false }) {
  const rnd = random(47), level = LEVELS[quality] || LEVELS.ultra, water = data.areas.filter((a) => a.t === 'water' || a.t === 'fountain').map((w) => ({ ...w, m: 0.8 })), dist = (x, y, p) => Math.hypot(x - p[0], y - p[1]), D = (x, y) => Math.min(dist(x, y, centre), dist(x, y, quad) + 60);
  const things = []; for (const c of colliders) if (c.o) things.push({ o: c.o, hl: c.hl, m: 0.3 }); else for (const s of c.segs || []) things.push({ o: s, m: 0.3 });
  for (const g of games) if (g.b) { const dx = g.b[0] - g.a[0], dy = g.b[1] - g.a[1], l = Math.hypot(dx, dy), u = dx / l, v = dy / l; things.push({ o: [[-0.6, -0.5], [l + 0.6, -0.5], [l + 0.6, 0.5], [-0.6, 0.5]].map(([a, b]) => [g.a[0] + u * a - v * b, g.a[1] + v * a + u * b]), m: 0.3 }); } // nobody walks through a ball game
  const posts = [...data.trees.map((t) => ({ x: t[0], y: t[1], r: 0.45 })), ...data.props.filter((p) => p.k !== 'gate').map((p) => ({ x: p.x, y: p.y, r: 0.45 }))], parked = cars.map(([x, y, a]) => { const c = Math.cos(a), s = Math.sin(a); return { m: 0.15, o: [[2.4, 0.95], [-2.4, 0.95], [-2.4, -0.95], [2.4, -0.95]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]) }; });
  const planted = makePlanted(beds || {}), wet = makeBlocked({ rings: water.map((w) => ({ ...w, m: 0.3 })) }), solid = makeBlocked({ rings: [...data.buildings, ...water, ...things, ...parked], posts }), blocked = (x, y) => solid(x, y) || planted(x, y, 0.35);
  const routes = buildCircuits(data, { blocked, height: (x, y) => TER.h(x, y) + 0.01, layers: [{ within: (x, y) => D(x, y) < 380 }, { within: (x, y) => D(x, y) < 900 }, { within: (x, y) => x > -1900 && x < 1100 && y > -1150 && y < 1000 }] });
  // before kick-off most people are on their way in: open lines to the gates (flow.js) share the texture of the circuits
  const flow = buildFlow(data, { blocked, height: (x, y) => TER.h(x, y) + 0.01, gates: gates || [], centre, base0: routes.count, lines: quality === 'lite' ? 70 : 170, pulls: [{ x: quad[0] + 1, y: quad[1] - 38, w: 26 }, { x: quad[0] - 14, y: quad[1] - 20, w: 9 }, ...(from || [])] });
  if (flow.count) { const d = new Float32Array(routes.data.length + flow.data.length); d.set(routes.data); d.set(flow.data, routes.data.length); routes.data = d; routes.count += flow.count; }
  const lines = [...routes.circuits, ...flow.circuits]; for (const c of lines) c.samples = routes.data.subarray(c.base * 4, (c.base + c.len) * 4); const kept = keepOff(lines, (x, y, m) => planted(x, y, m) || wet(x, y));
  // places kept by tailgates and dressing (P.set) may touch what they belong to, but nobody's place is in a bed
  const aside = stepAside(standing, (x, y, P) => (P.set ? planted(x, y) : blocked(x, y) || (onWalk(x, y) && !onWalk(P.x, P.y)))); standing = aside.people;
  const masses = makeMasses({ kit, renderer, scene, routes, sunDir, max: standing.length + Math.ceil(total * WALKING) + 1500, level }), left = { blocked: aside.dropped, moved: aside.moved, narrowed: kept.cut, closed: kept.off, queue: 0 };
  for (const P of standing) { masses.stand(P.x, P.y, TER.h(P.x, P.y), P.h, P.act, { role: P.role, up: P.up || 0, seat: P.seat, phase: P.sync ?? null }); }

  // ---- queues at the open gates: lanes that start 2 m before the opening, two abreast here and there, fraying towards the end
  for (const [, gx, gy, nx, ny] of gates || []) for (const lane of [-3.2, -1.1, 1.1, 3.2]) {
    const n = Math.round((12 + rnd() * 16) * (quality === 'lite' ? 0.4 : 1)); let d = 2, bend = 0;
    for (let i = 0; i < n; i++) { d += 0.62 + rnd() * 0.45 + (rnd() < 0.1 ? 0.8 : 0); bend += (rnd() - 0.5) * 0.12 * Math.min(1, i / 8); for (const s of rnd() < 0.3 ? [-0.33, 0.33] : [0]) { const o = lane * (1 + d * 0.02) + bend + s + (rnd() - 0.5) * 0.16, x = gx + nx * d - ny * o, y = gy + ny * d + nx * o; if (blocked(x, y)) continue; const u = rnd(); left.queue++; masses.stand(x, y, TER.h(x, y), Math.atan2(-nx, ny) + (rnd() - 0.5) * (u < 0.3 ? 1.9 : 0.5), u < 0.12 ? 'phone' : u < 0.3 ? 'talk' : 'idle'); } }
  }

  // ---- on the walks: parties follow one another in loose trains of nearly the same pace, with empty stretches between them. Most are on the lines to
  // the gates, the others stroll round the circuits
  const all = Math.round(Math.max(total * 0.4, Math.min(total * WALKING, total - masses.count))), // however full the car parks are, the streams to the gates stay
     stroll = flow.count ? 0.24 : 1; const fill = (C, k, home) => { const sum = C.reduce((s, c) => s + c.len, 0); if (!sum) return;
    while (k > 0) { let r = rnd() * sum, c = C[0]; for (c of C) if ((r -= c.len) <= 0) break; let s = rnd() * c.len; const lead = party(rnd, { home }); for (let j = 1 + (rnd() * rnd() * 7 | 0), q = lead; j > 0 && k > 0; j--) { masses.walk(c, s, q); k -= q.who.length; s -= Math.max(...q.who.map((w) => w.back)) + 1.6 + rnd() * rnd() * 11; q = party(rnd, { home }); q.speed += (lead.speed - q.speed) * 0.7; } } };
  [0.5, 0.36, 0.14].forEach((v, l) => fill(routes.circuits.filter((c) => c.layer === l), all * stroll * v, false)); const back = 0.12; if (flow.count) { fill(flow.circuits.filter((c) => !c.home), all * (1 - stroll) * (1 - back), false); fill(flow.circuits.filter((c) => c.home), all * (1 - stroll) * back, true); }
  masses.build(); const h = (p) => [p[0], p[1], TER.h(p[0], p[1]), p[2]], play = makePlay(kit, scene, games.map((g) => ({ phase: g.phase, a: h(g.a), ...(g.b ? { b: h(g.b) } : { to: [g.to[0], TER.h(g.to[0], g.to[1]) + 0.3, -g.to[1]] }) })));
  return { masses, routes, flow, play, blocked, planted, left };
}
