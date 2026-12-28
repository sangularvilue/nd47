// People in the hall: walkers borrowed from the paths of the campus, far from the eye. They stroll through the corridors, stop under the dome and look up,
// read the notice board, stand before the painted panels. Same bodies, clothes and shade underfoot as everybody else; the engine walks them.
import { site, into, C } from './plan.js';

const UP = [0.05, -0.12, -0.05, -0.62], AT = [0.08, 0.02, 0.0, 0.0]; // gaze.js: head well back; straight ahead
// where to stand (hall's frame), what to face, and how to get there from the rotunda: h the entrance hall, w and e the side corridors, n the back
const SPOTS = [
  { at: [-1.5, C + 1.3], to: [0, C - 3], up: 1 }, { at: [1.9, C - 0.9], to: [-1, C - 1], up: 1 }, { at: [0.7, C + 2.3], to: [0, C], up: 1 }, { at: [-2.3, C - 1.5], to: [0, C], up: 1 }, { at: [2.5, C + 1.6], to: [3.4, C + 3.3] },
  { at: into(1, -1.15, 6.4), to: into(1, -2.1, 6.4), way: 'e' }, { at: into(3, -1.15, 1.9), to: into(3, -2.1, 1.9), way: 'w' }, { at: into(3, 0.7, 6.9), to: into(3, 0, 0), way: 'w' }, { at: into(0, 1.1, 6.2), to: into(0, 2.1, 6.2), way: 'n' },
  { at: [1.0, -9.4], to: [2.1, -9.6], way: 'h' }, { at: [-1.0, -18.2], to: [-2.1, -18.0], way: 'h' }, { at: [-0.9, -5.6], to: [-2.1, -5.4], way: 'h' }, { at: [1.1, -22.6], to: [2.1, -22.4], way: 'h' },
];
const PAIRS = [[[-1.05, -20.2], [-1.05, -21.15], 'h'], [into(1, 1.0, 3.1), into(1, 1.0, 4.0), 'e']]; // two who have met

export function guests({ engine, people, n }) {
  let s = 1879; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, all = [], taken = new Set(), P2 = (p) => { const [x, y] = site(...p); return { x, y }; };
  const mouth = (way, back) => { const l = back ? -0.95 : 0.95, r = [3.6, 5.6].map((d) => (way === 'h' ? [-l, C + d] : way === 'n' ? [l, C - d] : way === 'e' ? [d, C + l] : [-d, C - l])); return !way ? [] : back ? r.reverse() : r; };
  const inner = (way, a, back) => (way === 'h' && a[1] > -15.4 ? [[back ? 0.95 : -0.95, -16.7], [back ? 0.95 : -0.95, -14.1]].sort((p, q) => (back ? q[1] - p[1] : p[1] - q[1])) : []); // through the piers of the hall
  function go(g) { // the next place nobody stands at
    const from = g.spot, free = SPOTS.filter((q) => !taken.has(q)); const to = free[(rnd() * free.length) | 0] || from; taken.delete(from); taken.add(to); g.spot = to; const r = [];
    if (from.way !== to.way) { if (from.way) r.push(...inner(from.way, from.at, true), ...mouth(from.way, true)); if (from.way && to.way) r.push([(rnd() - 0.5) * 3, C + (rnd() - 0.5) * 3]); if (to.way) r.push(...mouth(to.way, false), ...inner(to.way, to.at, false)); }
    else if (to.way === 'h' && (to.at[1] > -15.4) !== (from.at[1] > -15.4)) r.push(...(to.at[1] > -15.4 ? inner('h', to.at, false) : inner('h', from.at, true)));
    r.push([to.at[0] + (rnd() - 0.5) * 0.3, to.at[1] + (rnd() - 0.5) * 0.3]); const f = P2(to.to), w = g.w; w.route = [...r.map(P2), { wait: 7 + rnd() * 24, face: [f.x, f.y], up: to.up }]; w.ri = 0; w.done = () => go(g);
  }
  function enter(px, py) {
    if (all.length || !engine || !people?.people) return; const leads = new Set(); for (const P of people.people) if (P.w?.lead) leads.add(P.w.lead);
    const pool = people.people.filter((P) => P.w && P.w.e && !P.w.lead && !leads.has(P) && !P.eng && P.act === 'walk' && P.role !== 'child' && !P.av?.child && Math.hypot(P.x - px, P.y - py) > 120); if (pool.length < n) return;
    const step = pool.length / n; for (let i = 0; i < n; i++) {
      const P = pool[(i * step) | 0], pair = i < PAIRS.length * 2 && n > 7 ? PAIRS[i >> 1] : null, spot = pair ? { at: pair[i & 1], to: pair[1 - (i & 1)], way: pair[2] } : SPOTS[(i * 5 + 1) % SPOTS.length]; taken.add(spot); const p = P2(spot.at), f = P2(spot.to), g = { P, spot, gaze: P.gaze };
      P.x = p.x; P.y = p.y; P.h = Math.atan2(f.x - p.x, -(f.y - p.y)); g.w = P.eng = engine.walkers.add({ x: p.x, y: p.y, h: P.h, speed: Math.min(1.25, P.w.speed) * (0.8 + 0.15 * rnd()), route: [{ wait: pair ? 60 + 20 * (i >> 1) : 3 + rnd() * 20, face: [f.x, f.y], up: spot.up }], person: P, done: () => go(g) }); people.crowd?.gait?.(P, 0); all.push(g);
    }
  }
  function update() { for (const g of all) { const r = g.w.route[g.w.ri]; g.P.gaze = g.w.wait > 0 ? (r?.up ? UP : AT) : g.gaze; } }
  return { enter, update, all };
}
