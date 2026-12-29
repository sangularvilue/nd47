// Main Building: roof and eaves of the baked model put where the lidar has them (USGS 3DEP 2017; heights over 223 m, 0.1 to 0.2 m). Applied to every level as it arrives, called from extras/doors/halls.js.
// The gutter lies at 20.0 (bake 21.2), the slate starts 1.9 m behind the edge of the cornice and climbs at 45 degrees to the deck at 24.8 (bake: from the very edge, steep, to 25.4), 1.2 m lower over the front block.
// The front as a whole stands lower than in the bake: heights of window rows, sills, water table, porch floor and arches measured on a photograph of the front whose camera was found from lidar points
// (water table 3.8 to 4.05, sills 4.85, porch floor 4.1 over a ground at 0.95; bake 4.5 to 5.0, 5.4, 4.6). Doors, porch, steps, rails and what carries the walker (mainwalk.js) go by the same tables.
// Dome: middle and upper half by the lidar, lower half by the same photograph; both give a radius of 5.3 at 48.8.
import { edit, face, W } from '../extras/doors/masses.js';
import { columns, lamps, crest, cross, dormer, gable, drum, put, COLUMNS, GABLES, DRUM, GREY } from './mainparts.js';
import { front, frontColumns, frontGone, frontPaint } from './mainfront.js';
export { HOODS } from './mainparts.js';

const BASE = [[0.95, 0], [2.21, -0.70], [2.33, -0.71], [3.86, -0.51], [4.53, -0.75], [4.98, -0.93]], TOP = [[14.9, -1.1], [15.5, -1.2], [21.4, -1.2], [25.4, -0.6], [28.0, 0]];
const PTS = [...BASE, [5.29, -0.57], [5.41, -0.54], [5.7, -0.6], [9.95, -0.6], [10.3, -1.1], ...TOP], ROOFED = [[9.16, 0], [9.95, 0], [10.6, -1.1], ...TOP]; // the walls; the porch roof, where it meets them
const INNER = [...BASE, [5.6, -0.85], [5.77, -0.90], [8.21, -0.16], [8.95, -0.2], ...ROOFED], DOOR = [[0.95, 0], [4.63, -0.53], [7.0, 0.1], [7.9, 0.4], [8.86, 0.1], ...ROOFED], PORCH = [[0.95, 0], [4.63, -0.53], [5.26, -0.33], [5.55, -0.15], [6.0, 0]]; // the wall behind the porch, the great door, the porch and its steps
const SIDE = [...BASE, [7.0, 0], ...ROOFED], STAIR = [[0.95, 0], [4.55, -0.75], [5.45, -0.75], [7.0, 0], ...ROOFED]; // the side doors and their iron stairs
// The drum under the Dome is 15.1 m wide and its edge lies at 42.6 to 43.4 (bake 13.9 and 1 m higher); its wall reaches down to 35.6.
const DOME = [[45.4, 6.46], [46.0, 6.39], [46.57, 6.26], [47.14, 6.06], [47.7, 5.8], [48.27, 5.54], [48.75, 5.3], [49.25, 5.05], [49.75, 4.75], [50.25, 4.42], [50.75, 4.05], [51.25, 3.6], [51.75, 3.07], [52.25, 2.5], [52.72, 1.98]], DOMED = [[45.4, 5.83], [46.2, 5.82], [47.0, 5.79], [47.4, 5.76], [47.8, 5.71], [48.2, 5.66], [48.6, 5.57], [49.0, 5.48], [49.4, 5.35], [49.8, 5.21], [50.2, 5.03], [50.6, 4.83], [51.0, 4.55], [51.4, 4.24], [51.8, 3.75], [52.2, 3.2], [52.6, 2.4], [52.72, 1.98]]; // radius of its flat sides over height: as it is, as baked
const AX = [0.4, 0.3]; // the axis of drum, Dome and statue lies at 0, -32.8 (lidar 0.1, photograph -0.1; bake -0.4, -33.1)
const look = (T, y) => { if (y <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (y < T[i][0]) { const [a, p] = T[i - 1], [b, q] = T[i]; return p + (q - p) * (y - a) / (b - a); } return T[T.length - 1][1]; };
const DRUMY = [[37.2, -1.7], [38.3, -1.9], [42.95, -1.0], [44.7, -1.0], [46.3, -1.15], [47, -1.15]];
const along = (T, y) => { if (y <= T[0][0]) return y + T[0][1]; for (let i = 1; i < T.length; i++) if (y < T[i][0]) { const [a, p] = T[i - 1], [b, q] = T[i]; return y + p + (q - p) * (y - a) / (b - a); } return y; };
/** Height after the change; a, b: where */
export const shiftY = (y, a = 99, b = 0) => {
  if (y < 12 && Math.abs(a) < 9.4 && b > 3.3) return along(PORCH, y); if (y < 10.7 && b > -19.6) { const c = Math.abs(a); if (c < 9.2 && b > 1.4) return along(b > 3.3 ? PORCH : c < 2.7 && b > 2.3 ? DOOR : INNER, y); if (Math.abs(c - 26.95) < 2.3 && b < 0) return along(b > -17.6 ? STAIR : SIDE, y); }
  return along(PTS, y);
};
export const toHero = (x, y) => { const c = Math.cos(0.0412241), s = Math.sin(0.0412241); return [(x - 19.4) * c + (y + 28.5) * s, (x - 19.4) * s - (y + 28.5) * c]; }; // plan to a, b
const height = (a, b, y) => { const s = shiftY(y, a, b), k = Math.min(1, Math.max(0, (b + 16) / 4)); return y > 21.4 ? s + (y - 1.2 - s) * k : s; }; // the front block is lower as a whole

// Eaves of the bake: from, to (a east, b south), then 1 = inner corner; the rest of a row is kept from the fit and not used. They give the baked dormers their walls, and the gutter floor its outline
const D = 3, KEEP = 99, EDGE = [
  [-49.1, -38.7, -49.1, -26.9, 0, 0, 0.8], [-49.1, -26.9, -46.2, -23.8, 0, 0, 0.8], [-46.2, -23.8, -36.1, -23.8, 0, 1, 0.8], [-36.1, -23.8, -36.1, -18.9, 1, 0], [-36.1, -18.9, -32.1, -18.9, 0, 1], [-32.1, -18.9, -32.1, -17.8, 1, 0, KEEP], [-32.1, -17.8, -21.8, -17.8], [-21.8, -17.8, -21.8, -18.9, 0, 1, KEEP], [-21.8, -18.9, -16.1, -18.9, 1, 0], [-16.1, -18.9, -16.1, -22.5, 0, 1, KEEP], [-16.1, -22.5, -9.9, -22.5, 1, 1, 0.8],
  [-9.9, -22.5, -9.9, -15.7, 1, 1, 1.4, 0.9], [-9.9, -15.7, -17.8, -15.7, 1, 0], [-17.8, -15.7, -17.8, 0.9], [-17.8, 0.9, 17.8, 0.9, 0, 0, 1.2], [17.8, 0.9, 17.8, -15.7], [17.8, -15.7, 9.9, -15.7, 0, 1], [9.9, -15.7, 9.9, -22.5, 1, 1, 1.4, 0.9], [9.9, -22.5, 16.1, -22.5, 1, 1, 0.8],
  [16.1, -22.5, 16.1, -18.9, 1, 0, KEEP], [16.1, -18.9, 21.8, -18.9, 0, 1], [21.8, -18.9, 21.8, -17.8, 1, 0, KEEP], [21.8, -17.8, 32.1, -17.8], [32.1, -17.8, 32.1, -18.9, 0, 1, KEEP], [32.1, -18.9, 36.1, -18.9, 1, 0], [36.1, -18.9, 36.1, -23.8, 0, 1], [36.1, -23.8, 46.2, -23.8, 1, 0, 0.8], [46.2, -23.8, 49.1, -26.9, 0, 0, 0.8], [49.1, -26.9, 49.1, -38.7, 0, 0, 0.8],
  [49.1, -38.7, 45.7, -42.1], [45.7, -42.1, 35.7, -42.1, 0, 1], [35.7, -42.1, 35.7, -46.7, 1, 0], [35.7, -46.7, 11.3, -46.7, 0, 1], [11.3, -46.7, 11.3, -58.3, 1, 0, 1.3], [11.3, -58.3, -12.7, -58.3], [-12.7, -58.3, -12.7, -46.7, 0, 1], [-12.7, -46.7, -40.4, -46.7, 1, 0], [-40.4, -46.7, -40.4, -42.1, 0, 1, 6.1], [-40.4, -42.1, -45.7, -42.1, 1, 0], [-45.7, -42.1, -49.1, -38.7],
].map(([a, b, c, d, i = 0, j = 0, f = 1.9, w = D]) => { const l = Math.hypot(c - a, d - b), t = [(c - a) / l, (d - b) / l]; return { a, b, l, t, n: [-t[1], t[0]], lo: i ? -11 : -0.25, hi: l + (j ? 11 : 0.25), w, f }; });
// dormers of the bake: middle, on which wall ('a' = a wall across the east axis). They all go; the lidar's are in SET
const DORMER = [...[-6.6, 1.25, 9.1].map((x) => ['b', -58.3, x]), ...[-12.7, 11.3].flatMap((w) => [-55.5, -47.75].map((x) => ['a', w, x])), ...[-37.4, -29.6, -21.75, -13.9, 16.75, 24.6, 32.3].map((x) => ['b', -46.7, x]), ...[36.1, 43.9].map((x) => ['b', -42.1, x]),
  ...[-49.1, 49.1].flatMap((w) => [-36.75, -28.9].map((x) => ['a', w, x])), ...[-44.25, -37.9, 37.9, 44.25].map((x) => ['b', -23.8, x]), ...[-15, 11.1].map((x) => ['b', -22.5, x]), ...[-12.6, 12.6].map((x) => ['b', 0.9, x])]
  .map(([k, w, x]) => { const q = k === 'a' ? [w, x] : [x, w]; return [k === 'a' ? 1 : 0, x, EDGE.filter((e) => Math.abs((q[0] - e.a) * e.n[0] + (q[1] - e.b) * e.n[1]) < 0.05 && Math.abs(e.n[k === 'a' ? 0 : 1]) > 0.9)[0]]; });

const TURRET = (a, b) => Math.abs(Math.abs(a) - 20) < 1.95 && b > -24.7 && b < -20.5;
const behind = (e, a, b) => (e.a - a) * e.n[0] + (e.b - b) * e.n[1];
const inDrum = (a, b) => Math.abs(a + 0.4) < 10.9 && b > -44 && b < -22.6, gableC = (a, b) => Math.abs(a) < 4.45 && b > 1.9 && b < 3.7, gableB = (a, b) => Math.abs(Math.abs(a) - 26.95) < 5.3 && b > -19.4 && b < -18.1, sideBay = (a, b) => Math.abs(a) > 16.4 && b > -11.2 && b < -4.4, cap = (a, b) => Math.abs(Math.abs(a) - 27) < 8 && b > -47 && b < -19;
const baked = (a, b) => DORMER.some(([k, x, e]) => { const o = behind(e, a, b); return Math.abs((k ? b : a) - x) < 1.3 && o > -0.5 && o < 4; });
// the hipped roof over the front stem, whose eave stood 0.9 m clear of its cornice: its faces, rolls and side boards (heights as baked)
const stem = (P, slate) => P.every(([a, b]) => Math.abs(a) < 9.3 && b > -13.2 && b < 3.1) && (P.some(([a, b, y]) => Math.abs(a) < 0.25 && Math.abs(b + 6.5) < 0.3 && y > 30.6) || (slate ? P.some(([a, b, y]) => Math.abs(Math.abs(a) - 6.1) < 0.2 && Math.abs(b + 0.2) < 0.4 && y > 25) : P.every(([a, b, y]) => Math.abs(Math.abs(a) - 9) < 0.2 && b > -1.2 && y > 20.8 && y < 25.6)));
// what goes: slate, decks and their edges, the drum's lower storey and its slate skirt, the pointed gables with all that is on them (heights as baked)
function gone(P, c) {
  const y0 = Math.min(P[0][2], P[1][2], P[2][2]), y1 = Math.max(P[0][2], P[1][2], P[2][2]), slate = /^slate/.test(c), brick = c === 'brick', all = (f) => P.every(([a, b]) => f(a, b)); if (c === 'plain' && y0 > 4.6 && y1 < 8.6 && P.every(([a, b]) => COLUMNS.some(([p, q]) => Math.abs(Math.abs(a) - p) < 0.31 && Math.abs(b - q) < 0.31))) return true; // thicker ones are new
  if (c === 'plain' && y1 < 5 && all((a, b) => a < -7.4 && a > -9.2 && b > 7.7)) return true; // one black lamp; the two grey ones are new (mainparts.js)
  if (c === 'lime' && y0 > 5.1 && y1 < 5.33 && !all((a, b) => Math.abs(a) < 9.2 && b > 3.3) && (y0 < 5.25 || [0, 1].some((k) => Math.max(P[0][k], P[1][k], P[2][k]) - Math.min(P[0][k], P[1][k], P[2][k]) > 1.7))) return true; // a string course that is not there
  if (c === 'lime' && y0 > 5.1 && y1 < 6.1 && all((a, b) => Math.abs(a) < 3.75 && b > 2.9 && b < 3.2)) return true; // it ran across the door
  if (y0 < 19.2) return false; if (c === 'glass' && y0 > 37.3 && y1 < 43 && all((a, b) => inDrum(a, b) && Math.abs(Math.abs(a + 0.4) - Math.abs(b + 33.1)) < 2)) return true; // blind niches on the oblique sides of the drum
  if (all(inDrum) && (y1 < 37.32 || (y0 > 37.2 && y1 < 39 && P.every(([a, b]) => Math.hypot(a + 0.4, b + 33.1) > 7.35)) || (y0 > 45.2 && y1 < 45.76 && c === 'plain' && P.every(([a, b]) => { const u = Math.abs(a + 0.4), v = Math.abs(b + 33.1), r = Math.max(u, v, (u + v) * S2); return r > 5.7 && r < 6.2; })))) return true; // its urns stand on the storey below, the gutter of the Dome is new
  if (brick) return (all(gableC) && P.some((p) => p[1] > 3.03)) || (all(gableB) && P.some((p) => p[1] > -18.66));
  if (all(gableC) && (y0 > 21.75 || (c === 'lime' && (y0 > 21.4 || P.every((p) => p[1] > 2.95))))) return true;
  if (all(gableB) && (y1 > 21.32 || (c === 'lime' && y0 > 19.4))) return true;
  if (!slate && y0 > 26.7 && all((a, b) => Math.abs(a) < 0.7 && b > -7.4 && b < 4)) return true;                                     // rolls and finials of the front gable and stem
  if ((slate || c === 'plain') && y0 > 20.8 && stem(P, slate)) return true;
  if (slate && all((a, b) => Math.abs(a) < 4.1 && b > -4.8 && b < 3.6)) return true;
  if (y0 > 21.25 && all(cap) && !P.some(([a, b]) => TURRET(a, b))) return true;                                                    // the two cross roofs, their rolls and irons
  if (y0 > 21.25 && y1 < 27 && !P.some(([a, b]) => TURRET(a, b)) && all(baked)) return true; if (y0 < 20.9 || y1 > (slate ? 25.75 : 26.6) || !(slate || c === 'plain')) return false;
  if (!slate && y0 > 25.2 && y1 - y0 < 0.03 && y1 < 25.7) return true;                                                           // the deck
  if (!slate && y0 > 25.15 && y1 - y0 < 0.95 && Math.max(...[0, 1].map((k) => Math.max(P[0][k], P[1][k], P[2][k]) - Math.min(P[0][k], P[1][k], P[2][k]))) > 3) return true; // its rails
  if (!slate && y1 < 22.35 && all((a, b) => Math.abs(a) < 9.4 && b > -1.9)) return false;                                      // cornice of the front stem
  if (all(sideBay)) return y1 > 21.45;
  if (all(TURRET)) return false; return true;
}
function move(p, n, c) {
  const [a, b, y] = p; if (inDrum(a, b) && y > 37.2 && y < 46.35 && c !== 'gold') { const k = 1 + 0.08 * Math.min(1, Math.max(0, (46.3 - y) / 1.6)); p[0] = (a + 0.4) * k; p[1] = (b + 33.1) * k - 32.8; p[2] = along(DRUMY, y); return; }
  if (inDrum(a, b) && y > 37.2) {
    if (c === 'gold') { const u = a + 0.4, v = b + 33.1, k = look(DOME, y) / look(DOMED, y), e = 0.15, h = Math.hypot(n[0], n[1]); p[0] = u * k; p[1] = v * k - 32.8; // its shell: rounder shoulders on a wider foot
      if (h > 0.05 && y < 52.6) { const f = (look(DOME, Math.min(52.72, y + e)) - look(DOME, Math.max(45.4, y - e))) / (2 * e), l = Math.hypot(1, f); n[0] *= 1 / (h * l); n[1] *= 1 / (h * l); n[2] = -f / l; return true; } }
    else { p[0] = a + AX[0]; p[1] = b + AX[1]; } return; }
  if (c === 'plain' && y > 3.6 && y < 4.1 && b > 6 && b < 6.1 && Math.abs(a) > 3.1 && Math.abs(a) < 6) p[1] = 5.95; // ceiling behind the arches under the porch, not in front of them
  if (c === 'plain' && y > 8.95 && y < 12 && b > 2.15 && b < 3.31 && Math.abs(a) > 7.3 && Math.abs(a) < 9.4) return; // the rail on the porch, where it runs back to the wall
  if (c === 'plain' && y > 8.5 && y < 8.6 && b > 1.95 && b < 3.16 && Math.abs(a) < 8 && !(Math.abs(a) > 2.7 && Math.abs(a) < 6.74)) { p[2] = 9.06; return; } // the piers on the wall go up to the ceiling
  if (y < 0.96 || y > 34 || inDrum(a, b) && y > 24.9) return;
  if (c === 'brick' && y > 21.3 && gableC(a, b)) { p[2] = 20.1; return; } if (c === 'brick' && y > 20.6 && gableB(a, b)) { p[2] = 19.4; return; } // the pointed walls are new
  p[2] = height(a, b, y);
}

const root = (c) => c.map((x) => Math.sqrt(x / 4)), WHITE = root([1, 1, 1]), LEAD = root([0.111, 0.118, 0.138]), IRON = root([0.045, 0.042, 0.040]), UV = [0.41667, 0.41667];
// ---- the new roof: blocks with sloping sides that run into each other. Sides: point on the eave, way out, where the slope starts behind the edge; `off`: how far a side inside the building reaches, not drawn
const SLOPE = 0.92, FOOT = 20.02, DECK = 24.8, PEAK = 27.9, S2 = Math.SQRT1_2, side = (a, b, na, nb, f, open = true) => ({ a, b, n: [na, nb], f, open });
const rect = (a0, a1, b0, b1, w, e, n, s) => [side(a0, 0, -1, 0, w ?? 0, w !== null), side(a1, 0, 1, 0, e ?? 0, e !== null), side(0, b0, 0, -1, n ?? 0, n !== null), side(0, b1, 0, 1, s ?? 0, s !== null)];
const BLOCKS = [
  [...rect(-49.1, 49.1, -42.1, -23.8, 0.8, 0.8, 1.9, 0.8), ...[-1, 1].flatMap((e) => [side(e * 47.4, -40.4, e * S2, -S2, 1.9), side(e * 47.65, -25.35, e * S2, S2, 0.8)])],
  rect(-40.4, 35.7, -46.7, -34, 6.1, 1.9, 1.9, null),
  rect(-36.1, -16.1, -46.7, -18.9, 1.9, 3.7, 1, 1), rect(16.1, 36.1, -46.7, -18.9, 3.7, 1.9, 1, 1),
  rect(-20, 20, -35, -22.5, null, null, null, 0.8), rect(-9.9, 9.9, -35, -10, 1.4, 1.4, null, null),
  rect(-17.8, 17.8, -15.7, 0.9, 1.9, 1.9, 1.9, 1.2), rect(-12.7, 11.3, -58.3, -38, 1.9, 1.3, 1.9, null),
];
const rise = (s, a, b) => (s.open ? FOOT + ((s.a - a) * s.n[0] + (s.b - b) * s.n[1] - s.f) / SLOPE : (s.a - a) * s.n[0] + (s.b - b) * s.n[1] < 0 ? -99 : 99), cut = (B) => (B === BLOCKS[2] || B === BLOCKS[3] ? PEAK : DECK), top = (B, a, b) => B.reduce((h, s) => Math.min(h, rise(s, a, b)), cut(B)); // the cross roofs over the bays rise to a ridge
const clip = (P, f) => P.flatMap((p, i) => { const q = P[(i + 1) % P.length], u = f(p), v = f(q), r = u >= 0 ? [p] : []; if ((u >= 0) !== (v >= 0)) { const t = u / (u - v); r.push(p.map((x, k) => x + (q[k] - x) * t)); } return r; });
const within = (P, B, not) => { for (const s of B) if (s !== not) P = clip(P, ([a, b, y]) => (s.open ? (s.a - a) * s.n[0] + (s.b - b) * s.n[1] - s.f - (y - FOOT) * SLOPE : (s.a - a) * s.n[0] + (s.b - b) * s.n[1])); return P; };
const fan = (M, P, col, r, k) => { for (let i = 1; i + 1 < P.length; i += 2) face(M, [P[0], P[i], P[i + 1], P[Math.min(i + 2, P.length - 1)]], col, r, k); };
/** The slate and the lead, zinc and iron on it. R, L: Meshes of halls.js for 'slate' and 'plain'; l: level of detail */
export function roofs(R, L, l) {
  BLOCKS.forEach((B, n) => { const DECK = cut(B);
    const rest = BLOCKS.filter((q) => q !== B), seen = (p) => rest.every((q) => top(q, p[0], p[1]) < p[2] - 0.03), edges = [];
    for (const s of B) if (s.open) { const t = [s.n[1], -s.n[0]], at = (x, y) => { const d = s.f + (y - FOOT) * SLOPE; return [(s.n[0] ? s.a : 0) + t[0] * x - s.n[0] * d, (s.n[1] ? s.b : 0) + t[1] * x - s.n[1] * d, y]; }, o = Math.abs(s.n[0] * s.n[1]) > 0.1; // walls run along an axis: only the bevelled corners keep both numbers of their point
      const P = within([at(o ? -9 : -99, FOOT), at(o ? 9 : 99, FOOT), at(o ? 9 : 99, DECK), at(o ? -9 : -99, DECK)], B, s); if (P.length < 3) continue; fan(R, P, WHITE, 0.7, UV);
      P.forEach((p, i) => { const q = P[(i + 1) % P.length]; if (p[2] + q[2] > FOOT * 2 + 0.1 && Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.3 && (p[2] > DECK - 0.01 && q[2] > DECK - 0.01 ? 1 : p[0] * 7 + p[1] < q[0] * 7 + q[1])) edges.push([p, q]); }); }
    fan(L, within([[-99, 99, DECK], [99, 99, DECK], [99, -99, DECK], [-99, -99, DECK]], B, null), LEAD, 0.8, UV);
    const runs = ([p, q], f) => { const len = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), N = Math.ceil(len / 0.4), at = (i) => p.map((x, k) => x + (q[k] - x) * i / N); let from = -1; for (let i = 0; i <= N; i++) { const on = i < N && seen(at(i + 0.5)); if (on && from < 0) from = i; if (!on && from >= 0) { f(at(from), at(i)); from = -1; } } };
    if (l < 3) for (const e of edges) if (e.every((p) => p[2] > DECK - 0.01) && DECK < PEAK) runs(e, (p, q) => crest(L, p, q, l)); // iron cresting round the decks
    if (l > 1) return;
    for (const e of edges) runs(e, (p, q) => roll(L, p, q)); // lead on the hips and round the deck, where no other roof covers them
  });
}
const roll = (L, p, q) => { const d = [q[0] - p[0], q[1] - p[1]], k = Math.hypot(...d) || 1, w = [-d[1] / k * 0.09, d[0] / k * 0.09], at = (P, e, h) => [P[0] + w[0] * e, P[1] + w[1] * e, P[2] + h]; for (const e of [1, -1]) put(L, [at(p, e, -0.06), at(q, e, -0.06), at(q, 0, 0.08), at(p, 0, 0.08)], [w[0] * e, w[1] * e, 0.05], IRON, 0.6); };
// Dormers where the lidar shows them (20): middle of the front (a, b), way out, half width, tip, lights. In the front as photographed; the others are taken to be alike
const SET = [...[-1, 1].flatMap((e) => [[e * 48.15, -32.3, e, 0, 0.92, 24.4, 1], [e * 40.2, -24.5, 0, 1, 1.35, 24.5, 2], [e * 13.85, -23.2, 0, 1, 0.92, 24.3, 1], [e * 11.6, -13.6, 0, -1, 0.92, 24.4, 1], [e * 9.25, -18.25, e, 0, 0.92, 23.6, 1], [e * 11.45, -0.35, 0, 1, 0.95, 24.7, 1], [e * 27.0, -44.75, 0, -1, 1.35, 25.3, 2], [e * 17.6, -44.2, 0, -1, 0.92, 24.4, 1]]), [40.1, -39.9, 0, -1, 0.92, 24.4, 1], [-40.4, -39.9, 0, -1, 0.92, 24.4, 1], [5.3, -55.4, 0, -1, 0.92, 24.2, 1], [-5.4, -55.5, 0, -1, 0.92, 24.2, 1]];
const EAVE = [9.15, 3.05, -16.05, 21.3], TIP = [0, -6.5, 29.8]; // hip roof over the front stem: its cornice is 1.3 m higher than the sides'
/** Everything on the roofs. B 'brick', R 'slate', L 'plain', G 'glass' */
export function dormers(B, R, L, G, l) {
  const [A, b0, b1, y] = EAVE, c = [[-A, b0, y], [A, b0, y], [A, b1, y], [-A, b1, y]], out = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  c.forEach((p, i) => { const n = c[(i + 1) % 4], [u, v] = out[i]; put(R, [p, n, [0.005, TIP[1], TIP[2]], [-0.005, TIP[1], TIP[2]]], [u, v, 1], WHITE, 0.7, UV); const q = i === 0 ? [[p, [-4.1, b0, y]], [[4.1, b0, y], n]] : i === 2 ? [] : [[p, n].map((x) => [x[0], Math.max(x[1], -2), y])]; for (const [s, t] of q) put(L, [[s[0], s[1], y - 0.34], [t[0], t[1], y - 0.34], [t[0], t[1], y + 0.03], [s[0], s[1], y + 0.03]], [u, v, 0], IRON, 0.6); if (l < 2) roll(L, p, TIP); });
  put(L, [[-A, -2, y - 0.34], [A, -2, y - 0.34], [A, b0, y - 0.34], [-A, b0, y - 0.34]], [0, 0, -1], IRON, 0.7); if (l < 2) cross(L, TIP[0], TIP[1], TIP[2], 1.3);
  for (const e of [-1, 1]) { // hipped roofs over the bays on the sides of the front block (lidar: ridge 23.1)
    const p = (o, s, h) => [e * (17.8 - o), -7.4 + s, h]; put(R, [p(0.1, 2.4, 20.05), p(0.1, -2.4, 20.05), p(1.5, -0.02, 23.1), p(1.5, 0.02, 23.1)], [e, 0, 1], WHITE, 0.7, UV); for (const s of [1, -1]) put(R, [p(5.2, 2.4 * s, 20.05), p(0.1, 2.4 * s, 20.05), p(1.5, 0, 23.1), p(5.2, 0, 23.1)], [0, s, 1], WHITE, 0.7, UV);
    const r = [[e * 27, -27.1, 27.86], [e * 27, -38.4, 27.86]]; if (l < 3) crest(L, r[0], r[1], l); if (l < 2) { cross(L, r[0][0], r[0][1], 27.8, 1.5); cross(L, r[1][0], r[1][1], 27.8, 1.5); }
  }
  for (const q of GABLES) gable(B, R, L, G, l, q);
  columns(L, l, along(PORCH, 4.63)); lamps(L, l); drum(L, G, l); for (const q of SET) dormer(R, L, G, l, q, roofTop);
}
/** Tells the panes of the dormers which window they are, as hallwindows.js does for the baked ones: rooms and blinds behind them */
export function furnish(g, THREE) {
  const fr = (x) => x - Math.floor(x), h1 = (id) => { let q = [fr((id + 1.5) * 0.1031), fr(20.5 * 0.1030), fr((id + 1.5) * 0.0973)]; const d = q[0] * (q[1] + 33.33) + q[1] * (q[2] + 33.33) + q[2] * (q[0] + 33.33); q = q.map((x) => x + d); return fr((q[0] + q[1]) * q[2]); }, dark = []; for (let i = 11; dark.length < 40; i += 37) { const h = h1(i % 3989); if (h > 0.68 && h < 0.97) dark.push(i % 3989); } // rooms without a blind or curtain (mH and nP in hallwindows.js): white ones shone out of the slate
  const p = g.attributes.position, n = p.count, A = new Float32Array(n * 4), S = new Float32Array(n * 2);
  for (let i = 0; i < n; i += 4) {
    const x = [0, 1, 2, 3].map((k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]), e = [0, 1, 2].map((k) => x[1][k] - x[0][k]), f = [0, 1, 2].map((k) => x[3][k] - x[0][k]), nx = e[1] * f[2] - e[2] * f[1], nz = e[0] * f[1] - e[1] * f[0], h = Math.hypot(nx, nz) || 1, us = x.map((q) => (q[0] * nz - q[2] * nx) / h), ys = x.map((q) => q[1]), u0 = Math.min(...us), y0 = Math.min(...ys), w = Math.max(...us) - u0, t = Math.max(...ys) - y0;
    for (let k = 0; k < 4; k++) { A.set([us[k] - u0, ys[k] - y0, w, t], (i + k) * 4); S.set([dark[(i >> 2) % dark.length], 2], (i + k) * 2); }
  }
  g.setAttribute('aWin', new THREE.BufferAttribute(A, 4)); g.setAttribute('aWinS', new THREE.BufferAttribute(S, 2)); return g;
}
// a fitting that stood on the baked deck (plan x, y, height): its new height, or null where the deck no longer reaches
export function onDeck(x, y, h) {
  if (h < 25) return h; const c = Math.cos(0.0412241), s = Math.sin(0.0412241), a = (x - 19.4) * c + (y + 28.5) * s, b = (x - 19.4) * s - (y + 28.5) * c, room = [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]];
  return h > 26.5 || room.every(([p, q]) => BLOCKS.some((B) => top(B, a + p, b + q) > DECK - 0.02)) ? (h > 26.5 ? height(a, b, h) : DECK) : null;
}
const byte = (c) => c.map((x) => Math.round(x * 255)), like = (v, o, r, g, b) => Math.abs(v[o] - r) < 3 && Math.abs(v[o + 1] - g) < 3 && Math.abs(v[o + 2] - b) < 3;
export function mainRoof(m, v, ix, l = 2) {
  if (m.c === 'plain') { // the drum: stone-coloured sheet metal round blue-grey panels
    const s = new Uint16Array(v.buffer, v.byteOffset), q = m.s / 65535, tan = byte(DRUM), grey = byte(GREY); for (let i = 0; i < m.n; i++) { const y = m.lo[1] + s[i * 10 + 1] * q, o = i * 20 + 16; if (y < 37.2 || y > 46.4 || !inDrum(...toHero(m.lo[0] + s[i * 10] * q, -(m.lo[2] + s[i * 10 + 2] * q)))) continue; if (like(v, o, 70, 62, 51)) v.set(tan, o); else if (like(v, o, 42, 38, 32) || like(v, o, 30, 30, 31)) v.set(grey, o); }
  }
  if (m.c === 'lime') { const s = new Uint16Array(v.buffer, v.byteOffset), q = m.s / 65535; for (let i = 0; i < m.n; i++) if (m.lo[1] + s[i * 10 + 1] * q < 6) { const [a, b] = toHero(m.lo[0] + s[i * 10] * q, -(m.lo[2] + s[i * 10 + 2] * q)); if (Math.abs(a) < 3.7 && b > 5.88 && b < 14.6) v.set([122, 122, 121], i * 20 + 16); } } // copings and feet of the steps: the pale stone of the rest
  if (m.c === 'plain') { const s = new Uint16Array(v.buffer, v.byteOffset), q = m.s / 65535; for (let i = 0; i < m.n; i++) { const y = m.lo[1] + s[i * 10 + 1] * q; if (y < 8.5 || y > 9.35) continue; const c = frontPaint(...toHero(m.lo[0] + s[i * 10] * q, -(m.lo[2] + s[i * 10 + 2] * q)), y); if (c) v.set(byte([0, 1, 2].map((k) => c[k])), i * 20 + 16); } }
  return edit(m, v, ix, move, l < 2 ? (P, c) => frontGone(P, c) || gone(P, c) : gone);
}

// the gutter floor behind the cornice: one sheet under the whole roof (S: Mesh of halls.js, THREE's triangulation)
export function gutter(S, triangulate) {
  const P = EDGE.map((e) => [e.a - e.n[0] * 0.3, e.b - e.n[1] * 0.3]), n = [0, 1, 0], col = [0.075, 0.072, 0.070].map((x) => Math.sqrt(x / 4));
  for (const t of triangulate(P)) { const q = t.map((i) => P[i]), up = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) < 0, r = up ? q : [q[0], q[2], q[1]]; S.tri(r.map(([a, b]) => W([a, b, 20.02])), [n, n, n], r, col, 0.9); }
}
export const roofTop = (a, b) => BLOCKS.reduce((h, B) => Math.max(h, top(B, a, b)), 0); // for checks against the lidar

/** Steps, rails, foot piers, columns and frieze of the front, for the two near levels */
export function* mainFront(Mesh, l) { yield* front(Mesh, l, (y) => along(PORCH, y)); const S = new Mesh(); frontColumns(S, l, along(PORCH, 4.63), COLUMNS); yield ['sand', S.build()]; }
