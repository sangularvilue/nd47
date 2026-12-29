// Walsh Hall, 1909, as photographs show it. Pages looked at (nothing of them is copied): residentiallife.nd.edu walsh-hall; tour.nd.edu walsh-hall.
// Place, roof and the row of gables: lidar (USGS 2017): three pointed ones and curved ones between them on either long side. Heights of storeys worked out from the pictures against those.
// The west side and the two ends are not in the pictures: the same parts at the places of the lidar's gables, assumed. Height of the doors above the ground (eleven steps) from the pictures.
import { brickTint } from '../halls.js';
import { leaf, lobby, sill } from './hardware.js';
import { TER, baseOf } from '../terrain.js';
import { CONC, OAK } from './south.js';
import { DARK, Face, WARM as LIME, WARM_D as LIME_D, gableBay, lean, rect } from './sash.js';

const ID = 16460773, U = [[0, 0], [1, 0], [1, 1], [0, 1]], B = 1.6, METAL = [0.075, 0.05, 0.042], PIPE = [0.17, 0.105, 0.075], shade = (c, k) => c.map((v) => v * k);
const EAVE = 14.2, K = 1.13, LOW = [0.45, 1.3], ROWS = [[3.45, 2.0], [6.8, 2.0], [10.15, 2.0]], BELTS = [[2.6, 2.86], [6.15, 6.38], [12.72, 12.86]], OUT = 1.35;
const H = { u0: -85.1, u1: -72.7, v0: -253.9, v1: -183.5 };
// [middle, half width, top] of the pointed bays; middles of the round ones; windows of the wall between: [middle, 1 or 2]
const EAST = { peak: [[-241.8, 2.55, 18.0], [-218.6, 3.2, 18.9], [-194.6, 2.55, 17.9]], round: [-249.3, -234.8, -226.5, -211, -202.7, -187.2], win: [[-252.6, 0], [-245.7, 1], [-238, 1], [-230.65, 2], [-223.2, 1], [-214, 1], [-206.85, 2], [-199.3, 1], [-190.9, 1]] };
const WEST = { peak: [[-242, 2.55, 18.0], [-218.6, 3.2, 18.9], [-194.7, 2.55, 17.9]], round: [-234.7, -227.5, -210.2, -203], win: [[-251.2, 2], [-247, 2], [-238, 1], [-231.1, 2], [-223.4, 1], [-213.9, 1], [-206.6, 2], [-199.2, 1], [-190.3, 2], [-186, 2]] };
const frame = (b) => { const c = Math.cos(b.ax), s = Math.sin(b.ax); return { P: (u, v) => [u * c - v * s, u * s + v * c], L: (x, y) => [x * c + y * s, -x * s + y * c] }; };
const fronts = (b) => { const { P } = frame(b); return [[EAST, new Face(P(H.u1, H.v0), P(H.u1, H.v1)), (v) => v - H.v0], [WEST, new Face(P(H.u0, H.v1), P(H.u0, H.v0)), (v) => H.v1 - v]]; };
const BAY = { h: 1.75, f: 0.95, o: 0.75 }; // the canted bays: half width at the wall and in front, depth

export function prepareWalsh(data) {
  const b = data.buildings.find((q) => q.id === ID); if (!b?.w || b.m.length > 1) return; const { P, L } = frame(b);
  b.tint = brickTint(ID); b.fascia = METAL; b.over = 0.15; b.stone = LIME; b.slate = 1.9; b.rf = []; b.walsh = true; b.edge = METAL;
  b.pipes = ([x, y]) => { const [u, v] = L(x, y), d = u > -79 ? EAST : WEST; return [...d.peak.map((p) => [p[0], p[1] + 0.3]), ...d.round.map((r) => [r, 2.0])].some(([m, h]) => Math.abs(v - m) < h); };
  b.plan = (w) => {
    const len = Math.hypot(w[2] - w[0], w[3] - w[1]), p = L(w[0], w[1]), q = L(w[2], w[3]), end = Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1]), win = [], put = (s, n) => { for (const e of n > 1 ? [-0.62, 0.62] : n ? [0] : []) for (const [y, h] of [LOW, ...ROWS]) win.push([s + e, y, n > 1 ? 0.95 : 0.8, h]); };
    if (end) for (const k of [0.17, 0.5, 0.83]) put(len * k, 2); else for (const [v, n] of (p[0] > -79 ? EAST : WEST).win) put((v - p[1]) * Math.sign(q[1] - p[1]), n);
    return { win, belt: BELTS[0] };
  };
  data.doors = (data.doors || []).filter((d) => d[5] !== ID); // drawn below
  // the outline as drawn, so that beds and walkers go round the gabled and the canted bays
  b.o = fronts(b).flatMap(([d, F, at]) => [F.p, ...[...d.peak.map(([v, h]) => [at(v), h, h, OUT]), ...d.round.map((v) => [at(v), BAY.h, BAY.f, BAY.o])].filter(([s, h]) => s - h > 0 && s + h < F.L).sort((p, q) => p[0] - q[0]).flatMap(([s, h, f, o]) => [F.xy(s - h), F.xy(s - f, o), F.xy(s + f, o), F.xy(s + h)]), F.xy(F.L)]);
}
// the three doors: stone portal, seven steps between stepped cheeks down to a landing, then four broader ones to the walk (residentiallife.nd.edu walsh-hall)
const D = { y: 1.75, land: 0.75, tread: 0.3, w: 1.35, rest: 1.15, low: 1.85, cheek: 2.2 };
const stairs = (b) => { const [, F, at] = fronts(b)[0], base = baseOf(b); return EAST.peak.map(([v]) => { const G = Face.at(F.xy(at(v), OUT), F.d), g = TER.h(...G.xy(0, 4)) - base, n = Math.max(2, Math.round((D.y - g) / 0.165)), h = (D.y - g) / n, m = Math.max(1, n - 4), S = []; let o = 0;
  for (let i = 0; i < n; i++) { const d = i ? i === m ? D.rest : D.tread : D.land; S.push([o, o + d, D.y - i * h, i < m ? D.w : D.low]); o += d; } return { G, g, n, h, m, S, z: base, far: o }; }); }; // S: from, to, height, half width of every step
export function walshGround(data) {
  const b = data.buildings.find((q) => q.id === ID); if (!b?.walsh) return [];
  return stairs(b).map(({ G, S, z, far }) => { const C = [G.xy(-D.low, 0), G.xy(D.low, 0), G.xy(-D.low, far), G.xy(D.low, far)]; return { level: null, x0: Math.min(...C.map((q) => q[0])), x1: Math.max(...C.map((q) => q[0])), y0: Math.min(...C.map((q) => q[1])), y1: Math.max(...C.map((q) => q[1])), h: (x, y) => { const dx = x - G.p[0], dy = y - G.p[1], s = Math.abs(dx * G.d[0] + dy * G.d[1]), o = dx * G.n[0] + dy * G.n[1]; if (o < 0 || o > far) return null; for (let i = 0; i < S.length; i++) if (o <= S[i][1]) return s > S[i][3] ? null : z + S[i][2]; return null; } }; });
}
const STONE = [0.55, 0.52, 0.47], STONE_D = [0.33, 0.31, 0.27];
// the lamp over the door: a white globe
function globe(g, G, s, o, y, r) {
  const n = 10, m = 6, p = (i, j) => { const a = i / n * 2 * Math.PI, e = (j / m - 0.5) * Math.PI; return G.P(s + Math.cos(a) * Math.cos(e) * r, o + Math.sin(a) * Math.cos(e) * r, y + Math.sin(e) * r); };
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) g.quad(p(i + 1, j), p(i, j), p(i, j + 1), p(i + 1, j + 1), ...U, [1, 0.88, 0.68]);
}
// a row of bricks standing out under a course of stone: fronts and undersides only
function teeth(gbs, G, s0, s1, y1) {
  const g = gbs.fine || gbs.trim, n = Math.round((s1 - s0) / 0.22), w = (s1 - s0) / n, col = [0.50, 0.40, 0.25]; for (let i = 0; i < n; i++) { const a = s0 + i * w + 0.03, c = a + w - 0.06; G.flat(g, a, c, y1 - 0.1, y1, 0.035, col); g.quad(G.P(a, 0, y1 - 0.1), G.P(c, 0, y1 - 0.1), G.P(c, 0.035, y1 - 0.1), G.P(a, 0.035, y1 - 0.1), ...U, shade(col, 0.4)); }
}
function portal(gbs, { G, g, m, S: steps, far }) {
  const { trim } = gbs, fine = gbs.fine || trim, y = D.y, IRON = [0.03, 0.03, 0.032];
  for (const e of [-1, 1]) { const S = (a, c, o0, o1, y0, y1, col = LIME) => G.box(trim, ...[e * a, e * c].sort((p, q) => p - q), o0, o1, y0, y1, col); S(0.78, 1.32, 0, 0.26, y, y + 3.2, STONE); S(0.90, 1.24, 0.26, 0.40, y + 0.3, y + 2.62, STONE); S(0.84, 1.30, 0.26, 0.46, y, y + 0.22, STONE); S(0.87, 1.27, 0.26, 0.43, y + 0.22, y + 0.3, STONE); /* pier, its shaft and foot; capital in three steps, the block over it, a stone on the cornice */ S(0.88, 1.26, 0.26, 0.43, y + 2.62, y + 2.68, STONE); S(0.97, 1.17, 0.40, 0.48, y + 2.68, y + 2.95, STONE); S(0.90, 1.24, 0.26, 0.42, y + 2.68, y + 2.98, STONE); S(0.85, 1.29, 0.26, 0.50, y + 2.98, y + 3.08, STONE); S(0.81, 1.33, 0.26, 0.56, y + 3.08, y + 3.2, STONE); S(0.88, 1.26, 0, 0.46, y + 3.2, y + 3.68, STONE); S(0.98, 1.16, 0.46, 0.475, y + 3.3, y + 3.58, STONE_D); S(0.92, 1.24, 0, 0.5, y + 4.06, y + 4.34, LIME_D); S(0.76, 1.44, 0, 0.78, y + 3.84, y + 3.96, STONE); S(0.72, 1.48, 0, 0.84, y + 3.96, y + 4.06, STONE_D); for (let i = 0; i < 5; i++) { const q = 0.84 + i * 0.12; G.box(fine, ...[e * q, e * (q + 0.06)].sort((p, r) => p - r), 0.46, 0.66, y + 3.72, y + 3.83, STONE); } S(D.w - 0.02, D.w + 0.42, 0.62, D.cheek, -1, y - 0.62, LIME_D); S(D.w - 0.02, D.w + 0.42, 0, 0.62, -1, y + 0.1, LIME_D);
    // iron rail: up the steps and along the landing
    const x = e * (D.w - 0.1), M = steps[m], K = [[0.18, y], [D.land, y], [M[0], M[2] + 0.02], [M[1], M[2]], [far + 0.04, g]], top = (o) => { let i = 0; while (i < 3 && o > K[i + 1][0]) i++; const [p, q] = [K[i], K[i + 1]]; return p[1] + (q[1] - p[1]) * (o - p[0]) / (q[0] - p[0]); }; // two bars above, one below, down the steps, level over the landing and down again
    for (let i = 0; i < 4; i++) for (const k of [0.95, 0.82, 0.14]) { const [p, q] = [K[i], K[i + 1]], w = [G.P(x, p[0], p[1] + k), G.P(x, q[0], q[1] + k), G.P(x, q[0], q[1] + k + 0.045), G.P(x, p[0], p[1] + k + 0.045)]; trim.quad(...w, ...U, IRON); trim.quad(w[1], w[0], w[3], w[2], ...U, IRON); }
    const c = Math.round(far / 0.13); for (let i = 1; i < c; i++) { const o = 0.18 + i * (far - 0.14) / c, t = top(o); for (const [p, q] of [[-0.009, 0.009], [0.009, -0.009]]) fine.quad(G.P(x, o + p, t + 0.16), G.P(x, o + q, t + 0.16), G.P(x, o + q, t + 0.84), G.P(x, o + p, t + 0.84), ...U, IRON); } for (const [o, t] of K) G.box(trim, x - 0.025, x + 0.025, o - 0.025, o + 0.025, t - 0.15, t + 1.02, IRON); }
  G.box(trim, -0.9, 0.9, 0, 0.3, y + 3.2, y + 3.68, STONE); G.box(trim, -1.3, 1.3, 0, 0.42, y + 3.68, y + 3.84, STONE); G.box(trim, -0.8, 0.8, 0, 0.62, y + 3.84, y + 3.96, STONE); G.box(trim, -0.8, 0.8, 0, 0.68, y + 3.96, y + 4.06, STONE_D); for (let i = 0; i < 12; i++) G.box(fine, -0.69 + i * 0.12, -0.63 + i * 0.12, 0.42, 0.52, y + 3.72, y + 3.83, STONE); G.box(trim, -0.78, 0.78, 0, 0.18, y + 2.95, y + 3.2, STONE);
  G.flat(trim, -0.78, 0.78, y, y + 2.95, 0.04, shade(OAK, 0.45)); for (let i = 0; i < 2; i++) { const a = i ? 0.02 : -0.7; G.flat(trim, a, a + 0.68, y + 0.03, y + 2.1, 0.06, shade(OAK, 0.8)); lobby(G, gbs, a + 0.16, a + 0.52, y + 1.05, y + 1.9, 0.065, y); leaf(G, gbs, a, a + 0.68, y + 0.03, y + 2.1, 0.06, i ? -1 : 1, { pane: [a + 0.16, a + 0.52, y + 1.05, y + 1.9], panel: [a + 0.14, a + 0.54, y + 0.25, y + 0.85], bead: shade(OAK, 0.5), plate: null }); G.box(fine, a + 0.305, a + 0.375, 0.06, 0.085, y + 1.05, y + 1.9, shade(OAK, 0.72)); /* two narrow panes to each leaf */ G.flat(fine, a + 0.14, a + 0.54, y + 0.25, y + 0.85, 0.065, shade(OAK, 0.62)); } G.flat(trim, -0.68, 0.68, y + 2.22, y + 2.87, 0.055, [0.05, 0.065, 0.075]); for (let i = 1; i < 6; i++) G.box(fine, -0.69 + i * 0.23, -0.67 + i * 0.23, 0.05, 0.075, y + 2.2, y + 2.9, shade(OAK, 0.35)); for (const q of [2.43, 2.65]) G.box(fine, -0.68, 0.68, 0.05, 0.075, y + q, y + q + 0.02, shade(OAK, 0.35)); G.box(trim, -0.78, 0.78, 0.04, 0.12, y + 2.1, y + 2.22, shade(OAK, 0.35));
  sill(G, gbs, -0.7, 0.7, y, 0.06, D.land - 0.2);
  globe(trim, G, 0, 0.24, y + 2.5, 0.12); G.box(fine, -0.01, 0.01, 0.23, 0.25, y + 2.6, y + 3.2, DARK); G.box(fine, -0.05, 0.05, 0.19, 0.29, y + 2.92, y + 2.95, STONE);
  for (const [o0, o1, t, w] of steps) G.box(trim, -w, w, o0, o1, w > D.w ? g - 0.4 : -1, t, CONC);
}
export function walshSolids(b) {
  const out = []; for (const { G } of stairs(b)) for (const e of [-1, 1]) out.push([G.xy(e * D.w, 0), G.xy(e * (D.w + 0.42), 0), G.xy(e * (D.w + 0.42), D.cheek), G.xy(e * D.w, D.cheek)]);
  for (const [d, F, at] of fronts(b)) { for (const [v, h] of d.peak) out.push([F.xy(at(v) - h, 0), F.xy(at(v) + h, 0), F.xy(at(v) + h, OUT), F.xy(at(v) - h, OUT)]); for (const v of d.round) out.push([F.xy(at(v) - BAY.h, 0), F.xy(at(v) + BAY.h, 0), F.xy(at(v) + BAY.f, BAY.o), F.xy(at(v) - BAY.f, BAY.o)]); } return out;
}

// the cellar storey: brick laid with a deep joint every fourth course, on a course of stone at the ground; both stop at the openings
function base(gbs, G, s0, s1, holes, tint) {
  const fine = gbs.fine || gbs.trim, JOINT = [0.13, 0.10, 0.062]; let s = s0; const run = []; for (const [a, c] of [...holes].sort((p, q) => p[0] - q[0]).concat([[s1, s1]])) { if (a - s > 0.08) run.push([s, a]); s = Math.max(s, c); }
  for (const [a, c] of run) { const Y = [0.28, 0.62, 0.98, 1.34, 1.7, 2.06, 2.42, 2.6]; for (let i = 0; i + 1 < Y.length; i++) { const p = Y[i] + (i ? 0.035 : 0), q = Y[i + 1]; G.flat(gbs.plain, a, c, p, q, 0.045, tint, true); fine.quad(G.P(a, 0, p), G.P(c, 0, p), G.P(c, 0.045, p), G.P(a, 0.045, p), ...U, JOINT); G.flat(fine, a, c, q, q + 0.035, 0.012, JOINT); for (const [x, u, v] of [[a, 0, 0.045], [c, 0.045, 0]]) gbs.plain.quad(G.P(x, u, p), G.P(x, v, p), G.P(x, v, q), G.P(x, u, q), [0, p / B], [0.03, p / B], [0.03, q / B], [0, q / B], tint); } } // courses stand out four and a half centimetres between the joints G.box(gbs.trim, s0, s1, 0, 0.05, -1.2, 0.28, LIME_D);
}
const wins = (w) => w.filter((q) => q[1] < 1).map((q) => [q[0] - q[2] / 2 - 0.02, q[0] + q[2] / 2 + 0.02]);
export function drawWalsh(b, gbs, tint) {
  if (!b.walsh) return; gbs = lean(gbs, 0.17); const { trim } = gbs, fine = gbs.fine || trim;
  for (const [d, F, at] of fronts(b)) {
    const east = d === EAST; for (const y of BELTS.slice(1)) F.box(trim, 0, F.L, 0, 0.05, ...y, LIME);
    for (const [v, h, top] of d.peak) {
      const s = at(v), wide = h > 3, rows = east ? [ROWS[1], ROWS[2]] : ROWS, trio = [-0.82, 0, 0.82], win = [...rows, [13.55, 1.5]].flatMap(([y, l]) => trio.map((e) => [e, y, 0.74, l])).concat(...[-1, 1].map((e) => [LOW, ...ROWS].map(([y, l]) => [e * (h - 0.42), y + 0.3, 0.42, l - 0.6])));
      if (!wide) win.splice(win.length - 8, 8, ...[-1, 1].flatMap((e) => ROWS.slice(1).map(([y, l]) => [e * (h - 0.38), y + 0.3, 0.36, l - 0.6]))); if (!east) win.push([0, LOW[0], 0.9, LOW[1]]);
      gableBay(gbs, F, s, h, OUT, -1.5, EAVE, 15.55, top, K, win, tint, [1.05, 1.0, 1.08], LIME); const G = Face.at(F.xy(s, OUT), F.d); if (east) teeth(gbs, G, -h, h, 6.14); base(gbs, G, -h, h, east ? [[-1.72, 1.72], ...wins(win)] : wins(win), tint);
      for (const y of BELTS) for (const [a, c] of y[0] < 3 && east ? [[-h, -1.7], [1.7, h]] : [[-h - 0.04, h + 0.04]]) G.box(trim, a, c, 0, 0.06, ...y, LIME); for (const [y, l] of [...rows, [13.55, 1.5]]) { G.box(trim, -1.35, 1.35, 0, 0.05, y + l, y + l + 0.25, LIME_D); for (const e of [-0.41, 0.41]) G.box(fine, e - 0.05, e + 0.05, -0.04, 0.03, y, y + l, LIME_D); }
      G.box(trim, -0.16, 0.16, -0.24, 0.07, top + 0.02, top + 0.45, LIME); G.box(trim, -0.06, 0.06, -0.14, -0.02, top + 0.45, top + 1.15, LIME); G.box(trim, -0.24, 0.24, -0.14, -0.02, top + 0.78, top + 0.9, LIME); G.box(fine, -0.14, 0.14, 0, 0.05, 16.5, 16.8, LIME_D);
      for (const e of [-1, 1]) { const q = e * (h - 0.05); G.box(fine, q - 0.25, q + 0.25, -0.3, 0.12, 15.35, 15.6, LIME); }
    }
    { const gone = [...d.peak.map(([v, h]) => [at(v) - h, at(v) + h]), ...d.round.map((v) => [at(v) - BAY.h, at(v) + BAY.h])].sort((p, q) => p[0] - q[0]), low = d.win.flatMap(([v, n]) => (n > 1 ? [-0.62, 0.62] : n ? [0] : []).map((e) => [at(v) + e - (n > 1 ? 0.5 : 0.42), at(v) + e + (n > 1 ? 0.5 : 0.42)])); let s = 0; for (const [a, c] of [...gone, [F.L, F.L]]) { if (a - s > 0.2) base(gbs, F, s, a, low.filter((q) => q[0] > s && q[1] < a), tint); s = c; } }
    for (const v of d.round) for (const e of [-1, 1]) { const s = at(v) + e * (BAY.h + 0.16); F.box(trim, s - 0.035, s + 0.035, 0.03, 0.1, 0.1, 13.7, PIPE); F.box(trim, s - 0.1, s + 0.1, 0.02, 0.2, 13.55, 13.95, PIPE); for (const y of [1.6, 4.4, 7.4, 10.6]) F.box(fine, s - 0.055, s + 0.055, 0.0, 0.12, y, y + 0.09, shade(PIPE, 0.8)); } // rain pipes in the corners of the bays
    for (const v of d.round) canted(gbs, F, at(v), tint, east ? 0 : 1);
  }
  for (const s of stairs(b)) portal(gbs, s);
}

// a canted bay of three storeys and a basement under a low hipped cornice, and the round-headed gable over it
function canted(gbs, F, s, tint, at) { // at 0: the east front, which the pictures show
  const { trim, plain } = gbs, fine = gbs.fine || trim, { h, f, o } = BAY, C = [[-h, 0], [-f, o], [f, o], [h, 0]].map(([a, u]) => F.xy(s + a, u)), top = 13.55;
  for (let i = 0; i < 3; i++) { const G = new Face(C[i], C[i + 1]), win = [LOW, ...ROWS].map(([y, l]) => [G.L / 2, y, i === 1 ? 1.15 : 0.72, l]); G.pierce(plain, 0, G.L, -1.5, top, win.map(rect), 0, tint, true); for (const w of win) G.sash(gbs, w); base(gbs, G, 0, G.L, wins(win), tint); if (at === 0) teeth(gbs, G, 0, G.L, 6.14); for (const y of BELTS) G.box(trim, 0, G.L, 0, 0.05, ...y, LIME); for (const [, y, w, l] of win) G.flat(trim, G.L / 2 - w / 2 - 0.1, G.L / 2 + w / 2 + 0.1, y + l, y + l + 0.22, 0.02, LIME_D);
    G.box(trim, -0.1, G.L + 0.1, 0, 0.28, top, top + 0.32, METAL); const a = C[i], c = C[i + 1], up = (p) => { const q = [(p[0] - F.p[0]) * F.d[0] + (p[1] - F.p[1]) * F.d[1]]; return F.P(q[0], 0, 14.5); }; trim.quad(G.P(-0.08, 0.26, top + 0.32), G.P(G.L + 0.08, 0.26, top + 0.32), up(c), up(a), ...U, shade(METAL, 1.3)); }
  // the gable: upright to its shoulders, then round; brick in strips, stone edge, slate behind down to the slope of the roof
  const r = 1.3, sh = 15.75, crown = 17.25, G = Face.at(F.xy(s, 0.02), F.d), rg = gbs.roofs.slate, d = (y) => -Math.max(0, (y - EAVE) / K), n = 6, pts = [[r + 0.12, 13.9], [r + 0.12, sh], [r - 0.12, sh + 0.02], ...Array.from({ length: n }, (_, i) => { const a = (i + 1) / n * Math.PI / 2; return [Math.cos(a) * (r - 0.12), sh + 0.02 + Math.sin(a) * (crown - sh)]; })];
  const win = [[-0.42, 14.35, 0.74, 1.45], [0.42, 14.35, 0.74, 1.45]]; G.pierce(plain, -r - 0.12, r + 0.12, 13.9, sh, win.map((w) => [w[0] - w[2] / 2, w[1], w[0] + w[2] / 2, Math.min(sh, w[1] + w[3])]), 0, tint, true); for (const w of win) G.sash(gbs, [w[0], w[1], w[2], sh - w[1]]); G.box(trim, -0.95, 0.95, 0, 0.05, sh, sh + 0.2, LIME_D);
  for (let i = 0; i + 1 < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; if (i > 1) plain.quad(G.P(-x0, 0, y0), G.P(x0, 0, y0), G.P(x1, 0, y1), G.P(-x1, 0, y1), [-x0 / B, y0 / B], [x0 / B, y0 / B], [x1 / B, y1 / B], [-x1 / B, y1 / B], tint);
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (y1 - y0) / l * 0.17, ny = -(x1 - x0) / l * 0.17; for (const e of [-1, 1]) { const q = (x, y, u) => G.P(e * x, u, y), t = (gb, a, c, m, k, col, uv = U) => { const w = [a, c, m, k], z = [...uv]; if (e < 0) { w.reverse(); z.reverse(); } gb.quad(...w, ...z, col); };
      if (i) { t(trim, q(x0, y0, 0.06), q(x0 + nx, y0 + ny, 0.06), q(x1 + nx, y1 + ny, 0.06), q(x1, y1, 0.06), LIME); t(trim, q(x0 + nx, y0 + ny, 0.06), q(x0 + nx, y0 + ny, -0.26), q(x1 + nx, y1 + ny, -0.26), q(x1 + nx, y1 + ny, 0.06), LIME); }
      const T = 4.6, a = -d(y0) / T, c = -d(y1) / T; t(rg, q(x0, y0, -0.02), q(x0, y0, d(y0) - 0.3), q(x1, y1, d(y1) - 0.3), q(x1, y1, -0.02), [1.05, 1.0, 1.08], [[0, 0], [a, 0], [c, l / T], [0, l / T]]); } }
  G.box(trim, -0.13, 0.13, -0.2, 0.06, crown + 0.1, crown + 0.45, LIME); G.box(fine, -0.08, 0.08, -0.15, 0.01, crown + 0.45, crown + 0.62, LIME); for (const e of [-1, 1]) G.box(trim, ...[e * (r - 0.08), e * (r + 0.3)].sort((p, q) => p - q), -0.26, 0.09, sh - 0.12, sh + 0.12, LIME);
  G.box(fine, -0.12, 0.12, 0, 0.03, 16.4, 16.65, LIME_D);
}
