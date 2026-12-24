// Corby Hall and its wing to the Basilica, one builder for three levels of detail (q 0 near, 1 middle, 2 far).
import { F, B, E, PORCH, RING, WING, TERRACE, terraceTop, PIECES, BACK, PAVED, MULCH } from './plan.js';
import { Part, UNITS, SILL, STONE, TAUPE, PAVE, BROWN, DARK, IRON, GREY, YELLOW, LEAD, GOLD, BLUE } from './kit.js';
import { lantern } from '../doors/kits.js';

const BRICK = { c: [1, 1, 1] }, SLATE = { c: [1, 1, 1], e: [0.01, 0.04, 0.84, 0.41] }, OAK = { c: [1, 1, 1] }, RISE = 0.72, EZ = E + 0.25;
const H = (x, y, h) => [x, h, -y]; // hall plan to the frame of an unturned Part
const line = (n, a, b) => Array.from({ length: n }, (_, i) => a + (b - a) * (i + 0.5) / n);

export function* buildHall(q) {
  const bin = { brick: new Part(), stone: new Part(), metal: new Part(), slate: new Part(), wood: new Part(), screen: new Part(), interior: new Part() }, inst = {}, { brick, stone, metal, slate, wood, screen } = bin, all = Object.values(bin), fine = q === 0, b = fine ? 0.012 : 0;
  const at = (A, C) => { for (const p of all) p.along(A, C); return Math.hypot(C[0] - A[0], C[1] - A[1]); }, flat = () => at([0, 0], [1, 0]);
  const put = (type, x, y, z = 0, turn = 0, s = 1) => (inst[type] ||= []).push(stone.matrix(x, y, z, turn, s));
  const beam = (g, a, c, h, z0, z1, o) => { const [x0, y0] = a, [x1, y1] = c, Q = (p, r, s, t) => g.quad(p, r, s, t, o);
    Q([x0, y0, z1], [x1, y1, z1], [x1, y1 + h, z1], [x0, y0 + h, z1]); Q([x0, y0 + h, z1], [x1, y1 + h, z1], [x1, y1 + h, z0], [x0, y0 + h, z0]); if (q === 2) return; Q([x1, y1, z0], [x0, y0, z0], [x0, y0 + h, z0], [x1, y1 + h, z0]); Q([x0, y0, z0], [x1, y1, z0], [x1, y1, z1], [x0, y0, z1]); Q([x0, y0, z0], [x0, y0, z1], [x0, y0 + h, z1], [x0, y0 + h, z0]); Q([x1, y1, z1], [x1, y1, z0], [x1, y1 + h, z0], [x1, y1 + h, z1]); };
  // pointed or round-headed opening, counter-clockwise from the lower left
  const arched = (cx, w, y0, ys, rise, n = q ? 4 : 10) => { const p = [[cx - w, y0], [cx + w, y0]]; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI / 2; p.push([cx + w * Math.cos(t) ** 0.85, ys + rise * Math.sin(t)]); } for (let i = n - 1; i >= 0; i--) { const t = i / n * Math.PI / 2; p.push([cx - w * Math.cos(t) ** 0.85, ys + rise * Math.sin(t)]); } return p; };
  // a wall from A to C with window units [floor height, type, x, x, ...], an optional gable { c, half, sh, st, ap } and free holes
  function wall(A, C, y0, y1, wins = [], g = null, holes = []) {
    const L = at(A, C), hs = [], top = !g ? [[L, y1], [0, y1]] : [[L, y1], [g.c + g.half, y1], [g.c + g.half, g.sh], [g.c + g.half - g.st, g.sh], [g.c, g.ap], [g.c - g.half + g.st, g.sh], [g.c - g.half, g.sh], [g.c - g.half, y1], [0, y1]];
    for (const [fy, t, ...xs] of wins) for (const x of xs) { put(t, x, fy); if (t === 'D') { hs.push([[x - 0.95, fy], [x + 0.95, fy], [x + 0.95, fy + 2.86], [x - 0.95, fy + 2.86]]); continue; } const u = UNITS[t], s = fy + (u.sill ?? SILL), w = u.w / 2, k = t === 'F' ? 0 : 0.036; hs.push([[x - w, s - k], [x + w, s - k], [x + w, s + u.h], [x - w, s + u.h]]); }
    const out = [[0, y0], [L, y0], ...top].filter((p, i, a) => { const n = a[(i + 1) % a.length]; return Math.hypot(p[0] - n[0], p[1] - n[1]) > 1e-4; });
    brick.slab(out, q === 2 ? [] : hs.concat(holes), 0, -0.17, BRICK, 'be');
    if (g) { const up = top.slice(1, -1).filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1e-4); brick.slab(up, [], 0, -0.35, BRICK, 'fd');
      const o = 0.10, k = 0.2; for (const s of [-1, 1]) { const f = [g.c + s * g.half + s * o, g.sh], m = [g.c + s * (g.half - g.st), g.sh], t = [g.c, g.ap]; const seg = (p, r) => (p[0] < r[0] ? beam(stone, p, r, k, -0.45, o, STONE) : beam(stone, r, p, k, -0.45, o, STONE)); seg(f, m); seg(m, t); if (q < 2) stone.box(Math.min(f[0], f[0] - s * 0.42), Math.max(f[0], f[0] - s * 0.42), g.sh - 0.42, g.sh, -0.45, o * 0.8, STONE, b * 1.5); } if (q < 2) stone.box(g.c - 0.24, g.c + 0.24, g.ap - 0.12, g.ap + 0.34, -0.47, o + 0.02, STONE, b * 2); }
    return L;
  }
  // niche with its stone frame: base y, width 1.7, a corbelled shelf below, blue behind the statue
  function niche(c, y) {
    const W = 0.78, ys = y + 2.0, hole = arched(c, W, y, ys, 1.0), out = [[c - 1.22, y - 0.1], [c + 1.22, y - 0.1], [c + 1.22, ys + 0.3], [c + 0.45, ys + 1.75], [c - 0.45, ys + 1.75], [c - 1.22, ys + 0.3]];
    if (q === 2) { stone.slab(out, [], 0.06, 0, STONE, 'be'); metal.slab(hole, [], 0.08, 0, BLUE, 'be'); }
    else { stone.slab(out, [hole], 0.09, -0.02, STONE, 'b'); stone.slab(hole.slice().reverse().reverse(), [], 0, -0.66, STONE, 'fb'); for (let i = 0; i < hole.length; i++) { const p = hole[i], r = hole[(i + 1) % hole.length]; stone.quad([p[0], p[1], 0.09], [r[0], r[1], 0.09], [r[0], r[1], -0.66], [p[0], p[1], -0.66], STONE); stone.quad([r[0], r[1], 0.09], [p[0], p[1], 0.09], [p[0], p[1], -0.66], [r[0], r[1], -0.66], STONE); } metal.slab(hole, [], -0.65, -0.66, BLUE, 'be');
      stone.box(c - 0.42, c + 0.42, y, y + 0.16, -0.62, 0.02, STONE, b * 2); }
    for (const [w, y0, y1, z] of [[2.25, y - 0.24, y - 0.08, 0.34], [2.05, y - 0.42, y - 0.24, 0.24], [1.6, y - 0.62, y - 0.42, 0.15], [1.05, y - 0.82, y - 0.62, 0.08]]) { stone.box(c - w * 0.6, c + w * 0.6, y0, y1, -0.1, z, STONE, b * 2, q === 2 ? 'lrb' : ''); if (q === 2) break; }
    if (q === 2) stone.turned(c, 0.1, [[0.3, y], [0.26, y + 1.2], [0.1, y + 1.9], [0, y + 1.95]], { c: [0.7, 0.69, 0.65] }, 5); else put('mary', c, y + 0.16, -0.28);
  }
  const E1 = 28.5, S = 'S', W = 'W', T = 'T', low = B - 0.8;
  const R = (i) => [RING[i], RING[(i + 1) % RING.length]], up = (t, ...x) => F.map((f) => [f, t, ...x]), up2 = (t, ...x) => F.slice(1).map((f) => [f, t, ...x]);
  // ---- tower
  wall(...R(0), -1.4, E, up(S, 1.95, 3.45)); wall(...R(1), -1.4, E); wall(...R(27), low, E, up(S, 1.53, 2.97)); wall(...R(26), low, E, up(S, 1.9)); yield;
  // ---- south front
  wall(...R(2), -1.4, E, [...up(W, 2.2, 9.3), ...up(S, 5.25, 6.55)], { c: 5.9, half: 2.35, sh: 13.35, st: 0.5, ap: 16.3 }, q === 2 ? [] : [[[5.65, 13.1], [6.15, 13.1], [6.15, 14.6], [5.65, 14.6]]]); slot(5.9); yield;
  wall(...R(3), -1.4, E); wall(...R(4), -1.4, E, up(S, 1.5, 3.3, 5.1)); wall(...R(5), -1.4, E); yield;
  { const m = 5.96, w = [[F[0], 'D', m], [F[0], S, m - 4.9, m - 3.15, m + 3.15, m + 4.9], [F[1], 'F', m], [F[1], S, m - 4.9, m - 3.15, m + 3.15, m + 4.9], [F[2], W, m], [F[2], S, m - 4.9, m - 3.15, m + 3.15, m + 4.9]], g = { c: m, half: m, sh: 14.2, st: 0.35, ap: 19.7 };
    wall(...R(6), -1.4, E, w, g, q === 2 ? [] : [arched(m, 0.80, 14.36, 16.4, 1.02)]); niche(m, 14.4);
    for (const s of [-1, 1]) if (q < 2) { const x = m + s * (m - 0.18); stone.box(x - 0.2, x + 0.2, 14.38, 14.95, -0.38, 0.04, STONE, 0.02); stone.turned(x, -0.17, [[0.23, 14.95], [0.25, 15.02], [0.17, 15.08], [0.14, 15.3], [0.02, 15.85], [0, 15.86]], STONE, q ? 4 : 8); }
    // cross on the gable
    metal.box(m - 0.055, m + 0.055, 20.0, 22.1, -0.22, -0.11, GOLD, 0.012); metal.box(m - 0.5, m + 0.5, 21.25, 21.36, -0.215, -0.115, GOLD, 0.012); if (q < 2) for (const [x, y] of [[0, 22.1], [-0.5, 21.305], [0.5, 21.305]]) metal.add(ball(0.1), GOLD, mat(m + x, y, -0.165)); }
  yield;
  wall(...R(7), -1.4, E); wall(...R(8), -1.4, E, up(S, 1.4, 3.15, 4.9)); wall(...R(9), -1.4, E); yield;
  wall(...R(10), -1.4, E, [...up(W, 3.5, 11.2), ...up2(S, 6.68, 7.98), [F[0], 'D', 7.33]], { c: 7.33, half: 2.35, sh: 13.35, st: 0.5, ap: 16.3 }, q === 2 ? [] : [[[7.08, 13.1], [7.58, 13.1], [7.58, 14.6], [7.08, 14.6]]]); slot(7.33); yield;
  function slot(x) { if (q === 2) { stone.quad([x - 0.4, 13, 0.02], [x + 0.4, 13, 0.02], [x + 0.4, 14.8, 0.02], [x - 0.4, 14.8, 0.02], STONE); metal.quad([x - 0.2, 13.15, 0.03], [x + 0.2, 13.15, 0.03], [x + 0.2, 14.5, 0.03], [x - 0.2, 14.5, 0.03], DARK); return; }
    stone.box(x - 0.37, x + 0.37, 14.6, 14.84, -0.15, 0.03, STONE, b); stone.box(x - 0.35, x + 0.35, 12.96, 13.1, -0.15, 0.06, STONE, b); for (let i = 0; i < 9; i++) metal.box(x - 0.25, x + 0.25, 13.12 + i * 0.165, 13.21 + i * 0.165, -0.15, -0.06, DARK, 0); metal.quad([x - 0.25, 13.1, -0.14], [x + 0.25, 13.1, -0.14], [x + 0.25, 14.6, -0.14], [x - 0.25, 14.6, -0.14], IRON); }
  // ---- east side, back, courts (no photograph: the rhythm of the front carried round)
  wall(...R(11), -3.4, E, [[F[0], W, 3, 7.6], [F[0], 'D', 12.5], ...up2(W, 3, 7.6), ...up2(S, 12, 17.4, 25), ]); yield;
  wall(...R(12), -4, E, [...up(W, 3.0, 11.65), ...up(S, 6.68, 7.98)], { c: 7.325, half: 7.325, sh: 12.9, st: 0.5, ap: 18.1 });
  wall(...R(13), -4, E, up(W, 2.6, 7.2, 11.6)); wall(...R(14), -4.6, E, up(S, 1.6, 3.7)); yield;
  { wall([5.4, 14], [-9.8, 14], 5, E, [[F[2], W, 1.8, 13.4]]); wall(...R(15), low, 6.1, [[F[0], S, 3.0, 6.2]]); wall(...R(17), low, 6.1, [[F[0], S, 2.8, 6.0]]);
    const c = 7.6, win = [c - 2.4, c + 2.4], rose = Array.from({ length: q ? 10 : 24 }, (_, i) => { const t = i / (q ? 10 : 24) * Math.PI * 2; return [c + Math.cos(t) * 0.85, 8.05 + Math.sin(t) * 0.85]; }), tall = win.map((x) => arched(x, 0.95, 0.7, 4.3, 1.5)); // chapel
    wall(...R(16), low, 6.1, [], { c, half: 7.6, sh: 6.5, st: 0.5, ap: 11.6 }, q === 2 ? [] : [...tall, rose]);
    for (const h of [...tall, rose]) { if (q === 2) { metal.slab(h, [], 0.03, 0, BLUE, 'be'); continue; } const cx = h.reduce((s, p) => s + p[0], 0) / h.length, ys = h.map((p) => p[1]), my = h === rose ? 8.05 : 3, k = (d) => h.map(([x, y]) => [x + Math.sign(x - cx) * d * (h === rose ? Math.abs(x - cx) / 0.85 : 1), y + (h === rose ? (y - my) / 0.85 * d : y > my ? d : -d)]);
      stone.slab(k(0.2), [h], 0.05, -0.16, STONE, 'b'); metal.slab(h, [], -0.15, -0.16, { c: [0.012, 0.014, 0.02], e: [0, 0.4, 0, 0] }, 'be'); stained(h, cx, Math.min(...ys), Math.max(...ys)); }
    yield; }
  function inside(P, x, y) { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, c] = P[i], [d, e] = P[j]; if (c > y !== e > y && x < (d - a) * (y - c) / (e - c) + a) r = !r; } return r; }
  function stained(h, cx, y0, y1) { // small panes in several blues between dark leads; plain pattern, the real subject is not known
    const s = fine ? 0.17 : 0.34; for (let j = 0; y0 + j * s < y1; j++) for (let i = -8; i < 8; i++) { const x = cx + i * s, y = y0 + j * s, r = Math.abs(Math.sin(i * 12.9 + j * 78.2) * 43758) % 1; if (![[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9]].every(([a, c]) => inside(h, x + a * s, y + c * s))) continue;
      const c = r < 0.45 ? [0.02, 0.07, 0.30] : r < 0.72 ? [0.03, 0.14, 0.42] : r < 0.88 ? [0.09, 0.26, 0.48] : r < 0.95 ? [0.35, 0.30, 0.12] : [0.24, 0.03, 0.05], e = 0.008; metal.quad([x + e, y + e, -0.13], [x + s - e, y + e, -0.13], [x + s - e, y + s - e, -0.13], [x + e, y + s - e, -0.13], { c, e: [0, 0.18 + r * 0.15, 0.10, 0] }); } }
  wall(...R(18), low, E, up(S, 1.4, 3.3)); wall(...R(19), low, E, up(W, 2.9, 7.3, 11.9)); yield;
  wall(...R(20), low, E, [...up(W, 3.0, 11.65), ...up(S, 6.68, 7.98), [B, T, 3.0, 7.33, 11.65]], { c: 7.325, half: 7.325, sh: 12.9, st: 0.5, ap: 18.1 }); yield;
  // ---- west side (photographed from the drive)
  wall(...R(21), low, E, [[F[0], T, 2.4, 5.6], ...up2(W, 2.4, 5.6), [B, T, 2.4, 5.6]]);
  wall(...R(22), low, E); { wall(...R(23), low, E, [[F[2], S, 1.8, 3.9, 6.3, 8.3], [F[1], S, 1.8, 3.9, 6.3, 8.3], [F[0], 'F', 2.1, 5.2, 8.3], [B, W, 2.1, 8.3], [B, 'F', 5.2]], { c: 5.2, half: 5.2, sh: 13.0, st: 0.45, ap: 17.5 }, q === 2 ? [] : [arched(5.2, 0.80, 11.96, 14.0, 1.02)]); niche(5.2, 12.0); } wall(...R(24), low, E); yield;
  { const gar = [[1.6, B], [5.0, B], [5.0, B + 2.55], [1.6, B + 2.55]], srv = [[5.55, B], [6.45, B], [6.45, B + 2.15], [5.55, B + 2.15]]; wall(...R(25), low, E, [...up(S, 1.4, 6.0), ...up(W, 3.9)], null, q === 2 ? [] : [gar, srv]); const z = q === 2 ? 0.03 : -0.14;
    if (fine) for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) metal.box(1.64 + k * 0.84, 1.64 + k * 0.84 + 0.80, B + 0.03 + i * 0.505, B + 0.52 + i * 0.505, z - 0.05, z, GREY, 0.012); metal.quad([1.6, B, z - 0.02], [5.0, B, z - 0.02], [5.0, B + 2.55, z - 0.02], [1.6, B + 2.55, z - 0.02], GREY); metal.quad([5.55, B, z], [6.45, B, z], [6.45, B + 2.15, z], [5.55, B + 2.15, z], GREY);
    if (q < 2) { for (const [x0, x1, h] of [[1.6, 5.0, 2.55], [5.55, 6.45, 2.15]]) { metal.box(x0 - 0.06, x0, B, B + h + 0.06, -0.1, 0.03, GREY, b); metal.box(x1, x1 + 0.06, B, B + h + 0.06, -0.1, 0.03, GREY, b); metal.box(x0, x1, B + h, B + h + 0.06, -0.1, 0.03, GREY, b); } metal.tube([[6.34, B + 0.98, z], [6.34, B + 0.98, z + 0.06], [6.2, B + 0.98, z + 0.06]], 0.012, LEAD, 6); for (const x of [1.35, 5.28]) { metal.turned(x, 0.55, [[0.085, B - 0.1], [0.085, B + 0.98], [0.06, B + 1.04], [0, B + 1.06]], YELLOW, q ? 6 : 14); } lantern(metal, 5.28, B + 2.25, 0.02, q); }
    // dark metal canopy over the drive doors
    metal.face([[0.05, 0.78, 0], [6.9, 0.78, 0], [6.9, -0.72, 1.35], [0.05, -0.72, 1.35]], DARK, [0, 1, 0.5]); metal.box(0.05, 6.9, -1.0, -0.72, 0, 1.38, DARK, 0.02, 'b'); metal.face([[0.05, -0.98, 0], [6.9, -0.98, 0], [6.9, -0.98, 1.35], [0.05, -0.98, 1.35]], GREY, [0, -1, 0]); for (const x of [0.05, 6.9]) metal.face([[x, 0.78, 0], [x, -0.72, 1.35], [x, -1, 1.35], [x, -1, 0]], DARK, [x < 1 ? -1 : 1, 0, 0]); if (fine) for (const x of line(17, 0.05, 6.9)) { metal.quad([x - 0.012, 0.80, 0.01], [x - 0.012, -0.70, 1.36], [x + 0.012, -0.70, 1.36], [x + 0.012, 0.80, 0.01], IRON); } }
  yield;
  // ---- string courses, cornice with gutter, downpipes
  { const str = [[0, 0], [0.05, 0.02], [0.065, 0.06], [0.065, 0.20], [0, 0.24]]; stone.band([...RING.slice(17), ...RING.slice(0, 17)], F[1] - 0.22, q ? [[0, 0], [0.06, 0], [0.06, 0.22], [0, 0.24]] : str, STONE); if (q < 2) stone.band([...RING.slice(16), RING[0]], -0.36, [[0, 0], [0.05, 0], [0.05, 0.18], [0, 0.22]], STONE, { caps: false });
    const pr = q === 2 ? [[0.04, -0.55], [0.5, -0.4], [0.5, -0.06], [0.3, -0.06]] : [[0, -0.62], [0.05, -0.62], [0.05, -0.42], [0.10, -0.40], [0.12, -0.34], [0.40, -0.33], [0.40, -0.26], [0.47, -0.22], [0.52, -0.12], [0.52, -0.04], [0.49, -0.04], [0.46, -0.14], [0.36, -0.14]];
    for (const p of [[[-29.15, 10.3], [-29.15, 3.3]], [[-27.6, -1], [-24.05, -1]], [[-19.35, -1], [-14.5, -1], [-14.5, -0.5], [-7.7, -0.5]], [[4.22, -0.5], [10.75, -0.5], [10.75, -1], [15.73, -1]], [[20.43, -1], [25.4, -1], [25.4, 28.15]], [[10.75, 28.15], [10.75, 14], [-14.5, 14], [-14.5, 28.15]], [[-29.15, 28.15], [-29.15, 20.7]]]) metal.band(p, E, pr, BROWN, { L: 0 });
    metal.band([[-33, -1.15], [-27.6, -1.15], [-27.6, 3.35], [-33, 3.35]], E + 0.12, pr, BROWN, { closed: true, L: 0 });
    metal.band([[5.4, 14.0], [5.4, 22.65]], 6.1, pr, BROWN, { L: 0 }); metal.band([[-9.8, 22.65], [-9.8, 14]], 6.1, pr, BROWN, { L: 0 });
    if (q < 2) for (const [A, C, x, y0, y1] of [[R(2)[0], R(2)[1], 0.16, -0.3, E], [R(4)[0], R(4)[1], 0.16, -0.3, E], [R(8)[0], R(8)[1], 6.36, -0.3, E], [R(10)[0], R(10)[1], 14.45, -0.3, E], [R(25)[0], R(25)[1], 0.2, B, E], [R(25)[0], R(25)[1], 6.75, B, E], [R(11)[0], R(11)[1], 15.2, -1.6, E], [R(13)[0], R(13)[1], 14.2, -3, E], [R(19)[0], R(19)[1], 0.3, B, E], [R(15)[0], R(15)[1], 0.3, -3.4, 6.1]]) { at(A, C); const n = q ? 5 : 10; metal.tube([[x, y0 + 0.16, 0.2], [x, y0 + 0.3, 0.075], [x, y1 - 1.0, 0.075]], 0.05, BROWN, n); metal.box(x - 0.16, x + 0.16, y1 - 1.02, y1 - 0.72, 0, 0.23, BROWN, b * 2); metal.tube([[x, y1 - 0.74, 0.1], [x, y1 - 0.55, 0.14], [x, y1 - 0.2, 0.38]], 0.045, BROWN, n); if (fine) for (let y = y0 + 0.9; y < y1 - 1.2; y += 1.9) metal.box(x - 0.075, x + 0.075, y, y + 0.045, 0, 0.135, BROWN, 0.004); } }
  yield;
  // ---- roofs
  { flat(); const f = (...P) => slate.face(P.map((p) => H(...p)), SLATE), eo = 0.5, ez = EZ - eo * RISE, ho = eo * RISE / 0.77, cap = (a, c, r = 0.075) => q < 2 && metal.tube([H(...a), H(...c)], r, LEAD, q ? 4 : 6), val = (a, c) => q < 2 && metal.tube([H(a[0], a[1], a[2] + 0.0), H(c[0], c[1], c[2] + 0.0)], 0.04, LEAD, 4);
    // slope with its overhang left out from g0 to g1 along the eave, where a gable wall rises through it; up: how far (m, in plan) the gap runs in
    const slope = (e0, e1, r1, r0, ax, g0, g1, up) => { const o = 1 - ax, k = up / Math.abs(r0[o] - e0[o]), L = (a, b) => a.map((v, i) => v + (b[i] - v) * k), l = L(e0, r0), r = L(e1, r1), on = (P, g) => P.map((v, i) => (i === ax ? g : v)); f(l, r, r1, r0); f(e0, on(e0, g0), on(l, g0), l); f(on(e1, g1), e1, r, on(r, g1)); };
    for (const [x0, x1] of [[-29.15, -14.5], [10.75, 25.4]]) { const m = (x0 + x1) / 2, h = (x1 - x0) / 2, r = EZ + h * RISE, ys = -1 + (r - EZ) / 0.77, y1 = E1 - 0.34;
      x0 < 0 ? slope([x0 - eo, -1 - ho, ez], [x0 - eo, y1, ez], [m, y1, r], [m, ys, r], 1, 10.3, 20.7, 0.62) : f([x0 - eo, -1 - ho, ez], [m, ys, r], [m, y1, r], [x0 - eo, y1, ez]); f([x1 + eo, -1 - ho, ez], [m, ys, r], [m, y1, r], [x1 + eo, y1, ez]); slope([x0 - eo, -1 - ho, ez], [x1 + eo, -1 - ho, ez], [m, ys, r], [m, ys, r], 0, x0 < 0 ? -24.05 : 15.73, x0 < 0 ? -19.35 : 20.43, ho + 0.2); cap([m, ys, r], [m, y1, r]); cap([x0 - eo, -1 - ho, ez], [m, ys, r], 0.05); cap([x1 + eo, -1 - ho, ez], [m, ys, r], 0.05);
      const g = x0 < 0 ? -21.7 : 18.08, gr = 15.75, gy = -1 + (gr - EZ) / 0.77, g0 = 13.05, w = 2.2; for (const s of [-1, 1]) { f([g, -0.7, gr], [g, gy, gr], [g + s * w, -1 + (g0 - EZ) / 0.77, g0], [g + s * w, -0.7, g0]); brick.face([H(g + s * w, -0.7, g0), H(g + s * w, 0.2, g0), H(g + s * w, -0.95, EZ - 0.2)], BRICK, [s, 0, 0]); } cap([g, -0.7, gr], [g, gy, gr], 0.06); }
    const ym = 6.75, rm = EZ + 7.25 * RISE, xl = -21.83, xr = 18.07; slope([-15.0, -0.5 - eo, ez], [11.25, -0.5 - eo, ez], [xr, ym, rm], [xl, ym, rm], 0, -7.7, 4.22, 0.5); f([-15.0, 14 + eo, ez], [11.25, 14 + eo, ez], [xr, ym, rm], [xl, ym, rm]); cap([xl, ym, rm], [xr, ym, rm]);
    for (const s of [-1, 1]) { f([-1.74, -0.7, rm], [-1.74, ym, rm], [-1.74 + s * 5.96, -0.5, EZ], [-1.74 + s * 5.96, -0.7, EZ]); val([-1.74, ym, rm], [-1.74 + s * 5.96, -0.5, EZ]); } cap([-1.74, -0.7, rm], [-1.74, ym, rm]);
    { const c = 15.5, r = 17.0; for (const s of [-1, 1]) { f([-29.2, c, r], [xl, c, r], [xl, c + s * 5.2, EZ], [-29.2, c + s * 5.2, EZ]); val([-29.2 + (r - EZ) / RISE, c, r], [-29.2, c + s * 5.2, EZ]); } cap([-29.2, c, r], [xl - 0.6, c, r]); }
    // tower: cut-off mansard with a flat deck
    { const X = [-33.45, -27.15], Y = [-1.6, 3.8], z0 = E + 0.05, z1 = 15.3, i = 1.3, c = [[X[0], Y[0]], [X[1], Y[0]], [X[1], Y[1]], [X[0], Y[1]]], t = [[X[0] + i, Y[0] + i], [X[1] - i, Y[0] + i], [X[1] - i, Y[1] - i], [X[0] + i, Y[1] - i]]; for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; f([...c[k], z0], [...c[n], z0], [...t[n], z1], [...t[k], z1]); cap([...c[k], z0], [...t[k], z1], 0.05); cap([...t[k], z1], [...t[n], z1], 0.06); } metal.face(t.map((p) => H(...p, z1)), LEAD); }
    // chapel
    { const c = -2.2, z = 6.35, r = z + 7.6 * 0.6; for (const s of [-1, 1]) f([c, 14, r], [c, 22.66, r], [c + s * 8.1, 22.66, z - 0.3], [c + s * 8.1, 14, z - 0.3]); cap([c, 14, r], [c, 22.66, r]); if (q < 2) for (const s of [-1, 1]) metal.face([H(c, 14.03, r + 0.25), H(c, 14.03, r), H(c + s * 7.7, 14.03, z), H(c + s * 7.7, 14.03, z + 0.25)], LEAD, [0, 0, -1]); } }
  yield;
  yield* frontPorch(); yield* westPorch(); yield* link(); yield* site();
  return { bin, inst };

  function rail(x0, x1, y, z, h = 0.92, d = 0.2) { // stone balustrade standing at height y, middle of its depth at z
    const n = Math.max(1, Math.round((x1 - x0) / 0.235)); stone.box(x0, x1, y, y + 0.13, z - d / 2, z + d / 2, TAUPE, b, 'b'); stone.box(x0, x1, y + 0.75, y + h, z - d / 2 - 0.02, z + d / 2 + 0.02, TAUPE, b * 2); if (q < 2) for (const x of line(n, x0, x1)) put('B', x, y + 0.13, z); else stone.quad([x0, y + 0.13, z], [x1, y + 0.13, z], [x1, y + 0.75, z], [x0, y + 0.75, z], { c: TAUPE.c.map((v) => v * 0.55) });
  }
  // arcade: n arches between x0 and x1; ys springing, yc crown, y1 top of the wall above
  function arcade(xs, ys, yc, y1, z, d, half = 0.17) {
    const o = [], m = q === 2 ? 4 : q ? 8 : 18; for (let i = 0; i + 1 < xs.length; i++) { const a = xs[i] + half, c = xs[i + 1] - half; o.push([xs[i] - (i ? 0 : half), ys], [a, ys]); if (i) o.splice(-2, 1); for (let k = 1; k < m; k++) { const t = Math.PI - k / m * Math.PI; o.push([(a + c) / 2 + Math.cos(t) * (c - a) / 2, ys + Math.sin(t) * (yc - ys)]); } o.push([c, ys]); }
    const e = xs[xs.length - 1] + half; o.push([e, ys], [e, y1], [xs[0] - half, y1]); stone.slab(o, [], z + d / 2, z - d / 2, TAUPE); if (fine) for (let i = 0; i + 1 < xs.length; i++) { const a = xs[i] + half, c = xs[i + 1] - half, P = []; for (let k = 0; k <= m; k++) { const t = Math.PI - k / m * Math.PI; P.push([(a + c) / 2 + Math.cos(t) * ((c - a) / 2 + 0.05), ys + Math.sin(t) * (yc - ys + 0.05), z + d / 2 + 0.01]); } stone.tube(P, 0.03, TAUPE, 6); } }
  function column(x, y0, y1, z) { const n = q === 2 ? 5 : q ? 8 : 20; stone.box(x - 0.2, x + 0.2, y0, y0 + 0.14, z - 0.2, z + 0.2, TAUPE, b * 2, 'b'); stone.box(x - 0.2, x + 0.2, y1 - 0.12, y1, z - 0.2, z + 0.2, TAUPE, b * 2); stone.turned(x, z, fine ? [[0.19, y0 + 0.14], [0.195, y0 + 0.19], [0.165, y0 + 0.22], [0.175, y0 + 0.25], [0.15, y0 + 0.29], [0.152, (y0 + y1) / 2], [0.132, y1 - 0.26], [0.15, y1 - 0.245], [0.15, y1 - 0.225], [0.135, y1 - 0.21], [0.18, y1 - 0.12]] : [[0.16, y0 + 0.14], [0.135, y1 - 0.12]], TAUPE, n); }
  function* frontPorch() {
    const { x0, x1, y0, y1 } = PORCH, L = x1 - x0, D = y1 - y0, m = L / 2, i = 0.26, xs = [i, i + (L - 2 * i) * 0.195, m - 1.42, m + 1.42, L - i - (L - 2 * i) * 0.195, L - i], dz = 0.3, corner = [[x0, y1], [x0, y0], [x1, y0], [x1, y1]];
    at([x0, y0], [x1, y0]); stone.box(0, L, -0.55, -0.02, -D, 0.12, STONE, b * 2, 'bt'); stone.quad([0, -0.02, 0.108], [L, -0.02, 0.108], [L, 0, 0.05], [0, 0, 0.05], STONE);
    // floor of slate tiles in a stone border
    if (fine) { const nx = 26, nz = 6; for (let a = 0; a < nx; a++) for (let c = 0; c < nz; c++) { const u = 0.35 + (L - 0.7) * a / nx, w = (L - 0.7) / nx, v = -0.28 - (D - 0.33) * c / nz, k = 0.86 + 0.28 * (Math.abs(Math.sin(a * 5.1 + c * 17.3) * 999) % 1), g = 0.004; stone.quad([u + g, 0, v], [u + w - g, 0, v], [u + w - g, 0, v - (D - 0.33) / nz + 2 * g], [u + g, 0, v - (D - 0.33) / nz + 2 * g], { c: PAVE.c.map((t) => t * k) }); } stone.quad([0, -0.003, 0.05], [L, -0.003, 0.05], [L, -0.003, -D], [0, -0.003, -D], STONE); }
    else stone.quad([0, 0, 0.05], [L, 0, 0.05], [L, 0, -D], [0, 0, -D], PAVE);
    const z = -0.2; arcade(xs, 2.72, 3.72, 4.12, z, dz); for (const x of xs) column(x, 0, 2.72, z); for (let k = 0; k < 5; k++) if (k !== 2) rail(xs[k] + 0.2, xs[k + 1] - 0.2, 0.0, z);
    stone.quad([0.1, 3.98, -D], [L - 0.1, 3.98, -D], [L - 0.1, 3.98, z], [0.1, 3.98, z], STONE); // ceiling
    for (const [A, C] of [[[x0, y1], [x0, y0]], [[x1, y0], [x1, y1]]]) { const l = at(A, C), w = A[0] === x0; const e = w ? [0.16, l - 0.2] : [0.2, l - 0.16]; arcade(e, 2.72, 3.6, 4.12, -i, dz); column(w ? e[0] : e[1], 0, 2.72, -i); rail(e[0] + 0.2, e[1] - 0.2, 0, -i); }
    yield; const pf = fine ? [[0, 0], [0.05, 0.02], [0.07, 0.08], [0.16, 0.13], [0.18, 0.18], [0.18, 0.30], [0, 0.31]] : [[0, 0], [0.18, 0.13], [0.18, 0.30], [0, 0.31]]; stone.band(corner, 4.1, pf, TAUPE); at([x0, y0], [x1, y0]); stone.quad([0, F[1], 0.1], [L, F[1], 0.1], [L, F[1], -D], [0, F[1], -D], { c: [0.33, 0.32, 0.30] });
    // balcony: six slender posts, balustrade between them, moulded fascia and a low roof
    const P = [0.16, xs[1], xs[2], xs[3], xs[4], L - 0.16], top = 8.02, post = (x, zz) => { stone.box(x - 0.1, x + 0.1, F[1], top, zz - 0.1, zz + 0.1, TAUPE, b * 1.5, 'tb'); if (q < 2) { for (const [y, h, w] of [[F[1], 0.16, 0.135], [F[1] + 0.95, 0.06, 0.12], [top - 0.2, 0.07, 0.125], [top - 0.08, 0.08, 0.15]]) stone.box(x - w, x + w, y, y + h, zz - w, zz + w, TAUPE, b); } };
    for (const x of P) post(x, -0.12); for (let k = 0; k < 5; k++) rail(P[k] + 0.12, P[k + 1] - 0.12, F[1] + 0.02, -0.12, 0.95);
    for (const [A, C] of [[[x0, y1], [x0, y0]], [[x1, y0], [x1, y1]]]) { const l = at(A, C), w = A[0] === x0; rail(w ? 0.05 : 0.24, w ? l - 0.24 : l - 0.05, F[1] + 0.02, -0.12, 0.95); post(w ? 0.1 : l - 0.1, -0.12); }
    const fa = fine ? [[0, 0], [0.03, 0], [0.03, 0.2], [0.07, 0.22], [0.09, 0.28], [0.24, 0.34], [0.27, 0.42], [0.27, 0.50], [0.2, 0.52]] : [[0, 0], [0.04, 0.2], [0.27, 0.36], [0.27, 0.5], [0.2, 0.52]]; stone.band(corner, top, fa, { c: [0.235, 0.165, 0.115], arris: 1.05 }, { L: 0 });
    at([x0, y0], [x1, y0]); stone.quad([0, top + 0.01, -D], [L, top + 0.01, -D], [L, top + 0.01, 0], [0, top + 0.01, 0], TAUPE); metal.face([[-0.2, top + 0.52, 0.2], [L + 0.2, top + 0.52, 0.2], [L + 0.05, top + 0.68, -D], [-0.05, top + 0.68, -D]], BROWN); if (q < 2) for (const x of [-0.16, L + 0.16]) metal.box(x - 0.05, x + 0.05, top + 0.48, top + 0.66, -D, 0.1, BROWN, 0);
    if (q < 2) { for (const k of [0, 1, 3, 4]) { const x = (xs[k] + xs[k + 1]) / 2; for (const s of [-1, 1]) put('R', x + s * 0.48, 0, -2.0 - 0.08 * s, s * -0.12); } at([x0, y1], [x1, y1]); for (const s of [-1, 1]) lantern(metal, m + s * 1.62, 1.95, 0.02, q); for (const s of [-1, 1]) for (const k of [0.24, 0.41]) if (k < 0.3) lantern(metal, m + s * L * k * 1.35, F[1] + 1.95, 0.02, q); }
    yield;
  }
  function* westPorch() { // screened porch over an arcade; furniture, fan and slate floor from the interior photograph
    const X = -32.25, Y0 = 20.6, Y1 = 10.4, A = [X, Y0], C = [X, Y1], L = Y0 - Y1, D = -29.5 - X, corner = [[-29.5, Y0], A, C, [-29.5, Y1]], xs = [0.24, 3.48, 6.72, L - 0.24], g = B - 0.05; at(A, C);
    stone.box(0, L, B - 0.5, B, -D, 0.1, STONE, b, 'b'); arcade(xs, -1.05, -0.5, 0.0, -0.24, 0.34); for (const x of xs) column(x, B, -1.05, -0.24); for (let k = 0; k < 3; k++) if (k !== 1) rail(xs[k] + 0.2, xs[k + 1] - 0.2, B, -0.24); stone.quad([0.1, -0.2, -D], [L - 0.1, -0.2, -D], [L - 0.1, -0.2, -0.24], [0.1, -0.2, -0.24], STONE);
    const sides = [[corner[0], corner[1]], [corner[2], corner[3]]]; for (const [P, Q] of sides) { const l = at(P, Q), w = P[0] > Q[0]; const e = w ? [0.1, l - 0.24] : [0.24, l - 0.1]; arcade(e, -1.05, -0.5, 0.0, -0.24, 0.34); }
    stone.band(corner, -0.12, fine ? [[0, -0.2], [0.05, -0.18], [0.12, -0.02], [0.14, 0.04], [0.14, 0.22], [0.06, 0.26], [0.02, 0.42]] : [[0, -0.2], [0.14, 0.04], [0.14, 0.22], [0.02, 0.42]], TAUPE); yield;
    const top = 4.25, face = (l, P, isMain) => { for (const x of P) { stone.box(x - 0.15, x + 0.15, 0, top, -0.3, 0, TAUPE, b * 1.5, 'tb'); if (q < 2) for (const [y, h] of [[0.28, 0.14], [1.16, 0.08], [top - 0.3, 0.08], [top - 0.12, 0.12]]) stone.box(x - 0.19, x + 0.19, y, y + h, -0.34, 0.04, TAUPE, b); }
      for (let k = 0; k + 1 < P.length; k++) { const a = P[k] + 0.15, c = P[k + 1] - 0.15; rail(a, c, 0.26, -0.13, 0.92); const n = isMain ? 3 : 2, y0 = 0.26, y1 = top - 0.05, zz = -0.27; screen.quad([a, y0, zz], [c, y0, zz], [c, y1, zz], [a, y1, zz], { c: [1, 1, 1] }); if (q < 2) { const st = { c: [0.42, 0.42, 0.41], e: [0.5, 0.45, 0, 0] }; for (let j = 0; j <= n; j++) { const x = a + (c - a) * j / n; metal.box(x - 0.022, x + 0.022, y0, y1, zz - 0.02, zz + 0.03, st, 0); } for (const y of [1.18, 3.2, y1]) metal.box(a, c, y - 0.022, y + 0.022, zz - 0.02, zz + 0.03, st, 0); } } };
    at(A, C); face(L, [0.15, xs[1], xs[2], L - 0.15], true); for (const [P, Q] of sides) { const l = at(P, Q); face(l, P[0] > Q[0] ? [0.12, l - 0.15] : [0.15, l - 0.12], false); }
    stone.band(corner, top, fine ? [[0, 0], [0.03, 0], [0.03, 0.14], [0.08, 0.17], [0.1, 0.24], [0.26, 0.32], [0.3, 0.42], [0.3, 0.54], [0.2, 0.56]] : [[0, 0], [0.04, 0.16], [0.3, 0.36], [0.3, 0.54], [0.2, 0.56]], { c: [0.235, 0.165, 0.115], arris: 1.05 }, { L: 0 }); if (fine) { at(A, C); for (const x of line(34, 0, L)) stone.box(x - 0.06, x + 0.06, top + 0.17, top + 0.27, 0.05, 0.15, { c: [0.235, 0.165, 0.115] }, 0); }
    at(A, C); metal.face([[-0.2, top + 0.56, 0.2], [L + 0.2, top + 0.56, 0.2], [L, top + 0.78, -D], [0, top + 0.78, -D]], BROWN); stone.quad([0, top, -D], [L, top, -D], [L, top, 0], [0, top, 0], { c: [0.45, 0.42, 0.37] });
    const nx = fine ? 17 : 1, nz = fine ? 5 : 1; for (let a = 0; a < nx; a++) for (let c = 0; c < nz; c++) { const w = L / nx, d = D / nz, k = 0.8 + 0.4 * (Math.abs(Math.sin(a * 7.1 + c * 13.3) * 999) % 1), e = fine ? 0.004 : 0; stone.quad([a * w + e, 0.02, -c * d - e], [(a + 1) * w - e, 0.02, -c * d - e], [(a + 1) * w - e, 0.02, -(c + 1) * d + e], [a * w + e, 0.02, -(c + 1) * d + e], { c: PAVE.c.map((t) => t * k) }); }
    if (q < 2) { for (const [x, zz, t] of [[1.2, -1.6, 1.4], [2.6, -0.85, 3.0], [2.7, -2.1, 0.2], [4.6, -0.9, 3.4], [5.9, -0.9, 2.9], [7.6, -1.6, -1.3], [9.0, -0.9, 3.3], [9.0, -2.1, -0.2]]) put('A', x, 0.02, zz, t); metal.box(1.7, 2.7, 0.40, 0.44, -1.75, -1.15, IRON, 0.01); metal.tube([[5.1, top, -1.4], [5.1, top - 0.32, -1.4]], 0.02, IRON, 6); metal.turned(5.1, -1.4, [[0.02, top - 0.5], [0.11, top - 0.46], [0.12, top - 0.34], [0.03, top - 0.3]], IRON, 10); for (let k = 0; k < 5; k++) { const t = k / 5 * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), P = (r, w) => [5.1 + c * r - s * w, top - 0.4, -1.4 + s * r + c * w]; metal.face([P(0.12, -0.05), P(0.68, -0.07), P(0.68, 0.07), P(0.12, 0.05)], DARK); metal.face([P(0.12, -0.05), P(0.68, -0.07), P(0.68, 0.07), P(0.12, 0.05)], DARK, [0, -1, 0]); } }
    void g; yield;
  }
  function* link() { // wing to the Basilica: outline and heights measured, faces assumed
    const w = WING, y0 = -3.4, e = w.eave, bx = w.bump, up1 = (...x) => [[w.floor, 'S', ...x]], flatTop = e + 0.45, L = w.x1 - w.x0;
    wall([w.x0, w.y0], [w.x1, w.y0], y0, e, up1(2.4, 3.8, 7.4, 8.8, 12.4, 13.8, 17.4, 18.8, 22.0)); wall([w.x1, w.y0], [w.x1, w.neck[0]], y0, e); wall([w.x1, w.neck[0]], [w.end, w.neck[0]], y0, e - 0.25); wall([w.end, w.neck[1]], [w.x1, w.neck[1]], y0, e - 0.25); wall([w.x1, w.neck[1]], [w.x1, 25.6], y0, e); wall([w.x1, 25.6], [w.x1, w.y1], y0, flatTop);
    wall([w.x1, w.y1], [bx[1], w.y1], y0, flatTop, up1(2.0, 4.6)); wall([bx[1], w.y1], [bx[1], bx[2]], y0, flatTop, up1(2.2)); wall([bx[1], bx[2]], [bx[0], bx[2]], y0, flatTop, up1(2.0, 3.4, 8.3, 9.7)); wall([bx[0], bx[2]], [bx[0], w.y1], y0, flatTop, up1(2.2)); wall([bx[0], w.y1], [w.x0, w.y1], y0, flatTop, up1(1.7, 4.6)); yield;
    // parapet of the flat part, its inner face and deck
    const ring = [[w.x1, 25.6], [w.x1, w.y1], [bx[1], w.y1], [bx[1], bx[2]], [bx[0], bx[2]], [bx[0], w.y1], [w.x0, w.y1]]; stone.band(ring, flatTop, [[0, -0.06], [0.05, -0.05], [0.05, 0.1], [0, 0.13], [-0.32, 0.13], [-0.32, -0.45]], STONE); stone.band([[w.x0, w.y0], [w.x1, w.y0]], -0.36, [[0, 0], [0.05, 0], [0.05, 0.18], [0, 0.22]], STONE);
    flat(); const dk = e + 0.05, roof = (...P) => slate.face(P.map((p) => H(...p)), SLATE), lead = (...P) => metal.face(P.map((p) => H(...p)), LEAD);
    lead([w.x0, 25.6, dk], [w.x1, 25.6, dk], [w.x1, w.y1, dk], [w.x0, w.y1, dk]); lead([bx[0], w.y1, dk], [bx[1], w.y1, dk], [bx[1], bx[2], dk], [bx[0], bx[2], dk]);
    // low pitched roof: against Corby's wall at one end, hipped towards the Basilica
    const c = (w.y0 + 25.6) / 2, h = 25.6 - c, r = w.top, z = e + 0.16, k = (r - z) / h, o = 0.42, ze = z - o * k, xe = w.x1 - h; roof([w.x0, w.y0 - o, ze], [w.x1 + o, w.y0 - o, ze], [xe, c, r], [w.x0, c, r]); roof([w.x0, 25.6, z], [w.x1 + 0.0, 25.6, z], [xe, c, r], [w.x0, c, r]); roof([w.x1 + o, w.y0 - o, ze], [w.x1 + o, 25.6, ze], [w.x1, 25.6, z], [xe, c, r]); metal.face([H(w.x0, 25.61, dk), H(w.x1, 25.61, dk), H(w.x1, 25.61, z), H(w.x0, 25.61, z)], LEAD, [0, 0, -1]); metal.face([H(w.x1, 25.61, dk - 0.2), H(w.x1 + o, 25.61, ze - 0.2), H(w.x1 + o, 25.61, ze), H(w.x1, 25.61, z)], LEAD, [0, 0, -1]);
    const gut = q === 2 ? [[0, -0.3], [0.42, -0.2], [0.42, 0.02], [0.3, 0.02]] : [[0, -0.36], [0.04, -0.36], [0.04, -0.24], [0.32, -0.2], [0.32, -0.14], [0.40, -0.1], [0.44, 0.0], [0.44, 0.06], [0.41, 0.06], [0.38, -0.02], [0.3, -0.02]]; metal.band([[w.x0, w.y0], [w.x1, w.y0], [w.x1, w.neck[0]]], e, gut, BROWN, { L: 0 }); metal.band([[w.x1, w.neck[1]], [w.x1, 25.6]], e, gut, BROWN, { L: 0 });
    if (q < 2) { flat(); metal.tube([H(w.x0, c, r), H(xe, c, r)], 0.07, LEAD, 5); metal.tube([H(xe, c, r), H(w.x1 + o, w.y0 - o, ze)], 0.05, LEAD, 5); const x = w.x0 + 0.02; metal.face([H(x, w.y0 - o, ze - 0.02), H(x, c, r - 0.02), H(x, c, r + 0.22), H(x, w.y0 - o, ze + 0.22)], LEAD, [1, 0, 0]); metal.face([H(x, 25.6, z - 0.02), H(x, c, r - 0.02), H(x, c, r + 0.22), H(x, 25.6, z + 0.22)], LEAD, [1, 0, 0]);
      metal.box(w.x0, w.x0 + 0.03, dk, dk + 0.25, -w.y1, -25.6, LEAD, 0); }
    // neck under the sill of the transept window: flat lead roof turned up against the Basilica's brick
    const nz = e - 0.25; lead([w.x1, w.neck[0] - 0.12, nz], [w.end, w.neck[0] - 0.12, nz], [w.end, w.neck[1] + 0.12, nz], [w.x1, w.neck[1] + 0.12, nz]); if (q < 2) { metal.face([H(w.end - 0.045, w.neck[0] - 0.12, nz), H(w.end - 0.045, w.neck[1] + 0.12, nz), H(w.end - 0.045, w.neck[1] + 0.12, nz + 0.25), H(w.end - 0.045, w.neck[0] - 0.12, nz + 0.25)], LEAD, [-1, 0, 0]); }
    for (const [A, C] of [[[w.x1, w.neck[0]], [w.end, w.neck[0]]], [[w.end, w.neck[1]], [w.x1, w.neck[1]]]]) stone.band([A, C], nz, [[0, -0.16], [0.07, -0.14], [0.12, -0.02], [0.12, 0.02], [-0.05, 0.03]], STONE);
    if (q < 2) for (const [A, C, x] of [[[w.x0, w.y0], [w.x1, w.y0], L - 0.25], [[w.x0, w.y0], [w.x1, w.y0], 5.6]]) { at(A, C); metal.tube([[x, -0.8, 0.18], [x, -0.65, 0.07], [x, e - 0.55, 0.07], [x, e - 0.14, 0.34]], 0.045, BROWN, q ? 5 : 10); }
    yield;
  }
  function* site() { // retaining wall and rail of the terrace beside the tower
    for (let i = 0; i + 1 < TERRACE.length; i++) { const A = TERRACE[i], C = TERRACE[i + 1], l = at(A, C), z = terraceTop(A), y = terraceTop(C), o = { c: [0.44, 0.37, 0.27], arris: 1.05 };
      const { s0, s1, lead } = PIECES[i], P = (e, d, dy = 0) => [e ? l + s1 * d : s0 * d, (e ? y : z) + dy, -d], E0 = PAVED, soil = { c: [0.075, 0.055, 0.040] };
      stone.face([P(0, 0.3), P(1, 0.3), P(1, E0), P(0, E0)], { c: [0.36, 0.34, 0.30] }); stone.face([P(0, E0, -MULCH), P(1, E0, -MULCH), P(1, BACK, -MULCH), P(0, BACK, -MULCH)], soil); // paving, and bark mulch behind it
      if (lead) stone.face([[-lead, z - MULCH, -0.3], [0, z - MULCH, -0.3], [0, z - MULCH, -BACK], [-lead, z - MULCH, -BACK]], soil);
      stone.face([P(1, E0), P(0, E0), [P(0, E0)[0], z - MULCH - 0.02, -E0], [P(1, E0)[0], y - MULCH - 0.02, -E0]].reverse(), STONE, [0, 0, -1]);
      const n = q === 2 ? 1 : Math.ceil(l / 1.6); for (let k = 0; k < n; k++) { const a = l * k / n, c = l * (k + 1) / n, ya = z + (y - z) * k / n, yc = z + (y - z) * (k + 1) / n; stone.quad([a, B - 1.6, 0], [c, B - 1.6, 0], [c, yc, 0], [a, ya, 0], { ...o, e: [0, 0, 0, 0] }); beam(stone, [a, ya], [c, yc], 0.14, -0.42, 0.05, STONE); stone.quad([c, B, -0.36], [a, B, -0.36], [a, ya, -0.36], [c, yc, -0.36], o); if (q < 2) { for (const h of [1.05, 0.22]) metal.tube([[a, ya + h, -0.18], [c, yc + h, -0.18]], h > 1 ? 0.022 : 0.012, IRON, q ? 4 : 6); metal.box(a - 0.02, a + 0.02, ya + 0.1, ya + 1.05, -0.2, -0.16, IRON, 0); if (fine) for (const x of line(Math.round((c - a) / 0.13), a, c)) { const yy = ya + (yc - ya) * (x - a) / (c - a); metal.tube([[x, yy + 0.22, -0.18], [x, yy + 1.05, -0.18]], 0.007, IRON, 4); } } } }
    yield;
  }
}
import * as THREE from 'three';
const ball = (r) => new THREE.SphereGeometry(r, 10, 8), mat = (x, y, z) => new THREE.Matrix4().setPosition(x, y, z);
