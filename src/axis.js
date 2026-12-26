// The axis of the God Quad: steps, great door, gable and Dome of the Main Building, the middle walk and the round garden with the Sacred Heart stand on one straight line,
// a = 0 in the frame of the hall. The baked quad has everything between the steps and the garden 0.40 m too far east (walk, beds, garden wall, statue), measured on its own vertices;
// the garden of the survey lies at 0.00. The aerial (NAIP 2022, public domain) shows the walk in the middle of steps and garden, within a pixel.
// axisShift says how far something of the bake moves east there (negative: west). All of it goes by this one function: meshes, statue, paving map, mask, beds and single plants.
const CS = Math.cos(0.0412241), SN = Math.sin(0.0412241), OFF = 0.40, HALF = 1.2; // half: of the walk in the bake
export const WALK = 1.35; // half the width of the middle walk, border to border: the mean of the survey's, which wandered between 1.03 and 1.78
const NONE = [0, 0], ramp = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
/** [east, south] in metres, in the frame of the hall */
export function axisMove(x, y) {
  const dx = x - 19.4, dy = y + 28.5, b = dx * SN - dy * CS; if (b < 24 || b > 118) return NONE; const a = dx * CS + dy * SN - OFF, s = Math.abs(a); if (s > 11) return NONE;
  const along = ramp(b, 24, 27) * (1 - ramp(b, 96, 99)), walk = along * (1 - ramp(s, 3.4, 7.5)), R = Math.hypot(a - 0.21, b - 106.77), round = 1 - ramp(R, 7.7, 9.4), rim = round * ramp(Math.hypot(a, b - 105.25), 2.2, 5); // the wall stands round 0.61, 106.77, survey and aerial have its middle at 0.00, 105.77; the statue inside only leaves its 0.40
  return [-OFF * Math.max(walk, round) - 0.21 * rim + Math.sign(a) * (WALK - HALF) * ramp(s, 0.6, 1.1) * walk * (1 - ramp(b, 90, 93)), -1.0 * rim]; // the beds keep their width and make room for the walk
}
export const axisShift = (x, y) => axisMove(x, y)[0];
/** Moves the vertices of one packed mesh (20 bytes each, positions u16 in m.lo, m.s); gives back the mesh as it is now */
export function align(m, v) {
  const u = new Uint16Array(v.buffer, v.byteOffset), q = m.s / 65535, n = m.n; let any = false; const d = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const [a, b] = axisMove(m.lo[0] + u[i * 10] * q, -(m.lo[2] + u[i * 10 + 2] * q)); if (a || b) { any = true; d[i * 2] = a * CS + b * SN; d[i * 2 + 1] = b * CS - a * SN; } } if (!any) return m;
  const r = { ...m, lo: [m.lo[0] - 1.2, m.lo[1], m.lo[2] - 1.2], s: m.s + 1.6 }, k = m.s / r.s, c = 65535 / r.s; for (let i = 0; i < n; i++) { u[i * 10] = Math.round(u[i * 10] * k + (d[i * 2] + 1.2) * c); u[i * 10 + 1] = Math.round(u[i * 10 + 1] * k); u[i * 10 + 2] = Math.round(u[i * 10 + 2] * k + (d[i * 2 + 1] + 1.2) * c); }
  return r;
}
