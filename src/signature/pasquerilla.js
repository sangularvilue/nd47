// Pasquerilla East and West, 1981. Pages looked at, nothing of them copied: tour.nd.edu/locations and residentiallife.nd.edu (both halls: the court fronts, West's entrance).
// From them: three floors of single windows over a ground floor that is dark glass set back between brick; brick piers standing out of the wall with an upright slot of bronze metal and glass on either side;
// a dark metal edge to the flat roof and no stone; West's entrance under a block of bronze panels with ribbons of windows, a brick tower beside it, the name on a brick panel under the pier next to it.
// Masses, and the towers (15.4 and 14.5 m): lidar 2017. Assumed: how many piers a wall has where no picture shows it (one to about 13 m), the depth of the recesses, that East's east side is West's front in the mirror (its tower is).
import { Face, turn, U, shade } from './eastparts.js';
import { nameOn } from './names.js';
export const EAST = 152170426, WESTHALL = 16568209;
const BRONZE = [0.062, 0.052, 0.044], PANEL = [0.066, 0.055, 0.046], ROWS = [3.85, 6.95, 10.05], W = 1.25, H = 1.55, HALF = 1.15, SLOT = 0.94, OUT = 0.42, TOP = 12.6, FOOT = 2.72, GROUP = HALF + SLOT;
// the panels between the storeys: dull dark metal; on the stone's builder they shone pale in a low sun
const dull = (F, gbs, a, c, z, rows) => { for (const [y0, y1] of rows) (gbs.siding || gbs.trim).quad(F.P(a, z, y0), F.P(c, z, y0), F.P(c, z, y1), F.P(a, z, y1), [0.3, 0.3], [0.302, 0.3], [0.302, 0.302], [0.3, 0.302], [0.034, 0.029, 0.025]); };
const near = (p, u, v) => Math.abs(p[0] - u) + Math.abs(p[1] - v) < 0.4;
// what stands where along a wall: middles of the pier groups, of the windows, stretches of dark glass on the ground, the glazed corner, the entrance
function layout(id, p, q, L) {
  const o = { L, piers: [], win: [], open: [] }, W0 = id === WESTHALL && near(p, 345.6, 103) && L > 30, E0 = id === EAST && near(p, 487.3, 83.6) && L > 20; let runs = [[0, L]];
  if (W0) { o.door = [15.8, 24.4]; o.tower = [24.4, 28.8]; o.sign = 13.15; o.piers = [13.15]; runs = [[0, 11.06], [28.8, L]]; }
  if (E0) { o.tower = [3.8, 7.8]; o.door = [7.8, 16.4]; o.sign = 19.05; o.piers = [19.05]; runs = [[0, 3.8], [21.14, L]]; }
  if (id === EAST && near(p, 475, 96)) { o.glazed = [0.05, 2.5]; runs = [[2.6, L]]; } if (id === EAST && near(q, 475, 96)) { o.glazed = [L - 2.5, L - 0.05]; runs = [[0, L - 2.6]]; }
  for (const [a, c] of runs) { const l = c - a, k = W0 || E0 || l < 9.5 ? 0 : Math.max(1, Math.round(l / 13)), m = Array.from({ length: k }, (_, i) => a + l * (i + 0.5) / k), e = [a, ...m.flatMap((s) => [s - GROUP, s + GROUP]), c]; o.piers.push(...m);
    for (let i = 0; i < e.length; i += 2) { const g = e[i + 1] - e[i], n = Math.floor((g - 0.5) / 2.25); if (n < 1) continue; const B = g / n; for (let j = 0; j < n; j++) o.win.push(e[i] + B * (j + 0.5)); if (g > 3.2) { const w = Math.min(7.6, g - 1.3), x = (e[i] + e[i + 1]) / 2; o.open.push([x - w / 2, x + w / 2]); } } }
  return o;
}
export function preparePasquerilla(k, data) {
  const b = k.b, uv = turn(-b.ax), P = turn(b.ax), west = b.id === WESTHALL; b.par = 0; b.lv = 4; b.pasq = [];
  const lay = (x0, y0, x1, y1) => layout(b.id, uv(x0, y0), uv(x1, y1), Math.hypot(x1 - x0, y1 - y0));
  for (const w of b.w) if (w[4] <= 0 && w[5] > 11 && Math.hypot(w[2] - w[0], w[3] - w[1]) > 0.6) b.pasq.push([new Face([w[0], w[1]], [w[2], w[3]]), lay(...w)]);
  b.plan = ([x0, y0, x1, y1, z0, z1]) => {
    const L = Math.hypot(x1 - x0, y1 - y0); if (z0 > 0 || z1 < 11 || L < 0.6) return { win: [] }; const o = lay(x0, y0, x1, y1);
    return { win: [], holes: [...o.win.flatMap((s) => ROWS.map((y) => [s - W / 2, y, s + W / 2, y + H])), ...o.open.map(([a, c]) => [a, 0.3, c, 2.45]), ...(o.door ? [[o.door[0] + 0.5, -0.4, o.door[1] - 0.5, 2.55]] : [])] };
  };
  // the way in, between the walk and the recess under the panels
  const at = west ? [345.6, 82.9] : [487.3, 95.7], n = west ? -1 : 1; if (data.doors) { const d = [...P(...at), ...P(n, 0), 0, b.id]; d.own = true; data.doors.push(d); }
  data.roads?.push({ t: 'footway', f: 1, w: 4.2, br: 0, n: '', p: [P(at[0] - n * 0.4, at[1]), P(west ? 341.9 : 495.6, at[1])] });
}
export function drawPasquerilla(P, gbs, tint, b) {
  const T = gbs.trim, N = gbs.fine || T, B = gbs.plain, G = gbs.glass || gbs.units, close = { ...gbs, trim: N }, one = [1, 1, 1]; let q = 0;
  for (const [F, o] of b.pasq || []) {
    for (const s of o.win) for (const y of ROWS) { q++;
      F.fill(close, { a: s - W / 2, b: s + W / 2, y0: y, y1: y + H }, 0, { z: 0.15, gb: B, rev: shade(tint, 0.8), frame: BRONZE, t: 0.055, w: 0.05, ny: [y + 0.52], sill: null });
      if (q * 7 % 11 === 0) { const a = s - W / 2 + 0.06, c = s + W / 2 - 0.06, v = [F.P(a, 0.12, y + 0.1), F.P(c, 0.12, y + 0.1), F.P(c, -0.09, y + 0.5), F.P(a, -0.09, y + 0.5)]; G.quad(...v, ...U, one); F.box(N, a, c, 0.09, 0.14, y + 0.06, y + 0.1, BRONZE); } // the lower light swung out, here and there
    }
    for (const [a, c] of o.open) { const n = Math.max(2, Math.round((c - a) / 1.45)); F.fill(gbs, { a, b: c, y0: 0.3, y1: 2.45 }, 0, { z: 0.5, gb: B, rev: tint, frame: BRONZE, t: 0.08, w: 0.07, nx: Array.from({ length: n - 1 }, (_, i) => (i + 1) / n), ny: [1.85], sill: null }); }
    for (const m of o.piers) {
      F.box(B, m - HALF, m + HALF, 0, OUT, -1.5, TOP - 0.02, tint, true);
      for (const e of [-1, 1]) { const c = m + e * (HALF + SLOT / 2); F.box(T, c - SLOT / 2, c + SLOT / 2, 0, 0.26, FOOT, TOP - 0.02, BRONZE); dull(F, gbs, c - SLOT / 2, c + SLOT / 2, 0.272, [[FOOT, ROWS[0] - 0.25], [ROWS[0] + 1.6, ROWS[1] - 0.25], [ROWS[1] + 1.6, ROWS[2] - 0.25], [ROWS[2] + 1.6, TOP - 0.1]]);
        for (const y of ROWS) { F.flat(G, c - 0.38, c + 0.38, y - 0.25, y + 1.6, 0.27, one); F.box(N, c - 0.38, c + 0.38, 0.26, 0.29, y + 0.42, y + 0.47, BRONZE); for (const k of [-1, 1]) F.box(N, c + k * 0.4 - 0.03, c + k * 0.4 + 0.03, 0.26, 0.31, y - 0.3, y + 1.65, BRONZE); F.box(N, c - SLOT / 2, c + SLOT / 2, 0.26, 0.285, y - 0.34, y - 0.27, PANEL); } }
      F.box(T, m - HALF - 0.04, m + HALF + 0.04, -0.3, OUT + 0.05, TOP - 0.1, TOP + 0.13, BRONZE); }
    F.box(T, -0.05, F.L + 0.05, -0.35, 0.06, TOP - 0.1, TOP + 0.12, BRONZE); // the edge of the roof
    if (o.glazed) { const [a, c] = o.glazed, w = (c - a) / 2; F.flat(T, a, c, -0.5, 12.5, 0.1, BRONZE, true); for (const y of ROWS) for (let i = 0; i < 2; i++) { F.flat(G, a + i * w + 0.07, a + (i + 1) * w - 0.07, y - 0.45, y + 0.35, 0.13, one); F.flat(G, a + i * w + 0.07, a + (i + 1) * w - 0.07, y + 0.45, y + 1.65, 0.13, one); } for (const s of [a, a + w, c]) F.box(T, s - 0.05, s + 0.05, 0, 0.2, -0.5, 12.5, BRONZE); }
    if (o.tower) { const [a, c] = o.tower, y = b.id === EAST ? 15.4 : 14.5; F.box(B, a, c, -0.4, 0.75, -1.5, y, tint, true); F.box(T, a - 0.05, c + 0.05, -0.45, 0.8, y - 0.08, y + 0.14, BRONZE); }
    if (o.door) { // bronze panels over the recessed entrance, ribbons of windows two panes high
      const [a, c] = o.door, z = 0.3, n = 8, w = (c - a) / n; F.box(T, a, c, 0, z, FOOT, TOP + 0.05, PANEL); dull(F, gbs, a, c, z + 0.012, [[FOOT, ROWS[0] - 0.12], [ROWS[0] + 1.62, ROWS[1] - 0.12], [ROWS[1] + 1.62, ROWS[2] - 0.12], [ROWS[2] + 1.62, TOP + 0.05]]);
      for (const y of ROWS) { F.flat(T, a + 0.1, c - 0.1, y - 0.12, y + 1.62, z + 0.004, BRONZE); for (let i = 0; i < n; i++) for (const [p, r] of [[y - 0.05, y + 0.55], [y + 0.63, y + 1.55]]) F.flat(G, a + i * w + (i ? 0.04 : 0.14), a + (i + 1) * w - (i < n - 1 ? 0.04 : 0.14), p, r, z + 0.01, one); F.box(N, a + 0.1, c - 0.1, z, z + 0.05, y + 0.56, y + 0.62, BRONZE); }
      for (let i = 0; i <= n; i++) F.box(N, a + i * w - 0.025, a + i * w + 0.025, z, z + 0.055, FOOT, TOP, BRONZE);
      const h = { a: a + 0.5, b: c - 0.5, y0: -0.4, y1: 2.55 }; F.fill(gbs, h, 0, { z: 1.7, gb: B, rev: tint, frame: BRONZE, t: 0.09, w: 0.09, nx: [1, 2, 3, 4, 5].map((i) => i / 6), ny: [2.12], sill: null }); T.quad(F.P(h.a, 0, 0.02), F.P(h.b, 0, 0.02), F.P(h.b, -1.7, 0.02), F.P(h.a, -1.7, 0.02), ...U, [0.36, 0.34, 0.31]); T.quad(F.P(h.a, -1.7, 2.54), F.P(h.b, -1.7, 2.54), F.P(h.b, 0, 2.54), F.P(h.a, 0, 2.54), ...U, [0.3, 0.29, 0.27]);
      const g = (h.b - h.a) / 6; for (const i of [2, 3]) { F.box(N, h.a + g * (i + (i === 2 ? 0.86 : 0.08)), h.a + g * (i + (i === 2 ? 0.92 : 0.14)), -1.63, -1.55, 0.95, 1.4, [0.42, 0.41, 0.39]); F.flat(N, h.a + g * i + 0.05, h.a + g * (i + 1) - 0.05, 0.02, 0.3, -1.63, BRONZE); }
    }
    if (o.sign) { const s = o.sign, k = 2.55; F.box(B, s - k, s + k, 0, OUT + 0.14, -1.5, 2.5, tint, true); F.box(T, s - k - 0.03, s + k + 0.03, 0, OUT + 0.18, 2.5, 2.6, PANEL); nameOn(N, F, b.id === EAST ? 'PASQUERILLA EAST' : 'PASQUERILLA WEST', s, 1.92, OUT + 0.15, BRONZE, { H: 0.27, W: 4.1 }); }
  }
}
// for walkers: piers, sign, tower
export function pasqSolids(b) {
  const r = (F, s0, s1, o) => [F.xy(s0, -0.1), F.xy(s1, -0.1), F.xy(s1, o), F.xy(s0, o)], l = []; for (const [F, o] of b.pasq || []) { for (const m of o.piers) l.push(m === o.sign ? r(F, m - 2.55, m + 2.55, 0.6) : r(F, m - HALF, m + HALF, OUT)); if (o.tower) l.push(r(F, ...o.tower, 0.75)); } return l;
}
