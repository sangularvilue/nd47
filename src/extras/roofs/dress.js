// The metalwork on a surveyed building: ridge and hip rolls, open valleys, dormer and chimney flashing, half-round gutters,
// scuppers, snow guards and rooftop plant. All of it follows from the same wing data (b.m, b.w, b.rf) as src/buildings.js.
import { W } from '../../geo.js';

const U = [[0, 0], [1, 0], [1, 1], [0, 1]], C1 = [1, 1, 1], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => add(a, b, -1), unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// sweep a profile [[side, up], ...] from a to b (world points); `side` and `up` are unit vectors
export function sweep(gb, a, b, side, up, prof, col = C1, caps = false) {
  const at = (p, [s, u]) => add(add(p, side, s), up, u);
  for (let i = 0; i + 1 < prof.length; i++) gb.quad(at(a, prof[i]), at(b, prof[i]), at(b, prof[i + 1]), at(a, prof[i + 1]), ...U, col);
  if (caps) for (const p of [a, b]) for (let i = 1; i + 1 < prof.length; i++) gb.tri(at(p, prof[0]), at(p, prof[i]), at(p, prof[i + 1]), ...U.slice(0, 3), col);
}
const roll = (s, r = 0.045, w = 0.17) => { const o = [[-w, -w * s + 0.012], [-r * 1.05, -r * s + 0.016]]; for (let i = 0; i <= 4; i++) { const t = Math.PI * (1 - i / 4); o.push([Math.cos(t) * r, 0.032 + Math.sin(t) * r]); } o.push([r * 1.05, -r * s + 0.016], [w, -w * s + 0.012]); return o; };
const GUTTER = (() => { const o = [[0, 0.03]], r = 0.078; for (let i = 0; i <= 5; i++) { const t = Math.PI * (1 + i / 5); o.push([r + 0.004 + Math.cos(t) * r, Math.sin(t) * r]); } o.push([2 * r + 0.016, 0.004], [2 * r + 0.006, 0.018]); return o; })();

// The wings of a building with the planes buildFitted gives them (local heights)
export function wings(b) {
  const cs = Math.cos(b.ax), sn = Math.sin(b.ax);
  return b.m.map(([x, y, hu, hv, turn, e, k, r, cap, c, green]) => {
    const u = turn ? [-sn, cs] : [cs, sn], v = [-u[1], u[0]], P = (a, d) => [x + u[0] * a + v[0] * d, y + u[1] * a + v[1] * d], m = { x, y, hu, hv, u, v, e, k, r, cap, c, green, P, faces: [] };
    m.L = (p) => { const dx = p[0] - x, dy = p[1] - y; return [dx * u[0] + dy * u[1], dx * v[0] + dy * v[1]]; };
    if (!k) { m.z = (p) => { const dx = p[0] - x, dy = p[1] - y; return Math.abs(dx * u[0] + dy * u[1]) < hu && Math.abs(dx * v[0] + dy * v[1]) < hv ? e : -99; }; return m; }
    const half = k === 1 ? hv : Math.min(hu, hv), s = m.s = r / half, ov = 0.4, eu = k === 2 ? ov : -0.3;
    const HU = m.HU = hu + eu, HV = m.HV = hv + ov, ye = m.ye = e - ov * s, D = cap ? (cap - e) / s : half, yt = m.yt = e + D * s, iu = m.iu = k === 1 ? HU : hu - D, iv = m.iv = hv - D;
    m.o = [P(-HU, -HV), P(HU, -HV), P(HU, HV), P(-HU, HV)]; m.i = [P(-iu, -iv), P(iu, -iv), P(iu, iv), P(-iu, iv)];
    m.z = (p) => { const dx = p[0] - x, dy = p[1] - y, A = Math.abs(dx * u[0] + dy * u[1]), B = Math.abs(dx * v[0] + dy * v[1]); return A > HU || B > HV ? -99 : Math.min(yt, ye + s * Math.min(HV - B, k === 2 ? HU - A : 99)); };
    // sloping faces: plan polygon (convex, ccw) + plane z = g.p + h
    const face = (poly, n) => { const g = [-n[0] * s, -n[1] * s]; m.faces.push({ poly, g, h: ye - g[0] * poly[0][0] - g[1] * poly[0][1] }); }, nv = (q) => [v[0] * q, v[1] * q], nu = (q) => [u[0] * q, u[1] * q];
    face([m.o[0], m.o[1], m.i[1], m.i[0]], nv(-1)); face([m.o[2], m.o[3], m.i[3], m.i[2]], nv(1));
    if (k === 2) { face([m.o[1], m.o[2], m.i[2], m.i[1]], nu(1)); face([m.o[3], m.o[0], m.i[0], m.i[3]], nu(-1)); }
    return m;
  });
}
function clip(poly, p, d, r) { // line p + t d against a ccw convex polygon
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], ex = b[0] - a[0], ey = b[1] - a[1]; if (Math.hypot(ex, ey) < 1e-6) continue; const s = ex * (p[1] - a[1]) - ey * (p[0] - a[0]), k = ex * d[1] - ey * d[0]; if (Math.abs(k) < 1e-9) { if (s < 0) return null; continue; } const t = -s / k; if (k > 0) r[0] = Math.max(r[0], t); else r[1] = Math.min(r[1], t); }
  return r[1] > r[0] ? r : null;
}
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** gb: flashing builder, base: ground height, guards: array that receives [x, y, z, nx, nz, slope] for each snow guard */
export function dressRoof(b, gb, base, { guards = null, modern = false, fine = true } = {}) {
  const M = wings(b), Z = (p, skip) => { let z = -99; for (const m of M) if (m !== skip) z = Math.max(z, m.z(p)); return z; }, Y = (p, h) => W(p, h + base);
  // where a line p0..p1 on wing m (heights h0..h1) is not buried in another wing, in pieces
  const open = (m, p0, p1, h0, h1, fn, no) => { const n = Math.max(2, Math.ceil(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / 0.8)); let s = -1; for (let i = 0; i <= n; i++) { const ok = i < n && Z(lerp(p0, p1, (i + 0.5) / n), m) < h0 + (h1 - h0) * (i + 0.5) / n + 0.02 && !no?.(lerp(p0, p1, (i + 0.5) / n)); if (ok && s < 0) s = i; if (!ok && s >= 0) { fn(s / n, i / n); s = -1; } } };
  const under = (m, p) => M.some((o) => { if (o === m || !(o.e > m.e + 0.5 || (b.flush && o.k === 1 && Math.abs(o.e - m.e) < 0.1))) return false; const [a, d] = o.L(p); return Math.abs(a) < o.hu && Math.abs(d) < o.hv; }); // below the wall of a taller wing: no eave there. flush: nor across the gable end of a wing of the same height
  for (const m of M) {
    if (!m.k) continue;
    const s = m.s, up = [0, 1, 0];
    if (m.iv < 0.05 || m.iu < 0.05) { const al = m.iu >= m.iv, a = m.i[0], c = al ? m.i[1] : m.i[3], q = al ? m.v : m.u; if (Math.max(m.iu, m.iv) > 0.2) open(m, a, c, m.yt, m.yt, (t0, t1) => sweep(gb, Y(lerp(a, c, t0), m.yt), Y(lerp(a, c, t1), m.yt), [q[0], 0, -q[1]], up, roll(s), C1, true)); }
    else if (m.k === 2) for (let i = 0; i < 4; i++) { const a = m.i[i], c = m.i[(i + 1) % 4], d = unit(sub(Y(c, 0), Y(a, 0))), n = [-d[2], 0, d[0]]; sweep(gb, Y(a, m.yt), Y(c, m.yt), n, up, [[-0.18, 0.012], [-0.05, 0.05], [0.05, 0.05], [0.18, -0.18 * s + 0.012]]); } // edge of a flat top
    if (m.k === 2) for (let i = 0; i < 4; i++) { const a = m.o[i], c = m.i[i], d = unit(sub(Y(c, m.yt), Y(a, m.ye))), n = unit([-d[2], 0, d[0]]), q = unit(cross(n, d)), U2 = q[1] < 0 ? q.map((t) => -t) : q, t = s * Math.SQRT1_2 / Math.hypot(1, s * Math.SQRT1_2); // hips fall away at the dihedral
      open(m, a, c, m.ye, m.yt, (t0, t1) => sweep(gb, Y(lerp(a, c, t0), m.ye + (m.yt - m.ye) * t0), Y(lerp(a, c, t1), m.ye + (m.yt - m.ye) * t1), n, U2, roll(t, 0.036, 0.13))); }
    // gutters along every eave; snow guards in two staggered rows above
    const edges = m.k === 2 ? [[0, 1], [1, 2], [2, 3], [3, 0]] : [[0, 1], [2, 3]];
    for (const [i, j] of edges) {
      const p = m.o[i], q = m.o[j], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.5) continue; const t = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], n = [t[1], -t[0]];
      open(m, p, q, m.ye - 0.01, m.ye - 0.01, (t0, t1) => { const a = lerp(p, q, t0), c = lerp(p, q, t1); if (!b.pale) sweep(gb, Y(a, m.ye - 0.035), Y(c, m.ye - 0.035), [n[0], 0, -n[1]], up, GUTTER, C1, true); // painted ones are in src/buildings.js
        sweep(gb, Y([a[0] + n[0] * 0.012, a[1] + n[1] * 0.012], m.ye), Y([c[0] + n[0] * 0.012, c[1] + n[1] * 0.012], m.ye), [n[0], 0, -n[1]], up, [[0.02, -0.03], [0.012, 0.004], [-0.07, 0.082 * s + 0.006]]); // drip edge
        if (fine && !b.pale) for (let g = 0, l = (t1 - t0) * L, k = Math.floor(l / 1.5); g < k; g++) { const w = lerp(a, c, (g + 0.5) / k), w0 = [w[0] - t[0] * 0.013, w[1] - t[1] * 0.013], w1 = [w[0] + t[0] * 0.013, w[1] + t[1] * 0.013]; sweep(gb, Y(w0, m.ye - 0.035), Y(w1, m.ye - 0.035), [n[0], 0, -n[1]], up, [[0.003, -0.02], [0.03, -0.078], [0.135, -0.078], [0.17, 0.02], [0.0, 0.03]], [0.8, 0.8, 0.8]); } }, (w) => under(m, [w[0] - n[0] * 0.6, w[1] - n[1] * 0.6]));
      if (guards && !modern && !b.wood && L > 2.5 && m.yt - m.ye > 1.4) for (const [r, d] of [[0, 0.75], [1, 1.18]]) for (let a = 0.5 + r * 0.38; a < L - 0.4; a += 0.76) { const w = [p[0] + t[0] * a - n[0] * d, p[1] + t[1] * a - n[1] * d], z = m.ye + s * d; if (Math.abs(m.z(w) - z) > 0.03 || Z(w, m) > z - 0.05) continue; guards.push([w[0], z + base, -w[1], n[0], -n[1], s]); }
    }
  }
  // open valleys: wherever two sloping faces meet at the surface
  const F = M.flatMap((m) => m.faces.map((f) => ({ ...f, m })));
  for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) {
    const A = F[i], B = F[j]; if (A.m === B.m) continue; const g = [A.g[0] - B.g[0], A.g[1] - B.g[1]], h = A.h - B.h, l2 = g[0] ** 2 + g[1] ** 2; if (l2 < 0.09) continue;
    const p = [-g[0] * h / l2, -g[1] * h / l2], d = [-g[1] / Math.sqrt(l2), g[0] / Math.sqrt(l2)], r0 = clip(A.poly, p, d, [-1e4, 1e4]), r = r0 && clip(B.poly, p, d, r0); if (!r || r[1] - r[0] < 0.6) continue;
    const at = (t) => [p[0] + d[0] * t, p[1] + d[1] * t], z = (q) => A.g[0] * q[0] + A.g[1] * q[1] + A.h, q0 = at(r[0]), q1 = at(r[1]), n = Math.ceil((r[1] - r[0]) / 0.4); let s = -1;
    for (let k = 0; k <= n; k++) {
      const w = lerp(q0, q1, (k + 0.5) / n), ok = k < n && Z(w) < z(w) + 0.04; if (ok && s < 0) s = k;
      if (!ok && s >= 0) { const a = lerp(q0, q1, s / n), c = lerp(q0, q1, k / n), nn = [g[0] / Math.sqrt(l2), g[1] / Math.sqrt(l2)];
        for (const [f, o, sg] of [[A, B, 1], [B, A, -1]]) { const wd = 0.10 / Math.hypot(1, f.g[0] * nn[0] + f.g[1] * nn[1]), e = (q, k2, lift) => { const t = [q[0] + nn[0] * sg * k2, q[1] + nn[1] * sg * k2]; return Y(t, f.g[0] * t[0] + f.g[1] * t[1] + f.h + lift); }; gb.quad(e(a, 0, 0.03), e(c, 0, 0.03), e(c, wd * 0.15, 0.012), e(a, wd * 0.15, 0.012), ...U, C1); gb.quad(e(a, wd * 0.15, 0.012), e(c, wd * 0.15, 0.012), e(c, wd, 0.014), e(a, wd, 0.014), ...U, C1); }
        s = -1; }
    }
  }
  // flashing round what stands on the roof
  for (const f of b.rf || []) {
    const m = M[f[1]]; if (!m || !m.r) continue; const sl = m.r / (m.k === 1 ? m.hv : Math.min(m.hu, m.hv)), z = (c) => m.e + Math.max(0, Math.min(m.cap ? m.cap - m.e : m.r, sl * (m.hv - Math.abs(c)))), Q = (l, c, o = 0.015) => Y(m.P(l, c), z(c) + o);
    if (f[0] === 2) { if (modern) continue;
      const [, , l, c] = f, w = Math.min(1.5, Math.max(f[4], 0.9)) / 2 + 0.012, d = Math.min(1.1, Math.max(f[5], 0.7)) / 2 + 0.012, k = 0.13, n = 6;
      for (const [x0, y0, x1, y1, nx, ny] of [[-w, -d, w, -d, 0, -1], [w, -d, w, d, 1, 0], [w, d, -w, d, 0, 1], [-w, d, -w, -d, -1, 0]]) for (let i = 0; i < (ny ? 1 : n); i++) { const N = ny ? 1 : n, a = [l + x0 + (x1 - x0) * i / N, c + y0 + (y1 - y0) * i / N], e = [l + x0 + (x1 - x0) * (i + 1) / N, c + y0 + (y1 - y0) * (i + 1) / N], top = Math.max(z(a[1]), z(e[1])) + 0.13; // stepped up the sides
        gb.quad(Q(a[0], a[1]), Q(e[0], e[1]), Y(m.P(...e), top), Y(m.P(...a), top), ...U, C1); gb.quad(Q(a[0], a[1]), Q(a[0] + nx * k, a[1] + ny * k), Q(e[0] + nx * k, e[1] + ny * k), Q(e[0], e[1]), ...U, C1); }
      continue; }
    if (modern || f[0] === 3) continue;
    const [, , l, c, wid, top] = f, sd = Math.sign(c), hw = wid / 2, yb = z(c), te = Math.max(yb + 0.85, top - hw * 0.95), back = (y) => sd * Math.max(0, m.hv - (y - m.e) / sl); if (top - yb < 0.9) continue;
    const o = 0.14, sg = (top - te) / hw, yo = te - o * sg, R = Y(m.P(l, back(top)), top + 0.012);
    gb.quad(Q(l - hw - 0.1, c + sd * 0.02), Q(l + hw + 0.1, c + sd * 0.02), Q(l + hw + 0.1, c + sd * 0.12), Q(l - hw - 0.1, c + sd * 0.12), ...U, C1);
    for (const e of [-1, 1]) { const x = l + e * hw, E1 = Y(m.P(l + e * (hw + o), back(yo)), yo + 0.012), E2 = Q(l + e * (hw + o + 0.07), back(yo) - sd * 0.0), R2 = Q(l + e * 0.05, back(top) - sd * 0.08);
      gb.quad(Q(x, c), Q(x + e * 0.07, c), Q(x + e * 0.07, back(te)), Q(x, back(te)), ...U, C1); gb.quad(R, E1, E2, R2, ...U, C1); }
    const f0 = Y(m.P(l, c + sd * 0.12), top), q = m.u; sweep(gb, f0, Y(m.P(l, back(top)), top), [q[0], 0, -q[1]], [0, 1, 0], roll(sg, 0.028, 0.10));
  }
  // overflow scuppers through long parapets
  for (const [x0, y0, x1, y1, z0, z1, gab] of b.w || []) {
    const L = Math.hypot(x1 - x0, y1 - y0); if (L < 9 || z0 > 0.01 || z1 < 3.4 || gab > 0) continue; const t = [(x1 - x0) / L, (y1 - y0) / L], n = [t[1], -t[0]];
    const own = M.find((m) => { const [a, d] = m.L([(x0 + x1) / 2 - n[0] * 0.3, (y0 + y1) / 2 - n[1] * 0.3]); return Math.abs(m.e - z1) < 0.02 && Math.abs(a) < m.hu + 0.05 && Math.abs(d) < m.hv + 0.05; }); if (own && own.k) continue;
    for (let i = 0, k = Math.max(1, Math.round(L / 18)); i < k; i++) { const s = (i + 0.5) / k * L, c = [x0 + t[0] * s, y0 + t[1] * s]; if (Z([c[0] + n[0] * 0.7, c[1] + n[1] * 0.7]) > z1 - 0.3) continue;
      const q = (a, h, o) => Y([c[0] + t[0] * a + n[0] * o, c[1] + t[1] * a + n[1] * o], z1 + h), bx = (a0, a1, h0, h1, o, col) => { gb.quad(q(a0, h0, o), q(a1, h0, o), q(a1, h1, o), q(a0, h1, o), ...U, col); gb.quad(q(a0, h1, 0), q(a0, h1, o), q(a1, h1, o), q(a1, h1, 0), ...U, col); gb.quad(q(a0, h0, 0), q(a1, h0, 0), q(a1, h0, o), q(a0, h0, o), ...U, col); for (const a of [a0, a1]) gb.quad(q(a, h0, 0), q(a, h0, o), q(a, h1, o), q(a, h1, 0), ...U, col); };
      bx(-0.24, 0.24, 0.06, 0.22, 0.012, [0.04, 0.04, 0.04]); bx(-0.29, -0.24, 0.02, 0.27, 0.03, C1); bx(0.24, 0.29, 0.02, 0.27, 0.03, C1); bx(-0.29, 0.29, 0.22, 0.27, 0.03, C1); bx(-0.29, 0.29, 0.02, 0.06, 0.11, C1); }
  }
}

/** One unit the lidar found on a flat roof: r = [x, y, size along, size across, turn, roof height, height above roof] */
export function rooftopUnit(gb, r, ax, base, near = null) { // near: takes the joints, slats and fans, which only close eyes see
  const fine = near || gb;
  const [x, y, w, d, turn, e, h] = r, cs = Math.cos(ax), sn = Math.sin(ax), u = turn ? [-sn, cs] : [cs, sn], v = [-u[1], u[0]], big = w * d > 26, seed = Math.abs(Math.sin(x * 12.9 + y * 78.2)) % 1, tone = 0.75 + 0.3 * seed, col = big ? [tone * 0.92, tone * 0.88, tone * 0.8] : [tone, tone, tone * 1.01], dk = [0.10, 0.10, 0.10];
  const Q = (a, c, z) => W([x + u[0] * a + v[0] * c, y + u[1] * a + v[1] * c], base + e + z);
  const box = (a0, a1, c0, c1, z0, z1, k = col, g = gb) => { const f = (p, q) => g.quad(Q(...p, z0), Q(...q, z0), Q(...q, z1), Q(...p, z1), ...U, k); f([a0, c0], [a1, c0]); f([a1, c0], [a1, c1]); f([a1, c1], [a0, c1]); f([a0, c1], [a0, c0]); g.quad(Q(a0, c0, z1), Q(a1, c0, z1), Q(a1, c1, z1), Q(a0, c1, z1), ...U, k); };
  const A = w / 2, C = d / 2, z0 = big ? 0 : 0.22; if (!big) box(-A + 0.12, A - 0.12, -C + 0.12, C - 0.12, 0, z0, [0.35, 0.35, 0.36]);
  box(-A, A, -C, C, z0, h - 0.06); box(-A - 0.04, A + 0.04, -C - 0.04, C + 0.04, h - 0.06, h);
  if (Math.max(w, d) > 4 * Math.min(w, d) && Math.min(w, d) < 2.2 && !big) { // long and narrow: a duct on feet with its flanges
    const long = w >= d, S = long ? A : C, T = long ? C : A; if (near) for (let s = -S + 0.4; s < S; s += 1.5) { if (long) box(s - 0.03, s + 0.03, -T - 0.05, T + 0.05, z0 + 0.02, h + 0.04, dk.map(() => tone * 0.6), near); else box(-T - 0.05, T + 0.05, s - 0.03, s + 0.03, z0 + 0.02, h + 0.04, dk.map(() => tone * 0.6), near); } return; }
  // panel joints and an inlet louvre on each long side, fans on top of the machines
  const long = w >= d, S = long ? A : C, T = long ? C : A, P = (s, o, z, sg) => (long ? Q(s, sg * (T + o), z) : Q(sg * (T + o), s, z)), n = Math.max(1, Math.round(S * 2 / 1.3));
  for (const sg of [-1, 1]) {
    for (let i = 0; i <= n; i++) { const s = -S + 0.02 + (S * 2 - 0.04) * i / n; fine.quad(P(s - 0.018, 0.014, z0, sg), P(s + 0.018, 0.014, z0, sg), P(s + 0.018, 0.014, h - 0.06, sg), P(s - 0.018, 0.014, h - 0.06, sg), ...U, col.map((k) => k * 0.8)); }
    const l0 = -S + (S * 2) * Math.floor(n * 0.3) / n + 0.08, l1 = l0 + Math.min(S * 2 / n * Math.max(1, Math.round(n * 0.4)), S * 1.8) - 0.16, y0 = z0 + (h - z0) * 0.24, y1 = h - 0.2; if (y1 - y0 < 0.25 || l1 > S) continue;
    gb.quad(P(l0, 0.006, y0, sg), P(l1, 0.006, y0, sg), P(l1, 0.006, y1, sg), P(l0, 0.006, y1, sg), ...U, dk);
    for (let i = 0, k = Math.max(3, Math.min(16, Math.round((y1 - y0) / 0.11))); i < k; i++) { const a = y0 + (y1 - y0) * i / k, b2 = (y1 - y0) / k; fine.quad(P(l0, 0.055, a, sg), P(l1, 0.055, a, sg), P(l1, 0.01, a + b2 * 0.9, sg), P(l0, 0.01, a + b2 * 0.9, sg), ...U, col); }
  }
  if (!big && T > 0.5) for (let i = 0, k = Math.max(1, Math.min(6, Math.floor(S / 0.9))), R = Math.min(T * 0.62, 0.5); i < k; i++) { const s = (i + 0.5) / k * 2 * S - S; for (let j = 0; j < 12; j++) { const t0 = j / 12 * 6.2832, t1 = (j + 1) / 12 * 6.2832, c = (t, r2, z) => (long ? Q(s + Math.cos(t) * r2, Math.sin(t) * r2, z) : Q(Math.sin(t) * r2, s + Math.cos(t) * r2, z)); fine.quad(c(t0, R, h), c(t1, R, h), c(t1, R, h + 0.13), c(t0, R, h + 0.13), ...U, col); fine.tri(c(0, 0, h + 0.07), c(t0, R, h + 0.07), c(t1, R, h + 0.07), ...U.slice(0, 3), j % 2 ? dk : [0.2, 0.2, 0.2]); } }
}

/** What every flat roof carries and the survey is too coarse to show: vent pipes, mushroom fans, drains, a hatch, and ducts between the machines it did find.
 *  Assumed, places drawn at random per building; nothing here is taller than 0.75 m and all of it stays inside the surveyed roof. Returns the number of pieces. */
export function roofFittings(gb, b, base, units) {
  const M = wings(b); let s = (b.id * 2654435761) >>> 0, count = 0; const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const cs = Math.cos(b.ax), sn = Math.sin(b.ax), taken = units.map((r) => { const u = r[4] ? [-sn, cs] : [cs, sn]; return { x: r[0], y: r[1], u, a: r[2] / 2, d: r[3] / 2, e: r[5], h: r[6] }; });
  const free = (m, p, k) => { for (const [i, j] of [[0, 0], [k, 0], [-k, 0], [0, k], [0, -k]]) { const q = [p[0] + i, p[1] + j]; if (m.z(q) < 0) return false; for (const o of M) if (o !== m && o.z(q) > m.e + 0.02) return false; } return taken.every((t) => { const x = p[0] - t.x, y = p[1] - t.y; return Math.abs(x * t.u[0] + y * t.u[1]) > t.a + k || Math.abs(-x * t.u[1] + y * t.u[0]) > t.d + k; }); };
  const tube = (p, e, prof, n, col) => { const at = (r, h, i) => W([p[0] + Math.cos(i / n * 6.2832) * r, p[1] + Math.sin(i / n * 6.2832) * r], base + e + h); for (let k = 0; k + 1 < prof.length; k++) { const [r0, h0] = prof[k], [r1, h1] = prof[k + 1]; for (let i = 0; i < n; i++) if (r1 < 0.001) gb.tri(at(r0, h0, i), at(r0, h0, i + 1), at(0, h1, 0), ...U.slice(0, 3), col); else gb.quad(at(r0, h0, i), at(r0, h0, i + 1), at(r1, h1, i + 1), at(r1, h1, i), ...U, col); } count++; };
  const box = (p, u, a, d, z0, z1, e, col) => { const v = [-u[1], u[0]], Q = (i, j, z) => W([p[0] + u[0] * i + v[0] * j, p[1] + u[1] * i + v[1] * j], base + e + z), c = [[-a, -d], [a, -d], [a, d], [-a, d]]; c.forEach((q, i) => { const n = c[(i + 1) % 4]; gb.quad(Q(...q, z0), Q(...n, z0), Q(...n, z1), Q(...q, z1), ...U, col); }); gb.quad(...c.map((q) => Q(...q, z1)), ...U, col); };
  const flats = M.filter((m) => !m.k && !m.green && m.hu * m.hv > 14 && m.e > 2.6), main = flats.reduce((a, m) => (!a || m.hu * m.hv > a.hu * a.hv ? m : a), null);
  for (const m of flats) {
    const area = 4 * m.hu * m.hv, put = (n, k, fn) => { for (let i = 0, t = 0; i < n && t < n * 5; t++) { const p = m.P((rnd() * 2 - 1) * (m.hu - 1.1), (rnd() * 2 - 1) * (m.hv - 1.1)); if (!free(m, p, k)) continue; fn(p); taken.push({ x: p[0], y: p[1], u: m.u, a: k, d: k, e: m.e }); i++; } }, g = 0.62 + 0.3 * rnd();
    if (m === main && area > 120) put(1, 0.9, (p) => { box(p, m.u, 0.62, 0.46, 0, 0.30, m.e, [0.30, 0.30, 0.31]); box(p, m.u, 0.68, 0.52, 0.30, 0.38, m.e, [g, g, g]); count++; });
    put(Math.min(6, Math.round(area / 190)), 0.6, (p) => { const r = 0.20 + 0.12 * rnd(), h = 0.34 + 0.2 * rnd(); tube(p, m.e, [[r * 1.35, 0], [r * 1.35, 0.16], [r, 0.17], [r, h], [r * 1.55, h + 0.03], [r * 1.5, h + 0.12], [r * 0.7, h + 0.20], [0, h + 0.22]], 10, [g, g, g * 0.99]); });
    put(Math.min(14, Math.round(area / 75)), 0.35, (p) => { const r = 0.04 + 0.04 * rnd(), h = 0.28 + 0.3 * rnd(), c = 0.16 + 0.35 * rnd(); tube(p, m.e, [[r * 3.2, 0.005], [r * 1.5, 0.09], [r, 0.10], [r, h], [r * 0.7, h], [r * 0.7, h - 0.06]], 7, [c, c, c]); });
    put(Math.min(8, Math.ceil(area / 230)), 0.4, (p) => tube(p, m.e, [[0.30, 0.004], [0.17, 0.006], [0.15, 0.09], [0.08, 0.14], [0, 0.15]], 8, [0.09, 0.09, 0.09]));
    // ducts from machine to machine, square to the building, on low feet
    const mine = taken.filter((t) => t.h && Math.abs(t.e - m.e) < 0.3 && m.z([t.x, t.y]) > 0); let runs = 0;
    for (let i = 0; i < mine.length && runs < 3; i++) for (let j = i + 1; j < mine.length && runs < 3; j++) {
      const A = mine[i], B = mine[j], a = m.L([A.x, A.y]), c = m.L([B.x, B.y]), du = Math.abs(a[0] - c[0]), dv = Math.abs(a[1] - c[1]); if (Math.min(du, dv) > 0.8 || Math.max(du, dv) < 3 || Math.max(du, dv) > 16) continue;
      const al = du > dv, o = al ? (a[1] + c[1]) / 2 : (a[0] + c[0]) / 2, half = (t) => (Math.abs(t.u[0] * m.u[0] + t.u[1] * m.u[1]) > 0.7) === al ? t.a : t.d, pa = al ? a[0] : a[1], pc = al ? c[0] : c[1], s0 = Math.min(pa, pc) + half(pa < pc ? A : B), s1 = Math.max(pa, pc) - half(pa < pc ? B : A); if (s1 - s0 < 1) continue;
      let ok = true; const at = (t) => (al ? m.P(t, o) : m.P(o, t)); for (let t = s0 + 0.7; t < s1 - 0.6; t += 0.6) ok = ok && free(m, at(t), 0.42); if (!ok) continue;
      const u = al ? m.u : m.v, L = s1 - s0; box(at((s0 + s1) / 2), u, L / 2, 0.30, 0.26, 0.70, m.e, [g * 0.95, g * 0.95, g * 0.96]); for (let t = s0 + 0.5; t < s1; t += 1.5) box(at(t), u, 0.025, 0.325, 0.235, 0.725, m.e, [g * 0.75, g * 0.75, g * 0.76]); for (let t = s0 + 0.8; t < s1 - 0.4; t += 2.4) box(at(t), u, 0.05, 0.34, 0, 0.26, m.e, [0.2, 0.2, 0.2]); taken.push({ x: at((s0 + s1) / 2)[0], y: at((s0 + s1) / 2)[1], u, a: L / 2, d: 0.4, e: m.e }); runs++; count++;
    }
  }
  return count;
}
