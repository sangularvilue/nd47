// LaFortune's windows. The baked model has their hoods as crumpled lumps; they are taken out (lafOut) and drawn as the picture has them (page looked at, nothing copied: tour.nd.edu lafortune-student-center, one picture of the west front):
// upstairs tall round-arched sashes of three lights under hoods of pinkish stone, which a course of the same stone joins in the middle bay; on the ground floor sashes under flat brick arches.
// Assumed: the same on the sides no picture shows. Places and sizes of the windows are the model's. Frame: a east, b south, y up.
const UP = 11.36, R = 0.65, LOW = 5.64, STONE = [0.47, 0.345, 0.275], WOOD = [0.082, 0.096, 0.086], BRICK = [0.47, 0.335, 0.19];
const WIN = [...[91.85, 95.2, 98.55].map((b) => [71.8, b, -1, 0, b === 95.2]), [72.4, 87.7, -1, 0], [72.4, 102.7, -1, 0], [76.35, 105.8, 0, 1], [76.35, 84.6, 0, -1], [80.3, 108.8, -1, 0], [80.3, 81.6, -1, 0],
  ...[82.9, 85.9, 88.9, 91.9, 94.9, 97.9].flatMap((a) => [[a, 111.8, 0, 1, a < 87], [a, 78.6, 0, -1, a < 87]])]; // a, b on the face of the wall, the way it looks, no window on the ground floor (door, bays)
const within = (y) => (y > 10.7 && y < 13.4 ? 1 : y > 5.2 && y < 7.1 ? 2 : y > 1.8 && y < 2.8 ? 3 : 0);

export function lafOut(P, c) {
  if (c !== 'plain' && c !== 'brick') return false; const z = within(P[0][2]); if (!z || within(P[1][2]) !== z || within(P[2][2]) !== z) return false;
  for (const [a, b, da, db] of WIN) { let on = true, far = false; for (const p of P) { const o = (p[0] - a) * da + (p[1] - b) * db, s = (p[0] - a) * db - (p[1] - b) * da; if (o < -0.01 || o > 0.6 || Math.abs(s) > 1.3) { on = false; break; } if (o > 0.03 || c === 'plain') far = true; } if (on && far) return true; }
  return false;
}
// a flat ring between two arches, its rim and its soffit: f0, f1 give the inner and outer line at t = 0..1
function ring(face, M, F, f0, f1, o, back, n, col, r = 0.72) {
  for (let i = 0; i < n; i++) { const [p, q, u, v] = [f0(i / n), f0((i + 1) / n), f1((i + 1) / n), f1(i / n)]; face(M, [F(p[0], o, p[1]), F(q[0], o, q[1]), F(u[0], o, u[1]), F(v[0], o, v[1])], col, r);
    face(M, [F(v[0], o, v[1]), F(u[0], o, u[1]), F(u[0], 0, u[1]), F(v[0], 0, v[1])], col, r); face(M, [F(q[0], o, q[1]), F(p[0], o, p[1]), F(p[0], back, p[1]), F(q[0], back, q[1])], col, r); }
}
const round = (r, y) => (t) => [-Math.cos(t * Math.PI) * r, y + Math.sin(t * Math.PI) * r], flat = (w, y, h) => (t) => [(t * 2 - 1) * w, y + h * (1 - (t * 2 - 1) ** 2)];

export function lafWindows(l, B, T, { frame, slab, face }) {
  if (l > 1) return; const n = l ? 8 : 16, col = STONE;
  for (const [a, b, da, db, noLow] of WIN) {
    const F = frame([a, b], [da, db]), bar = (s0, s1, y0, y1, o = -0.13) => slab(T, F, s0, s1, -0.17, o, y0, y1, WOOD, 0.5);
    ring(face, T, F, round(R - 0.02, UP), round(1.02, UP), 0.1, -0.16, n, col); ring(face, T, F, round(1.02, UP), round(1.13, UP), 0.17, 0.08, n, col); if (!l) ring(face, T, F, round(R - 0.1, UP), round(R - 0.02, UP), -0.1, -0.17, n, WOOD, 0.5);
    for (const k of [-1, 1]) slab(T, F, Math.min(k * 0.63, k * 1.17), Math.max(k * 0.63, k * 1.17), -0.12, 0.18, UP - 0.2, UP, col, 0.72);
    if (!l) { for (const s of [-0.21, 0.21]) bar(s - 0.018, s + 0.018, 7.86, UP + 0.55); bar(-R, R, 9.55, 9.63, -0.11); bar(-R, R, UP - 0.03, UP + 0.03); for (const k of [-1, 1]) bar(k > 0 ? 0.57 : -0.65, k > 0 ? 0.65 : -0.57, 7.83, UP, -0.1); bar(-R, R, 7.83, 7.95, -0.1); }
    if (!noLow) { // brick closes the round head the model has down to a flat arch
      const w = 0.69, seg = flat(w, LOW, 0.24), top = (t) => [(t * 2 - 1) * w, 6.34]; for (let i = 0; i < 6; i++) { const [p, q, u, v] = [seg(i / 6), seg((i + 1) / 6), top((i + 1) / 6), top(i / 6)]; face(B, [F(p[0], 0.012, p[1]), F(q[0], 0.012, q[1]), F(u[0], 0.012, u[1]), F(v[0], 0.012, v[1])], [1, 1, 1], 0.88); }
      for (const [s0, s1, y0, y1] of [[-1.24, -w, 5.4, 6.98], [w, 1.24, 5.4, 6.98], [-w, w, 6.34, 6.98]]) face(B, [F(s0, 0.012, y0), F(s1, 0.012, y0), F(s1, 0.012, y1), F(s0, 0.012, y1)], [1, 1, 1], 0.88); // the wall where the lumps sat
      ring(face, T, F, seg, flat(0.86, LOW + 0.3, 0.3), 0.035, -0.16, l ? 6 : 10, BRICK, 0.88); if (!l) { bar(-0.018, 0.018, 3.36, 5.85); bar(-R, R, 4.62, 4.7, -0.11); for (const k of [-1, 1]) bar(k > 0 ? 0.57 : -0.65, k > 0 ? 0.65 : -0.57, 3.33, LOW, -0.1); }
    }
    slab(T, F, -0.68, 0.68, 0, 0.05, 1.94, 2.16, col, 0.72);
  }
  { const F = frame([71.8, 95.2], [-1, 0]); for (const [p, q] of [[-5.37, -4.5], [-2.2, -1.94], [-1.3, -1.17], [1.17, 1.42], [2.08, 2.2], [4.5, 5.3]]) slab(T, F, p, q, 0, 0.09, UP - 0.2, UP, col, 0.72); } // the course that joins the three hoods, between the pilasters
}
