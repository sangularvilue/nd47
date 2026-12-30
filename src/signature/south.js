// Lyons Hall as photographs show it (Morrissey, Howard and Badin: files of their own beside this one). Pages looked at (nothing of them is copied): residentiallife.nd.edu lyons-hall; tour.nd.edu lyons-hall; magazine.nd.edu "Hall Portrait: Lyons";
// the National Register form of the campus ("yellow brick, steep gable slate roof, four storeys ... arched gateway leading out onto a viewing porch and pathways to the lake").
// Sizes and places are lidar (USGS 2017) and OpenStreetMap; heights of courses and windows were worked out from the pictures against those.
import { leaf, shield } from './southquad.js';
import { brickTint } from '../halls.js';
import { W } from '../geo.js';
import { TER, baseOf } from '../terrain.js';
import { courtNet } from './eastparts.js';
import { COPPER, DARK, Face, LIME, LIME_D, rect } from './sash.js';

const LYONS = 152173982, BLOCK = LYONS + 2 ** 32, U = [[0, 0], [1, 0], [1, 1], [0, 1]], B = 1.6;
export const OAK = [0.40, 0.19, 0.065], TIMBER = [0.05, 0.036, 0.026], CONC = [0.50, 0.47, 0.42], CLAY = [0.36, 0.15, 0.075], GLOW = [1, 0.72, 0.36], shade = (c, k) => c.map((v) => v * k);

// ---------------------------------------------------------------- the low four-centred arch: half width h, rise r over the springing. t from -1 to 1
const tudor = (h, r, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n - 0.5) * Math.PI, u = Math.abs(Math.sin(a)), y = 0.90 * Math.pow(Math.max(0, 1 - Math.pow(u, 2.5)), 0.56) + 0.10 * (1 - u); return [Math.sin(a) * h, y * r]; });
// the same line grown outwards by g, with its jambs down to y = low
export function line(h, spring, rise, low, g) {
  const c = tudor(h, rise), out = c.map(([x, y], i) => { if (!i || i === c.length - 1) return [x + Math.sign(x) * g, spring + y]; const p = c[i - 1], q = c[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [x - (q[1] - p[1]) / l * g, spring + y + (q[0] - p[0]) / l * g]; });
  return low == null ? out : [[out[0][0], low], ...out, [out.at(-1)[0], low]];
}
// mouldings: a profile [[g, o], ...] drawn along that line on face F round the middle x
export function sweep(gb, F, x, prof, l) {
  const L = prof.map(([g]) => l(g)); for (let k = 0; k + 1 < prof.length; k++) for (let i = 0; i + 1 < L[k].length; i++) {
    const [a, b, c, d] = [L[k][i], L[k][i + 1], L[k + 1][i + 1], L[k + 1][i]], P = (p, o) => F.P(x + p[0], o, p[1]); gb.quad(P(a, prof[k][1]), P(b, prof[k][1]), P(c, prof[k + 1][1]), P(d, prof[k + 1][1]), ...U, prof[k][1] < -0.05 ? LIME_D : LIME); }
}
// stone between a line and a level above it
export const spandrel = (gb, F, x, l, top, o, col) => { for (let i = 0; i + 1 < l.length; i++) if (Math.abs(l[i + 1][0] - l[i][0]) > 1e-4) gb.quad(F.P(x + l[i][0], o, l[i][1]), F.P(x + l[i + 1][0], o, l[i + 1][1]), F.P(x + l[i + 1][0], o, top), F.P(x + l[i][0], o, top), ...U, col); };

// ---------------------------------------------------------------- Lyons, 1927
// heights over the record's base, the same all round: three rows of windows, the course under them, the cellar lights
const SILL = [4.2, 7.3, 10.4], WIN = [1.0, 1.75], BELT = [3.13, 3.33];
// east front, metres from its south corner: middle of each window, width
const EAST = { bay: 18.8, win: [[1.6, 1], [4.4, 1], [5.9, 1], [8.6, 1], [11.6, 1], [13.1, 1], [16.1, 0.55], [21.5, 0.55], [24.7, 1], [26.2, 1], [28.4, 1]], cellar: [1.6, 4.4, 5.9, 11.6, 13.1], side: 8.6, pipes: [9.9, 27.3] };
const GATE = { h: 2.25, spring: 1.9, rise: 0.95, stone: 7.3 };  // the archway: half its width, springing over its paving; top of the stone field

// the walls as they stand; OpenStreetMap's outline takes in the porch and runs up to 1.8 m outside the west and north walls of the lidar
const OUTLINE = [[-360.6, -249.95], [-355.4, -249.75], [-355.5, -247.2], [-357.3, -246.95], [-344.3, -246.4], [-343.3, -273.7], [-352.2, -273.8], [-351.7, -286], [-324.1, -284.8], [-324.4, -272.9], [-331.8, -273.1], [-333, -243.6], [-328.5, -238.7], [-322.2, -238.5], [-322.6, -226.5], [-333, -226.9], [-332.8, -231.4], [-339, -238.3], [-339, -239.1], [-357.6, -239.7], [-357.6, -240.05], [-361.0, -240.2], [-360.85, -243.6], [-364.85, -243.75], [-364.65, -248.9], [-360.65, -248.8]];

export function prepareLyons(data) {
  const b = data.buildings.find((q) => q.id === LYONS), c = data.buildings.find((q) => q.id === BLOCK), main = c?.m.find((m) => m[4] === 1 && m[6] === 1); if (!b?.w || !main) return;
  // --- the hall
  const long = b.w.filter((w) => w[4] < 0 && w[0] > b.m[0][0]).sort((p, q) => Math.hypot(q[2] - q[0], q[3] - q[1]) - Math.hypot(p[2] - p[0], p[3] - p[1])).find((w) => Math.abs(w[2] - w[0]) < 2), base = baseOf(b);
  b.o = OUTLINE.map((p) => [...p]); // what keeps the lawn out
  const isEast = (p) => Math.hypot(p[0] - long[0], p[1] - long[1]) + Math.hypot(p[2] - long[2], p[3] - long[3]) < 0.5;
  const side = (F, s) => TER.h(...F.xy(s, 1.2)) - base; // the ground outside, over the base
  const near = (w, x, y) => Math.hypot((w[0] + w[2]) / 2 - x, (w[1] + w[3]) / 2 - y) < 1.2;
  const special = (w) => { // walls the street pictures show, seen from outside, s from their left end
    const L = Math.hypot(w[2] - w[0], w[3] - w[1]), low = w[4] < 0, F = new Face([w[0], w[1]], [w[2], w[3]]), rows = (list, sills, h = WIN[1]) => list.flatMap(([s, wide]) => sills.map((y) => [s, y, wide, h]));
    if (near(w, -325.55, -238.6) && L > 6) return { win: [...rows([[2.3, 0.95], [5.2, 1.2]], [SILL[1]]), [2.3, 4.2, 0.95, 1.75], [5.2, 3.55, 1.2, 2.45]], belt: null };                 // right of the arch, towards the court
    if (near(w, -322.3, -235.1) && L > 6) { const c = [[1.8, 1.05], [4.6, 0.75], [6.1, 0.42]]; return { win: [...rows(c, [SILL[1]]), [1.8, 3.5, 1.05, 2.5], ...rows(c.slice(1), [4.2])], gable: [[L / 2, 10.45, 0.95, 1.9]], belt: BELT }; } // its end gable
    if (near(w, -329.7, -226.75) && L > 6) { const c = [[L / 2 - 0.62, 0.95], [L / 2 + 0.62, 0.95]]; return { win: [...rows(c, SILL.slice(0, 2)), ...rows(c, [1.05], 1.2)], gable: [[L / 2, 10.5, 0.95, 1.6]], belt: BELT, chimney: true }; } // the gable towards the lawn
    if (near(w, -324.5, -226.55) && L > 2 && L < 5) return { win: [...rows([[L / 2, 0.95]], SILL.slice(0, 2)), [L / 2, 1.05, 0.95, 1.2]], belt: BELT };
    if (near(w, -357.45, -243.2) && L > 6) return w[6] > 0 && w[5] - w[4] < 0.1 ? { win: [], edge: COPPER, gable: [[L / 2, 14.1, 0.8, 1.4]] } : { win: [...rows([[1.7, 0.9], [L / 2, 0.9], [L - 1.7, 0.9]], [SILL[2]]), [1.7, SILL[1], 0.9, 1.75], [L / 2 - 0.3, 8, 0.28, 0.7], [L / 2 + 0.3, 8, 0.28, 0.7]].filter((q) => q[1] > w[4] + 0.4), edge: COPPER, gable: w[6] > 0 ? [[L / 2, 14.1, 0.8, 1.4]] : null }; // the tall gable over the chapel
    if (w[4] === 13.2 && w[6] === 3.9) return { win: [], edge: COPPER, gable: [[L / 2, 13.9, 0.95, 1.5]] }; // the two gables of the east end
    if (w[5] < 4 && w[0] < -356) return { win: L > 2.8 && low ? [[L * 0.62, 1.0, 0.6, Math.min(1.5, w[5] - 1.3)]].filter((q) => q[3] > 0.55) : [], edge: COPPER, belt: null }; // the chapel: small windows, one a wall
    return null;
  };
  const plan = (w) => {
    const sp = special(w); if (sp) { if (sp.chimney) { b.stack = [w[0], w[1], w[2], w[3], w[5] + w[6]]; } return sp; }
    const F = new Face([w[0], w[1]], [w[2], w[3]]), L = F.L, win = [], holes = []; if (w[5] - Math.max(0, w[4]) < 3) return { win };
    const add = (s, wide) => { const y = side(F, s); SILL.forEach((sill) => { if (sill + WIN[1] < w[5] + 0.05 && sill > w[4] + 0.4 && sill > y + 0.3) win.push([s, sill, wide, WIN[1]]); }); if (w[4] < 0 && y < 0.9) win.push([s, 1.15, wide, 1.4]); };
    if (isEast(w)) {
      for (const [s, wide] of EAST.win) for (const sill of SILL) if (s !== EAST.side || sill > 5) win.push([s, sill, wide, WIN[1]]); for (const s of EAST.cellar) if (side(F, s) < 2.3) win.push([s, 2.35, 1, 0.6]);
      const y = side(F, EAST.bay) + 0.05; holes.push([EAST.bay - 1.3, y - 0.05, EAST.bay + 1.3, y + 2.75], [EAST.side - 0.52, side(F, EAST.side) + 0.1, EAST.side + 0.52, 4.1]);
    } else if (L > 3.4) { const n = Math.max(1, Math.round((L - 0.8) / 4.6)), step = L / n; for (let i = 0; i < n; i++) for (const e of step > 3.3 ? [-0.75, 0.75] : [0]) add(step * (i + 0.5) + e, WIN[0]); } // elsewhere pairs, as on the east front: assumed
    else if (L > 1.9) add(L / 2, 0.7);
    return { win, holes, belt: w[4] < 0 ? BELT : null };
  };
  b.plan = plan; b.east = long; { const F = new Face([long[0], long[1]], [long[2], long[3]]); b.pipes = ([x, y]) => { const o = (x - F.p[0]) * F.n[0] + (y - F.p[1]) * F.n[1]; return Math.abs(o) < 1; }; } // the leaders of the east front are drawn below
  for (const q of [b, c]) { q.tint = brickTint(LYONS); q.fascia = COPPER; q.slate = 1.45; } // yellow buff brick, copper eaves: by eye from the pictures, sunlit wall against sunlit stone
  // lidar has thirteen boxes along the slopes: the flat-topped dormers of the pictures. Along the east front their lights are counted from the pictures, elsewhere from their width
  const lights = [[18, 1.3, 1], [14.6, 2.9, 2], [11.8, 1.3, 1], [8.6, 2.9, 2], [3.3, 2.9, 2], [-0.9, 1.4, 1], [-5.2, 2.7, 2], [-10.1, 1.4, 1]];
  b.rf = [...lights.map(([l, w, n]) => [3, 0, l, -b.m[0][3] + 0.35, w, 15.5, n]), ...(b.rf || []).filter((f) => f[1] && !(f[0] === 1 && f[5] < 14.5 && f[4] > 2)).map((f) => (f[0] === 1 && f[4] < 2.4 && f[1] !== 5 ? [3, f[1], f[2], f[3], Math.max(1.3, f[4]), f[5] - 0.25, 1] : f)).filter((f) => f[0] !== 2 || f[1] === 5)];
  { // the east end of the south wing: one roof from gable to gable across it (lidar 2017: ridge level from front to back, 3.1 m from the end wall), not two stubs on a hipped end
    const ca = Math.cos(b.ax), sa = Math.sin(b.ax), R = (u, v) => [u * ca - v * sa, u * sa + v * ca], uC = -337.9, h = 3.1, [v0, v1] = [-272.1, -260.1]; b.rf = b.rf.filter((f) => !(f[1] === 1 && f[0] === 1 && f[2] > 11)); b.m.push([...R(uC, (v0 + v1) / 2), (v1 - v0) / 2, h, 1, 13.2, 1, 3.9, 0, b.m[1][9]]);
    b.w.push([...R(uC - h, v0), ...R(uC + h, v0), 13.2, 13.2, 3.9], [...R(uC + h, v1), ...R(uC - h, v1), 13.2, 13.2, 3.9]); }
  data.doors = (data.doors || []).filter((d) => d[5] !== LYONS || Math.abs((d[0] - long[0]) * -(long[3] - long[1]) + (d[1] - long[1]) * (long[2] - long[0])) / Math.hypot(long[2] - long[0], long[3] - long[1]) > 1); // drawn below, under its bay
  // --- the oblique block with the archway
  const [x, y, hu, hv, , eave, , rise] = main, ca = Math.cos(c.ax), sa = Math.sin(c.ax), along = [ca, sa], inn = [-sa, ca], quad = [x - inn[0] * hu, y - inn[1] * hu], lake = [x + inn[0] * hu, y + inn[1] * hu];
  const FQ = Face.at(quad, along), FL = Face.at(lake, [-ca, -sa]), floor = Math.max(...[-GATE.h, 0, GATE.h].map((s) => TER.h(...FQ.xy(s, 0.1)))) - base + 0.04;
  const p = c.passage = { e: inn, t: [-ca, -sa], a: FQ.xy(0, 3), b: FL.xy(0, 3), w: GATE.h * 2, s0: 3, s1: 3 + hu * 2, spring: floor + GATE.spring, rise: GATE.rise, crown: floor + GATE.spring + GATE.rise, floor, hv, eave, top: eave + rise, own: true };
  p.on = (s, o = 0) => [p.a[0] + p.e[0] * s + p.t[0] * o, p.a[1] + p.e[1] * s + p.t[1] * o];
  const front = (w) => [FQ, FL].some((F) => { const m = [(w[0] + w[2]) / 2 - F.p[0], (w[1] + w[3]) / 2 - F.p[1]]; return Math.abs(m[0] * F.n[0] + m[1] * F.n[1]) < 0.12 && Math.abs(m[0] * F.d[0] + m[1] * F.d[1]) < hv && Math.abs((w[2] - w[0]) * F.n[0] + (w[3] - w[1]) * F.n[1]) < 0.1; });
  c.plan = (w) => (front(w) ? 'own' : plan(w));
  { const F = new Face([long[0], long[1]], [long[2], long[3]]); data.roads.push({ t: 'footway', f: 1, w: 2.6, br: 0, n: '', p: [F.xy(EAST.bay, 2.2), F.xy(EAST.bay, 8.6), F.xy(EAST.bay + 1.1, 10.2), F.xy(EAST.bay + 3.4, 10.9), F.xy(EAST.bay + 5.6, 10.0), FQ.xy(0.2, 7.6)] }); } // level walk to the door, joining the one to the arch in a U round the bed
  data.roads.push({ t: 'footway', f: 1, w: 2.6, br: 0, n: '', p: [new Face([long[0], long[1]], [long[2], long[3]]).xy(EAST.bay + 2.4, 10.7), [-318, -251.4], [-312.0, -252.4]] });
  { const t = data.trees.find((q) => Math.hypot(q[0] + 311.5, q[1] + 246.5) < 0.3); if (t) t[3] = 1; const G = { F: new Face([long[0], long[1]], [long[2], long[3]]), Q: gateFace() }; for (const [f, s, o, k] of LYONS_TREES) data.trees.push([...G[f].xy(s, o), k, 0, 'crabapple']); } // the big conifer by the arch walk stands in the lidar; the young trees are from the newer pictures
  data.roads.push({ t: 'footway', f: 1, w: 2.6, br: 0, n: '', p: [[-318.0, -247.5], FQ.xy(1.2, 7), FQ.xy(0, 3), FQ.xy(0, -0.2)] }); // from the surveyed walk by the hall
}

// the viewing porch towards the lake, in metres from the middle of the lake front: s along it, o outwards. Extent lidar; steps at both ends assumed from a few returns there
const PORCH = { s: 2.95, land: 4.6, o: 2.9, edge: 0.32, tread: 0.28, rise: 0.165, from: 1.6 };
const lakeFace = (b) => { const p = b.passage; return Face.at(p.on(p.s1), p.t.map((v) => v)); };
export function lyonsSolids(b) { // its parapet and the cheeks of the steps
  const F = lakeFace(b), q = PORCH, box = (s0, s1, o0, o1) => [F.xy(s0, o0), F.xy(s1, o0), F.xy(s1, o1), F.xy(s0, o1)], far = q.from + flight(b).run;
  return [box(-q.s, q.s, q.o - q.edge, q.o), ...[-1, 1].flatMap((e) => [q.s, q.land].map((s, i) => box(...[e * (s - (i ? 0 : 0.0)), e * (s + (i ? 0.25 : -0.25))].sort((x, y) => x - y), i ? 0 : q.from, far)))];
}
function flight(b) { const p = b.passage, F = lakeFace(b), g = Math.min(...[-1, 1].map((e) => TER.h(...F.xy(e * (PORCH.s + 0.8), PORCH.from + 4)) - baseOf(b))), n = Math.max(2, Math.round((p.floor - g) / PORCH.rise)); return { n, h: (p.floor - g) / n, run: n * PORCH.tread, g }; }
// paving that feet stand on: through the archway, the porch, both flights
export function lyonsGround(data) {
  const b = data.buildings.find((q) => q.id === BLOCK); if (!b?.passage?.own) return []; const p = b.passage, F = lakeFace(b), q = PORCH, z = baseOf(b) + p.floor, { h, run } = flight(b), deep = p.s1 - p.s0, R = [F.xy(-6, -deep - 1), F.xy(6, -deep - 1), F.xy(6, q.from + run), F.xy(-6, q.from + run)];
  const st = stairLevels(b), Z = baseOf(b), run2 = STAIR.flat + STAIR.n * STAIR.tread, door = new Face(...((w) => [[w[0], w[1]], [w[2], w[3]]])(data.buildings.find((q) => q.id === LYONS).east)), dz = TER.h(...door.xy(EAST.bay, 1.2)) + 0.03;
  const more = [{ level: null, x0: STAIR.x - STAIR.wide / 2, x1: STAIR.x + STAIR.wide / 2, y0: STAIR.y - 0.3, y1: STAIR.y + run2, h: (x, y) => { const o = y - STAIR.y; return Math.abs(x - STAIR.x) > STAIR.wide / 2 ? null : Z + st.top - (o <= STAIR.flat ? 0 : Math.min(STAIR.n, Math.ceil((o - STAIR.flat) / STAIR.tread)) * st.h); } }, { level: null, x0: Math.min(door.xy(EAST.bay, 0)[0]) - 0.2, x1: door.xy(EAST.bay, 2.5)[0], y0: door.xy(EAST.bay, 0)[1] - 1.4, y1: door.xy(EAST.bay, 0)[1] + 1.4, h: (x, y) => { const dx = x - door.p[0], dy = y - door.p[1], s = dx * door.d[0] + dy * door.d[1], o = dx * door.n[0] + dy * door.n[1]; return Math.abs(s - EAST.bay) < 1.3 && o > 0 && o < 2.5 ? dz : null; } }];
  return [...more, { level: null, x0: Math.min(...R.map((r) => r[0])), x1: Math.max(...R.map((r) => r[0])), y0: Math.min(...R.map((r) => r[1])), y1: Math.max(...R.map((r) => r[1])), h: (x, y) => {
    const dx = x - F.p[0], dy = y - F.p[1], s = Math.abs(dx * F.d[0] + dy * F.d[1]), o = dx * F.n[0] + dy * F.n[1]; if (o < -deep - 0.3) return null; if (o <= 0) return s <= GATE.h + 0.05 ? z : null;
    if (s <= q.s && o <= q.o) return z; if (s > q.land || s < q.s || o > q.from + run) return null; return o <= q.from ? z : z - Math.ceil((o - q.from) / q.tread) * h; } }];
}
// what grows before the court front: low beds in mulch, 0.3 to 0.6 m, field stones along them, a few young trees (LYONS_TREES), as on the pages of tour.nd.edu and residentiallife.nd.edu. Kinds of src/extras/planting; the single places are assumed
const archEdge = (s) => 1.2 + (30.8 - s) * 1.03, courtEdge = (s) => { const t = Math.max(0, 2.6 - (s - EAST.bay - 1.35)) / 2.6; return Math.min(9.2 - 2.4 * (1 - Math.sqrt(Math.max(0, 1 - t * t))), archEdge(s)); }; // between the door walk, the U and the arch walk
const leftEdge = (s) => 0.6 + 4.6 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, (s - 11.2) / 6.6))), 0.6), gateFace = () => new Face([-328.9, -238.72], [-322.2, -238.46]), gateEdge = (s) => Math.min(1.7 + s * 0.9, 5.2 + (s - 4) * 0.35);
const LYONS_TREES = [['F', 26, 4.0, 0.3], ['Q', 2.6, 1.9, 0.22]]; // one small tree in the middle of the bed between door walk and arch walk: the crown in NAIP 2022, seen from the street too; none beside the door or left of it
export function lyonsBeds(plan, data) {
  const b = data.buildings.find((q) => q.id === LYONS), c = data.buildings.find((q) => q.id === BLOCK), w = b?.east, p = c?.passage; if (!w || !p?.own) return plan;
  const F = new Face([w[0], w[1]], [w[2], w[3]]), X = EAST.bay, Q = gateFace(), ground = [F.xy(9.5, -1), F.xy(33, -1), [-318, -236], [-318, -256], F.xy(9.5, 11)], inside = (x, y) => { let k = false; for (let i = 0, j = ground.length - 1; i < ground.length; j = i++) { const [a, d] = ground[i], [e, f] = ground[j]; if ((d > y) !== (f > y) && x < (e - a) * (y - d) / (f - d) + a) k = !k; } return k; };
  plan.beds = plan.beds.filter((q) => !inside(...[q.a[0] + q.u[0] * q.len / 2 + q.n[0], q.a[1] + q.u[1] * q.len / 2 + q.n[1]])); plan.plants = plan.plants.filter((q) => !inside(q[1], q[2]));
  const run = (G, s0, s1, D) => { const len = s1 - s0, ring = []; for (let i = 0; i <= 16; i++) ring.push(G.xy(s0 + len * i / 16, D(len * i / 16))); ring.push(G.xy(s1, 0.05), G.xy(s0, 0.05)); plan.beds.push({ o: ring, a: G.xy(s0, 0), u: G.d, n: G.n, len, D, b, wide: true }); };
  const put = (G, t, s, o, k, long = 1, turn = 0, tint = -1) => { const [x, y] = G.xy(s, o); plan.plants.push([t, x, y, Math.atan2(G.d[1], G.d[0]) + turn, k, long, tint, (s * 7.31 + o * 3.17) % 1]); };
  // light leaves in drifts along the edges, a flat cover behind, a few grasses at the wall
  const fill = (G, s0, s1, D, step) => { let i = 0; for (let s = s0; s < s1; s += step) { const d = D(s), v = (i * 37 % 10) / 10; if (d < 1) { i++; continue; } put(G, ['cover', 'hosta', 'cover', 'coral'][i % 4], s + v * 0.3, d - 0.6, 0.85 + v * 0.3, 1, i % 2 ? i * 2.1 : v); if (d > 2.2) put(G, 'cover', s + 0.4 - v * 0.3, d * 0.62, 1.15, 1, v * 3); if (d > 3.5) put(G, i % 2 ? 'coral' : 'cover', s + v * 0.5, d * 0.36, 1.2, 1, v * 5); if (i % 3 === 1) put(G, 'grass', s, 0.75, 0.55, 1, i); i++; } };
  run(F, X + 1.35, 30.6, (s) => Math.max(0.4, courtEdge(X + 1.35 + s) - 0.05));
  // after the street pictures: a knee-high clipped hedge along the door walk and one along the arch walk, both ending before the tip, where the bark lies bare; between them clipped mounds, highest by the arch. (The newer pages show this bed planted anew, lower and looser.) Lengths and places by eye
  const hedge = (a, c, k) => { const du = c[0] - a[0], dv = c[1] - a[1], L = Math.hypot(du, dv), n = Math.max(1, Math.round(L / (1.42 * k))), g = L / n, turn = -Math.atan2(dv, du), at = (t) => [a[0] + du * t, a[1] + dv * t], e = 0.3 * k; for (let i = 0; i < n; i++) put(F, 'low', ...at((i + 0.5) / n), k, g / (1.42 * k), turn); put(F, 'lowTip', ...at(1 + 0.12 / L), k, 1, turn); put(F, 'lowTip', ...at(-0.12 / L), k, 1, turn + Math.PI); const w = 0.3 * k, sx = -dv / L * w, sy = du / L * w, ex = du / L * e, ey = dv / L * e; plan.solid?.push([F.xy(a[0] - ex + sx, a[1] - ey + sy), F.xy(c[0] + ex + sx, c[1] + ey + sy), F.xy(c[0] + ex - sx, c[1] + ey - sy), F.xy(a[0] - ex - sx, a[1] - ey - sy)]); };
  hedge([X + 1.85, 1.5], [X + 1.85, 5.9], 1.12); { const at = (s) => [s - 0.72 * 0.5, archEdge(s) - 0.7 * 0.5]; hedge(at(29.9), at(25.3), 1.12); }
  for (const [t, s, o, k, long, turn] of [['yew', 23.0, 2.3, 1.05, 1.15, 0.2], ['round', 24.9, 2.5, 1.12, 1.25, 1.1], ['yew', 26.6, 2.3, 1.08, 1.2, 0.5], ['round', 28.3, 1.5, 1.3, 1, 2.2], ['round', 21.75, 1.15, 0.95, 1, 0.7], ['dome', 24.1, 1.0, 1.05, 1, 0], ['dome', 26.2, 0.85, 1.05, 1, 2]]) { put(F, t, s, o, k, long, turn); const r = 0.5 * k; plan.solid?.push([F.xy(s - r, o - r), F.xy(s + r, o - r), F.xy(s + r, o + r), F.xy(s - r, o + r)]); }
  for (const [s, o] of [[21.6, 4.6], [22.7, 5.6], [24.1, 4.7], [22.3, 3.5]]) put(F, 'cover', s, o, 0.7, 1, s * 3);
  run(F, 11.6, X - 1.4, (s) => leftEdge(11.6 + s)); fill(F, 12.0, X - 1.8, leftEdge, 0.95);
  run(Q, 0.7, 7.4, (s) => Math.max(0.4, gateEdge(s + 0.7) - 0.2)); for (const [t, s, o, k, long, turn] of [['round', 1.35, 0.95, 1.05, 1, 0.4], ['round', 2.9, 0.9, 1, 1.2, 1.9], ['yew', 4.8, 1.0, 0.95, 1.25, 0.1], ['round', 6.5, 1.0, 0.85, 1, 0.9], ['dome', 3.4, 2.5, 0.95, 1.2, 0.5], ['dome', 4.8, 3.0, 0.9, 1.1, 1.3], ['dome', 6.2, 3.3, 0.85, 1, 2.3], ['hydrangea', 4.4, 4.3, 0.75, 1, 0.8]]) put(Q, t, s, o, k, long, turn); // clipped yews before the wall, lower ones and a leafy bush in front
  return plan;
}
export const lyonsStand = (b) => { const p = b.passage; return { at: p.on(p.s0 - 0.36), y: baseOf(b) + 9.75, dir: [-p.e[0], -p.e[1]] }; };

export function drawLyons(b, gbs, tint) {
  if (b.id === LYONS && b.east) { eastFront(b, gbs, tint); stones(b, gbs.fine || gbs.trim); net(b, gbs); if (b.stack) stack(b, gbs, tint); } if (b.id === BLOCK && b.passage?.own) { gate(b, gbs, tint); stairs(b, gbs); }
}

// field stones half sunk along the bed left of the door, as the pictures show them
function stones(b, gb) {
  const w = b.east, F = new Face([w[0], w[1]], [w[2], w[3]]), base = baseOf(b), at = []; for (let i = 0; i < 9; i++) at.push([F, 12 + i * 0.62, leftEdge(12 + i * 0.62) - 0.35 - (i % 3) * 0.3]);
  at.forEach(([G, s, o], i) => { const [x, y] = G.xy(s, o), r = 0.2 + (i * 7 % 6) * 0.035, z = TER.h(x, y) - base + 0.06, n = 7, ring = (k, h, t) => Array.from({ length: n }, (_, j) => { const a = (j + i * 0.37 + t) / n * Math.PI * 2, q = r * k * (0.82 + 0.3 * ((i * 13 + j * 29 + t * 7) % 7) / 7); return W([x + Math.cos(a) * q * 1.3, y + Math.sin(a) * q], z + h * r); });
    const A = ring(1.05, -0.3, 0), B = ring(1, 0.55, 1), top = W([x + 0.04, y], z + r * 0.98), col = shade([0.33, 0.31, 0.275], 0.8 + (i * 5 % 7) * 0.06); for (let j = 0; j < n; j++) { const k = (j + 1) % n; gb.quad(A[j], A[k], B[k], B[j], ...U, col); gb.tri(B[j], B[k], top, U[0], U[1], U[2], col); } });
}
// the net on the sand court of the lawn (size of the sand: survey; posts and net at the usual 2.4 m, assumed)
const SAND = [[-321.4, -198.9], [-325.7, -184.5], [-349.1, -191.4], [-344.7, -205.8]];
const net = (b, gbs) => { const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; courtNet(b, gbs, m(SAND[1], SAND[2]), m(SAND[3], SAND[0]), 4.9); };

// the steps down beyond the arch walk, with their brown rails: street picture; exact place by the fall of the ground (assumed)
const STAIR = { x: -318.6, y: -244.2, wide: 2.4, flat: 3.2, n: 6, tread: 0.32 };
const stairFace = () => Face.at([STAIR.x, STAIR.y], [-1, 0]); // outwards is north, downhill
function stairLevels(b) { const F = stairFace(), q = STAIR, base = baseOf(b), top = TER.h(...F.xy(0, 0)) - base + 0.02, foot = TER.h(...F.xy(0, q.flat + q.n * q.tread + 0.2)) - base + 0.02; return { F, top, h: (top - foot) / q.n, foot }; }
function stairs(b, gbs) {
  const { trim } = gbs, fine = gbs.fine || trim, { F, top, h } = stairLevels(b), q = STAIR, w = q.wide / 2;
  F.box(trim, -w, w, -0.3, q.flat, top - 1.2, top, CONC); for (let i = 0; i < q.n; i++) F.box(trim, -w, w, q.flat + i * q.tread, q.flat + (i + 1) * q.tread, top - (i + 1) * h - 0.7, top - (i + 1) * h, CONC);
  const rail = [0.14, 0.075, 0.045], end = q.flat + q.n * q.tread, low = top - q.n * h; for (const e of [-1, 1]) { const s = e * (w - 0.1), P = (o, y, k) => F.P(s + k * 0.025, o, y);
    for (const dy of [0.5, 0.92]) for (const [a, ya, c, yc] of [[2.4, top, q.flat, top], [q.flat, top, end, low]]) { fine.quad(P(a, ya + dy, 1), P(c, yc + dy, 1), P(c, yc + dy + 0.05, 1), P(a, ya + dy + 0.05, 1), ...U, rail); fine.quad(P(c, yc + dy, -1), P(a, ya + dy, -1), P(a, ya + dy + 0.05, -1), P(c, yc + dy + 0.05, -1), ...U, rail); fine.quad(P(a, ya + dy + 0.05, -1), P(c, yc + dy + 0.05, -1), P(c, yc + dy + 0.05, 1), P(a, ya + dy + 0.05, 1), ...U, rail); }
    for (const [o, y] of [[2.4, top], [q.flat, top], [end, low]]) F.box(fine, s - 0.03, s + 0.03, o - 0.03, o + 0.03, y, y + 0.96, rail); }
}
// pots on the gable towards the lawn, on a stack that grows out of its peak
function stack(b, gbs, tint) { const w = b.stack, F = new Face([w[0], w[1]], [w[2], w[3]]), s = F.L / 2, y = w[4]; F.box(gbs.plain, s - 0.55, s + 0.55, -0.75, 0.02, y - 0.9, y + 0.75, tint, true, true); F.box(gbs.trim, s - 0.6, s + 0.6, -0.8, 0.07, y + 0.75, y + 0.88, LIME, false, true); for (const k of [-0.25, 0.25]) F.box(gbs.trim, s + k - 0.13, s + k + 0.13, -0.5, -0.24, y + 0.88, y + 1.55, CLAY, false, true); }

// an iron lantern that hangs from a bracket: a small caged glass under a crown. o0: face of the wall
export function lantern(trim, fine, F, s, o0, y) {
  const m = o0 + 0.2, b = (r, a, c, col = DARK, gb = fine) => F.box(gb, s - r, s + r, m - r, m + r, y + a, y + c, col); F.box(trim, s - 0.045, s + 0.045, o0, o0 + 0.025, y + 0.02, y + 0.62, DARK); F.box(fine, s - 0.014, s + 0.014, o0, m + 0.03, y + 0.6, y + 0.63, DARK); F.box(fine, s - 0.012, s + 0.012, o0 + 0.02, m - 0.08, y + 0.06, y + 0.085, DARK);
  b(0.007, 0.5, 0.6); b(0.03, 0.44, 0.5); b(0.075, 0.39, 0.44); b(0.115, 0.345, 0.39, DARK, trim); b(0.075, 0.08, 0.345, [0.62, 0.52, 0.36], trim); for (const a of [-0.09, 0.074]) for (const o of [m - 0.09, m + 0.074]) F.box(fine, s + a, s + a + 0.016, o, o + 0.016, y + 0.05, y + 0.36, DARK); b(0.1, 0.04, 0.08, DARK, trim); b(0.045, -0.01, 0.04); b(0.015, -0.07, -0.01);
}
function eastFront(b, gbs, tint) {
  const { trim, plain } = gbs, fine = gbs.fine || trim, w = b.east, F = new Face([w[0], w[1]], [w[2], w[3]]), x = EAST.bay, base = baseOf(b), g = TER.h(...F.xy(x, 1.2)) - base + 0.05;
  // the door: a low arch in a broad field of stone, two leaves of oak planks set back under a straight head (street picture: half as wide as the bay; two thirds until now)
  const h = 0.76, spring = g + 1.9, rise = 0.42, head = g + 2.06, l = (k) => line(h, spring, rise, g - 0.1, k);
  sweep(trim, F, x, [[0, -0.55], [0, -0.16], [0.06, -0.12], [0.12, -0.12], [0.17, 0.02], [0.56, 0.03]], l); sweep(trim, F, x, [[0.24, 0.03], [0.25, 0.12], [0.33, 0.12], [0.36, 0.02]], (k) => line(h, spring, rise, null, k)); spandrel(trim, F, x, l(0.3), g + 2.92, 0.028, LIME); for (const e of [-1, 1]) F.flat(trim, ...[x + e * 1.03, x + e * 1.31].sort((p, q) => p - q), spring - 0.1, g + 2.92, 0.027, LIME);
  F.box(trim, x - 1.3, x + 1.3, -0.6, 0.02, g - 0.3, g, LIME_D); F.box(trim, x - 1.3, x + 1.3, 0.02, 2.5, g - 0.7, g - 0.02, CONC);
  for (let i = 0; i < 10; i++) { const a = x + (i - 5) * 0.152; F.flat(trim, a + 0.005, a + 0.147, g, head, -0.5 - (i % 2) * 0.004, shade(OAK, 0.9 + (i * 37 % 10) * 0.022)); } F.flat(trim, x - h, x + h, g, head, -0.52, shade(OAK, 0.3)); F.box(trim, x - h, x + h, -0.54, -0.4, head, head + 0.1, shade(OAK, 0.5)); F.flat(trim, x - h, x + h, head + 0.1, spring + rise, -0.5, [0.05, 0.05, 0.055]); // a dark light over the head
  for (const e of [-1, 1]) { F.box(fine, x + e * 0.07 - 0.013, x + e * 0.07 + 0.013, -0.5, -0.43, g + 0.88, g + 1.2, DARK); for (const y of [0.32, 1.72]) F.box(fine, ...[x + e * 0.12, x + e * 0.72].sort((p, q) => p - q), -0.5, -0.488, g + y, g + y + 0.05, DARK); } // pulls and strap hinges
  for (const e of [-1, 1]) lantern(trim, fine, F, x + e * 1.62, 0, g + 1.62);
  // the bay over it: plan of its outline at the wall, scaled out from there
  const ring = (k, grow = 0) => [[-1.5 - grow, 0], [-1.05 - grow * 0.6, 0.75], [1.05 + grow * 0.6, 0.75], [1.5 + grow, 0]].map(([s, o]) => [s * (0.72 + 0.28 * k), o ? 0.06 + (o - 0.06) * k + grow : 0]);
  const loft = (gb, r0, y0, r1, y1, col, brick) => { for (let i = 0; i < 3; i++) { const L = Math.hypot(r0[i + 1][0] - r0[i][0], r0[i + 1][1] - r0[i][1]) / B, k = i * 0.9; gb.quad(F.P(x + r0[i][0], r0[i][1], y0), F.P(x + r0[i + 1][0], r0[i + 1][1], y0), F.P(x + r1[i + 1][0], r1[i + 1][1], y1), F.P(x + r1[i][0], r1[i][1], y1), ...(brick ? [[k, y0 / B], [k + L, y0 / B], [k + L, y1 / B], [k, y1 / B]] : U), col); } };
  const lid = (gb, r, y, col, up) => { const q = r.map(([s, o]) => F.P(x + s, o, y)); if (!up) q.reverse(); gb.quad(...q, ...U, col); }, y0 = 6.12, y1 = 6.85, y2 = 12.5, y3 = 13.4;
  lid(trim, ring(0), y0, LIME_D); [[0, y0], [0.12, y0 + 0.12], [0.5, y0 + 0.3], [0.55, y0 + 0.4], [0.93, y0 + 0.58], [1, y1]].forEach(([k, y], i, a) => { if (i) loft(trim, ring(a[i - 1][0]), a[i - 1][1], ring(k), y, i % 2 ? LIME : LIME_D); });
  const R = ring(1), Q = Face.at(F.xy(x, 0.75), F.d), pair = [7.4, 10.45].flatMap((y) => [-0.5, 0.5].map((s) => [s, y, 0.66, 1.55]));
  for (const i of [0, 2]) { const a = R[i], c = R[i + 1]; trim.quad(F.P(x + a[0], a[1], y1), F.P(x + c[0], c[1], y1), F.P(x + c[0], c[1], y2), F.P(x + a[0], a[1], y2), ...U, LIME); }
  Q.pierce(trim, -1.05, 1.05, y1, y2, pair.map(rect), 0, LIME); for (const q of pair) Q.sash(gbs, q);
  for (const s of [-0.5, 0.5]) { const a = s - 0.3, c = s + 0.3; Q.flat(trim, a, c, 9.25, 10.1, 0.004, shade(LIME_D, 0.8)); for (const q of [[a - 0.05, a, 9.2, 10.15], [c, c + 0.05, 9.2, 10.15], [a, c, 9.2, 9.25], [a, c, 10.1, 10.15]]) Q.box(fine, q[0], q[1], 0, 0.035, q[2], q[3], LIME); shield(Q, fine, s, 9.66, 0.46, 0.012); for (const [a, y] of [[-0.18, 10.0], [0.18, 10.0], [-0.18, 9.34], [0.18, 9.34], [0, 9.33]]) leaf(Q, fine, s + a, y, 0.09, 0.006); } // a carved shield among leaves in each panel
  Q.box(trim, -0.06, 0.06, 0, 0.09, 7.05, y3 + 0.12, LIME); Q.box(trim, -0.09, 0.09, 0, 0.12, 6.98, 7.1, LIME); Q.box(fine, -0.13, 0.13, 0, 0.14, 7.1, 7.15, LIME); for (const [a, y] of [[-0.08, 7.0], [0.08, 7.0], [0, 6.92]]) leaf(Q, fine, a, y, 0.11, 0.11); /* the shaft stands on a knot of leaves */ Q.box(trim, -0.04, 0.04, 0.02, 0.07, y3 + 0.12, y3 + 0.4, LIME);
  loft(trim, ring(1, 0.07), y2, ring(1, 0.07), y2 + 0.16, LIME); lid(trim, ring(1, 0.07), y2, LIME_D); lid(trim, ring(1, 0.07), y2 + 0.16, LIME, true); loft(plain, R, y2 + 0.16, R, y3, tint, true); loft(trim, ring(1, 0.05), y3, ring(1, 0.05), y3 + 0.1, LIME); lid(trim, ring(1, 0.05), y3, LIME_D); lid(trim, ring(1, 0.05), y3 + 0.1, LIME, true);
  for (let i = 0; i < 6; i++) for (const e of [-1, 1]) { const y = 6.9 + i * 0.96, k = i % 2 ? 0.75 : 0.42; F.flat(trim, ...[x + e * 1.48, x + e * (1.5 + k)].sort((p, q) => p - q), y, y + 0.4, 0.02, LIME); } // stones that bond it to the brick
  // the side door with its landing and rail; downpipes
  { const s = EAST.side, y = TER.h(...F.xy(s, 1.2)) - base + 0.1; F.flat(trim, s - 0.52, s + 0.52, y, 4.1, -0.1, shade(OAK, 0.55)); for (const e of [-1, 1]) F.box(trim, ...[s + e * 0.47, s + e * 0.52].sort((p, q) => p - q), -0.1, 0.01, y, 4.1, shade(OAK, 0.4)); F.box(trim, s - 0.52, s + 0.52, -0.1, 0.01, 4.05, 4.1, shade(OAK, 0.4)); F.box(trim, s - 0.12, s + 0.12, -0.1, -0.09, y + 1.35, y + 1.65, DARK);
    F.box(trim, s - 1.1, s + 1.1, -0.1, 1.5, y - 0.8, y, LIME_D); F.box(trim, s + 1.1, s + 1.45, 0, 1.5, y - 0.8, y - 0.14, LIME_D); const bar = (a, c, o0, o1, p, q) => F.box(fine, a, c, o0, o1, p, q, DARK); for (const q of [0.1, 0.95]) { bar(s - 1.08, s + 1.05, 1.42, 1.46, y + q, y + q + 0.04); bar(s - 1.08, s - 1.04, 0.05, 1.46, y + q, y + q + 0.04); } for (let i = 0; i <= 16; i++) bar(s - 1.08 + i * 0.13, s - 1.06 + i * 0.13, 1.43, 1.45, y, y + 0.96); for (let i = 1; i < 10; i++) bar(s - 1.07, s - 1.05, i * 0.14, i * 0.14 + 0.02, y, y + 0.96); }
  for (const s of EAST.pipes) { const y = TER.h(...F.xy(s, 0.3)) - base; F.box(trim, s - 0.05, s + 0.05, 0.03, 0.13, y, 12.4, COPPER); F.box(trim, s - 0.13, s + 0.13, 0.02, 0.22, 12.12, 12.5, COPPER); }
}

// the gable towards the lake: dark timbers with brick between them
function timber(F, trim, v, E, top, wins) {
  const x0 = wins[0][0] - wins[0][2] / 2 - 0.09, x1 = wins[1][0] + wins[1][2] / 2 + 0.09, y0 = wins[0][1], y1 = y0 + wins[0][3], cap = 16.75, high = (s) => Math.min(cap, E + (1 - Math.abs(s) / v) * (top - E)), bit = (a, c, p, q, o = 0.035) => F.flat(trim, a, c, p, q, o, TIMBER);
  F.box(trim, -v, v, 0, 0.1, 13.0, 13.28, TIMBER);
  for (let i = 0; i <= 16; i++) { const s = -v + 0.1 + i * (2 * v - 0.2) / 16, h = high(Math.abs(s) + 0.07); if (h < 13.5) continue; if (s > x0 && s < x1) { bit(s - 0.07, s + 0.07, 13.28, y0 - 0.09); if (h > y1 + 0.2) bit(s - 0.07, s + 0.07, y1 + 0.09, h); } else bit(s - 0.07, s + 0.07, 13.28, h); }
  bit(x0, x1, y0 - 0.09, y0, 0.045); bit(x0, x1, y1, y1 + 0.1, 0.045); for (const s of [x0, -0.05, x1 - 0.09]) bit(s, s + (s < 0 && s > x0 ? 0.1 : 0.09), y0, y1, 0.045);
  { const w = (top - cap) / (top - E) * v; trim.tri(F.P(-w, 0.05, cap), F.P(w, 0.05, cap), F.P(0, 0.05, top), ...U.slice(0, 3), TIMBER); }
  for (const e of [-1, 1]) { const q = [F.P(e * v, 0.07, E - 0.35), F.P(0, 0.07, top - 0.38), F.P(0, 0.07, top + 0.02), F.P(e * v, 0.07, E + 0.05)]; trim.quad(...(e > 0 ? q.reverse() : q), ...U, TIMBER); } // barge boards
}

function gate(b, gbs, tint) {
  const { trim, plain } = gbs, fine = gbs.fine || trim, p = b.passage, FQ = Face.at(p.on(p.s0), [-p.t[0], -p.t[1]]), FL = lakeFace(b), v = p.hv, E = p.eave, top = p.top, g = GATE, y0 = p.floor, st = g.stone, copper = COPPER;
  for (const F of [FQ, FL]) {
    const court = F === FQ, l = (k) => line(g.h, p.spring, g.rise, court ? y0 - 0.3 : y0 - 0.02, k), four = [-1.32, -0.44, 0.44, 1.32].map((s) => [s, 7.45, 0.70, 1.4]), two = [-1.4, 1.4].map((s) => [s, 10.05, 0.78, 1.65]), high = court ? [] : [-0.44, 0.44].map((s) => [s, 13.85, 0.72, 1.6]), wins = court ? [...four, ...two] : [...[-0.75, 0.75].flatMap((s) => [[s, 7.5, 1, 1.75], [s, 10.4, 1, 1.75]])];
    // brick, its gable, the copper on its edges
    F.pierce(plain, -v, v, -1.5, 13, [...wins.map(rect), [-2.67, -1.5, 2.67, st]], 0, tint, true); F.gable(plain, -v, v, 13, E, top, high.map(rect), court ? tint : tint.map((c, i) => c * [1.25, 0.74, 0.46][i])); for (const q of [...wins, ...high]) F.sash(gbs, q);
    if (!court) F.pierce(plain, -2.67, 2.67, -1.5, y0, [], 0, tint, true);
    for (const e of [-1, 1]) { const A = (o, dy) => F.P(e * (v + 0.05), o, E - 0.05 + dy), C = (o, dy) => F.P(0, o, top + dy); for (const q of [[A(0.09, 0), C(0.09, 0), C(0.09, 0.16), A(0.09, 0.16)], [A(0.09, 0.16), C(0.09, 0.16), C(-0.34, 0.16), A(-0.34, 0.16)], [A(0.09, 0), C(0.09, 0), C(0, 0), A(0, 0)]]) trim.quad(...(e > 0 ? q.reverse() : q), ...U, copper); }
    F.box(trim, -0.05, 0.05, -0.05, 0.05, top + 0.14, top + 0.34, copper);
    if (!court) timber(F, trim, v, E, top, high); else { F.box(trim, -v, v, 0, 0.045, 13.02, 13.27, LIME); }
    // two louvres, the pattern of dark headers (today's state; until about 2012 there were windows)
    if (court) for (const s of [-0.63, 0.63]) { F.flat(trim, s - 0.3, s + 0.3, 13.42, 14.8, 0.012, DARK); for (const q of [[s - 0.35, s - 0.3, 13.42, 14.85], [s + 0.3, s + 0.35, 13.42, 14.85], [s - 0.35, s + 0.35, 14.8, 14.85], [s - 0.38, s + 0.38, 13.34, 13.42]]) F.box(fine, q[0], q[1], 0, 0.04, q[2], q[3], LIME); for (let i = 0; i < 8; i++) { const y = 13.5 + i * 0.165; fine.quad(F.P(s - 0.3, 0.05, y), F.P(s + 0.3, 0.05, y), F.P(s + 0.3, 0.014, y + 0.11), F.P(s - 0.3, 0.014, y + 0.11), ...U, [0.11, 0.095, 0.08]); } }
    if (court) for (let i = 0; i < 12; i++) { const y = 15.1 + i * 0.17, half = (top - y) / (top - E) * v - 0.22; for (let k = -6; k <= 6; k++) { const s = k * 0.32 + (i % 2) * 0.16; if (Math.abs(s) < half) F.flat(plain, s - 0.075, s + 0.075, y, y + 0.075, 0.012, shade(tint, 0.42), true); } }
    // the arch: rows of mouldings, a label over it, the stone field with its sunk panels, a shield in each
    sweep(trim, F, 0, [[0, -0.7], [0, -0.3], [0.10, -0.28], [0.13, -0.15], [0.24, -0.14], [0.28, -0.02], [0.42, 0.03]], l); sweep(trim, F, 0, [[0.30, 0.0], [0.31, 0.13], [0.40, 0.13], [0.45, 0.03]], (k) => line(g.h, p.spring, g.rise, null, k)); spandrel(trim, F, 0, line(g.h, p.spring, g.rise, null, 0.42), st, 0.03, LIME);
    for (const s of [-1.4, -0.47, 0.47, 1.4]) { const y = 6.62, r = 0.25; F.flat(trim, s - r, s + r, y - r, y + r, 0.034, shade(LIME_D, 0.55)); for (const q of [[s - r - 0.03, s - r, y - r - 0.03, y + r + 0.03], [s + r, s + r + 0.03, y - r - 0.03, y + r + 0.03], [s - r, s + r, y - r - 0.03, y - r], [s - r, s + r, y + r, y + r + 0.03]]) F.box(fine, q[0], q[1], 0.03, 0.06, q[2], q[3], LIME);
      shield(F, fine, s, y, 0.36, 0.045); for (const [a, c] of [[-0.17, 0.17], [0.17, 0.17], [-0.18, -0.02], [0.18, -0.02], [-0.14, -0.18], [0.14, -0.18]]) leaf(F, fine, s + a, y + c, 0.085, 0.038); }
    F.box(trim, -2.67, 2.67, 0, 0.07, st - 0.02, st + 0.09, LIME);
    // the two short piers with blind tracery beside it
    for (const e of [-1, 1]) { const c = e * 3.12, a = c - 0.46, z = c + 0.46, q = (s0, s1, o0, o1, a0, a1, col = LIME) => F.box(trim, s0, s1, o0, o1, a0, a1, col); const n = (...a) => F.box(fine, ...a, LIME); q(a, z, 0, 0.2, 4.4, 7.2); q(a - 0.03, z + 0.03, 0, 0.27, 4.28, 4.42); q(a - 0.03, z + 0.03, 0, 0.27, 7.2, 7.32); q(a + 0.03, z - 0.03, 0, 0.14, 7.32, 7.5, LIME_D); for (const s of [a, c - 0.07, z - 0.08]) n(s, s + (s === a || s === z - 0.08 ? 0.08 : 0.14), 0.2, 0.27, 4.42, 7.2); for (const s of [c - 0.225, c + 0.225]) { n(s - 0.16, s + 0.16, 0.2, 0.235, 6.75, 7.2); F.flat(trim, s - 0.12, s + 0.12, 4.75, 6.7, 0.205, shade(LIME_D, 0.8)); } q(c - 0.05, c + 0.05, 0.25, 0.36, 4.5, 7.75); n(c - 0.1, c + 0.1, 0.22, 0.38, 4.15, 4.55); n(c - 0.08, c + 0.08, 0.22, 0.4, 7.3, 7.42); }
    if (!court) continue;
    // four lights in stone, the saint between two windows on a panel, his corbel and canopy
    F.pierce(trim, -1.98, 1.98, st + 0.09, 9.12, four.map(rect), 0.03, LIME); for (const e of [-1, 1]) for (const [y, k] of [[7.42, 0.32], [8.1, 0.18], [8.72, 0.34]]) F.box(trim, ...[e * 1.96, e * (1.98 + k)].sort((m, n) => m - n), 0, 0.03, y, y + 0.36, LIME); F.box(trim, -2.08, 2.08, 0, 0.09, 9.08, 9.36, LIME); F.flat(fine, -1.98, 1.98, 9.14, 9.3, 0.092, LIME_D); for (let i = 0; i < 19; i++) leaf(F, fine, -1.89 + i * 0.21, 9.22, 0.085, 0.094); for (const s of [-0.88, 0, 0.88]) F.box(trim, s - 0.05, s + 0.05, 0.03, 0.08, st + 0.09, 9.08, LIME);
    for (const q of two) { F.pierce(trim, q[0] - 0.56, q[0] + 0.56, 9.85, 11.88, [rect(q)], 0.025, LIME); } for (let i = 0; i < 5; i++) { const k = [0.84, 0.6, 0.84, 0.66, 0.84][i], y = 9.72 + i * 0.44; F.flat(trim, -k, k, y, y + 0.44, 0.022, LIME); for (const e of [-1, 1]) if (i % 2) F.flat(trim, ...[e * 1.96, e * 2.14].sort((m, n) => m - n), y, y + 0.44, 0.022, LIME); } for (const [r, a, c] of [[0.12, 9.14, 9.3], [0.2, 9.3, 9.45], [0.3, 9.45, 9.6], [0.36, 9.6, 9.75]]) F.box(trim, -r, r, 0, r * 1.75, a, c, LIME); for (const [r, a, c] of [[0.34, 11.7, 11.85], [0.27, 11.85, 12.0], [0.15, 12.0, 12.25], [0.06, 12.25, 12.55]]) F.box(trim, -r, r, 0, r * 1.7, a, c, LIME); for (const e of [-1, 1]) F.box(trim, e * 0.36 - 0.04, e * 0.36 + 0.04, 0, 0.12, 9.75, 11.7, LIME);
  }
  // the chimney on the right shoulder of the court front
  { const F = FQ, k = v + 0.02, tall = (s0, s1, o0, o1, a, c) => F.box(plain, s0, s1, o0, o1, a, c, tint, true, true); tall(k - 0.68, k + 0.67, -1.0, 0.03, 9.0, 16.3); F.box(trim, k - 0.7, k + 0.69, -1.02, 0.05, 16.3, 16.42, LIME, false, true); tall(k - 0.52, k + 0.51, -0.9, -0.08, 16.42, 17.5); F.box(trim, k - 0.6, k + 0.59, -0.98, 0, 17.5, 17.66, LIME, false, true);
    for (const s of [k - 0.27, k + 0.26]) for (let i = 0; i < 8; i++) { const q = (j, r, y) => F.P(s + Math.cos(j * Math.PI / 4) * r, -0.49 + Math.sin(j * Math.PI / 4) * r, y); trim.quad(q(i, 0.17, 17.66), q(i + 1, 0.17, 17.66), q(i + 1, 0.13, 18.5), q(i, 0.13, 18.5), ...U, CLAY); trim.tri(F.P(s, -0.49, 18.44), q(i, 0.13, 18.5), q(i + 1, 0.13, 18.5), ...U.slice(0, 3), DARK); } }
  // through it: brick walls, a plastered vault, brick paving, a lantern
  const len = p.s1 - p.s0, plaster = [0.70, 0.65, 0.56], c = line(g.h, p.spring, g.rise, null, 0.02), D = (s, o, y) => FQ.P(s, -o, y);
  for (const e of [-1, 1]) { const q = [D(e * (g.h + 0.02), 0.6, y0 - 0.1), D(e * (g.h + 0.02), len - 0.6, y0 - 0.1), D(e * (g.h + 0.02), len - 0.6, p.spring), D(e * (g.h + 0.02), 0.6, p.spring)], uv = [[0, y0 / B], [len / B, y0 / B], [len / B, p.spring / B], [0, p.spring / B]]; if (e > 0) { q.reverse(); uv.reverse(); } plain.quad(...q, ...uv, tint); }
  for (let i = 0; i + 1 < c.length; i++) trim.quad(D(c[i][0], 0.6, c[i][1]), D(c[i][0], len - 0.6, c[i][1]), D(c[i + 1][0], len - 0.6, c[i + 1][1]), D(c[i + 1][0], 0.6, c[i + 1][1]), ...U, plaster);
  trim.quad(D(-g.h - 0.02, -0.45, y0), D(g.h + 0.02, -0.45, y0), D(g.h + 0.02, len, y0), D(-g.h - 0.02, len, y0), ...U, [0.23, 0.145, 0.105]); FQ.box(trim, -g.h, g.h, 0, 0.45, y0 - 0.5, y0 - 0.005, LIME_D);
  { const y = p.crown - 0.95, F = Face.at(FQ.xy(0, -len / 2), FQ.d); F.box(fine, -0.01, 0.01, -0.01, 0.01, y + 0.4, p.crown, DARK); F.box(trim, -0.11, 0.11, -0.11, 0.11, y, y + 0.34, GLOW); F.box(trim, -0.15, 0.15, -0.15, 0.15, y + 0.34, y + 0.42, DARK); F.box(trim, -0.13, 0.13, -0.13, 0.13, y - 0.04, y, DARK); }
  // the porch towards the lake
  const q = PORCH, f = flight(b), low = f.g - 0.6, F = FL, wall = tint;
  trim.quad(F.P(-q.land, 0, y0), F.P(-q.land, q.from, y0), F.P(q.land, q.from, y0), F.P(q.land, 0, y0), ...U, LIME_D); trim.quad(F.P(-q.s, q.from, y0), F.P(-q.s, q.o, y0), F.P(q.s, q.o, y0), F.P(q.s, q.from, y0), ...U, LIME_D);
  F.box(plain, -q.s, q.s, q.o - q.edge, q.o, low, y0 + 0.82, wall, true); F.box(trim, -q.s - 0.05, q.s + 0.05, q.o - q.edge - 0.05, q.o + 0.05, y0 + 0.82, y0 + 0.94, LIME);
  { const N = Face.at(F.xy(0, q.o), F.d), l = line(0.5, f.g + 0.75, 0.42, f.g - 0.3, 0); for (let i = 0; i + 1 < l.length; i++) if (Math.abs(l[i + 1][0] - l[i][0]) > 1e-3) trim.quad(N.P(l[i][0], 0.012, f.g - 0.3), N.P(l[i + 1][0], 0.012, f.g - 0.3), N.P(l[i + 1][0], 0.012, l[i + 1][1]), N.P(l[i][0], 0.012, l[i][1]), ...U, [0.09, 0.07, 0.055]); sweep(trim, N, 0, [[0, 0.012], [0.02, 0.05], [0.1, 0.05], [0.11, 0]], (k) => line(0.5, f.g + 0.75, 0.42, f.g - 0.3, k)); } // a small arched opening low in the terrace wall
  for (const e of [-1, 1]) {
    for (let i = 0; i < f.n; i++) F.box(trim, ...[e * q.s, e * q.land].sort((m, n) => m - n), q.from + i * q.tread, q.from + (i + 1) * q.tread + 0.02, y0 - (i + 1) * f.h - 0.4, y0 - (i + 1) * f.h, LIME_D);
    const cheek = (s0, s1, oa) => { const end = q.from + f.run, H = 0.8, P = (s, o, y) => F.P(s, o, y), yb = f.g + H, ya = y0 + H; if (oa < q.from) F.box(plain, s0, s1, oa, q.from, low, ya, wall, true); for (const [s, r] of [[s0, 0], [s1, 1]]) { const k = [P(s, q.from, low), P(s, end, low), P(s, end, yb), P(s, q.from, ya)], uv = [[q.from / B, low / B], [end / B, low / B], [end / B, yb / B], [q.from / B, ya / B]]; if (r) { k.reverse(); uv.reverse(); } plain.quad(...k.reverse(), ...uv.reverse(), wall); }
      plain.quad(P(s0, end, low), P(s1, end, low), P(s1, end, yb), P(s0, end, yb), [0, 0], [0.15, 0], [0.15, 1], [0, 1], wall); trim.quad(P(s0 - 0.04, end, yb + 0.02), P(s1 + 0.04, end, yb + 0.02), P(s1 + 0.04, q.from, ya + 0.02), P(s0 - 0.04, q.from, ya + 0.02), ...U, LIME); if (oa < q.from) F.box(trim, s0 - 0.04, s1 + 0.04, oa, q.from, ya, ya + 0.09, LIME); };
    cheek(...[e * q.land, e * (q.land + 0.25)].sort((m, n) => m - n), 0); cheek(...[e * q.s, e * (q.s - 0.25)].sort((m, n) => m - n), q.from);
  }
}
