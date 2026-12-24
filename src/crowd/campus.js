// The game-day crowd on the campus: who stands where comes from src/people.js (tailgates, groups on the lawns, places kept by the dressing),
// this file adds the queues at the stadium gates and the people on the walks, and hands everybody to masses.js.
// How many by default, per quality; ?crowd=50000 in the address asks for another number (the stands are apart: extras/stadium/crowd.js).
import { makeMasses, LEVELS } from './masses.js';
import { makeBlocked, buildCircuits, random } from './routes.js';

export const TOTAL = { ultra: 20000, high: 14000, low: 8000, lite: 3000 }, WALKING = 0.45;
export function fillCampus({ data, kit, scene, renderer, sunDir, TER, quality, total, standing, colliders, cars, gates, centre, quad }) {
  const rnd = random(47), level = LEVELS[quality] || LEVELS.ultra, water = data.areas.filter((a) => a.t === 'water' || a.t === 'fountain').map((w) => ({ ...w, m: 0.8 })), dist = (x, y, p) => Math.hypot(x - p[0], y - p[1]), D = (x, y) => Math.min(dist(x, y, centre), dist(x, y, quad) + 60);
  const things = []; for (const c of colliders) if (c.o) things.push({ o: c.o, hl: c.hl, m: 0.3 }); else for (const s of c.segs || []) things.push({ o: s, m: 0.3 });
  const posts = [...data.trees.map((t) => ({ x: t[0], y: t[1], r: 0.45 })), ...data.props.filter((p) => p.k !== 'gate').map((p) => ({ x: p.x, y: p.y, r: 0.45 }))], parked = cars.map(([x, y, a]) => { const c = Math.cos(a), s = Math.sin(a); return { m: 0.15, o: [[2.4, 0.95], [-2.4, 0.95], [-2.4, -0.95], [2.4, -0.95]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]) }; });
  const blocked = makeBlocked({ rings: [...data.buildings, ...water, ...things, ...parked], posts });
  const routes = buildCircuits(data, { blocked, height: (x, y) => TER.h(x, y) + 0.01, layers: [{ within: (x, y) => D(x, y) < 380 }, { within: (x, y) => D(x, y) < 900 }, { within: (x, y) => x > -1900 && x < 1100 && y > -1150 && y < 1000 }] });
  const masses = makeMasses({ kit, renderer, scene, routes, sunDir, max: Math.max(total, standing.length) + 1500, level }), left = { blocked: 0, queue: 0 };
  for (const P of standing) { if (!P.set && blocked(P.x, P.y)) { left.blocked++; continue; } masses.stand(P.x, P.y, TER.h(P.x, P.y), P.h, P.act, { role: P.role, up: P.up || 0 }); }

  // ---- queues at the open gates: lanes that start 2 m before the opening, two abreast here and there, fraying towards the end
  for (const [, gx, gy, nx, ny] of gates || []) for (const lane of [-3.2, -1.1, 1.1, 3.2]) {
    const n = Math.round((12 + rnd() * 16) * (quality === 'lite' ? 0.4 : 1)); let d = 2, bend = 0;
    for (let i = 0; i < n; i++) { d += 0.62 + rnd() * 0.45 + (rnd() < 0.1 ? 0.8 : 0); bend += (rnd() - 0.5) * 0.12 * Math.min(1, i / 8); for (const s of rnd() < 0.3 ? [-0.33, 0.33] : [0]) { const o = lane * (1 + d * 0.02) + bend + s + (rnd() - 0.5) * 0.16, x = gx + nx * d - ny * o, y = gy + ny * d + nx * o; if (blocked(x, y)) continue; const u = rnd(); left.queue++; masses.stand(x, y, TER.h(x, y), Math.atan2(-nx, ny) + (rnd() - 0.5) * (u < 0.3 ? 1.9 : 0.5), u < 0.12 ? 'phone' : u < 0.3 ? 'talk' : 'idle'); } }
  }

  // ---- on the walks: parties follow one another in loose trains of the same pace, with empty stretches between them
  const share = [0.5, 0.36, 0.14], walking = Math.round(total * WALKING); for (let l = 0; l < 3; l++) {
    const C = routes.circuits.filter((c) => c.layer === l), sum = C.reduce((s, c) => s + c.len, 0); if (!sum) continue;
    for (let k = walking * share[l]; k > 0;) { let r = rnd() * sum, c = C[0]; for (c of C) if ((r -= c.len) <= 0) break; let s = rnd() * c.len; const pace = 1.05 + rnd() * 0.4; for (let j = 1 + (rnd() * rnd() * 9 | 0); j > 0 && k > 0; j--) { const z = rnd() < 0.36 ? 1 : rnd() < 0.72 ? 2 : 3; masses.walk(c, s, z, { speed: pace * (0.985 + rnd() * 0.03) }); k -= z; s -= 1.7 + rnd() * rnd() * 9; } }
  }
  masses.build(); return { masses, routes, blocked, left };
}
