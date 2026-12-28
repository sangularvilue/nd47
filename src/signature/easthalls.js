// The one feature each hall of the east campus is known by, set on the walls the survey gives. Pages looked at (nothing of them is copied or shipped): tour.nd.edu/locations:
// jordan-hall-of-science, stinson-remick-hall-of-engineering, debartolo-performing-arts-center, mccourtney-hall, mendoza-college-of-business,
// dunne-hall, flaherty-hall, baumer-hall, johnson-family-hall, duncan-hall, jenkins-hall, nanovic-hall, keough-hall, oneill-family-hall, mcglinn-hall, welsh-family-hall, pasquerilla-east-hall, compton-family-ice-arena.
// Places and heights: lidar 2017 and OpenStreetMap. Assumed: sides no picture shows; depth of recesses; all that is smaller than about half a metre.
import { W } from '../geo.js';
import { layBoxes } from './massing.js';
import { STONE_FRAME, lantern, diaper, Face, turn, back, shade, arc, block, prism, octagon, turret, gable, portal, pane, win, band, stoneBay, cross, LIME, LIME_D, U } from './eastparts.js';

const JORDAN = 16379762, STINSON = 76235096, DPAC = 76235097, MCCOURTNEY = 448525478, MENDOZA = 43666502, SLATE = '70777d';
const METAL = [0.5, 0.5, 0.48], DUNNE = 594247407, FLAHERTY = 594247410, BAUMER = 726163744, JOHNSON = 986070416, DUNCAN = 16217291, JENKINS = 397174211, COMPTON = 198929102, PASQUERILLAS = [152170426, 16568209];
const face = (P, u0, v0, u1, v1) => new Face(P(u0, v0), P(u1, v1));

// tools to rework the survey of one hall: its walls, wings, dormers and assumed doors
export const reworker = (data) => (id, f) => {
   
    const b = data.buildings.find((q) => q.id === id); if (!b?.w) return; const P = (u, v) => turn(b.ax)(u, v), uv = (x, y) => back(b.ax)(x, y), S = SLATE; // the angle as it is now: massing.js may turn the hall
    const k = { b, wing: (u, v, hu, hv, h, type = 0, rise = 0, top = 0, c = S) => b.m.push([...P(u, v), hu, hv, 0, h, type, rise, top, c]), ridge: (u, v, along, across, h, rise, c = S) => b.m.push([...P(u, v), along, across, 1, h, 1, rise, 0, c]),
      wall: (u0, v0, u1, v1, h, rise = 0, from = -1) => b.w.push([...P(u0, v0), ...P(u1, v1), from, h, rise]),
      // takes the stretch from a to c out of the walls standing on the line u = at or v = at: what is drawn there has its own depth. b.cut keeps the place for the beds (plan.js)
      cut: (axis, at, a, c) => { const i = axis === 'u' ? 0 : 1, j = 1 - i; b.w = b.w.flatMap((w) => { const p = uv(w[0], w[1]), q = uv(w[2], w[3]); if (Math.abs(p[i] - at) > 0.5 || Math.abs(q[i] - at) > 0.5 || w[6]) return [w]; const t = (x) => Math.min(1, Math.max(0, (x - p[j]) / (q[j] - p[j]))), [t0, t1] = [t(a), t(c)].sort((x, y) => x - y); if (t1 - t0 < 1e-3) return [w]; const X = (t) => [w[0] + (w[2] - w[0]) * t, w[1] + (w[3] - w[1]) * t], L = Math.hypot(w[2] - w[0], w[3] - w[1]); if (w[4] <= 0) (b.cut ||= []).push([...X(t0), ...X(t1), ...w.slice(4)]); return [[0, t0], [t1, 1]].filter(([x, y]) => (y - x) * L > 0.1).map(([x, y]) => [...X(x), ...X(y), ...w.slice(4)]); }); },
      drop: (f) => { b.w = b.w.filter((w) => !f(uv(w[0], w[1]), uv(w[2], w[3]), w)); }, dropWing: (f) => { b.rf = (b.rf || []).map((r) => [r, b.m[r[1]]]); b.m = b.m.filter((m) => !f(uv(m[0], m[1]), m)); b.rf = b.rf.filter(([, m]) => b.m.includes(m)).map(([r, m]) => { const q = [...r]; q[1] = b.m.indexOf(m); return q; }); },
      dormer: (u, c, wid, top, i = b.m.length - 1) => { const m = b.m[i], [a, d] = uv(m[0], m[1]); (b.rf ||= []).push([1, i, m[4] ? u - d : u - a, c, wid, top]); },
      door: (u, v, r = 5) => { (b.ways ||= []).push(P(u, v)); if (data.doors) data.doors = data.doors.filter((d) => { if (d[5] !== id) return true; const q = uv(d[0], d[1]); if (Math.hypot(q[0] - u, q[1] - v) > r) return true; (b.drawn ||= []).push(d); return false; }); } }; f(k);
};
// Mendoza: four slate bars on one flat-roofed middle, a steep narrow roof across it at both ends, flat blocks before the bars' ends, low flat halls along their feet, the auditorium north of the middle
const MENDOZA_BOXES = [['v', 195.85, 207.1, -667.65, -627.75, 13.6, 6.6], ['f', 195.7, 203.5, -628, -625, 13.55], ['v', 238.9, 250.45, -667.65, -627.5, 13.5, 6.8], ['f', 242.4, 250.4, -628, -624.7, 13.6], ['v', 195.75, 207.4, -741, -679.6, 13.5, 6.5], ['f', 199.4, 207.3, -743.5, -741, 13.55], ['v', 239.15, 250.35, -733.6, -679.4, 13.7, 6.6], ['f', 239.2, 247, -736.4, -733.6, 13.55],
  ['f', 206, 240, -677.6, -652.7, 13.6], ['f', 190.8, 206, -679.6, -660, 13.65], ['f', 240, 254.7, -679.4, -660, 13.65], ['f', 190, 194, -678.2, -667.4, 13.65], ['f', 252, 256.5, -678.3, -670.7, 13.6], ['u', 189.4, 202.8, -676.75, -670.85, 13.2, 7.5], ['u', 243.2, 256.5, -676.7, -670.9, 13.3, 7.2],
  ['f', 192.1, 195.85, -660, -628.5, 5.1], ['f', 250.45, 254, -660, -628.5, 5.1], ['f', 193.25, 195.75, -700, -679.6, 5.1], ['f', 250.35, 253.3, -712, -679.4, 5.1], ['f', 207.4, 210.6, -703, -677.6, 5.05], ['f', 207.4, 215.1, -727.3, -703, 4.65], ['f', 207.4, 220.3, -737.5, -727.3, 9.35], ['f', 207.4, 210.3, -743.2, -737.5, 5], ['f', 235.5, 239.15, -700.5, -677.6, 5.1], ['f', 232.7, 239.15, -735.7, -700.5, 4.9],
  ['v', 212.2, 233.6, -652.7, -640.45, 9.5, 2.7], ['f', 219, 228, -640.45, -636.3, 6]];
// DeBartolo Performing Arts: the bar along the walk and the big hall with their round ends, the stage tower, flat roofs between. The hall stands turned by 1.1 degrees against the outline it was drawn from
const DPAC_BOXES = [['u', 114.9, 202, -897.54, -887.9, 12.5, 7.96, 0, '8b9594'], ['f', 179.5, 194.1, -945, -914.3, 22.9], ['u', 115.2, 151.8, -939.5, -920.1, 12.5, 16.6], ['f', 115.2, 151.5, -942.8, -916.9, 12.3], ['u', 160, 181.7, -939.6, -920, 12.5, 16.5], ['f', 160.5, 179.5, -944.8, -918.3, 12.3], ['f', 151.5, 160.5, -949, -896.5, 12.3], ['v', 159.83, 172.63, -961.6, -943.7, 13.6, 11],
  ['f', 112, 123.5, -917, -896.5, 8.5], ['f', 123.5, 151.5, -910.5, -896.5, 11], ['f', 121, 151.5, -917, -910.5, 13.4], ['f', 160.5, 204.9, -914.3, -896.5, 8.6], ['f', 160.5, 179.5, -918.4, -914.3, 8.6], ['f', 194.1, 201.3, -945, -914.3, 8.6], ['f', 174.5, 179.5, -918.4, -913.8, 12.3], ['f', 172.6, 195.5, -947.8, -944.8, 5.2], ['f', 140.5, 151.5, -946.8, -942.8, 12.3]];
// Dunne: two bars set off against each other, four gabled cross roofs, the chapel at the south end
const DUNNE_BOXES = [['v', 506.9, 520.1, 162.85, 200.1, 12.9, 7.25], ['v', 506.2, 521.2, 148.75, 162.85, 12.25, 7.9], ['u', 505.5, 521.3, 183.85, 196.75, 11.85, 8.1], ['u', 505, 534, 150.25, 162.85, 12, 6.4], ['v', 528.5, 539.6, 108.1, 166, 12.2, 6.25], ['u', 526.75, 542.35, 113, 122.75, 12.5, 5.45], ['u', 534, 542, 151.25, 162.25, 12.5, 5.95], ['v', 530.2, 539.15, 93.6, 108.1, 6, 5], ['u', 527.5, 541.5, 95.4, 100.75, 6, 3.35], ['f', 528.25, 541, 100.75, 108.1, 3.6]];
// Compton: flat roofs round the rink, whose arched roof is drawn below
const COMPTON_BOXES = [['f', 592.2, 630, -1060.2, -993, 9], ['f', 630, 728.7, -1066.6, -997.5, 14.6], ['f', 630, 653.7, -997.5, -989, 14.4], ['f', 629.5, 653.7, -989, -978.4, 17.3], ['f', 638.3, 648.3, -985, -982, 19], ['f', 653.7, 691.4, -997.5, -987.4, 9.2], ['f', 691.4, 713, -997.5, -987.9, 4], ['f', 697.5, 708, -995.5, -992, 7.6], ['f', 629.8, 653.5, -1070.5, -1066.6, 14.2], ['f', 635, 647, -1066, -1062.2, 16.4], ['f', 636.4, 639.4, -1019.5, -1008, 18], ['f', 635.9, 638.9, -1056.5, -1034, 18], ['f', 635.2, 639, -1030, -1021.5, 18.2]];
export function prepareHalls(data) {
  const on = reworker(data);
  const near = (a, b, e = 0.4) => Math.abs(a - b) < e;
  // openings for the gables; the wide dormers that stood for them go
  const open = (id, k) => { for (const [d, at, m, w, , , , , o] of GABLES[id].gables) { if (o.end) { const i = d === 'E' || d === 'W' ? 0 : 1; k.drop((p, q, x) => x[6] > 0 && near(p[i], at, 0.6) && near(q[i], at, 0.6) && Math.abs((p[1 - i] + q[1 - i]) / 2 - m) < 2); } else k.cut(d === 'E' || d === 'W' ? 'u' : 'v', at, m - w / 2, m + w / 2); } };
  on(DUNNE, (k) => { layBoxes(k, data, DUNNE_BOXES); open(DUNNE, k); k.b.rf = k.b.rf.filter((f) => !(f[0] === 1 && f[4] > 2.5)); k.cut('u', 539.6, 138.4, 142.6); }); // the wide dormers stood for the cross gables
  on(FLAHERTY, (k) => { open(FLAHERTY, k); k.b.rf = k.b.rf.filter((f) => f[0] !== 1 || f[1] === 0 && f[3] > 0 && f[2] > -18); for (const v of [39.8, 43.8, 47.8, 51.8, 55.6]) k.dormer(v, -5.75, 2.5, 17.3, 1); for (const v of [44, 48, 52]) k.dormer(v, 5.75, 2.5, 17.3, 1); });
  on(BAUMER, (k) => { open(BAUMER, k); { const i = k.b.m.findIndex((m) => near(m[2], 11.7, 0.05)); [k.b.m[i][0], k.b.m[i][1]] = turn(k.b.ax)(-179.9, -654.6); k.b.m[i][2] = 8; k.drop((p, q, w) => near(p[0], -195.3) && near(w[6], 5.9)); } // this wing's ridge ends inside the long one: dormers stand here, no gable
     for (const v of [-640.5, -646, -651.5]) k.dormer(v, 6.3, 2.6, 17.3, 1); });
  on(JOHNSON, (k) => { k.dropWing(([u, v], m) => near(u, 564.7) && m[5] > 8); k.drop((p, q, w) => near(w[5], 9) && Math.max(p[1], q[1]) < 204.6); open(JOHNSON, k); k.wing(564.7, 201.2, 7.2, 3, 5.2); k.wall(557.6, 198.2, 571.9, 198.2, 5.2); k.wall(571.9, 198.2, 571.9, 204.2, 5.2); k.wall(557.6, 204.2, 557.6, 198.2, 5.2); k.ridge(564.7, 200.3, 3.9, 3.9, 5.2, 4.8); k.b.rf = []; k.wall(560.5, 204.2, 571.9, 204.2, 7, 0, 5); k.wall(557.6, 204.2, 560.5, 204.2, 9, 0, 5); for (const u of [577, 581, 585, 589, 593, 597]) k.dormer(u, -5.4, 2.4, 17, 1); for (const v of [185, 190, 195]) k.dormer(v, 4.2, 2.2, 17.6, 0); });
  on(DUNCAN, (k) => { k.door(-368, -537, 5); });
  on(JENKINS, (k) => {
    k.dropWing(([u, v]) => near(u, 90.7, 1) && near(v, -771.3, 1)); k.cut('u', 70.8, -827.9, -808.2); k.drop((p, q, w) => near(w[5], 16.2) && Math.min(p[1], q[1]) > -777.5); k.wing(90.7, -771.3, 19.9, 5.5, 13.6, 1, 4.9); k.wall(110.5, -776.8, 110.5, -765.9, 13.6, 4.9); k.wall(110.5, -765.9, 106.5, -765.9, 13.6); k.wall(95.3, -765.9, 75.2, -765.9, 13.6);
    for (const [d, at, m, w] of JG) { const i = d === 'E' || d === 'W' ? 0 : 1; k.drop((p, q, x) => x[6] > 0 && near(p[i], at, 0.6) && near(q[i], at, 0.6) && Math.abs((p[1 - i] + q[1 - i]) / 2 - m) < 1.5); k.cut(i ? 'v' : 'u', at, m - w / 2, m + w / 2); }
    for (const m of [78.9, 85.2, 91.5]) k.cut('v', -765.9, m - 2.8, m + 2.8); for (const m of [-782, -791.5]) k.cut('u', 61, m - 2.8, m + 2.8);
  });
  on(COMPTON, (k) => { layBoxes(k, data, COMPTON_BOXES); k.cut('v', -978.4, 629.4, 653.8); k.cut('u', 629.5, -989.1, -978.3); k.door(640.8, -977.9, 5); });
  on(JORDAN, (k) => {
    k.dropWing(([u], m) => u > 628 && m[5] > 15); k.drop((p, q, w) => w[5] > 16 && p[0] > 625 || near(p[1], -317.4) && near(q[1], -317.4) && w[5] > 10 || near(w[5], 8.3) && p[1] < -315 || near(p[0], 563.7) && near(q[0], 563.7) && p[1] < -307 && q[1] < -307 || p[1] < -317 && w[5] < 5);
    k.wall(563.7, -317.4, 620.6, -317.4, 14.4); k.wall(563.7, -308, 563.7, -317.4, 14.4); k.cut('v', -317.4, 593.9, 602.3); k.cut('v', -317.4, 563, 571.9); k.cut('u', 563.7, -317.4, -308); /* the eight-sided block stands there */ k.b.lv = 4; k.wall(636.1, -289.5, 620.4, -289.5, 14, 7.6, 13.9); k.wall(603.8, -317.4, 603.8, -311.5, 19.6, 0, 19.5); k.wall(634.5, -303.6, 636.1, -303.6, 23.84, 0, 13.7); k.wall(636.1, -303.6, 636.1, -301.9, 23.84, 0, 13.7); k.wall(636.1, -301.9, 623.2, -301.9, 23.84, 0, 13.7);
    k.ridge(628.25, -303.5, 14, 7.85, 14, 7.6); k.wing(592, -311.9, 28.6, 5.5, 14.4, 2, 5.7, 20.1); for (const u of [575.4, 579.7, 614.6, 618.2]) k.dormer(u, -3.3, 1.7, 19.3); k.door(598, -319, 9);
  });
  on(STINSON, (k) => {
    const m = k.b.m[0]; [m[0], m[1]] = turn(k.b.ax)(87.7, -636.8); m[2] = 30.5; k.drop((p, q, w) => near(p[0], 122.8, 0.5) && near(q[0], 122.8, 0.5) && p[1] < -613 && w[5] > 13.5 || w[5] > 19.5 || near(p[1], -654, 0.5) && near(q[1], -654, 0.5) && p[0] > 110);
    k.dropWing(([u, v], m) => m[5] > 19.5); k.wall(124, -651.5, 124, -613.6, 13.9); k.ridge(118.2, -632.6, 19, 5.8, 13.9, 6.3); k.wing(119.3, -649.1, 6.2, 4.7, 14.2, 1, 6.6); k.b.lv = 4; k.wall(120, -653.8, 125.5, -653.8, 14.2); k.wall(125.5, -644.4, 124, -644.4, 14.2); k.wall(65.8, -654, 111.2, -654, 18.2, 0, 18); k.door(125, -607.5, 8);
  });
  on(MCCOURTNEY, (k) => {
    k.dropWing(([u, v], m) => u < 606 && v < -29 && m[6] === 1); k.drop((p, q, w) => Math.min(p[0], q[0]) < 594 && p[1] < -25 && q[1] < -25 || w[5] === 15.3 && w[6] === 4.8 || near(w[5], 16.4) && p[1] > -36 && p[1] < -27 && q[1] < -27 && p[0] < 616 && w[4] > 10 || near(w[6], 3.9));
    for (const [v, h, e, r] of [[-30.35, 5.05, 15.2, 6.2], [-50.2, 5.5, 15.2, 6]]) { k.wing(599.5, v, 7.3, h, e, 1, r); k.wall(594.4, v + h, 592.2, v + h, e); k.wall(592.2, v - h, 594.4, v - h, e); } k.cut('u', 594.4, -35.4, -44.7); k.cut('u', 592.4, 28.7, 38.4); k.drop((p, q, w) => w[6] === 6.2 && near(p[0], 592.4)); k.door(594, -40.2, 5);
  });
  on(MENDOZA, (k) => { layBoxes(k, data, MENDOZA_BOXES); k.cut('u', 190, -667.4, -678.2); k.door(189.5, -672.5, 6); });
  on(DPAC, (k) => {
    layBoxes(k, data, DPAC_BOXES, { ax: 0.0499 }); k.b.rf = k.b.rf.filter((f) => f[0] === 1 && f[4] < 2.4); k.drop((p, q, w) => w[6] > 0 && (near(p[0], q[0], 0.1) ? (near(p[0], 114.9, 0.1) || near(p[0], 202, 0.1) || near(p[0], 115.2, 0.1)) : near(p[1], -961.6, 0.1))); /* round there */ k.cut('v', -887.9, 150.2, 160); k.cut('v', -887.9, 127, 132.8); k.b.lv = 1.8; k.door(155.1, -887.4, 12);
  });
}

// a face looking the way d names, w wide about the middle m, on the line at
export const look = (P, d, at, m, w) => { const a = m - w / 2, c = m + w / 2; return d === 'E' ? face(P, at, a, at, c) : d === 'W' ? face(P, at, c, at, a) : d === 'S' ? face(P, a, at, c, at) : face(P, c, at, a, at); };
// cross gables the lidar shows and the fitted roofs leave out: [looks, line, middle, width, eave, peak, window columns, sills of the storeys, more]; ends: crosses on the gables that stand already: [looks, line, middle, eave, rise]
const F4 = [1, 4.4, 7.8, 11], F3 = [1.1, 5.2, 9.3], GABLES = {
  [DUNNE]: { gables: [['E', 542.35, 117.9, 9.75, 12.5, 17.95, [-3.1, 0, 3.1], F3, { cross: 1.5, end: true }], ['W', 505.5, 190.3, 12.9, 11.85, 19.95, [-3.1, 0, 3.1], F3.map((y) => y - 0.3), { cross: 1.5, end: true }], ['E', 521.3, 190.3, 12.9, 11.85, 19.95, [-3.1, 0, 3.1], F3.map((y) => y - 0.3), { cross: 1.5, end: true }], ['W', 505, 156.55, 12.6, 12, 18.4, [-3.1, 0, 3.1], F3.map((y) => y - 0.3), { cross: 1.5, end: true }]], ends: [['E', 542, 156.75, 12.5, 5.95], ['S', 93.6, 534.7, 6, 5], ['S', 148.75, 513.55, 12.3, 7.9], ['N', 200.1, 513.5, 11.6, 7.25], ['N', 166, 534.05, 12.2, 6.25]] },
  [FLAHERTY]: { gables: [['E', 542.4, 63, 11.4, 13.6, 19.7, [-3.8, 3.8], F4, { cross: 1.6 }], ['E', 542.4, 31, 11.4, 13.6, 19.7, [-3.5, 0, 3.5], F4, { cross: 1.6 }], ['W', 526.5, 63, 11.4, 13.6, 19.7, [-3.5, 0, 3.5], F4, { cross: 1.6 }], ['W', 510.4, -7.5, 11, 10.9, 17.7, [-3.4, 0, 3.4], F3.map((y) => y - 0.6), { cross: 1.5 }], ['E', 523.9, -7.5, 11, 10.9, 17.7, [-3.4, 0, 3.4], F3.map((y) => y - 0.6), { cross: 1.5 }]], ends: [['N', 68.9, 536.3, 13.6, 6.5], ['S', 24.6, 536.3, 13.6, 6.5], ['N', 39.7, 517.1, 10.9, 7.4]] },
  [BAUMER]: { gables: [['S', -653.7, -218.25, 13.9, 13.5, 20.5, [-4.6, 4.6], [1.9, 5, 8.2, 11.2], { cross: 1.7, end: true }]], ends: [['S', -665.9, -188.7, 13.5, 6.7], ['N', -601.8, -218.3, 13.5, 7], ['W', -240.5, -644.6, 13.5, 6.2], ['E', -179.7, -625.7, 13.5, 6.8]] },
  [JOHNSON]: { gables: [['S', 204.2, 566.2, 11.4, 13.5, 19.2, [-3.6, 3.6], [7.8, 11], { cross: 1.4, end: true }], ['W', 600.5, 172.4, 12.2, 13.5, 19.6, [-1.7, 3.9], F4, { cross: 1.5, end: true }]], ends: [['E', 623.4, 172.4, 13.5, 6.1], ['N', 226, 608.3, 13.5, 6.1]] },
};
// four halls of one plan: two wings, set off against each other, with a glass link between them and a bay of eight sides at the north-east corner of the eastern one
const LINKS = { 76245802: { bay: [-151.0, -539.0], top: 15.5, link: [-168.3, -161.8, -539.9], n: 14.2 }, 76245842: { bay: [-220.6, -535.4], top: 15.6, link: [-238.3, -231.3, -537.3], n: 14.2 }, 76245786: { bay: [-269.9, -540.5], top: 15.5, link: [-287.1, -280.6, -541.9], n: 14.2 }, 76245815: { bay: [-99.3, -534.4], top: 15.6, link: [-117.2, -110.1, -535.5], n: 14.2 } }; // places and heights: lidar 2017

const HALLS = {
  // the crenellated tower between two turrets, tall arched windows over a pointed doorway; the eight-sided block at the west end; the greenhouse
  [JORDAN](P, gbs, tint) {
    prism(P, gbs, [[593.9, -321.9], [602.3, -321.9], [602.3, -312], [593.9, -312]], -1.5, 22.4, { tint, merlon: true, courses: [9.3, 19.6], wins: (i, L) => (i ? i === 2 ? [] : [win(L / 2 - 2.5, 1.1, 15.2, 17.4)] : [-1.35, 1.35].map((s) => win(L / 2 + s, 1.8, 10.3, 16.4, { r: 0.95, n: 2, ny: [12.2, 12.6, 14.6] })).concat([{ a: L / 2 - 2.1, b: L / 2 + 2.1, y0: -1.5, y1: 3.4, r: 3.1, pt: true }])) });
    const F = face(P, 593.9, -321.9, 602.3, -321.9); portal(F, gbs, F.L / 2, 4.2, 0, { spring: 3.4, rise: 3.1, deep: 1.1, ring: 0.75 }); for (const u of [593.9, 602.3]) turret(P, gbs, u, -321.9, 0.95, -1.5, 25, tint);
    prism(P, gbs, [[563.5, -308], [563.5, -315.8], [566.2, -318.8], [570.6, -318.8], [573.4, -315.8], [573.4, -308]], -1.5, 14.6, { tint, merlon: true, courses: [9.2], wins: (i, L) => (i > 3 ? [] : [...(i === 0 ? [-1.9, 1.9] : [0]).flatMap((s) => [win(L / 2 + s, 2.1, 1.6, 5.6, { r: 1.5, pt: true, n: 2, ny: [3.4] }), win(L / 2 + s, 1.5, 10.6, 12.8)])]) });
    const E = face(P, 620.4, -317.4, 636.1, -317.4); gable(E, gbs, 0, E.L, -0.4, 0.22, -1.5, 14, 21.9, [-4.6, 0, 4.6].flatMap((s) => [1.1, 5.3, 9.6].map((y) => win(E.L / 2 + s, 1.7, y, y + 2.2, { n: 2, ny: [y + 1.4] }))), tint, { slit: [1.5, 2.4, 3] });
    const g = gbs.glass || gbs.units, w = [0.62, 0.63, 0.6]; for (const q of [[621, -317.2, 621, -325.4], [621, -325.4, 634.6, -325.4], [634.6, -325.4, 634.6, -317.2]]) { const G = face(P, ...q); G.flat(g, 0, G.L, 0.7, 3.6, 0, [1.5, 1.7, 1.7]); G.box(gbs.trim, 0, G.L, -0.1, 0.1, -1, 0.7, LIME); G.box(gbs.trim, 0, G.L, -0.1, 0.12, 3.5, 3.7, w); G.box(gbs.trim, 0, G.L, 0, 0.05, 2.6, 2.68, w); const n = Math.round(G.L / 1.3); for (let i = 0; i <= n; i++) G.box(gbs.trim, i * G.L / n - 0.05, i * G.L / n + 0.05, 0, 0.07, 0.7, 3.6, w); }
    { const m = -321.3, y = 6, a = [[621, -325.4], [634.6, -325.4]], c = [[634.6, -317.2], [621, -317.2]]; for (const e of [a, c]) { const q = [W(P(...e[0]), 3.7), W(P(...e[1]), 3.7), W(P(e[1][0], m), y), W(P(e[0][0], m), y)]; g.quad(...q, ...U, [1.5, 1.7, 1.7]); for (let i = 0; i <= 10; i++) { const l = (p, r, t) => p.map((x, j) => x + (r[j] - x) * t + (j === 1 ? 0.04 : 0)), t = i / 10 * 0.99; gbs.trim.quad(l(q[0], q[1], t), l(q[0], q[1], t + 0.008), l(q[3], q[2], t + 0.008), l(q[3], q[2], t), ...U, w); } } for (const [u, s] of [[621, 1], [634.6, -1]]) { const t = [W(P(u, -317.2), 3.7), W(P(u, -325.4), 3.7), W(P(u, m), y)]; g.tri(...(s > 0 ? t : [t[1], t[0], t[2]]), ...U.slice(0, 3), [1.5, 1.7, 1.7]); } }
  },
  // the crenellated entrance tower: pointed doorway, a tall mullioned window over it; a coped gable with a stone oriel at the other end
  [STINSON](P, gbs, tint) {
    const pts = [[111.2, -613.6], [125.4, -613.6], [125.4, -601.6], [111.2, -601.6]];
    prism(P, gbs, pts, -1.5, 21.3, { tint, merlon: true, courses: [16.9], wins: (i, L) => (i === 1 ? [win(L / 2, 4.2, 9.2, 15.2, { n: 3, ny: [11.1, 13.2], ring: 0.5 }), { a: L / 2 - 1.9, b: L / 2 + 1.9, y0: -1.5, y1: 3.3, r: 2.9, pt: true }] : i === 2 ? [2.6, 7.1, 11.6].flatMap((s) => [1.2, 5.4, 9.6, 13.4].map((y) => win(s, 1.7, y, y + 2, { ny: [y + 1.3] }))) : i === 3 ? [] : [win(L - 3, 1.5, 15.6, 16.7, { ring: 0.12 })]) });
    const F = face(P, 125.4, -613.6, 125.4, -601.6), m = F.L / 2; portal(F, gbs, m, 3.8, 0, { spring: 3.3, rise: 2.9, deep: 1.4, ring: 0.6 }); F.box(gbs.trim, m - 2.75, m + 2.75, 0, 0.12, 7.7, 9.0, LIME); F.box(gbs.trim, m - 2.8, m + 2.8, 0, 0.22, 15.9, 16.4, LIME); for (const s of [-1, 1]) { F.box(gbs.trim, m + s * 2.95 - 0.22, m + s * 2.95 + 0.22, 0, 0.32, 7.6, 16.9, LIME); for (const y of [2.0, 5.6]) pane(F, gbs, m + s * 4.5, 0.8, y, y + 1.9, 0); }
    const E = face(P, 125.5, -653.8, 125.5, -644.4), c = E.L / 2; gable(E, gbs, 0, E.L, -0.4, 0.22, -1.5, 14.2, 21.1, [], tint, { slit: [1.4, 1.9, 2] });
    prism(P, gbs, [[125.7, -652], [126.7, -650.9], [126.7, -647.3], [125.7, -646.2]], 3.2, 11.6, { stone: LIME, roof: false, skip: [3], courses: [7.1], wins: (i, L) => (i === 1 ? [4, 8.1].map((y) => win(L / 2, 2.9, y, y + 2.7, { n: 3, ny: [y + 1.8], ring: 0 })) : [4, 8.1].map((y) => win(L / 2, 0.8, y, y + 2.7, { n: 1, ny: [y + 1.8], ring: 0 }))) });
    for (const s of [-1, 1]) for (const y of [4.2, 8.3]) pane(E, gbs, c + s * 3.9, 0.7, y, y + 1.9, 0.22); E.box(gbs.trim, c - 2.2, c + 2.2, 0.2, 0.9, 11.6, 11.9, LIME);
  },
  // the great pointed arch under its gable, between an eight-sided brick tower and a square stone one; pale courses in the long slate roof
  [DPAC](P, gbs, tint) {
    const F = face(P, 205.4, -887.9, 106.2, -887.9), S = (u) => 205.4 - u, m = S(155.1), T = gbs.trim, G = gbs.glass || gbs.units, h = { a: m - 3.4, b: m + 3.4, y0: -1.5, y1: 6.4, r: 5.6, pt: true };
    gable(F, gbs, m - 4.9, m + 4.9, -1, 0.7, -1.5, 15.6, 22.8, [h], tint, { slit: [1.5, 4.2, 2], back: 5.2 }); band(F, T, h, 0.78, 0, 1.25, LIME, 16); band(F, T, h, 0.9, 1.05, 1.3, LIME, 16); for (const s of [-1, 1]) F.box(T, m + s * 4.02 - 0.62, m + s * 4.02 + 0.62, 0.6, 0.78, -1.5, 6.4, LIME, false, false);
    { const i = -1.6, q = (s, o0, o1) => T.quad(F.P(s, o0, -1.5), F.P(s, o1, -1.5), F.P(s, o1, 6.4), F.P(s, o0, 6.4), ...U, LIME_D); q(h.a, 0.7, i); q(h.b, i, 0.7); const w = win(m, 4.8, 6.2, 8.2, { r: 2.4, n: 5, ny: [7.2], ring: 0, frame: [0.09, 0.05, 0.03] }); F.wall(T, h.a, h.b, 3.4, 12.7, [w], i, shade(LIME, 0.86)); F.fill(gbs, w, i, { nx: [0.2, 0.4, 0.6, 0.8], ny: [7.3, 8.2], frame: [0.1, 0.05, 0.028], t: 0.12, sill: null });
      { const K = [0.1, 0.05, 0.028], o = i + 0.13, y = 8.2, at = (r, f) => F.P(m - Math.cos(f) * r, o, y + Math.sin(f) * r); for (const r of [1.15, 1.75]) for (let k = 0; k < 12; k++) { const [f, g] = [k, k + 1].map((e) => e * Math.PI / 12); T.quad(at(r - 0.055, f), at(r - 0.055, g), at(r + 0.055, g), at(r + 0.055, f), ...U, K); T.quad(at(r - 0.055, g), at(r - 0.055, f), at(r + 0.055, f), at(r + 0.055, g), ...U, K); }
        for (let k = 1; k < 8; k++) { const f = k * Math.PI / 8, c = Math.cos(f) * 0.05, s = Math.sin(f) * 0.05, q = (r, e) => F.P(m - Math.cos(f) * r + s * e, o, y + Math.sin(f) * r + c * e); T.quad(q(1.15, -1), q(2.4, -1), q(2.4, 1), q(1.15, 1), ...U, K); T.quad(q(2.4, -1), q(1.15, -1), q(1.15, 1), q(2.4, 1), ...U, K); } } // the head of the window: two half rings and spokes
      for (const c of arcPairs(h)) T.quad(F.P(c[0][0], i, c[0][1]), F.P(c[1][0], i, c[1][1]), F.P(c[1][0], 0.7, c[1][1]), F.P(c[0][0], 0.7, c[0][1]), ...U, LIME_D);
      F.flat(G, h.a, h.b, 0, 3.4, i, [1, 1, 1]); for (const s of [-1.65, 1.65]) { F.box(T, m + s - 1.25, m + s + 1.25, i, i + 0.12, 0, 2.5, [0.21, 0.085, 0.035]); for (const e of [-0.6, 0.6]) { F.flat(G, m + s + e - 0.42, m + s + e + 0.42, 0.4, 2.2, i + 0.14, [1, 1, 1]); } F.flat(T, m + s - 0.02, m + s + 0.02, 0, 2.5, i + 0.15, [0.03, 0.02, 0.015]); } F.box(T, h.a, h.b, i, i + 0.15, 3.3, 3.75, LIME); for (let k = 0; k <= 6; k++) { const s = h.a + (h.b - h.a) * k / 6; F.flat(T, s - 0.05, s + 0.05, 2.5, 3.3, i + 0.13, [0.1, 0.05, 0.028]); }
      T.quad(F.P(h.a, i, 0.03), F.P(h.a, 0.8, 0.03), F.P(h.b, 0.8, 0.03), F.P(h.b, i, 0.03), ...U, LIME_D); }
    prism(P, gbs, octagon(163.2, -888, 3.3), -1.5, 14.6, { tint, cap: 0.9, courses: [2.6, 10.8], wins: (i, L) => (i < 1 || i > 5 ? [] : [win(L / 2, 1.15, 3.4, 8.8, { n: 2, ny: [5.2, 7], ring: 0.18 }), win(L / 2, 0.6, 11.9, 13.7, { n: 1, ring: 0.12 })]) });
    const s = S(148.2); block(F, gbs, s - 1.8, s + 1.8, -4, 1.7, -1.5, 16.4, [win(s, 0.55, 11, 13.6, { n: 1, ring: 0 }), win(s, 0.55, 5, 7, { n: 1, ring: 0 })], { stone: LIME, tint, cap: 0.35 });
    const r = S(129.9); gable(F, gbs, r - 2.9, r + 2.9, -0.5, 0.25, -1.5, 12.4, 18.6, [win(r, 3, 6.4, 9.4, { n: 3, ny: [8.4] }), win(r, 3, 1.4, 4, { n: 3 })], tint, { slit: [0.8, 2.6, 1], back: 4.6 });
    for (let i = 1; i < 9; i++) { const f = i / 9, y = 12.5 + 7.96 * f, o = 4.82 * f; for (const [a, d] of [[4, m - 5.4], [m + 5.4, F.L - 9.2]]) { const c = 0.045; T.quad(F.P(a, -o + 0.04, y - c + 0.03), F.P(d, -o + 0.04, y - c + 0.03), F.P(d, -o - 0.13, y + 0.24), F.P(a, -o - 0.13, y + 0.24), ...U, [0.27, 0.30, 0.29]); } }
    // the ends of the two bars and of the south wing are round, under half cones of slate; rooms in the two corners of the south side are round too
    for (const [u, v, r, a0, e, rise] of [[114.9, -892.72, 4.82, 90, 12.5, 7.96], [202, -892.72, 4.82, -90, 12.5, 7.96], [115.2, -929.8, 9.7, 90, 12.5, 16.6], [166.23, -961.6, 6.4, 180, 13.6, 11]]) {
      const n = r > 9 ? 12 : 8, at = (i, q = r) => { const a = (a0 + i * 180 / n) * Math.PI / 180; return [u + Math.cos(a) * q, v + Math.sin(a) * q]; }, l = Array.from({ length: n + 1 }, (_, i) => at(i)), k = rise / r, w = Math.hypot(r, rise) / 4.6;
      prism(P, gbs, l, -1.5, e, { tint, cap: 0, roof: false, skip: [n], wins: (i, L) => (i % 2 ? [] : [win(L / 2, 1.1, 1.2, 3.6, { n: 1, ring: 0.14 }), win(L / 2, 1.1, 6, 8.8, { n: 1, ring: 0.14 })]) });
      for (let i = 0; i < n; i++) { const p = at(i, r + 0.4), q = at(i + 1, r + 0.4), y = e - 0.4 * k; gbs.roofs.slate.tri(W(P(...p), y), W(P(...q), y), W(P(u, v), e + rise), [i * 0.4, 0], [i * 0.4 + 0.4, 0], [i * 0.4 + 0.2, w], [0.95, 0.96, 0.98]); const E = new Face(P(...p), P(...q)); E.box(T, 0, E.L, -0.12, 0.02, y - 0.16, y + 0.02, LIME_D); }
      { const m = (a0 + 90) * Math.PI / 180, d = [-Math.cos(m) * 0.6, -Math.sin(m) * 0.6], y = e - 0.4 * k + 0.03, top = e + rise + 0.03, on = (p, h) => W(P(p[0] + d[0], p[1] + d[1]), h), S = gbs.roofs.slate, c = [0.95, 0.96, 0.98]; // the cone laps over the end of the straight roof
        S.quad(on(at(0, r + 0.4), y), W(P(...at(0, r + 0.4)), y), W(P(u, v), top), on([u, v], top), [0, 0], [0.13, 0], [0.13, w], [0, w], c); S.quad(W(P(...at(n, r + 0.4)), y), on(at(n, r + 0.4), y), on([u, v], top), W(P(u, v), top), [0, 0], [0.13, 0], [0.13, w], [0, w], c); }
    }
    for (const [u, v, r, h] of [[199.35, -946.3, 3.9, 9.5], [147, -947.6, 3.1, 14.4]]) prism(P, gbs, Array.from({ length: 12 }, (_, i) => [u + Math.cos(i * Math.PI / 6) * r, v + Math.sin(i * Math.PI / 6) * r]), -1.5, h, { tint, cap: 0.7 });
  },
  // coped gables on the walk, the pointed stone doorway between them, a stone bay of two storeys
  [MCCOURTNEY](P, gbs, tint) {
    const g1 = face(P, 592.2, -25.3, 592.2, -35.4), g2 = face(P, 592.2, -44.7, 592.2, -55.7), e = face(P, 594.4, -35.4, 594.4, -44.7), n = face(P, 592.4, 38.4, 592.4, 28.7), rows = (F, xs, w = 1.6) => xs.flatMap((s) => [1.1, 5.4, 9.7].map((y) => win(F.L / 2 + s, w, y, y + 2.3, { ny: [y + 1.5] })));
    gable(g1, gbs, 0, g1.L, -0.4, 0.22, -1.5, 15.2, 21.7, rows(g1, [-2.6, 2.6]), tint, { slit: [0.7, 2.4, 1] }); gable(g2, gbs, 0, g2.L, -0.4, 0.22, -1.5, 15.2, 21.5, [], tint, { cross: 1.4 }); gable(n, gbs, 0, n.L, -0.4, 0.22, -1.5, 14.3, 20.8, rows(n, [-2.5, 2.5]), tint, { slit: [0.7, 2.2, 1] });
    block(e, gbs, 0, e.L, -0.5, 0.25, -1.5, 15.1, [{ a: e.L / 2 - 1.7, b: e.L / 2 + 1.7, y0: -1.5, y1: 3, r: 2.5, pt: true }, ...[-2.9, 0, 2.9].map((s) => win(e.L / 2 + s, 2.1, 9.7, 12.3, { n: 2, ny: [11.4] }))], { tint, cap: 0.25 }); portal(e, gbs, e.L / 2, 3.4, 0.25, { spring: 3, rise: 2.5, deep: 1.6, ring: 0.7 }); e.box(gbs.trim, 0.1, e.L - 0.1, 0.2, 0.33, 7.4, 8.6, LIME);
    prism(P, gbs, [[592, -47], [590.6, -48.3], [590.6, -52.1], [592, -53.4]], -1.5, 13.2, { stone: LIME, skip: [3], roof: false, cap: 0.3, courses: [4.4, 9.3], wins: (i, L) => [0.9, 5.2, 10].map((y) => win(L / 2, i === 1 ? 3.1 : 1.05, y, y + (y > 9 ? 2.5 : 3), { n: i === 1 ? 3 : 1, ny: [y + 2], ring: 0 })) }); { const y = 13.4, p = [[592, -47], [590.6, -48.3], [590.6, -52.1], [592, -53.4]].map((q) => W(P(...q), y)); gbs.trim.quad(p[0], p[1], p[2], p[3], ...U, LIME); }
  },
  // the limestone front with its tall bay of dark glass, the steep slate roof and brown end wall over it
  [MENDOZA](P, gbs, tint) {
    prism(P, gbs, Array.from({ length: 16 }, (_, i) => { const a = (i + 0.5) * Math.PI / 8; return [214.9 + Math.cos(a) * 5.6, -681 + Math.sin(a) * 5.6]; }), -1.5, 14.1, { tint, cap: 0.9, wins: (i, L) => (i < 7 ? [] : [1, 4.9, 8.7].map((y) => win(L / 2, 1.35, y, y + 2.2, { n: 2, ny: [y + 1.4], ring: 0 }))) }); // the round room in the corner of the court; its windows are assumed
    const F = face(P, 189.2, -667.1, 189.2, -678.5), T = gbs.trim, G = gbs.glass || gbs.units, FR = [0.03, 0.032, 0.036], BR = [0.07, 0.044, 0.031];
    block(F, gbs, 0, F.L, -5, 0.3, -1.5, 13.9, [{ a: 5.6, b: 10.6, y0: -1.5, y1: 3.4 }], { stone: LIME, cap: 0.2 }); for (const y of [2.3, 5.2, 8.1, 11]) F.flat(T, 0, y < 3.4 ? 5.6 : 5.2, y, y + 0.03, 0.31, shade(LIME, 0.7)); for (const s of [1.8, 3.6]) F.flat(T, s, s + 0.03, 0, 13.9, 0.31, shade(LIME, 0.75));
    { const f = 0.3 - 1.8; F.flat(G, 5.6, 10.6, 0, 3.4, f, [1, 1, 1]); for (const s of [5.6, 10.6]) { const a = s < 7 ? [0.3, f] : [f, 0.3]; T.quad(F.P(s, a[0], -1), F.P(s, a[1], -1), F.P(s, a[1], 3.4), F.P(s, a[0], 3.4), ...U, LIME_D); } T.quad(F.P(5.6, f, 3.4), F.P(10.6, f, 3.4), F.P(10.6, 0.3, 3.4), F.P(5.6, 0.3, 3.4), ...U, LIME_D); T.quad(F.P(5.6, f, 0.03), F.P(5.6, 0.35, 0.03), F.P(10.6, 0.35, 0.03), F.P(10.6, f, 0.03), ...U, LIME_D); for (let i = 0; i <= 5; i++) F.box(T, 5.6 + i - 0.05, 5.6 + i + 0.05, f, f + 0.1, 0, 3.4, FR); F.box(T, 5.6, 10.6, f, f + 0.1, 2.4, 2.52, FR); }
    const a = 5.4, c = 10.8, o = 1.5, y0 = 4.2, y1 = 14.8; F.box(T, a, c, 0, o, y0 - 0.5, y0, LIME); F.flat(G, a, c, y0, y1, o, [0.8, 0.9, 1]); for (const s of [a, c]) { const [i, j] = s === a ? [0.3, o] : [o, 0.3]; G.quad(F.P(s, i, y0), F.P(s, j, y0), F.P(s, j, y1), F.P(s, i, y1), ...U, [0.8, 0.9, 1]); }
    for (let i = 0; i <= 4; i++) { const s = a + (c - a) * i / 4; F.box(T, s - 0.06, s + 0.06, o, o + 0.09, y0, y1, FR); } for (let i = 0; i <= 6; i++) { const y = y0 + (y1 - y0) * i / 6; F.box(T, a, c, 0.3, o + 0.07, y - 0.05, y + 0.05, FR); } F.box(T, a - 0.1, c + 0.1, -0.5, o + 0.15, y1, y1 + 0.25, LIME); const m = (a + c) / 2; F.box(T, m - 0.09, m + 0.09, o + 0.25, o + 0.43, y0 - 0.5, 17.6, [0.5, 0.5, 0.48]); for (const y of [6, 9.5, 13]) F.box(T, m - 0.05, m + 0.05, o, o + 0.3, y, y + 0.1, FR);
    const r = 673.8 - 667.1; T.tri(F.P(r - 3, 0.1, 13.9), F.P(r + 3, 0.1, 13.9), F.P(r, 0.1, 20.6), ...U.slice(0, 3), BR); for (const s of [-1, 1]) { const v = [F.P(r + s * 3.15, 0.35, 13.9), F.P(r, 0.35, 20.65), F.P(r, 0.35, 20.95), F.P(r + s * 3.15, 0.35, 14.2)]; T.quad(...(s < 0 ? v : [v[1], v[0], v[3], v[2]]), ...U, FR); }
  },
};
Object.assign(HALLS, {
  // the stone entrance bay on the long east front
  [DUNNE](P, gbs, tint) {
    const F = look(P, 'E', 539.6, 140.5, 5); block(F, gbs, 0.4, 4.6, -0.5, 0.7, -1.5, 14.6, [win(2.5, 2.9, 5.6, 7.9, { n: 3, ring: 0 }), win(2.5, 2.9, 9.7, 12.2, { n: 3, ring: 0 }), { a: 1.4, b: 3.6, y0: 0, y1: 3.5 }], { stone: LIME, cap: 0.25 }); F.flat(gbs.trim, 1.4, 3.6, 0, 3.5, 0.35, OAK); F.flat(gbs.glass || gbs.units, 1.65, 3.35, 1.6, 3.2, 0.36, [1, 1, 1]);
    const G = look(P, 'E', 539.6, 124, 2); G.box(gbs.trim, 0.2, 1.8, 0, 0.12, -1, 3.5, LIME); G.flat(gbs.trim, 0.4, 1.6, 0, 3.2, 0.13, OAK);
  },
  // the brick bay of three storeys in the northern gable
  [FLAHERTY](P, gbs, tint) { prism(P, gbs, [[542.6, 60.6], [544, 61.7], [544, 64.3], [542.6, 65.4]], -1.5, 10.4, { tint, roof: false, skip: [3], cap: 0.3, wins: (i, L) => F4.slice(0, 3).map((y) => win(L / 2, i === 1 ? 2 : 1, y, y + 2.2, { n: i === 1 ? 2 : 1, ny: [y + 1.4], ring: 0.12 })) }); const F = look(P, 'E', 542.4, 63, 5); lid(P, gbs, [[542.6, 60.6], [544, 61.7], [544, 64.3], [542.6, 65.4]], 10.7); pane(F, gbs, 2.5, 2.6, 11.4, 13.2, 0.3, 2); },
  // the stone porch with its pointed door, the stone window panel in the gable over it, two more in the court
  [BAUMER](P, gbs, tint) {
    const F = look(P, 'S', -653.7, -218.25, 13.9), m = F.L / 2; stoneBay(F, gbs, m, 3.6, 6, 13.3, [[6.5, 8.7], [10, 12.6]], 2, 0.3);
    block(F, gbs, m - 2.7, m + 2.7, 0, 2.8, -1.5, 5.6, [{ a: m - 1.05, b: m + 1.05, y0: -1.5, y1: 3.2, r: 1.3, pt: true }], { tint, cap: 0.35 }); portal(F, gbs, m, 2.1, 2.8, { y0: 1.2, spring: 3.2, rise: 1.3, deep: 0.5, ring: 0.45, oak: [0.42, 0.15, 0.035], head: 1.95 }); for (const s of [-1, 1]) F.box(gbs.trim, m + s * 2.5 - 0.35, m + s * 2.5 + 0.35, 2.7, 3.05, -1.5, 4.7, LIME); lid(P, gbs, [[-220.95, -656.5], [-215.55, -656.5], [-215.55, -653.7], [-220.95, -653.7]], 5.96);
    const C = look(P, 'S', -632.6, -203.5, 14); for (const s of [3.2, 10.8]) stoneBay(C, gbs, s, 2.9, 0.6, 14.4, F4.map((y) => [y + 0.1, y + 2.2]), 2, 0.05);
  },
  // the chapel front with its blind stone arch before the great gable, bays on the west gable
  [JOHNSON](P, gbs, tint) {
    const F = look(P, 'S', 196.4, 564.7, 7.8), m = F.L / 2, T = gbs.trim, h = { a: m - 1.7, b: m + 1.7, y0: 0, y1: 3.1, r: 1.7, pt: true }; gable(F, gbs, 0, F.L, -0.4, 0.2, -1.5, 5.2, 10.2, [], tint, { back: 0 });
    F.box(T, m - 2.3, m + 2.3, 0.15, 0.3, -1, 3.1, LIME, false, false); band(F, T, h, 0.32, 0, 0.6, LIME); { const c = arc(h, 8); for (let i = 0; i < 8; i++) T.quad(F.P(c[i][0], 0.26, 3.1), F.P(c[i + 1][0], 0.26, 3.1), F.P(c[i + 1][0], 0.26, c[i + 1][1]), F.P(c[i][0], 0.26, c[i][1]), ...U, [0.62, 0.59, 0.51]); } F.flat(T, m - 1.7, m + 1.7, 0, 3.1, 0.31, [0.62, 0.59, 0.51]); F.box(T, m - 0.35, m + 0.35, 0.2, 0.3, 6.6, 8.1, LIME);
    const bay = [[600.3, 171.6], [599.1, 170.7], [599.1, 168.7], [600.3, 167.8]]; prism(P, gbs, bay, -1.5, 12.7, { stone: LIME, roof: false, skip: [3], courses: [3.9, 7.2, 10.5], wins: (i, L) => F4.map((y) => win(L / 2, i === 1 ? 1.5 : 0.9, y, y + 2.2, { n: i === 1 ? 2 : 1, ring: 0 })) }); lid(P, gbs, bay, 12.9);
  },
  // the arched stone porch in the corner of the court, a stone bay and a gable over it
  [DUNCAN](P, gbs, tint) {
    const F = look(P, 'N', -538.6, -369, 4.9), g = F.L / 2, m = g - 2, h = { a: m - 1.5, b: m + 1.5, y0: -1.5, y1: 2.3, r: 1.5 }; gable(F, gbs, 0, F.L, -1.7, 0.2, -1.5, 10.9, 13.8, [win(g, 1.3, 8.7, 10.2, { ny: [9.45], frame: STONE_FRAME })], tint, { slit: [0.42, 0.9, 1], back: 6, kneel: false });
    block(F, gbs, m - 2.7, m + 2.7, -1.7, 3, -1.5, 4.3, [h], { stone: LIME, cap: 0.3 }); band(F, gbs.trim, h, 3.05, 0, 0.45, shade(LIME, 1.05)); F.flat(gbs.trim, m - 2.4, m + 2.4, 0, 4, 0.25, shade(LIME_D, 0.5)); F.flat(gbs.trim, m - 1, m + 1, 0, 2.5, 0.28, OAK); F.flat(gbs.glass || gbs.units, m - 0.8, m + 0.8, 0.9, 2.3, 0.3, [1, 1, 1]); lid(P, gbs, [[-369.7, -540.3], [-364.3, -540.3], [-364.3, -535.6], [-369.7, -535.6]], 4.6);
    const bay = [[-366.9, -538.4], [-367.5, -537.2], [-370.5, -537.2], [-371.1, -538.4]]; prism(P, gbs, bay, 4.6, 7.9, { stone: LIME, roof: false, skip: [3], wins: (i, L) => [win(L / 2, i === 1 ? 3 : 0.8, 5.4, 7.2, { n: i === 1 ? 3 : 1, ring: 0 })] }); lid(P, gbs, bay, 8.12);
  },
  // gables with stone window panels on every front, small gables between them
  [JENKINS](P, gbs, tint) {
    const three = [[1, 3.2], [5.2, 7.9], [9.6, 12.2]]; for (const [d, at, m, w, e, r] of JG) { const F = look(P, d, at, m, w), c = w / 2; gable(F, gbs, 0, w, -0.5, 0.35, -1.5, e, e + r, [-1, 1].flatMap((s) => three.map(([y, z]) => win(c + s * (w / 2 - 1.35), 0.9, y + 0.2, z - 0.4, { n: 1, ring: 0.16 }))), tint, { slit: [2.2, 1.5, 3], back: r > 4 && at < -100 ? 0 : 3 }); diaper(F, gbs, 0, w, e, e + r, 0.375, tint); stoneBay(F, gbs, c, 5, 4.4, 12.9, three.slice(1), 4, 0.35); pane(F, gbs, c, 3.6, 1.1, 3.1, 0.35, 4); }
    for (const [d, at, m] of [['N', -765.9, 78.9], ['N', -765.9, 85.2], ['N', -765.9, 91.5], ['W', 61, -782], ['W', 61, -791.5]]) { const F = look(P, d, at, m, 5.6); gable(F, gbs, 0, 5.6, -0.4, 0.25, -1.5, 12.2, 16.4, [1.1, 5.2, 9.3].map((y) => win(2.8, 2.9, y, y + 2.2, { n: 3, ring: 0.16 })), tint, { back: 4, kneel: false }); }
    for (const [d, at, m] of [['N', -765.6, 82.05], ['W', 60.75, -786.8]]) { const F = look(P, d, at, m, 3), h = 3; block(F, gbs, 0, h, -0.4, 0.8, -1.5, 3.9, [{ a: 0.45, b: 2.55, y0: -1.5, y1: 2.1, r: 0.8, pt: true }], { stone: LIME, cap: 0.15 }); portal(F, gbs, 1.5, 2.1, 0.8, { spring: 2.1, rise: 0.8, deep: 0.45, ring: 0.2, oak: [0.42, 0.17, 0.04], head: 2.05 }); }
    lantern(P, gbs, 76.3, -807.9, 0.85, 21.5, 26, [[0.95, 26.1], [0.75, 26.7], [0.4, 27.2], [0.12, 27.5], [0.02, 27.9]], { open: [0.6, 24, 25.6] }); // over the crossing of the roofs
    { // the arcade at the back of the court: five pointed openings before a dark walk
      const F = look(P, 'W', 70.8, -818.05, 19.7), T = gbs.trim, n = 5, p = F.L / n, hs = Array.from({ length: n }, (_, i) => ({ a: p * (i + 0.5) - 1.25, b: p * (i + 0.5) + 1.25, y0: -1.5, y1: 2.1, r: 1.35, pt: true }));
      F.wall(gbs.plain, 0, F.L, -1.5, 4.83, hs, 0, tint, true); F.box(T, 0, F.L, -0.3, 0.12, 4.83, 5.1, LIME); for (const h of hs) { const i = -0.9, q = (s, a, c) => T.quad(F.P(s, a, h.y0), F.P(s, c, h.y0), F.P(s, c, h.y1), F.P(s, a, h.y1), ...U, LIME_D); q(h.a, 0, i); q(h.b, i, 0); for (const c of arcPairs(h)) T.quad(F.P(c[0][0], i, c[0][1]), F.P(c[1][0], i, c[1][1]), F.P(c[1][0], 0, c[1][1]), F.P(c[0][0], 0, c[0][1]), ...U, LIME_D); band(F, T, h, 0.05, 0, 0.3, LIME, 8); for (const [a, c] of [[h.a - 0.3, h.a], [h.b, h.b + 0.3]]) F.flat(T, a, c, h.y0, h.y1, 0.05, LIME);
        F.flat(T, h.a, h.b, h.y0, 3.5, i, [0.05, 0.045, 0.04]); F.flat(gbs.glass || gbs.units, h.a + 0.4, h.b - 0.4, 0.1, 2.5, i + 0.02, [1, 1, 1]); T.quad(F.P(h.a, i, 0.03), F.P(h.a, 0, 0.03), F.P(h.b, 0, 0.03), F.P(h.b, i, 0.03), ...U, LIME_D); }
    }
  },
  // (the ground stands 2.5 m over the building's datum here) the brick block at the north-west corner: a tall window of three lights, narrow slits, limestone finials
  [COMPTON](P, gbs, tint) {
    const T = gbs.trim, N = look(P, 'N', -977.7, 641.4, 24.8), w = look(P, 'W', 628.8, -983.4, 11.4), m = N.L / 2, FR = [0.16, 0.13, 0.09], tall = (s, k, a, b, n) => win(s, k, a, b, { n, ny: [a + (b - a) * 0.33, a + (b - a) * 0.67], ring: 0.28, frame: FR });
    block(N, gbs, 0, N.L, -0.6, 0.3, -1.5, 18.6, [tall(m, 5.6, 6.7, 15.2, 3), ...[-1, 1].flatMap((s) => [tall(m + s * 4.9, 1.1, 7, 15.2, 1), tall(m + s * 9.2, 1.1, 7.3, 14.6, 1)]), { a: m - 2.8, b: m + 2.8, y0: -1.5, y1: 5.3 }], { tint, cap: 0.35 }); block(w, gbs, 0, w.L, -0.6, 0.3, -1.5, 18.6, [2.6, 5.7, 8.8].map((s) => tall(s, 1.2, 7.3, 14.6, 1)).concat([win(2.6, 1.4, 3.6, 5.5, { n: 1 })]), { tint, cap: 0.35 });
    { const S = look(P, 'S', -1056.9, 683.65, 78.1), g = gbs.roofs.flat, n = T === gbs.fine ? 12 : 10, B = 50, q = (i) => [-B * i / n, 14.9 + 4.9 * (1 - (2 * i / n - 1) ** 2)], pale = [0.98, 0.97, 0.93]; // the arched roof over the rink, 50 m wide and 4.9 m high in the middle, closed by low walls at both ends
      for (let i = 0; i < n; i++) { const [a, y] = q(i), [c, z] = q(i + 1), t = (s, o) => [s / 4, o / 4]; g.quad(S.P(0, a, y), S.P(S.L, a, y), S.P(S.L, c, z), S.P(0, c, z), t(0, a), t(S.L, a), t(S.L, c), t(0, c), pale); T.quad(S.P(0, c, 14.8), S.P(0, a, 14.8), S.P(0, a, y), S.P(0, c, z), ...U, METAL); T.quad(S.P(S.L, a, 14.8), S.P(S.L, c, 14.8), S.P(S.L, c, z), S.P(S.L, a, y), ...U, METAL); } }
    { const G = gbs.glass || gbs.units; N.flat(G, m - 2.8, m + 2.8, 0, 5.3, -0.2, [1, 1, 1]); for (let i = 0; i <= 4; i++) N.box(T, m - 2.8 + i * 1.4 - 0.06, m - 2.8 + i * 1.4 + 0.06, -0.2, -0.1, 0, 5.3, FR); N.box(T, m - 2.8, m + 2.8, -0.2, -0.1, 4.6, 4.72, FR); N.box(T, m - 3.3, m + 3.3, 0.2, 0.42, 5.3, 5.85, LIME); }
    for (const [F, at] of [[N, [0.35, 6.6, 7.2, 17.6, 18.2, N.L - 0.35]], [w, [0.35, 4.15, 7.25, w.L - 0.35]]]) for (const s of at) { F.box(gbs.plain, s - 0.28, s + 0.28, 0.25, 0.6, -1.5, 16.6, tint, true); F.box(T, s - 0.24, s + 0.24, 0.1, 0.62, 16.6, 20.6, LIME); F.box(T, s - 0.13, s + 0.13, 0.2, 0.5, 20.6, 21.3, LIME); }
  },
});
const OAK = [0.40, 0.145, 0.04], JG = [['N', -763.9, 68.1, 14.2, 13.8, 5.9], ['N', -763.9, 100.9, 11.2, 13.8, 5.9], ['W', 57.3, -802.6, 11.2, 17.5, 6], ['W', 57.3, -771.3, 11, 13.8, 5.1], ['W', 64.2, -834.5, 13.1, 16.2, 7.5], ['S', -841, 83.3, 11.3, 17.5, 5.2], ['S', -841, 115.2, 9.6, 17.5, 5.4], ['E', 123.2, -834.5, 13.1, 16.2, 7.2]];
// a flat stone cover
const lid = (P, gbs, pts, y) => { const q = pts.map((p) => W(P(...p), y)); gbs.trim.quad(q[0], q[1], q[2], q[3], ...U, LIME); };
function links(P, gbs, tint, { bay: [u, v], top, link: [u0, u1, at], n }) {
  prism(P, gbs, octagon(u, v, 2.3), -1.5, top, { tint, cap: 0.2, courses: [0.74, 3.14, 4.24, 6.64, 7.74, 10.14, 11.24, 13.64],  wins: (i, L) => (i > 3 && i < 7 ? [] : [1.1, 4.6, 8.1, 11.6].map((y) => win(L / 2, L - 0.5, y, y + 2, { n: 1, ny: [y + 0.7], ring: 0.2, frame: [0.05, 0.045, 0.04], w: 0.06 }))) });
  const F = face(P, u1, at, u0, at), T = gbs.trim, G = gbs.glass || gbs.units, FR = [0.045, 0.042, 0.04]; F.box(T, 0, F.L, -0.6, 0.25, -1.5, n, LIME, false, false); for (let i = 0; i < 4; i++) { const y = i ? 0.9 + i * 3.4 : 0; F.flat(G, 0.35, F.L - 0.35, y, y + 2.5, 0.27, [1, 1, 1]); for (let j = 0; j <= 3; j++) { const s = 0.35 + (F.L - 0.7) * j / 3; F.box(T, s - 0.05, s + 0.05, 0.2, 0.34, y, y + 2.5, FR); } F.flat(T, 0.35, F.L - 0.35, y + 1.7, y + 1.78, 0.35, FR); }
  { const n2 = 8, y = 2.75, c = F.L / 2, p = (i, k) => { const t = i / n2, s = c + (t - 0.5) * (F.L + 1); return F.P(s, 0.2 + (2.6 - 1.2 * (2 * t - 1) ** 2) * k, y); }, up = (q, d) => [q[0], q[1] + d, q[2]], WH = [0.72, 0.72, 0.7]; for (let i = 0; i < n2; i++) { const a = p(i, 0), b = p(i + 1, 0), d = p(i + 1, 1), e = p(i, 1); T.quad(up(e, 0.35), up(d, 0.35), up(b, 0.35), up(a, 0.35), ...U, WH); T.quad(a, b, d, e, ...U, WH); T.quad(e, d, up(d, 0.35), up(e, 0.35), ...U, WH); } }
}
const BAY7 = 4.4; // width of a bay of this window type (BAY in src/world.js): the slots stand on the piers between windows
// Pasquerilla East and West: slots of dark glass and metal the full height of the walls
function slots(P, gbs, b) { const T = gbs.trim, G = gbs.glass || gbs.units, FR = [0.05, 0.046, 0.043]; for (const w of b.w) { const L = Math.hypot(w[2] - w[0], w[3] - w[1]); if (w[4] > 0 || L < 8.5 || w[5] < 11) continue; const F = new Face([w[0], w[1]], [w[2], w[3]]), B = L / Math.max(1, Math.round(L / BAY7)), n = Math.round(L / B); for (let i = 1; i < n; i += i === 1 && n > 4 ? n - 2 : 3) { const s = B * i; F.box(T, s - 0.5, s + 0.5, 0, 0.12, 2.9, w[5] - 0.6, FR); for (let j = 0; j < 3; j++) { const y = 3.7 + j * 3.1; if (y + 1.7 < w[5] - 0.8) F.flat(G, s - 0.38, s + 0.38, y, y + 1.7, 0.13, [1, 1, 1]); } } } }
function gables(P, gbs, tint, { gables: g, ends }) {
  for (const [d, at, m, w, e, pk, cols, rows, o] of g) { const F = look(P, d, at, m, w); gable(F, gbs, 0, w, -0.4, 0.3, -1.5, e, pk, cols.flatMap((s) => rows.map((y) => win(w / 2 + s, 1.35, y, y + 2, { ny: [y + 1.25], ring: 0.14, frame: [0.05, 0.048, 0.044], w: 0.06 }))), tint, { cross: o.cross, back: o.end ? 0 : 7 }); }
  for (const [d, at, m, e, r] of ends) cross(look(P, d, at, m, 2), gbs, 1, e + r * 0.42, 1.5, 0);
}

const arcPairs = (h) => { const c = arc(h, 16); return c.slice(0, -1).map((p, i) => [p, c[i + 1]]); };

// What of these fronts a walker must not pass through, beyond the boxes of the wings. box: u0, u1, v0, v1 in the building's own frame; porch: a block on a face with an opening of half width h, d deep
export const box = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
export const porch = (u0, u1, v0, v1, side, m, h, d) => { // side: where the opening looks
  const x = side === 'E' || side === 'W', hi = side === 'E' || side === 'N', a = x ? [u0, u1] : [v0, v1], c = x ? [v0, v1] : [u0, u1], k = hi ? a[1] - d : a[0] + d, q = (p, r) => (x ? box(p[0], p[1], r[0], r[1]) : box(r[0], r[1], p[0], p[1]));
  return [q(hi ? [a[0], k] : [k, a[1]], c), ...[[c[0], m - h], [m + h, c[1]]].map((r) => q(hi ? [k, a[1]] : [a[0], k], r))];
};
const SOLID = {
  [BAUMER]: porch(-220.95, -215.55, -656.5, -653.7, 'S', -218.25, 1.05, 0.5), [DUNCAN]: porch(-370.1, -364.7, -538.6, -535.6, 'N', -367.4, 1.5, 2.8), [STINSON]: porch(111.2, 125.4, -613.6, -601.6, 'E', -607.6, 1.9, 1.4),
  [MENDOZA]: [...porch(184.2, 189.5, -678.5, -667.1, 'E', -675.2, 2.5, 1.8), box(189, 190.8, -678, -672.5), octagon(214.9, -681, 5.7)], [COMPTON]: porch(628.2, 653.8, -989, -977.1, 'N', 641.4, 2.8, 0.8), [DUNNE]: [...porch(539, 540.3, 138.4, 142.6, 'E', 140.5, 1.1, 0.35), box(542, 542.8, 113, 122.8)],
  [DPAC]: [octagon(163.2, -888, 3.3), box(146.4, 150, -889.6, -883.9), box(150.2, 151.7, -888, -887.15), box(158.5, 160, -888, -887.15), octagon(114.9, -892.72, 4.9), octagon(202, -892.72, 4.9), octagon(115.2, -929.8, 9.9), octagon(166.23, -961.6, 6.5), octagon(199.35, -946.3, 4), octagon(147, -947.6, 3.2)], [MCCOURTNEY]: [[[592.4, -47], [590.6, -48.3], [590.6, -52.1], [592.4, -53.4]]], [FLAHERTY]: [[[542.4, 60.6], [544, 61.7], [544, 64.3], [542.4, 65.4]]], [JOHNSON]: [[[600.5, 171.6], [599.1, 170.7], [599.1, 168.7], [600.5, 167.8]]],
  [JORDAN]: [[[563.5, -308], [563.5, -315.8], [566.2, -318.8], [570.6, -318.8], [573.4, -315.8], [573.4, -308]], box(621, 634.6, -325.4, -317)],
  [JENKINS]: [...porch(80.55, 83.55, -766, -764.8, 'N', 82.05, 1.05, 0.45), ...porch(59.95, 61, -788.3, -785.3, 'W', -786.8, 1.05, 0.45)],
};
export function hallSolids(b) {
  const P = turn(b.ax), l = SOLID[b.id] || (LINKS[b.id] && [octagon(...LINKS[b.id].bay, 2.3), box(LINKS[b.id].link[0], LINKS[b.id].link[1], LINKS[b.id].link[2] - 0.6, LINKS[b.id].link[2] + 0.25)]); if (!l) return null; if (b.id === JENKINS && l.length < 7) for (const [d, at, m, w] of JG) { const e = d === 'N' || d === 'E' ? 0.35 : -0.35, r = [at, at + e].sort((x, y) => x - y); l.push(d === 'N' || d === 'S' ? box(m - w / 2, m + w / 2, ...r) : box(...r, m - w / 2, m + w / 2)); }
  return l.map((o) => o.map((q) => P(...q)));
}

export function drawHall(b, gbs, tint) { const P = turn(b.ax); HALLS[b.id]?.(P, gbs, tint); if (GABLES[b.id]) gables(P, gbs, tint, GABLES[b.id]); if (LINKS[b.id]) links(P, gbs, tint, LINKS[b.id]); if (PASQUERILLAS.includes(b.id)) slots(P, gbs, b); }
