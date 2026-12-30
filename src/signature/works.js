// The power plant north of the residence halls and the cooling towers behind it: the map has only a paved patch with its name.
// Masses, stacks, silo and ducts by the lidar of 2017 and the public aerial of 2022 (NAIP), one box to every level of roof; the two white tanks only by the aerial, their height by its shadow.
// The ramp east of the College of Business: the lidar has a drive going down 5.6 m between upright walls, the aerial its walls and a paler roadway; its mouth, the rail and the exact width are guesses.
//   Guesses: plain brick walls without windows, the one door where the aerial shows a path through the lawn to the south wall, louvres in the sides of the cooling towers, the legs of the filter house.
import { W } from '../geo.js';
import { TER } from '../terrain.js';
import { shade, LIME, U } from './eastparts.js';
import { line, PIN, rail } from './sports.js';

export const RAMP = 4294967301, POWER = 4294967297, COOL = 236663806, COOL2 = 4294967298, STORE = [4294967299, 4294967300];
const STEEL = [0.36, 0.365, 0.37], DUCT = [0.52, 0.53, 0.54], CREAM = [0.62, 0.59, 0.51], DARK = [0.035, 0.036, 0.038], WHITE = [0.68, 0.675, 0.65], TAR = '6a665f', GRAVEL = 'aa9c8a', BLACK = '4a4e55';
// x0, x1, y0, y1, roof over the datum, colour
const BOXES = [[176.5, 190, 298.5, 320, 13.3, TAR], [190, 208, 298.5, 320, 22.4, TAR], [200, 208, 298.6, 311, 25.3, TAR], [208, 240, 291, 311, 11.3, GRAVEL], [214.5, 240, 308.4, 311, 18, TAR], [240, 248, 292, 312, 12.3, '9a9f9f'], [248, 256.5, 292, 314, 11.1, '9a9f9f'], [176.5, 239, 271.5, 290, 7, GRAVEL], [176.5, 208, 290, 298.5, 8.1, GRAVEL], [171.5, 176.5, 290.5, 299, 6, 'c9c8c2'], [239, 262.5, 271.5, 290, 13.2, BLACK], [269, 275.5, 307, 316, 5, 'c9c8c2']];
const STACKS = [[223.4, 297.5, 1.15, 57.4, 2.9, 26.5, 11.3], [194.8, 304.4, 0.95, 49, 0, 0, 22.4], [180.5, 304, 0.95, 48, 2.3, 21.8, 13.3], [248, 286.8, 0.95, 47.5, 2.7, 21, 13.2]]; // x, y, radius, top; radius and top of the boiler casing at its foot; roof it stands on

const near = (gbs) => gbs.detail || gbs.trim;
export function cylinder(gb, cx, cy, r0, r1, y0, y1, n, col, { lid = false, inside = false } = {}) {
  const at = (i, r, y) => { const t = i / n * 2 * Math.PI; return W([cx + Math.cos(t) * r, cy + Math.sin(t) * r], y); }, N = (i) => { const t = i / n * 2 * Math.PI, s = inside ? -1 : 1; return [Math.cos(t) * s, 0, -Math.sin(t) * s]; };
  for (let i = 0; i < n; i++) { const a = [at(i, r0, y0), at(i + 1, r0, y0), at(i + 1, r1, y1), at(i, r1, y1)], m = [N(i), N(i + 1), N(i + 1), N(i)]; if (inside) { a.reverse(); m.reverse(); } if (gb.smooth) gb.smooth(a, m, col); else gb.quad(...a, ...U, col); if (lid) gb.tri(at(i, r1, y1), at(i + 1, r1, y1), at(0, 0, y1 + (lid === true ? 0 : lid)), [0, 0], [1, 0], [0.5, 1], col); }
}
function tube(gb, P, r, n, col) { // through the points [x, y, height]
  for (let k = 0; k + 1 < P.length; k++) { const [a, b] = [P[k], P[k + 1]], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d).valueOf(), t = d.map((v) => v / l), h = Math.hypot(t[0], t[1]), s = h > 0.05 ? [-t[1] / h, t[0] / h, 0] : [1, 0, 0], u = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]];
    const nr = (i) => { const q = i / n * 2 * Math.PI; return s.map((v, j) => v * Math.cos(q) + u[j] * Math.sin(q)); }, at = (p, i) => { const m = nr(i); return W([p[0] + m[0] * r, p[1] + m[1] * r], p[2] + m[2] * r); }, wn = (i) => { const m = nr(i); return [m[0], m[2], -m[1]]; };
    for (let i = 0; i < n; i++) { const q = [at(a, i + 1), at(a, i), at(b, i), at(b, i + 1)].reverse(), m = [wn(i + 1), wn(i), wn(i), wn(i + 1)].reverse(); if (gb.smooth) gb.smooth(q, m, col); else gb.quad(...q, ...U, col); } }
}
const walls = (x0, x1, y0, y1, h) => [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]].map((q) => [...q, -1, h, 0]);

// The grid of the ground has a point every 2 m and drew the walls of the ramp as grass banks: the ground beside it gets its own height back, the drive an even fall
const DOWN = [301, 307, -737, -677, 1.5, -4.3], INN = [300.9, 307.1], HEAD = -673.1; // first and last column of low points, top and foot of the fall and their heights; the walls' inner faces, the mouth
function digRamp(t) {
  const { d, W: n, cs } = t, at = (x, y) => Math.floor((y - t.y0) / cs) * n + Math.floor((x - t.x0) / cs), [x0, x1, y0, y1, a, b] = DOWN;
  for (let y = y0 - 2; y <= -667; y += 2) { const l = d[at(x0 - 6, y)], r = d[at(x1 + 6, y)]; for (let x = x0 - 4; x <= x1 + 4; x += 2) { const low = x >= x0 && x <= x1 && y >= y0 && y < HEAD + 0.2; d[at(x, y)] = low ? a + (b - a) * Math.min(1, (y - y0) / (y1 - y0)) : l + (r - l) * (x - x0 + 6) / (x1 - x0 + 12); } }
}

export function prepareWorks(data) {
  if (TER.t) digRamp(TER.t);
  const like = data.buildings.find((b) => b.id === COOL); if (!like || data.buildings.some((b) => b.id === POWER)) return;
  const add = (id, g, o, boxes, more = {}) => { const x = o.map((p) => p[0]), y = o.map((p) => p[1]), base = g - 223; data.buildings.push({ ...like, id, n: '', part: 1, src: 'box', par: 0.5, ax: 0, g, o, hl: [], c: [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2], a: (Math.max(...x) - Math.min(...x)) * (Math.max(...y) - Math.min(...y)), h: Math.max(...boxes.map((b) => b[4])) - base, built: 1, err: 0, rf: [], noUnit: () => true, m: boxes.map(([a, b, c, d, h, col]) => [(a + b) / 2, (c + d) / 2, (b - a) / 2, (d - c) / 2, 0, h - base, 0, 0, 0, col]), w: boxes.flatMap(([a, b, c, d, h]) => walls(a, b, c, d, h - base)), ...more }); };
  add(POWER, 220.6, [[176.5, 271.5], [262.5, 271.5], [262.5, 290], [256.5, 290], [256.5, 314], [240, 314], [240, 311], [208, 311], [208, 320], [176.5, 320], [176.5, 299], [171.5, 299], [171.5, 290.5], [176.5, 290.5]], BOXES);
  add(COOL2, 222.8, PIN(197.5, 211.5, 412.6, 440.3), [[197.5, 211.5, 412.6, 440.3, 9.6, 'd8d2c2']], { w: [] });
  [[202.2, 461.7], [203.2, 448]].forEach(([x, y], i) => add(STORE[i], 222.8, Array.from({ length: 16 }, (_, k) => [x + 5.05 * Math.cos(k * Math.PI / 8), y + 5.05 * Math.sin(k * Math.PI / 8)]), [[x - 0.5, x + 0.5, y - 0.5, y + 0.5, -1.6, TAR]], { w: [] }));
  add(RAMP, 223, PIN(299, 309.1, -737, -671), [[303.8, 304.2, -672.4, -672, -6, TAR]], { w: [] });
  // the lane between the towers and the halls, the yard behind the plant and the hard standing round the water tower
  for (const o of [PIN(189.2, 197.2, 320, 486), PIN(197.2, 254, 311.2, 331.5), [[262.6, 271.8], [279, 271.8], [281, 274], [281, 326], [277, 328], [254, 331.5], [254, 314.2], [262.6, 314.2]]]) data.areas.push({ t: 'paved', n: '', o, hl: [] });
  if (TER.t) { data.plants ||= []; for (let i = 0; i < 42; i++) { const y = -735 + i * 1.44, x = 298.1; data.plants.push(['hedge', x, y, Math.PI / 2, 0.9, 1.05, -1, (i * 0.618) % 1]); } } // the dark hedge between the walk and the ramp
  Object.assign(like, { noUnit: () => true, w: [], m: [[...like.m[0].slice(0, 5), 11.3, 0, 0, 0, 'd8d2c2']], par: 0 });
}

// a cooling tower: a cream casing, louvres along its foot, a round fan stack to every cell with the blades in its mouth
function cooling(P, gbs, x0, x1, y0, y1, H, top, fans, R) {
  const T = gbs.trim, D = near(gbs);
  for (const [d, at, a, c] of [['W', x0, y0, y1], ['E', x1, y0, y1], ['S', y0, x0, x1], ['N', y1, x0, x1]]) {
    const F = line(P, d, at, a, c), long = d === 'W' || d === 'E'; F.flat(T, 0, F.L, long ? 3.6 : -1.5, H + 0.45, 0, CREAM); F.box(T, 0, F.L, 0, 0.08, H + 0.3, H + 0.45, shade(CREAM, 0.85)); if (!long) continue;
    F.flat(T, 0, F.L, -1.5, 0.5, 0, shade(LIME, 0.8)); F.flat(T, 0, F.L, 0.5, 3.6, -0.35, DARK); for (let y = 0.6; y < 3.5; y += 0.42) F.box(D, 0, F.L, -0.3, 0.02, y, y + 0.09, shade(CREAM, 0.8)); for (let s = 0; s <= F.L + 0.01; s += F.L / fans.length / 2) F.box(T, Math.max(0, s - 0.12), Math.min(F.L, s + 0.12), -0.3, 0.05, 0.4, 3.7, CREAM);
  }
  for (const [x, y] of fans) {
    const c = P(x, y); cylinder(T, ...c, R + 0.15, R, H, top, 28, CREAM); cylinder(T, ...c, R - 0.12, R - 0.12, H + 0.2, top, 28, shade(CREAM, 0.6), { inside: true }); cylinder(T, ...c, R, R - 0.12, top, top + 0.01, 28, CREAM); cylinder(T, ...c, R - 0.1, R - 0.1, H, H + 0.25, 28, DARK, { lid: true }); cylinder(T, ...c, 0.8, 0.7, top - 1.1, top - 0.6, 10, DUCT, { lid: true });
    for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * Math.PI, q = (r, s, z) => W([c[0] + Math.cos(a) * r - Math.sin(a) * s, c[1] + Math.sin(a) * r + Math.cos(a) * s], z), f = [q(0.7, -0.3, top - 0.95), q(R - 0.3, -0.42, top - 0.95), q(R - 0.3, 0.42, top - 0.7), q(0.7, 0.3, top - 0.7)]; D.quad(...f, ...U, DUCT); }
  }
}

export const WORK_SOLID = { [RAMP]: [PIN(299.2, INN[0], -737, HEAD), PIN(INN[1], 308.9, -737, HEAD), PIN(299.2, 308.9, HEAD, -671)], // the cheeks as far out as they are drawn
  ...Object.fromEntries(STORE.map((id, i) => [id, [Array.from({ length: 16 }, (_, k) => [[202.2, 203.2][i] + 5.3 * Math.cos(k * Math.PI / 8), [461.7, 448][i] + 5.3 * Math.sin(k * Math.PI / 8)])]])) }; // the round tanks on their footing
export const WORKS = {
  [RAMP](P, gbs) {
    const T = gbs.trim, D = near(gbs), C = [0.31, 0.30, 0.275], [a, b] = INN, g = (x, y) => TER.h(x, y), G = 6, N = 11, S0 = -737;
    const quad = (gb, q, col) => gb.quad(...q.map(([x, y, h]) => W(P(x, y), h)), ...U, col), slab = (x0, x1, y0, y1, h0, h1, col) => quad(T, [[x0, y0, h0], [x1, y0, h0], [x1, y1, h1], [x0, y1, h1]], col);
    for (let i = 0; i < N; i++) { const y0 = S0 + (HEAD - S0) * i / N, y1 = S0 + (HEAD - S0) * (i + 1) / N;
      for (const [x, o, side] of [[a, 298.8, 1], [b, 309.2, -1]]) { const h0 = g(o - side * 0.3, y0) + 0.05, h1 = g(o - side * 0.3, y1) + 0.05, z = 0.3, e = x - side * 0.4, f0 = g((a + b) / 2, y0) - 0.6, f1 = g((a + b) / 2, y1) - 0.6;
        const up = (X, l0, l1, t0, t1, s) => quad(T, s > 0 ? [[X, y1, l1], [X, y0, l0], [X, y0, t0], [X, y1, t1]] : [[X, y0, l0], [X, y1, l1], [X, y1, t1], [X, y0, t0]], C);
        up(x, f0, f1, h0 + z, h1 + z, side); up(e, h0 - 0.3, h1 - 0.3, h0 + z, h1 + z, -side); slab(Math.min(x, e), Math.max(x, e), y0, y1, h0 + z, h1 + z, shade(C, 1.1)); slab(Math.min(e, o), Math.max(e, o), y0, y1, h0, h1, side > 0 ? [0.075, 0.05, 0.034] : shade(C, 0.95)); // a bed on the walk's side, concrete on the road's
        rail(P, gbs, [e + side * 0.2, y0], [e + side * 0.2, y1], h0 + z, h1 + z, { step: 2.8, bars: true, h: 0.95 }); } }
    const h = g(304, -669) + 0.05, F = line(P, 'S', HEAD, a, b), m = 0.55; F.flat(T, 0, F.L, -0.1, h + 0.3, 0, C); F.box(T, 0, F.L, 0, 0.12, -0.35, -0.1, shade(C, 0.9)); F.flat(T, 0, m, -G, -0.1, 0, C); F.flat(T, F.L - m, F.L, -G, -0.1, 0, C); F.flat(T, m, F.L - m, -G, -0.1, -0.05, [0.2, 0.2, 0.19]); for (let y = -4.1; y < -0.2; y += 0.45) F.flat(D, m, F.L - m, y, y + 0.03, -0.04, DARK); // a rolled door in the mouth
    slab(298.8, 309.2, HEAD, -670.6, h + 0.3, h + 0.02, shade(C, 1.05)); rail(P, gbs, [a - 0.4, HEAD + 0.2], [b + 0.2, HEAD + 0.2], h + 0.28, h + 0.28, { step: 2.8, bars: true, h: 0.95 });
  },
  [POWER](P, gbs) {
    const T = gbs.trim, D = near(gbs), z = (h) => h + 2.4, G = [0.3, 0.29, 0.26];
    for (const [x, y, r, top, R, Y, roof] of STACKS) { if (R) { cylinder(T, x, y, R, R, z(roof - 0.5), z(Y), 20, STEEL); cylinder(T, x, y, R, r, z(Y), z(Y + 1.6), 20, STEEL); } cylinder(T, x, y, r, r, z(R ? Y + 1.5 : roof - 0.5), z(top), 18, DUCT); cylinder(T, x, y, r - 0.08, r - 0.08, z(top - 1.6), z(top), 18, DARK, { inside: true }); cylinder(T, x, y, r - 0.08, r - 0.08, z(top - 1.7), z(top - 1.6), 18, DARK, { lid: true }); for (const f of [0.35, 0.68, 1]) { const h = (R ? Y + 1.5 : roof) + (top - (R ? Y + 1.5 : roof)) * f; cylinder(D, x, y, r + 0.07, r + 0.07, z(h - 0.25), z(h), 18, STEEL); } }
    // silver ducts over the roofs, on short feet, and down to the filter house
    for (const l of [[[198, 316, 23.6], [203, 311.9, 23.6], [214, 311.9, 19.2], [240, 309.6, 19.2], [247, 313.4, 13.6], [256, 319.5, 13.6]], [[200, 307, 26.4], [213, 307, 17], [240, 307, 17], [246, 302, 14.2]], [[211, 293.2, 14.6], [223, 293.2, 14.6], [228, 294.8, 14.6], [240, 294.8, 14.6], [246.5, 299, 14.2]]]) tube(T, l.map(([x, y, h]) => [x, y, z(h)]), 0.8, 12, DUCT);
    for (const [x, y, a, b] of [[218, 293.2, 11, 14], [234, 294.8, 11, 14], [217, 307, 11, 16.3], [230, 307, 11, 16.3], [243.5, 304.5, 12, 14.5]]) for (const e of [-0.7, 0.7]) cylinder(D, x, y + e, 0.09, 0.09, z(a), z(b), 6, STEEL);
    // what the aerial shows on the low roofs: loops of pipe on feet, a pale duct along their north side, hoods, small units on the dark roof and on the boiler house; heights over the roof are guesses
    const foot = (x, y, a, b) => cylinder(D, x, y, 0.05, 0.05, z(a), z(b), 5, STEEL), run = (l, h, r, roof) => { tube(T, l.map(([x, y]) => [x, y, z(h)]), r, 7, DUCT); for (let i = 0; i + 1 < l.length; i++) { const L = Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]), n = Math.max(1, Math.round(L / 3)); for (let k = 0; k <= n; k++) foot(l[i][0] + (l[i + 1][0] - l[i][0]) * k / n, l[i][1] + (l[i + 1][1] - l[i][1]) * k / n, roof, h); } };
    run([[207, 288.2], [238.6, 288.2]], 8.2, 0.36, 7); run([[201.2, 289.6], [201.2, 276.8], [211.8, 276.8], [211.8, 283.2]], 7.7, 0.16, 7); run([[213, 283], [222.5, 280], [238, 280]], 7.6, 0.13, 7); run([[204, 286.3], [236, 286.3]], 7.8, 0.12, 7); run([[179, 295], [207, 295]], 8.9, 0.15, 8.1); run([[179, 297.6], [207, 297.6]], 8.9, 0.15, 8.1);
    const unit = (x, y, r, a, h, col = DUCT, q = r) => { for (const d of ['N', 'S', 'E', 'W']) line(P, d, d === 'S' ? y - q : d === 'N' ? y + q : d === 'W' ? x - r : x + r, (d === 'S' || d === 'N' ? x - r : y - q), (d === 'S' || d === 'N' ? x + r : y + q)).flat(T, 0, d === 'S' || d === 'N' ? 2 * r : 2 * q, z(a), z(a + h), 0, col); T.quad(...PIN(x - r, x + r, y - q, y + q).map((p) => W(p, z(a + h))), ...U, col); };
    for (const [x, y] of [[244.6, 286.4], [255.9, 286.6], [248.6, 279.3], [257.4, 279.5]]) unit(x, y, 0.75, 13.2, 0.9, WHITE); for (const [x, y] of [[184.6, 288.9], [190, 282.6], [199, 285], [186, 275.8], [195.7, 276.3]]) unit(x, y, 0.5, 7, 0.55); unit(235, 280.3, 0.9, 7, 0.9, WHITE, 3.8); for (const [x, y] of [[183.3, 311.3], [187.6, 314]]) unit(x, y, 1.1, 13.3, 1.1, WHITE);
    // the pair of pipes to the cooling towers along the lane
    for (const x of [189.6, 191]) tube(T, [[x, 320, z(1.2)], [x, 338.7, z(1.2)]], 0.45, 10, DUCT);
    for (const y of [322.5, 327, 331.5, 336]) { const F = line(P, 'S', y, 189, 191.6); F.box(T, 0, F.L, -0.12, 0, z(0.55), z(0.75), STEEL); for (const s of [0.1, F.L - 0.1]) cylinder(D, 189 + s, y + 0.06, 0.06, 0.06, z(-3.4), z(0.6), 6, STEEL); }
    // filter house on legs, the silo beside it
    const [x0, x1, y0, y1] = [255.4, 262.4, 320.6, 328], s = PIN(x0, x1, y0, y1); for (const [d, at, a, c] of [['W', x0, y0, y1], ['E', x1, y0, y1], ['S', y0, x0, x1], ['N', y1, x0, x1]]) { const F = line(P, d, at, a, c); F.flat(T, 0, F.L, z(17.5), z(28.3), 0, STEEL); for (let i = 0.6; i < F.L; i += 1.2) F.box(D, i - 0.06, i + 0.06, 0, 0.09, z(17.5), z(28.3), shade(STEEL, 0.85)); F.flat(T, 0, F.L, z(12.5), z(12.8), 0, STEEL); }
    T.quad(...s.map((p) => W(P(...p), z(28.3))), ...U, DUCT); const m = P((x0 + x1) / 2, (y0 + y1) / 2); cylinder(T, ...m, 0.5, 4, z(12.5), z(17.6), 4, STEEL); for (const [x, y] of s) { const p = P(x + (x > 258 ? -0.2 : 0.2), y + (y > 324 ? -0.2 : 0.2)); cylinder(T, ...p, 0.2, 0.2, z(-3.4), z(17.6), 8, STEEL); }
    cylinder(T, 265.4, 313.9, 3.6, 3.6, z(-3.4), z(18.6), 28, shade(LIME, 0.95)); cylinder(T, 265.4, 313.9, 3.75, 3.75, z(18.6), z(19), 28, STEEL, { lid: 0.9 });
    const F = line(P, 'S', 271.5, 224.9, 227.5); F.flat(T, 0, F.L, -1, 2.45, 0.03, G); F.flat(D, F.L / 2 - 0.015, F.L / 2 + 0.015, 0, 2.45, 0.04, DARK); F.box(T, -0.15, 0, 0, 0.1, -1, 2.45, LIME); F.box(T, F.L, F.L + 0.15, 0, 0.1, -1, 2.45, LIME); F.box(T, -0.15, F.L + 0.15, 0, 0.12, 2.45, 2.7, LIME);
  },
  [COOL](P, gbs, tint, b) { const [x, y, hu, hv] = b.m[0], c = Math.cos(b.ax), s = Math.sin(b.ax), u = x * c + y * s, v = y * c - x * s; cooling(P, gbs, u - hu, u + hu, v - hv, v + hv, 11.31, 14.4, [0, 1, 2, 3, 4].map((i) => [u, v - 27.4 + i * 13.75]), 5.3); },
  [COOL2](P, gbs) { cooling(P, gbs, 197.5, 211.5, 412.6, 440.3, 9.81, 10.7, [[204.5, 433.4], [204.8, 419.9]], 4.95); },
  ...Object.fromEntries(STORE.map((id) => [id, (P, gbs, tint, b) => { cylinder(gbs.trim, ...b.c, 5, 5, -1.5, 13.6, 36, WHITE); cylinder(gbs.trim, ...b.c, 5.08, 5.08, 13.6, 13.85, 36, shade(WHITE, 0.9), { lid: 0.8 }); cylinder(gbs.trim, ...b.c, 5.2, 5.2, -1.5, 0.3, 36, shade(LIME, 0.9), { lid: true }); }])),
};
