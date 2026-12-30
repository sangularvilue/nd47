// Landings, stoops and slabs that the baked halls and the builders draw and no hall's own file makes walkable: exact places and heights, read from the drawn triangles by tools/test_steps.mjs.
import { TER } from '../terrain.js';
import { toHero } from './mainroof.js';

const CS = Math.cos(0.0412241), SN = Math.sin(0.0412241), toPlan = (a, b) => [19.4 + a * CS + b * SN, -28.5 + a * SN - b * CS];
// a level piece of ground for whoever stands on it: corners a0..a1, b0..b1 in the frame of the God Quad (baked) or of the plan; h: height, or a function of the place
const slab = (site, own, [a0, a1, b0, b1, h]) => { const P = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map((p) => site(...p)), x = P.map((p) => p[0]), y = P.map((p) => p[1]);
  return { level: null, x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y), h: (px, py) => { const [a, b] = own(px, py); return a < a0 || a > a1 || b < b0 || b > b1 ? null : typeof h === 'number' ? h : h(a, b); } }; };
const HERO = [
  // Washington Hall: the steps on the south front, 18 cm each, and the ramp that comes up to them from the east
  [60.8, 66.2, 51.0, 51.61, 1.6], [60.8, 66.2, 51.61, 51.94, 1.42], [60.8, 66.2, 51.94, 52.27, 1.24], [60.8, 66.2, 52.27, 52.6, 1.06], [60.8, 66.2, 52.6, 52.93, 0.88], [66.2, 72.7, 48.7, 51.75, (a) => 1.51 - (a - 66.5) * 0.11],
  // Basilica: the sill before the front doors and its step, the blocks beside it, the slabs before the doors of the west transept
  [-68.13, -61.66, 48.0, 50.1, 0.55], [-67.24, -60.43, 49.68, 50.37, 0.37], [-71.08, -69.5, 48.14, 49.4, 0.65], [-60.6, -58.71, 48.14, 49.4, 0.65], [-61.9, -60.4, 49.8, 51.41, 0.65], [-83.55, -81.6, 5.13, 7.0, 0.15], [-83.55, -81.6, 17.0, 18.86, 0.15],
  [79.82, 80.18, 163.85, 167.05, 0.46], [80.18, 80.53, 163.85, 167.05, 0.66], [80.53, 81.05, 163.4, 167.5, 0.85], // Crowley Hall
  [25.4, 28.5, -13.07, -12.6, 1.1], [-28.5, -25.4, -13.07, -12.6, 1.1], // Main Building: the lowest tread of the iron stairs
];
const PLAN = [
  [-331.9, -330.6, -265.6, -263.8, -3], [-331.9, -331.2, -263.8, -263.5, -3], // Lyons Hall, east side
  [77.9, 78.3, -549.6, -548.4, 1.47], // McKenna Hall
  [-211.95, -208.95, -226.15, -224.95, 0.14], [-211.95, -208.35, -226.5, -224.95, -0.01], // Howard Hall: the south door's step and the one below it, as wide as drawn
  [140.9, 143.5, -270.5, -269.35, 0.93], // Hurley Hall: the floor of the recess round the south door
  [-343.2, -341.8, -554.75, -553.35, -0.84], // Duncan Hall, a corner of its paving
];
// Graham Family Hall: the paving through its archway (src/signature.js draws it), laid over the highest ground of each of its six pieces
const archway = (b) => { const p = b?.passage; if (!p) return []; const h = p.w / 2, L = (p.s1 - p.s0 + 0.6) / 6, S = p.s0 - 0.3, y = (s) => Math.max(...[-h, 0, h].map((o) => TER.h(...p.on(s, o)))) + 0.03, H = Array.from({ length: 7 }, (_, i) => y(S + L * i)), E = [p.on(S, -h), p.on(S, h), p.on(S + 6 * L, -h), p.on(S + 6 * L, h)], x = E.map((q) => q[0]), z = E.map((q) => q[1]), O = p.on(0, 0), U = p.on(1, 0), V = p.on(0, 1);
  return [{ level: null, x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...z), y1: Math.max(...z), h: (px, py) => { const dx = px - O[0], dy = py - O[1], s = (dx * (U[0] - O[0]) + dy * (U[1] - O[1]) - S) / L, o = dx * (V[0] - O[0]) + dy * (V[1] - O[1]); if (s < 0 || s >= 6 || Math.abs(o) > h) return null; const i = Math.floor(s); return H[i] + (H[i + 1] - H[i]) * (s - i); } }]; };
export const stoopGround = (data) => [...archway(data.buildings.find((b) => b.n === 'Graham Family Hall')), ...HERO.map((r) => slab(toPlan, toHero, r)), ...PLAN.map((r) => slab((x, y) => [x, y], (x, y) => [x, y], r))];
