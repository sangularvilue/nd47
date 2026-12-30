// Badin Hall, 1897, as photographs show it. Pages looked at (nothing of them is copied): residentiallife.nd.edu badin-hall; tour.nd.edu badin-hall; magazine.nd.edu "Hall Portrait: Badin".
// Roofs, dormers, the height and size of the porch: lidar (USGS 2017); heights of windows and courses worked out from the pictures against those. West side, wing fronts to north and south, the block of 2018: the same rhythm, assumed.
import { brickTint } from '../halls.js';
import { W } from '../geo.js';
import { TER, baseOf } from '../terrain.js';
import { OAK, line, spandrel } from './south.js';
import { beside } from './openings.js';
import { DARK, Face, gableBay, lean, joinWalls } from './sash.js';

const ID = 152174002, U = [[0, 0], [1, 0], [1, 1], [0, 1]], STONE = [0.36, 0.29, 0.21], PAINT = [0.40, 0.31, 0.235], PALE = [0.50, 0.42, 0.325], IRON = [0.06, 0.05, 0.045], BLUE = [0.10, 0.125, 0.16], shade = (c, k) => c.map((v) => v * k);
const EAVE = 10.5, V = -252.5, ROWS = [[1.0, 1.75], [4.2, 1.95], [7.65, 1.75]], WIDE = 0.92, BELT = [3.2, 3.42];
const PORCH = { u0: -170.75, u1: -167.2, v0: -257.4, v1: -247.6, deck: 3.0, top: 6.4, posts: [-257.0, -254.0, -251.0, -248.0].map((v) => [-167.55, v]) };
const WING = [[-1, 1], [-3.6, 2], [-7.2, 2]]; // a wing's side to the court, from the inner corner out: one light, then pairs
const mids = [3.65, 6.4, 9.05, 11.6].flatMap((k) => [[V - k, 1], [V + k, 1]]), end = (v) => [[v - 3.7, 2], [v, 2, 'p'], [v + 3.7, 2]], long = [-188.3, -183.8, -179.3, -174.8, -170.3, -165.2].map((u) => [u, 2]);
const SIDES = [
  { u: -170.9, c: mids }, { u: -170.75, c: [[V - 0.7, 1], [V + 0.7, 1]] }, { u: -183.7, c: mids }, { u: -183.85, c: [[V - 0.7, 1], [V + 0.7, 1]] },
  { v: -239.6, c: [...WING.map(([k, n]) => [-170.9 - k + 0.2, n]), [-186.3, 2]] }, { v: -265.6, c: [...WING.map(([k, n]) => [-170.9 - k + 0.2, n]), [-186.3, 2]] },
  { v: -227.6, c: long }, { v: -277.5, c: long }, ...[-161.4, -191.2].flatMap((u) => [{ u, c: [...end(-233.6), ...end(-271.55)] }]),
];
const frame = (b) => { const c = Math.cos(b.ax), s = Math.sin(b.ax); return { P: (u, v) => [u * c - v * s, u * s + v * c], L: (x, y) => [x * c + y * s, -x * s + y * c] }; };

export function prepareBadin(data) {
  const b = data.buildings.find((q) => q.id === ID); if (!b?.w || b.m.length < 5) return; const { L } = frame(b); joinWalls(b, EAVE);
  b.tint = brickTint(ID); b.fascia = PAINT; b.edge = PAINT; b.board = [0.40, 0.315, 0.225]; b.over = 0.1; b.slate = 1.15; b.badin = []; b.pipes = ([x, y]) => { const [u, v] = L(x, y); return u < -171.5 || (u < -163 && Math.abs(v - V) > 14); }; // rain pipes on the court side only
  b.plan = (w) => {
    const len = Math.hypot(w[2] - w[0], w[3] - w[1]), p = L(w[0], w[1]), q = L(w[2], w[3]), flat = Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1]), k0 = flat ? p[0] : p[1], sg = Math.sign(flat ? q[0] - p[0] : q[1] - p[1]), win = [];
    if (w[5] < 6) return { win: len > 3 ? Array.from({ length: Math.floor(len / 2.6) }, (_, i, n = Math.floor(len / 2.6)) => [len * (i + 0.5) / n, 0.9, 1.3, 2.2]) : [], belt: null }; // the block of 2018: assumed
    const d = SIDES.find((r) => (flat ? r.v !== undefined && Math.abs(r.v - p[1]) < 0.07 : r.u !== undefined && Math.abs(r.u - p[0]) < 0.07)), wing = d && (flat || Math.abs(p[0] + 176) > 10);
    for (const [k, n, kind] of d?.c || []) { const s = (k - k0) * sg; if (s < 0.6 || s > len - 0.6) continue; for (const e of n > 1 ? [-0.5, 0.5] : [0]) for (const [i, [y, h]] of ROWS.entries()) if (y > w[4] + 0.3) win.push([s + e, y, n > 1 ? 0.88 : WIDE, wing && !i ? 1.6 : h]); if (w[4] < 4) b.badin.push([w.slice(0, 4), s, n, kind, w[4]]); }
    if (w[5] === EAVE && !(w[6] > 0 && w[5] - w[4] < 0.1)) b.badin.push([w.slice(0, 4), len]);
    return { win, belt: wing && w[4] < 0 ? BELT : null, edge: BLUE, gable: w[6] > 0 ? [[len / 2, 10.95, 0.92, 1.75], [len / 2 - 0.86, 10.95, 0.46, 1.05], [len / 2 + 0.86, 10.95, 0.46, 1.05]] : null };
  };
  // dormers: places of the lidar, flat tops and pairs of lights from the pictures
  const of = (u, v) => b.m.findIndex((m) => { const q = L(m[0], m[1]); return Math.abs(q[0] - u) < 0.6 && Math.abs(q[1] - v) < 0.6; }), put = (i, list, top, back) => (i < 0 ? [] : list.map(([k, c]) => { const m = L(b.m[i][0], b.m[i][1]); return [3, i, b.m[i][4] ? k - m[1] : k - m[0], c * (b.m[i][3] - back), 1.9, top, 2]; }));
  b.rf = [...put(of(-177.3, V), [[-260.3, 1], [-244.8, 1], [-260.3, -1], [-244.8, -1]], 12.85, 0.9),
    ...put(of(-176.3, -233.6), [[-172.7, -1], [-166, -1], [-186.8, -1], [-184.5, 1], [-178, 1], [-171.6, 1], [-166, 1]], 13.45, 0.55), ...put(of(-176.3, -271.55), [[-172.7, 1], [-166.5, 1], [-186.8, 1], [-184.5, -1], [-178, -1], [-171.6, -1], [-166, -1]], 13.45, 0.55)];
  { const { P } = frame(b); data.roads.push({ t: 'footway', f: 1, w: 3.2, br: 0, n: '', p: [P(-167, V), P(-157.9, V)] }); } // the straight walk to the porch, in the pictures and not in OpenStreetMap
}
export const badinSolids = (b) => PORCH.posts.map(([u, v]) => { const { P } = frame(b), r = 0.17; return [P(u - r, v - r), P(u + r, v - r), P(u + r, v + r), P(u - r, v + r)]; });

export function drawBadin(b, gbs, tint) {
  if (!b.badin) return; gbs = lean(gbs); const { trim } = gbs, fine = gbs.fine || trim, done = new Set();
  for (const [w, s, n, kind, low] of b.badin) {
    const F = new Face([w[0], w[1]], [w[2], w[3]]), key = [...w, s, n].map((v) => (typeof v === 'number' ? v.toFixed(1) : v)).join(); if (done.has(key)) continue; done.add(key);
    if (n === undefined) { cornice(trim, fine, F, 0, s, EAVE); continue; }
    const h = n > 1 ? 1.06 : 0.62; for (const [i, [y, l]] of ROWS.entries()) if (y > low + 0.3) { const t = y + (F.L > 10 && !i && n > 1 ? 1.6 : l); for (const [a, c] of beside(F, s - h, s + h, t, t + 0.24)) F.flat(trim, a, c, t, t + 0.24, 0.03, STONE); for (const [a, c] of beside(F, s - h, s + h, y - 0.13, y)) { F.flat(trim, a, c, y - 0.13, y, 0.05, STONE); fine.quad(F.P(a, 0.09, y - 0.02), F.P(c, 0.09, y - 0.02), F.P(c, 0, y), F.P(a, 0, y), ...U, shade(STONE, 1.15)); }
      if (kind && i === 1) { F.box(trim, s - 1.25, s + 1.25, 0, 0.16, t + 0.24, t + 0.36, STONE); trim.tri(F.P(s - 1.25, 0.12, t + 0.36), F.P(s + 1.25, 0.12, t + 0.36), F.P(s, 0.12, t + 0.86), U[0], U[1], U[2], STONE); for (const e of [-1, 1]) { const q = [F.P(s + e * 1.32, 0, t + 0.36), F.P(s + e * 1.32, 0.2, t + 0.36), F.P(s, 0.2, t + 0.95), F.P(s, 0, t + 0.95)]; trim.quad(...(e > 0 ? q : q.reverse()), ...U, shade(STONE, 1.1)); } } }
  }
  const { P } = frame(b); for (const [u, a, c] of [[-170.75, -1, 1], [-183.85, 1, -1]]) gable(trim, fine, new Face(P(u, V + a * 3.0), P(u, V + c * 3.0)));
  // a small brick gable in the slope over either end of the wings: lidar, 13.7; those to the west as the ones to the east
  for (const v of [-233.4, -271.55]) for (const [u, k] of [[-161.4, 1], [-191.2, -1]]) gableBay(gbs, new Face(P(u, v - k * 2), P(u, v + k * 2)), 2, 1.2, 0.03, EAVE, EAVE, 12.5, 13.7, 2.2, [[0, 11.1, 0.92, 1.45]], tint, [1.0, 1.0, 1.05], BLUE);
  porch(b, trim, fine);
}

// painted boards under the eave, a boxed cornice out to the gutter with small brackets under it
function cornice(trim, fine, F, s0, s1, y) { if (s1 - s0 < 0.6) return; const o = 0.42; F.box(trim, s0, s1, 0, 0.07, y - 0.85, y - 0.5, PAINT); F.box(trim, s0 - o, s1 + o, 0, o, y - 0.24, y + 0.04, PAINT); const n = Math.max(1, Math.round((s1 - s0) / 1.05)); for (let i = 0; i < n; i++) bracket(fine, F, s0 + (i + 0.5) * (s1 - s0) / n, 0.34, y - 0.46, y - 0.24); }
function bracket(gb, F, s, o, y0, y1) { const a = s - 0.09, c = s + 0.09, p = (x, u, y) => F.P(x, u, y), d = shade(PAINT, 0.8); gb.quad(p(a, o, y0), p(c, o, y0), p(c, o, y1), p(a, o, y1), ...U, PAINT); gb.quad(p(a, 0, y0), p(c, 0, y0), p(c, o, y0), p(a, o, y0), ...U, d); gb.quad(p(c, o, y0), p(c, 0, y0), p(c, 0, y1), p(c, o, y1), ...U, d); gb.quad(p(a, 0, y0), p(a, o, y0), p(a, o, y1), p(a, 0, y1), ...U, d); }

// the gable in the middle: an arched light between two low ones under one stone arch; a blue-grey metal edge comes from the plan
function gable(trim, fine, F) {
  const m = F.L / 2, y = 10.95, arch = (k) => line(0.46, 12.24, 0.46, null, k); spandrel(trim, F, m, arch(0), 12.75, 0.025, STONE); const l = arch(0.02), o = arch(0.24); for (let i = 0; i + 1 < l.length; i++) trim.quad(F.P(m + l[i][0], 0.06, l[i][1]), F.P(m + l[i + 1][0], 0.06, l[i + 1][1]), F.P(m + o[i + 1][0], 0.06, o[i + 1][1]), F.P(m + o[i][0], 0.06, o[i][1]), ...U, shade(STONE, 1.12));
  for (const e of [-1, 1]) { const q = m + e * 0.86; F.box(trim, q - 0.3, q + 0.3, 0, 0.05, 12.0, 12.2, STONE); F.box(trim, m + e * 0.545 - 0.085, m + e * 0.545 + 0.085, 0, 0.05, y, 12.24, STONE); } F.box(trim, m - 1.25, m + 1.25, 0, 0.1, y - 0.16, y, STONE);
}

function porch(b, trim, fine) {
  const { P } = frame(b), o = PORCH, base = baseOf(b), F = new Face(P(o.u1, o.v0), P(o.u1, o.v1)), L = F.L, D = o.u1 - o.u0, y = TER.h(...P(o.u1, V)) - base + 0.05, at = (u, v) => [v - o.v0, u - o.u1];
  const ring = (s, u, gb, k0, y0, k1, y1, col, n = 10) => { for (let i = 0; i < n; i++) { const p = (j, k, z) => { const a = j / n * 6.2832; return F.P(s + Math.cos(a) * k, u + Math.sin(a) * k, z); }; gb.quad(p(i + 1, k0, y0), p(i, k0, y0), p(i, k1, y1), p(i + 1, k1, y1), ...U, col); } };
  F.box(trim, -0.3, L + 0.3, -D, 0.3, y - 0.6, y, [0.42, 0.39, 0.35]);                                   // floor
  F.box(trim, 0, L, -D, 0, o.deck - 0.34, o.deck, PALE); F.box(trim, -0.08, L + 0.08, -D, 0.08, o.deck - 0.08, o.deck + 0.02, PALE); // upper deck
  F.box(trim, 0, L, -D, 0, 5.75, 6.15, PAINT); F.box(trim, -0.42, L + 0.42, -D, 0.42, 6.18, 6.36, PAINT); F.box(trim, -0.42, L + 0.42, -D, 0.42, 6.36, o.top, [0.12, 0.10, 0.09]); // entablature and flat roof
  const teeth = (G, l) => { const n = Math.round(l / 0.23); for (let i = 0; i < n; i++) { const s = (i + 0.5) * l / n; G.box(fine, s - 0.06, s + 0.06, 0.1, 0.3, 6.04, 6.18, PALE); } G.box(fine, -0.1, l + 0.1, 0, 0.1, 5.98, 6.18, PAINT); }; teeth(F, L); /* a close row of teeth under the edge, as in the pictures; brackets a pace apart until now */ for (const G of [new Face(F.xy(0, -D), F.xy(0, 0)), new Face(F.xy(L, 0), F.xy(L, -D))]) teeth(G, G.L);
  const flutes = (s, u, y0, y1) => { for (let i = 0; i < 24; i++) { const p = (j, k, z) => { const a = j / 24 * 6.2832, q = j % 2 ? k - 0.014 : k; return F.P(s + Math.cos(a) * q, u + Math.sin(a) * q, z); }; trim.quad(p(i + 1, 0.168, y0), p(i, 0.168, y0), p(i, 0.143, y1), p(i + 1, 0.143, y1), ...U, PALE); } }; // fluted shafts
  const cols = [...o.posts.map(([u, v]) => at(u, v)), ...[0.4, L - 0.4].map((s) => [s, 0.2 - D])];
  for (const [s, u] of cols) for (const [a, c] of [[y, o.deck - 0.34], [o.deck, 5.75]]) { flutes(s, u, a + 0.14, c - 0.16); F.box(trim, s - 0.2, s + 0.2, u - 0.2, u + 0.2, a, a + 0.08, PALE); F.box(trim, s - 0.19, s + 0.19, u - 0.19, u + 0.19, c - 0.08, c, PALE); ring(s, u, fine, 0.2, a + 0.08, 0.17, a + 0.15, PALE); ring(s, u, fine, 0.145, c - 0.17, 0.19, c - 0.08, PALE); }
  // iron railing between the columns of the upper floor
  const rail = (p, q) => { const G = new Face(F.xy(...p), F.xy(...q)), l = G.L; G.box(trim, 0.15, l - 0.15, -0.025, 0.025, o.deck + 0.92, o.deck + 0.97, IRON); G.box(trim, 0.15, l - 0.15, -0.015, 0.015, o.deck + 0.12, o.deck + 0.15, IRON); const n = Math.round(l / 0.15); for (let i = 1; i < n; i++) { const a = i * l / n - 0.009, c = a + 0.018; for (const [x, z] of [[a, c], [c, a]]) fine.quad(G.P(x, 0, o.deck + 0.15), G.P(z, 0, o.deck + 0.15), G.P(z, 0, o.deck + 0.92), G.P(x, 0, o.deck + 0.92), ...U, IRON); } };
  for (let i = 0; i < 3; i++) rail(cols[i], cols[i + 1]); rail(cols[4], cols[0]); rail(cols[3], cols[5]); // the ground floor's last bay is railed too on the page; left out, the bicycles stand there
  // the door to the deck: a wide glazed opening of oak with a light above; the wall's own windows beside it
  { const B = new Face(P(o.u0, o.v0), P(o.u0, o.v1)), m = B.L / 2, z = o.deck; B.box(trim, m - 1.35, m + 1.35, 0, 0.06, z, z + 2.62, shade(OAK, 0.55)); for (const [a, c] of [[-1.25, -0.72], [-0.6, 0.6], [0.72, 1.25]]) { B.flat(trim, m + a, m + c, z + (c - a > 1 ? 0.1 : 0.7), z + 1.95, 0.065, DARK); B.flat(trim, m + a, m + c, z + 2.08, z + 2.5, 0.065, [0.05, 0.06, 0.07]); } B.box(fine, m - 0.04, m + 0.04, 0.06, 0.08, z + 0.1, z + 1.95, shade(OAK, 0.55)); B.box(trim, m - 1.5, m + 1.5, 0, 0.08, z + 2.62, z + 2.8, STONE); }
}
