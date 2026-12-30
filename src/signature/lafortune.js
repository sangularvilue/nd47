// LaFortune's windows. The baked model has their hoods as crumpled lumps; they are taken out (lafOut) and drawn as the picture has them (page looked at, nothing copied: tour.nd.edu lafortune-student-center, one picture of the west front):
// upstairs tall narrow round-arched sashes in a recessed order of the wall's own brick, under a thin brick moulding on corbels; a course of tan stone at their spring line in the middle bay, slim pilasters between them; on the ground floor sashes under flat brick arches.
// Assumed: the same on the sides no picture shows. Places and sizes of the windows are the model's. Frame: a east, b south, y up.
const UP = 11.36, R = 0.65, HOOD = [0.46, 0.355, 0.225], LOW = 5.64, STONE = [0.46, 0.365, 0.265], WOOD = [0.165, 0.15, 0.135], PINK = [0.46, 0.365, 0.265], PINK_D = [0.40, 0.315, 0.225], BRICK = [0.48, 0.38, 0.235], IRON = [0.02, 0.02, 0.021];
const WIN = [...[91.85, 95.2, 98.55].map((b) => [71.8, b, -1, 0, b === 95.2]), [72.4, 87.7, -1, 0], [72.4, 102.7, -1, 0], [76.35, 105.8, 0, 1], [76.35, 84.6, 0, -1], [80.3, 108.8, -1, 0], [80.3, 81.6, -1, 0],
  ...[82.9, 85.9, 88.9, 91.9, 94.9, 97.9].flatMap((a) => [[a, 111.8, 0, 1, a < 87], [a, 78.6, 0, -1, a < 87]])]; // a, b on the face of the wall, the way it looks, no window on the ground floor (door, bays)
const PIL = 14.32, within = (y) => (y > 10.7 && y < 13.4 ? 1 : y > 5.2 && y < 7.1 ? 2 : y > 1.55 && y < 2.8 ? 3 : 0);

export function lafOut(P, c) {
  if (c !== 'plain' && c !== 'brick') return false;
  if (P.every((p) => p[0] > 71.55 && p[0] < 71.82 && p[1] > 89.3 && p[1] < 101.1 && p[2] > 10.9 && p[2] < 11.45)) return true; // the bake's course, which ran across the glass
  if (c === 'plain') for (const [a, b, da, db, noLow] of WIN) if (P.every((p) => { const o = (p[0] - a) * da + (p[1] - b) * db, s = (p[0] - a) * db - (p[1] - b) * da; return o > -0.25 && o < 0.02 && Math.abs(s) < 0.68 && (p[2] > 7.8 && p[2] < 12.1 || !noLow && p[2] > 3.28 && p[2] < 6.4); })) return true; // its thick pale bars
  const z = within(P[0][2]); if (!z || within(P[1][2]) !== z || within(P[2][2]) !== z) return false;
  for (const [a, b, da, db] of WIN) { let on = true, far = false; for (const p of P) { const o = (p[0] - a) * da + (p[1] - b) * db, s = (p[0] - a) * db - (p[1] - b) * da; if (o < -0.01 || o > 0.6 || Math.abs(s) > 1.45) { on = false; break; } if (o > 0.03 || c === 'plain') far = true; } if (on && far) return true; }
  return false;
}
// a flat ring between two arches, its rim and its soffit: f0, f1 give the inner and outer line at t = 0..1
function ring(face, M, F, f0, f1, o, back, n, tone, r = 0.72) {
  for (let i = 0; i < n; i++) { const col = typeof tone === 'function' ? tone(i) : tone; const [p, q, u, v] = [f0(i / n), f0((i + 1) / n), f1((i + 1) / n), f1(i / n)]; face(M, [F(p[0], o, p[1]), F(q[0], o, q[1]), F(u[0], o, u[1]), F(v[0], o, v[1])], col, r);
    face(M, [F(v[0], o, v[1]), F(u[0], o, u[1]), F(u[0], 0, u[1]), F(v[0], 0, v[1])], col, r); face(M, [F(q[0], o, q[1]), F(p[0], o, p[1]), F(p[0], back, p[1]), F(q[0], back, q[1])], col, r); }
}
const round = (r, y) => (t) => [-Math.cos(t * Math.PI) * r, y + Math.sin(t * Math.PI) * r], flat = (w, y, h) => (t) => [(t * 2 - 1) * w, y + h * (1 - (t * 2 - 1) ** 2)];

export function lafWindows(l, B, T, { frame, slab, face }) {
  if (l > 1) return; const n = l ? 8 : 16, col = STONE, IN = 0.56, OUT = 1.3, WALL = [1, 1, 1];
  for (const [a, b, da, db, noLow] of WIN) {
    const F = frame([a, b], [da, db]), bar = (s0, s1, y0, y1, o = -0.13) => slab(T, F, s0, s1, -0.17, o, y0, y1, WOOD, 0.5);
    // plain wall round the head, a recessed order of brick in the opening, and a thin moulding of the same brick on two small corbels
    const edge = (t) => { const c = -Math.cos(t * Math.PI), s = Math.sin(t * Math.PI), k = 1 / Math.max(Math.abs(c), s); return [c * k * OUT, UP + s * k * OUT]; };
    for (let i = 0; i < n; i++) { const [p, q, u, v] = [round(R, UP)(i / n), round(R, UP)((i + 1) / n), edge((i + 1) / n), edge(i / n)]; face(B, [F(p[0], 0.012, p[1]), F(q[0], 0.012, q[1]), F(u[0], 0.012, u[1]), F(v[0], 0.012, v[1])], WALL, 0.88); }
    ring(face, B, F, round(IN, UP), round(R + 0.01, UP), -0.06, -0.17, n, WALL, 0.88); ring(face, B, F, round(R, UP), round(R + 0.02, UP), 0.013, -0.06, n, WALL, 0.88);
    for (const k of [-1, 1]) { const x = (p, q) => [Math.min(k * p, k * q), Math.max(k * p, k * q)]; slab(B, F, ...x(R, OUT), 0, 0.012, UP - 0.72, UP, WALL, 0.88); slab(B, F, ...x(IN, R + 0.01), -0.17, -0.06, 7.86, UP, WALL, 0.88);
      slab(T, F, ...x(0.93, 1.03), 0, 0.085, UP - 0.02, UP, HOOD, 0.85); slab(T, F, ...x(0.9, 1.06), 0, 0.12, UP - 0.07, UP + 0.06, HOOD, 0.85); }
    ring(face, T, F, round(0.93, UP), round(1.03, UP), 0.085, 0, n, HOOD, 0.85);
    if (!l) { ring(face, T, F, round(IN - 0.045, UP), round(IN, UP), -0.12, -0.17, n, WOOD, 0.5); for (const s of [-0.18, 0.18]) bar(s - 0.011, s + 0.011, 7.86, UP + 0.5); bar(-IN, IN, 9.57, 9.62, -0.12); bar(-IN, IN, UP - 0.02, UP + 0.02); for (const k of [-1, 1]) bar(k > 0 ? IN - 0.045 : -IN, k > 0 ? IN : 0.045 - IN, 7.83, UP, -0.12); bar(-IN, IN, 7.83, 7.92, -0.12); }
    if (!noLow) { // brick closes the round head the model has down to a flat arch
      const w = 0.69, seg = flat(w, LOW, 0.24), top = (t) => [(t * 2 - 1) * w, 6.34]; for (let i = 0; i < 6; i++) { const [p, q, u, v] = [seg(i / 6), seg((i + 1) / 6), top((i + 1) / 6), top(i / 6)]; face(B, [F(p[0], 0.012, p[1]), F(q[0], 0.012, q[1]), F(u[0], 0.012, u[1]), F(v[0], 0.012, v[1])], [1, 1, 1], 0.88); }
      for (const [s0, s1, y0, y1] of [[-1.24, -w, 5.4, 6.98], [w, 1.24, 5.4, 6.98], [-w, w, 6.34, 6.98]]) face(B, [F(s0, 0.012, y0), F(s1, 0.012, y0), F(s1, 0.012, y1), F(s0, 0.012, y1)], [1, 1, 1], 0.88); // the wall where the lumps sat
      // the arch is half a metre deep and splays out to a level back; it rests on two stones at the jambs, upright inside, cut to the splay above
      ring(face, T, F, seg, flat(1.03, LOW + 0.34, 0.38), 0.02, -0.16, l ? 6 : 20, (i) => BRICK.map((v) => v * (l ? 1 : 0.88 + 0.24 * ((i * 0.618) % 1))), 0.88);
      for (const k of [-1, 1]) { const Q = [[0.655, LOW - 0.32], [1.04, LOW - 0.32], [1.04, LOW + 0.35], [0.69, LOW]].map(([x, y]) => F(k * x, 0.026, y)); face(T, k > 0 ? Q : Q.reverse(), PINK_D, 0.8); const U = [[0.655, LOW - 0.32, -0.02], [1.04, LOW - 0.32, -0.02], [1.04, LOW - 0.32, 0.026], [0.655, LOW - 0.32, 0.026]].map(([x, y, o]) => F(k * x, o, y)); face(T, k > 0 ? U : U.reverse(), PINK_D, 0.8); } /* the stones the arch springs from */ if (!l) { bar(-0.018, 0.018, 3.36, 5.85); bar(-R, R, 4.62, 4.7, -0.11); for (const k of [-1, 1]) bar(k > 0 ? 0.57 : -0.65, k > 0 ? 0.65 : -0.57, 3.33, LOW, -0.1); }
    }
    if (a !== 71.8) { // the basement window: in the brick, as the picture has it, an iron grille
      const X = (p, q, y0, y1) => face(B, [F(p, 0.012, y0), F(q, 0.012, y0), F(q, 0.012, y1), F(p, 0.012, y1)], WALL, 0.88), arc = flat(0.5, 1.60, 0.12), m = l ? 4 : 10; X(-0.84, 0.84, 1.95, 2.36); for (const k of [-1, 1]) { X(Math.min(k * 0.5, k * 0.84), Math.max(k * 0.5, k * 0.84), 0.60, 1.95); slab(B, F, Math.min(k * 0.5, k * 0.56), Math.max(k * 0.5, k * 0.56), -0.16, 0.012, 0.83, 1.95, WALL, 0.88); }
      for (let i = 0; i < m; i++) { const [p, q] = [arc(i / m), arc((i + 1) / m)]; face(B, [F(p[0], 0.012, p[1]), F(q[0], 0.012, q[1]), F(q[0], 0.012, 1.95), F(p[0], 0.012, 1.95)], WALL, 0.88); } ring(face, T, F, arc, flat(0.62, 1.78, 0.10), 0.026, -0.16, l ? 5 : 13, (i) => BRICK.map((v) => v * (l ? 1 : 0.9 + 0.2 * ((i * 0.618) % 1))), 0.88); slab(T, F, -0.62, 0.62, -0.05, 0.10, 0.70, 0.83, PINK, 0.78); // a flat arch of brick and a sill of stone
      if (!l) { for (let i = -3; i <= 3; i++) slab(T, F, i * 0.14 - 0.011, i * 0.14 + 0.011, 0.02, 0.045, 0.83, 1.9, IRON, 0.55); for (const y of [1.08, 1.6]) slab(T, F, -0.5, 0.5, 0.015, 0.05, y, y + 0.03, IRON, 0.55); }
    }
  }
  { const F = frame([71.8, 95.2], [-1, 0]); // the string course at the spring of the arches, between the windows of the middle bay, and the slim pilasters between them up to the cornice
    for (const [p, q] of [[-5.37, -4.02], [-2.68, -2.12], [-1.28, -0.67], [0.67, 1.28], [2.12, 2.68], [4.02, 5.3]]) slab(T, F, p, q, 0, 0.11, UP - 0.3, UP - 0.06, col, 0.72);
    for (const k of [-1, 1]) { const [p, q] = k > 0 ? [1.28, 2.12] : [-2.12, -1.28]; slab(B, F, p, q, 0, 0.2, 7.3, PIL, WALL, 0.88); slab(T, F, p - 0.02, q + 0.02, 0, 0.225, UP - 0.3, UP - 0.06, col, 0.72); slab(T, F, p - 0.03, q + 0.03, 0, 0.24, PIL - 0.55, PIL - 0.42, HOOD, 0.8); } }
}
