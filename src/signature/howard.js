// Howard Hall, 1924-25, as photographs show it. Pages looked at (nothing of them is copied): residentiallife.nd.edu howard-hall; tour.nd.edu howard-hall; magazine.nd.edu "Hall Portrait: Howard" ("double archway");
// street pictures of about 2012 for what the newer ones leave out. Roofs, dormers, tower: lidar (USGS 2017); the line of the passage: OpenStreetMap way 723922118.
import { brickTint } from '../halls.js';
import { W } from '../geo.js';
import { TER, baseOf } from '../terrain.js';
import { CONC, OAK, line, spandrel, sweep } from './south.js';
import { DARK, Face, WARM as LIME, WARM_D as LIME_D, gableBay, lean, joinWalls, rect, robed } from './sash.js';

const ID = 152173956, AX = 0.0428, U = [[0, 0], [1, 0], [1, 1], [0, 1]], METAL = [0.085, 0.062, 0.05], VERD = [0.10, 0.165, 0.135], RED = [0.23, 0.13, 0.095], SLATE = [1.22, 1.2, 1.28], shade = (c, k) => c.map((v) => v * k);
const ca = Math.cos(AX), sa = Math.sin(AX), P = (u, v) => [u * ca - v * sa, u * sa + v * ca], L = (x, y) => [x * ca + y * sa, -x * sa + y * ca];
const EAVE = 9.2, ROWS = [1.2, 4.15, 7.1], PAIR = 0.56, WIDE = 0.82, HIGH = 1.55;
const T = { u0: -234.01, u1: -222.5, v0: -245.69, v1: -234.59 }, V = -240.4; // the tower; the middle of the passage
const TWIN = { w: 4.4, pier: 0.9, spring: 1.95, rise: 0.72 };                 // both arches together, the pier between them
export const howardPassage = () => ({ a: P(-222.5, V), b: P(-234.0, V), w: TWIN.w, spring: TWIN.spring, rise: TWIN.rise, twin: true });

// columns of windows in the hall's own frame: [place, 2 a pair or 1 single]. West side from the pictures; east side its middle from them, the rest and the ends assumed
const SIDES = [
  { u: -234.05, c: [[-211.6, 2]] }, { u: -233.91, c: [[-223.6, 2], [-229.0, 2], [-232.5, 1], [-247.6, 2], [-251.9, 1], [-255.2, 2], [-260.3, 1]] }, { u: -222.71, c: [[-224.0, 2], [-229.2, 1], [-232.4, 2], [-248.0, 2], [-251.3, 1], [-256.3, 2], [-261.4, 2]] },
  { v: -208.59, c: [[-230.9, 2], [-224.4, 2], [-220.5, 2], [-215.6, 2]] }, { v: -215.59, c: [[-219.7, 1, 'door'], [-215.8, 2]] },
  { v: -270.99, c: [[-233.6, 2], [-228, 2], [-222.4, 2]] }, { v: -264.09, c: [[-220.7, 2], [-235.7, 1]] },
  { v: -221.59, c: [[-237.6, 1], [-235.2, 1]] }, { v: -214.89, c: [[-236.4, 2]] },
  { u: -212.81, c: [[-212.1, 2]] }, { u: -218.62, c: [[-267.5, 2]] }, { u: -237.61, c: [[-265.2, 1], [-269.8, 1]] }, { u: -238.91, c: [[-216.2, 1], [-220.2, 1]] },
];
const bays = [[-233.91, -226.6], [-233.91, -250.2], [-222.71, -226.25], [-222.71, -253.0]]; // gabled dormers standing on the wall
const eFace = () => new Face(P(T.u1, T.v0), P(T.u1, T.v1)), wFace = () => new Face(P(T.u0, T.v1), P(T.u0, T.v0));
const along = (F, u, v) => { const [x, y] = P(u, v); return (x - F.p[0]) * F.d[0] + (y - F.p[1]) * F.d[1]; };

export function prepareHoward(data) {
  const b = data.buildings.find((q) => q.id === ID); if (!b?.w || !b.passage || b.m.length < 12) return; const base = baseOf(b);
  joinWalls(b, EAVE); b.w = b.w.filter((w) => !(w[6] > 5 && w[5] - w[4] < 0.1)); // the ends of the main roof lie inside the cross gables
  b.tint = brickTint(ID); b.fascia = METAL; b.edge = METAL; b.over = 0.1; b.stone = LIME; b.slate = 1.4; b.par = 0.12; b.halls = 'howard'; b.gabled = [];
  b.plan = (w) => {
    const len = Math.hypot(w[2] - w[0], w[3] - w[1]), p = L(w[0], w[1]), q = L(w[2], w[3]), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], flat = Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1]), at = (k) => (flat ? (k - p[0]) * Math.sign(q[0] - p[0]) : (k - p[1]) * Math.sign(q[1] - p[1])), F = new Face([w[0], w[1]], [w[2], w[3]]);
    if (w[5] > 14 || (w[5] === 14.1)) return 'own'; if (m[0] > T.u0 - 0.2 && m[0] < T.u1 + 0.2 && m[1] > T.v0 && m[1] < T.v1) return 'own';
    if (w[5] < 6 && w[6] > 4) { const annex = m[1] < -240; return annex ? { win: [[len / 2 - 2.1, 1.15, 0.72, 1.35], [len / 2 + 2.1, 1.15, 0.72, 1.35]], belt: null } : { win: [], belt: null, edge: VERD }; }
    if (w[5] < 6 && w[6] > 0) return { win: m[1] < -240 ? [[len / 2 - 0.36, 1.15, 0.5, 1.5], [len / 2 + 0.36, 1.15, 0.5, 1.5]] : [[len / 2, 1.2, 0.6, 1.5]], belt: null, edge: VERD }; // little gables: twin lights in the south, one in the north
    if (w[5] < 7) return { win: m[1] < -240 && len > 8 ? Array.from({ length: 5 }, (_, i) => [len * (i + 0.5) / 5, 1.1, 0.8, 1.4]) : m[1] > -224.7 && flat && m[1] < -223 ? [[at(-237.4), 1.3, 0.5, 1.2]].filter((r) => r[0] > 0.5 && r[0] < len - 0.5) : [], belt: null };
    const d = SIDES.find((r) => (flat ? r.v !== undefined && Math.abs(r.v - p[1]) < 0.3 : r.u !== undefined && Math.abs(r.u - p[0]) < 0.07)), win = [];
    for (const [k, n, kind] of d?.c || []) { const s = at(k); if (s < 0.6 || s > len - 0.6) continue; for (const e of n > 1 ? [-PAIR, PAIR] : [0]) for (const y of ROWS) if (y > w[4] + 0.3 && !(kind && y < 2)) win.push([s + e, y, WIDE, HIGH]); }
    if (!flat) for (const [u, v] of bays) if (Math.abs(u - p[0]) < 0.3) { const s = at(v); if (s > 1.4 && s < len - 1.4 && w[5] === EAVE) b.gabled.push([w.slice(0, 4), s]); }
    return { win, belt: null, edge: VERD, gable: w[6] > 0 ? [[len / 2, 10.3, 0.8, 1.45]] : null };
  };
  const of = (u, v) => b.m.findIndex((m) => { const q = L(m[0], m[1]); return Math.abs(q[0] - u) < 0.6 && Math.abs(q[1] - v) < 0.6; }), put = (i, list) => (i < 0 ? [] : list.map(([k, w, n, c]) => { const m = L(b.m[i][0], b.m[i][1]); return [3, i, b.m[i][4] ? k - m[1] : k - m[0], c * (b.m[i][3] - 0.85), w, 12.25, n]; }));
  b.rf = [...put(of(-228.3, -256.4), [[-261.3, 2.3, 2, 1], [-255.5, 2.3, 2, 1], [-247.3, 1.3, 1, 1], [-247.5, 2.5, 2, -1]]), ...put(of(-228.3, -223.55), [[-232, 2.3, 2, 1], [-223.1, 1.9, 1, 1], [-231.7, 2.5, 2, -1], [-221.0, 2.4, 2, -1]]),
    ...put(of(-223.4, -212.1), [[-230.9, 2.5, 2, 1], [-224.4, 2.5, 2, 1], [-220.5, 2.5, 2, 1], [-220.3, 2.3, 2, -1], [-215.8, 2.3, 2, -1]]), ...put(of(-228.1, -267.5), [[-221.5, 2.3, 2, 1], [-227.9, 2.2, 2, -1], [-224.2, 1.8, 1, -1]]), ...put(of(-233.5, -218.2), [[-236.3, 1.3, 1, -1]])];
}

// what stands in the way inside the passage and before it: the two piers, the buttresses
export function howardSolids(b) {
  const E = eFace(), Q = wFace(), out = [], h = TWIN.pier / 2, box = (F, s0, s1, o0, o1) => out.push([F.xy(s0, o0), F.xy(s1, o0), F.xy(s1, o1), F.xy(s0, o1)]);
  for (const F of [E, Q]) { const c = along(F, F === E ? T.u1 : T.u0, V); box(F, c - h, c + h, -0.5, 0.1); for (const e of [-1, 1]) box(F, ...[c + e * TWIN.w / 2, c + e * (TWIN.w / 2 + 0.75)].sort((p, q) => p - q), 0, 0.5); } return out;
}

// letters of our own: strokes on a grid of 4 by 6
const GLYPH = { H: [[0, 0, 0, 6], [4, 0, 4, 6], [0, 3, 4, 3]], O: [[1, 0, 3, 0], [3, 0, 4, 1.5], [4, 1.5, 4, 4.5], [4, 4.5, 3, 6], [3, 6, 1, 6], [1, 6, 0, 4.5], [0, 4.5, 0, 1.5], [0, 1.5, 1, 0]], W: [[0, 6, 1, 0], [1, 0, 2, 4], [2, 4, 3, 0], [3, 0, 4, 6]], A: [[0, 0, 2, 6], [2, 6, 4, 0], [0.8, 2.2, 3.2, 2.2]], R: [[0, 0, 0, 6], [0, 6, 3, 6], [3, 6, 4, 5], [4, 5, 4, 4], [4, 4, 3, 3], [3, 3, 0, 3], [2, 3, 4, 0]], D: [[0, 0, 0, 6], [0, 6, 2.6, 6], [2.6, 6, 4, 4.4], [4, 4.4, 4, 1.6], [4, 1.6, 2.6, 0], [2.6, 0, 0, 0]], L: [[0, 6, 0, 0], [0, 0, 3.6, 0]] };
function cut(gb, F, s, y, o, text, h, col) {
  const k = h / 6, w = k * 5.6; let x = s - (text.length * w - k * 1.6) / 2; for (const c of text) { for (const [a, b, d, e] of GLYPH[c] || []) { const l = Math.hypot(d - a, e - b) || 1, n = [-(e - b) / l * 0.3, (d - a) / l * 0.3], q = (i, j, m) => F.P(x + (i + n[0] * m) * k, o, y + (j + n[1] * m) * k); gb.quad(q(a, b, -1), q(d, e, -1), q(d, e, 1), q(a, b, 1), ...U, col); } x += w; }
}

export function drawHoward(b, gbs, tint) {
  if (b.halls !== 'howard') return; gbs = lean(gbs); const { trim, plain } = gbs, fine = gbs.fine || trim, base = baseOf(b), p = b.passage;
  const done = new Set(); for (const [w, s] of b.gabled) { const F = new Face([w[0], w[1]], [w[2], w[3]]), k = F.xy(s).map((v) => v.toFixed(1)).join(); if (done.has(k)) continue; done.add(k); gableBay(gbs, F, s, 1.25, 0.12, EAVE - 0.4, EAVE, 12.1, 13.45, 1.4, [-0.52, 0.52].map((e) => [e, 10.05, 0.8, HIGH]), tint, SLATE, VERD); }
  // ---- the tower
  const E = eFace(), Q = wFace(), top = 16, roof = 14.1, floor = (F, c) => TER.h(...F.xy(c, 0.2)) - base + 0.03, h = TWIN.w / 2, half = TWIN.pier / 2, r = (h - half) / 2;
  const rows4 = [...ROWS, 10.1];
  for (const F of [E, Q]) {
    const east = F === E, c = along(F, east ? T.u1 : T.u0, V), g = floor(F, c), sp = p.spring, win = [], lights = [-1.5, -0.72, 0.72, 1.5].map((e) => [c + e, east ? 4.75 : 4.3, 0.56, 1.45]);
    for (const s of [1.35, F.L - 1.35]) for (const y of rows4) win.push([s, y, WIDE, HIGH]); for (const e of [-0.6, 0.6]) for (const y of rows4.slice(2)) win.push([c + e, y, WIDE, HIGH]);
    F.pierce(plain, 0, F.L, -1.5, roof + 0.3, [...win.map(rect), [c - h, -1.5, c + h, 6.6]], 0, tint, true); for (const q of win) F.sash(gbs, q);
    // the double arch: moulded stone, five bosses to an arch, two carved squares above it; the brick pier with its lamp
    const field = 3.62, o = -0.02; for (const e of [-1, 1]) {
      const m = c + e * (half + r), l = (k) => line(r, sp, TWIN.rise, g - 0.3, k), open = (k) => line(r, sp, TWIN.rise, null, k);
      sweep(trim, F, m, [[0, -0.5], [0, -0.2], [0.06, -0.18], [0.09, -0.11], [0.27, -0.1], [0.30, -0.045], [0.33, 0.012], [0.38, 0.018], [0.41, o]], open); spandrel(trim, F, m, open(0.36), field, o, LIME);
      { const a = open(0.08), z = open(0.385), J = shade(LIME_D, 0.5); for (let i = 1; i < a.length - 1; i += 2) { const p = a[i], q = z[i], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, k = [-(q[1] - p[1]) / d * 0.006, (q[0] - p[0]) / d * 0.006], at = (v, t) => [p[0] + (q[0] - p[0]) * v + k[0] * t, p[1] + (q[1] - p[1]) * v + k[1] * t], put = (u, v, o0, o1) => { const P4 = [[u, -1, o0], [u, 1, o0], [v, 1, o1], [v, -1, o1]].map(([w, t, e]) => { const c1 = at(w, t); return F.P(m + c1[0], e, c1[1]); }); fine.quad(...P4, ...U, J); fine.quad(...P4.reverse(), ...U, J); }; put(0.03, 0.6, -0.108, -0.097); put(0.6, 1, -0.05, 0.022); } } // the joints between the stones of the arch
      for (const k of [-1, 1]) { const s = m + k * r; plain.quad(...((a) => (k > 0 ? a.reverse() : a))([F.P(s, -0.5, g - 0.3), F.P(s, o, g - 0.3), F.P(s, o, sp), F.P(s, -0.5, sp)].reverse()), [0, 0], [0.3, 0], [0.3, 1.4], [0, 1.4], tint); }
      { const a = open(0.17); for (const i of [2, 5, 9, 13, 16]) { const [x, y] = a[i]; F.box(fine, m + x - 0.055, m + x + 0.055, -0.1, -0.01, y - 0.055, y + 0.055, LIME); leaf(fine, F, m + x, y, 0.0, 0.085, i); } }
      for (const k of [-0.52, 0.52]) { const s = m + k, y = 3.36; F.box(fine, s - 0.2, s + 0.2, o, o + 0.05, y - 0.2, y + 0.2, LIME); F.flat(fine, s - 0.165, s + 0.165, y - 0.165, y + 0.165, o + 0.053, LIME_D); leaf(fine, F, s, y, o + 0.06, 0.15, (e + 1) / 2 * 2 + (k > 0)); }
    }
    F.box(plain, c - half, c + half, -0.5, 0.02, g - 0.4, sp + 0.2, tint, true); F.box(trim, c - half, c + half, -0.5, 0.05, sp + 0.2, field, LIME); for (const y of [2.5, 2.95]) F.box(fine, c - half, c + half, 0.05, 0.052, y, y + 0.02, shade(LIME_D, 0.6)); F.box(trim, c - half - 0.02, c + half + 0.02, -0.5, 0.07, 1.1, 1.25, LIME); lamp(gbs, F, c, 0.05, 2.35);
    for (const e of [-1, 1]) { // buttresses of brick on either side, with stone mould and gabled caps
      const s = [c + e * h, c + e * (h + 0.72)].sort((a, d) => a - d), H = east ? 6.6 : 7.0; F.box(plain, ...s, 0, 0.5, -1.5, H, tint, true); F.box(trim, s[0] - 0.05, s[1] + 0.05, 0, 0.56, 1.1, 1.25, LIME); const m = (s[0] + s[1]) / 2;
      if (east) { F.box(trim, s[0] - 0.03, s[1] + 0.03, 0, 0.42, H, H + 0.25, LIME); F.box(trim, ...s, 0, 0.22, H + 0.25, H + 0.5, LIME_D); } else { F.box(trim, s[0] - 0.04, s[1] + 0.04, 0, 0.55, H - 0.55, H, LIME); const A = (x, u, y) => F.P(m + x * 0.42, u, y), y0 = H, y1 = H + 0.75; trim.tri(A(-1, 0.55, y0), A(1, 0.55, y0), A(0, 0.55, y1), U[0], U[1], U[2], LIME); trim.quad(A(1, 0.55, y0), A(1, 0, y0), A(0, 0, y1), A(0, 0.55, y1), ...U, LIME); trim.quad(A(-1, 0, y0), A(-1, 0.55, y0), A(0, 0.55, y1), A(0, 0, y1), ...U, LIME); }
    }
    // the stone band over the arches: four lights; in the west a figure on a corbel, in the east a shallow canted front with the hall's name
    const low = field, high = 6.6, f = east ? 0.3 : 0.02; F.pierce(trim, c - h, c + h, low, high, lights.map(rect), 0, LIME); for (const q of lights) F.sash(gbs, q, -0.01);
    if (east) {
      const band = (y0, y1, a, d, col) => { const x = [[-h, 0], [-h + 0.55, a], [h - 0.55, a], [h, 0]], z = [[-h, 0], [-h + 0.55, d], [h - 0.55, d], [h, 0]]; for (let i = 0; i < 3; i++) trim.quad(F.P(c + x[i][0], x[i][1], y0), F.P(c + x[i + 1][0], x[i + 1][1], y0), F.P(c + z[i + 1][0], z[i + 1][1], y1), F.P(c + z[i][0], z[i][1], y1), ...U, col); };
      band(low - 0.06, low, 0.02, f, LIME_D); band(low, low + 0.12, f + 0.06, f + 0.06, LIME); band(low + 0.12, low + 0.2, f + 0.06, f, LIME_D); band(low + 0.2, 4.42, f, f, LIME); band(4.42, 4.5, f, f + 0.08, LIME_D); band(4.5, 4.6, f + 0.08, f + 0.08, LIME); band(4.6, 4.7, f + 0.08, 0.02, LIME); cut(fine, F, c, low + 0.32, f + 0.004, 'HOWARD HALL', 0.36, shade(LIME_D, 0.6));
      for (let i = 0; i < 7; i++) { const s = c - 1.5 + i * 0.5; F.box(fine, s - 0.045, s + 0.045, f + 0.08, f + 0.12, 4.5, 4.6, shade(LIME, 0.9)); }
    } else {
      F.box(trim, c - h, c + h, 0, 0.08, low, low + 0.14, LIME); F.box(trim, c - h, c + h, 0, 0.06, high - 0.1, high + 0.08, LIME); for (let k = 0; k < 3; k++) F.box(trim, c - 0.12 - k * 0.08, c + 0.12 + k * 0.08, 0, 0.14 + k * 0.1, 3.75 + k * 0.15, 3.9 + k * 0.15, LIME); robed(fine, F, c, 0.2, 4.2, 1.6, LIME); F.box(trim, c - 0.26, c + 0.26, 0, 0.42, 6.0, 6.3, LIME); F.box(fine, c - 0.16, c + 0.16, 0, 0.32, 6.3, 6.7, LIME);
    }
    // two weak pilasters of light between the pairs are only sills in the pictures: nothing drawn
    // ---- the head: a string course, brick battlements
    F.box(trim, -0.06, F.L + 0.06, 0, 0.08, roof + 0.3, roof + 0.44, LIME); const parapet = (s0, s1, y1) => { F.box(plain, s0, s1, -0.35, 0, roof - 0.1, y1, tint, true, true); F.box(trim, s0 - 0.03, s1 + 0.03, -0.4, 0.05, y1, y1 + 0.1, METAL); };
    if (!east) { parapet(0, F.L / 2 - 0.2, top); parapet(F.L / 2 + 0.2, F.L, top); F.box(plain, F.L / 2 - 0.2, F.L / 2 + 0.2, -0.35, 0, roof - 0.1, top - 1, tint, true, true); }
    else { const x = F.L - 3.85, n = 3, step = x / n; for (let i = 0; i < n; i++) { parapet(i * step, (i + 1) * step - 0.3, top); F.box(plain, (i + 1) * step - 0.3, (i + 1) * step, -0.35, 0, roof - 0.1, top - 0.75, tint, true, true); }
      F.box(plain, x, F.L, -3.9, 0, roof - 0.1, 17.35, tint, true, true); F.box(trim, x - 0.04, F.L + 0.04, -3.94, 0.05, 17.35, 17.45, METAL); disc(trim, fine, F, x + 1.92, 16.0, 0.82, 0.02); }
  }
  for (const F of [new Face(P(T.u0, T.v0), P(T.u1, T.v0)), new Face(P(T.u1, T.v1), P(T.u0, T.v1))]) { F.pierce(plain, 0, F.L, -1.5, roof, [], 0, tint, true); F.box(plain, 0, F.L, -0.35, 0, roof, top, tint, true, true); F.box(trim, -0.03, F.L + 0.03, -0.4, 0.05, top, top + 0.1, METAL); F.box(trim, 0, F.L, 0, 0.08, roof + 0.3, roof + 0.44, LIME); }
  passage(b, gbs, tint); ends(b, gbs, tint);
}

// generic carvings: leaf, bird, flower, head, each a few flat facets
function leaf(gb, F, s, y, o, r, kind) {
  const q = (a, d, z = 0) => F.P(s + a * r, o + z * r, y + d * r), t = (...a) => gb.tri(...a, U[0], U[1], U[2], shade(LIME, 0.95)); kind = Number(kind) % 4;
  if (kind === 0) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, c = (i + 0.7) / 6 * 6.283; t(q(0, 0, 0.5), q(Math.cos(a), Math.sin(a)), q(Math.cos(c), Math.sin(c))); }
  else if (kind === 1) { t(q(-0.9, 0.3), q(0.1, -0.7), q(0.1, 0.5, 0.5)); t(q(0.1, -0.7), q(0.9, -0.2), q(0.1, 0.5, 0.5)); t(q(0.0, 0.4, 0.4), q(0.7, 0.4), q(0.35, 0.95, 0.3)); }
  else if (kind === 2) for (const e of [-1, 1]) for (let i = 0; i < 3; i++) { const a = [q(0, -0.8 + i * 0.5, 0.4), q(e * 0.9, -0.5 + i * 0.5), q(0, -0.3 + i * 0.5, 0.4)]; t(...(e > 0 ? a : a.reverse())); }
  else for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, c = (i + 1) / 6 * 6.283; t(q(0, 0.05, 0.7), q(Math.cos(a) * 0.62, Math.sin(a) * 0.85), q(Math.cos(c) * 0.62, Math.sin(c) * 0.85)); }
}
// a round stone with a ring and a plain flower
function disc(trim, fine, F, s, y, r, o) { const n = 20, ring = (a, b, o0, o1, col, gb) => { for (let i = 0; i < n; i++) { const p = (k, u, z) => { const w = k / n * 6.2832; return F.P(s + Math.cos(w) * u, z, y + Math.sin(w) * u); }; gb.quad(p(i, b, o1), p(i + 1, b, o1), p(i + 1, a, o0), p(i, a, o0), ...U, col); } }; ring(0, r, o, o, LIME_D, trim); ring(r * 0.84, r, o + 0.05, o + 0.05, LIME, trim); ring(r, r + 0.02, o + 0.05, 0, LIME, trim); for (let i = 0; i < 8; i++) { const w = i / 8 * 6.2832; leaf(fine, F, s + Math.cos(w) * r * 0.45, y + Math.sin(w) * r * 0.45, o + 0.02, r * 0.24, 0); } leaf(fine, F, s, y, o + 0.02, r * 0.26, 0); }

// the lantern: five-sided, dark metal, on a bracket
function lamp({ trim, fine = trim }, F, s, o, y) {
  const c = o + 0.24, at = (k, z, i) => { const a = (i / 5) * 6.2832 + 0.3; return F.P(s + Math.cos(a) * k, c + Math.sin(a) * k, z); }, tube = (gb, k0, y0, k1, y1, col) => { for (let i = 0; i < 5; i++) gb.quad(at(k0, y0, i + 1), at(k0, y0, i), at(k1, y1, i), at(k1, y1, i + 1), ...U, col); };
  F.box(trim, s - 0.09, s + 0.09, o, o + 0.05, y - 0.35, y + 0.05, DARK); F.box(trim, s - 0.03, s + 0.03, o, c, y - 0.05, y, DARK); tube(trim, 0.03, y - 0.08, 0.1, y, DARK); tube(trim, 0.1, y, 0.17, y + 0.5, [0.60, 0.58, 0.52]); tube(trim, 0.2, y + 0.5, 0.05, y + 0.66, DARK); tube(fine, 0.03, y + 0.66, 0.005, y + 0.88, DARK);
  for (let i = 0; i < 5; i++) for (const z of [0, 1]) { const a = (i / 5) * 6.2832 + 0.3, k = 0.115 + z * 0.045; F.box(fine, s + Math.cos(a) * k - 0.014, s + Math.cos(a) * k + 0.014, c + Math.sin(a) * k - 0.014, c + Math.sin(a) * k + 0.014, y + z * 0.25, y + 0.25 + z * 0.3, DARK); }
}

// inside: brick walls, a flat ceiling, red-brown brick underfoot, a stone-framed door on either side
function passage(b, { trim, plain, fine = trim }, tint) {
  const p = b.passage, base = baseOf(b), h = TWIN.w / 2, top = 3.05, d = p.s1 - p.s0, I = [new Face(p.on(p.s0, h), p.on(p.s1, h)), new Face(p.on(p.s1, -h), p.on(p.s0, -h))];
  for (const F of I) { // the side whose outside looks into the passage
    const m = p.on((p.s0 + p.s1) / 2), x = (m[0] - F.p[0]) * F.n[0] + (m[1] - F.p[1]) * F.n[1], G = x > 0 ? F : new Face(F.xy(F.L), F.p), g = TER.h(...G.xy(d / 2, h)) - base; G.pierce(plain, 0, d, -1.5, top, [[d / 2 - 0.5, -1.5, d / 2 + 0.5, g + 2.2]], 0, shade(tint, 0.9), true);
    G.flat(trim, d / 2 - 0.5, d / 2 + 0.5, g, g + 2.2, -0.1, [0.10, 0.06, 0.035]); for (const e of [-1, 1]) G.box(trim, ...[d / 2 + e * 0.5, d / 2 + e * 0.68].sort((q, r) => q - r), -0.1, 0.03, g - 0.2, g + 2.35, LIME_D); G.box(trim, d / 2 - 0.68, d / 2 + 0.68, -0.1, 0.03, g + 2.2, g + 2.38, LIME_D); G.box(trim, 0.5, d - 0.5, 0, 0.03, 1.1, 1.22, LIME_D);
  }
  const lid = [p.on(p.s0 + 0.4, -h), p.on(p.s1 - 0.4, -h), p.on(p.s1 - 0.4, h), p.on(p.s0 + 0.4, h)].map((q) => W(q, top)); const up = (lid[1][0] - lid[0][0]) * (lid[2][2] - lid[0][2]) - (lid[1][2] - lid[0][2]) * (lid[2][0] - lid[0][0]) < 0; trim.quad(...(up ? lid.reverse() : lid), ...U, [0.30, 0.235, 0.17]);
  for (const s of [p.s0 + 0.5, p.s1 - 0.5]) { const F = new Face(p.on(s, h), p.on(s, -h)), G = (F.n[0] * p.e[0] + F.n[1] * p.e[1]) * (s < (p.s0 + p.s1) / 2 ? 1 : -1) > 0 ? F : new Face(p.on(s, -h), p.on(s, h)); for (const e of [-1, 1]) { const r = (h - TWIN.pier / 2) / 2, m = h + e * (TWIN.pier / 2 + r); spandrel(plain, G, m, line(r, p.spring, TWIN.rise, null, 0), top, 0.01, shade(tint, 0.8)); } } // the arches from behind
  const n = 6, y = (s) => Math.max(...[-h, 0, h].map((o) => TER.h(...p.on(s, o)))) - base + 0.03; for (let i = 0; i < n; i++) { const a = p.s0 - 0.45 + (d + 0.9) * i / n, c = p.s0 - 0.45 + (d + 0.9) * (i + 1) / n, q = [W(p.on(a, -h), y(a)), W(p.on(c, -h), y(c)), W(p.on(c, h), y(c)), W(p.on(a, h), y(a))], k = (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]) - (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) > 0; trim.quad(...(k ? q.reverse() : q), ...U, shade(RED, 0.92 + (i % 2) * 0.12)); }
}

// chapel, south-west wing, the two smaller doors
function ends(b, { trim, plain, fine = trim }, tint) {
  const base = baseOf(b), S = new Face(P(-245.91, -264.09), P(-245.91, -270.99)), N = new Face(P(-243.41, -214.89), P(-243.41, -221.59)), m = S.L / 2;
  // the gable of the south-west wing: stone strips at its foot, a round carving, framed windows, a cross on the peak
  disc(trim, fine, S, m, 5.0, 0.72, 0.02); for (const e of [-1, 1]) { const s = m + e * 2.1; S.box(trim, s - 0.5, s - 0.36, 0, 0.03, 0.6, 2.85, LIME); S.box(trim, s + 0.36, s + 0.5, 0, 0.03, 0.6, 2.85, LIME); S.box(trim, s - 0.5, s + 0.5, 0, 0.03, 2.5, 2.9, LIME); S.box(trim, s - 0.5, s + 0.5, 0, 0.03, 0.6, 1.15, LIME); S.box(trim, ...[m + e * (m - 0.32), m + e * m].sort((p, q) => p - q), 0, 0.04, -0.5, 3.6, LIME); }
  S.box(trim, m - 0.18, m + 0.18, -0.3, 0.06, 8.2, 8.7, LIME); S.box(trim, m - 0.03, m + 0.03, -0.14, -0.08, 8.7, 10.1, DARK); S.box(trim, m - 0.4, m + 0.4, -0.14, -0.08, 9.5, 9.56, DARK);
  // the gable of the chapel: a lozenge of red brick, and under it a stone bay window with a copper roof
  { const c = N.L / 2, y = 5.3, red = [0.30, 0.13, 0.085], k = 0.17; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (Math.abs(i) + Math.abs(j) === 3 || Math.abs(i) + Math.abs(j) === 1) N.flat(plain, c + i * k * 0.9 - 0.08, c + i * k * 0.9 + 0.08, y + j * k - 0.07, y + j * k + 0.07, 0.01, red.map((v, q) => v / 0.4 * [1, 1, 1.4][q]), true);
    const a = c - 1.3, d = c + 1.3, o = 0.7; N.box(trim, a, d, 0, o, -0.8, 1.0, LIME); N.box(trim, a, d, 0, o, 2.55, 2.8, LIME); N.box(trim, a + 0.05, d - 0.05, 0, o - 0.1, 1.0, 2.55, [0.05, 0.055, 0.06]); for (let i = 0; i <= 4; i++) { const s = a + 0.07 + i * (d - a - 0.14) / 4; N.box(trim, s - 0.07, s + 0.07, o - 0.14, o, 1.0, 2.55, LIME); } N.box(fine, a, d, o - 0.09, o - 0.02, 1.85, 1.93, LIME);
    const q = (s, u, z) => N.P(s, u, z); trim.quad(q(a - 0.1, o + 0.1, 2.8), q(d + 0.1, o + 0.1, 2.8), q(d - 0.1, 0, 3.45), q(a + 0.1, 0, 3.45), ...U, [0.13, 0.085, 0.065]); trim.tri(q(d + 0.1, o + 0.1, 2.8), q(d + 0.1, 0, 2.8), q(d - 0.1, 0, 3.45), U[0], U[1], U[2], [0.12, 0.08, 0.06]); trim.tri(q(a - 0.1, 0, 2.8), q(a - 0.1, o + 0.1, 2.8), q(a + 0.1, 0, 3.45), U[0], U[1], U[2], [0.12, 0.08, 0.06]); }
  // doors: oak in a stone frame; that of the chapel wing under its low metal roof, that of the north wing up two steps
  for (const [F, s, steps] of [[new Face(P(-238.41, -223.79), P(-233.91, -223.79)), 3.3, 0], [new Face(P(-222.71, -215.59), P(-212.81, -215.59)), 3.0, 2]]) {
    const g = TER.h(...F.xy(s, 1)) - base + 0.05 + steps * 0.15, l = (k) => line(0.5, g + 1.85, 0.22, g, k); F.box(trim, s - 0.78, s + 0.78, 0, 0.05, g - 0.4, g + 2.55, LIME); sweep(trim, F, s, [[0.02, 0.055], [0.05, 0.1], [0.1, 0.1], [0.13, 0.055]], l); const a = l(0.02); for (let i = 1; i + 2 < a.length; i++) trim.quad(F.P(s + a[i][0], 0.056, g), F.P(s + a[i + 1][0], 0.056, g), F.P(s + a[i + 1][0], 0.056, a[i + 1][1]), F.P(s + a[i][0], 0.056, a[i][1]), ...U, shade(OAK, 0.9 + (i % 2) * 0.12)); F.box(fine, s - 0.09, s + 0.09, 0.05, 0.07, g + 1.35, g + 1.65, DARK);
    if (steps) for (let i = 0; i < 2; i++) F.box(trim, s - 1.5 - i * 0.35, s + 1.5 + i * 0.35, 0, 1.3 + i * 0.35, g - 0.6, g - i * 0.15, CONC);
  }
  { const F = new Face(P(-238.41, -223.79), P(-233.91, -223.79)); for (let i = 0; i <= 9; i++) F.box(fine, i * 0.5 - 0.015, i * 0.5 + 0.015, -2.1, 0.1, 3.74, 3.78, METAL); } // seams of the metal roof
}
