// Single plants, rows of trees and climbers set by hand before halls whose planting pictures show. Looked at, nothing of them is copied: tour.nd.edu alumni-hall, dillon-hall, oshaughnessy-hall,
// carole-sandner-hall, walsh-family-hall-of-architecture, jordan-hall-of-science. Places: NAIP 2022 and lidar 2017; numbers and kinds by eye. Plan metres, x east, y north.
import { hash1 } from '../../geo.js';
import { HALF } from './plan.js';

const OSH = 198932577;
const dist = (p, x, y) => Math.hypot(p[0] - x, p[1] - y);
const along = (pts, gap) => { const out = []; for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / gap); for (let k = i ? 1 : 0; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return out; };
const wob = (x, y, k) => hash1(Math.round(x * 100) * k + Math.round(y * 100) * 31) - 0.5;

// pointed arborvitae round the south court of the Hall of Architecture: west, south and east side, as they stand on the aerial of 2022; 5 to 6 m by the picture (tower 26 m), spacing by eye
const ARBOR = [[[346.7, -929.5], [347.4, -950.3], [394.5, -950.7]], [[390.5, -928.5], [390.6, -943]]];
// young trees on its lawns, on the same aerial; their kind is assumed
const YOUNG = [[334.8, -859.3], [352.6, -859.3], [368.5, -859.2], [386, -859], [400, -872.6], [399.8, -893.2], [400, -909.6], [400, -927]];
const TREES = [
  // Jordan Hall: a pair of orange-red maples at the walk to the doorway, a curved row of small dark red trees west of it (lidar 2017: 2 to 4 m), one east
  [608.7, -303.3, 6.2, 'redmaple'], [617.3, -303, 6.2, 'redmaple'], [633.8, -306.5, 3, 'purpleleaf'],
  ...[[583.8, -308.9], [588.2, -310.0], [591.4, -308.2], [594, -306.7], [596.6, -305.6], [599.2, -304.4], [601.4, -303.4], [603.4, -302.2]].map(([x, y]) => [x, y, 3.3 + 0.7 * wob(x, y, 7), 'purpleleaf']),
  ...ARBOR.flatMap((l) => along(l, 1.95)).map(([x, y]) => [x + 0.2 * wob(x, y, 3), y + 0.2 * wob(x, y, 5), 5.5 + 1.1 * wob(x, y, 7), 'arborrow']),
  ...YOUNG.map(([x, y]) => [x, y, 6 + wob(x, y, 7), 'youngmaple']),
];
// the clipped yews of Alumni and Dillon, [x, y, height, form]: domes, cones and broad ones, no two alike. Those beside Dillon's north door and in the row east of it stand and measure as in the
// lidar of 2017 (3.0 to 3.7 m), those beside Alumni's door by what the trees over them leave of it; the others: 2 to 4 m there, single heights and all forms by eye
const [B, C, W] = ['bigyew', 'yewcone', 'yewbroad'], DOOR = [[-15.3, -347.4, 3.3, C], [-6.9, -347.4, 3, B], [-90.2, -351.3, 3.2, C], [-98.8, -351.2, 3.5, W]];
const YEWS = [[-47.3, -349.6, 2.9, W], [-43.8, -349.4, 2.5, B], [-40.3, -349.3, 3.2, C], [-36.8, -349.2, 2.7, B], [-33.3, -349, 2.4, W], [-29.8, -348.9, 3.1, B], [-26.3, -348.8, 2.6, C], [-22.8, -348.7, 3.3, B], [-19.3, -348.5, 2.7, W],
  [-77.6, -352.4, 2.8, B], [-80.7, -352.4, 3, C], [-84, -351.9, 3.7, W], [-87.3, -352.4, 3, B], [-102.6, -353.7, 2.6, C], [-105.6, -353.8, 3, B], [-108.8, -353.9, 3.3, W], [-112.2, -354, 3.5, C], ...DOOR];
// Sandner Hall: round bushes at the corners of the brick floor before the porch, larger ones across the walk on its south side: [x, y, height, kind]
const SANDNER = [[-70, 69.7, 1.3, 'round'], [-70.3, 62.6, 1.2, 'round'], [-68, 70.6, 1.2, 'viburnum'], [-68.6, 57.3, 1.25, 'round'], [-66.2, 57.2, 1.6, 'viburnum'], [-64.3, 57.4, 1.75, 'viburnum'], [-62.7, 57.1, 1.6, 'viburnum']];
const TALL = { round: 1.14, viburnum: 1.3 };

// north-east of the memorial fountain: five young trees on their survey, 5.8 to 6.4 m, crowns 3 to 4 m wide, nothing below 2.4 m (lidar 2017, still there on the aerial of 2022); the kind is assumed
const FOUNTAIN = [[224.2, -68.2, 6.1], [228.4, -66.9, 6.4], [230, -72.2, 6.4], [234, -69.9, 5.8], [238, -68, 6.3]];

export function prepareSites(data) {
  for (const [x, y, h] of FOUNTAIN) { const t = data.trees.find((q) => dist(q, x, y) < 2.6); if (t) t.splice(0, 5, x, y, h / 16, 0, 'youngmaple'); }
  for (let i = data.trees.length; i--;) { const t = data.trees[i]; if (dist(t, 344.5, -908.5) < 1.2 || (t[0] > 318 && t[0] < 408 && t[1] > -968 && t[1] < -930)) data.trees.splice(i, 1); } // stood there before the Hall of Architecture and its yard were built
  for (const [x, y, h, kind] of TREES) { let at = null; if (kind === 'redmaple') { at = data.trees.find((t) => dist(t, x, y) < 3); } if (at) { at[0] = x; at[1] = y; at[2] = h / 16; at[3] = 0; at[4] = kind; } else data.trees.push([x, y, h / 16, kind === 'arborrow' ? 1 : 0, kind]); }
  const b = data.buildings.find((q) => q.id === OSH); // ivy on the brick north of the west doors, up to the second floor
  if (b) { const c = Math.cos(b.ax), s = Math.sin(b.ax), P = (u, v) => [u * c - v * s, u * s + v * c]; (data.ivy ||= []).push({ a: P(267.6, -272.6), c: P(267.6, -277.35), h: 7.6, base: b.g - 223, seed: 5, turns: 4 }); }
}
// The four yews beside the doors stand in beds of bark that run out from the wall into the landing, their front rounded off, as the pictures show the row beside them; how far they run is assumed
const doorBeds = DOOR.map(([x, y], k) => {
  const len = 3.2, a = [x + len / 2, y - 1.75], u = [-1, 0], n = [0, 1], D = (s) => { const e = Math.max(0, Math.min(1, Math.min(s, len - s) / 1.25)); return (3.0 + 0.09 * Math.sin(s * 1.9 + k * 2)) * (0.36 + 0.64 * Math.sqrt(1 - (1 - e) ** 2)); }, o = [[a[0], a[1] + 0.02]];
  for (let i = 0; i <= 14; i++) o.push([a[0] - len * i / 14, a[1] + D(len * i / 14)]); o.push([a[0] - len, a[1] + 0.02]); return { o, a, u, n, len, D, b: null, hand: true, paved: true };
});
export function sites(plan) { plan.beds.push(...doorBeds);
  const put = (t, x, y, k, tall, long = 1) => { const r = 0.7 * (HALF[t] || 0.5) * k; plan.plants = plan.plants.filter((q) => !(HALF[q[0]] > 0.5 || q[0] === 'cone') || q.hand || dist([q[1], q[2]], x, y) > r + 0.8);
    const p = [t, x, y, hash1(Math.round(x * 10) + Math.round(y * 10) * 17) * 6.283, k, long, -1, hash1(Math.round(x * 10) * 5 + Math.round(y * 10))]; p.hand = true; p.tall = tall; p.deep = long; plan.plants.push(p); plan.solid?.push([[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]]); };
  for (const [x, y, h, t] of YEWS) { const k = 0.35 + 0.65 * h / 3 + 0.1 * wob(x, y, 11); put(t, x, y, k, h / 2.7 / k); }
  for (const [x, y, h, t] of SANDNER) { const k = h / TALL[t]; put(t, x, y, k, 1, 1.12); }
  return plan;
}
