// The one feature each hall of the east campus is known by, set on the walls the survey gives. Pages looked at (nothing of them is copied or shipped): tour.nd.edu/locations:
// jordan-hall-of-science, stinson-remick-hall-of-engineering, debartolo-performing-arts-center, mccourtney-hall, mendoza-college-of-business.
// Places and heights: lidar 2017 and OpenStreetMap. Assumed: sides no picture shows; depth of recesses; all that is smaller than about half a metre.
import { W } from '../geo.js';
import { Face, turn, back, shade, arc, block, prism, octagon, turret, gable, portal, pane, win, band, LIME, LIME_D, U } from './eastparts.js';

const JORDAN = 16379762, STINSON = 76235096, DPAC = 76235097, MCCOURTNEY = 448525478, MENDOZA = 43666502, SLATE = '70777d';
const face = (P, u0, v0, u1, v1) => new Face(P(u0, v0), P(u1, v1));

export function prepareHalls(data) {
  const on = (id, f) => {
    const b = data.buildings.find((q) => q.id === id); if (!b?.w) return; const P = turn(b.ax), uv = back(b.ax), S = SLATE;
    const k = { b, wing: (u, v, hu, hv, h, type = 0, rise = 0, top = 0, c = S) => b.m.push([...P(u, v), hu, hv, 0, h, type, rise, top, c]), ridge: (u, v, along, across, h, rise, c = S) => b.m.push([...P(u, v), along, across, 1, h, 1, rise, 0, c]),
      wall: (u0, v0, u1, v1, h, rise = 0, from = -1) => b.w.push([...P(u0, v0), ...P(u1, v1), from, h, rise]),
      // takes the stretch from a to c out of the walls standing on the line u = at or v = at: what is drawn there has its own depth
      cut: (axis, at, a, c) => { const i = axis === 'u' ? 0 : 1, j = 1 - i; b.w = b.w.flatMap((w) => { const p = uv(w[0], w[1]), q = uv(w[2], w[3]); if (Math.abs(p[i] - at) > 0.5 || Math.abs(q[i] - at) > 0.5 || w[6]) return [w]; const t = (x) => Math.min(1, Math.max(0, (x - p[j]) / (q[j] - p[j]))), [t0, t1] = [t(a), t(c)].sort((x, y) => x - y); if (t1 - t0 < 1e-3) return [w]; const X = (t) => [w[0] + (w[2] - w[0]) * t, w[1] + (w[3] - w[1]) * t], L = Math.hypot(w[2] - w[0], w[3] - w[1]); return [[0, t0], [t1, 1]].filter(([x, y]) => (y - x) * L > 0.1).map(([x, y]) => [...X(x), ...X(y), ...w.slice(4)]); }); },
      drop: (f) => { b.w = b.w.filter((w) => !f(uv(w[0], w[1]), uv(w[2], w[3]), w)); }, dropWing: (f) => { b.rf = (b.rf || []).map((r) => [r, b.m[r[1]]]); b.m = b.m.filter((m) => !f(uv(m[0], m[1]), m)); b.rf = b.rf.filter(([, m]) => b.m.includes(m)).map(([r, m]) => { const q = [...r]; q[1] = b.m.indexOf(m); return q; }); },
      dormer: (u, c, wid, top) => { const i = b.m.length - 1, m = b.m[i], [a, d] = uv(m[0], m[1]); (b.rf ||= []).push([1, i, m[4] ? u - d : u - a, c, wid, top]); },
      door: (u, v, r = 5) => { if (data.doors) data.doors = data.doors.filter((d) => { if (d[5] !== id) return true; const q = uv(d[0], d[1]); return Math.hypot(q[0] - u, q[1] - v) > r; }); } }; f(k);
  };
  const near = (a, b, e = 0.4) => Math.abs(a - b) < e;
  on(JORDAN, (k) => {
    k.dropWing(([u], m) => u > 628 && m[5] > 15); k.drop((p, q, w) => w[5] > 16 && p[0] > 625 || near(p[1], -317.4) && near(q[1], -317.4) && w[5] > 10 || near(w[5], 8.3) && p[1] < -315 || near(p[0], 563.7) && near(q[0], 563.7) && p[1] < -307 && q[1] < -307 || p[1] < -317 && w[5] < 5);
    k.wall(563.7, -317.4, 620.6, -317.4, 14.4); k.wall(563.7, -308, 563.7, -317.4, 14.4); k.cut('v', -317.4, 593.9, 602.3); k.b.lv = 4; k.wall(636.1, -289.5, 620.4, -289.5, 14, 7.6, 13.9); k.wall(603.8, -317.4, 603.8, -311.5, 19.6, 0, 19.5);
    k.ridge(628.25, -303.5, 14, 7.85, 14, 7.6); k.wing(592, -311.9, 28.6, 5.5, 14.4, 2, 5.7, 20.1); for (const u of [575.4, 579.7, 614.6, 618.2]) k.dormer(u, -3.3, 1.7, 19.3); k.door(598, -319, 9);
  });
  on(STINSON, (k) => {
    const m = k.b.m[0]; [m[0], m[1]] = turn(k.b.ax)(87.7, -636.8); m[2] = 30.5; k.drop((p, q, w) => near(p[0], 122.8, 0.5) && near(q[0], 122.8, 0.5) && p[1] < -613 && w[5] > 13.5 || w[5] > 19.5 || near(p[1], -654, 0.5) && near(q[1], -654, 0.5) && p[0] > 110);
    k.dropWing(([u, v], m) => m[5] > 19.5); k.wall(124, -651.5, 124, -613.6, 13.9); k.ridge(118.2, -632.6, 19, 5.8, 13.9, 6.3); k.wing(119.3, -649.1, 6.2, 4.7, 14.2, 1, 6.6); k.b.lv = 4; k.wall(120, -653.8, 125.5, -653.8, 14.2); k.wall(125.5, -644.4, 124, -644.4, 14.2); k.wall(65.8, -654, 111.2, -654, 18.2, 0, 18); k.door(125, -607.5, 8);
  });
  on(MCCOURTNEY, (k) => {
    k.dropWing(([u, v], m) => u < 606 && v < -29 && m[6] === 1); k.drop((p, q, w) => Math.min(p[0], q[0]) < 594 && p[1] < -25 && q[1] < -25 || w[5] === 15.3 && w[6] === 4.8 || near(w[5], 16.4) && p[1] > -36 && p[1] < -27 && q[1] < -27 && p[0] < 616 && w[4] > 10 || near(w[6], 3.9));
    for (const [v, h, e, r] of [[-30.35, 5.05, 15.2, 6.2], [-50.2, 5.5, 15.2, 6]]) { k.wing(599.5, v, 7.3, h, e, 1, r); k.wall(594.4, v + h, 592.2, v + h, e); k.wall(592.2, v - h, 594.4, v - h, e); } k.cut('u', 594.4, -35.4, -44.7); k.cut('u', 592.4, 28.7, 38.4); k.drop((p, q, w) => w[6] === 6.2 && near(p[0], 592.4)); k.door(594, -40.2, 5);
  });
  on(MENDOZA, (k) => { k.dropWing(([u, v], m) => u < 200 && m[6] === 1 && near(v, -674, 1)); k.drop((p, q, w) => near(w[5], 10.2) && p[0] < 202); k.wing(194.5, -673.4, 7.2, 4, 13.9, 1, 6.3); k.cut('u', 188.5, -667.6, -679); k.door(187.7, -673, 6); });
  on(DPAC, (k) => {
    k.dropWing(([u, v]) => v > -895); k.drop((p, q, w) => Math.min(p[1], q[1]) > -897 && w[5] < 15.5); k.wing(174.2, -889.5, 49.6, 5, 12.2, 2, 8.1, 20.3, '8b9594'); k.wall(223.8, -884.5, 124.6, -884.5, 12.2); k.wall(124.6, -884.5, 124.6, -894.5, 12.2); k.wall(124.6, -894.5, 223.8, -894.5, 12.2); k.wall(223.8, -894.5, 223.8, -884.5, 12.2); k.cut('v', -884.5, 168.6, 178.4); k.cut('v', -884.5, 145.4, 151.2); k.b.lv = 1.8; k.door(173.5, -884, 12);
  });
}

const HALLS = {
  // the crenellated tower between two turrets, tall arched windows over a pointed doorway; the eight-sided block at the west end; the greenhouse
  [JORDAN](P, gbs, tint) {
    prism(P, gbs, [[593.9, -321.9], [602.3, -321.9], [602.3, -312], [593.9, -312]], -1.5, 22.4, { tint, merlon: true, courses: [9.3, 19.6], wins: (i, L) => (i ? i === 2 ? [] : [win(L / 2 - 2.5, 1.1, 15.2, 17.4)] : [-1.35, 1.35].map((s) => win(L / 2 + s, 1.8, 10.3, 16.4, { r: 0.95, n: 2, ny: [12.2, 12.6, 14.6] })).concat([{ a: L / 2 - 2.1, b: L / 2 + 2.1, y0: -1.5, y1: 3.4, r: 3.1, pt: true }])) });
    const F = face(P, 593.9, -321.9, 602.3, -321.9); portal(F, gbs, F.L / 2, 4.2, 0, { spring: 3.4, rise: 3.1, deep: 1.1, ring: 0.75 }); for (const u of [593.9, 602.3]) turret(P, gbs, u, -321.9, 0.95, -1.5, 25, tint);
    prism(P, gbs, [[563.5, -308], [563.5, -315.8], [566.2, -318.8], [570.6, -318.8], [573.4, -315.8], [573.4, -308]], -1.5, 14.6, { tint, merlon: true, courses: [9.2], wins: (i, L) => (i > 3 ? [] : [...(i === 0 ? [-1.9, 1.9] : [0]).flatMap((s) => [win(L / 2 + s, 2.1, 1.6, 5.6, { r: 1.5, pt: true, n: 2, ny: [3.4] }), win(L / 2 + s, 1.5, 10.6, 12.8)])]) });
    const E = face(P, 620.4, -317.4, 636.1, -317.4); gable(E, gbs, 0, E.L, -0.4, 0.22, -1.5, 14, 21.9, [-4.6, 0, 4.6].flatMap((s) => [1.1, 5.3, 9.6].map((y) => win(E.L / 2 + s, 1.7, y, y + 2.2, { n: 2, ny: [y + 1.4] }))), tint, { slit: [1.5, 2.4, 3] });
    const g = gbs.glass || gbs.units, w = [0.62, 0.63, 0.6]; for (const q of [[621, -317.2, 621, -325.4], [621, -325.4, 634.6, -325.4], [634.6, -325.4, 634.6, -317.2]]) { const G = face(P, ...q); G.flat(g, 0, G.L, 0.7, 3.6, 0, [1.5, 1.7, 1.7]); G.box(gbs.trim, 0, G.L, -0.1, 0.1, -1, 0.7, LIME); G.box(gbs.trim, 0, G.L, -0.1, 0.12, 3.5, 3.7, w); G.box(gbs.trim, 0, G.L, 0, 0.05, 2.6, 2.68, w); const n = Math.round(G.L / 1.3); for (let i = 0; i <= n; i++) G.box(gbs.trim, i * G.L / n - 0.05, i * G.L / n + 0.05, 0, 0.07, 0.7, 3.6, w); }
    { const m = -321.3, y = 6, a = [[621, -325.4], [634.6, -325.4]], c = [[634.6, -317.2], [621, -317.2]]; for (const e of [a, c]) { const q = [W(P(...e[0]), 3.7), W(P(...e[1]), 3.7), W(P(e[1][0], m), y), W(P(e[0][0], m), y)]; g.quad(...q, ...U, [1.5, 1.7, 1.7]); for (let i = 0; i <= 10; i++) { const l = (p, r, t) => p.map((x, j) => x + (r[j] - x) * t + (j === 1 ? 0.04 : 0)), t = i / 10 * 0.99; gbs.trim.quad(l(q[0], q[1], t), l(q[0], q[1], t + 0.008), l(q[3], q[2], t + 0.008), l(q[3], q[2], t), ...U, w); } } for (const [u, s] of [[621, 1], [634.6, -1]]) { const t = [W(P(u, -317.2), 3.7), W(P(u, -325.4), 3.7), W(P(u, m), y)]; g.tri(...(s > 0 ? t : [t[1], t[0], t[2]]), ...U.slice(0, 3), [1.5, 1.7, 1.7]); } }
  },
  // the crenellated entrance tower: pointed doorway, a tall mullioned window over it; a coped gable with a stone oriel at the other end
  [STINSON](P, gbs, tint) {
    const pts = [[111.2, -613.6], [125.4, -613.6], [125.4, -601.6], [111.2, -601.6]];
    prism(P, gbs, pts, -1.5, 21.3, { tint, merlon: true, courses: [16.9], wins: (i, L) => (i === 1 ? [win(L / 2, 4.2, 9.2, 15.2, { n: 3, ny: [11.1, 13.2], ring: 0.5 }), { a: L / 2 - 1.9, b: L / 2 + 1.9, y0: -1.5, y1: 3.3, r: 2.9, pt: true }] : i === 2 ? [2.6, 7.1, 11.6].flatMap((s) => [1.2, 5.4, 9.6, 13.4].map((y) => win(s, 1.7, y, y + 2, { ny: [y + 1.3] }))) : i === 3 ? [] : [win(L - 3, 1.5, 15.6, 16.7, { ring: 0.12 })]) });
    const F = face(P, 125.4, -613.6, 125.4, -601.6), m = F.L / 2; portal(F, gbs, m, 3.8, 0, { spring: 3.3, rise: 2.9, deep: 1.4, ring: 0.6 }); F.box(gbs.trim, m - 2.75, m + 2.75, 0, 0.12, 7.7, 9.0, LIME); F.box(gbs.trim, m - 2.8, m + 2.8, 0, 0.22, 15.9, 16.4, LIME); for (const s of [-1, 1]) { F.box(gbs.trim, m + s * 2.95 - 0.22, m + s * 2.95 + 0.22, 0, 0.32, 7.6, 16.9, LIME); for (const y of [2.0, 5.6]) pane(F, gbs, m + s * 4.5, 0.8, y, y + 1.9, 0); }
    const E = face(P, 125.5, -653.8, 125.5, -644.4), c = E.L / 2; gable(E, gbs, 0, E.L, -0.4, 0.22, -1.5, 14.2, 21.1, [], tint, { slit: [1.4, 1.9, 2] });
    prism(P, gbs, [[125.7, -652], [126.7, -650.9], [126.7, -647.3], [125.7, -646.2]], 3.2, 11.6, { stone: LIME, roof: false, skip: [3], courses: [7.1], wins: (i, L) => (i === 1 ? [4, 8.1].map((y) => win(L / 2, 2.9, y, y + 2.7, { n: 3, ny: [y + 1.8], ring: 0 })) : [4, 8.1].map((y) => win(L / 2, 0.8, y, y + 2.7, { n: 1, ny: [y + 1.8], ring: 0 }))) });
    for (const s of [-1, 1]) for (const y of [4.2, 8.3]) pane(E, gbs, c + s * 3.9, 0.7, y, y + 1.9, 0.22); E.box(gbs.trim, c - 2.2, c + 2.2, 0.2, 0.9, 11.6, 11.9, LIME);
  },
  // the great pointed arch under its gable, between an eight-sided brick tower and a square stone one; pale courses in the long slate roof
  [DPAC](P, gbs, tint) {
    const F = face(P, 223.8, -884.5, 124.6, -884.5), S = (u) => 223.8 - u, m = S(173.5), T = gbs.trim, G = gbs.glass || gbs.units, h = { a: m - 3.4, b: m + 3.4, y0: -1.5, y1: 6.4, r: 5.6, pt: true };
    gable(F, gbs, m - 4.9, m + 4.9, -1, 0.7, -1.5, 15.6, 22.8, [h], tint, { slit: [1.5, 4.2, 2], back: 5.8 }); band(F, T, h, 0.78, 0, 1.25, LIME, 16); band(F, T, h, 0.9, 1.05, 1.3, LIME, 16); for (const s of [-1, 1]) F.box(T, m + s * 4.02 - 0.62, m + s * 4.02 + 0.62, 0.6, 0.78, -1.5, 6.4, LIME, false, false);
    { const i = -1.6, q = (s, o0, o1) => T.quad(F.P(s, o0, -1.5), F.P(s, o1, -1.5), F.P(s, o1, 6.4), F.P(s, o0, 6.4), ...U, LIME_D); q(h.a, 0.7, i); q(h.b, i, 0.7); const w = win(m, 4.8, 6.2, 8.2, { r: 2.4, n: 5, ny: [7.2], ring: 0, frame: [0.09, 0.05, 0.03] }); F.wall(T, h.a, h.b, 3.4, 12.7, [w], i, shade(LIME, 0.86)); F.fill(gbs, w, i, { nx: [0.2, 0.4, 0.6, 0.8], ny: [7.3, 8.2], frame: [0.1, 0.05, 0.028], t: 0.12, sill: null });
      for (const c of arcPairs(h)) T.quad(F.P(c[0][0], i, c[0][1]), F.P(c[1][0], i, c[1][1]), F.P(c[1][0], 0.7, c[1][1]), F.P(c[0][0], 0.7, c[0][1]), ...U, LIME_D);
      F.flat(G, h.a, h.b, 0, 3.4, i, [1, 1, 1]); for (const s of [-1.65, 1.65]) { F.box(T, m + s - 1.25, m + s + 1.25, i, i + 0.12, 0, 2.5, [0.21, 0.085, 0.035]); for (const e of [-0.6, 0.6]) { F.flat(G, m + s + e - 0.42, m + s + e + 0.42, 0.4, 2.2, i + 0.14, [1, 1, 1]); } F.flat(T, m + s - 0.02, m + s + 0.02, 0, 2.5, i + 0.15, [0.03, 0.02, 0.015]); } F.box(T, h.a, h.b, i, i + 0.15, 3.3, 3.75, LIME); for (let k = 0; k <= 6; k++) { const s = h.a + (h.b - h.a) * k / 6; F.flat(T, s - 0.05, s + 0.05, 2.5, 3.3, i + 0.13, [0.1, 0.05, 0.028]); }
      T.quad(F.P(h.a, i, 0.03), F.P(h.a, 0.8, 0.03), F.P(h.b, 0.8, 0.03), F.P(h.b, i, 0.03), ...U, LIME_D); }
    prism(P, gbs, octagon(181.6, -884.6, 3.3), -1.5, 14.6, { tint, cap: 0.9, courses: [2.6, 10.8], wins: (i, L) => (i < 1 || i > 5 ? [] : [win(L / 2, 1.15, 3.4, 8.8, { n: 2, ny: [5.2, 7], ring: 0.18 }), win(L / 2, 0.6, 11.9, 13.7, { n: 1, ring: 0.12 })]) });
    const s = S(166.6); block(F, gbs, s - 1.8, s + 1.8, -4, 1.7, -1.5, 16.4, [win(s, 0.55, 11, 13.6, { n: 1, ring: 0 }), win(s, 0.55, 5, 7, { n: 1, ring: 0 })], { stone: LIME, tint, cap: 0.35 });
    const r = S(148.3); gable(F, gbs, r - 2.9, r + 2.9, -0.5, 0.25, -1.5, 12.4, 18.6, [win(r, 3, 6.4, 9.4, { n: 3, ny: [8.4] }), win(r, 3, 1.4, 4, { n: 3 })], tint, { slit: [0.8, 2.6, 1], back: 4.6 });
    for (let i = 1; i < 9; i++) { const f = i / 9, y = 12.2 + 8.1 * f, o = 5 * f; for (const [a, d] of [[o, m - 5.4], [m + 5.4, F.L - o]]) { const c = 0.045; T.quad(F.P(a, -o + 0.04, y - c + 0.03), F.P(d, -o + 0.04, y - c + 0.03), F.P(d, -o - 0.13, y + 0.24), F.P(a, -o - 0.13, y + 0.24), ...U, [0.27, 0.30, 0.29]); } }
  },
  // coped gables on the walk, the pointed stone doorway between them, a stone bay of two storeys
  [MCCOURTNEY](P, gbs, tint) {
    const g1 = face(P, 592.2, -25.3, 592.2, -35.4), g2 = face(P, 592.2, -44.7, 592.2, -55.7), e = face(P, 594.4, -35.4, 594.4, -44.7), n = face(P, 592.4, 38.4, 592.4, 28.7), rows = (F, xs, w = 1.6) => xs.flatMap((s) => [1.1, 5.4, 9.7].map((y) => win(F.L / 2 + s, w, y, y + 2.3, { ny: [y + 1.5] })));
    gable(g1, gbs, 0, g1.L, -0.4, 0.22, -1.5, 15.2, 21.7, rows(g1, [-2.6, 2.6]), tint, { slit: [0.7, 2.4, 1] }); gable(g2, gbs, 0, g2.L, -0.4, 0.22, -1.5, 15.2, 21.5, [], tint, { cross: 1.4 }); gable(n, gbs, 0, n.L, -0.4, 0.22, -1.5, 14.3, 20.8, rows(n, [-2.5, 2.5]), tint, { slit: [0.7, 2.2, 1] });
    block(e, gbs, 0, e.L, -0.5, 0.25, -1.5, 15.1, [{ a: e.L / 2 - 1.7, b: e.L / 2 + 1.7, y0: -1.5, y1: 3, r: 2.5, pt: true }, ...[-2.9, 0, 2.9].map((s) => win(e.L / 2 + s, 2.1, 9.7, 12.3, { n: 2, ny: [11.4] }))], { tint, cap: 0.25 }); portal(e, gbs, e.L / 2, 3.4, 0.25, { spring: 3, rise: 2.5, deep: 1.6, ring: 0.7 }); e.box(gbs.trim, 0.1, e.L - 0.1, 0.2, 0.33, 7.4, 8.6, LIME);
    prism(P, gbs, [[592, -47], [590.6, -48.3], [590.6, -52.1], [592, -53.4]], -1.5, 13.2, { stone: LIME, skip: [3], roof: false, cap: 0.3, courses: [4.4, 9.3], wins: (i, L) => [0.9, 5.2, 10].map((y) => win(L / 2, i === 1 ? 3.1 : 1.05, y, y + (y > 9 ? 2.5 : 3), { n: i === 1 ? 3 : 1, ny: [y + 2], ring: 0 })) }); { const y = 13.4, p = [[592, -47], [590.6, -48.3], [590.6, -52.1], [592, -53.4]].map((q) => W(P(...q), y)); gbs.trim.quad(p[0], p[1], p[2], p[3], ...U, LIME); }
  },
  // the limestone front with its tall bay of dark glass, the steep slate roof and brown end wall over it
  [MENDOZA](P, gbs, tint) {
    const F = face(P, 187.4, -667.6, 187.4, -679), T = gbs.trim, G = gbs.glass || gbs.units, FR = [0.03, 0.032, 0.036], BR = [0.07, 0.044, 0.031];
    block(F, gbs, 0, F.L, -5, 0.3, -1.5, 13.9, [{ a: 5.6, b: 10.6, y0: -1.5, y1: 3.4 }], { stone: LIME, cap: 0.2 }); for (const y of [2.3, 5.2, 8.1, 11]) F.flat(T, 0, y < 3.4 ? 5.6 : 5.2, y, y + 0.03, 0.31, shade(LIME, 0.7)); for (const s of [1.8, 3.6]) F.flat(T, s, s + 0.03, 0, 13.9, 0.31, shade(LIME, 0.75));
    { const f = 0.3 - 1.8; F.flat(G, 5.6, 10.6, 0, 3.4, f, [1, 1, 1]); for (const s of [5.6, 10.6]) { const a = s < 7 ? [0.3, f] : [f, 0.3]; T.quad(F.P(s, a[0], -1), F.P(s, a[1], -1), F.P(s, a[1], 3.4), F.P(s, a[0], 3.4), ...U, LIME_D); } T.quad(F.P(5.6, f, 3.4), F.P(10.6, f, 3.4), F.P(10.6, 0.3, 3.4), F.P(5.6, 0.3, 3.4), ...U, LIME_D); T.quad(F.P(5.6, f, 0.03), F.P(5.6, 0.35, 0.03), F.P(10.6, 0.35, 0.03), F.P(10.6, f, 0.03), ...U, LIME_D); for (let i = 0; i <= 5; i++) F.box(T, 5.6 + i - 0.05, 5.6 + i + 0.05, f, f + 0.1, 0, 3.4, FR); F.box(T, 5.6, 10.6, f, f + 0.1, 2.4, 2.52, FR); }
    const a = 5.4, c = 10.8, o = 1.5, y0 = 4.2, y1 = 14.8; F.box(T, a, c, 0, o, y0 - 0.5, y0, LIME); F.flat(G, a, c, y0, y1, o, [0.8, 0.9, 1]); for (const s of [a, c]) { const [i, j] = s === a ? [0.3, o] : [o, 0.3]; G.quad(F.P(s, i, y0), F.P(s, j, y0), F.P(s, j, y1), F.P(s, i, y1), ...U, [0.8, 0.9, 1]); }
    for (let i = 0; i <= 4; i++) { const s = a + (c - a) * i / 4; F.box(T, s - 0.06, s + 0.06, o, o + 0.09, y0, y1, FR); } for (let i = 0; i <= 6; i++) { const y = y0 + (y1 - y0) * i / 6; F.box(T, a, c, 0.3, o + 0.07, y - 0.05, y + 0.05, FR); } F.box(T, a - 0.1, c + 0.1, -0.5, o + 0.15, y1, y1 + 0.25, LIME); const m = (a + c) / 2; F.box(T, m - 0.09, m + 0.09, o + 0.25, o + 0.43, y0 - 0.5, 17.6, [0.5, 0.5, 0.48]); for (const y of [6, 9.5, 13]) F.box(T, m - 0.05, m + 0.05, o, o + 0.3, y, y + 0.1, FR);
    const r = 673.4 - 667.6; T.tri(F.P(r - 4, 0.1, 13.9), F.P(r + 4, 0.1, 13.9), F.P(r, 0.1, 20.3), ...U.slice(0, 3), BR); for (const s of [-1, 1]) { const v = [F.P(r + s * 4.2, 0.35, 13.9), F.P(r, 0.35, 20.35), F.P(r, 0.35, 20.65), F.P(r + s * 4.2, 0.35, 14.2)]; T.quad(...(s < 0 ? v : [v[1], v[0], v[3], v[2]]), ...U, FR); }
  },
};
const arcPairs = (h) => { const c = arc(h, 16); return c.slice(0, -1).map((p, i) => [p, c[i + 1]]); };

export function drawHall(b, gbs, tint) { HALLS[b.id]?.(turn(b.ax), gbs, tint); }
