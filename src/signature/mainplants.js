// The planting before the Main Building. Kinds and shapes by eye from photographs (marketing.nd.edu, tour.nd.edu); places, sizes and spacing from the lidar (USGS 3DEP) and the aerial (NAIP 2022, public domain):
// rounded yews every 6 m in both beds of the middle walk, a band of hostas between them and the walk, two small trees where the walk leaves the square, a low clipped hedge with red and white flowers along the wall.
// Frame: a east, b south of the middle of the front (toHero in mainroof.js). Nothing here stands nearer to the axis than 1.45 m: door and Dome stay open from the whole walk.
import { toHero } from './mainroof.js';

const CS = Math.cos(0.0412241), SN = Math.sin(0.0412241), P = (a, b) => [19.4 + a * CS + b * SN, -28.5 + a * SN - b * CS];
const AXIS = 0.0412241, rnd = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
export const BLOCKS = [[32.6, 1.7], [38.6, 1.5], [44.6, 1.3], [50.6, 1.3], [56.0, 1.3], [62.6, 1.3], [68.6, 1.3], [74.6, 1.3], [80.6, 1.3]]; // [b, height]: the lidar has 1.3 to 0.8 m; the two pairs towards the steps are the taller ones, as in the later photographs
const YEW = [0.65, 1.14], HEDGE = [0.76, 0.96, 0.42];
export const SMALL = [[-4.3, 31.5, 3.8], [4.3, 31.5, 3.8]]; // lidar -3.8 and 4.7, 3.1 m; a little taller since
const ENDS = [7.95, 15.6]; // the hedge, from the porch to the corner of the front

/** Takes the rows that stood here out of the quad's list and puts these into the plan */
export function mainPlants(quad, plan) {
  const mine = (p) => { const [a, b] = toHero(p[1], p[2]), s = Math.abs(a); return (b > 3 && b < 15 && s < 19) || (b > 26 && b < 82.6 && s < 7.2); };
  const keep = quad.filter((p) => !mine(p)); quad.length = 0; quad.push(...keep);
  let n = 0; const put = (t, a, b, turn, k, tint = -1, long = 1, r = rnd(++n)) => { const [x, y] = P(a, b), p = [t, x, y, turn + AXIS, k, long, tint, r]; p.hand = true; plan.plants.push(p); return p; }, solid = (a0, a1, b0, b1) => plan.solid?.push([P(a0, b1), P(a1, b1), P(a1, b0), P(a0, b0)]);
  for (const s of [-1, 1]) {
    // one hosta band without a gap along the walk, the yews behind it, more hostas between them: both sides mirror each other
    // places mirror each other, the shrubs do not: each is up to 15 % larger or smaller, clipped flatter on one side and leans a little its own way
    BLOCKS.forEach(([b, h], i) => { const q = (j) => rnd(i * 7 + (s > 0 ? 0 : 61) + j + 400), k = h / YEW[1] * (0.93 + 0.14 * q(0)), r = YEW[0] * h / YEW[1], a = s * (2.0 + r), p = put('round', a, b, q(1) * 6.283, k, -1, 0.9 + 0.17 * q(2), q(3)); p.deep = 0.9 + 0.17 * q(4); p.tall = 0.92 + 0.16 * q(5); p.lean = [0.16 * (q(6) - 0.5), 0.16 * (q(7) - 0.5)]; solid(a - r * 0.8, a + r * 0.8, b - r * 0.8, b + r * 0.8); });
    for (let b = 29.6, i = 0; b < 82; b += 0.5, i++) { if (b > 56.3 && b < 62.1) continue; // the walk that crosses
      const r = (j) => rnd(i * 5 + j + 900), leaf = (a, B, j) => put('hosta', s * a, B, s * r(j) * 6.283, 0.95 + 0.22 * r(j + 1), 13 + (r(j + 2) < 0.45), 1, r(j)); leaf(1.76 + 0.06 * (r(0) - 0.5), b, 1); if (!(i % 2) && !BLOCKS.some(([m, h]) => Math.abs(b - m) < YEW[0] * h / YEW[1] + 0.2)) leaf(2.45 + 0.12 * (r(0) - 0.5), b + 0.25, 2); }
    // along the wall: a bed 3.5 m deep, the hedge behind, flowers in front of it
    const [e0, e1] = ENDS, len = e1 - e0, a0 = s < 0 ? -e1 : e0, D = (t) => 3.55 - 0.6 * (2 * Math.max(0, Math.min(1, t / len)) - 1) ** 6, at = (t, d) => P(a0 + t, 4.45 + d), o = []; for (let i = 0; i <= 14; i++) o.push(at(len * i / 14, D(len * i / 14))); o.unshift(at(0, 0.02)); o.push(at(len, 0.02));
    plan.beds.push({ o, a: at(0, 0), u: [CS, SN], n: [SN, -CS], len, D, b: null, hand: true, wide: true });
    const m = Math.round((len - 0.3) / 1.36), kH = 0.86 / HEDGE[1]; for (let i = 0; i < m; i++) put('hedge', a0 + 0.15 + (len - 0.3) * (i + 0.5) / m, 5.05, (i % 2) * Math.PI, kH, -1, (len - 0.3) / m / (2 * HEDGE[0] * kH) * 1.04, 0.3); solid(a0 + 0.1, a0 + len - 0.1, 4.7, 5.42);
    for (let t = 0.45; t < len - 0.35; t += 0.44) for (let i = 0; i < 4; i++) { const u = t + (i % 2) * 0.22, d = 1.6 + i * 0.44; if (d > D(u) - 0.2) continue; const r = rnd(++n); put('mum', a0 + u, 4.45 + d + (r - 0.5) * 0.1, r * 6.283, 0.78 + 0.22 * rnd(++n), r < 0.52 ? 10 : r < 0.6 ? 6 : 2); }
    put('round', s * 3.95, 12.7, rnd(++n) * 6, 0.5);
  }
  return plan;
}

/** Trees of the lawns before the steps where the lidar and the aerial have them; the list had them up to three metres off, and one, by the aerial, stands fifteen metres further south */
const TREES = [[[-10.5, 50], [-6.4, 65.3], 8.5], [[-11.5, 42.5], [-10.2, 44.4], 5.2], [[8.5, 43.5], [10.1, 45.2], 5.1], [[14.5, 17.5], [16.0, 17.6], 19], [[-14.5, 24.5], [-12.6, 25.2], 10]];
export function mainTrees(data) {
  for (const [from, to, h] of TREES) { const p = P(...from), t = data.trees.find((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1); if (t) { [t[0], t[1]] = P(...to); t[2] = h / 16; } }
  for (const [a, b, h] of SMALL) data.trees.push([...P(a, b), h / 16, 0, 'crabapple']);
}
