// Where the Grotto stands and what its rock face looks like in outline. No three.js.
// Local frame: metres, x to the south (right as you face it), y up from the court, z out of the rock (west). Plan frame: x east, y north.
export const AT = [-98.4, 2.8];
export const toPlan = (x, z) => [AT[0] - z, AT[1] - x], toLocal = (px, py) => [AT[1] - py, AT[0] - px];

// The flagged court: the survey's plaza, carried in under the rock and round the altar. ARM is the rest of that plaza, the walk up to the steps.
export const COURT = [[-108.9, -7.3], [-108.1, -7.7], [-105.3, -10.1], [-103.2, -8.5], [-100.4, -7.9], [-98.2, -6.9], [-93.4, -1.6], [-93.4, 6.8], [-96.6, 10.6], [-98.6, 13.2], [-98, 14.9], [-97.1, 16.3], [-96.5, 21.2],
  [-104.4, 22.8], [-116.5, 10.1], [-118.6, 8.3], [-121.1, 8], [-124, 9.1], [-126.9, 6.7], [-126.6, 5.4], [-127, 2], [-124.9, -1.5], [-123.3, -3.1], [-119.8, -5.7], [-116.1, -6.8], [-111.4, -6.9]];
export const CAVE_END = -93.4; // the paved ground runs on a little behind the end of the cave, so no grass comes up in it
// plan box of the inside of the cave [x0, y0, x1, y1]: no leaves fall or lie there; and where nobody should stand about, local x, z, radius: the gate and before the racks
export const INDOORS = [-98.0, -1.7, -92.6, 7.2], CLEAR = [[2.6, 3.75, 1.7], [2.6, 5.4, 1.2], [-2.3, 0.7, 1.5], [0, 0.7, 1.5], [2.3, 0.9, 1.5]];
export const ARM = [[-84.3, 27.5], [-79.9, 29.3], [-77.5, 29.7], [-85.3, 31.7], [-84.7, 30.7], [-85.3, 29.7], [-93.9, 25.4]];
export const PLAZA = COURT.slice(0, 13).concat(ARM, COURT.slice(13));
// planted bed with the big pale boulders, let into the court: centre and half axes, local x and z
export const BED = { x: 6.3, z: 9.7, a: 4.1, b: 1.75 };
export const inBed = (x, z, m = 0) => ((x - BED.x) / (BED.a + m)) ** 2 + ((z - BED.z) / (BED.b + m)) ** 2 < 1;

// hemlocks close in behind the rock and at both ends, all of them on ground the cut leaves alone: rooted in it they would stand in the cave [x, y, height m, species]
export const HEMLOCKS = [[-95.2, 13.6, 15, 'hemlock'], [-97.2, 11.8, 7, 'hemlocklow'], [-91.2, 12.4, 13, 'hemlock'], [-88.9, 9.4, 15, 'hemlock'], [-88.6, 5.8, 14, 'hemlock'], [-88.4, 2.4, 16, 'hemlock'], [-88.8, -0.9, 15, 'hemlock'], [-89.0, -4.0, 15, 'hemlock'], [-92.6, -6.8, 14, 'hemlock'], [-96.2, -10.4, 12, 'hemlock'],
  [-93.6, 11.6, 6, 'hemlocklow'], [-88.9, 7.6, 7, 'hemlocklow'], [-88.8, 4.1, 7, 'hemlocklow'], [-88.9, 0.8, 7, 'hemlocklow'], [-93.6, -9.4, 6, 'hemlocklow'], [-92.2, -5.2, 6, 'hemlocklow'], [-91.0, -8.0, 8, 'hemlocklow'], [-94.6, -7.6, 5, 'hemlocklow'], [-89.4, -10.6, 15, 'hemlock'], [-96.4, 16.6, 13, 'hemlock'], [-107.3, -6.5, 16, 'hemlock']];

// the racks of candles [x, z, turn, width, rows, first shelf, rise, depth of a shelf], and the points their light is taken from
export const RACKS = [[-2.3, -0.75, 0.2, 1.42, 9], [-0.78, -0.95, 0.05, 1.5, 9], [0.78, -0.95, -0.05, 1.5, 9], [2.26, -0.75, -0.2, 1.42, 9], [-6.35, 1.0, 0.1, 1.4, 5, 0.55]];
export const RACK_GLOW = RACKS.flatMap(([x, z, r, w, n, y0 = 0.4]) => [-0.32, 0.32].flatMap((u) => [0.25, 0.8].map((v) => { const d = -(n - 1) * 0.125 * v; return [x + Math.cos(r) * u * w + Math.sin(r) * d, y0 + 0.1 + (n - 1) * 0.118 * v, z - Math.sin(r) * u * w + Math.cos(r) * d, n / 9]; })));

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
export const DAIS = { x: 7.3, z: 1.5, a: 3.25, b: 2.3, back: 0.35, n: 3, rise: 0.16, tread: 0.42 };
export const daisStep = (x, z) => { const q = DAIS; let k = 0; for (let i = 0; i < q.n; i++) { const a = q.a - i * q.tread, b = q.b - i * q.tread, dz = Math.max(0, z - q.z); if (z >= q.back && Math.abs((x - q.x) / a) ** 2.6 + (dz / b) ** 2.6 <= 1) k = i + 1; } return k; };
