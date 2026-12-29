// The ground between the halls: running track, ballpark, Cedar Grove Cemetery, World Peace Plaza, Notre Dame Circle, the library's pool, Irish Green, playing fields and greens.
// Places and sizes: OpenStreetMap and the public-domain aerial (USDA NAIP, 2022). Looks: pages of cemetery.nd.edu, hospitality.nd.edu (World Peace Plaza), ndworks.nd.edu and think.nd.edu
// (Notre Dame Circle), tour.nd.edu (Cedar Grove). Heights that no picture shows are assumed and say so. No names, seals or letters are drawn.
import { prepareArrival } from './arrival.js';
import * as THREE from 'three';
import { GeoBuilder, W, capPoly, outset, hash1, centroid, inPoly } from '../geo.js';
import { limestone, patch } from '../materials.js';
import { TER, baseOf, drapeTriangles } from '../terrain.js';
import { SURF } from '../surface.js';
import { LIME, LIME_D, Face, shade } from './eastparts.js';
import { GRAVES } from './graves.js';
import { prepareBeyond, beyondParts, beyondGround } from './beyond.js';
import { lots } from './lots.js';
import { preparePaving, prepareSports, sportsLines, sportsParts } from './sports.js';
import { prepareMore, moreParts, moreGround, COTTAGES } from './outdoors2.js';

const BLUE = 0x49668a, TAN = 0xa8977b, CLAY = 0x6d4a3d, CONC = 0xaaa394, PALE = 0xb9b5aa, GREY = 0x8f8d88, GREY2 = 0xa9a9a5, BRICK = 0x865c4a, GREEN = 0x526e35, SAND = 0xc4b48f, SLATE = 0x55534f;
const PEACE = [-206.4, 26.4], CIRCLE = [37, -422.5], POOL_RING = [424, -172.9], IRISH_RING = [278.3, -1085.5], SMALL = [-203.7, 6.3], STAND = 662297395, STANDS = [STAND, 662297396, 662297397, 594297312], CHAPEL = 1188700525;
const DIAL = [612.85, -318.05], RED = 0x80584c; // the round terrace with a compass and a sundial before Jordan Hall: size and place from the lawns round it (OpenStreetMap); looks: tour.nd.edu/locations/jordan-hall-of-science
const TAU = Math.PI * 2, polar = ([x, y], r, a) => [x + Math.cos(a) * r, y + Math.sin(a) * r], deg = (a) => a * Math.PI / 180;
const ring = (c, r, n = 48) => Array.from({ length: n }, (_, i) => polar(c, r, i / n * TAU));
const oval = (c, a, b, turn = 0, n = 20) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU, u = Math.cos(t) * a, v = Math.sin(t) * b, k = Math.cos(deg(turn)), s = Math.sin(deg(turn)); return [c[0] + u * k - v * s, c[1] + u * s + v * k]; });
const band = (c, r0, r1, a0, a1, n) => [...Array.from({ length: n + 1 }, (_, i) => polar(c, r1, deg(a0 + (a1 - a0) * i / n))), ...Array.from({ length: n + 1 }, (_, i) => polar(c, r0, deg(a1 + (a0 - a1) * i / n)))];

const INFIELD = [[826, -860], [827, -842], [832, -838], [840, -834.6], [848, -831.2], [854.4, -830.5], [854.5, -844], [859, -844], [859.2, -830.5], [866, -832], [885, -841], [897, -848], [902, -852], [905, -861], [905, -875], [897, -876], [897, -888], [899.5, -889.5], [899.5, -925], [898, -928], [887, -929], [885, -931], [848, -931], [846, -929.5], [835, -929], [828, -921], [826, -920]];
const FENCE = [[882.6, -728], [896.5, -667.5], [950, -662.8], [960, -663.5], [968, -666], [975, -670], [988, -682], [996, -692], [1000, -701], [1002, -711], [1001.5, -740], [999.5, -769.5], [942, -784.3], [899, -785], [892, -782.5], [886.5, -777.5], [884, -770]];
const LAWN = [[886.6, -727], [899.5, -673], [950, -669], [958, -669.5], [966, -672.5], [974, -679], [988, -694], [993, -702], [996, -713], [995.5, -740], [994, -765], [942, -780], [901, -780.5], [894, -778], [889, -773], [887.3, -766]];
const COURT = [[-371, -878.5], [-363.7, -865.8], [-345.5, -872.4], [-343.4, -877], [-331, -876], [-329.5, -889], [-342, -893], [-342.7, -902.6], [-346, -904], [-351.6, -905], [-361.9, -912.2], [-370.2, -898.5]], LAWNS = [[[-352.3, -875.5], [-344.8, -876.2], [-345.4, -885.4], [-355, -886.5]], [[-355.7, -890.6], [-344.8, -889.9], [-344.8, -900.6], [-351, -902]]];
// the four halls of niches: middle, half length and half width, direction of the ridge [degrees], as their roofs lie on the aerial
const HALLS4 = [[-361.3, -876.2, 6.4, 4.6, 70], [-359.6, -900.5, 6.6, 4.3, 114], [-335.1, -880, 5.1, 2.9, 170], [-334.4, -896.8, 4.6, 3.2, 22]];
// the nine holes as the aerial has them, but not the greens at the east end, where two halls and a street are being built today
const GREENS = [[-734, -438.5, 10, 12], [-668, -451, 11, 12], [-631, -618.5, 10, 12], [-543, -721.5, 10, 10.5], [-554, -772.5, 14, 12], [-859.5, -811, 12, 14], [-660, -924, 13, 10], [-906, -931, 15, 13]], BUNKERS = [[-748.5, -452.5, 3.6, 8, 40], [-716, -471, 5, 7, 20], [-655, -455.5, 4, 3.5], [-631, -455, 5.5, 4], [-806, -575, 4, 6, 0], [-812, -587, 2.8, 5, 0], [-631, -580, 10, 6], [-537.5, -550, 5.5, 7.5, 15], [-554.5, -654.5, 4.5, 4.5], [-555, -710, 4.5, 4], [-529, -725, 3, 3], [-772.5, -789.5, 6.5, 7.5], [-834.5, -799, 4, 4], [-877, -809, 2.8, 5, 10], [-749.5, -839, 5.5, 3.6, 20], [-670, -866, 4, 5.5, -10], [-918.5, -918.5, 5.5, 3.4, 40], [-648, -611, 3.6, 12, -10], [-616.5, -615, 2.6, 9, 12]];
const PINS = GREENS.map(([x, y]) => [x + 2, y - 3]), TREE = [26, -414];

// Before water, ground and walks are made: what lies on the ground, and what the older survey has standing there
export function prepareOutdoors(data) {
  if (TER.t) TER.t.flatten(ring(DIAL, 7.8, 32), Math.min(...ring(DIAL, 5.4, 16).map(h))); // a level terrace before Jordan Hall: the survey has bumps of a few centimetres
  // the Hall of Architecture was a pit of 4 to 5 m with a heap of earth beside it when the survey flew in 2017: ground and hall stand at the level round them
  if (TER.t) { TER.t.level(304, 416, -964, -844); const b = data.buildings.find((q) => q.id === 665964202); if (b) b.g = 223 + h([344, -908]) + 0.12; }
  if (data.outdoors) return; const L = data.outdoors = [], near = (p, c, r) => Math.hypot(p[0] - c[0], p[1] - c[1]) < r;
  // area t 'track': bare for grass and beds; `lift` over the ground, `disc` if feet should know
  const lay = (o, col, hl = [], x = {}) => { const a = { t: 'track', n: '', o, hl, col, ...x }; data.areas.push(a); L.push(a); return a; };
  const track = data.areas.find((a) => a.t === 'track'); if (track) { data.areas = data.areas.filter((a) => a !== track); lay(track.o, BLUE, [INFIELD]); lay([[854.4, -819.8], [859, -819.6], [859, -809.8], [854.4, -809.8]], BLUE); data.loop = track.hl[0]; }
  for (const a of data.areas) if (a.sp === 'athletics') lay(a.o, PALE, a.hl); lay([[885, -854.5], [890, -850.5], [895, -850], [898, -854], [897.5, -857.5], [894, -862]], SAND);
  const clay = data.areas.find((a) => a.t === 'sand' && near(a.o[0], [931.2, -730.2], 2)); if (clay) { data.areas = data.areas.filter((a) => a !== clay); lay(clay.o, CLAY, clay.hl); } lay(FENCE, TAN, [LAWN]); lay(ring([913.5, -754], 2.7, 16), CLAY);
  lay(COURT, BRICK, LAWNS); lay([[-58, -932.3], [-54, -926], [-37, -925.5], [-30.5, -932], [-36.5, -938.6], [-54, -939]], BRICK);
  for (const [l, c] of [[GREENS, GREEN], [BUNKERS, SAND]]) for (const [x, y, a, b, t = 0] of l) lay(oval([x, y], a, b, t, 16), c, [], { len: 4 });
  { const a = data.areas.find((q) => q.t === 'paved' && near(q.o[0], [-224.3, -399.9], 2)); if (a) a.t = 'grass'; } // the building site west of the quad was drawn as one white slab: lawn until somebody knows better (assumed)
  // World Peace Plaza: a paved round instead of the survey's ring of trails; the trails that lead to it are walks
  data.areas = data.areas.filter((a) => !(a.t === 'fountain' && near(a.o[0], PEACE, 8))); data.roads = data.roads.filter((r) => !(r.t === 'path' && (r.p.every((p) => near(p, PEACE, 13)) || (r.p.length > 8 && r.p.every((p) => near(p, [-201.5, 5.6], 6.5))))));
  for (const r of data.roads) if (r.t === 'path' && r.p.some((p) => near(p, PEACE, 48)) && r.p.every((p) => near(p, PEACE, 60))) { r.t = 'footway'; r.w = 2.4; r.f = 1; }
  for (let i = 0; i < 6; i++) { const r1 = 10.3 - i * 1.2; lay(ring(PEACE, r1, 40), i % 2 ? GREY : PALE, [ring(PEACE, i < 5 ? r1 - 1.2 : 1.4, 40)], { lift: 0.05 }); } lay(ring(SMALL, 5.2, 28), PALE, [ring(SMALL, 2.4, 28)], { lift: 0.05 });
  // Jordan Hall: the forecourt from the pointed doorway to the terrace, as wide as the survey's lawns leave it; the terrace of concrete in a ring of brick, the star of eight points
  data.areas.push({ t: 'plaza', n: '', o: [[606.6, -291.9], [607.3, -296.2], [606.6, -299.8], [606.9, -303], [609.4, -304.4], [609.5, -306.4], [608.7, -310.9], [610.6, -310.8], [615.2, -310.8], [615.9, -310.5], [614.6, -306], [614.7, -304.1], [616.8, -301.9], [616.8, -299.2], [615.6, -295.8], [615.3, -291.6]], hl: [] });
  data.roads = data.roads.filter((r) => !(r.f && r.p.length > 6 && r.p.every((p) => near(p, DIAL, 6.5)))); { const z = { lift: 0.05 }; // photograph and aerial: a pale field, a broad ring of red granite, a rim of tan pavers under the benches
    lay(ring(DIAL, 7.6, 44), 0x94826a, [ring(DIAL, 6.25, 44)], z); lay(ring(DIAL, 6.25, 44), RED, [ring(DIAL, 5.35, 44)], z); lay(ring(DIAL, 5.35, 44), GREY2, [], z);
    for (const a of [178, 162, 140, 124, 56, 40, 18, 2]) { const t = deg(a), [x, y] = polar(DIAL, 6.95, t); data.props?.push({ k: 'bench', x, y, a: Math.atan2(-Math.cos(t), Math.sin(t)) - Math.PI / 2 }); } }
  // Notre Dame Circle as rebuilt in 2025: a round terrace, a walk through the garden south of it
  for (const [r0, r1, c] of [[1.25, 3.2, CONC], [3.2, 3.5, SLATE], [3.5, 6.2, CONC], [6.2, 6.5, SLATE], [6.5, 9.3, CONC]]) lay(ring(CIRCLE, r1, 40), c, [ring(CIRCLE, r0, 40)], { lift: 0.085 }); lay(ring(CIRCLE, 1.25, 24), 0x4a3b26, [], { lift: 0.085 }); lay(band(CIRCLE, 13.7, 15.6, 184, 356, 30), TAN);
  data.roads.forEach((r) => { if (r.f && r.p.length === 2 && near(r.p[0], [15, -424], 2) && near(r.p[1], [57, -422], 2)) r.w = 3; });
  const plant = data.plants ||= []; { let k = 0; const put = (t, r, a, s = 1, turn = 0) => plant.push([t, ...polar(CIRCLE, r, deg(a)), deg(a) + Math.PI / 2 + turn, s, 1, -1, hash1(++k * 7.3)]);
    for (let a = 200; a <= 340; a += 7.6) put('low', 10.55, a, 1.05); for (let a = 192; a <= 348; a += 6) { put(['grass', 'sedum', 'hydrangea', 'lavender', 'aster'][k % 5], 11.7 + (k % 3) * 0.3, a, 0.9, a); put(['sedum', 'aster', 'grass'][k % 3], 12.8, a + 3, 0.85, a); } }
  { let k = 0; const put = (c, t, r, a, s) => plant.push([t, ...polar(c, r, a), a, s, 1, -1, hash1(++k * 3.7)]); for (let i = 0; i < 5; i++) put(POOL_RING, 'round', 1.45, i * TAU / 5, 0.85); for (let i = 0; i < 9; i++) put(IRISH_RING, 'viburnum', 3.2, i * TAU / 9, 1); for (let i = 0; i < 14; i++) put(IRISH_RING, i % 2 ? 'grass' : 'sedum', 4.2, i * TAU / 14 + 0.2, 0.9); put(IRISH_RING, 'viburnum', 0.6, 1, 1.15); put(IRISH_RING, 'viburnum', 1.1, 4, 1.1); }
  { let k = 0; for (const [a, b] of [[188, 214], [-34, -8]]) for (let q = a; q <= b; q += 8.5) plant.push([['round', 'dome', 'viburnum'][k % 3], ...polar(DIAL, 9.5, deg(q)), deg(q), k % 3 === 2 ? 1.15 : 1.05, 1, -1, hash1(++k * 5.1)]);
    // the photograph from the south: dwarf conifers, taller than wide by a third, in twos and threes between the benches; a low dark red hedge behind them, open at the walk
    for (const q of [178, 171.5, 153, 146.5, 127, 121, 58, 52, 46, 32, 26, 8, 2]) { const p = ['cone', ...polar(DIAL, 9 + 0.5 * (hash1(q * 3.1) - 0.5), deg(q)), deg(q * 7), 0.86 + 0.2 * hash1(q * 1.7), 1, -1, hash1(++k * 5.1)]; p.tall = 0.68; plant.push(p); }
    for (const [a, b] of [[126, 186], [-6, 56]]) { const n = Math.round((b - a) * Math.PI / 180 * 10.6 / 1.4); for (let i = 0; i < n; i++) { const q = a + (b - a) * (i + 0.5) / n; plant.push(['low', ...polar(DIAL, 10.6, deg(q)), deg(q) + Math.PI / 2 + (i % 2) * Math.PI, 1.15, 0.86, 16, hash1(++k * 5.1)]); } } }
  // round the library's pool, and the two paved rings
  const pool = data.areas.find((a) => a.n === 'Hesburgh Library Reflecting Pool'), sq = (o, hl) => data.areas.push({ t: 'plaza', n: '', o, hl }); if (pool) sq([[409.9, -121.3], [438.9, -120.1], [441.3, -167], [412.2, -168.3]], [outset(pool.o, 0.6)]); sq(ring(POOL_RING, 7.3), [ring(POOL_RING, 2.7, 28)]); sq(ring(IRISH_RING, 9.9), [ring(IRISH_RING, 4.9, 36)]);
  data.roads = data.roads.filter((r) => !(r.f && r.p.length > 6 && r.p.every((p) => near(p, IRISH_RING, 10.5))));
  // trees that stood there before
  const gone = (t) => (near(t, CIRCLE, 16.2) && !near(t, TREE, 1.5) && !near(t, [44, -410], 1)) || near(t, PEACE, 10.8) || near(t, SMALL, 5.4) || HALLS4.some(([x, y, a, b]) => near(t, [x, y], Math.hypot(a, b) + 0.6)) || (t[0] > -371 && t[0] < -329 && t[1] > -912 && t[1] < -866 && !LAWNS.some((l) => near(t, centroid(l), 4))) || (t[0] > 883 && t[0] < 999 && t[1] > -783 && t[1] < -663);
  data.trees = data.trees.filter((t) => !gone(t)); if (data.props) data.props = data.props.filter((p) => p.x == null || !(near([p.x, p.y], PEACE, 10) || near([p.x, p.y], CIRCLE, 16)));
  // the planted mounds round the paved corner at Angela and Eddy (lidar: up to 1.3 m high): closed groves in the aerial of 2022, crowns placed by it; the shrubs under them are assumed
  for (const [x, y, s] of [[250, -1089.5, 0.42], [254.5, -1084, 0.38], [262.5, -1087, 0.44], [266, -1092, 0.36], [259, -1060.5, 0.38], [261.5, -1069.5, 0.36], [268.5, -1068, 0.4], [271.5, -1059, 0.34], [284, -1071, 0.42], [288.5, -1077.5, 0.38]]) if (!data.trees.some((t) => near(t, [x, y], 3))) data.trees.push([x, y, s, 0]);
  { let k = 0; for (const [cx, cy, a, b, n] of [[257, -1090.5, 10, 4, 16], [266, -1070, 4, 8, 12], [286.5, -1075, 3.5, 5, 8]]) for (let i = 0; i < n; i++) { const t = i * 2.4, r = Math.sqrt((i + 0.5) / n); plant.push([k % 3 ? 'viburnum' : 'low', cx + Math.cos(t) * a * r, cy + Math.sin(t) * b * r, t, 0.9 + hash1(++k * 5.1) * 0.5, 1, -1, hash1(k * 3.3)]); } }
  // the ballpark's roofs and seats, and the chapel in the cemetery, are drawn below
  for (const b of data.buildings) if (STANDS.includes(b.id)) { b.park = b.m.map((m) => [...m]); b.m = b.m.map((m) => { const q = [...m]; q[6] = 0; q[7] = 0; return q; }); b.rf = []; b.w = b.w.map((w) => { const q = [...w]; q[6] = 0; return q; }); }
  { const b = data.buildings.find((q) => q.id === CHAPEL); if (b) { data.chapel = b; data.buildings = data.buildings.filter((q) => q !== b); } }
  prepareSports(data, lay); preparePaving(data); prepareMore(data, lay); prepareBeyond(data, lay); prepareArrival(data, lay);
}

// ---------------- laid flat: one mesh for the colours, one for the white lines, tiled ----------------
function flat() {
  const pos = [], uv = [], col = [];
  return { get n() { return pos.length / 9; }, add(gb, hex, len) { const d = drapeTriangles(gb.pos.view(), gb.uv.view(), TER.t, len), c = new THREE.Color(hex); for (let i = 0; i < d.pos.length; i++) pos.push(d.pos[i]); for (let i = 0; i < d.uv.length; i++) uv.push(d.uv[i]); for (let i = 0; i < d.pos.length / 3; i++) col.push(c.r, c.g, c.b); },
    build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; } };
}
const stripe = (gb, a, b, w) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / L * w / 2, y = (b[0] - a[0]) / L * w / 2; capPoly(gb, [[a[0] - x, a[1] - y], [b[0] - x, b[1] - y], [b[0] + x, b[1] + y], [a[0] + x, a[1] + y]], [], 0.05, 4, [1, 1, 1]); };
const loop = (gb, o, w, closed = true) => { for (let i = 0; i < o.length - (closed ? 0 : 1); i++) stripe(gb, o[i], o[(i + 1) % o.length], w); };
// a field from the corners of its outline: s along the longer side 0..1, t across
const field = (o) => { const e = [[0, 1], [1, 2]].map(([i, j]) => Math.hypot(o[i][0] - o[j][0], o[i][1] - o[j][1])), q = e[0] > e[1] ? o : [o[1], o[2], o[3], o[0]], [a, b, c, d] = q; return { L: Math.max(...e), B: Math.min(...e), P: (s, t) => [0, 1].map((k) => (a[k] * (1 - s) + b[k] * s) * (1 - t) + (d[k] * (1 - s) + c[k] * s) * t) }; };
function lines(data) {
  const gb = new GeoBuilder(), F = (sp, x) => { const a = data.areas.find((q) => q.sp === sp && Math.abs(centroid(q.o)[0] - x) < 6 && centroid(q.o)[1] < -400); return a && field(a.o); };
  if (data.loop) for (let i = 0; i <= 8; i++) { const o = i ? outset(data.loop, i * 1.22) : data.loop; loop(gb, o.flatMap((p, k) => { const q = o[(k + 1) % o.length], m = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; return [m(0.25), m(0.75)]; }), 0.07); }
  for (let i = 1; i < 9; i++) { const x = 817.6 - i * 1.22; stripe(gb, [x, -816], [x + 0.2, -838], 0.07); stripe(gb, [x + 1.2, -966], [x + 1.25, -979], 0.07); } for (const y of [-849, -939]) stripe(gb, [806.6, y], [817.8, y], 0.12);
  stripe(gb, [900.3, -764], [899.7, -673], 0.12); stripe(gb, [903, -767.4], [994, -765], 0.12); for (const [x, y] of [[927.9, -766.9], [927.6, -740], [900.4, -739.6], [901.4, -767.4]]) stripe(gb, [x - 0.2, y], [x + 0.2, y], 0.4);
  for (const x of [908.8, 975.7]) { const f = F('american_football', x); if (!f) continue; const e = 9.14 / f.L; for (let i = 0; i <= 20; i++) { const s = e + (1 - 2 * e) * i / 20; stripe(gb, f.P(s, 0), f.P(s, 1), 0.12); } loop(gb, [f.P(0, 0), f.P(1, 0), f.P(1, 1), f.P(0, 1)], 0.3); }
  sportsLines(gb, data, { stripe, loop, ring, field });
  { const f = F('soccer', 862); if (f) { loop(gb, [f.P(0, 0), f.P(1, 0), f.P(1, 1), f.P(0, 1)], 0.12); stripe(gb, f.P(0.5, 0), f.P(0.5, 1), 0.12); loop(gb, ring(f.P(0.5, 0.5), 9.15, 24), 0.12); for (const [d, w] of [[16.5, 40.3], [5.5, 18.3]]) for (const m of [0, 1]) { const s = m ? 1 - d / f.L : d / f.L, t = w / 2 / f.B; loop(gb, [f.P(m, 0.5 - t), f.P(s, 0.5 - t), f.P(s, 0.5 + t), f.P(m, 0.5 + t)], 0.12, false); } } }
  return gb;
}

// ---------------- standing parts, into the shared builders (heights are the world's) ----------------
const WHITE = [0.6, 0.6, 0.58], STEEL = [0.3, 0.31, 0.32], DARK = [0.035, 0.035, 0.037], ROOF = [0.085, 0.155, 0.27], PAD = [0.03, 0.07, 0.05], IVORY = [0.62, 0.6, 0.53];
const h = (p) => TER.h(p[0], p[1]);
// a wall along points, its top level with the ground plus `up`; a: half width
function wall(gb, pts, a, up, col, closed = false, foot = 0.25) {
  const n = pts.length, N = pts.map((p, i) => { const q = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)], r = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; return [-(r[1] - q[1]) / l, (r[0] - q[0]) / l]; });
  const V = (i, s, y) => { const p = [pts[i][0] + N[i][0] * a * s, pts[i][1] + N[i][1] * a * s]; return W(p, h(pts[i]) + y); };
  for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n; gb.face(V(i, -1, -foot), V(j, -1, -foot), V(j, -1, up), V(i, -1, up), col, [0, 0, 0, 1]); gb.face(V(j, 1, -foot), V(i, 1, -foot), V(i, 1, up), V(j, 1, up), col, [0, 0, 0, 1]); gb.face(V(i, -1, up), V(j, -1, up), V(j, 1, up), V(i, 1, up), col, [0, 0, 1, 1]); }
  if (!closed) for (const [i, s] of [[0, 1], [n - 1, -1]]) gb.face(V(i, s, -foot), V(i, -s, -foot), V(i, -s, up), V(i, s, up), col);
}
// an upright box, turned; top scaled by k
function post(gb, [x, y], a, b, turn, y0, y1, col, k = 1) {
  const c = Math.cos(turn), s = Math.sin(turn), V = (i, j, m, z) => { const u = i * a * m, v = j * b * m; return [x + u * c - v * s, z, -(y + u * s + v * c)]; };
  for (const [i, j, e, f] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) gb.face(V(i, j, 1, y0), V(e, f, 1, y0), V(e, f, k, y1), V(i, j, k, y1), col); if (k > 0.02) gb.face(V(-1, -1, k, y1), V(1, -1, k, y1), V(1, 1, k, y1), V(-1, 1, k, y1), col);
}
const foot = ([x, y], a, b, t) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + i * a * Math.cos(t) - j * b * Math.sin(t), y + i * a * Math.sin(t) + j * b * Math.cos(t)]);
// lathe of [r, height] rows
function round(gb, c, rows, y0, n, col) { for (let k = 0; k + 1 < rows.length; k++) for (let i = 0; i < n; i++) { const [r, a] = rows[k], [s, b] = rows[k + 1], p = i / n * TAU, q = (i + 1) / n * TAU; gb.face(W(polar(c, r, p), y0 + a), W(polar(c, r, q), y0 + a), W(polar(c, s, q), y0 + b), W(polar(c, s, p), y0 + b), col, [0, 0, 0, 0]); } }
// a pitched roof over a rectangle in plan: hip cuts the ends back
function pitched(gb, [x, y], hu, hv, t, e, r, hip, over, col) {
  const U = [Math.cos(t), Math.sin(t)], P = (u, v, z) => [x + U[0] * u - U[1] * v, z, -(y + U[1] * u + U[0] * v)], A = hu + over, B = hv + over, R = hip ? Math.max(0, hu - hv) : A, z = e - over * r / hv, L = Math.hypot(hv, r) / 1.6, q = (a, b, c, d, w) => gb.quad(a, b, c, d, [0, 0], [w / 1.6, 0], [w / 1.6, L], [0, L], col);
  q(P(-A, -B, z), P(A, -B, z), P(R, 0, e + r), P(-R, 0, e + r), 2 * A); q(P(A, B, z), P(-A, B, z), P(-R, 0, e + r), P(R, 0, e + r), 2 * A);
  if (hip) { gb.tri(P(A, -B, z), P(A, B, z), P(R, 0, e + r), [0, 0], [1, 0], [0.5, 1], col); gb.tri(P(-A, B, z), P(-A, -B, z), P(-R, 0, e + r), [0, 0], [1, 0], [0.5, 1], col); }
}

function ballpark(gbs, data, out) {
  const { trim, detail } = gbs;
  for (const id of STANDS) { const b = data.buildings.find((q) => q.id === id); if (!b?.park) continue; const g = baseOf(b); for (const [x, y, hu, hv, turn, e, k, r] of b.park) if (k && r && !(id === STAND && x > 885)) pitched(trim, [x, y], hu, hv, b.ax + (turn ? Math.PI / 2 : 0), g + e + 0.15, r, k === 2, 0.5, ROOF); }
  // rows of seats round home plate: outline from the aerial, rise after the survey's heights
  const inn = [[882.6, -759], [882.9, -770.5], [885.6, -778.6], [891.4, -784], [898.5, -786.6], [911.2, -786.6]], ou = [[871.6, -759], [871.8, -773.5], [876, -785], [884.4, -793.6], [895.5, -798.4], [911.2, -798.4]], g = 225.39 - 223, N = 7;
  for (let i = 0; i + 1 < inn.length; i++) for (let k = 0; k < N; k++) { const at = (j, f) => [inn[j][0] + (ou[j][0] - inn[j][0]) * f, inn[j][1] + (ou[j][1] - inn[j][1]) * f], y = g + 3 + k * 0.34, y0 = k ? y - 0.34 : g - 0.5, a = at(i, k / N), b = at(i + 1, k / N), c = at(i + 1, (k + 1) / N), d = at(i, (k + 1) / N); trim.face(W(b, y0), W(a, y0), W(a, y), W(b, y), shade(WHITE, 0.85)); trim.face(W(b, y), W(a, y), W(d, y), W(c, y), WHITE); }
  for (const [a, b, e] of [[inn[0], ou[0], 0], [inn[5], ou[5], 1]]) { const p = e ? [b, a] : [a, b]; trim.face(W(p[1], g - 0.5), W(p[0], g - 0.5), W(p[0], g + 3), W(p[1], g + 3), shade(WHITE, 0.8)); }
  // padded wall round the outfield (2.4 m, assumed), low rail along the lines, posts and wires of the backstop (9 m, assumed)
  const far = FENCE.slice(1, 12), rail = [[FENCE[0], FENCE[1]], [FENCE[11], FENCE[12]]]; wall(trim, far, 0.08, 2.4, PAD); out.colliders.push({ segs: far.slice(1).map((p, i) => [far[i], p]) }); for (const r of rail) wall(trim, r, 0.06, 1.15, PAD); out.colliders.push({ segs: rail, low: true });
  const net = [FENCE[0], FENCE[16], FENCE[15], FENCE[14], FENCE[13], FENCE[12]]; wall(trim, net, 0.06, 0.9, PAD); out.colliders.push({ segs: net.slice(1).map((p, i) => [net[i], p]) });
  for (const p of net) post(trim, p, 0.09, 0.09, 0, h(p) - 0.3, h(p) + 9, STEEL); for (let i = 0; i + 1 < net.length; i++) for (let z = 1.8; z < 9.1; z += 1.2) { const a = net[i], b = net[i + 1], y = h(a) + z, k = h(b) + z; detail.face(W(a, y), W(b, k), W(b, k + 0.014), W(a, y + 0.014), DARK); }
  // covers of the jumping pits beside the track
  for (const [x0, x1, y0, y1] of [[823, 826.5, -859, -850], [819, 822, -870, -861], [823.4, 827, -921, -912], [819.4, 822.6, -933, -924]]) { const c = [(x0 + x1) / 2, (y0 + y1) / 2]; post(trim, c, (x1 - x0) / 2, (y1 - y0) / 2, 0, h(c) - 0.1, h(c) + 0.7, WHITE, 0.97); out.colliders.push({ o: foot(c, (x1 - x0) / 2, (y1 - y0) / 2, 0), n: '' }); }
}

function goals(gbs, data, out) {
  const bar = (gb, a, b, y0, y1, r, col) => { const t = Math.atan2(b[1] - a[1], b[0] - a[0]), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; post(gb, c, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + r, r, t, y0, y1, col); }, hit = (p) => out.colliders.push({ o: foot(p, 0.15, 0.15, 0), n: '' });
  for (const a of data.areas) { const c = a.sp && centroid(a.o); if (!c || c[1] > -400 || c[1] < -650 || c[0] < 800 || c[0] > 1020) continue; const f = field(a.o);
    for (const m of [0, 1]) {
      if (a.sp === 'american_football') { const o = m ? 1 + 2 / f.L : -2 / f.L, q = f.P(m, 0.5), p = f.P(o, 0.5), w = 2.82 / f.B, l = f.P(m, 0.5 - w), r = f.P(m, 0.5 + w), g = h(q), Y = [0.62, 0.42, 0.03]; post(gbs.trim, p, 0.1, 0.1, 0, g - 0.2, g + 3.05, Y); bar(gbs.trim, p, q, g + 2.95, g + 3.1, 0.07, Y); bar(gbs.trim, l, r, g + 3.0, g + 3.13, 0.065, Y); for (const e of [l, r]) post(gbs.trim, e, 0.05, 0.05, 0, g + 3.05, g + 12, Y); hit(p); }
      else { const lax = a.sp === 'lacrosse', w = (lax ? 0.92 : 3.66) / f.B, H = lax ? 1.83 : 2.44, s = lax ? (m ? 1 - 13.7 / f.L : 13.7 / f.L) : m, d = (m ? 1 : -1) * (lax ? 2.1 : 1.9) / f.L, l = f.P(s, 0.5 - w), r = f.P(s, 0.5 + w), L = f.P(s + d, 0.5 - w * (lax ? 0.05 : 1)), R = f.P(s + d, 0.5 + w * (lax ? 0.05 : 1)), g = h(l), c = lax ? [0.55, 0.12, 0.02] : IVORY; for (const e of [l, r]) { post(gbs.trim, e, 0.05, 0.05, 0, g - 0.1, g + H, c); hit(e); } bar(gbs.trim, l, r, g + H - 0.1, g + H, 0.05, c); bar(gbs.detail, L, R, g, g + 0.06, 0.03, c); for (const [e, k] of [[l, L], [r, R]]) bar(gbs.detail, e, k, g, g + 0.06, 0.03, c); }
    } }
  for (const p of PINS) { const g = h(p); post(gbs.detail, p, 0.012, 0.012, 0, g, g + 2.1, IVORY); gbs.detail.face(W(p, g + 1.75), W([p[0] + 0.45, p[1]], g + 1.75), W([p[0] + 0.45, p[1]], g + 2.08), W(p, g + 2.08), [0.4, 0.33, 0.05]); }
}

function peace(gbs, out) {
  const { trim } = gbs, g = h(PEACE) + 0.05; // fountain: a wide black granite dish that water runs over, on a narrow foot, so level that it mirrors the sky
  round(trim, PEACE, [[1.5, -0.2], [1.6, 0.05], [2.35, 0.62], [2.62, 0.86], [2.6, 0.92]], g, 32, DARK); for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, b = (i + 1) / 32 * TAU; gbs.glass.tri(W(PEACE, g + 0.925), W(polar(PEACE, 2.6, a), g + 0.92), W(polar(PEACE, 2.6, b), g + 0.92), [0, 0], [1, 0], [1, 1], [0.55, 0.6, 0.65]); }
  round(trim, PEACE, [[10.32, -0.15], [10.3, 0]], g, 40, LIME_D); out.colliders.push({ o: ring(PEACE, 2.5, 16), n: '' });
  const seat = (c, r, a0, a1, n) => { const p = Array.from({ length: n + 1 }, (_, i) => polar(c, r, deg(a0 + (a1 - a0) * i / n))); wall(trim, p, 0.26, 0.5, LIME); out.colliders.push({ segs: p.slice(1).map((q, i) => [p[i], q]), low: true, n: '' }); };
  seat(PEACE, 9, 150, 232, 14); seat([-220, 40], 5.8, 115, -5, 12); seat([-216.5, 43.5], 11, 195, 236, 8); round(trim, SMALL, [[2.4, -0.2], [2.4, 0.45], [2.0, 0.45], [2.0, 0.2]], h(SMALL), 24, LIME); out.colliders.push({ o: ring(SMALL, 2.4, 14), n: '' });
}

function circle(gbs, out) {
  const { trim } = gbs, C = CIRCLE, arc = (r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => polar(C, r, deg(a0 + (a1 - a0) * i / n))), solid = (p, low = true) => out.colliders.push({ segs: p.slice(1).map((q, i) => [p[i], q]), low, n: '' });
  for (const [a, b] of [[18, 82], [98, 162]]) { const p = arc(9.55, a, b, 9), s = arc(9.05, a + 1, b - 1, 9); wall(trim, p, 0.22, 1.0, LIME); wall(trim, p, 0.28, 1.08, LIME_D, false, -1.0); wall(trim, s, 0.24, 0.45, LIME); solid(p); solid(s); }
  { const p = arc(9.5, 200, 340, 18); wall(trim, p, 0.25, 0.5, LIME); solid(p); const q = arc(13.4, 190, 350, 22); wall(trim, q, 0.16, 0.34, LIME); const o = arc(16.4, 188, 352, 26); wall(trim, o, 0.2, 0.42, LIME); solid(o); }
  // a pair of piers on either side of the two entrances: rounded shoulders and a lantern
  for (const a of [13, -13, 167, 193]) { const p = polar(C, 9.55, deg(a)), t = deg(a), y = h(p); post(trim, p, 0.55, 0.55, t, y - 0.3, y + 0.35, LIME_D); post(trim, p, 0.45, 0.45, t, y + 0.35, y + 2.0, LIME); post(trim, p, 0.52, 0.52, t, y + 2.0, y + 2.12, LIME_D); post(trim, p, 0.45, 0.45, t, y + 2.12, y + 2.45, LIME, 0.8); post(trim, p, 0.36, 0.36, t, y + 2.45, y + 2.72, LIME, 0.35); const l = polar(C, 9.0, deg(a)); post(gbs.detail, l, 0.09, 0.09, t, y + 1.45, y + 1.8, [0.7, 0.5, 0.25]); post(gbs.detail, l, 0.12, 0.12, t, y + 1.8, y + 1.92, DARK, 0.3); out.colliders.push({ o: foot(p, 0.55, 0.55, t), n: '' }); }
  const s = polar(C, 9.6, Math.PI / 2), y = h(s); for (const [w, a, b, c] of [[1.0, -0.3, 0.3, LIME_D], [0.8, 0.3, 1.75, LIME], [0.9, 1.75, 1.9, LIME_D]]) post(trim, s, w, w, 0, y + a, y + b, c); out.colliders.push({ o: foot(s, 1, 1, 0), n: '' }); out.lady = { p: s, y: y + 1.9 };
}

// the rose laid in the field: joints, a ring of dark and pale hours, eight long points of red granite with short ones between, the letters of the winds
function compass(w) {
  const G = new Map(), t0 = deg(2.6), at = (r, a, e) => W(polar(DIAL, r, a), 0.052 + e / 3), DK = 0x2b2b2c, WH = 0xd6d5cf, JT = 0x6f6f6c, R1 = 0x6e3a30, R2 = 0x935c50, BRONZE = 0x4d402f;
  const q = (a, b, c, d, col) => { let g = G.get(col); if (!g) G.set(col, g = new GeoBuilder()); const up = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]) < 0, l = up ? [a, b, c, d] : [d, c, b, a]; g.quad(...l, ...l.map((p) => [p[0] / 4, p[2] / 4]), [1, 1, 1]); };
  const arcs = (r, w, n, col, e) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + t0, b = (i + 1) / n * TAU + t0, c = col(i); if (c) q(at(r - w, a, e), at(r + w, a, e), at(r + w, b, e), at(r - w, b, e), c); } };
  arcs(3.68, 0.075, 120, (i) => (i % 2 ? WH : DK), 0.008); arcs(2.35, 0.012, 48, () => JT, 0.007); arcs(5.34, 0.014, 60, () => JT, 0.007);
  for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * TAU + t0, L = (r) => 0.013 / r; for (const [r0, r1] of [[2.35, 3.6], [3.76, 5.33]]) if (i % 2 || r0 > 3) q(at(r0, a - L(r0), 0.007), at(r1, a - L(r1), 0.007), at(r1, a + L(r1), 0.007), at(r0, a + L(r0), 0.007), JT); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + t0, l = i % 2 ? 1.65 : i % 4 ? 2.6 : 2.72, w = i % 2 ? 0.14 : i % 4 ? 0.17 : 0.25, e = i % 2 ? 0.01 : 0.013; for (const s of [-1, 1]) { const c = at(0.6, a, e), t = at(l, a, e), b = at(1.0, a + s * w, e); q(...(s < 0 ? [c, b, t, t] : [c, t, t, b]), s < 0 ? R1 : R2); } }
  // strokes on a field 1 wide and 1.3 high, read from the middle outwards
  const S = [[0.92, 1.05], [0.7, 1.26], [0.32, 1.28], [0.1, 1.06], [0.2, 0.8], [0.76, 0.52], [0.92, 0.26], [0.7, 0.03], [0.28, 0.03], [0.06, 0.24]], GL = { N: [[[0.05, 0], [0.05, 1.3], [0.95, 0], [0.95, 1.3]]], E: [[[0.95, 0], [0.1, 0], [0.1, 1.3], [0.95, 1.3]], [[0.1, 0.67], [0.75, 0.67]]], W: [[[0, 1.3], [0.27, 0], [0.5, 1.0], [0.73, 0], [1, 1.3]]], S: [S] };
  ['E', 'NE', 'N', 'NW', 'W', 'SW', 'S', 'SE'].forEach((word, i) => { const a = i / 8 * TAU + t0, k = word.length > 1 ? 0.3 : 0.42, o = polar(DIAL, 3.0, a), u = [-Math.sin(a), Math.cos(a)], v = [-Math.cos(a), -Math.sin(a)]; // they stand with the foot to the rim
    [...word].forEach((c, j) => { const x0 = (j - (word.length - 1) / 2) * 1.25 - 0.5; for (const l of GL[c]) for (let n = 0; n + 1 < l.length; n++) { const P = ([x, y]) => [0, 1].map((d) => o[d] + (u[d] * (x + x0) + v[d] * (y - 0.65)) * k), A = P(l[n]), B = P(l[n + 1]), d = [B[0] - A[0], B[1] - A[1]], m = Math.hypot(...d), t = 0.028, n0 = [-d[1] / m * t, d[0] / m * t], e = [d[0] / m * t * 0.7, d[1] / m * t * 0.7], X = (p, s, f) => { const r = [p[0] + n0[0] * s + e[0] * f, p[1] + n0[1] * s + e[1] * f]; return W(r, 0.057); }; q(X(A, -1, -1), X(B, -1, 1), X(B, 1, 1), X(A, 1, -1), BRONZE); } }); });
  for (const [col, g] of G) w.add(g, col, 12);
}
// the sundial: a six-sided stone stand with pointed niches and moulded rims, a bronze plate, the gnomon and two rings on it. Sizes by eye against the benches
function dial(gbs, out) {
  const { trim } = gbs, fine = gbs.fine || gbs.detail || trim, y = h(DIAL) + 0.05, BRONZE = [0.10, 0.075, 0.05]; 
  round(trim, DIAL, [[1.02, -0.2], [1.02, 0.14], [0.94, 0.17], [0.86, 0.17], [0.86, 0.28], [0.80, 0.34]], y, 6, LIME_D); round(trim, DIAL, [[0.80, 1.18], [0.86, 1.22], [0.95, 1.30], [0.95, 1.38], [0.90, 1.42], [0, 1.42]], y, 6, LIME);
  for (let i = 0; i < 6; i++) { const F = new Face(polar(DIAL, 0.8, (i + 1) / 6 * TAU), polar(DIAL, 0.8, i / 6 * TAU)), G = F.n[0] * Math.cos((i + 0.5) / 6 * TAU) + F.n[1] * Math.sin((i + 0.5) / 6 * TAU) > 0 ? F : new Face(polar(DIAL, 0.8, i / 6 * TAU), polar(DIAL, 0.8, (i + 1) / 6 * TAU)), m = G.L / 2, w = 0.24, top = (x) => y + 0.86 + 0.24 * (1 - (Math.abs(x) / w) ** 1.6);
    for (let k = 0; k < 8; k++) { const a = -w + k * w / 4, b = a + w / 4; trim.quad(G.P(m + a, 0, top(a)), G.P(m + b, 0, top(b)), G.P(m + b, 0, y + 1.2), G.P(m + a, 0, y + 1.2), [0, 0], [1, 0], [1, 1], [0, 1], LIME); trim.quad(G.P(m + a, -0.16, top(a)), G.P(m + b, -0.16, top(b)), G.P(m + b, 0, top(b)), G.P(m + a, 0, top(a)), [0, 0], [1, 0], [1, 1], [0, 1], shade(LIME_D, 0.7)); trim.quad(G.P(m + a, -0.16, y + 0.3), G.P(m + b, -0.16, y + 0.3), G.P(m + b, -0.16, top(b)), G.P(m + a, -0.16, top(a)), [0, 0], [1, 0], [1, 1], [0, 1], shade(LIME_D, 0.45)); }
    G.flat(trim, 0, m - w, y + 0.3, y + 1.2, 0, LIME); G.flat(trim, m + w, G.L, y + 0.3, y + 1.2, 0, LIME); for (const e of [-1, 1]) { const s = m + e * w, q = [G.P(s, 0, y + 0.3), G.P(s, -0.16, y + 0.3), G.P(s, -0.16, y + 0.86), G.P(s, 0, y + 0.86)]; trim.quad(...(e < 0 ? q : q.reverse()), [0, 0], [1, 0], [1, 1], [0, 1], shade(LIME_D, 0.75)); G.box(fine, ...[s + e * 0.02, s + e * 0.055].sort((p, r) => p - r), 0, 0.025, y + 0.34, y + 0.9, LIME); } }
  round(trim, DIAL, [[0.62, 1.42], [0.62, 1.45], [0, 1.455]], y, 20, BRONZE); const rod = (a, b, r) => { for (let i = 0; i < 5; i++) { const d = [0, 1, 2].map((k) => b[k] - a[k]), l = Math.hypot(...d), u = d.map((v) => v / l), n = Math.abs(u[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], e = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]], el = Math.hypot(...e), E = e.map((v) => v / el), f = [u[1] * E[2] - u[2] * E[1], u[2] * E[0] - u[0] * E[2], u[0] * E[1] - u[1] * E[0]], p = (c, t) => { const g = [0, 1, 2].map((k) => c[k] + (E[k] * Math.cos(t) + f[k] * Math.sin(t)) * r); return W([DIAL[0] + g[0], DIAL[1] + g[1]], y + 1.45 + g[2]); }, t0 = i / 5 * TAU, t1 = (i + 1) / 5 * TAU; trim.quad(p(a, t0), p(a, t1), p(b, t1), p(b, t0), [0, 0], [1, 0], [1, 1], [0, 1], BRONZE); } };
  const lat = deg(41.7), N = 0.62; rod([0, -0.45, 0.03], [0, -0.45 + N * 1.5 * Math.cos(lat), 0.03 + N * 1.5 * Math.sin(lat)], 0.016); rod([0, 0.22, 0], [0, 0.22, 0.62], 0.014); for (let i = 0; i < 14; i++) { const a = Math.PI + i / 14 * Math.PI, b = Math.PI + (i + 1) / 14 * Math.PI, c = [0, -0.08, 0.40], p = (t) => [Math.cos(t) * 0.42, c[1] - Math.sin(t) * 0.42 * -Math.sin(lat), c[2] + Math.sin(t) * 0.42 * Math.cos(lat) ]; rod(p(a), p(b), 0.018); }
  out.colliders.push({ o: ring(DIAL, 1.0, 6), n: '' });
}

function rings(gbs, data, out) { // kerbs of the two planted rings
  for (const [c, r] of [[POOL_RING, 2.7], [IRISH_RING, 4.9]]) { wall(gbs.trim, ring(c, r - 0.15, 28), 0.15, 0.42, LIME, true); out.colliders.push({ o: ring(c, r, 18), n: '' }); }
}

const ROOF_GREY = [0.62, 0.62, 0.66];
function cemetery(gbs, data, out) {
  const { trim, plain, roofs } = gbs, BUFF = [1.22, 1.16, 1.0], GRANITE = [0.055, 0.045, 0.05];
  for (const [x, y, hu, hv, turn] of HALLS4) { // buff brick, stone piers, dark granite fronts of the niches, an arch through the gable that looks on the court. Eaves 4.2 m (assumed)
    const t = deg(turn), c = Math.cos(t), s = Math.sin(t), P = (u, v) => [x + u * c - v * s, y + u * s + v * c], g = Math.min(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => h(P(i * hu, j * hv)))) + 0.1, E = 4.2, R = hv * 0.55, K = [P(-hu, -hv), P(hu, -hv), P(hu, hv), P(-hu, hv)];
    K.forEach((p, i) => { const F = new Face(p, K[(i + 1) % 4]), L = F.L, gable = i % 2, q = (gb, a, b, z0, z1, o, col, br) => F.flat(gb, a, b, g + z0, g + z1, o, col, br), hole = gable ? [{ a: L / 2 - 1.25, b: L / 2 + 1.25, y0: g + 0.02, y1: g + 2.2, r: 1.25, n: 8 }] : [];
      F.wall(plain, 0, L, g - 0.6, g + E, hole, 0, BUFF, true); q(trim, 0, L, -0.6, 0.35, 0.06, LIME_D); q(trim, 0, L, E - 0.3, E, 0.05, LIME); for (const a of [0, L]) F.box(trim, a - 0.32, a + 0.32, -0.3, 0.12, g - 0.6, g + E, LIME);
      if (gable) { plain.tri(F.P(0, 0, g + E), F.P(L, 0, g + E), F.P(L / 2, 0, g + E + R), [0, E / 1.6], [L / 1.6, E / 1.6], [L / 3.2, (E + R) / 1.6], BUFF); F.fill(gbs, hole[0], 0, { z: 0.6, rev: LIME, glass: [0.25, 0.22, 0.2], slim: true, sill: null }); const w = Math.min(1.5, L / 2 - 2.1); if (w > 0.6) for (const m of [0.75, L - 0.75 - w]) { q(trim, m, m + w, 0.35, 2.9, 0.03, GRANITE); F.box(trim, m - 0.12, m + w + 0.12, 0, 0.1, g + 2.9, g + 3.1, LIME); } }
      else { const n = Math.round((L - 1.2) / 2.6), w = (L - 1.2) / n; for (let k = 0; k < n; k++) q(trim, 0.6 + k * w + 0.22, 0.6 + (k + 1) * w - 0.22, 0.35, 3.1, 0.03, GRANITE); } });
    pitched(roofs.slate, [x, y], hu, hv, t, g + E, R, false, 0.45, ROOF_GREY); out.colliders.push({ o: K, n: 'Cedar Grove' }); if (hu > 6) { const e = P(hu - 0.2, 0), z = g + E + R; post(trim, e, 0.07, 0.07, t, z, z + 1.1, [0.09, 0.045, 0.03]); post(trim, e, 0.07, 0.36, t, z + 0.62, z + 0.76, [0.09, 0.045, 0.03]); }
  }
  const b = data.chapel; if (b) { // white walls, a dark roof, a porch let into the east gable and a white turret over it (cemetery.nd.edu). Side windows are assumed
    const g = baseOf(b), hu = 6, hv = 4.35, E = 3.38, R = 3.56, c = Math.cos(b.ax), s = Math.sin(b.ax), P = (u, v) => [-46.1 + u * c - v * s, -932.3 + u * s + v * c], K = [P(-hu, -hv), P(hu, -hv), P(hu, hv), P(-hu, hv)], V = [0.72, 0.71, 0.67], LOW = [0.16, 0.075, 0.05];
    K.forEach((p, i) => { const F = new Face(p, K[(i + 1) % 4]), L = F.L, holes = i === 1 ? [{ a: L / 2 - 1.8, b: L / 2 + 1.8, y0: g + 0.05, y1: g + 2.95 }] : i === 3 ? [] : [2.4, 6, 9.6].map((m) => ({ a: m - 0.5, b: m + 0.5, y0: g + 1.0, y1: g + 2.6 }));
      F.wall(trim, 0, L, g - 0.6, g + E, holes, 0, V); if (i % 2) trim.tri(F.P(0, 0, g + E), F.P(L, 0, g + E), F.P(L / 2, 0, g + E + R), [0, 0], [1, 0], [0.5, 1], V);
      if (i !== 1) for (const q of holes) F.fill(gbs, q, 0, { z: 0.12, rev: V, frame: V, ny: [q.y0 + 0.8], sill: V });
      else { const q = holes[0], z = -1.6, f = (a, b, d, e, k) => trim.face(a, b, d, e, k); f(F.P(q.a, 0, q.y0), F.P(q.a, z, q.y0), F.P(q.a, z, q.y1), F.P(q.a, 0, q.y1), V); f(F.P(q.b, z, q.y0), F.P(q.b, 0, q.y0), F.P(q.b, 0, q.y1), F.P(q.b, z, q.y1), V); f(F.P(q.a, z, q.y1), F.P(q.b, z, q.y1), F.P(q.b, 0, q.y1), F.P(q.a, 0, q.y1), shade(V, 0.8)); f(F.P(q.a, 0, q.y0), F.P(q.b, 0, q.y0), F.P(q.b, z, q.y0), F.P(q.a, z, q.y0), LIME_D); F.flat(trim, q.a, q.b, q.y0, q.y1, z, V); F.flat(trim, L / 2 - 0.9, L / 2 + 0.9, q.y0, q.y0 + 2.3, z + 0.03, LOW); for (const m of [q.a + 0.12, q.b - 0.12]) F.box(trim, m - 0.12, m + 0.12, -0.2, 0.06, q.y0, q.y1, V); } });
    pitched(roofs.slate, P(0, 0), hu, hv, b.ax, g + E, R, false, 0.45, [0.36, 0.29, 0.26]); post(trim, P(-7.2, 0), 1.25, 2.1, b.ax, g - 0.5, g + 3.2, V); post(trim, P(-7.2, 0), 1.4, 2.25, b.ax, g + 3.2, g + 3.35, V); out.colliders.push({ o: K, n: 'Cedar Grove' }, { o: foot(P(-7.2, 0), 1.25, 2.1, b.ax), n: 'Cedar Grove' });
    const y = g + E + R, p = P(3.6, 0); post(trim, p, 0.62, 0.62, b.ax, y - 0.9, y + 0.5, V); post(trim, p, 0.72, 0.72, b.ax, y + 0.5, y + 0.6, V); for (const o of foot(p, 0.42, 0.42, b.ax)) post(trim, o, 0.08, 0.08, b.ax, y + 0.6, y + 1.5, V); post(trim, p, 0.66, 0.66, b.ax, y + 1.5, y + 2.7, V, 0.03); }
}

// ---------------- headstones ----------------
const decode = () => { const s = atob(GRAVES), u = new Uint16Array(s.length / 2); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i * 2) | s.charCodeAt(i * 2 + 1) << 8; const l = []; for (let i = 0; i < u.length; i += 2) l.push([u[i] / 10 - 440, u[i + 1] / 10 - 1076]); return l; };
const STONES = [[0.30, 0.29, 0.28], [0.40, 0.38, 0.35], [0.20, 0.19, 0.19], [0.47, 0.44, 0.38], [0.29, 0.21, 0.19]];
// phones: a dozen shapes, each stone one of them, stretched to its size; filled again when the eye has moved five metres. Material as the stone of the windows, so no program of its own
function stones(list, out) {
  const shape = (kind, col) => { const gb = new GeoBuilder(true), O = [0, 0], V = (u, v, z) => [u, z, -v], F = (...q) => gb.face(...q, col);
    if (kind < 2) { const a = kind ? 0.2 : 0.17, w = 0.5, H = 1; F(V(a, -w, -0.1), V(a, w, -0.1), V(a, w, H * 0.6), V(a, -w, H * 0.6)); F(V(-a, w, -0.1), V(-a, -w, -0.1), V(-a, -w, H), V(-a, w, H)); F(V(a, -w, H * 0.6), V(a, w, H * 0.6), V(-a, w, H), V(-a, -w, H)); for (const s of [1, -1]) F(V(s * a, s * w, -0.1), V(-s * a, s * w, -0.1), V(-s * a, s * w, s > 0 ? H : H * 0.6), V(s * a, s * w, s > 0 ? H * 0.6 : H)); }
    else if (kind === 5) { const a = 0.12, b = 0.5, H = 1; F(V(a, -b, 0), V(a, b, 0), V(a, b, H), V(a, -b, H)); F(V(-a, b, 0), V(-a, -b, 0), V(-a, -b, H), V(-a, b, H)); F(V(a, -b, H), V(a, b, H), V(-a, b, H), V(-a, -b, H)); }
    else { const w = 0.5, H = 1; post(gb, O, 0.26, kind === 2 ? 0.65 : 0.32, 0, -0.1, kind === 2 ? 0.22 : 0.2, shade(col, 0.9));
      if (kind === 2) { const a = 0.11, m = 4, top = (i) => H - 0.14 * (2 * i / m - 1) ** 2, s = (i) => -w + 2 * w * i / m, U = [[0, 0], [1, 0], [1, 1], [0, 1]]; for (let i = 0; i < m; i++) { gb.quad(V(a, s(i), 0.2), V(a, s(i + 1), 0.2), V(a, s(i + 1), top(i + 1)), V(a, s(i), top(i)), ...U, col); gb.quad(V(-a, s(i + 1), 0.2), V(-a, s(i), 0.2), V(-a, s(i), top(i)), V(-a, s(i + 1), top(i + 1)), ...U, col); gb.quad(V(a, s(i), top(i)), V(a, s(i + 1), top(i + 1)), V(-a, s(i + 1), top(i + 1)), V(-a, s(i), top(i)), ...U, col); } for (const e of [1, -1]) gb.quad(V(e * a, e * w, 0.2), V(-e * a, e * w, 0.2), V(-e * a, e * w, H - 0.14), V(e * a, e * w, H - 0.14), ...U, col); }
      else if (kind === 3) { post(gb, O, 0.07, 0.09, 0, 0.2, 1.35, col); post(gb, O, 0.07, 0.34, 0, 0.85, 1.05, col); } else { post(gb, O, 0.18, 0.18, 0, 0.2, 1.82, col, 0.65); post(gb, O, 0.12, 0.12, 0, 1.82, 2, col, 0.02); } }
    return gb.build(); };
  const mat = limestone(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }), true), l = new THREE.LOD(), root = new THREE.Group(), sets = new Map(), M = new THREE.Matrix4(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3();
  const add = (key, kind, col) => { let s = sets.get(key); if (!s) sets.set(key, s = { kind, col, l: [] }); return s.l; }, put = (key, kind, col) => { const o = add(key, kind, col); for (const x of M.elements) o.push(x); };
  for (const { x, y, g, kind, ci, w, H, t } of list) {
    Q.setFromAxisAngle(Y, t); X.set(x, g, -y); const near = kind === 2 ? S.set(1, H, 2 * w) : kind < 2 ? S.set(1, H, 2 * w) : kind === 3 ? S.set(1, 1, 1) : S.set(1, H / 2, 1); M.compose(X, Q, near); const c = kind === 2 ? ci : kind === 0 ? [0, 1, 0, 1, 4][ci] : kind === 1 ? [0, 3, 0, 3, 3][ci] : [0, 0, 0, 3, 1][kind]; put('k' + kind + c, kind, c);
    if (kind > 1) { M.compose(X, Q, S.set(1, H, 2 * (kind === 2 ? w : 0.14))); put('f' + (ci === 2 || ci === 4 ? 1 : 0), 5, ci === 2 || ci === 4 ? 0 : 1); }
  }
  let bytes = 0; for (const [key, s] of sets) { const n = s.l.length / 16, m = s.m = new THREE.InstancedMesh(shape(s.kind, STONES[s.col]), mat, n); s.src = new Float32Array(s.l); s.l = null; bytes += s.src.byteLength * 2; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = key[0] !== 'f'; m.receiveShadow = true; m.userData.dynamic = true; root.add(m); }
  out.graveSets = [sets.size, bytes]; let lx = 1e9, lz = 1e9; l.addLevel(root, 0);
  l.update = (cam) => { const e = cam.matrixWorld.elements, x = e[12], z = e[14]; if (Math.hypot(x - lx, z - lz) < 5) return; lx = x; lz = z;
    for (const [key, s] of sets) { const a = key[0] === 'f' ? 60 * 60 : -1, b = key[0] === 'f' ? 160 * 160 : 60 * 60, A = s.m.instanceMatrix, src = s.src, dst = A.array; let n = 0; for (let i = 0; i < src.length; i += 16) { const d = (src[i + 12] - x) ** 2 + (src[i + 14] - z) ** 2; if (d <= a || d > b) continue; for (let k = 0; k < 16; k++) dst[n + k] = src[i + k]; n += 16; } s.m.count = n / 16; s.m.visible = n > 0; if (n) { A.clearUpdateRanges(); A.addUpdateRange(0, n); A.needsUpdate = true; } } };
  return l;
}
function graves(lite, mat, out) { // near: base, tablet with a bowed top, crosses, obelisks, sloped markers; further off the taller ones as plain slabs; beyond 300 m none. Kind and size by chance
  const T = 80, tiles = new Map(), segs = [], list = lite ? [] : null;
  for (const [x, y] of decode()) { if (COTTAGES.some((o) => inPoly([x, y], o))) continue; const r = hash1(x * 13.7 + y * 3.1), q = hash1(x * 5.3 - y * 17.9), k = Math.floor(x / T) + ',' + Math.floor(y / T), g = h([x, y]), kind = r < 0.3 ? 0 : r < 0.42 ? 1 : r < 0.86 ? 2 : r < 0.93 ? 3 : 4, col = STONES[Math.floor(q * 5)], w = 0.34 + 0.26 * q, H = [0.16, 0.45, 0.72 + 0.4 * q, 1.35, 1.7 + q][kind], t = (hash1(x + y) - 0.5) * 0.06, p = [x, y];
    if (lite) { list.push({ x, y, g, kind, ci: Math.floor(q * 5), w, H, t }); if (kind > 1) { const b = kind === 2 ? w : 0.14; segs.push([[x, y - b], [x, y + b]]); } continue; }
    let c = tiles.get(k); if (!c) tiles.set(k, c = [new GeoBuilder(true), new GeoBuilder(true)]); const [n, f] = c, V = (u, v, z) => [x + u * Math.cos(t) - v * Math.sin(t), g + z, -(y + u * Math.sin(t) + v * Math.cos(t))];
    if (kind < 2) { const a = kind ? 0.2 : 0.17; n.face(V(a, -w, -0.1), V(a, w, -0.1), V(a, w, H * 0.6), V(a, -w, H * 0.6), col); n.face(V(-a, w, -0.1), V(-a, -w, -0.1), V(-a, -w, H), V(-a, w, H), col); n.face(V(a, -w, H * 0.6), V(a, w, H * 0.6), V(-a, w, H), V(-a, -w, H), col); for (const s of [1, -1]) n.face(V(s * a, s * w, -0.1), V(-s * a, s * w, -0.1), V(-s * a, s * w, s > 0 ? H : H * 0.6), V(s * a, s * w, s > 0 ? H * 0.6 : H), col); }
    else { post(n, p, 0.26, kind === 2 ? w + 0.14 : 0.32, t, g - 0.1, g + 0.2, shade(col, 0.9));
      if (kind === 2) { const a = 0.11, m = 4, top = (i) => H - 0.13 * (2 * i / m - 1) ** 2, s = (i) => -w + 2 * w * i / m; for (let i = 0; i < m; i++) { n.quad(V(a, s(i), 0.2), V(a, s(i + 1), 0.2), V(a, s(i + 1), top(i + 1)), V(a, s(i), top(i)), [0, 0], [1, 0], [1, 1], [0, 1], col); n.quad(V(-a, s(i + 1), 0.2), V(-a, s(i), 0.2), V(-a, s(i), top(i)), V(-a, s(i + 1), top(i + 1)), [0, 0], [1, 0], [1, 1], [0, 1], col); n.quad(V(a, s(i), top(i)), V(a, s(i + 1), top(i + 1)), V(-a, s(i + 1), top(i + 1)), V(-a, s(i), top(i)), [0, 0], [1, 0], [1, 1], [0, 1], col); } for (const e of [1, -1]) n.quad(V(e * a, e * w, 0.2), V(-e * a, e * w, 0.2), V(-e * a, e * w, H - 0.13), V(e * a, e * w, H - 0.13), [0, 0], [1, 0], [1, 1], [0, 1], col); }
      else if (kind === 3) { post(n, p, 0.07, 0.09, t, g + 0.2, g + H, col); post(n, p, 0.07, 0.34, t, g + H - 0.5, g + H - 0.3, col); } else { post(n, p, 0.18, 0.18, t, g + 0.2, g + H - 0.18, col, 0.65); post(n, p, 0.12, 0.12, t, g + H - 0.18, g + H, col, 0.02); }
      const a = 0.12, b = kind === 2 ? w : 0.14; f.face(V(a, -b, 0), V(a, b, 0), V(a, b, H), V(a, -b, H), col); f.face(V(-a, b, 0), V(-a, -b, 0), V(-a, -b, H), V(-a, b, H), col); f.face(V(a, -b, H), V(a, b, H), V(-a, b, H), V(-a, -b, H), col); segs.push([[x, y - b], [x, y + b]]); }
  }
  out.colliders.push({ segs, low: true, n: '' }); const L = []; out.graveTris = [0, 0]; if (lite) return [stones(list, out)];
  for (const c of tiles.values()) { const l = new THREE.LOD(), at = (gb, cast) => { const g = gb.build(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; return m; }, n = at(c[0], true), f = c[1].count ? at(c[1], false) : new THREE.Object3D(), o = n.geometry.boundingSphere.center.clone(); out.graveTris[0] += c[0].count / 3; out.graveTris[1] += c[1].count / 3; l.position.copy(o); n.position.copy(o).negate(); f.position.copy(o).negate(); l.addLevel(n, 0); l.addLevel(f, lite ? 60 : 110); l.addLevel(new THREE.Object3D(), lite ? 160 : 300); L.push(l); }
  return L;
}

export function outdoorParts(gbs, data, out) { ballpark(gbs, data, out); goals(gbs, data, out); sportsParts(gbs, data, out); peace(gbs, out); circle(gbs, out); dial(gbs, out); rings(gbs, data, out); cemetery(gbs, data, out); moreParts(gbs, data, out); beyondParts(gbs, data, out); lots(gbs, data, out); }
// ground, lines and stones. mat: what lies flat; stone: the trim's own material; tiles: splits a geometry; paint: its own look of lines
// washed stones of 3 to 6 cm, buff, grey and rust, each with its own round back and dark gaps between; from far only their mean tone
const twinOf = (m) => { const c = m.clone(); c.userData = { ...m.userData, patches: [...(m.userData.patches || [])] }; return c; }; // clone() alone would lose the patches
const pebbles = (m) => patch(m, 'pebbles', (sh) => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPeb;').replace('#include <project_vertex>', '#include <project_vertex>\nvPeb = (modelMatrix * vec4(transformed, 1.0)).xz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vPeb; vec3 pebN = vec3(0.0);
vec3 pebH(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
    { float px = sqrt(length(dFdx(vPeb)) * length(dFdy(vPeb))), f = 1.0 - smoothstep(0.012, 0.05, px); vec2 P = vPeb / 0.052, c = floor(P); float d1 = 9.0, d2 = 9.0; vec2 off = vec2(0.0); vec3 id = vec3(0.5);
      if (f > 0.01) { for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 g = c + vec2(float(i), float(j)); vec3 h = pebH(mod(g, 4096.0)); vec2 r = P - g - 0.15 - 0.7 * h.xy; float d = length(r * mix(vec2(0.85, 1.15), vec2(1.15, 0.85), h.z)); if (d < d1) { d2 = d1; d1 = d; off = r; id = pebH(mod(g + 71.0, 4096.0)); } else if (d < d2) d2 = d; }
        vec3 tone = mix(vec3(0.62, 0.60, 0.57), vec3(1.42, 1.36, 1.24), id.x); tone = mix(tone, vec3(1.12, 0.86, 0.66), step(0.86, id.y)); float gap = smoothstep(0.02, 0.26, d2 - d1) * (1.0 - 0.8 * smoothstep(0.44, 0.66, d1));
        diffuseColor.rgb *= mix(vec3(1.0), tone * mix(0.34, 1.08, gap), f); pebN = vec3(off.x, 0.0, off.y) * 0.85 * gap * f; }
    }`)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(pebN, 0.0)).xyz);');
});
export function outdoorGround(scene, data, out, { mat, earth, stone, tiles, lite }) { // earth: clay and sand, the grain of the raked sand without the joints of paving
  const F = flat(), E = flat(), G = flat(), stones = earth && !lite && pebbles(twinOf(earth)); for (const a of data.outdoors || []) { const gb = new GeoBuilder(); capPoly(gb, a.o, a.hl, a.lift || 0.03, 4, [1, 1, 1]); (stones && a.grain ? G : earth && (a.grain || a.col === CLAY || a.col === SAND) ? E : F).add(gb, a.col, a.len || 9); }
  for (const [f, k] of [[F, mat], [E, earth], [G, stones]]) if (f.n) for (const g of tiles(f.build(), 560)) { const m = new THREE.Mesh(g, k); m.receiveShadow = true; m.renderOrder = 0; scene.add(m); }
  const w = flat(); w.add(lines(data), 0xd8d8d2, 12); compass(w); out.outdoorTris = [F.n + E.n + G.n, w.n]; for (const g of tiles(w.build(), 200)) { g.computeBoundingSphere(); const l = new THREE.LOD(), m = new THREE.Mesh(g, mat), c = g.boundingSphere.center; m.receiveShadow = true; m.renderOrder = 1; l.position.copy(c); m.position.copy(c).negate(); l.addLevel(m, 0); l.addLevel(new THREE.Object3D(), (lite ? 200 : 420) + g.boundingSphere.radius); scene.add(l); }
  scene.add(...graves(lite, stone, out)); moreGround(scene, out, { tiles, lite }); beyondGround(scene, out, { lite, data }); for (const [c, r, z] of [[PEACE, 10.3, 0.05], [CIRCLE, 9.3, 0.085], [DIAL, 7.6, 0.05]]) SURF.add((x, y, g) => (Math.hypot(x - c[0], y - c[1]) < r ? g + z : null));
}
