// Main Building, the front from close by: steps, their iron rails and foot piers, columns, capitals and frieze of the porch. Built in place of the baked ones in the two near levels only (l 0 and 1); the far ones keep theirs.
// Places and heights are those of the bake, which go by the lidar and the photograph (mainroof.js). Shapes and tones by eye from the tour page of the Dome (tour.nd.edu): dark grey steps, pale smooth foot piers, pinkish columns with leafy
// capitals, a block over each column, blocks a metre apart under the cornice, a grey beam below them. Not to be read there and assumed: slabs of the steps, the pattern of the rails (kept as baked, but joined up), the shape of the leaves.
// Frame: a east, b south of the middle of the front, y up. M: Mesh of extras/doors/halls.js
const TH = 0.0412241, CS = Math.cos(TH), SN = Math.sin(TH), root = (c) => c.map((x) => Math.sqrt(x / 4));
const W = ([a, b, y]) => [19.4 + a * CS + b * SN, y, 28.5 - a * SN + b * CS], D = ([a, b, y]) => { const l = Math.hypot(a, b, y) || 1; return [(a * CS + b * SN) / l, y / l, (b * CS - a * SN) / l]; };
const STEP = root([0.205, 0.201, 0.194]), PALE = root([0.47, 0.425, 0.355]), ROSE = root([0.415, 0.312, 0.240]), BEAM = root([0.22, 0.205, 0.18]), DARK = root([0.075, 0.056, 0.042]), BLOCK = root([0.36, 0.285, 0.215]), CEIL = root([0.46, 0.43, 0.375]), IRON = root([0.036, 0.035, 0.034]);

// four corners anticlockwise from outside, one normal or four
function quad(M, P, N, col, r, uv = null) { const n = Array.isArray(N[0]) ? N.map(D) : [0, 0, 0, 0].map(() => D(N)); M.quad(P.map(W), n, uv || P.map((p) => [p[0] + p[1], p[2]]), col, r); }
// upright box; faces: which of a-, a+, b-, b+, top, bottom
function box(M, a0, a1, b0, b1, y0, y1, col, r, faces = 'WENSTB') {
  if (faces.includes('S')) quad(M, [[a0, b1, y0], [a1, b1, y0], [a1, b1, y1], [a0, b1, y1]], [0, 1, 0], col, r); if (faces.includes('N')) quad(M, [[a1, b0, y0], [a0, b0, y0], [a0, b0, y1], [a1, b0, y1]], [0, -1, 0], col, r);
  if (faces.includes('E')) quad(M, [[a1, b1, y0], [a1, b0, y0], [a1, b0, y1], [a1, b1, y1]], [1, 0, 0], col, r); if (faces.includes('W')) quad(M, [[a0, b0, y0], [a0, b1, y0], [a0, b1, y1], [a0, b0, y1]], [-1, 0, 0], col, r);
  if (faces.includes('T')) quad(M, [[a0, b1, y1], [a1, b1, y1], [a1, b0, y1], [a0, b0, y1]], [0, 0, 1], col, r); if (faces.includes('B')) quad(M, [[a0, b0, y0], [a1, b0, y0], [a1, b1, y0], [a0, b1, y0]], [0, 0, -1], col, r);
}

/** What the near levels lose: c class, P three corners [a, b, y] with the heights of the bake */
export function frontGone(P, c) {
  const all = (f) => P.every(([a, b, y]) => f(Math.abs(a), b, y));
  if (c === 'granTile') return all((a, b, y) => a < 2.3 && b > 6 && b < 14 && y < 4.7);
  if (c === 'lime') return all((a, b, y) => a > 2.3 && a < 3.46 && b > 13.18 && b < 14.42 && y > 1.59 && y < 2.56); // the ribbed body of the foot pier
  if (c === 'd32') return all((a, b, y) => a < 7.6 && b > 1.9 && b < 5.5 && y > 9 && y < 9.8); // the red boards of the ceiling
  if (c !== 'plain') return false;
  if (all((a, b, y) => a > 2.2 && a < 2.6 && b > 6.4 && b < 13.6 && y > 1.7 && y < 6.3)) return true;                  // the rails
  return all((a, b, y) => b > 5.8 && b < 6.2 && y > 8.84 && y < 9.36 && a < 7.4);                                    // the thin brackets
}
/** Tones of the paint of the frieze: a beam of grey stone, deep shade behind the blocks */
export function frontPaint(a, b, y) { if (Math.abs(a) > 7.73 || b < 5.36 || b > 5.9) return null; return y < 8.53 || y > 9.32 ? null : b > 5.41 && b < 5.85 ? DARK : y < 8.86 ? BEAM : null; }
/** Stone of the balustrade and its rail, which is browner than the rest */
export function frontStone(a, b, y) { a = Math.abs(a); return a > 2.9 && a < 7.5 && b > 2 && b < 5.85 && y > 4.05 && y < 4.8 ? (y > 4.56 ? [0.36, 0.32, 0.26] : [0.33, 0.275, 0.225]) : null; }

// a flat bar bent along points [b, y], w wide across the plane, t thick in it
function bar(M, a, pts, w, t, near) {
  const n = pts.length, no = pts.map((p, i) => { const q = pts[Math.min(n - 1, i + 1)], o = pts[Math.max(0, i - 1)], l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1; return [-(q[1] - o[1]) / l, (q[0] - o[0]) / l]; }), h = t / 2, v = w / 2;
  for (let i = 0; i + 1 < n; i++) { const [p, q, m, k] = [pts[i], pts[i + 1], no[i], no[i + 1]], at = (r, s, d, e) => [a + e * v, r[0] + s[0] * d * h, r[1] + s[1] * d * h];
    for (const e of [-1, 1]) { const f = [at(p, m, -1, e), at(q, k, -1, e), at(q, k, 1, e), at(p, m, 1, e)]; quad(M, e < 0 ? f : f.reverse(), [e, 0, 0], IRON, 0.5); }
    if (near) for (const d of [-1, 1]) { const f = [at(p, m, d, -1), at(p, m, d, 1), at(q, k, d, 1), at(q, k, d, -1)], A = [0, m[0] * d, m[1] * d], B = [0, k[0] * d, k[1] * d]; quad(M, d < 0 ? f : [f[3], f[2], f[1], f[0]], d < 0 ? [A, A, B, B] : [B, B, A, A], IRON, 0.5); } }
}
const FOOT = [[6.75, 9.47, 8.0], [10.47, 13.12, 8.52]]; // the two flights: from, to, height of the coping at b = 0
const SLOPE = 0.511;
function rails(M, l, up) {
  const near = l === 0, seg = near ? 7 : 3, ring = near ? 10 : 6;
  for (const e of [-1, 1]) for (const [b0, b1, h] of FOOT) {
    const a = e * 2.335, y = (b) => up(h - SLOPE * b), n = Math.round((b1 - b0) / 0.39), st = (b1 - b0) / n;
    // hand rail: a rounded bar; the lower rail; the shoe on the coping
    const R = near ? 8 : 5, p = [b0 - 0.05, y(b0 - 0.05) + 0.90], q = [b1 + 0.05, y(b1 + 0.05) + 0.90], ring2 = (c, i) => { const t = i / R * 6.2832; return [a + Math.cos(t) * 0.032, c[0] + Math.sin(t) * 0.012, c[1] + Math.sin(t) * 0.024]; };
    for (let i = 0; i < R; i++) { const t = (k) => [Math.cos(k / R * 6.2832), 0.45 * Math.sin(k / R * 6.2832), 0.9 * Math.sin(k / R * 6.2832)]; quad(M, [ring2(p, i), ring2(q, i), ring2(q, i + 1), ring2(p, i + 1)], [t(i), t(i), t(i + 1), t(i + 1)], IRON, 0.45); }
    bar(M, a, [[b0, y(b0) + 0.79], [b1, y(b1) + 0.79]], 0.026, 0.014, true); bar(M, a, [[b0, y(b0) + 0.075], [b1, y(b1) + 0.075]], 0.026, 0.014, true);
    for (let i = 0; i <= n; i++) { const b = b0 + i * st, o = i % n ? 0.010 : 0.022; box(M, a - o, a + o, b - o, b + o, y(b + o) - 0.02, y(b) + (i % n ? 0.79 : 0.90), IRON, 0.5, 'WENS'); }
    for (let i = 0; i < n; i++) { // a ring in the middle, four scrolls from it to the posts, a small ring on each rail
      const c = b0 + (i + 0.5) * st, m = y(c) + 0.4325, at = (u, v) => [c + u, m + v - SLOPE * u], w = st / 2 - 0.010, loop = (v, r) => { const o = []; for (let k = 0; k <= ring; k++) { const t = k / ring * 6.2832; o.push(at(Math.cos(t) * r, v + Math.sin(t) * r)); } bar(M, a, o, 0.016, 0.010, near); };
      loop(0, 0.052); loop(0.3575 - 0.007 - 0.047, 0.045); loop(-0.3575 + 0.007 + 0.047, 0.045);
      for (const s of [-1, 1]) for (const g of [-1, 1]) { const o = []; for (let k = 0; k <= seg; k++) { const t = k / seg, z = 1.15 * Math.PI * t; o.push(at(s * (0.037 + (w - 0.037) * Math.min(1, Math.sin(Math.min(z, Math.PI / 2)) - 0.42 * Math.max(0, 1 - Math.cos(Math.max(0, z - Math.PI / 2))))), g * (0.037 + 0.235 * (1 - Math.cos(Math.min(z, Math.PI * 1.15))) / 2 * (z < Math.PI ? 1 : 0.97)))); } bar(M, a, o, 0.016, 0.010, near); }
    }
  }
}

// treads 0.30 deep, 24 risers of 0.153, a landing half way; each of three slabs with a rounded nose
function steps(M, l, up) {
  const G = [[-2.255, -0.76], [-0.76, 0.74], [0.74, 2.255]], K = 0.62, uv = (P, s, off) => P.map((p) => [(p[0] + off) * K, (s ? p[2] : p[1]) * K]);
  for (let i = 0; i < 24; i++) {
    const b = i < 12 ? 13.96 - i * 0.3 : 9.41 - (i - 12) * 0.3, y0 = up(0.95 + 0.1533 * i), y = up(0.95 + 0.1533 * (i + 1)), back = i === 11 ? 9.41 : i === 23 ? 5.98 : b - 0.3, sh = i % 2 ? 0.37 : 0, off = i * 1.37;
    const cuts = l ? [[-2.255, 2.255]] : G.map(([p, q], k) => [k ? p + sh : p, k < 2 ? q + sh : q]);
    for (const [p, q] of cuts) { const j = l ? 0 : 0.003, a0 = p + (p > -2.2 ? j : 0), a1 = q - (q < 2.2 ? j : 0), tone = 0.93 + 0.14 * ((i * 7 + Math.round((p + 3) * 5)) * 0.618 % 1), c = STEP.map((x) => x * tone), low = c.map((x) => x * 0.80), worn = c.map((x) => x * 1.05), s = off + p;
      const put = (P, N, col, up2) => quad(M, P, N, col, 0.78, uv(P, up2, s));
      put([[a0, b, y0], [a1, b, y0], [a1, b, y0 + 0.03], [a0, b, y0 + 0.03]], [0, 1, 0], low, true); put([[a0, b, y0 + 0.03], [a1, b, y0 + 0.03], [a1, b, y - 0.055], [a0, b, y - 0.055]], [0, 1, 0], c, true);
      if (l) { put([[a0, b, y - 0.055], [a1, b, y - 0.055], [a1, b, y], [a0, b, y]], [0, 1, 0], c, true); }
      else { // the nose stands 25 mm out
        const o = [[b, y - 0.055], [b + 0.022, y - 0.045], [b + 0.027, y - 0.02], [b + 0.018, y - 0.004], [b, y]], m = [[0, 0.3, -1], [0, 1, -0.35], [0, 1, 0.25], [0, 0.5, 1], [0, 0.05, 1]];
        for (let k = 0; k < 4; k++) put([[a0, ...o[k]], [a1, ...o[k]], [a1, ...o[k + 1]], [a0, ...o[k + 1]]], [m[k], m[k], m[k + 1], m[k + 1]], k > 1 ? worn : c, true);
      }
      put([[a0, b, y], [a1, b, y], [a1, back + 0.05, y], [a0, back + 0.05, y]], [0, 0, 1], worn, false); put([[a0, back + 0.05, y], [a1, back + 0.05, y], [a1, back, y], [a0, back, y]], [0, 0, 1], low, false); // dust lies in the corner
      if (j && q < 2.2) quad(M, [[a1, b, y0], [a1 + 2 * j, b, y0], [a1 + 2 * j, b, y - 0.003], [a1, b, y - 0.003]], [0, 1, 0], low.map((x) => x * 0.6), 0.9), quad(M, [[a1, b, y - 0.003], [a1 + 2 * j, b, y - 0.003], [a1 + 2 * j, back, y - 0.003], [a1, back, y - 0.003]], [0, 0, 1], low.map((x) => x * 0.6), 0.9);
    }
  }
}

// a turned piece with round normals
function lathe(M, a, b, prof, n, col) {
  const N = prof.map((p, i) => { const q = prof[Math.min(prof.length - 1, i + 1)], o = prof[Math.max(0, i - 1)], h = q[1] - o[1], d = o[0] - q[0], l = Math.hypot(h, d) || 1; return [h / l, d / l]; });
  for (let k = 0; k + 1 < prof.length; k++) { const [r0, y0] = prof[k], [r1, y1] = prof[k + 1]; for (let i = 0; i < n; i++) { const [s, t] = [i / n * 6.2832, (i + 1) / n * 6.2832], p = (r, z, y) => [a + Math.sin(z) * r, b + Math.cos(z) * r, y], m = (q, z) => [Math.sin(z) * q[0], Math.cos(z) * q[0], q[1]];
    M.quad([p(r0, s, y0), p(r0, t, y0), p(r1, t, y1), p(r1, s, y1)].map(W), [m(N[k], s), m(N[k], t), m(N[k + 1], t), m(N[k + 1], s)].map(D), [[s * 0.2, y0], [t * 0.2, y0], [t * 0.2, y1], [s * 0.2, y1]], col, 0); } }
}
// a leaf that climbs the bell and curls over: rows of [out from the axis, height, half width]
function leaf(M, a, b, z, rows, col) {
  const u = [Math.sin(z), Math.cos(z)], v = [u[1], -u[0]], at = (r, s, k) => [a + u[0] * (r[0] - k) + v[0] * r[2] * s, b + u[1] * (r[0] - k) + v[1] * r[2] * s, r[1]];
  for (let i = 0; i + 1 < rows.length; i++) { const p = rows[i], q = rows[i + 1], h = q[1] - p[1], d = q[0] - p[0], l = Math.hypot(h, d) || 1; for (const s of [-1, 1]) { const f = [at(p, 0, 0), at(p, s, 0.018), at(q, s, 0.018), at(q, 0, 0)], n = [u[0] * h / l + v[0] * s * 0.45, u[1] * h / l + v[1] * s * 0.45, -d / l]; M.quad((s > 0 ? f : [f[1], f[0], f[3], f[2]]).map(W), [0, 0, 0, 0].map(() => D(n)), f.map(() => [0, 0]), col, 0); } }
}
/** The columns: bases, ringed shafts, leafy bells, the blocks over them. S: 'sand' */
export function frontColumns(S, l, floor, COLUMNS) {
  const n = l ? 12 : 22, y = floor + 0.82;
  for (const e of [-1, 1]) for (const [a0, b] of COLUMNS) { const a = e * a0, sq = (w, p, q, f) => box(S, a - w, a + w, b - w, b + w, p, q, ROSE, 0, f);
    sq(0.29, floor, floor + 0.12); sq(0.265, floor + 0.12, floor + 0.72, 'WENS'); sq(0.29, floor + 0.72, floor + 0.82);
    lathe(S, a, b, [[0.27, y], [0.282, y + 0.03], [0.27, y + 0.06], [0.232, y + 0.085], [0.228, y + 0.11], [0.238, y + 0.125], [0.225, y + 0.14], [0.207, y + 0.15]], n, ROSE);
    lathe(S, a, b, [[0.207, y + 0.15], [0.203, 6.12]], n, ROSE); lathe(S, a, b, [[0.203, 6.12], [0.235, 6.135], [0.25, 6.17], [0.25, 6.31], [0.235, 6.345], [0.2, 6.36]], n, ROSE); lathe(S, a, b, [[0.2, 6.36], [0.186, 8.02]], n, ROSE);
    lathe(S, a, b, [[0.186, 8.02], [0.215, 8.03], [0.215, 8.055], [0.186, 8.065]], n, ROSE); lathe(S, a, b, [[0.186, 8.065], [0.19, 8.22], [0.215, 8.34], [0.258, 8.44]], n, ROSE);
    if (!l) for (let i = 0; i < 8; i++) leaf(S, a, b, i * Math.PI / 4, i % 2 ? [[0.19, 8.07, 0.062], [0.222, 8.21, 0.074], [0.285, 8.33, 0.058], [0.345, 8.375, 0.040], [0.362, 8.335, 0.018]] : [[0.19, 8.07, 0.058], [0.212, 8.17, 0.066], [0.250, 8.25, 0.048], [0.285, 8.265, 0.03], [0.292, 8.235, 0.012]], ROSE);
    sq(0.27, 8.44, 8.485); sq(0.29, 8.485, 8.56); box(S, a - 0.20, a + 0.20, 5.80, 5.98, 8.56, 9.25, ROSE, 0, 'WESB'); }
}
/** Rails, steps, the blocks under the cornice, the body of the foot piers. up: heights of the bake to those of the building */
export function* front(Mesh, l, up) {
  const I = new Mesh(); rails(I, l, up);
  for (const a of [...[1, 2, 3, 4, 5, 6].flatMap((i) => [-1, 1].map((e) => e * (2.69 + i * 0.5536))), ...[-2, -1, 0, 1, 2].map((i) => i * 0.591), -1.72, 1.72]) { box(I, a - 0.09, a + 0.09, 5.8, 5.95, 8.9, 9.1, BLOCK, 0.7, 'WESB'); box(I, a - 0.09, a + 0.09, 5.8, 6.1, 9.1, 9.25, BLOCK, 0.7, 'WESB'); }
  // ceiling of the porch: no picture shows it; a quiet painted boarding, assumed
  for (let i = 0, n = l ? 1 : 15, d = 3.43 / n; i < n; i++) { const b = 2 + i * d, g = l ? 0 : 0.012; quad(I, [[-7.4, b, 9.06], [7.4, b, 9.06], [7.4, b + d - g, 9.06], [-7.4, b + d - g, 9.06]], [0, 0, -1], CEIL, 0.75); if (g) quad(I, [[-7.4, b + d - g, 9.062], [7.4, b + d - g, 9.062], [7.4, b + d, 9.062], [-7.4, b + d, 9.062]], [0, 0, -1], DARK, 0.9); }
  yield ['plain', I.build()];
  const T = new Mesh(); steps(T, l, up); yield ['gran', T.build()];
  const F = new Mesh(); for (const e of [-1, 1]) { const a = e * 2.88, c = 0.02, y0 = up(1.59), y1 = up(2.56); box(F, a - 0.53 + c, a + 0.53 - c, 13.25, 14.35, y0, y1, PALE, 0, 'NS'); box(F, a - 0.53, a + 0.53, 13.25 + c, 14.35 - c, y0, y1, PALE, 0, 'WE');
    for (const s of [-1, 1]) for (const t of [-1, 1]) { const p = [a + s * (0.53 - c), t > 0 ? 14.35 : 13.25], q = [a + s * 0.53, t > 0 ? 14.35 - c : 13.25 + c], [g, h] = s * t > 0 ? [p, q] : [q, p]; quad(F, [[...g, y0], [...h, y0], [...h, y1], [...g, y1]], [s, t, 0], PALE, 0); } }
  yield ['sand', F.build()];
}
