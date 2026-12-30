// Where nobody stands about, though a body would just fit: against piers and plinths that stand out from a wall's outline, on the roots of a great tree, before a door, on flights
// that are drawn but belong to no outline. Only for those who are put there by the crowd itself; whoever belongs to a stand, a table or a stoop (P.set) keeps their place.
import { makeBlocked } from './routes.js';

// flights and landings before a front, plan metres, measured from the drawn triangles: Rockne Memorial (east), Bond Hall (east), Main Building (the landing of its steps)
export const FLIGHTS = [[-366.6, -334.8, -361.9, -327.3], [-206, -181, -197, -164.8], [6, -44, 32, -20]];
// a grey field boulder of the baked quad beside its middle walk, 1.1 x 0.9 m and 0.4 m high: belongs there; its collider is in src/extras/streetscape.js
export const STONES = [[12.04, -50.05, 13.16, -49.11]];
const box = ([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]];
export const WALL = 0.9, GATES = 2.7, LOW = 0.5, DOOR = 2.6; // clear of a hall's wall (piers stand out 0.56 m), of the stadium's (gate towers and jambs: 2.4 m), of a low wall's middle line, of a door
export const root = (size) => Math.max(0.45, 0.35 + 0.8 * size); // how far the foot of a trunk of this size reaches, with half a body
export function makeAloof({ data, colliders = [] }) {
  const rings = [...FLIGHTS, ...STONES].map((b) => ({ o: box(b), m: 0.35 }));
  for (const c of colliders) if (c.o) rings.push({ o: c.o, hl: c.hl, m: c.n === 'Notre Dame Stadium' ? GATES : c.id != null && c.n ? WALL : LOW }); else for (const s of c.segs || []) rings.push({ o: s, m: LOW });
  return makeBlocked({ rings, posts: [...data.trees.map((t) => ({ x: t[0], y: t[1], r: root(t[2]) })), ...(data.doors || []).map((d) => ({ x: d[0], y: d[1], r: DOOR }))] });
}
