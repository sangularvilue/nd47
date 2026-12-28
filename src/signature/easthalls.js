// The one feature each hall of the east campus is known by, set on the walls the survey gives. Pages looked at (nothing of them is copied or shipped): tour.nd.edu/locations:
// jordan-hall-of-science, stinson-remick-hall-of-engineering, debartolo-performing-arts-center, mccourtney-hall, mendoza-college-of-business,
// dunne-hall, flaherty-hall, baumer-hall, johnson-family-hall, duncan-hall, jenkins-hall, nanovic-hall, keough-hall, oneill-family-hall, mcglinn-hall, welsh-family-hall, pasquerilla-east-hall, compton-family-ice-arena.
// Places and heights: lidar 2017 and OpenStreetMap. Assumed: sides no picture shows; depth of recesses; all that is smaller than about half a metre.
import { W } from '../geo.js';
import { crate, layBoxes, shift } from './massing.js';
import { LINKS, links } from './westquad.js';
import { stinson, stinsonTower, mccourtney, mccourtneyPorch, jordan, jordanGable, jordanHead, gabledDormer, wingEnd } from './eastfacades.js';
import { newDorm, baumerBay, johnsonBays, chapelFront, crossBand, NEW, BAYS } from './newdorms.js';
import { STONE_FRAME, lantern, diaper, Face, turn, back, shade, arc, block, prism, octagon, turret, gable, portal, pane, win, band, stoneBay, cross, LIME, LIME_D, U, greatArch, oriel, pier, front } from './eastparts.js';

const JORDAN = 16379762, STINSON = 76235096, SNITE = 198932580, CAVANAUGH = 152170415, HAGGAR = 235217115, LIAM = 16412015, KEENAN = 152170433, STANFORD = 152170427, COLUMBA = 206874642, GRACE = 152170414, ONEILL = 76245842, DPAC = 76235097, MCCOURTNEY = 448525478, MENDOZA = 43666502, SLATE = '70777d';
const METAL = [0.5, 0.5, 0.48], DUNNE = 594247407, FLAHERTY = 594247410, BAUMER = 726163744, JOHNSON = 986070416, DUNCAN = 16217291, JENKINS = 397174211, COMPTON = 198929102, PASQUERILLAS = [152170426, 16568209];
const face = (P, u0, v0, u1, v1) => new Face(P(u0, v0), P(u1, v1));

// Johnson's long wing: three storeys, the slate dormers over them (the hall's page, tour.nd.edu); the wings across it keep their fourth
const lower = (k) => { const near = (a, c, e) => Math.abs(a - c) < e; k.b.m[0][5] = 11; const uv = back(k.b.ax); for (const w of k.b.w) { const p = uv(w[0], w[1]), q = uv(w[2], w[3]), on = (u) => near(p[0], u, 0.2) && near(q[0], u, 0.2); if (w[5] === 13.5 && (on(614.4) || on(602.2) || near(p[1], 226, 0.2) && near(q[1], 226, 0.2) && Math.min(p[0], q[0]) > 600)) w[5] = 11; } for (const [a, v, c] of [[602.2, 212, 614.4], [614.4, 223.6, 602.2], [614.4, 178.5, 602.2]]) k.wall(a, v, c, v, 13.5, 0, 10.9); };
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
const DPAC_BOXES = [['u', 114.9, 202, -897.5, -887.2, 12.5, 7.96, 0, '8b9594'], ['v', 151, 159.2, -899, -889, 12.6, 8], ['f', 179.5, 194.1, -945, -914.3, 22.9], ['u', 115.2, 151.8, -939.5, -920.1, 12.5, 16.6], ['f', 115.2, 151.5, -942.8, -916.9, 12.3], ['u', 160, 181.7, -939.6, -920, 12.5, 16.5], ['f', 160.5, 179.5, -944.8, -918.3, 12.3], ['f', 151.5, 160.5, -949, -896.5, 12.3], ['v', 159.83, 172.63, -961.6, -943.7, 13.6, 11],
  ['f', 112, 123.5, -917, -896.5, 8.5], ['f', 123.5, 151.5, -910.5, -896.5, 11], ['f', 121, 151.5, -917, -910.5, 13.4], ['f', 160.5, 204.9, -914.3, -896.5, 8.6], ['f', 160.5, 179.5, -918.4, -914.3, 8.6], ['f', 194.1, 201.3, -945, -914.3, 8.6], ['f', 174.5, 179.5, -918.4, -913.8, 12.3], ['f', 172.6, 195.5, -948.7, -944.8, 5.2], ['f', 140.5, 151.5, -946.8, -942.8, 12.3]];
// Dunne: two bars set off against each other, four gabled cross roofs, the chapel at the south end
const DUNNE_BOXES = [['v', 507.3, 520.1, 162.85, 200.1, 13, 7.1], ['v', 506.2, 521.2, 147.4, 162.85, 12.25, 7.9], ['u', 505.5, 521.3, 183.85, 196.75, 11.85, 8.1], ['u', 505, 534, 150.25, 162.85, 12, 6.4], ['v', 528.5, 539.6, 108.1, 167.3, 12.2, 6.25], ['u', 526.75, 542.35, 113, 122.75, 12.5, 5.45], ['u', 534, 542, 151.25, 162.25, 12.5, 5.95], ['v', 530.2, 539.15, 93.6, 108.1, 6, 5], ['u', 527.5, 541.5, 95.4, 100.75, 6, 3.35], ['f', 528.25, 541, 100.75, 108.1, 3.6], ['f', 521.2, 528.5, 147.9, 150.25, 4.9]];
// Jordan: laboratories under one wide flat roof with slate slopes along three sides, gables across them, low teaching halls to the east, the porch before the tower
const JORDAN_BOXES = [['f', 573.5, 602.7, -312, -241, 19.1], ['f', 565.9, 573.5, -294.6, -252.6, 19.1], ['f', 565.9, 573.5, -307.4, -299, 19.1], ['f', 565.9, 573.5, -299, -294.6, 15.7], ['f', 565.9, 573.5, -252.6, -246.5, 15.7], ['f', 569.8, 572, -240.6, -235.5, 13], ['f', 572, 602.7, -241, -235.4, 19.1], ['f', 594, 602.7, -235.4, -229.8, 19.3], ['v', 560.4, 571.2, -308, -239.5, 13.4, 6.2], ['u', 572, 594, -240.8, -230, 13.8, 6], ['u', 560.4, 572, -251.8, -240.6, 13.6, 6.6], ['u', 560.4, 572, -308.2, -296.4, 13.6, 6.5], ['u', 573.4, 620.7, -317.4, -305.6, 13.6, 6.6, 19.7], ['v', 621.3, 635.5, -317.4, -289.7, 13.5, 7], ['u', 628, 635.5, -316.8, -306, 13.7, 6.8], ['u', 628, 635.5, -301.4, -290.2, 13.7, 6.8],
  ['u', 602.7, 628, -301.7, -289.7, 13.5, 7.8, 19.7], ['f', 602.7, 628, -312, -296, 19.2], ['f', 606.5, 629.5, -304.7, -300.4, 23.2], ['f', 607, 610, -309.5, -304.7, 22.8], ['f', 594, 602.5, -317.9, -311.5, 19.2], ['f', 594, 602.5, -322, -317.9, 7.7], ['f', 602.7, 623.1, -277.6, -230.2, 7.7], ['f', 602.7, 634.8, -289.7, -277.6, 8.2], ['f', 592.4, 603.6, -230, -221.3, 7.7]];
// McCourtney, the west hall: two bars of slate with a flat strip on top, six gabled cross roofs, flat roofs in the corner behind the entrance
const MCCOURTNEY_BOXES = [['v', 593, 617.6, -17.6, 38, 14.8, 11.7, 19.6], ['u', 592.1, 623.2, 28.2, 39.4, 14.4, 5.9], ['v', 607.6, 617.5, 28, 41.2, 15, 5], ['v', 594.8, 615.2, -27.5, -17.6, 14.8, 9.5, 17.3], ['f', 615.2, 617.7, -26, -17.6, 4.4], ['u', 592.1, 617, -35.4, -25.3, 15.2, 5.2], ['u', 592.1, 618, -56.3, -45.3, 15.2, 5.2], ['v', 594.4, 602, -50, -30, 15.2, 4.5], ['f', 601, 608.6, -40, -34.9, 17.9], ['f', 601, 608.6, -48.5, -40, 15.3], ['f', 608.6, 616.3, -40, -34.9, 13.8], ['f', 608.6, 616.3, -48.5, -40, 18],
  ['v', 613.6, 623.4, -61.6, -25.3, 14.6, 5.5], ['u', 623.4, 632.6, -58, -28.6, 14.6, 14, 17.3], ['u', 632.6, 667, -58, -28.1, 14.3, 14.8, 19.6], ['f', 604.4, 607.4, 23, 27, 20.8], ['f', 604.4, 607.4, 10.8, 14.6, 20.8], ['f', 604.4, 607.4, -1.4, 2.4, 20.8], ['f', 648, 651.4, -44, -40.6, 20.8], ['f', 661, 664.4, -44, -40.6, 20.8], ['v', 665.6, 676.4, -62, -26.7, 14.5, 6], ['u', 671, 678, -57, -47.3, 15.2, 4.8]];
// Multidisciplinary Engineering Research: a flat-roofed corner block with plant rooms on it
const MERB = 236663810, MERB_BOXES = [['f', 234.3, 250.7, 445.6, 476.6, 8.9], ['f', 250.7, 297.2, 448.3, 464.4, 8.9], ['f', 250.7, 271.5, 445.6, 448.3, 8.9], ['f', 289.5, 297.2, 458.2, 465, 10.2], ['f', 244, 255.5, 452.6, 457.4, 12.2], ['f', 257, 273.5, 454, 458, 11.5]];
// Flaherty: two bars of slate, a link between them, four cross roofs, a low pavilion at the south end, flat porches either side of the south bar
const FLAHERTY_BOXES = [['v', 510.5, 523.3, -17, 41.2, 11, 6.9], ['v', 529.4, 541.9, 22.5, 75, 13.4, 6.4], ['u', 509, 525.4, -13.2, -2.7, 11.4, 6.1], ['u', 507.6, 523.3, 25, 37.2, 11.6, 6.4], ['f', 512.2, 516.6, 13.6, 19.3, 16.6], ['f', 520.5, 523.7, 15, 18.7, 13.9], ['f', 523.3, 529.4, 37.4, 40.2, 3.7], ['f', 523.3, 529.4, 26.1, 37.4, 13.7], ['u', 523.3, 529.4, 27.9, 34.3, 14.2, 3.8], ['u', 535.6, 544.2, 25.5, 36.9, 13.6, 6.4], ['u', 535.6, 543.2, 59.5, 71.3, 13.6, 6.2], ['u', 527.3, 535.6, 59.5, 71.3, 13.6, 6.2],
  ['f', 507.6, 510.5, 13.9, 19.1, 4.6], ['f', 523.3, 527.3, 13.9, 19.1, 4.6], ['u', 518, 534.4, -27.4, -16.8, 4.2, 5.6], ['v', 525.5, 531.5, -28.9, -15.5, 5.4, 3.3], ['f', 513.6, 518, -27, -17, 4]];
// Snite: one great flat box with a parapet, two blocks before its south side with the entrance between them, the higher hall and a lower one to the north
const SNITE_BOXES = [['f', 254.5, 298, -402.6, -383.8, 10.6], ['f', 261.7, 275.6, -404.9, -402.6, 10.6], ['f', 286.6, 294.9, -404.9, -402.6, 10.6], ['f', 275.6, 286.6, -404.4, -402.6, 9], ['f', 270, 289.6, -383.8, -372.2, 14.2], ['f', 270, 289.6, -372.2, -363.7, 10.5], ['f', 274, 278.6, -371.5, -367.8, 11.9], ['f', 282, 286.4, -371.5, -367.8, 11.9]];
// Cavanaugh: the long bar to the east with a cross roof at both ends, the bar between, the short one to the west; a flat strip along the ridges, low rooms in the corner
const CAVANAUGH_BOXES = [['v', 157, 169.3, -55, -9, 10.2, 6.15, 14.6], ['u', 156.9, 171.2, -13, -4.8, 10.2, 4.3], ['u', 156.9, 172.2, -58.9, -50.9, 10.2, 4.4], ['u', 122.3, 157, -31.1, -19.2, 10.2, 6, 14.6], ['v', 118, 126.6, -44.3, -19.9, 10.1, 4.5], ['u', 116.4, 122.3, -31.3, -23.9, 10.1, 4], ['f', 119, 131.4, -49, -44.3, 4.1], ['f', 126.6, 129.4, -44.3, -31.1, 4.1], ['u', 163, 169.6, -27.6, -22.9, 10.2, 4.2]];
// its dormers where the survey has them: [box, across, places along]
const CAVANAUGH_DORMERS = [[0, -5.5, [-49, -45.2, -40, -35.1, -31, -19.2, -15.6]], [0, 5.5, [-49.4, -45.5, -40.2, -36.4]], [1, 3.5, [159, 163, 166.6, 169.6]], [2, -3.4, [163, 167.2]], [3, 5.3, [127.7, 131, 134.6, 139, 144.6, 148, 151.2]], [3, -5.3, [128, 131.6, 135.5, 140, 144, 148.2, 151.6]], [4, 3.7, [-42.6, -38, -33.6, -22]], [4, -3.7, [-42.6, -37.7]]];
const PASQUERILLA_BOXES = [['f', 421.6, 451, 84.7, 97.6, 12.6], ['f', 451, 459.4, 81.8, 97, 12.6], ['f', 459.4, 475, 83.6, 96, 12.6], ['f', 475, 487.3, 83.6, 109, 12.6], ['f', 475, 486, 109, 116, 12.6], ['f', 473.8, 488.6, 116, 124.6, 12.6], ['f', 472.7, 485.7, 124.6, 140, 12.6], ['f', 473.8, 484.7, 140, 152.9, 12.6], ['f', 482.6, 487.2, 87.4, 91.4, 14.9]];
// Keenan and Stanford: two plain slabs of 1957, joined by a low link (its stone frame: northquad.js)
const KEENAN_BOXES = [['f', 112.3, 175.5, 92.8, 104.6, 11.5], ['f', 155.6, 168.6, 104.6, 129.6, 11.5], ['f', 155.6, 160.5, 99.3, 108.4, 16.4], ['f', 134.6, 158.4, 126.2, 135.5, 6], ['f', 136, 148, 124, 126.2, 3.6], ['f', 137.6, 158.4, 135.5, 138.4, 3.6], ['f', 158.4, 167, 129.6, 146.4, 6]];
const STANFORD_BOXES = [['f', 132.8, 157.2, 150.6, 161.7, 11.5], ['f', 157.2, 176.9, 149.4, 161.7, 11.5], ['f', 150.2, 163.1, 161.7, 200.4, 11.5], ['f', 155, 163.1, 200.4, 202.2, 11.5], ['f', 149, 155.7, 155.9, 162.6, 16.5], ['f', 158.8, 167, 146.4, 149.4, 6]];
// four rows of wide windows of two lights, a pier between each two, narrow ends without windows: the picture of Stanford at residentiallife.nd.edu. Its other three ends and Keenan's are taken to be like the one seen
const BLIND = { [KEENAN]: (u, v) => u < 113 || u > 174 || v > 129, [STANFORD]: (u, v) => u < 133.5 || u > 176 || v > 200 };
const slab = (b) => ([x0, y0, x1, y1, z0, z1]) => { const [mu, mv] = turn(-b.ax)((x0 + x1) / 2, (y0 + y1) / 2), L = Math.hypot(x1 - x0, y1 - y0), win = [], n = Math.max(1, Math.round((L - 0.6) / 4.2)), B = (L - 0.6) / n; if (L < 3 || z1 < 4 || z1 > 14 || (z1 > 10 && BLIND[b.id](mu, mv))) return { win };
  for (let i = 0; i < n; i++) for (const y of [0.85, 3.7, 6.55, 9.4]) if (y > z0 + 0.3 && y + 1.5 < z1 - 0.3) win.push([0.3 + B * (i + 0.5), y, Math.min(2.2, B - 1), 1.5, 12]); return { win }; };
const PASQUERILLA_WEST = [['f', 345.6, 358.6, 69.8, 103, 12.6], ['f', 343.9, 359.2, 103, 110.8, 12.6], ['f', 346.6, 360.3, 110.8, 126.9, 12.6], ['f', 347.1, 359.5, 126.9, 140, 12.6], ['f', 358.6, 364, 71.7, 82.9, 12.6], ['f', 364, 374, 69.8, 82.9, 12.6], ['f', 374, 383.6, 68.7, 84.4, 12.6], ['f', 383.6, 398.8, 71.5, 85.5, 12.6], ['f', 398.8, 411.4, 72.6, 85.5, 12.6], ['f', 345.8, 351.2, 74.2, 78.4, 14.5]];
// Columba: a long bar with a tower and a stepped roof across its middle, a wing with the low chapel behind it, a hipped block at the east end. No picture of it was found: its windows are the plain sashes of its kind
const COLUMBA_BOXES = [['u', -326, -261.6, -69.8, -56.2, 17.1, 3.8], ['f', -302.3, -285.8, -72.2, -69.8, 17.1], ['h', -297.7, -290.6, -73.8, -67.6, 22.3, 4.8], ['f', -300, -287.4, -55.8, -50.4, 17.3], ['h', -297.6, -290.4, -61.6, -54, 19, 3.9], ['v', -298.2, -286.8, -51, -36.4, 11.6, 2.8], ['f', -300.2, -298.2, -50.4, -36.4, 8.2], ['f', -298.6, -286.2, -36.4, -26, 5.6],
  ['h', -262, -248.2, -69.4, -52.2, 11.6, 4.2], ['f', -262, -253.4, -72, -69.4, 8.4], ['f', -328.4, -326, -69.8, -56.2, 4.1], ['f', -302.6, -300.2, -56.2, -45.3, 4.2]];
const GRACE_BOXES = [['f', 423.4, 446.6, 196.4, 217.3, 33.5], ['f', 450, 471.2, 166.5, 188.8, 33.5], ['f', 438, 447.4, 180.2, 196.4, 38.5], ['f', 447.4, 450, 180.6, 188.8, 33.5]];
// a course of pale stone at the foot of the long walls
const footing = (P, gbs, R) => { for (const [, u0, u1, v0, v1] of R) for (const q of [[u0, v0, u1, v0], [u1, v1, u0, v1], [u1, v0, u1, v1], [u0, v1, u0, v0]]) { const F = face(P, ...q); if (F.L > 14) F.box(gbs.detail, 0, F.L, 0, 0.04, -1, 0.42, LIME); } };
const HAGGAR_BOXES = [['f', 175.8, 187.2, 189.2, 222.7, 10.7], ['f', 187.2, 224.4, 192.8, 211.9, 10.7], ['f', 187.2, 192.6, 211.9, 220.4, 10.2], ['f', 200, 211.6, 211.9, 216, 10.7], ['f', 200.4, 210.6, 216, 219.2, 6.1], ['f', 224.4, 236.1, 190.2, 223.4, 10.7], ['f', 187.3, 194, 199.6, 206.3, 12], ['f', 217.6, 227.8, 198.7, 211, 12.9]];
const ONEILL_BOXES = [['v', -249.7, -238.5, -548.6, -489.2, 13.9, 6.3], ['u', -255, -234.4, -514, -502.4, 13.9, 6.3], ['v', -231.6, -220.4, -580, -535.5, 13.9, 6.3], ['u', -235.2, -203.6, -585.1, -573.9, 13.9, 6.3], ['f', -238.5, -231.6, -545.2, -537.3, 13.9], ['f', -254.3, -249.7, -548.6, -532.3, 4.4], ['f', -252.6, -239.8, -551.8, -548.6, 4.4], ['f', -239.8, -237.7, -550, -544.9, 15.1], ['f', -220.4, -218.8, -574, -565.3, 15.1]];
// Stinson-Remick: laboratories under one flat roof, slate slopes to the south, a gabled bar at both ends, each with a cross gable, flat strips in steps to the north, the tower
const STINSON_BOXES = [['f', 59.5, 117.5, -649, -620.8, 18.9], ['u', 60, 117, -654.2, -644.2, 14.1, 6.2], ['f', 60, 117, -620.8, -619, 17.2], ['f', 65.3, 111.2, -619, -614.4, 13.8], ['f', 71.8, 111.2, -614.4, -604.2, 9.2], ['f', 65.3, 71.8, -614.4, -609.2, 4.5], ['f', 65.3, 68.8, -662.2, -654.2, 4.4], ['v', 54.3, 65.3, -658.2, -608.3, 14, 6.3], ['u', 48.4, 60, -654.6, -644.2, 13.9, 6.3], ['h', 53.9, 66, -665.6, -652, 7.4, 3.9],
  ['v', 111, 123.3, -660.5, -613.6, 13.6, 6.6], ['u', 117, 125.4, -654, -644, 14.4, 6], ['f', 111.2, 125.2, -613.6, -602.9, 19.3], ['f', 69.5, 105, -628, -624.2, 19.9], ['f', 69.5, 105, -633.8, -630, 19.9]];
// Compton: flat roofs round the rink, whose arched roof is drawn below
const COMPTON_BOXES = [['f', 592.2, 630, -1060.2, -993, 9], ['f', 630, 728.7, -1066.6, -997.5, 14.6], ['f', 630, 653.7, -997.5, -989, 14.4], ['f', 629.5, 653.7, -989, -978.4, 17.3], ['f', 638.3, 648.3, -985, -982, 19], ['f', 653.7, 691.4, -997.5, -987.4, 9.2], ['f', 691.4, 713, -997.5, -987.9, 4], ['f', 697.5, 708, -995.5, -992, 7.6], ['f', 629.8, 653.5, -1070.5, -1066.6, 14.2], ['f', 635, 647, -1066, -1062.2, 16.4], ['f', 636.4, 639.4, -1019.5, -1008, 18], ['f', 635.9, 638.9, -1056.5, -1034, 18], ['f', 635.2, 639, -1030, -1021.5, 18.2]];
export function prepareHalls(data) {
  const on = reworker(data);
  const near = (a, b, e = 0.4) => Math.abs(a - b) < e;
  // openings for the gables; the wide dormers that stood for them go
  const open = (id, k) => { for (const [d, at, m, w, , , , , o] of GABLES[id].gables) { if (o.end) { const i = d === 'E' || d === 'W' ? 0 : 1; const uv = turn(-k.b.ax), own = (p, q, x) => x[6] > 0 && near(p[i], at, 0.6) && near(q[i], at, 0.6) && Math.abs((p[1 - i] + q[1 - i]) / 2 - m) < 2; for (const x of k.b.w) if (!o.bay && x[4] <= 0 && own(uv(x[0], x[1]), uv(x[2], x[3]), x)) (k.b.cut ||= []).push([...x]); k.drop(own); } else k.cut(d === 'E' || d === 'W' ? 'u' : 'v', at, m - w / 2, m + w / 2); } };
  on(DUNNE, (k) => { layBoxes(k, data, DUNNE_BOXES); open(DUNNE, k); k.b.rf = k.b.rf.filter((f) => !(f[0] === 1 && f[4] > 2.5)); k.cut('u', 539.6, 138.4, 142.6); k.dormer(141.6, 4, 4.2, 17.6, 4); newDorm(k.b); }); // the wide dormers stood for the cross gables
  on(FLAHERTY, (k) => { layBoxes(k, data, FLAHERTY_BOXES, { rows: false }); open(FLAHERTY, k); const E = k.b.m.findIndex((m) => near(m[2], 26.25, 0.05)); k.b.rf = (k.b.rf || []).filter((f) => f[1] !== E); newDorm(k.b); for (const v of [23, 9, -15]) k.dormer(v, 5.4, 2.4, 16.8, 0); });
  // Snite: galleries without windows behind plain brick; glass and the doors only between the two blocks, where the walk ends (assumed, no picture)
  on(SNITE, (k) => { layBoxes(k, data, SNITE_BOXES); const b = k.b, P = turn(b.ax), uv = turn(-b.ax); b.lv = 2; b.plan = ([x, y, X, Y]) => { const p = uv(x, y), q = uv(X, Y); return near(p[1], -404.4, 0.1) && near(q[1], -404.4, 0.1) && p[0] > 270 && q[0] < 290 ? null : { win: [] }; }; data.doors?.push([...P(281.1, -404.4), ...P(0, -1), 1, SNITE]); });
  // Pasquerilla East, Haggar: flat roofs behind a low edge; O'Neill: its cross gable and corners (its walls: westquad.js)
  on(PASQUERILLAS[0], (k) => { layBoxes(k, data, PASQUERILLA_BOXES, { rows: false }); k.b.par = 0.45; k.b.lv = 4; k.b.plan = pasquerilla(k.b); });
  on(PASQUERILLAS[1], (k) => { layBoxes(k, data, PASQUERILLA_WEST, { rows: false }); k.b.par = 0.45; k.b.lv = 4; k.b.plan = pasquerilla(k.b); });
  on(COLUMBA, (k) => layBoxes(k, data, COLUMBA_BOXES));
  on(GRACE, (k) => layBoxes(k, data, GRACE_BOXES, { rows: false })); // its windows: northmore.js
  for (const [id, R] of [[KEENAN, KEENAN_BOXES], [STANFORD, STANFORD_BOXES]]) on(id, (k) => { layBoxes(k, data, R, { rows: false }); k.b.lv = 4; k.b.plan = slab(k.b); const d = id === KEENAN && data.doors?.filter((q) => q[5] === id).sort((p, q) => q[1] - p[1])[0]; if (d) data.areas.push({ t: 'plaza', kind: 12, o: [[161.55, 149.7], [164.7, 149.85], [164.45, 155.7], [161.3, 155.55]], hl: [], n: '' }); if (d) data.doors.push([d[0] + d[3] * 2.15, d[1] - d[2] * 2.15, ...d.slice(2)]); }); // two double doors side by side in the link
  on(HAGGAR, (k) => { layBoxes(k, data, HAGGAR_BOXES, { rows: false }); k.b.par = 0.3; });
  on(ONEILL, (k) => layBoxes(k, data, ONEILL_BOXES));
  // Cavanaugh: drawn with the kit now; the model had its wings 1 to 4 m too wide and the ridges a metre too high
  on(CAVANAUGH, (k) => { layBoxes(k, data, CAVANAUGH_BOXES, { rows: false }); for (const [i, c, l] of CAVANAUGH_DORMERS) for (const s of l) k.dormer(s, c, 1.7, 13.3, i); open(CAVANAUGH, k); k.b.lv = 3; framed(k.b); const P = turn(k.b.ax); data.doors?.push([...P(168.9, -58.9), ...P(0, -1), 0, CAVANAUGH]); });
  on(BAUMER, (k) => { open(BAUMER, k); { const i = k.b.m.findIndex((m) => near(m[2], 11.7, 0.05)); [k.b.m[i][0], k.b.m[i][1]] = turn(k.b.ax)(-179.9, -654.6); k.b.m[i][2] = 8; k.drop((p, q, w) => near(p[0], -195.3) && near(w[6], 5.9)); } // this wing's ridge ends inside the long one: dormers stand here, no gable
    // the low west wing has three storeys; its roof ends at the front's
    const L = k.b.m.find((m) => near(m[2], 13.2, 0.1)); L[5] = 10.2; L[7] = 5.7; k.drop((p, q) => near(p[0], -214, 0.1) && near(q[0], -214, 0.1)); for (const w of k.b.w) { const [a, c] = [back(k.b.ax)(w[0], w[1]), back(k.b.ax)(w[2], w[3])]; if (Math.max(a[0], c[0]) < -225.1 && Math.max(a[1], c[1]) < -638.2 && Math.min(a[0], c[0]) < -240) { w[5] = 10.2; if (w[6]) w[6] = 5.7; } }
    k.b.rf = []; newDorm(k.b); });
  on(JOHNSON, (k) => { k.dropWing(([u, v], m) => near(u, 564.7) && m[5] > 8); k.drop((p, q, w) => near(w[5], 9) && Math.max(p[1], q[1]) < 204.6); open(JOHNSON, k); k.wing(564.7, 201.2, 7.2, 3, 5.2); k.wall(557.6, 198.2, 571.9, 198.2, 5.2); k.wall(571.9, 198.2, 571.9, 204.2, 5.2); k.wall(557.6, 204.2, 557.6, 198.2, 5.2); k.ridge(564.7, 200.3, 3.9, 3.9, 5.2, 4.8); k.b.rf = []; lower(k); newDorm(k.b); k.door(599.9, 209.9, 4); k.wall(560.5, 204.2, 571.9, 204.2, 7, 0, 5); k.wall(557.6, 204.2, 560.5, 204.2, 9, 0, 5); for (const v of [187.5, 190.7, 193.9, 203, 206]) k.dormer(v, 4.4, 1.7, 14.2, 0); });
  on(DUNCAN, (k) => { k.door(-368, -537, 5); });
  on(JENKINS, (k) => {
    k.dropWing(([u, v]) => near(u, 90.7, 1) && near(v, -771.3, 1)); k.cut('u', 70.8, -827.9, -808.2); k.drop((p, q, w) => near(w[5], 16.2) && Math.min(p[1], q[1]) > -777.5); k.wing(91.1, -771.3, 20.3, 5.5, 13.6, 1, 4.9); k.wing(85.2, -774.2, 10.1, 2.7, 17.6, 0, 0, 0); k.wall(75.2, -776.9, 95.3, -776.9, 17.6); for (const m of k.b.m) if (m[6] === 2 && near(m[5], 14.6, 0.1)) m[6] = 1; k.wall(111.4, -776.8, 111.4, -765.9, 13.6, 4.9); k.wall(111.4, -765.9, 106.5, -765.9, 13.6); k.wall(95.3, -765.9, 75.2, -765.9, 13.6);
    // lidar: the tower is 12.8 m wide, not 8; the north cross roof runs through to its gable; between its two gables the south front stands 1.4 m back; a glass roof rises over the inner court
    k.drop((p, q, w) => near(w[5], 23.9, 0.1) || near(w[5], 13.8) && Math.min(p[1], q[1]) > -766.5 && Math.min(p[0], q[0]) > 95); k.dropWing((p, m) => near(m[5], 23.9, 0.1) || near(p[1], -764.9, 0.3) && p[0] > 95);
    crate(k, 74.4, 87.2, -808.5, -796.7, 23.9, 4.5); for (const m of k.b.m) if (near(m[3], 22.6, 0.2) && near(m[5], 14.6)) { const [u, v] = turn(-k.b.ax)(m[0], m[1]); [m[0], m[1]] = turn(k.b.ax)(u, v + 1); m[2] = m[3] + 1; m[3] = 5.6; m[4] = 1; m[7] = 4.6; m[8] = 0; }
    k.wall(106.5, -765.9, 106.5, -763.9, 14.6); k.wall(95.3, -763.9, 95.3, -765.9, 14.6);
    for (const m of k.b.m) if (near(m[2], 25.8, 0.1) && near(m[5], 16.2)) { const [u, v] = turn(-k.b.ax)(m[0], m[1]); [m[0], m[1]] = turn(k.b.ax)(u, v + 1.05); m[3] -= 1.05; }
    k.wing(99.4, -817.5, 7.2, 7.4, 13.8, 2, 1.7);
    for (const [d, at, m, w] of JG) { const i = d === 'E' || d === 'W' ? 0 : 1; k.drop((p, q, x) => x[6] > 0 && near(p[i], at, 0.6) && near(q[i], at, 0.6) && Math.abs((p[1 - i] + q[1 - i]) / 2 - m) < 1.5); k.cut(i ? 'v' : 'u', at, m - w / 2, m + w / 2); }
    k.drop((p, q) => near(p[1], -841) && near(q[1], -841) && Math.min(p[0], q[0]) > 88);
    k.wall(89, -841, 89, -838.9, 16.2); k.wall(89, -838.9, 110.4, -838.9, 16.2); k.wall(110.4, -838.9, 110.4, -841, 16.2); k.wall(120, -841, 120, -838.9, 16.2); k.wall(120, -838.9, 123.2, -838.9, 16.2);
    for (const m of [78.9, 85.2, 91.5]) k.cut('v', -765.9, m - 2.8, m + 2.8); for (const m of [-782, -791.5]) k.cut('u', 61, m - 2.8, m + 2.8);
  });
  on(LIAM, (k) => { shift(k, 'u', 87.7, 86.8, 106, 150, data); shift(k, 'u', 90.1, 91, 144, 170, data); shift(k, 'u', 78.3, 77, 144, 153.2, data); shift(k, 'u', 119.5, 120.5, 144, 153.1, data); shift(k, 'u', 119.2, 120.6, 152.9, 158.8, data); shift(k, 'u', 85.3, 84.3, 106, 115.8, data); });
  on(COMPTON, (k) => { layBoxes(k, data, COMPTON_BOXES); k.cut('v', -978.4, 629.4, 653.8); k.cut('u', 629.5, -989.1, -978.3); k.door(640.8, -977.9, 5); });
  on(JORDAN, (k) => {
    layBoxes(k, data, JORDAN_BOXES, { rows: false }); k.drop((p, q) => p[1] < -317.7 && q[1] < -317.7 || p[1] > -221.4 && q[1] > -221.4); k.drop((p, q) => near(p[1], -317.4, 0.1) && near(q[1], -317.4, 0.1)); k.b.lv = 4; k.door(598, -321.9, 9);
  });
  on(STINSON, (k) => {
    layBoxes(k, data, STINSON_BOXES, { rows: false }); k.b.lv = 4; k.drop((p, q) => near(p[0], 125.4, 0.1) && near(q[0], 125.4, 0.1) && p[1] < -640); k.drop((p, q) => p[0] > 111 && q[0] > 111 && p[1] > -613.8 && q[1] > -613.8); k.drop((p, q) => near(p[0], 123.3, 0.1) && near(q[0], 123.3, 0.1) && Math.min(p[1], q[1]) > -645); k.door(125, -608.2, 8);
  });
  on(MCCOURTNEY, (k) => {
    layBoxes(k, data, MCCOURTNEY_BOXES); k.cut('u', 594.4, -35.4, -44.7); k.drop((p, q) => p[0] < 593 && q[0] < 593); k.drop((p, q) => near(p[0], 593, 0.1) && near(q[0], 593, 0.1) && Math.min(p[1], q[1]) < 0); k.door(594, -40.9, 5);
  });
  on(MERB, (k) => layBoxes(k, data, MERB_BOXES));
  on(MENDOZA, (k) => { layBoxes(k, data, MENDOZA_BOXES); k.cut('u', 190, -667.4, -678.2); k.door(189.5, -672.5, 6); });
  on(DPAC, (k) => {
    layBoxes(k, data, DPAC_BOXES, { ax: 0.0499 }); k.b.rf = k.b.rf.filter((f) => f[0] === 1 && f[4] < 2.4); k.drop((p, q, w) => w[6] > 0 && (near(p[0], q[0], 0.1) ? (near(p[0], 114.9, 0.1) || near(p[0], 202, 0.1) || near(p[0], 115.2, 0.1)) : near(p[1], -961.6, 0.1) || near(p[1], -889, 0.1))); /* round there */ k.drop((p, q) => near(p[1], -887.2, 0.1) && near(q[1], -887.2, 0.1)); k.b.lv = 1.8; k.door(155.1, -886.7, 12);
  });
}

// a face looking the way d names, w wide about the middle m, on the line at
export const look = (P, d, at, m, w) => { const a = m - w / 2, c = m + w / 2; return d === 'E' ? face(P, at, a, at, c) : d === 'W' ? face(P, at, c, at, a) : d === 'S' ? face(P, a, at, c, at) : face(P, c, at, a, at); };
// cross gables the lidar shows and the fitted roofs leave out: [looks, line, middle, width, eave, peak, window columns, sills of the storeys, more]; ends: crosses on the gables that stand already: [looks, line, middle, eave, rise]
const F4 = [1, 4.4, 7.8, 11], F3 = [1.1, 5.2, 9.3], FC = [1.15, 4.55, 7.8], GABLES = {
  [DUNNE]: { gables: [['E', 542.35, 117.9, 9.75, 12.5, 17.95, [-3.1, 0, 3.1], F3, { cross: 1.5, end: true }], ['W', 505.5, 190.3, 12.9, 11.85, 19.95, [-3.1, 0, 3.1], F3.map((y) => y - 0.3), { cross: 1.5, end: true }], ['E', 521.3, 190.3, 12.9, 11.85, 19.95, [-3.1, 0, 3.1], F3.map((y) => y - 0.3), { cross: 1.5, end: true }], ['W', 505, 156.55, 12.6, 12, 18.4, [-3.1, 0, 3.1], F3.map((y) => y - 0.3), { cross: 1.5, end: true }]], ends: [['E', 542, 156.75, 12.5, 5.95], ['S', 93.6, 534.7, 6, 5], ['S', 147.4, 513.55, 12.3, 7.9], ['N', 200.1, 513.5, 11.6, 7.25], ['N', 167.3, 534.05, 12.2, 6.25]] },
  [FLAHERTY]: { gables: [['E', 543.2, 65.4, 11.8, 13.6, 19.8, [-3.9, 3.9], F4, { cross: 1.6, end: true, bay: true }], ['E', 544.2, 31.2, 11.4, 13.6, 20, [-3.5, 0, 3.5], F4, { cross: 1.6, end: true }], ['W', 527.3, 65.4, 11.8, 13.6, 19.8, [-3.5, 0, 3.5], F4, { cross: 1.6, end: true }], ['W', 507.6, 31.1, 12.2, 11.6, 18, [-3.6, 0, 3.6], F4.slice(0, 3), { cross: 1.5, end: true }], ['W', 509, -7.95, 10.5, 11.4, 17.5, [-3.2, 0, 3.2], F4.slice(0, 3), { cross: 1.5, end: true }], ['E', 525.4, -7.95, 10.5, 11.4, 17.5, [-3.2, 0, 3.2], F4.slice(0, 3), { cross: 1.5, end: true }]], ends: [['N', 75, 535.65, 13.4, 6.4], ['S', 22.5, 535.65, 13.4, 6.4], ['N', 41.2, 516.9, 11, 6.9]] },
  [CAVANAUGH]: { gables: [['E', 172.2, -54.9, 8, 10.2, 14.6, [[-2.7, 0.85, 1], [0, 1.75, 2], [2.7, 0.85, 1]], FC, { end: true, slit: [1.7, 1.5, 2], gems: [1.95, 0.95] }], ['E', 171.2, -8.9, 8.2, 10.2, 14.5, [[-2.75, 0.85, 1], [0, 1.75, 2], [2.75, 0.85, 1]], FC, { end: true, slit: [1.7, 1.5, 2], gems: [1.95, 0.95] }], ['W', 116.4, -27.6, 7.4, 10.1, 14.1, [[-2.45, 0.85, 1], [0, 1.75, 2], [2.45, 0.85, 1]], FC, { end: true, slit: [1.5, 1.4, 2], gems: [1.75, 0.8] }]], ends: [] },
  [BAUMER]: { gables: [['S', -653.7, -218.25, 13.9, 13.5, 20.5, [[-4.4, 1.7, 2], [4.4, 1.7, 2]], [[1.1, 2.5], [5.6, 1.8], [9.5, 2.7]], { cross: 2, end: true }]], ends: [['S', -665.9, -188.7, 13.5, 6.7], ['N', -601.8, -218.3, 13.5, 7], ['W', -240.5, -644.6, 10.2, 5.7], ['E', -179.7, -625.7, 13.5, 6.8]] },
  [JOHNSON]: { gables: [['S', 204.2, 566.2, 11.4, 13.5, 19.2, [-3.6, 0, 3.6], [11.1], { cross: 0, end: true, more: [[-3.6, 7.8]] }], ['W', 600.5, 172.4, 12.2, 13.5, 19.6, [-4.2, 4.2], F4.slice(0, 3), { cross: 2, end: true }]], ends: [['E', 623.4, 172.4, 13.5, 6.1], ['N', 226, 608.3, 11, 6.1]] },
};
// four halls of one plan: two wings, set off against each other, with a glass link between them and a bay of eight sides at the north-east corner of the eastern one

const HALLS = {
  // the crenellated tower between two turrets, tall arched windows over a pointed doorway; the eight-sided block at the west end; the greenhouse
  [JORDAN](P, gbs, tint) {
    // the tower rises behind a porch 8 m high; its roof lies 2.6 m below the battlements
    prism(P, gbs, [[594, -322], [602.5, -322], [602.5, -317.8], [594, -317.8]], -1.5, 8.3, { tint, skip: [2], cap: 0.3, wins: (i, L) => (i ? [] : [{ a: L / 2 - 2.1, b: L / 2 + 2.1, y0: -1.5, y1: 3.4, r: 3.1, pt: true }]) });
    prism(P, gbs, [[594, -317.9], [602.5, -317.9], [602.5, -311.6], [594, -311.6]], -1.5, 22.4, { tint, merlon: true, courses: [9.3, 19.6], wins: (i, L) => (i ? i === 2 ? [] : [win(1.6, 1.1, 15.2, 17.4)] : [-1.35, 1.35].map((s) => win(L / 2 + s, 1.8, 10.3, 16.4, { r: 0.95, n: 2, ny: [12.2, 12.6, 14.6] }))), roof: false });
    const F = face(P, 594, -322, 602.5, -322); portal(F, gbs, F.L / 2, 4.2, 0, { spring: 3.4, rise: 3.1, deep: 1.1, ring: 0.75 }); for (const u of [594, 602.5]) turret(P, gbs, u, -317.9, 0.95, -1.5, 25, tint);
    // the round hall at the north end under a low cone; its windows are assumed
    { const n = 16, c = [598.2, -211.8], at = (i, r) => { const a = (i + 0.5) * Math.PI * 2 / n; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; }; prism(P, gbs, Array.from({ length: n }, (_, i) => at(i, 9.9)), -1.5, 8.9, { tint, cap: 0, roof: false, wins: (i, L) => (i % 2 || i === 11 || i === 12 ? [] : [win(L / 2, 1.6, 1.4, 5.4, { n: 2, ny: [3.8] })]) }); for (let i = 0; i < n; i++) gbs.roofs.slate.tri(W(P(...at(i, 10.3)), 8.8), W(P(...at(i + 1, 10.3)), 8.8), W(P(...c), 13.8), [i * 0.9, 0], [i * 0.9 + 0.9, 0], [i * 0.9 + 0.45, 2.5], [0.95, 0.96, 0.98]); }
    prism(P, gbs, [[563.5, -308], [563.5, -315.8], [566.2, -318.8], [570.6, -318.8], [573.4, -315.8], [573.4, -308]], -1.5, 14.6, { tint, merlon: true, courses: [9.2], wins: (i, L) => (i > 3 ? [] : [...(i === 0 ? [-1.95, 1.95] : [0]).flatMap((s) => [win(L / 2 + s, 2.6, 0.9, 5, { r: 2.2, pt: true, n: 4, ny: [2.3, 3.7], w: 0.07, t: 0.08, ring: 0.32 }), win(L / 2 + s, 1.1, 10.4, 12.6)])]) });
    const E = face(P, 621.3, -317.4, 635.5, -317.4); gable(E, gbs, 0, E.L, -0.4, 0.22, -1.5, 13.5, 20.9, jordanGable(E.L), tint, {}); jordanHead(E, gbs); jordan(P, gbs, tint); for (const u of [575.8, 579.9, 614.6, 618.2]) gabledDormer(P, gbs, u);
    const g = gbs.glass || gbs.units, w = [0.055, 0.1, 0.088]; for (const q of [[621, -317.2, 621, -325.4], [621, -325.4, 634.6, -325.4], [634.6, -325.4, 634.6, -317.2]]) { const G = face(P, ...q); G.flat(g, 0, G.L, 0.7, 3.6, 0, [1.5, 1.7, 1.7]); G.box(gbs.trim, 0, G.L, -0.1, 0.1, -1, 0.7, LIME); G.box(gbs.trim, 0, G.L, -0.1, 0.12, 3.5, 3.7, w); G.box(gbs.trim, 0, G.L, 0, 0.05, 2.6, 2.68, w); const n = Math.round(G.L / 1.3); for (let i = 0; i <= n; i++) G.box(gbs.trim, i * G.L / n - 0.05, i * G.L / n + 0.05, 0, 0.07, 0.7, 3.6, w); }
    { const m = -321.3, y = 6, a = [[621, -325.4], [634.6, -325.4]], c = [[634.6, -317.2], [621, -317.2]]; for (const e of [a, c]) { const q = [W(P(...e[0]), 3.7), W(P(...e[1]), 3.7), W(P(e[1][0], m), y), W(P(e[0][0], m), y)]; g.quad(...q, ...U, [1.5, 1.7, 1.7]); for (let i = 0; i <= 10; i++) { const l = (p, r, t) => p.map((x, j) => x + (r[j] - x) * t + (j === 1 ? 0.04 : 0)), t = i / 10 * 0.99; gbs.trim.quad(l(q[0], q[1], t), l(q[0], q[1], t + 0.008), l(q[3], q[2], t + 0.008), l(q[3], q[2], t), ...U, w); } } for (const [u, s] of [[621, 1], [634.6, -1]]) { const t = [W(P(u, -317.2), 3.7), W(P(u, -325.4), 3.7), W(P(u, m), y)]; g.tri(...(s > 0 ? t : [t[1], t[0], t[2]]), ...U.slice(0, 3), [1.5, 1.7, 1.7]); } }
  },
  // the crenellated entrance tower: pointed doorway, a tall mullioned window over it; a coped gable with a stone oriel at the other end
  [STINSON](P, gbs, tint) {
    const pts = [[111.2, -613.6], [125.4, -613.6], [125.4, -602.9], [111.2, -602.9]];
    prism(P, gbs, pts, -1.5, 21.3, { tint, merlon: true, courses: [16.9], roof: false, wins: (i, L) => (i === 1 ? [win(L / 2, 4.2, 9.2, 15.2, { n: 3, ny: [11.1, 13.2], ring: 0.5 }), { a: L / 2 - 1.9, b: L / 2 + 1.9, y0: -1.5, y1: 3.3, r: 2.9, pt: true }] : i === 2 ? [2.6, 7.1, 11.6].flatMap((s) => [1.2, 5.4, 9.6, 13.4].map((y) => win(s, 1.7, y, y + 2, { ny: [y + 1.3] }))) : i === 3 ? [] : [win(L - 3, 1.5, 15.6, 16.7, { ring: 0.12 })]) });
    const F = face(P, 125.4, -613.6, 125.4, -602.9), m = F.L / 2; portal(F, gbs, m, 3.8, 0, { spring: 3.3, rise: 2.9, deep: 1.4, ring: 0.6 }); stinsonTower(F, gbs, m); stinson(P, gbs, tint); for (const s of [-1, 1]) { for (const y of [2.0, 5.6]) pane(F, gbs, m + s * 4.5, 0.8, y, y + 1.9, 0); }
    const E = face(P, 125.5, -653.8, 125.5, -644.4), c = E.L / 2; gable(E, gbs, 0, E.L, -0.4, 0.22, -1.5, 14.2, 21.1, [], tint, { slit: [1.4, 1.9, 2] });
    prism(P, gbs, [[125.7, -652], [126.7, -650.9], [126.7, -647.3], [125.7, -646.2]], 3.2, 11.6, { stone: LIME, roof: false, skip: [3], courses: [7.1], wins: (i, L) => (i === 1 ? [4, 8.1].map((y) => win(L / 2, 2.9, y, y + 2.7, { n: 3, ny: [y + 1.8], ring: 0 })) : [4, 8.1].map((y) => win(L / 2, 0.8, y, y + 2.7, { n: 1, ny: [y + 1.8], ring: 0 }))) });
    for (const s of [-1, 1]) for (const y of [4.2, 8.3]) pane(E, gbs, c + s * 3.9, 0.7, y, y + 1.9, 0.22); E.box(gbs.trim, c - 2.2, c + 2.2, 0.2, 0.9, 11.6, 11.9, LIME);
  },
  // the great pointed arch under its gable, between an eight-sided brick tower and a square stone one; pale courses in the long slate roof
  [DPAC](P, gbs, tint) {
    const F = face(P, 205.4, -887.2, 106.2, -887.2), S = (u) => 205.4 - u, m = S(155.1), T = gbs.trim, G = gbs.glass || gbs.units, h = { a: m - 2.9, b: m + 2.9, y0: -1.5, y1: 6.3, r: 4.6, pt: true };
    gable(F, gbs, m - 4.9, m + 4.9, -1, 0.7, -1.5, 15.6, 22.8, [h], tint, { slit: [1.5, 4.2, 2], back: 5.2 }); band(F, T, h, 0.78, 0, 1.55, LIME, 16); band(F, T, h, 0.9, 1.3, 1.6, LIME, 16); band(F, T, h, 0.86, 0.5, 0.72, LIME_D, 16); for (const s of [-1, 1]) F.box(T, m + s * 3.68 - 0.78, m + s * 3.68 + 0.78, 0.6, 0.78, -1.5, 6.3, LIME, false, false);
    { const i = -1.4; greatArch(F, gbs, h, 0.7, { deep: 2.1, ring: 0, sill: 5.4, n: 5, ny: [6.9, 8.5], doors: [[m - 1.65, 2.2], [m + 1.65, 2.2]], oak: [0.42, 0.16, 0.05], inset: 0.3, trace: false }); F.box(T, h.a, h.b, i, i + 0.25, 3.35, 5.4, LIME); F.box(T, h.a, h.b, i, i + 0.14, 2.42, 2.56, LIME_D); for (const k of [-0.5, 0, 0.5]) F.box(T, m + k - 0.06, m + k + 0.06, i, i + 0.14, 0, 3.35, LIME); // two pairs of doors, lights over them, a field of stone, then the great window of five lights
      // the long wall: two storeys of wide windows of two and three lights, a stone course under the upper ones and a foot of stone
      const pair = (u, w, y0, y1, n = 2) => win(S(u), w, y0, y1, { n, ny: [y1 - 0.75], ring: 0.24 }), up = [5.75, 8.2], lo = [1.25, 3.7];
      for (const [u1, u0, ws] of [[202, 160, [169, 172.75, 176.5, 180.25, 184, 187.75, 191.5, 195.25, 199].flatMap((u, k) => [pair(u, 2.5, ...up), pair(u, k % 2 ? 1.5 : 2.5, ...lo)])], [150.2, 132.8, [pair(144.2, 3.5, 5, 8.4, 3), pair(137.2, 2.6, ...up), pair(144.2, 4.2, ...lo, 3), pair(137.2, 1.5, ...lo)]], [127, 114.9, [124.2, 118.6].flatMap((u) => [pair(u, 2.6, ...up), pair(u, 1.5, ...lo)])]]) {
        front(F, gbs, tint, S(u1), S(u0), -1.5, 12.5, ws, { foot: false }); F.box(T, S(u1), S(u0), 0, 0.1, -1.5, 1.0, LIME); F.box(T, S(u1), S(u0), 0, 0.09, 4.62, 4.86, LIME); } }
    prism(P, gbs, octagon(163.2, -887.3, 3.3), -1.5, 14.6, { tint, cap: 0.9, courses: [2.6, 10.8], wins: (i, L) => (i < 1 || i > 5 ? [] : [win(L / 2, 1.15, 3.4, 8.8, { n: 2, ny: [5.2, 7], ring: 0.18 }), win(L / 2, 0.6, 11.9, 13.7, { n: 1, ring: 0.12 })]) });
    for (let j = 0; j < 4; j++) prism(P, gbs, octagon(148, -886.9, 1.15 + j * 0.28), 2.9 + j * 0.25, 3.18 + j * 0.25, { stone: j % 2 ? LIME_D : LIME, tint, cap: 0 }); prism(P, gbs, octagon(148, -886.9, 2.15), 3.9, 16.4, { stone: LIME, tint, cap: 0.6, courses: [8.2, 13.9], wins: (i, L) => (i % 2 ? [] : [win(L / 2, 0.6, 10.6, 13.2, { n: 1, ring: 0 }), win(L / 2, 0.6, 4.9, 7, { n: 1, ring: 0 })]) }); // the stair turret of stone hangs on a corbel
    const r = S(129.9); gable(F, gbs, r - 2.9, r + 2.9, -0.5, 0.25, -1.5, 12.4, 18.6, [win(r, 3, 6.4, 9.4, { n: 3, ny: [8.4] }), win(r, 3, 1.4, 4, { n: 3 })], tint, { slit: [0.8, 2.6, 1], back: 4.6 });
    for (let i = 0; i < 54; i++) for (const [a, d] of [[4, m - 5.4], [m + 5.4, F.L - 9.2]]) { // nine broad bands of green slate between purple ones, three courses to a band, every piece a little different
      const q = (s, f, o = 0) => F.P(s, 0.12 + o - 4.82 * f, 12.58 + o + 7.96 * f), f = i / 54, g = (i + 1) / 54, n = Math.round(Math.abs(d - a) / 7), G = Math.floor(i / 3) % 2; for (let k = 0; k < n; k++) { const e = (i % 2 ? 0.5 : 0), s0 = a + (d - a) * Math.max(0, k - e) / n, s1 = a + (d - a) * (k === n - 1 ? 1 : (k + 1 - e) / n), c = 0.86 + 0.28 * ((k * 0.618 + i * 0.382 + (k * i) * 0.17) % 1); T.quad(q(s0, f, 0.03), q(s1, f, 0.03), q(s1, g), q(s0, g), ...U, (G ? [0.175, 0.225, 0.2] : [0.125, 0.098, 0.12]).map((v) => v * c)); } }
    // the ends of the two bars and of the south wing are round, under half cones of slate; rooms in the two corners of the south side are round too
    for (const [u, v, r, a0, e, rise] of [[114.9, -892.35, 5.15, 90, 12.5, 7.96], [202, -892.35, 5.15, -90, 12.5, 7.96], [115.2, -929.8, 9.7, 90, 12.5, 16.6], [166.23, -961.6, 6.4, 180, 13.6, 11]]) {
      const n = r > 9 ? 12 : 8, at = (i, q = r) => { const a = (a0 + i * 180 / n) * Math.PI / 180; return [u + Math.cos(a) * q, v + Math.sin(a) * q]; }, l = Array.from({ length: n + 1 }, (_, i) => at(i)), k = rise / r, w = Math.hypot(r, rise) / 4.6;
      prism(P, gbs, l, -1.5, e, { tint, cap: 0, roof: false, skip: [n], wins: (i, L) => (i % 2 ? [] : [win(L / 2, 1.1, 1.2, 3.6, { n: 1, ring: 0.14 }), win(L / 2, 1.1, 6, 8.8, { n: 1, ring: 0.14 })]) });
      for (let i = 0; i < n; i++) { const p = at(i, r + 0.4), q = at(i + 1, r + 0.4), y = e - 0.4 * k; gbs.roofs.slate.tri(W(P(...p), y), W(P(...q), y), W(P(u, v), e + rise), [i * 0.4, 0], [i * 0.4 + 0.4, 0], [i * 0.4 + 0.2, w], [0.95, 0.96, 0.98]); const E = new Face(P(...p), P(...q)); E.box(T, 0, E.L, -0.12, 0.02, y - 0.16, y + 0.02, LIME_D); }
      { const m = (a0 + 90) * Math.PI / 180, d = [-Math.cos(m) * 0.6, -Math.sin(m) * 0.6], y = e - 0.4 * k + 0.03, top = e + rise + 0.03, on = (p, h) => W(P(p[0] + d[0], p[1] + d[1]), h), S = gbs.roofs.slate, c = [0.95, 0.96, 0.98]; // the cone laps over the end of the straight roof
        S.quad(on(at(0, r + 0.4), y), W(P(...at(0, r + 0.4)), y), W(P(u, v), top), on([u, v], top), [0, 0], [0.13, 0], [0.13, w], [0, w], c); S.quad(W(P(...at(n, r + 0.4)), y), on(at(n, r + 0.4), y), on([u, v], top), W(P(u, v), top), [0, 0], [0.13, 0], [0.13, w], [0, w], c); }
    }
    for (const [u, v, r, h] of [[199.35, -946.3, 3.9, 9.6], [147, -947.6, 3.1, 14.5]]) prism(P, gbs, Array.from({ length: 12 }, (_, i) => [u + Math.cos(i * Math.PI / 6) * r, v + Math.sin(i * Math.PI / 6) * r]), -1.5, h, { tint, cap: 0.7 });
  },
  // coped gables on the walk, the pointed stone doorway between them, a stone bay of two storeys
  [MCCOURTNEY](P, gbs, tint) {
    const g1 = face(P, 592.2, -25.3, 592.2, -35.4), g2 = face(P, 592.2, -44.7, 592.2, -55.7), e = face(P, 594.4, -35.4, 594.4, -44.7), n = face(P, 592.4, 38.4, 592.4, 28.7), rows = (F, xs, w = 1.6) => xs.flatMap((s) => [1.1, 5.4, 9.7].map((y) => win(F.L / 2 + s, w, y, y + 2.3, { ny: [y + 1.5] })));
    const AM = 5.5, upper = [1.65, 4.6, 7.6].map((s) => win(s, 1.8, 9.9, 12.6, { n: 2, ny: [11.8], ring: 0.2 })); // the arch stands to the right of the middle
    gable(g1, gbs, 0, g1.L, -0.4, 0.22, -1.5, 15.2, 21.7, rows(g1, [-2.7, 0, 2.7], 1.35), tint, { slit: [0.7, 2.4, 1] }); gable(g2, gbs, 0, g2.L, -0.4, 0.22, -1.5, 15.2, 21.5, [], tint, { cross: 1.4 }); gable(n, gbs, 0, n.L, -0.4, 0.22, -1.5, 14.3, 20.8, rows(n, [-2.6, 0, 2.6], 1.3), tint, { slit: [0.7, 2.2, 1] });
    block(e, gbs, 0, e.L, -0.5, 0.25, -1.5, 15.1, [{ a: AM - 1.7, b: AM + 1.7, y0: -1.5, y1: 3, r: 2.5, pt: true }, win(1.3, 0.7, 1.2, 3.2, { n: 1 }), win(1.3, 0.7, 5.2, 6.9, { n: 1 }), ...upper], { tint, cap: 0.25 }); mccourtneyPorch(e, gbs, upper); mccourtney(P, gbs, tint); wingEnd(P, gbs, tint); portal(e, gbs, AM, 3.4, 0.25, { spring: 3, rise: 2.5, deep: 1.6, ring: 0.7 }); e.box(gbs.trim, 0.1, e.L - 0.1, 0.2, 0.33, 7.4, 8.6, LIME);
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
  [KEENAN](P, gbs) { footing(P, gbs, KEENAN_BOXES.slice(0, 2)); },
  [STANFORD](P, gbs) { footing(P, gbs, STANFORD_BOXES.slice(0, 4)); const F = face(P, 157.2, 149.4, 176.9, 149.4); F.box(gbs.detail, F.L - 5.16, F.L - 5.04, 0, 0.12, 0.2, 11.2, [0.3, 0.17, 0.1]); }, // a copper rain pipe between the first two windows
  [PASQUERILLAS[1]](P, gbs, tint) { openings(P, gbs, tint, PASQUERILLAS[1]); },
  // the inner corner is glazed from the ground to the roof edge; under the wings the ground floor has wide openings with dark glass
  [PASQUERILLAS[0]](P, gbs, tint) {
    const T = gbs.trim, G = gbs.glass || gbs.units, FR = [0.05, 0.046, 0.043], glazed = (F, a, c, y0, y1, n, rows) => { F.flat(T, a, c, y0, y1, 0.1, FR, true); const w = (c - a) / n, h = (y1 - y0) / rows; for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) F.flat(G, a + i * w + 0.07, a + (i + 1) * w - 0.07, y0 + j * h + 0.07, y0 + (j + 1) * h - (j % 2 ? 0.55 : 0.07), 0.13, [1, 1, 1]); F.box(T, a - 0.12, a, 0, 0.2, y0, y1, FR); F.box(T, c, c + 0.12, 0, 0.2, y0, y1, FR); };
    const N = face(P, 475, 96, 459.4, 96), E = face(P, 475, 109, 475, 96); glazed(N, 0.05, 2.5, -0.5, 12.3, 2, 8); glazed(E, E.L - 2.5, E.L - 0.05, -0.5, 12.3, 2, 8);
    openings(P, gbs, tint, PASQUERILLAS[0]);
  },
  // the stone entrance bay on the long east front
  [DUNNE](P, gbs, tint) {
    const F = look(P, 'E', 539.6, 140.5, 5); block(F, gbs, 0.4, 4.6, -0.5, 0.7, -1.5, 14.6, [win(2.5, 2.9, 5.6, 7.9, { n: 3, ring: 0 }), win(2.5, 2.9, 9.7, 12.2, { n: 3, ring: 0 }), { a: 1.4, b: 3.6, y0: 0, y1: 3.5 }], { stone: LIME, cap: 0.25 }); F.flat(gbs.trim, 1.4, 3.6, 0, 3.5, 0.35, OAK); F.flat(gbs.glass || gbs.units, 1.65, 3.35, 1.6, 3.2, 0.36, [1, 1, 1]);
    const G = look(P, 'E', 539.6, 124, 2); G.box(gbs.trim, 0.2, 1.8, 0, 0.12, -1, 3.5, LIME); G.flat(gbs.trim, 0.4, 1.6, 0, 3.2, 0.13, OAK);
  },
  // the brick bay of three storeys in the northern gable
  [FLAHERTY](P, gbs, tint) { prism(P, gbs, [[543.4, 63], [544.8, 64.1], [544.8, 66.7], [543.4, 67.8]], -1.5, 10.4, { tint, roof: false, skip: [3], cap: 0.3, wins: (i, L) => F4.slice(0, 3).map((y) => win(L / 2, i === 1 ? 2 : 1, y, y + 2.2, { n: i === 1 ? 2 : 1, ny: [y + 1.4], ring: 0.12 })) }); const F = look(P, 'E', 543.2, 65.4, 5); lid(P, gbs, [[543.4, 63], [544.8, 64.1], [544.8, 66.7], [543.4, 67.8]], 10.7); pane(F, gbs, 2.5, 2.6, 11.4, 13.2, 0.3, 2); },
  // the stone porch with its pointed door, the stone window panel in the gable over it, two more in the court
  [BAUMER](P, gbs, tint) {
    const F = look(P, 'S', -653.7, -218.25, 13.9), m = F.L / 2; stoneBay(F, gbs, m, 3.6, 6, 13.3, [[6.3, 7.4], [10, 12.6]], 2, 0.3); baumerBay(P, gbs, tint); for (const s of [-1, 1]) for (const y of [7.8, 8.9]) F.box(gbs.trim, m + s * 0.75 - 0.6, m + s * 0.75 + 0.6, 0.45, 0.5, y, y + 0.85, LIME_D);
    block(F, gbs, m - 2.7, m + 2.7, 0, 2.8, -1.5, 5.6, [{ a: m - 1.05, b: m + 1.05, y0: -1.5, y1: 3.2, r: 1.3, pt: true }], { tint, cap: 0.35 }); portal(F, gbs, m, 2.1, 2.8, { y0: 1.2, spring: 3.2, rise: 1.3, deep: 0.5, ring: 0.45, oak: [0.42, 0.15, 0.035], head: 1.95 }); for (const s of [-1, 1]) F.box(gbs.trim, m + s * 2.5 - 0.35, m + s * 2.5 + 0.35, 2.7, 3.05, -1.5, 4.7, LIME); lid(P, gbs, [[-220.95, -656.5], [-215.55, -656.5], [-215.55, -653.7], [-220.95, -653.7]], 5.96);
    const C = look(P, 'S', -632.6, -203.5, 14); stoneBay(C, gbs, 7, 3.1, 0.6, 14.4, F4.map((y, i) => [y, y + (i ? 1.65 : 2.1)]), 3, 0.05); // one column of stone between single windows
  },
  // the chapel front with its blind stone arch before the great gable, bays on the west gable
  [JOHNSON](P, gbs, tint) {
    const F = look(P, 'S', 196.4, 564.7, 7.8), m = F.L / 2; gable(F, gbs, 0, F.L, -0.4, 0.2, -1.5, 5.2, 10.2, [], tint, { back: 0 });
    chapelFront(F, gbs, m); johnsonBays(P, gbs, tint, look);
  },
  // the arched stone porch in the corner of the court, a stone bay and a gable over it
  [DUNCAN](P, gbs, tint) {
    const F = look(P, 'N', -538.6, -369, 4.9), g = F.L / 2, m = g - 2, h = { a: m - 1.5, b: m + 1.5, y0: -1.5, y1: 2.3, r: 1.5 }; gable(F, gbs, 0, F.L, -1.7, 0.2, -1.5, 10.9, 13.8, [win(g, 1.3, 8.7, 10.2, { ny: [9.45], frame: STONE_FRAME })], tint, { slit: [0.42, 0.9, 1], back: 6, kneel: false });
    block(F, gbs, m - 2.7, m + 2.7, -1.7, 3, -1.5, 4.3, [h], { stone: LIME, cap: 0.3 }); band(F, gbs.trim, h, 3.05, 0, 0.45, shade(LIME, 1.05)); F.flat(gbs.trim, m - 2.4, m + 2.4, 0, 4, 0.25, shade(LIME_D, 0.5)); F.flat(gbs.trim, m - 1, m + 1, 0, 2.5, 0.28, OAK); F.flat(gbs.glass || gbs.units, m - 0.8, m + 0.8, 0.9, 2.3, 0.3, [1, 1, 1]); lid(P, gbs, [[-369.7, -540.3], [-364.3, -540.3], [-364.3, -535.6], [-369.7, -535.6]], 4.6);
    const bay = [[-366.9, -538.4], [-367.5, -537.2], [-370.5, -537.2], [-371.1, -538.4]]; prism(P, gbs, bay, 4.6, 7.9, { stone: LIME, roof: false, skip: [3], wins: (i, L) => [win(L / 2, i === 1 ? 3 : 0.8, 5.4, 7.2, { n: i === 1 ? 3 : 1, ring: 0 })] }); lid(P, gbs, bay, 8.12);
  },
  // gables with stone window panels on every front, small gables between them
  [JENKINS](P, gbs, tint) {
    // the bays, the piers with two stone caps at the corners, the courses and the dark net in the gables: the tour's two pictures (tour.nd.edu, Jenkins and Nanovic Halls); the north, south and east ends are drawn alike, which is a guess
    const three = [[1, 3.2], [5.2, 7.9], [9.6, 12.2]]; for (const [d, at, m, w, e, r] of JG) {
      const F = look(P, d, at, m, w), c = w / 2, T = gbs.trim; gable(F, gbs, 0, w, -0.5, 0.35, -1.5, e, e + r, [-1, 1].flatMap((s) => three.map(([y, z]) => win(c + s * (w / 2 - 1.5), 0.8, y + 0.2, z - 0.4, { n: 1, ring: 0.16, lite: 1, slim: 1, ny: [y + (z - y) * 0.66] }))), tint, { slit: [2.2, 1.5, 3], back: r > 4 && at < -100 ? 0 : 3 });
      diaper(F, gbs, 0, w, e, e + r, 0.375, tint, { step: 1.5, from: e + 0.25 }); oriel(F, gbs, c, 5, 4.55, 12.9, three.slice(1), 4, 0.35); pane(F, gbs, c, 3.6, 1.1, 3.1, 0.35, 4); F.flat(T, c - 1.8, c + 1.8, 2.36, 2.48, 0.41, STONE_FRAME);
      for (const s of [0.4, w - 0.4]) pier(F, gbs, s, 0.8, [[0.5, 7.9], [0.26, Math.min(e - 1.1, 13.2)]], tint, 0.35);
      for (const [p, q] of [[0.8, c - 2.6], [c + 2.6, w - 0.8]]) F.box(T, p, q, 0.35, 0.43, 4.2, 4.4, LIME); F.box(T, 0.3, w - 0.3, 0.35, 0.42, e - 0.1, e + 0.12, LIME);
      if (e > 17 && w > 11.1) for (const k of [-1, 1]) { const q = (s, y) => F.P(c + k * s, 0.42, y), v = [q(c - 1.3, e - 0.9), q(0, e + r - 1.75), q(0, e + r - 1.4), q(c - 1.3, e - 0.55)]; T.quad(...(k < 0 ? v : [v[1], v[0], v[3], v[2]]), ...U, LIME); } // a second, lower gable laid before the high one
    }
    for (const [d, at, m] of [['N', -765.9, 78.9], ['N', -765.9, 85.2], ['N', -765.9, 91.5], ['W', 61, -782], ['W', 61, -791.5]]) { const F = look(P, d, at, m, 5.6); gable(F, gbs, 0, 5.6, -0.4, 0.25, -1.5, 12.2, 16.4, [1.1, 5.2, 9.3].map((y) => win(2.8, 2.9, y, y + 2.2, { n: 4, ring: 0.16, lite: 1, slim: 1, ny: [y + 1.5] })), tint, { back: 4, kneel: false }); }
    for (const [d, at, m] of [['N', -765.6, 82.05], ['W', 60.75, -786.8]]) { const F = look(P, d, at, m, 3), h = 3; block(F, gbs, 0, h, -0.4, 0.8, -1.5, 3.9, [{ a: 0.45, b: 2.55, y0: -1.5, y1: 2.1, r: 0.8, pt: true }], { stone: LIME, cap: 0.15 }); portal(F, gbs, 1.5, 2.1, 0.8, { spring: 2.1, rise: 0.8, deep: 0.45, ring: 0.2, oak: [0.42, 0.17, 0.04], head: 2.05, bead: false }); }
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
const OAK = [0.40, 0.145, 0.04], JG = [['N', -763.9, 68.1, 14.2, 13.8, 5.9], ['N', -763.9, 100.9, 11.2, 13.8, 5.9], ['W', 57.3, -802.6, 11.2, 17.5, 6], ['W', 57.3, -771.3, 11, 13.8, 5.1], ['W', 64.2, -834.5, 13.1, 16.2, 7.5], ['S', -841, 83.3, 11.3, 17.5, 5.2], ['S', -841, 115.2, 9.6, 17.5, 5.4], ['E', 123.2, -833.45, 11, 16.2, 7.2]];
// a flat stone cover
const lid = (P, gbs, pts, y) => { const q = pts.map((p) => W(P(...p), y)); gbs.trim.quad(q[0], q[1], q[2], q[3], ...U, LIME); };
// Pasquerilla East: small windows by twos between the piers, four storeys; none on the ground floor beside the dark openings of the inner corner, none where the corner is glazed
const LOW = { [PASQUERILLAS[0]]: [[475, 96, 459.4, 96, [[4.2, 8.6], [10.2, 14.6]], 475], [475, 109, 475, 96, [[1.6, 8.8]], 475]], // [the wall, from, to; its openings; where the glazed corner stands]
  [PASQUERILLAS[1]]: [[374, 82.9, 358.6, 82.9, [[1.2, 6.2], [8.2, 13.2]]], [383.6, 84.4, 374, 84.4, [[1.6, 7.7]]], [358.6, 82.9, 358.6, 103, [[1.2, 3.5], [4.7, 7], [8.2, 10.5]]]] };
const pasquerilla = (b) => { const uv = turn(-b.ax); return ([x0, y0, x1, y1, z0, z1]) => {
  const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / 4.4)), B = L / n, p = uv(x0, y0), q = uv(x1, y1), win = []; if (L < 2) return { win };
  const low = z0 <= 0 && LOW[b.id].find((l) => Math.abs(p[0] - l[0]) + Math.abs(p[1] - l[1]) + Math.abs(q[0] - l[2]) + Math.abs(q[1] - l[3]) < 0.3);
  for (let i = 0; i < n; i++) for (const f of L < 3.4 ? [0.5] : [0.26, 0.74]) { const s = B * (i + f), u = p[0] + (q[0] - p[0]) * s / L, v = p[1] + (q[1] - p[1]) * s / L; if (low?.[5] && Math.abs(u - 475) + Math.abs(v - 96) < 3.4) continue;
    [0.85, 3.85, 6.95, 10.05].forEach((y, j) => { if ((j || !low) && y > z0 + 0.3 && y + 1.5 < z1 - 0.3) win.push([s, y, 1.25, 1.5, 12]); }); }
  return { win, holes: low ? low[4].map(([a, c]) => [a, 0.3, c, 2.45]) : [] };
}; };
// dark glass in metal frames, set back half a metre behind the brick, as the halls' pages show it (tour.nd.edu); the depth is a guess
const openings = (P, gbs, tint, id) => { for (const [u0, v0, u1, v1, l] of LOW[id]) { const F = face(P, u0, v0, u1, v1); for (const [a, c] of l) { const n = Math.max(2, Math.round((c - a) / 1.45)); F.fill(gbs, { a, b: c, y0: 0.3, y1: 2.45 }, 0, { z: 0.5, gb: gbs.plain, rev: tint, frame: [0.05, 0.046, 0.043], t: 0.08, w: 0.07, nx: Array.from({ length: n - 1 }, (_, i) => (i + 1) / n), ny: [1.85], sill: LIME_D }); } } };
const BAY7 = 4.4; // width of a bay of this window type (BAY in src/world.js): the slots stand on the piers between windows
// Pasquerilla East and West: slots of dark glass and metal the full height of the walls
function slots(P, gbs, b) { const T = gbs.trim, G = gbs.glass || gbs.units, FR = [0.05, 0.046, 0.043]; for (const w of b.w) { const L = Math.hypot(w[2] - w[0], w[3] - w[1]); if (w[4] > 0 || L < 8.5 || w[5] < 11) continue; const F = new Face([w[0], w[1]], [w[2], w[3]]), B = L / Math.max(1, Math.round(L / BAY7)), n = Math.round(L / B); for (let i = 1; i < n; i += i === 1 && n > 4 ? n - 2 : 3) { const s = B * i; F.box(T, s - 0.5, s + 0.5, 0, 0.12, 2.9, w[5] - 0.6, FR); for (let j = 0; j < 3; j++) { const y = 3.7 + j * 3.1; if (y + 1.7 < w[5] - 0.8) F.flat(G, s - 0.38, s + 0.38, y, y + 1.7, 0.13, [1, 1, 1]); } } } }
// Cavanaugh's gables: a stone diamond on either side of the attic window, long stones let into the corners
function stones(F, T, w, e, [s, y]) {
  F.box(T, -0.03, w + 0.03, 0.2, 0.36, -1.4, 0.85, LIME);
  for (const k of [-1, 1]) { const m = w / 2 + k * s, r = 0.34, o = 0.335; T.quad(F.P(m, o, e + y - r), F.P(m + r * 0.8, o, e + y), F.P(m, o, e + y + r), F.P(m - r * 0.8, o, e + y), [0, 0], [1, 0], [1, 1], [0, 1], LIME);
    for (const h of [4, 7.2, 9.6]) F.box(T, ...(k < 0 ? [-0.03, 0.85] : [w - 0.85, w + 0.03]), 0.2, 0.335, h, h + 0.3, LIME); }
}
// Cavanaugh's walls: one, two or three lights in one frame of stone with a sill, over a stone base, in the order the older model of the hall had them
const LIGHT = 0.8, POST = 0.13, ROWS = [[1.15, 2.2], [4.55, 1.7], [7.8, 1.7]];
function framed(b) {
  const uv = turn(-b.ax), list = ([x0, y0, x1, y1, z0, z1]) => { // [middle, lights, sill, height]
    const L = Math.hypot(x1 - x0, y1 - y0), n = Math.floor((L - 0.6) / 2.75), p = uv(x0, y0), q = uv(x1, y1), out = []; if (n < 1) return out;
    for (let i = 0; i < n; i++) { const s = L / 2 + (i - (n - 1) / 2) * Math.min(3.1, (L - 0.4) / n), u = p[0] + (q[0] - p[0]) * s / L, door = Math.abs(p[1] + 58.9) < 0.3 && Math.abs(q[1] + 58.9) < 0.3 && Math.abs(u - 168.9) < 2.4;
      ROWS.forEach(([y, h], r) => { if (y < z0 + 0.35 || y + h > z1 - 0.2 || door && !r) return; const two = i % 4 === 2 || i === n - 1 && n > 2; out.push([s, two ? (r || i < n - 1 ? 2 : 3 * LIGHT + 2 * POST < L / n - 0.5 ? 3 : 2) : 1, y, h]); }); }
    return out;
  };
  b.plan = (w) => ({ win: list(w).flatMap(([s, n, y, h]) => Array.from({ length: n }, (_, i) => [s + (i - (n - 1) / 2) * (LIGHT + POST), y, LIGHT, h])), belt: w[4] <= 0 ? [-1.4, 0.85] : null });
  b.pipes = ([x, y]) => !b.w.every((w) => { const F = new Face([w[0], w[1]], [w[2], w[3]]), s = (x - w[0]) * F.d[0] + (y - w[1]) * F.d[1], o = (x - w[0]) * F.n[0] + (y - w[1]) * F.n[1]; return Math.abs(o) > 0.6 || s < 0 || s > F.L || list(w).every(([m, n]) => Math.abs(s - m) > n * 0.47 + 0.4); }); // no leader across a window
  b.framed = ({ trim: T }) => { for (const w of b.w) { const F = new Face([w[0], w[1]], [w[2], w[3]]); for (const [s, n, y, h] of list(w)) { const a = s - (n * LIGHT + (n - 1) * POST) / 2, c = 2 * s - a, r = 0.2;
    F.flat(T, a - r, a, y, y + h, 0.035, LIME); F.flat(T, c, c + r, y, y + h, 0.035, LIME); F.box(T, a - r, c + r, 0, 0.05, y + h, y + h + r, LIME); F.box(T, a - r - 0.05, c + r + 0.05, 0, 0.1, y - 0.18, y, LIME); for (let i = 1; i < n; i++) { const m = a + i * (LIGHT + POST) - POST / 2; F.flat(T, m - POST / 2, m + POST / 2, y, y + h, 0.02, LIME_D); } } } };
}
function gables(P, gbs, tint, { gables: g, ends }, id) { const banded = NEW.includes(id);
  for (const [d, at, m, w, e, pk, cols, rows, o] of g) { const F = look(P, d, at, m, w); gable(F, gbs, 0, w, -0.4, 0.3, -1.5, e, pk, cols.flatMap((c) => (c.length ? rows.map((r, i) => (r.length ? r : [r, i ? 1.7 : 2.2])).map(([y, t]) => win(w / 2 + c[0], c[1], y, y + t, { n: c[2], ny: [0.34, 0.67].map((f) => y + f * t), ring: 0.2, frame: [0.05, 0.048, 0.044], w: 0.06 })) : [c].flatMap((s) => rows.map((y) => win(w / 2 + s, 1.35, y, y + 2, { ny: [y + 1.25], ring: 0.14, frame: [0.05, 0.048, 0.044], w: 0.06 }))))).concat((o.more || []).map(([c, y]) => win(w / 2 + c, 1.35, y, y + 1.7, { n: 2, ny: [y + 1.1], ring: 0.14, frame: [0.05, 0.048, 0.044], w: 0.06 }))), tint, { cross: banded ? 0 : o.cross, slit: o.slit, back: o.end ? 0 : 7 }); if (banded && o.cross) crossBand(F, gbs, w / 2, w / 2, e, pk - e, 0.3); if (o.gems) stones(F, gbs.trim, w, e, o.gems); }
  for (const [d, at, m, e, r] of ends) if (banded) crossBand(look(P, d, at, m, 2), gbs, 1, r, e, r, 0); else cross(look(P, d, at, m, 2), gbs, 1, e + r * 0.42, 1.5, 0);
}

const arcPairs = (h) => { const c = arc(h, 16); return c.slice(0, -1).map((p, i) => [p, c[i + 1]]); };

// What of these fronts a walker must not pass through, beyond the boxes of the wings. box: u0, u1, v0, v1 in the building's own frame; porch: a block on a face with an opening of half width h, d deep
export const box = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
export const porch = (u0, u1, v0, v1, side, m, h, d) => { // side: where the opening looks
  const x = side === 'E' || side === 'W', hi = side === 'E' || side === 'N', a = x ? [u0, u1] : [v0, v1], c = x ? [v0, v1] : [u0, u1], k = hi ? a[1] - d : a[0] + d, q = (p, r) => (x ? box(p[0], p[1], r[0], r[1]) : box(r[0], r[1], p[0], p[1]));
  return [q(hi ? [a[0], k] : [k, a[1]], c), ...[[c[0], m - h], [m + h, c[1]]].map((r) => q(hi ? [k, a[1]] : [a[0], k], r))];
};
const SOLID = {
  [BAUMER]: [BAYS[BAUMER], ...porch(-220.95, -215.55, -656.5, -653.7, 'S', -218.25, 1.05, 0.5)], [DUNCAN]: porch(-370.1, -364.7, -538.6, -535.6, 'N', -367.4, 1.5, 2.8), [STINSON]: porch(111.2, 125.4, -613.6, -602.9, 'E', -608.25, 1.9, 1.4),
  [MENDOZA]: [...porch(184.2, 189.5, -678.5, -667.1, 'E', -675.2, 2.5, 1.8), box(189, 190.8, -678, -672.5), octagon(214.9, -681, 5.7)], [COMPTON]: porch(628.2, 653.8, -989, -977.1, 'N', 641.4, 2.8, 0.8), [DUNNE]: [...porch(539, 540.3, 138.4, 142.6, 'E', 140.5, 1.1, 0.35), box(542, 542.8, 113, 122.8)],
  [DPAC]: [octagon(163.2, -887.3, 3.3), box(150.2, 151.7, -887.3, -886.45), box(158.5, 160, -887.3, -886.45), octagon(114.9, -892.35, 5.2), octagon(202, -892.35, 5.2), octagon(115.2, -929.8, 9.9), octagon(166.23, -961.6, 6.5), octagon(199.35, -946.3, 4), octagon(147, -947.6, 3.2)], [MCCOURTNEY]: [[[592.4, -47], [590.6, -48.3], [590.6, -52.1], [592.4, -53.4]]], [FLAHERTY]: [[[543.2, 63], [544.8, 64.1], [544.8, 66.7], [543.2, 67.8]]], [JOHNSON]: [BAYS[JOHNSON], BAYS.south, box(601.2, 602.4, 209, 209.9)],
  [JORDAN]: [[[563.5, -308], [563.5, -315.8], [566.2, -318.8], [570.6, -318.8], [573.4, -315.8], [573.4, -308]], box(621, 634.6, -325.4, -317), octagon(598.2, -211.8, 9.9), octagon(594, -317.9, 1), octagon(602.5, -317.9, 1)],
  [JENKINS]: [...porch(80.55, 83.55, -766, -764.8, 'N', 82.05, 1.05, 0.45), ...porch(59.95, 61, -788.3, -785.3, 'W', -786.8, 1.05, 0.45)],
};
export function hallSolids(b) {
  const P = turn(b.ax), l = SOLID[b.id] || (LINKS[b.id] && [octagon(...LINKS[b.id].bay, 2.3), box(LINKS[b.id].link[0], LINKS[b.id].link[1], LINKS[b.id].link[2] - 0.6, LINKS[b.id].link[2] + 0.25)]); if (!l) return null; if (b.id === JENKINS && l.length < 7) for (const [d, at, m, w] of JG) { const e = d === 'N' || d === 'E' ? 0.35 : -0.35, r = [at, at + e].sort((x, y) => x - y); l.push(d === 'N' || d === 'S' ? box(m - w / 2, m + w / 2, ...r) : box(...r, m - w / 2, m + w / 2)); const y = [at, at + e * 2.43].sort((a2, b2) => a2 - b2); for (const g of [-1, 1]) { const c = m + g * (w / 2 - 0.4); l.push(d === 'N' || d === 'S' ? box(c - 0.4, c + 0.4, ...y) : box(...y, c - 0.4, c + 0.4)); } }
  return l.map((o) => o.map((q) => P(...q)));
}

export function drawHall(b, gbs, tint) { const P = turn(b.ax); HALLS[b.id]?.(P, gbs, tint); b.framed?.(gbs, tint); if (GABLES[b.id]) gables(P, gbs, tint, GABLES[b.id], b.id); if (LINKS[b.id]) links(P, gbs, tint, LINKS[b.id]); if (PASQUERILLAS.includes(b.id)) slots(P, gbs, b); }
