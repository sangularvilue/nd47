// Corby Hall and the low wing that joins it to the Basilica: dimensions, the ground round them, what may be walked on.
// Plan frame: x along the front (east), y into the site (north), metres, turned 2.4 degrees against the survey; heights count from the first floor.
//
// Where the numbers come from. The outline is OpenStreetMap's and shows the hall of 2020. The lidar in campus.json was flown in 2017, over the
// OLD Corby Hall, so its eaves, ridges and wings are not used: heights are read off two photographs (south front, west side), scaled by the outline.
// The connecting wing stood in 2017 and still does: its heights are the lidar's.
import { TER } from '../../terrain.js';

export const ID = 16138828, LINK = 16141135;
const O = [-114.17, -65.74], TH = 0.0412, C = Math.cos(TH), S = Math.sin(TH);
export const toSite = (x, y) => [O[0] + x * C - y * S, O[1] + x * S + y * C];
export const toHall = (X, Y) => { const a = X - O[0], b = Y - O[1]; return [a * C + b * S, -a * S + b * C]; };
export const dirSite = (x, y) => [x * C - y * S, x * S + y * C];

export const ZERO = 0.3;                                   // first floor over the campus datum
export const F = [0, 4.4, 8.0], B = -4.2, E = 12.0;        // floors, garage level, eaves
export const PORCH = { x0: -8.1, x1: 4.62, y0: -4.05, y1: -1.0, mid: -1.74 };
// Outer walls, counter-clockwise: tower, front, east wing, back with the chapel, west wing with its gabled bay
export const RING = [[-33, -1.15], [-27.6, -1.15], [-27.6, -1], [-14.5, -1], [-14.5, -0.5], [-7.7, -0.5], [-7.7, -1], [4.22, -1], [4.22, -0.5], [10.75, -0.5], [10.75, -1], [25.4, -1], [25.4, 28.5], [10.75, 28.5], [10.75, 14],
  [5.4, 14], [5.4, 23], [-9.8, 23], [-9.8, 14], [-14.5, 14], [-14.5, 28.5], [-29.15, 28.5], [-29.15, 20.7], [-29.5, 20.7], [-29.5, 10.3], [-29.15, 10.3], [-29.15, 3.35], [-33, 3.35]];
// The wing to the Basilica. Its last stretch is a neck between the two low windows of the transept (y 14.6 to 16.2 and 23.3 to 24.9 on the model),
// under the sill of the big one (6.9 m); it runs into the transept wall at x 52.9.
export const WING = { x0: 25.4, x1: 50.0, y0: 14.85, y1: 28.1, bump: [31.8, 43.5, 32.45], neck: [16.7, 22.9], end: 52.93, floor: 0, eave: 3.72 - ZERO, top: 5.6 - ZERO };
export const WING_RING = (() => { const w = WING; return [[w.x0, w.y0], [w.x1, w.y0], [w.x1, w.neck[0]], [w.end, w.neck[0]], [w.end, w.neck[1]], [w.x1, w.neck[1]], [w.x1, w.y1], [w.bump[1], w.y1], [w.bump[1], w.bump[2]], [w.bump[0], w.bump[2]], [w.bump[0], w.y1], [w.x0, w.y1]]; })();

export const DOORS = [[PORCH.mid, -1, 0, -1], [18.08, -1, 0, -1], [25.4, 11.5, 1, 0], [51.4, 16.7, 0, -1]];
export const DRIVE = [[-45, 5.4], [-29.3, 5.0], [-29.3, 9.2], [-45, 9.6]];
// raised terrace west of the tower: the retaining wall the survey has there
export const TERRACE = [[-33, 0.15], [-37.1, 0.0], [-40.6, -1.2], [-43.2, -3.2], [-44.0, -6.3], [-49.1, -6.3]];

const wallAt = (a) => { for (let i = 0; i + 1 < TERRACE.length; i++) { const [x, y] = TERRACE[i], [u, v] = TERRACE[i + 1]; if (a <= x && a > u) return y + (v - y) * (x - a) / (x - u); } return a > TERRACE[0][0] ? 1.2 : TERRACE[TERRACE.length - 1][1]; };
// Plan distance to the terrace wall. The survey's grid has 2 m cells: the ground is let down this far behind the wall, or it would come out through its face;
// the terrace itself is then part of the model (hall.js): paving 2.4 m wide, and a bed as far as BACK
export const BACK = 4.8, PAVED = 2.4, MULCH = 0.10;
// Pieces of the terrace, mitred at the bends: a point t along and d behind belongs to piece i where s0 d <= t <= l + s1 d. The first one runs on into the lawn at the tower.
export const PIECES = TERRACE.slice(0, -1).map((A, i) => { const C = TERRACE[i + 1], l = Math.hypot(C[0] - A[0], C[1] - A[1]); return { A, C, i, l, u: [(C[0] - A[0]) / l, (C[1] - A[1]) / l], s0: 0, s1: 0, lead: i ? 0 : BACK }; });
for (let i = 1; i < PIECES.length; i++) { const p = PIECES[i - 1], q = PIECES[i], turn = Math.atan2(p.u[0] * q.u[1] - p.u[1] * q.u[0], p.u[0] * q.u[0] + p.u[1] * q.u[1]), k = Math.tan(turn / 2); p.s1 = -k; q.s0 = k; }
const toWall = (x, y) => { let m = 1e9; for (let i = 0; i + 1 < TERRACE.length; i++) { const [ax, ay] = TERRACE[i], ex = TERRACE[i + 1][0] - ax, ey = TERRACE[i + 1][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey))); m = Math.min(m, Math.hypot(x - ax - ex * t, y - ay - ey * t)); } return m; };
const cut = (a, b) => a < -27.5 && (b > (a > -33 ? 0.7 : wallAt(a)) || (a < -30.4 && toWall(a, b) < 2.7));
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// The ground of 2020 where the photographs show it and the lidar of 2017 cannot: lawn up to the front, the drive cut down to the garage, the lower court to the north-west
export function grade(t) {
  if (t.corby) return; t.corby = true; const cs = t.cs, [cx, cy] = toSite(-8, 8);
  for (let r = 0; r < t.H; r++) { const y = t.y0 + (r + 0.5) * cs; if (Math.abs(y - cy) > 48) continue;
    for (let c = 0; c < t.W; c++) { const x = t.x0 + (c + 0.5) * cs; if (Math.abs(x - cx) > 58) continue; const [a, b] = toHall(x, y), i = r * t.W + c, was = t.d[i]; let d = was; const mix = (h, k) => { d += (h - d) * Math.max(0, Math.min(1, k)); };
      if (a > -46 && a < 34) mix(ZERO - 0.16, sm(-17, -5.5, b) * (1 - sm(12, 15, b)) * sm(-46, -35, a) * (1 - sm(25.8, 33, a)) * (cut(a, b) ? 0 : 1));   // front lawn and the terrace beside the tower
      if (a > -48 && cut(a, b)) mix(ZERO + B - 0.08, sm(-48, -43, a) * (1 - sm(30, 36, b)));                                                   // drive and west court
      if (a >= -27.5 && a < -8 && b > 24) mix(ZERO + B - 0.08, (1 - sm(31, 37, b)) * (1 - sm(-13, -8.5, a)));                                                     // along the north end of the west wing
      if (a >= -27.5 && a < -16.6 && b > 5 && b <= 26) d = ZERO + B - 0.4;                                                                                   // under the hall, so that nothing slopes up to its walls
      if (b > 14.6 && b < 27 && a > 48 && a < 53) mix(Math.min(was, -0.35), 1);
      t.d[i] = d; } }
}

// Before anything is built from the survey: the hall is drawn by src/extras/corby.js; the survey keeps its true outline for walls, beds and maps
export function prepareCorby(data) {
  const b = data.buildings.find((q) => q.id === ID), l = data.buildings.find((q) => q.id === LINK); if (!b || b.hand) return;
  const box = (x0, x1, y0, y1, e, k = 0, r = 0) => { const turn = y1 - y0 > x1 - x0 ? 1 : 0, [x, y] = toSite((x0 + x1) / 2, (y0 + y1) / 2), hx = (x1 - x0) / 2, hy = (y1 - y0) / 2; return [x, y, turn ? hy : hx, turn ? hx : hy, turn, e, k, r, 0, '6f7a86']; };
  const walls = (ring, top, floor) => ring.map((p, i) => { const q = ring[(i + 1) % ring.length]; return [...toSite(...p), ...toSite(...q), floor, top, 0]; });
  const g = ZERO + 223 - 0.16; Object.assign(b, { gq: true, hand: true, ax: TH, g, h: 19.4, o: RING.map((p) => toSite(...p)), rf: [],
    m: [box(-29.15, -14.5, -1, 28.5, E, 2, 5.2), box(10.75, 25.4, -1, 28.5, E, 2, 5.2), box(-14.5, 10.75, -0.7, 14, E, 1, 5.2), box(-33, -27.6, -1.15, 3.35, E + 2), box(-9.8, 5.4, 14, 23, 7)], w: walls(RING, E, -1) });
  b.bare = [[[-33.6, -4.8], [-28.2, -4.8], [-28.2, -1], [-33.6, -1]], [[-34.4, -1], [-32.6, -1], [-32.6, 3.6], [-34.4, 3.6]], [[-8.6, -4.6], [5.1, -4.6], [5.1, 0], [-8.6, 0]], [[-32.6, 3], [-29, 3], [-29, 21], [-32.6, 21]]].map((r) => r.map((p) => toSite(...p)));
  if (l) Object.assign(l, { gq: true, hand: true, ax: TH, o: WING_RING.map((p) => toSite(...p)), rf: [], m: [box(WING.x0, WING.x1, WING.y0, WING.y1, 5), box(WING.bump[0], WING.bump[1], WING.y1, WING.bump[2], 5), box(WING.x1, WING.end, ...WING.neck, 5)], w: walls(WING_RING, 5, -1) });
  data.doors = data.doors.filter((d) => d[5] !== ID && d[5] !== LINK).concat(DOORS.map(([x, y, nx, ny], i) => [...toSite(x, y), ...dirSite(nx, ny), i ? 0 : 2, ID]));
  // trees of 2017 that the photographs of 2020 and 2022 no longer show; young ones that they do show, placed by eye
  const gone = [[-96.5, -73.5], [-135.5, -77.5], [-129.5, -86.5], [-124.5, -37.5], toSite(-36.3, 0.7), [-168.5, -53.5], [-175.5, -56.5], [-160.5, -69.5]]; data.trees = data.trees.filter((t) => !gone.some(([x, y]) => Math.hypot(t[0] - x, t[1] - y) < 0.7));
  for (const t of data.trees) if (Math.hypot(t[0] + 164.5, t[1] + 43.5) < 0.6) t[4] = 'sycamore';                       // the old sycamore left of the drive
  for (const [x, y, h, sp] of [[-13.4, -6.6, 4.4, 'purpleleaf'], [14.8, -7.0, 4.6, 'purpleleaf'], [11.6, -5.4, 3.6, 'sapling'], [-7.6, -23, 7, 'honeylocust'], [6.4, -22.6, 7.4, 'honeylocust']]) data.trees.push([...toSite(x, y), h / 16, 0, sp]);
  for (const x of [-4.6, 1.1]) data.props.push({ k: 'bollard', x: toSite(x, -21.9)[0], y: toSite(x, -21.9)[1], a: 0 });
  // the drive now ends at the garage door and reaches the street south of the boulder's island; it is drained, so no puddles
  const way = [toSite(-29.4, 7.0), [-156.5, -60.0], [-163.4, -61.3], [-170, -62.4], [-177.5, -61.6]];
  for (const r of data.roads) if (!r.f && Math.hypot(r.p[0][0] + 147.1, r.p[0][1] + 59.2) < 0.6) { r.p.splice(0, 2, ...way); r.w = 5.6; }
  (data.dry ||= []).push([[-29, 2], [-46, 0], [-70, -4], [-70, 12], [-46, 12], [-29, 11]].map((p) => toSite(...p)));
  // garden walls west of the statue: outlines from the map, drawn by corby/site.js; the terrace wall is part of the hall
  const mine = (q) => q.t === 'retaining_wall' && q.p.every((p) => p[0] < -146 && p[0] > -175 && p[1] < -60 && p[1] > -95), wide = (q) => Math.hypot(q.p[0][0] + 147.1, q.p[0][1] + 67.1) < 0.6;
  b.garden = data.barriers.filter((q) => mine(q) && !wide(q)).map((q) => q.p.filter((p) => p[1] < -66.4)); // clear of the drive's verge
  data.barriers = data.barriers.filter((q) => !mine(q) && !wide(q));
}
export const ground = (x, y) => TER.h(...toSite(x, y)) - ZERO; // height of the lawn over the first floor
// height of the terrace beside its wall, and of the paving and the bed behind the wall: null elsewhere
const TOPS = [-0.11, -0.24, -1.08, -2.02, -2.28, -3.09]; // the graded lawn behind each corner of the wall
export const terraceTop = (p) => TOPS[TERRACE.indexOf(p)];
export function terraceAt(x, y) { for (const { A, C, l, u, s0, s1, lead } of PIECES) { const t = (x - A[0]) * u[0] + (y - A[1]) * u[1], d = -(x - A[0]) * u[1] + (y - A[1]) * u[0]; if (d < 0 || d >= BACK || t < s0 * d - lead - 0.01 || t > l + s1 * d + 0.01) continue; return terraceTop(A) + (terraceTop(C) - terraceTop(A)) * Math.max(0, (t - s0 * d) / (l + (s1 - s0) * d)) - (d > PAVED ? MULCH : 0); } return null; }
