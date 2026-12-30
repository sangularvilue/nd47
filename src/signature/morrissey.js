// Morrissey Hall, 1925-26, as photographs show it. Pages looked at (nothing of them is copied): residentiallife.nd.edu morrissey-hall; tour.nd.edu morrissey-hall; street pictures of about 2012 for the sides the newer ones leave out.
// Roofs, dormers, tower and spire: lidar (USGS 2017); heights of courses and windows worked out from the pictures against those. Everything goes into the shared builders of buildFitted.
import { brickTint } from '../halls.js';
import { sill } from './hardware.js';
import { W } from '../geo.js';
import { TER, baseOf } from '../terrain.js';
import { CONC, OAK, lantern, line, spandrel, sweep } from './south.js';
import { leaf, shield } from './southquad.js';
import { DARK, Face, WARM as LIME, WARM_D as LIME_D, gableBay, lean, joinWalls, robed } from './sash.js';

const ID = 152173977, U = [[0, 0], [1, 0], [1, 1], [0, 1]], VERD = [0.07, 0.20, 0.155], METAL = [0.085, 0.062, 0.05], SLATE = [1.0, 0.98, 1.06], shade = (c, k) => c.map((v) => v * k);
const EAVE = 11.8, ROWS = [[3.85, 1.6], [6.95, 1.65], [9.95, 1.6]], PAIR = 0.6, WIDE = 0.86, BELT = [3.0, 3.17];
const T = { u0: -294.6, u1: -284, v0: -221.4, v1: -210.2 }; // the tower
// columns of windows by the side they are on, in the hall's own frame: [place, 2 a pair or 1 single, 'g' a bay that ends in a gable]. Places are those of the lidar's dormers; the east side, the end of the north wing and the inner faces as their counterparts, assumed
const SIDES = [
  { v: -221.2, c: [[-307.5, 2], [-302.2, 2, 'g'], [-296.9, 2], [-281.2, 2], [-275.6, 2, 'g'], [-270.6, 2]] },
  { v: -209.5, c: [[-307.1, 2], [-302.1, 2, 'g'], [-298.4, 1], [-295.8, 1], [-281.9, 1], [-279.2, 1], [-275.4, 2, 'g'], [-270.6, 2]] },
  { v: -228.6, c: [[-319.2, 2], [-313.0, 2], [-265.3, 2], [-259.2, 2]] }, { v: -202.4, c: [[-319.2, 2], [-313.2, 2], [-265.3, 2], [-259.2, 2]] },
  { v: -189.9, c: [[-291.6, 2], [-286.5, 2]] },
  { u: -294.2, c: [[-194.6, 2], [-199.2, 2], [-204.1, 2]] }, { u: -283.9, c: [[-194.1, 2], [-199.3, 2], [-204.2, 2]] },
  { u: -322.2, c: [[-206.1, 2, 'o'], [-211.5, 2], [-215.7, 1, 'g'], [-219.8, 2], [-225, 2]] }, { u: -256.1, c: [[-206.1, 2], [-212.2, 2], [-215.9, 1, 'g'], [-219.6, 2], [-225, 2]] },
  { u: -310, c: [[-224.9, 1], [-206, 1]] }, { u: -268.4, c: [[-224.9, 1], [-206, 1]] },
];
const frame = (b) => { const c = Math.cos(b.ax), s = Math.sin(b.ax); return { P: (u, v) => [u * c - v * s, u * s + v * c], L: (x, y) => [x * c + y * s, -x * s + y * c] }; };
const door = { s: 7.2, h: 0.95, y: 2.6, o: 1.7, wide: 2.1, tread: 0.32 }; // in the right-hand bay of the tower front; s from its left corner
const front = (b) => { const { P } = frame(b); return new Face(P(T.u0, T.v0), P(T.u1, T.v0)); };
const steps = (b) => { const F = front(b), g = TER.h(...F.xy(door.s, door.o + 1)) - baseOf(b), n = Math.max(1, Math.round((door.y - g) / 0.16)); return { F, g, n, h: (door.y - g) / n }; };

export function prepareMorrissey(data) {
  const b = data.buildings.find((q) => q.id === ID); if (!b?.w || b.m.length < 9) return; const { P, L } = frame(b), base = baseOf(b);
  joinWalls(b, EAVE);
  b.w = b.w.filter((w) => !(w[6] > 5 && w[5] - w[4] < 0.1)); for (const w of b.w) if (w[6] > 5) w[6] = 5.7; // ends of the flat-topped wings, inside the cross gables; the north gable stops at 17.5 (lidar)
  b.tint = brickTint(ID); b.fascia = METAL; b.edge = METAL; b.over = 0.1; b.stone = LIME; b.slate = 1.4;
  const side = (w) => { const p = L(w[0], w[1]), q = L(w[2], w[3]), along = Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1]), d = SIDES.find((r) => (along ? r.v !== undefined && Math.abs(r.v - p[1]) < 0.4 : r.u !== undefined && Math.abs(r.u - p[0]) < 0.4)); return d && { d, along, at: (k) => (along ? (k - p[0]) * Math.sign(q[0] - p[0]) : (k - p[1]) * Math.sign(q[1] - p[1])) }; };
  const tower = (w) => { const [u, v] = L((w[0] + w[2]) / 2, (w[1] + w[3]) / 2); return w[5] > 20 && u > T.u0 - 0.3 && u < T.u1 + 0.3 && v > T.v0 - 0.3 && v < T.v1 + 0.3; };
  b.bays = [];
  b.plan = (w) => {
    if (tower(w)) return 'own'; const len = Math.hypot(w[2] - w[0], w[3] - w[1]), q = side(w), F = new Face([w[0], w[1]], [w[2], w[3]]);
    if (w[6] > 0 && w[5] - w[4] < 0.1) { // a gable: today's pale coping with kneelers, a thin metal edge on the gable with the oriel
      const oriel = q && q.d.u === -322.2 && L(w[0], w[1])[1] > -212; return { win: [], gable: [[len / 2, 12.9, 0.8, 1.45]], ...(oriel ? { edge: METAL } : {}) };
    }
    if (!q) return { win: [], belt: null }; const win = [], ground = (s) => TER.h(...F.xy(s, 1.2)) - base;
    for (const [k, n, kind] of q.d.c) {
      const s = q.at(k); if (s < 0.6 || s > len - 0.6) continue; if (kind === 'g') { b.bays.push([w.slice(0, 4), s, n]); continue; }
      const xs = n > 1 ? [-PAIR, PAIR] : [0]; for (const [y, h] of ROWS) if (!(kind === 'o' && y < 4)) for (const e of xs) win.push([s + e, y, WIDE, h]);
      if (kind === 'o') b.oriel = [w.slice(0, 4), s]; const g = ground(s); if (g < 1.7) for (const e of xs) win.push([s + e, Math.max(0.75, g + 0.25), WIDE, 2.2 - Math.max(0.75, g + 0.25)]);
    }
    return { win, belt: w[4] < 0 ? BELT : null, gable: w[6] > 0 ? [[len / 2, 13.0, 0.9, 1.5]] : null };
  };
  // dormers: places of the lidar, lights from the pictures; the gabled ones belong to the walls
  const M = (i, l, c, w, n) => [3, i, l, c * (b.m[i][3] - 0.75), w, 14.85, n], put = (i, list) => list.map(([k, w, n, c]) => { const m = L(b.m[i][0], b.m[i][1]); return M(i, b.m[i][4] ? k - m[1] : k - m[0], c, w, n); }), of = (u, v) => b.m.findIndex((m) => { const q = L(m[0], m[1]); return Math.abs(q[0] - u) < 0.6 && Math.abs(q[1] - v) < 0.6; });
  b.rf = [...put(of(-289, -215.4), [[-307.3, 2.76, 2, -1], [-296.9, 2.76, 2, -1], [-281.2, 2.76, 2, -1], [-270.7, 2.76, 2, -1], [-307.1, 1.76, 1, 1], [-298.4, 1.76, 1, 1], [-295.8, 1.76, 1, 1], [-281.9, 1.76, 1, 1], [-279.2, 1.76, 1, 1], [-270.6, 1.76, 1, 1]]),
    ...put(of(-289, -202.5), [-194.6, -199.2, -204.1].flatMap((k) => [[k, 2.5, 2, 1], [k, 2.5, 2, -1]])), ...put(of(-316.1, -215.6), [[-211.5, 2.5, 2, 1], [-219.8, 2.5, 2, 1]]), ...put(of(-262.25, -215.6), [[-212.2, 2.7, 2, -1], [-219.6, 2.7, 2, -1]]),
    ...put(of(-262.25, -206.1), [[-261.6, 1.9, 1, 1]]), ...put(of(-316.1, -206.1), [[-316.3, 1.9, 1, 1]]), ...put(of(-262.25, -225), [[-260.4, 2.5, 2, -1]]), ...put(of(-316.1, -225), [[-316, 2.4, 2, -1]])];
  data.doors = (data.doors || []).filter((d) => d[5] !== ID); // drawn below
  { const F = front(b); data.roads.push({ t: 'footway', f: 1, w: 3, br: 0, n: '', p: [F.xy(door.s, door.o + 0.6), F.xy(door.s, 6.5), P(-287.6, -230.5), P(-283.6, -234.2)] }); }
}
// the landing and its steps, to walk on; their cheeks and the buttresses, to walk into
export function morrisseyGround(data) {
  const b = data.buildings.find((q) => q.id === ID); if (!b?.bays) return []; const { F, n, h } = steps(b), z = baseOf(b) + door.y, far = door.o + (n - 1) * door.tread, C = [F.xy(door.s - door.wide, 0), F.xy(door.s + door.wide, 0), F.xy(door.s - door.wide, far), F.xy(door.s + door.wide, far)];
  return [{ level: null, x0: Math.min(...C.map((q) => q[0])), x1: Math.max(...C.map((q) => q[0])), y0: Math.min(...C.map((q) => q[1])), y1: Math.max(...C.map((q) => q[1])), h: (x, y) => { const dx = x - F.p[0], dy = y - F.p[1], s = dx * F.d[0] + dy * F.d[1], o = dx * F.n[0] + dy * F.n[1]; return Math.abs(s - door.s) > door.wide || o < 0 || o > far ? null : z - Math.max(0, Math.ceil((o - door.o) / door.tread)) * h; } }];
}
const X = { corner: 2.15, mid: [4.65, 5.95], end: 10.6, out: 0.6 }; // buttresses of the tower front
export function morrisseySolids(b) { if (!b.bays) return []; const F = front(b), box = (s0, s1) => [F.xy(s0, 0), F.xy(s1, 0), F.xy(s1, X.out), F.xy(s0, X.out)]; return [box(0, X.corner), box(...X.mid), box(X.end - X.corner, X.end)]; }

export function drawMorrissey(b, gbs, tint) {
  if (!b.bays) return; gbs = lean(gbs, 0.2); const { trim, plain } = gbs, fine = gbs.fine || trim, { P } = frame(b);
  { const done = new Set(); for (const [w, s, n] of b.bays) { const F = new Face([w[0], w[1]], [w[2], w[3]]), k = F.xy(s).map((v) => v.toFixed(1)).join(); if (done.has(k)) continue; done.add(k); const xs = n > 1 ? [-PAIR, PAIR] : [0], half = n > 1 ? 1.45 : 1.0, g = TER.h(...F.xy(s, 1)) - baseOf(b), top = n > 1 ? 16.25 : 15.6, low = Math.max(0.75, g + 0.25);
    gableBay(gbs, F, s, half, 0.2, -1.5, EAVE, 14.8, top, 1.35, [...ROWS, [12.85, 1.55]].flatMap(([y, h]) => xs.map((e) => [e, y, WIDE, h])).concat(g < 1.7 ? xs.map((e) => [e, low, WIDE, 2.2 - low]) : []), tint, SLATE.map((v) => v * 1.25), LIME); F.box(trim, s - half - 0.03, s + half + 0.03, 0.2, 0.26, ...BELT, LIME);
    for (const e of [-1, 1]) { const q = s + e * (half + 0.12); F.box(trim, q - 0.045, q + 0.045, 0.03, 0.12, g, EAVE - 0.3, METAL); F.box(trim, q - 0.12, q + 0.12, 0.02, 0.2, EAVE - 0.6, EAVE - 0.25, METAL); } } }
  // two metal housings on the flat of the roof (lidar, 17.3 m)
  for (const u of [-313.4, -264.4]) { const p = P(u, -214.3), F = new Face(p, P(u, -210.6)); F.box(trim, 0, 3.7, -1.1, 1.1, 15.4, 17.3, [0.12, 0.095, 0.11]); }
  if (b.oriel) oriel(b, gbs); tower(b, gbs, tint);
}

// the bay window of bronze on the end towards the lake
function oriel(b, { trim, fine = trim }) {
  const [w, s] = b.oriel, F = new Face([w[0], w[1]], [w[2], w[3]]), M = [0.075, 0.095, 0.08], G = [0.03, 0.035, 0.04], o = 0.55, h = 0.95, y0 = 2.75, y1 = 6.2;
  F.box(trim, s - h, s + h, 0, o, y0, y0 + 0.75, M); F.box(trim, s - h, s + h, 0, o, y1 - 0.35, y1, M); F.box(trim, s - h + 0.03, s + h - 0.03, 0, o - 0.05, y0 + 0.7, y1 - 0.3, G); F.box(trim, s - h - 0.06, s + h + 0.06, 0, o + 0.06, y1, y1 + 0.09, M); F.box(trim, s - h + 0.1, s + h - 0.1, 0, o - 0.12, y0 - 0.22, y0, shade(M, 0.8));
  for (let i = 0; i <= 4; i++) { const x = s - h + 0.035 + i * (2 * h - 0.07) / 4; F.box(fine, x - 0.035, x + 0.035, o - 0.06, o + 0.01, y0 + 0.7, y1 - 0.3, M); F.box(fine, x - 0.05, x + 0.05, o - 0.05, o + 0.05, y1 + 0.09, y1 + 0.42, M); } for (const y of [4.2, 4.95]) F.box(fine, s - h, s + h, o - 0.05, o, y, y + 0.05, M);
  for (let i = 0; i < 4; i++) { const x = s - h + (i + 0.5) * (2 * h) / 4; F.box(fine, x - 0.17, x + 0.17, o, o + 0.03, y0 + 0.15, y0 + 0.62, shade(M, 1.5)); fine.tri(F.P(x - 0.2, o + 0.05, y1 + 0.09), F.P(x + 0.2, o + 0.05, y1 + 0.09), F.P(x, o + 0.05, y1 + 0.36), U[0], U[1], U[2], M); }
}

function tower(b, gbs, tint) {
  const { trim, plain } = gbs, fine = gbs.fine || trim, { P } = frame(b), F = front(b), pale = LIME, base = -1.5, R = 20.45, TOP = 22.4, brick = (s0, s1, o0, o1, y0, y1) => F.box(plain, s0, s1, o0, o1, y0, y1, tint, true), stone = (s0, s1, o0, o1, y0, y1, c = pale) => F.box(trim, s0, s1, o0, o1, y0, y1, c), bit = (...a) => F.box(fine, ...a.slice(0, 6), a[6] || pale);
  const corners = [[0, X.corner], [X.end - X.corner, X.end]];
  // buttresses: brick with stone at the foot, a sunk stone panel, weatherings that step back, then slim piers of brick and stone
  for (const [i, [a, c]] of corners.entries()) {
    brick(a, c, -0.3, X.out, base, 16.2); brick(a - 0.04, c + 0.04, -0.05, X.out + 0.06, base, 3.0); /* brick to the ground, with one course of stone, as on the page of tour.nd.edu; all stone until now */ stone(a - 0.08, c + 0.08, -0.05, X.out + 0.1, 3.0, 3.17);
    for (let k = 0; k < 4; k++) { const y = 16.2 + k * 0.62, o = X.out - k * 0.13; stone(a - 0.03, c + 0.03, -0.3, o, y, y + 0.36); brick(a, c, -0.3, o - 0.13, y + 0.36, y + 0.62); }
    const m = i ? a + 0.62 : c - 0.62, q = (s0, s1, y0, y1, o = 0.03, l = pale) => F.box(trim, m + s0, m + s1, X.out, X.out + o, y0, y1, l); q(-0.5, 0.5, 10.7, 13.7); q(-0.36, 0.36, 10.9, 13.4, 0.035, LIME_D); trim.tri(F.P(m - 0.5, X.out + 0.03, 13.7), F.P(m + 0.5, X.out + 0.03, 13.7), F.P(m, X.out + 0.03, 14.7), U[0], U[1], U[2], pale);
    { // blind tracery: two lancets under a ring with a curl in it, sunk into the panel
      const o = X.out + 0.036, up = 0.1, Y = 12.98, R0 = 0.3, at = (a, k) => [m + Math.cos(a) * k, Y + Math.sin(a) * k], strip = (p, w) => { for (let k = 0; k + 1 < p.length; k++) { const [a, c] = [p[k], p[k + 1]], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, u = -(c[1] - a[1]) / l * w, v = (c[0] - a[0]) / l * w, P4 = (q, e, d) => F.P(q[0] + u * e, d, q[1] + v * e); fine.quad(P4(a, -1, o + up), P4(c, -1, o + up), P4(c, 1, o + up), P4(a, 1, o + up), ...U, pale); fine.quad(P4(a, 1, o + up), P4(c, 1, o + up), P4(c, 1, o), P4(a, 1, o), ...U, LIME_D); fine.quad(P4(a, -1, o), P4(c, -1, o), P4(c, -1, o + up), P4(a, -1, o + up), ...U, LIME_D); } };
      F.flat(trim, m - 0.33, m + 0.33, 10.95, 13.32, o + 0.002, shade(LIME_D, 0.55)); strip(Array.from({ length: 17 }, (_, k) => at(-k / 16 * Math.PI * 2, R0)), 0.045); const g = i ? 1 : -1, S = (e) => Array.from({ length: 7 }, (_, k) => { const w = Math.PI / 2 - k / 6 * Math.PI; return [m + e * g * Math.cos(w) * R0 / 2, Y + e * R0 / 2 + e * Math.sin(w) * R0 / 2 * (1)]; }); strip(S(1), 0.035); strip(S(-1), 0.035);
      bit(m - 0.045, m + 0.045, o, o + up, 10.95, Y - R0); for (const e of [-1, 1]) { strip([[m + e * 0.33, 12.2], [m + e * 0.28, 12.42], [m + e * 0.17, 12.62]], 0.04); strip([[m + e * 0.02, 12.25], [m + e * 0.07, 12.45], [m + e * 0.17, 12.62]], 0.03); bit(m + e * 0.34 - 0.04, m + e * 0.34 + 0.04, o, o + up, 10.95, 13.35); for (const [c, y] of [[0.24, 13.27], [0.24, 12.68]]) bit(m + e * c - 0.08, m + e * c + 0.08, o, o + up * 0.7, y - 0.05, y + 0.05); }
    }
  }
  { const [a, c] = X.mid, m = (a + c) / 2; brick(a, c, -0.3, 0.5, base, 15.6); brick(a - 0.04, c + 0.04, -0.05, 0.56, base, 3.0); stone(a - 0.08, c + 0.08, -0.05, 0.6, 3.0, 3.17); for (let k = 0; k < 3; k++) { const y = 15.6 + k * 0.62, o = 0.5 - k * 0.12; stone(a - 0.03, c + 0.03, -0.3, o, y, y + 0.36); brick(a + 0.02, c - 0.02, -0.3, o - 0.12, y + 0.36, y + 0.62); }
    brick(m - 0.38, m + 0.38, -0.05, 0.16, 17.4, 20.0); stone(m - 0.3, m + 0.3, -0.34, 0.2, 20.0, 22.6); stone(m - 0.2, m + 0.2, -0.24, 0.1, 22.6, 22.95); stone(m - 0.09, m + 0.09, -0.14, 0.0, 22.95, 23.3);
    // the saint on his corbel under a canopy
    for (let k = 0; k < 3; k++) stone(m - 0.2 - k * 0.08, m + 0.2 + k * 0.08, 0.5, 0.66 + k * 0.1, 6.2 + k * 0.18, 6.38 + k * 0.18); robed(fine, F, m, 0.72, 6.74, 1.75, [0.66, 0.64, 0.58], 12); leaf(F, fine, m, 6.52, 0.24, 0.87); for (const e of [-1, 1]) leaf(F, fine, m + e * 0.2, 6.36, 0.16, 0.76); for (let k = 0; k < 4; k++) { const p = a - 0.04, q = c + 0.04, o = 0.98 - k * 0.12, i = o - 0.12, y = 9.66 + k * 0.27, h = y + 0.17, t = y + 0.27, f = (...Q) => trim.face(...Q.map((v) => F.P(...v)), pale); f([p, o, y], [q, o, y], [q, o, h], [p, o, h]); f([p, o, h], [q, o, h], [q, i, t], [p, i, t]); f([p, 0.4, y], [p, o, y], [p, o, h], [p, 0.4, h]); f([q, o, y], [q, 0.4, y], [q, 0.4, h], [q, o, h]); f([p, 0.4, h], [p, o, h], [p, i, t], [p, 0.4, t]); f([q, o, h], [q, 0.4, h], [q, 0.4, t], [q, i, t]); } trim.face(F.P(a - 0.04, 0.98, 9.66), F.P(a - 0.04, 0.4, 9.66), F.P(c + 0.04, 0.4, 9.66), F.P(c + 0.04, 0.98, 9.66), LIME_D); /* each step sheds the rain: a riser and a slope in one, no flat treads for the shadow map to break up into dots */ for (const e of [-1, 0, 1]) { bit(m + e * 0.3 - 0.04, m + e * 0.3 + 0.04, 0.96, 1.04, 8.6, 9.5); bit(m + e * 0.3 - 0.02, m + e * 0.3 + 0.02, 0.98, 1.02, 9.5, 9.66); } stone(m - 0.34, m + 0.34, 0.5, 0.53, 6.74, 8.9, LIME_D); stone(m - 0.36, m + 0.36, 0.5, 1.0, 8.75, 9.05); bit(m - 0.28, m + 0.28, 0.5, 0.92, 9.05, 9.3); bit(m - 0.34, m + 0.34, 0.5, 0.9, 9.3, 9.66, LIME_D); } // the stepped cap over the canopy: same page
  // the two bays: a stone field with three lights to a floor, a flat arch, a pierced band, slim openings above
  for (const [i, m] of [3.4, door.s].entries()) {
    const h = 1.25, rows = [[7.0, 1.5], [9.95, 1.45], [12.6, 1.5]], win = rows.flatMap(([y, l]) => [-0.79, 0, 0.79].map((e) => [m + e, y, 0.62, l])), low = i ? [] : [-0.5, 0.5].map((e) => [m + e, 3.7, 0.66, 1.7]), holes = [...win, ...low].map(([s, y, w, l]) => [s - w / 2, y, s + w / 2, y + l]);
    const dl = (k) => line(door.h, 4.5, 0.55, door.y, k); if (i) holes.push([m - 1.2, base, m + 1.2, 5.45]);
    F.pierce(trim, m - h, m + h, base, 15.0, holes, -0.28, pale); for (const q of [...win, ...low]) F.sash(gbs, q, -0.29);
    for (const e of [-1, 1]) bit(m + e * 0.395 - 0.06, m + e * 0.395 + 0.06, -0.28, -0.2, 6.6, 14.2); for (const [y] of rows) { bit(m - h, m + h, -0.28, -0.17, y - 0.12, y); } // plain stone between the rows; sunk panels until now stone(m - h, m + h, -0.28, -0.02, 6.62, 6.86); stone(m - h, m + h, -0.28, -0.12, 6.46, 6.62, LIME_D);
    if (!i) for (const e of [-0.5, 0.5]) { const c = m + e; F.flat(trim, c - 0.33, c + 0.33, 5.52, 6.3, -0.275, shade(LIME_D, 0.7)); for (const q of [-0.33, 0.27]) bit(c + q, c + q + 0.06, -0.28, -0.18, 5.5, 6.32); bit(c - 0.33, c + 0.33, -0.28, -0.18, 6.27, 6.34); bit(c - 0.36, c + 0.36, -0.28, -0.14, 5.42, 5.52); shield(F, fine, c, 5.98, 0.34, -0.24); for (const [x, y] of [[-0.18, 6.14], [0.18, 6.14], [-0.17, 5.72], [0.17, 5.72], [0, 5.66]]) leaf(F, fine, c + x, y, 0.11, -0.25); } // carved panels over the two low lights
    else { sweep(trim, F, m, [[0, -0.13], [0.01, 0.02], [0.07, 0.04], [0.2, -0.02], [0.24, -0.13]], (k) => line(1.18, 5.42, 0.42, null, k)); stone(m - 0.13, m + 0.13, -0.13, 0.08, 5.74, 6.14); for (const e of [-1, 1]) for (const [x, y] of [[0.95, 5.74], [0.62, 5.86], [0.3, 5.93]]) leaf(F, fine, m + e * x, y, 0.1, 0.0); } // a carved hood over the door
    const arch = (k) => line(h, 14.15, 0.45, null, k); spandrel(trim, F, m, arch(0), 15.45, 0.05, pale); { const l = arch(0); for (let k = 0; k + 1 < l.length; k++) trim.quad(F.P(m + l[k][0], -0.28, l[k][1]), F.P(m + l[k + 1][0], -0.28, l[k + 1][1]), F.P(m + l[k + 1][0], 0.05, l[k + 1][1]), F.P(m + l[k][0], 0.05, l[k][1]), ...U, LIME_D); }
    for (const e of [-0.95, -0.5, 0, 0.5, 0.95]) leaf(F, fine, m + e, 14.98 - e * e * 0.34, 0.14, 0.05); // bosses under the band
    // pierced band: dark behind, five round-headed openings between posts
    F.flat(trim, m - h, m + h, 15.45, 16.45, -0.02, DARK); stone(m - h, m + h, -0.05, 0.14, 15.38, 15.6); stone(m - h, m + h, -0.05, 0.14, 16.3, 16.5); for (let k = 0; k <= 5; k++) stone(m - h + k * 0.5 - (k ? 0.06 : 0), m - h + k * 0.5 + (k < 5 ? 0.06 : 0), -0.02, 0.09, 15.6, 16.3); for (let k = 0; k < 5; k++) for (const e of [-1, 1]) { const x = m - h + 0.25 + k * 0.5; fine.tri(...[F.P(x + e * 0.19, 0.08, 15.95), F.P(x + e * 0.19, 0.08, 16.3), F.P(x, 0.08, 16.3)][e > 0 ? 'slice' : 'reverse'](), U[0], U[1], U[2], pale); }
    const slim = [[m, 16.95, 0.5, 1.0], [m, 18.35, 0.5, 1.05]]; F.pierce(plain, m - h, m + h, 16.45, R, slim.map(([s, y, w, l]) => [s - w / 2, y, s + w / 2, y + l]), 0, tint, true); for (const q of slim) F.sash(gbs, q); stone(m - 0.36, m - 0.25, 0, 0.03, 16.85, 19.5); stone(m + 0.25, m + 0.36, 0, 0.03, 16.85, 19.5); stone(m - 0.25, m + 0.25, 0, 0.03, 17.95, 18.35); { const l = line(0.25, 19.15, 0.25, null, 0); spandrel(trim, F, m, l, 19.58, 0.03, pale); }
  }
  { // the door: a low arch in stone, two leaves of oak, a light over them; landing, steps and their low cheeks; a lantern
    const m = door.s, y = door.y, l = (k) => line(door.h, 4.5, 0.55, y, k), { g, n, h } = steps(b); sweep(trim, F, m, [[0, -0.62], [0, -0.3], [0.09, -0.27], [0.12, -0.14], [0.22, -0.12], [0.25, 0]], l); spandrel(trim, F, m, l(0.2), 6.46, -0.13, pale); for (const e of [-1, 1]) stone(...[m + e * 1.15, m + e * 1.25].sort((p, q) => p - q), -0.28, -0.1, y, 6.46);
    F.flat(trim, m - 1, m + 1, y, 5.1, -0.6, shade(OAK, 0.3)); for (let k = 0; k < 8; k++) { const a = m - 0.95 + k * 0.2375; F.flat(trim, a + 0.006, a + 0.231, y, 4.45, -0.57 - (k % 2) * 0.004, shade(OAK, 1 + (k * 37 % 10) * 0.02)); } F.flat(trim, m - 0.85, m + 0.85, 4.56, 5.05, -0.56, [0.05, 0.07, 0.085]); F.box(trim, m - 0.95, m + 0.95, -0.6, -0.5, 4.45, 4.56, OAK); { const p = l(0), q = l(-0.13); for (let k = 0; k + 1 < p.length; k++) trim.quad(F.P(m + q[k][0], -0.52, q[k][1]), F.P(m + q[k + 1][0], -0.52, q[k + 1][1]), F.P(m + p[k + 1][0], -0.52, p[k + 1][1]), F.P(m + p[k][0], -0.52, p[k][1]), ...U, shade(OAK, 1.15)); } // the oak frame follows the arch
    for (const e of [-1, 1]) { F.box(fine, m + e * 0.48 - 0.1, m + e * 0.48 + 0.1, -0.57, -0.55, 3.75, 4.2, DARK); F.box(fine, m + e * 0.08 - 0.02, m + e * 0.08 + 0.02, -0.57, -0.48, 3.45, 3.8, DARK); }
    sill(F, gbs, m - 0.95, m + 0.95, y, -0.56, door.o);
    F.box(trim, m - door.wide, m + door.wide, -0.62, door.o, y - 1.4, y, CONC); for (let k = 1; k < n; k++) F.box(trim, m - door.wide, m + door.wide, door.o + (k - 1) * door.tread, door.o + k * door.tread, g - 0.4, y - k * h, CONC); for (const e of [-1, 1]) for (const [o0, o1, t] of [[X.out, 1.35, 0.62], [1.35, door.o + 0.4, 0.12]]) { const [p, q] = [m + e * door.wide, m + e * (door.wide + 0.45)].sort((a, b) => a - b); brick(p, q, o0, o1, base, y + t - 0.13); stone(p - 0.03, q + 0.03, o0, o1 + 0.04, y + t - 0.13, y + t); } // cheeks of brick under stone, in two steps
    lantern(trim, fine, F, (X.mid[0] + X.mid[1]) / 2, 0.5, 4.75);
  }
  // the other three sides from the wings' roofs up, brick with two windows; the pierced parapet round all four; corner turrets
  const ring = [[T.u0, T.v0], [T.u1, T.v0], [T.u1, T.v1], [T.u0, T.v1]];
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % 4], S = new Face(P(...p), P(...q)), L = S.L, t = 0.3, c = 1.9;
    if (i) { const win = [[L * 0.36, 17.2, 0.8, 1.5], [L * 0.64, 17.2, 0.8, 1.5]]; S.pierce(plain, 0, L, 11, R, win.map(([s, y, w, l]) => [s - w / 2, y, s + w / 2, y + l]), 0, tint, true); for (const w of win) S.sash(gbs, w); }
    // low front wall of the tower beside the bays' reveals needs none: the buttresses close it
    S.box(trim, 0, L, -t, 0.12, R - 0.1, R + 0.16, pale); const spans = i ? [[L / 2 - 2.1, L / 2 + 2.1, 8]] : [[2.05, 4.95, 5], [5.65, 8.55, 5]]; let a = c;
    for (const [x0, x1, n] of [...spans, [L - c, L - c, 0]]) { if (x0 > a + 0.02) S.box(plain, a, x0, -t, 0, R + 0.16, TOP - 0.2, tint, true); a = x1; if (!n) continue; S.box(trim, x0, x1, -t, 0.02, R + 0.16, R + 0.5, pale); S.box(trim, x0, x1, -t, 0.02, TOP - 0.55, TOP - 0.2, pale); for (let k = 0; k <= n; k++) { const s = x0 + (x1 - x0) * k / n; S.box(trim, Math.max(x0, s - 0.08), Math.min(x1, s + 0.08), -t + 0.04, -0.02, R + 0.5, TOP - 0.55, pale); } }
    S.box(trim, c, L - c, -t - 0.06, 0.08, TOP - 0.2, TOP, pale);
    // turret on the corner this side begins at: brick shaft, bands of stone, a cap that narrows
    const spire = i === 1, r = 1.0, A = Face.at(S.xy(r - 0.1, -(r - 0.1)), S.d), oct = (k, y) => Array.from({ length: 8 }, (_, j) => { const w = Math.PI / 8 + j * Math.PI / 4; return A.P(Math.cos(w) * k * 1.08, Math.sin(w) * k * 1.08, y); }), tube = (gb, k0, y0, k1, y1, col, br) => { const m = oct(k0, y0), o = oct(k1, y1), w = k0 * 0.83 / 1.6; for (let j = 0; j < 8; j++) { const z = (j + 1) % 8; gb.quad(m[z], m[j], o[j], o[z], ...(br ? [[(j + 1) * w, y0 / 1.6], [j * w, y0 / 1.6], [j * w, y1 / 1.6], [(j + 1) * w, y1 / 1.6]] : U), col); } };
    tube(plain, r, i > 1 ? 14.5 : 18.6, r, 21.4, tint, true); tube(trim, r, R - 0.1, r + 0.08, R + 0.05, pale); tube(trim, r + 0.08, R + 0.05, r + 0.08, R + 0.2, pale); tube(trim, r + 0.03, 21.4, r + 0.03, 22.6, pale); tube(trim, r + 0.03, 22.6, r - 0.12, 22.8, LIME_D); tube(trim, r - 0.12, 22.8, r - 0.14, 23.3, pale); tube(trim, r - 0.14, 23.3, 0.02, 23.45, LIME_D);
    for (let j = 0; j < 8; j++) { const w = j * Math.PI / 4, x = Math.cos(w), z = Math.sin(w), k = r * 1.0; A.box(fine, x * k - 0.12, x * k + 0.12, z * k - 0.12, z * k + 0.12, 22.0, 23.1, LIME_D); }
    if (spire) { // green copper: an open-looking stem with rungs, a crocketed bulb, a thin spike, a cross
      tube(trim, r - 0.1, 23.3, 0.62, 24.0, pale); tube(trim, 0.5, 23.7, 0.36, 25.3, shade(VERD, 0.45)); for (let j = 0; j < 8; j++) { const w = Math.PI / 8 + j * Math.PI / 4, x = Math.cos(w), z = Math.sin(w); A.box(trim, x * 0.47 - 0.035, x * 0.47 + 0.035, z * 0.47 - 0.035, z * 0.47 + 0.035, 23.7, 25.3, VERD); } for (let k = 0; k < 4; k++) tube(fine, 0.53 - k * 0.03, 23.9 + k * 0.38, 0.53 - k * 0.03, 23.98 + k * 0.38, VERD);
      tube(trim, 0.36, 25.3, 0.6, 25.55, VERD); tube(trim, 0.6, 25.55, 0.55, 25.8, VERD); tube(trim, 0.55, 25.8, 0.2, 26.35, VERD); tube(trim, 0.2, 26.35, 0.05, 28.6, VERD); for (let j = 0; j < 8; j++) { const w = j * Math.PI / 4, x = Math.cos(w), z = Math.sin(w); for (const [k, y] of [[0.66, 25.6], [0.45, 26.0]]) A.box(fine, x * k - 0.06, x * k + 0.06, z * k - 0.06, z * k + 0.06, y, y + 0.2, VERD); }
      for (let k = 0; k < 6; k++) { const w = 0.17 - k * 0.018; A.box(fine, -w, w, -w, w, 26.6 + k * 0.33, 26.66 + k * 0.33, VERD); } A.box(trim, -0.03, 0.03, -0.03, 0.03, 28.5, 29.0, VERD); A.box(trim, -0.16, 0.16, -0.03, 0.03, 28.75, 28.81, VERD);
    }
  });
}
