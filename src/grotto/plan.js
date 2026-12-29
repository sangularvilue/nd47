// Where the Grotto stands and what its rock face looks like in outline. No three.js.
// Local frame: metres, x to the south (right as you face it), y up from the court, z out of the rock (west). Plan frame: x east, y north.
export const AT = [-98.4, 2.8];
export const toPlan = (x, z) => [AT[0] - z, AT[1] - x], toLocal = (px, py) => [AT[1] - py, AT[0] - px];

// The flagged court: the survey's plaza, carried in under the rock, round the altar and out to the foot of both flights of steps.
export const COURT = [[-108.9, -7.3], [-108.1, -7.7], [-105.4, -11.05], [-102.63, -7.88], [-101.0, -7.1], [-98.2, -6.9], [-93.4, -1.6], [-93.4, 6.8], [-96.6, 10.6], [-98.6, 13.2], [-98, 14.9], [-97.1, 16.3], [-96.03, 20.44], [-97.92, 24.19],
  [-104.4, 22.8], [-116.5, 10.1], [-118.6, 8.3], [-121.1, 8], [-124, 9.1], [-126.9, 6.7], [-126.6, 5.4], [-127, 2], [-124.9, -1.5], [-123.3, -3.1], [-119.8, -5.7], [-116.1, -6.8], [-111.4, -6.9]];
export const CAVE_END = -93.4; // the paved ground runs on a little behind the end of the cave, so no grass comes up in it
// plan box of the inside of the cave [x0, y0, x1, y1]: no leaves fall or lie there; and where nobody should stand about, local x, z, radius: the gate and before the racks
export const INDOORS = [-98.0, -1.7, -92.6, 7.2], CLEAR = [[2.6, 3.75, 1.7], [2.6, 5.4, 1.2], [-2.3, 0.7, 1.5], [0, 0.7, 1.5], [2.3, 0.9, 1.5]];
export const PLAZA = COURT; // the arm of the survey's plaza that led up to the northern steps now lies under them
// planted bed with the big pale boulders, let into the court: centre and half axes, local x and z
export const BED = { x: 6.3, z: 9.7, a: 4.1, b: 1.75 };
export const inBed = (x, z, m = 0) => ((x - BED.x) / (BED.a + m)) ** 2 + ((z - BED.z) / (BED.b + m)) ** 2 < 1;

// ---------- the wood round it ----------
// Places, heights and the share of evergreens are read from the lidar of 2017 (top of each crown over the ground, layer by layer; a trunk may stand a metre or two off
// the top of its crown) and checked against photographs. The kinds of the broadleaved trees are assumed; that the evergreens are mostly hemlocks is read from photographs.
export const WOOD = [ // [x, y, metres, kind, individual (src/treegen.js), [width, leaves]]
  // north of the rock: a closed dark mass of old hemlocks, bare low down, with one great oak in front of it at the edge of the court
  [-97.0, 15.0, 28, 'oak'], [-97.3, 11.7, 10, 'hemlock', 'hemlockE'], [-94.6, 13.4, 14, 'hemlock', 'hemlockO'], [-93.0, 11.0, 11.5, 'hemlock', 'hemlockF'], [-91.0, 13.4, 13, 'hemlock', 'hemlockO'], [-92.8, 16.1, 13, 'hemlock', 'hemlockE'], [-95.9, 17.6, 11, 'hemlock', 'hemlockF'], [-91.7, 18.8, 12, 'hemlock', 'hemlockO'],
  [-88.4, 17.6, 12.5, 'hemlock', 'hemlockE'], [-93.9, 19.9, 9.5, 'hemlock', 'hemlockO'], [-88.6, 11.0, 13, 'hemlock', 'hemlockF'], [-93.2, 13.9, 4.5, 'hemlocklow', 'hemlockD'], [-90.2, 16.0, 5.5, 'hemlocklow', 'hemlockY'],
  // behind the crest it is open: a few slender young ones, thin tall broadleaved trees, sky and Corby Hall between them
  [-89.4, 8.0, 7.5, 'hemlocklow', 'hemlockY'], [-89.2, -3.6, 6, 'hemlocklow', 'hemlockY'], [-89.6, 3.6, 3.6, 'hemlocklow', 'hemlockD'], [-87.7, 4.7, 24, 'elm'], [-84.2, 1.3, 19, 'honeylocust'], [-86.4, -3.0, 14, 'birch'],
  // round the southern steps
  [-105.9, -12.6, 12.5, 'hemlock', 'hemlockF'], [-111.6, -11.8, 10.5, 'hemlock', 'hemlockE'], [-107.2, -15.8, 11.5, 'hemlock', 'hemlockO'], [-103.4, -16.8, 13, 'spruce', 'spruceO'], [-99.0, -17.2, 9, 'hemlock', 'hemlockE'], [-96.6, -10.6, 12, 'hemlock', 'hemlockF'], [-91.2, -9.0, 10, 'hemlock', 'hemlockE'],
  [-92.0, -12.7, 7, 'hemlocklow', 'hemlockY'], [-93.6, -7.8, 5.5, 'hemlocklow', 'hemlockD'], [-88.2, -9.9, 6.5, 'hemlocklow', 'hemlockY'], [-95.8, -7.0, 4, 'hemlocklow', 'hemlockD'],
  // round the northern steps
  [-97.0, 25.2, 9, 'spruce', 'spruceS'], [-90.2, 21.6, 11.5, 'spruce', 'spruceO'], [-95.4, 29.0, 7, 'hemlocklow', 'hemlockY'], [-99.7, 28.4, 8, 'hemlock', 'hemlockF'], [-105.8, 26.8, 7.5, 'spruce', 'spruceS'], [-89.0, 29.6, 5, 'hemlocklow', 'hemlockD'], [-96.2, 27.4, 13, 'maple'], [-88.4, 28.8, 16, 'linden'],
  // the high broadleaved wood on the slope and the brow. Grown up among others these are tall and narrow: [width, leaves] against a tree that stood free, the leaves thin in late October.
  // The lidar has two more south-west of the court, 25 m at (-111.3, -20.2) and 21 m at (-112.5, -14.6). They are left out on purpose: either of them keeps the sun of our hour off the arch.
  [-80.8, 9.8, 27.5, 'sycamore'], [-76.3, 18.7, 24, 'oak'], [-79.3, 20.4, 18, 'maple'], [-102.3, -18.9, 23, 'birch', null, [0.85, 0.6]], [-109.2, -25.2, 23, 'birch', null, [0.5, 0.5]], [-77.8, -16.2, 19, 'maple'], [-80.0, -19.6, 13.5, 'elm'], [-83.9, -7.3, 19, 'maple'], [-87.9, -14.0, 16, 'linden'], [-90.9, -16.8, 18, 'elm'], [-95.0, -18.4, 20, 'maple'], [-74.7, 1.0, 14, 'maple']];
// the survey's stems inside these bounds give way to the list above
export function plantWood(trees) {
  const free = (x, y) => !onSteps(x, y) && !paved(x, y); trees = trees.filter((t) => free(t[0], t[1]) && !(t[0] > -114.5 && t[0] < -73.5 && t[1] > -26 && t[1] < 30.5));
  for (const [x, y, h, kind, one, form] of WOOD) if (free(x, y)) trees.push([x, y, h / 16, /hemlock|spruce/.test(kind) ? 1 : 0, kind, one, form]);
  return trees;
}

// the racks of candles [x, z, turn, width, rows, first shelf, rise, depth of a shelf], and the points their light is taken from
export const RACKS = [[-2.3, -0.75, 0.2, 1.42, 9], [-0.78, -0.95, 0.05, 1.5, 9], [0.78, -0.95, -0.05, 1.5, 9], [2.26, -0.75, -0.2, 1.42, 9], [-6.35, 1.0, 0.1, 1.4, 5, 0.55]];
export const RACK_GLOW = RACKS.flatMap(([x, z, r, w, n, y0 = 0.4]) => [-0.32, 0.32].flatMap((u) => [0.25, 0.8].map((v) => { const d = -(n - 1) * 0.125 * v; return [x + Math.cos(r) * u * w + Math.sin(r) * d, y0 + 0.1 + (n - 1) * 0.118 * v, z - Math.sin(r) * u * w + Math.cos(r) * d, n / 9]; })));

// ---------- the steps on either side ----------
// foot: middle of the lowest riser [plan]; to: where the walk goes on at the head; hw: half the clear width; runs: risers in each run, with a landing after each.
// Lines, ends and rise are the survey's and the lidar's; risers of about 15 cm, widths, landings and rails are by eye from photographs.
const steps = (o) => { const L = Math.hypot(o.to[0] - o.foot[0], o.to[1] - o.foot[1]), d = [(o.to[0] - o.foot[0]) / L, (o.to[1] - o.foot[1]) / L], cuts = [], landings = []; let s = 0; o.runs.forEach((n, i) => { for (let k = 0; k < n; k++) { cuts.push(s); s += o.tread; } if (i + 1 < o.runs.length) { landings.push([s - o.tread, s - o.tread + o.land]); s += o.land - o.tread; } }); return { ...o, L, d, n: [-d[1], d[0]], cuts, landings, z0: 0, z1: 2.75, rise: 0.155 }; };
export const FLIGHTS = [
  steps({ name: 'south', foot: [-104.2, -9.3], to: [-98.6, -14.2], hw: 1.75, tread: 0.32, runs: [9, 9], land: 1.25, bar: [0.04, 0.04], color: 0x77726a, lamp: [1.5, 2.55] }),
  steps({ name: 'north', foot: [-97.2, 22.2], to: [-86.3, 27.7], hw: 1.7, tread: 0.39, runs: [5, 5, 4, 5], land: 1.55, bar: [0.012, 0.055], color: 0x9b9a96, cheeks: true })];
export const flightPoint = (f, s, t) => [f.foot[0] + f.d[0] * s + f.n[0] * t, f.foot[1] + f.d[1] * s + f.n[1] * t], onFlight = (f, x, y) => { const X = x - f.foot[0], Y = y - f.foot[1]; return [X * f.d[0] + Y * f.d[1], X * f.n[0] + Y * f.n[1]]; };
export const stepTop = (f, s) => { if (s < 0 || s > f.L) return null; let i = 0; while (i + 1 < f.cuts.length && f.cuts[i + 1] <= s) i++; return f.z0 + (i + 1) * f.rise; };
export function nosing(f, s) { // the slope a flight lies on: through the middle of every riser, level over the landings, the court's level before it and the head's after
  const { cuts: C, rise: r, tread: w } = f; if (s <= C[0] - w / 2) return f.z0; let i = C.length - 1; while (i > 0 && C[i] - w / 2 > s) i--; return f.z0 + r * (i + Math.min(1, (s - C[i] + w / 2) / w));
}
// give both flights their levels: from the court up to the ground at the head. Called once the lidar grid is in.
export function levelFlights(floor, h) { for (const f of FLIGHTS) { f.z0 = floor + 0.045; f.z1 = h(...flightPoint(f, f.L + 0.3, 0)) + 0.05; f.rise = (f.z1 - f.z0) / f.cuts.length; } }
// the walks that go on from the head of each flight, and leave room for them [plan]
const PATHS = [[[-98.6, -14.2], [-95.7, -15.4], [-75.9, -21.6]], [[-95.7, -15.4], [-97.8, -21], [-98.5, -28.9]], [[-86.3, 27.7], [-80.9, 30.6], [-78.2, 32], [-72, 30]]];
export const pathDist = (px, py) => { let d = 1e9; for (const P of PATHS) for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], ex = P[i][0] - ax, ey = P[i][1] - ay, t = clamp(((px - ax) * ex + (py - ay) * ey) / (ex * ex + ey * ey)); d = Math.min(d, Math.hypot(px - ax - ex * t, py - ay - ey * t)); } return d; };
export const onSteps = (x, y, m = 0.8) => FLIGHTS.some((f) => { const [s, t] = onFlight(f, x, y); return s > -1 && s < f.L && Math.abs(t) < f.hw + m; }), paved = (x, y) => inRing(x, y, COURT); // no tree may stand on either
export const flightRing = (f, m = 0.5, s0 = -0.05, s1 = f.L) => [[s0, -f.hw - m], [s1, -f.hw - m], [s1, f.hw + m], [s0, f.hw + m]].map(([s, t]) => flightPoint(f, s, t));
// metres from the edge of the court, in local x and z: negative on it
export const courtDist = (x, z) => { const [px, py] = toPlan(x, z); let d = 1e9; for (let i = 0, j = COURT.length - 1; i < COURT.length; j = i++) { const [ax, ay] = COURT[j], ex = COURT[i][0] - ax, ey = COURT[i][1] - ay, t = clamp(((px - ax) * ex + (py - ay) * ey) / (ex * ex + ey * ey)); d = Math.min(d, Math.hypot(px - ax - ex * t, py - ay - ey * t)); } return inRing(px, py, COURT) ? -d : d; };

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }, f1 = (t) => t * t * (3 - 2 * t);
export const noise = (x, y, z = 0) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = f1(x - i), v = f1(y - j), w = f1(z - k), L = lerp; return L(L(L(hash(i, j, k), hash(i + 1, j, k), u), L(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), L(L(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), L(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w); };
export const fbm = (x, y, z = 0) => noise(x, y, z) * 0.55 + noise(x * 2.1 + 7, y * 2.1, z * 2.1) * 0.29 + noise(x * 4.3, y * 4.3 + 3, z * 4.3) * 0.16;
const table = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) return lerp(T[i - 1][1], T[i][1], (x - T[i - 1][0]) / (T[i][0] - T[i - 1][0])); return T.at(-1)[1]; };

// ---------- the rock face ----------
export const X0 = -8.7, X1 = 7.15; // ends of the built wall; beyond them the bank takes over
const TOP = [[-9.4, 0.9], [-8.3, 1.5], [-7.5, 2.1], [-7.0, 2.9], [-6.35, 3.75], [-5.6, 4.6], [-4.5, 5.7], [-3.2, 6.45], [-1.7, 7.1], [-0.4, 7.6], [0.75, 7.95], [2.2, 8.1], [3.65, 8.0], [5.1, 7.75], [6.1, 7.4], [6.7, 7.0], [7.2, 6.4], [7.6, 5.6]];
export const topAt = (x) => table(TOP, x);
// the mouth, from its left foot over the crown to its right foot: wide, low, a little lopsided
export const MOUTH = [[-3.85, 0], [-3.7, 0.55], [-3.4, 1.15], [-2.95, 2.0], [-2.45, 2.75], [-1.75, 3.38], [-0.95, 3.8], [-0.1, 4.0], [0.6, 4.03], [1.25, 3.95], [1.95, 3.7], [2.65, 3.25], [3.1, 2.7], [3.42, 2.0], [3.58, 1.2], [3.64, 0.5], [3.64, 0]];
const cum = [0]; for (let i = 1; i < MOUTH.length; i++) cum.push(cum[i - 1] + Math.hypot(MOUTH[i][0] - MOUTH[i - 1][0], MOUTH[i][1] - MOUTH[i - 1][1]));
export const MOUTH_L = cum.at(-1);
export function mouthAt(l) { // point and outward unit normal at arc length l
  const q = (m) => { m = clamp(m, 0, MOUTH_L); let i = 1; while (i < cum.length - 1 && m > cum[i]) i++; const t = (m - cum[i - 1]) / (cum[i] - cum[i - 1]); return [lerp(MOUTH[i - 1][0], MOUTH[i][0], t), lerp(MOUTH[i - 1][1], MOUTH[i][1], t)]; };
  const a = q(l - 0.25), b = q(l + 0.25), p = q(l), d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0], p[1], -(b[1] - a[1]) / d, (b[0] - a[0]) / d];
}
export const inRing = (x, y, R) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if ((R[i][1] > y) !== (R[j][1] > y) && x < (R[j][0] - R[i][0]) * (y - R[i][1]) / (R[j][1] - R[i][1]) + R[i][0]) c = !c; return c; };
// Our Lady's niche, the slot beside it, and the few stones there that have a shape of their own
export const NICHE = [[3.92, 3.98], [4.98, 3.98], [5.0, 5.1], [4.74, 5.5], [4.7, 6.35], [4.2, 6.35], [3.98, 5.7]], SLOT = [[5.27, 5.6], [5.68, 5.6], [5.72, 6.55], [5.27, 6.55]];
export const OWN = [ // [ring, how far it stands out]
  [[[4.76, 5.45], [5.02, 5.2], [5.27, 5.4], [5.27, 6.55], [4.72, 6.55]], 0.32], [[[4.35, 6.55], [6.2, 6.55], [6.3, 6.95], [5.2, 7.12], [4.4, 6.98]], 0.5], [[[3.5, 5.75], [3.98, 5.7], [4.2, 6.35], [4.1, 6.62], [3.3, 6.5]], 0.45], [[[3.35, 3.55], [4.35, 3.6], [4.35, 3.98], [3.5, 3.98]], 0.42], [[[4.35, 3.6], [5.35, 3.5], [5.3, 3.98], [4.35, 3.98]], 0.34]];

// the smooth surface the stones are bedded on, unrolled: u along the face, s up it, over the brow and down behind
const R = 0.3, Q = R * Math.PI / 2, CAP = 1.0, BACK = 1.6;
export const reach = (u) => topAt(u) - R + Q + CAP + Q + BACK;
export function carrier(u, s) {
  const H = topAt(u), s0 = H - R, sway = 0.3 * (fbm(u * 0.33 + 5, Math.min(s, H) * 0.36) - 0.5), end = -0.55 * Math.max(0, u - 6.1) ** 1.7 - 0.28 * Math.max(0, -5.6 - u) ** 1.5; let y, z;
  if (s < s0) { y = s; z = -0.085 * s; } else { const q = -0.085 * s0; if (s < s0 + Q) { const p = (s - s0) / R; y = s0 + R * Math.sin(p); z = q - R * (1 - Math.cos(p)); } else if (s < s0 + Q + CAP) { y = H; z = q - R - (s - s0 - Q); } else if (s < s0 + 2 * Q + CAP) { const p = (s - s0 - Q - CAP) / R; y = s0 + R * Math.cos(p); z = q - R - CAP - R * Math.sin(p); } else { y = s0 - (s - s0 - 2 * Q - CAP); z = q - 2 * R - CAP; } }
  return [u, y, z + sway + end];
}
export function frame(u, s) { // origin, along, up, out
  const e = 0.05, p = carrier(u, s), a = carrier(u + e, s), b = carrier(u, s + e), c = carrier(u, s - e), n = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
  const U = n([a[0] - p[0], a[1] - p[1], a[2] - p[2]]), V0 = n([b[0] - c[0], b[1] - c[1], b[2] - c[2]]), N = n([U[1] * V0[2] - U[2] * V0[1], U[2] * V0[0] - U[0] * V0[2], U[0] * V0[1] - U[1] * V0[0]]);
  return { p, U, V: [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]], N };
}

// ---------- the altar platform: three dark steps with a bowed front ----------
// three steps with their front corners cut off (c); the bench stands on the top one, behind the altar's right end
export const DAIS = { x: 7.3, z: 1.5, a: 3.25, b: 2.3, c: 1.35, back: 0.35, n: 3, rise: 0.16, tread: 0.42 }, BENCH = { x: 8.75, z: 0.85 };
export const daisEdge = (i) => [DAIS.a - i * DAIS.tread, DAIS.b - i * DAIS.tread, DAIS.c - i * DAIS.tread * 0.586]; // half width, depth and corner of step i: treads equally wide all round
export const daisStep = (x, z) => { const q = DAIS; let k = 0; for (let i = 0; i < q.n; i++) { const [a, b, c] = daisEdge(i), u = a - Math.abs(x - q.x), v = b - (z - q.z); if (z >= q.back && u >= 0 && v >= 0 && u + v >= c) k = i + 1; } return k; };
