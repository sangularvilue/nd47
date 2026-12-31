// Plan of the hall and rotunda inside the Main Building, in the frame of the hall itself: u east, v south (0 at the front wall, as toHero() of signature/mainroof.js), y up from
// the main floor, which lies level with the porch (4.10 over the campus datum; measured outside, assumed inside).
// Looked at, nothing copied: visitors' pages on flickr.com ("rotunda, Main Building, NDU", "Inside the Golden Dome", "inside the dome 02" and others), conradschmitt.com (Administration Building),
// dome.nd.edu (the back of the painted dome), m.nd.edu (tour stop 20), news.nd.edu (1999: stencils in violet, pink, aqua and gold). None of them gives a size: sizes were worked out from the
// perspective of the pictures against the great door (3.6 m with its side lights), the drum and the Dome of the outside model, to about 15 %. Assumed: what lies behind the visible part of the side
// corridors, the third and fourth floors between their railings and the arches, the pattern of the floor tiles, every lamp's strength.
import { toHero, FRAME } from '../../signature/mainframe.js';
import { sunVector } from '../../sun.js';

export const ID = 16131680, BASE = 4.1, C = -32.8;                       // floor over the datum; the axis of drum and Dome
export const uv = (x, y) => toHero(x, y), site = FRAME;
export const R = { h: 4.55, w: 2.62, eye: 3.45, drum: 5.75 };               // half widths: the eight-sided room to its long sides, half a long side, the eye, the drum
export const RING = 3.2, DOME = 5.05;                                                 // radius of the round openings in the second and third floor, of the painted dome
export const Y = { ceil: [4.32, 9.02, 13.6], floor: [0, 4.9, 9.5, 14.1], cove: 18.0, eye: 19.95, sill: 32.6, head: 36.2, plate: 37.1, ring: 37.9, crown: 42.3 };
export const HALL = { w: 2.14, open: 3.72, cut: 0.42, len: 30.41, side: 8, gate: [12.4, 13.3, 1.62], porch: [25.6, 26.3, 1.86] }; // half width of the corridors, head of their openings; the entrance hall narrows at a pair of piers and before the door
export const DOOR = { v: 2.6, wall: 2.16, hw: 1.8, leaf: 0.91, top: 3.3, h: 4.55 };     // the great door with side lights and fanlight, as outside
const RATIO = R.w / R.h;
/** The eight corners at half width h, clockwise from the west end of the north side (v grows southwards); the even sides are the long ones: north, east, south, west */
export const oct = (h, r = RATIO) => { const w = h * r; return [[-w, -h], [w, -h], [h, -w], [h, w], [w, h], [-w, h], [-h, w], [-h, -w]].map(([a, b]) => [a, b + C]); };
export const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];                    // the way out through each long side
/** A place in the corridor behind long side k: s across (to the right when looking in), t metres in */
export const into = (k, s, t) => { const [x, z] = SIDES[k]; return [x * (R.h + t) - z * s, C + z * (R.h + t) + x * s]; };
export const lens = [HALL.side, HALL.side, HALL.len, HALL.side];

/** The stair opens off the west corridor, on its north side: up to a landing with a window, and back over itself to the second floor (roped off). t along the corridor, e into the stairwell */
export const STAIR = { k: 3, t0: 2.6, t1: 5.5, mid: 4.15, d: 5.4, foot: 0.35, tread: 0.285, rise: 0.175, n: 14, rope: 4.2, top: 7.6 };
export const well = (t, e) => into(STAIR.k, HALL.w + e, t), offWell = (u, v) => [-u - R.h, C - v - HALL.w]; // plan of the well, and back: [t, e]
/** Height of the floor over the main floor */
export const floorAt = (u, v) => { const [t, e] = offWell(u, v), q = STAIR; return e < q.foot || t < q.t0 - 0.1 || t > q.t1 + 0.1 || e > q.d + 0.2 ? 0 : t > q.mid && e < q.foot + 3 ? 0 : Math.min(q.n, Math.floor((e - q.foot) / q.tread) + 1) * q.rise; };

const inside = (ring, u, v) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [d, e] = ring[j]; if ((b > v) !== (e > v) && u < (d - a) * (v - b) / (e - b) + a) c = !c; } return c; };
const strip = (k, s, t0, t1) => [into(k, -s, t0), into(k, s, t0), into(k, s, t1), into(k, -s, t1)];
const WALK = [oct(R.h), ...SIDES.map((_, k) => strip(k, HALL.w, -0.1, lens[k])), ...(({ t0, t1, mid, d, rope }) => [[t0, mid, -0.2, d], [mid - 0.1, t1, -0.2, 0.3], [mid - 0.1, t1, rope - 0.05, d]])(STAIR).map(([a, b, c, e]) => [well(a, c), well(b, c), well(b, e), well(a, e)]), [[-0.92, 2.1], [0.92, 2.1], [0.92, 3.2], [-0.92, 3.2]]];
const all = WALK.flat(), U0 = Math.min(...all.map((p) => p[0])), U1 = Math.max(...all.map((p) => p[0])), V0 = Math.min(...all.map((p) => p[1])), V1 = Math.max(...all.map((p) => p[1])); // nearly every question while the crowd is laid out is about somewhere else on campus
export const inRoom = (u, v) => u >= U0 && u <= U1 && v >= V0 && v <= V1 && WALK.some((r) => inside(r, u, v));

/** What stops a walker, with the great door open: the skin of the building with a gap, then the rooms */
export function segments(outline) {
  const L = [], add = (a, b) => L.push([a, b]), line = (...p) => { for (let i = 0; i + 1 < p.length; i++) add(site(...p[i]), site(...p[i + 1])); };
  for (let i = 0; i < outline.length; i++) { const a = outline[i], b = outline[(i + 1) % outline.length], p = uv(...a), q = uv(...b); // the wall behind the porch: open between the leaves
    if (Math.abs(p[1] - 3.08) < 0.03 && Math.abs(q[1] - 3.08) < 0.03 && Math.abs(p[0]) > 3 && Math.abs(q[0]) > 3) { const s = Math.sign(p[0]); add(a, site(s * 0.92, 3.08)); add(site(-s * 0.92, 3.08), b); } else add(a, b); }
  for (const s of [-1, 1]) line([s * 0.92, 3.08], [s * 0.92, 2.16], [s * HALL.w, 2.16]);
  const o = oct(R.h); for (let i = 1; i < 8; i += 2) line(o[i], o[i + 1 & 7]);
  SIDES.forEach((_, k) => { for (const s of [-1, 1]) { const w = HALL.w * s, T = lens[k]; line(o[k * 2 + (s > 0 ? 1 : 0)], into(k, w, 0)); if (k === STAIR.k && s > 0) { const q = STAIR; line(into(k, w, 0), ...[[q.t0, 0], [q.t0, q.d], [q.t1, q.d], [q.t1, q.rope], [q.mid, q.rope], [q.mid, 0.3], [q.t1, 0.3], [q.t1, 0]].map((p) => well(...p)), into(k, w, T)); } else if (k !== 2) line(into(k, w, 0), into(k, w, T)); else { const g = HALL.gate, p = HALL.porch; line(into(k, w, 0), into(k, w, g[0]), into(k, g[2] * s, g[0]), into(k, g[2] * s, g[1]), into(k, w, g[1]), into(k, w, p[0]), into(k, p[2] * s, p[0]), into(k, p[2] * s, p[1]), into(k, w, p[1]), into(k, w, T)); } } if (k !== 2) line(into(k, -HALL.w, lens[k]), into(k, HALL.w, lens[k])); });
  return L;
}

// ---- light, shared by the bake (tools/mainhall) and the live surfaces: two boxes of points half a metre apart, one along the main floor, one up through the rotunda
export const GRIDS = [{ lo: [-13, 0, -46], step: 0.5, n: [52, 9, 98] }, { lo: [-10.5, 4.5, C - 9], step: 0.5, n: [42, 80, 36] }], GI_SCALE = 6, NEAR = 2.2; // light nearer to a lamp than NEAR is worked out on the spot, the rest comes from the bake
export const LAMP = [2.5, 1.96, 1.42], SUN = [19, 16.4, 12.8], SKY = [5.6, 6.2, 7.2]; // candle of one globe, the low sun, a window full of sky
export const sunLocal = (d = null) => { const [x, y, z] = d || sunVector(), t = 0.0412241; return [x * Math.cos(t) - z * Math.sin(t), y, x * Math.sin(t) + z * Math.cos(t)]; };
/** Globes: beside the niches of three floors (first, eight a floor), then the hanging lamps [u, y, v, strength] */
export const sconces = () => { const l = []; for (let f = 0; f < 3; f++) { const o = oct(R.h); for (let i = 1; i < 8; i += 2) { const a = o[i], b = o[i + 1 & 7], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-t[1], t[0]]; for (const s of [-0.8, 0.8]) l.push([(a[0] + b[0]) / 2 + t[0] * s + n[0] * 0.2, Y.floor[f] + 2.5, (a[1] + b[1]) / 2 + t[1] * s + n[1] * 0.2]); } } return l; };
export const hanging = () => { const l = []; for (const t of [6.4, 19.4, 28.4]) l.push([2, t, 0]); for (const k of [0, 1, 3]) l.push([k, 4.2, 0]); for (const f of [1, 2]) for (let k = 0; k < 4; k++) l.push([k, 3.6, f]); for (let k = 0; k < 4; k++) l.push([k, 1.9, 3]); return [...l.map(([k, t, f]) => { const p = into(k, 0, t); return { p: [p[0], Y.floor[f] + (f === 3 ? 1.95 : f ? 2.8 : t > 26 ? 3.46 : 2.85), p[1]], f, k }; }), { p: ((p) => [p[0], STAIR.top - 1.3, p[1]])(well(STAIR.mid, 4.7)), f: 1, k: 3 }]; };
