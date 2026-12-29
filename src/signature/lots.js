// Light masts of the parking lots, the streets round the stadium and the sports fields, and the wire fences.
// Places and heights: lidar 2017 (USGS 3DEP), one point for every mast of the older lots; those of the fields checked against their shadows in the aerial of 2022 (USDA NAIP). Two masts of the practice fields
// stood where the indoor field is now and are left out. The running track shows no masts in either, so it has none here. The form of poles, arms and lamps is assumed.
import { W, hash1 } from '../geo.js';
import { TER } from '../terrain.js';
import { fenceRuns } from './fences.js';
import { edgeSegs } from './edge.js';

const TAU = Math.PI * 2, BRONZE = [0.055, 0.045, 0.038], ZINC = [0.36, 0.37, 0.38], LAMP = [0.62, 0.62, 0.6], CONC = [0.4, 0.39, 0.36];
// lots: [height, [x, y] ...]
// The lots east of Joyce Drive and the first row before the stadium were laid out anew after that survey: their masts stand on every other island of the state's aerial (INDIANA in paving.data.js), two heads each; height as in the lot beside them
const EAST = [[619.6, -683.2], [620.4, -774.4], [620.8, -822.8], [621.2, -871.3], [621.6, -919.5]].flatMap(([x, y]) => [0, 1, 2, 3].map((k) => [+(x + 36.25 * k).toFixed(1), +(y + 0.25 * k).toFixed(1)]));
const LOTS = [[10.2, [413, -705.8], [449.4, -707.4], [485.9, -701.2], [522.3, -689.2], [558.3, -683.7], [577.8, -686], [577.9, -723.2], [812.8, -763.1], ...EAST],
  [10.2, [413.4, -736], [451, -735.5], [486.6, -735.3], [523.7, -734.8], [560.2, -734.6], [413.8, -777.2], [449.8, -776.9], [486.7, -776.7], [524.2, -776.1], [559.4, -776.2], [413.7, -825.5], [450.3, -825.3], [487, -824.7], [523.2, -824.7], [559.8, -824.3], [414.2, -874.2], [488.2, -873.7], [524.2, -873.5], [561.1, -873.1], [451.9, -918.2], [488.1, -917.9], [523.9, -917.6], [562, -917.6], [580.3, -801.1], [384, -751], [752.7, -548.1], [753.9, -577.9], [753.4, -609.8], [754, -640.3], [731.1, -408.8], [758.9, -435.1]]];
// beside a street or a walk, one arm: [direction of the arm, height, places]
const STREET = [[-Math.PI / 2, 7.9, [826.8, -652.9], [846.1, -658.8], [869.4, -658.5], [892.7, -658.2], [913.6, -658.1], [933.6, -658], [957.7, -658], [999.9, -656.1], [1026.8, -656.2], [1056.2, -655.9], [1086.7, -655.1], [1116.9, -655.1]], [0, 8, [915.4, -546.4], [915.7, -575.8], [915.9, -605.9], [916.4, -635.9]], [0, 8.5, [585.2, -985.2], [585.2, -1018.8], [585.2, -1052.1], [584.6, -1085.7]], [0, 8, [300.6, -943.9], [300.3, -963.9], [300.2, -984.5], [301, -1019], [299.6, -1040], [299, -1061.2], [298.1, -1082.9]]];
// fields: [what the lamps look at, lamps in a row, [x, y, height] ...]: ballpark, softball, soccer, the field east of it, lacrosse, practice
const FIELDS = [[[930, -735], 6, [914.5, -802.5, 28.6], [951.5, -795, 30.9], [867, -756.5, 28.2], [1007.5, -748.5, 28.1], [874.5, -720, 31.6], [1007, -706, 28.1], [920.5, -663.5, 28.1], [962.5, -662, 28.3]],
  [[985, -885], 5, [977, -931, 24.8], [1001.5, -931, 24.7], [943, -896, 24.3], [941.5, -871.5, 24.8], [989, -844, 21.8], [1028.5, -883.5, 21.9]], [[863, -590], 5, [818, -637.5, 24.6], [909, -627, 24.6], [817, -543.5, 24.6], [908, -551.5, 24.6]],
  [[984, -590], 5, [942.5, -636.5, 24.5], [1026, -623, 24.6], [940.5, -544.5, 25], [1025, -556.5, 24.8]], [[1083, -581], 5, [1126.5, -626.5, 28.4], [1126.5, -581, 28.4], [1125.5, -536, 28.4], [1040, -629, 18.1], [1040, -582.5, 18.3], [1039, -535.5, 18.1]],
  [[975, -466], 4, [941.5, -498.5, 18.3], [1008, -497.5, 18.3], [941.5, -434.5, 18.2], [1007.5, -434.5, 18.2]]];

export const MASTS = [...LOTS.flatMap((l) => l.slice(1)), ...STREET.flatMap((l) => l.slice(2)), ...FIELDS.flatMap((l) => l.slice(2))];

function tube(gb, [x, y], r0, r1, y0, y1, n, col) { const P = (i, r, z) => { const a = i / n * TAU; return W([x + Math.cos(a) * r, y + Math.sin(a) * r], z); }, N = (i) => { const a = i / n * TAU; return [Math.cos(a), 0, -Math.sin(a)]; }; for (let i = 0; i < n; i++) gb.smooth([P(i, r0, y0), P(i + 1, r0, y0), P(i + 1, r1, y1), P(i, r1, y1)], [N(i), N(i + 1), N(i + 1), N(i)], col); if (y1 - y0 < 1.5) for (let i = 1; i + 1 < n; i++) gb.tri(P(0, r1, y1), P(i, r1, y1), P(i + 1, r1, y1), [0, 0], [1, 0], [1, 1], col); }
const quad = (gb, a, b, c, d, col) => (gb.edges ? gb.face(a, b, c, d, col) : gb.quad(a, b, c, d, [0, 0], [1, 0], [1, 1], [0, 1], col));
// a block from u0 to u1 along the direction (c, s), half as wide as w, between two heights; tip: how much lower the far end hangs
// a lamp of a field: glass, back and top only
function lamp(gb, [x, y], a, v, y0) { const c = Math.cos(a), s = Math.sin(a), P = (u, w, z) => W([x + c * u - s * w, y + s * u + c * w], y0 + z), V = [v - 0.27, v + 0.27]; quad(gb, P(0.62, V[0], -0.26), P(0.62, V[1], -0.26), P(0.5, V[1], 0.18), P(0.5, V[0], 0.18), LAMP); quad(gb, P(0.18, V[1], 0.05), P(0.18, V[0], 0.05), P(0.5, V[0], 0.18), P(0.5, V[1], 0.18), ZINC); quad(gb, P(0.18, V[0], 0.05), P(0.18, V[1], 0.05), P(0.62, V[1], -0.26), P(0.62, V[0], -0.26), ZINC); }
function bar(gb, [x, y], a, u0, u1, v0, v1, y0, y1, col, under = col, tip = 0, sides = 6) { const c = Math.cos(a), s = Math.sin(a), P = (u, v, z) => W([x + c * u - s * v, y + s * u + c * v], z - (u === u1 ? tip : 0)); quad(gb, P(u0, v0, y0), P(u1, v0, y0), P(u1, v0, y1), P(u0, v0, y1), col); quad(gb, P(u1, v1, y0), P(u0, v1, y0), P(u0, v1, y1), P(u1, v1, y1), col); quad(gb, P(u1, v0, y0), P(u1, v1, y0), P(u1, v1, y1), P(u1, v0, y1), col); quad(gb, P(u0, v1, y0), P(u0, v0, y0), P(u0, v0, y1), P(u0, v1, y1), col); if (sides < 6) return; quad(gb, P(u0, v0, y1), P(u1, v0, y1), P(u1, v1, y1), P(u0, v1, y1), col); quad(gb, P(u0, v1, y0), P(u1, v1, y0), P(u1, v0, y0), P(u0, v0, y0), under); }

export function lots(gbs, data, out) {
  const T = gbs.trim, M = gbs.units, D = gbs.detail, stop = ([x, y], r) => out.colliders.push({ o: [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]], n: '' }), hall = (p) => data.buildings.some((b) => Math.hypot(b.c[0] - p[0], b.c[1] - p[1]) < 3);
  const pole = (p, H, arms, base) => { if (hall(p)) return; const g = TER.h(...p), z = base ? 0.75 : 0.08; if (base) tube(T, p, 0.3, 0.3, g - 0.4, g + z, 10, CONC); else tube(T, p, 0.19, 0.17, g - 0.2, g + z, 6, BRONZE); tube(M, p, 0.1, 0.07, g + z, g + H - 0.02, 5, BRONZE); tube(D, p, 0.15, 0.15, g + z, g + z + 0.05, 8, BRONZE);
    for (const a of arms) { bar(D, p, a, 0.05, 0.75, -0.03, 0.03, g + H - 0.12, g + H - 0.06, BRONZE, BRONZE, 0, 2); bar(M, p, a, 0.55, 1.35, -0.19, 0.19, g + H - 0.17, g + H - 0.03, BRONZE, LAMP); } stop(p, base ? 0.3 : 0.18); };
  for (const [H, ...l] of LOTS) for (const p of l) pole(p, H, H > 12 ? [0, Math.PI / 2, Math.PI, -Math.PI / 2] : [0, Math.PI], true);
  for (const [a, H, ...l] of STREET) for (const p of l) pole(p, H, [a], false);
  for (const [c, n, ...l] of FIELDS) for (const [x, y, H] of l) { const p = [x, y], g = TER.h(x, y), a = Math.atan2(c[1] - y, c[0] - x), w = n * 0.42; tube(T, p, 0.42, 0.42, g - 0.5, g + 0.5, 10, CONC); tube(M, p, 0.27, 0.13, g + 0.5, g + H, 6, ZINC); stop(p, 0.42);
    for (const [k, z] of [[0, H - 0.35], [1, H - 1.35]]) { bar(M, p, a, 0.1, 0.2, -w, w, g + z - 0.06, g + z + 0.06, ZINC); for (let i = 0; i < n; i++) { lamp(M, p, a, (i + 0.5) / n * 2 * w - w + (hash1(x + i + k) - 0.5) * 0.04, g + z); } } bar(M, p, a + Math.PI, 0.2, 0.5, -0.3, 0.3, g + 3, g + 4.1, ZINC); }
  // posts and rails of the wire fences; the wire itself is drawn in world.js
  const segs = []; for (const [p, q, g0, g1] of fenceRuns(data)) { segs.push([p, q]); const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 3)), a = Math.atan2(q[1] - p[1], q[0] - p[0]); for (let k = 0; k <= n; k++) { const x = p[0] + (q[0] - p[0]) * k / n, y = p[1] + (q[1] - p[1]) * k / n, g = TER.h(x, y), stout = (k === 0 && g0) || (k === n && g1), w = stout ? 0.05 : 0.03; if (k < n || stout) bar(D, [x, y], a, -w, w, -w, w, g - 0.2, g + (stout ? 1.8 : 1.66), BRONZE, BRONZE, 0, stout ? 6 : 4); if (k < n) { const e = TER.h(p[0] + (q[0] - p[0]) * (k + 1) / n, p[1] + (q[1] - p[1]) * (k + 1) / n); bar(D, [x, y], a, 0, L / n, -0.02, 0.02, g + 1.58, g + 1.62, BRONZE, BRONZE, g - e, 2); } } }
  if (segs.length) out.colliders.push({ segs, n: 'fence' }); out.colliders.push({ segs: edgeSegs(data), n: '' });
}
