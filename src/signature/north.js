// Halls of the north side, brought closer to how they look: colours, doors, chimneys, dormers, porches. Read by eye on residentiallife.nd.edu (hall pages) and tour.nd.edu; places and heights from the
// lidar of 2017 and OpenStreetMap. The baked halls (Sorin, LaFortune, St Edward's) are changed while each level of detail is unpacked; called from extras/doors/halls.js as EDIT and ADD there.
// Assumed: the panels of the doors; the windows of LaFortune's two side bays; what St Edward's porches look like inside.
// Frame of the hero models: a east, b south, y up over 223 m.
import { brickTint } from '../halls.js';
import { setEdward } from './sted.js';
import { edit, face as face0 } from '../extras/doors/masses.js';
import { lafOut, lafWindows } from './lafortune.js';
const root = (c) => c.map((x) => Math.sqrt(x / 4)), enc = (c) => root(c).map((x) => Math.round(x * 255)); // linear albedo to the numbers of the bake
const face = (M, P, c, r = 0.6, k = null) => face0(M, P, root(c), r, k), wall = (M, p, q, y0, y1, c, r = 0.88) => face(M, [[...p, y0], [...q, y0], [...q, y1], [...p, y1]], c, r);
const OAK = [0.30, 0.135, 0.05], OAK_D = [0.20, 0.085, 0.03], BROWN = [0.075, 0.05, 0.036], PANE = [0.018, 0.022, 0.026], FRAME = [0.155, 0.166, 0.186];
const ASH = [0.41, 0.345, 0.245], CREAM = [0.44, 0.365, 0.25], BUFF = [0.46, 0.41, 0.32], WHITE = [1, 1, 1], SLATE = [0.80, 0.856, 1.0], SHADE = [0.05, 0.045, 0.04];

// painted parts by the colour they have in the bake
const PAINT = {
  Sorin3: [[[114, 118, 128], [0.70, 0.80, 0.98]], [[50, 52, 55], [0.05, 0.043, 0.036]], [[71, 70, 67], BUFF], [[70, 62, 51], [0.42, 0.365, 0.28]], [[24, 14, 9], OAK]],
  LaFortune6: [[[75, 66, 54], [0.56, 0.46, 0.30], BROWN], [[91, 75, 71], [0.46, 0.35, 0.27]], [[24, 14, 9], OAK], [[35, 20, 13], OAK_D]],
  ZahmCavanaugh11: [[[105, 106, 121], [0.98, 0.86, 0.69]], [[64, 36, 19], [0.115, 0.05, 0.022]], [[77, 48, 29], [0.13, 0.056, 0.02]]],
  StEdwards10: [[[10, 9, 8], [0.07, 0.048, 0.036]], [[24, 14, 9], OAK], [[128, 133, 146], [0.66, 0.56, 0.58]]],
};
function repaint(hall, m, v) {
  if (!/^(plain|slate|brickH)/.test(m.c)) return; const L = PAINT[hall].map(([k, c, d]) => [k, enc(c), enc(d || c)]), n = new Int8Array(v.buffer, v.byteOffset); // a second colour goes on what looks up or down: the soffits and edges of a cornice
  for (let o = 16; o < v.length; o += 20) for (const [k, c, d] of L) if (v[o] === k[0] && v[o + 1] === k[1] && v[o + 2] === k[2]) { v.set(Math.abs(n[o - 7]) > 80 ? d : c, o); break; }
}

// A frame on a wall: s along it (to the right as seen from outside), o out of it. at = [a, b] of s = 0, dir = the way the wall looks
const frame = (at, dir) => (s, o, y) => [at[0] + dir[1] * s + dir[0] * o, at[1] - dir[0] * s + dir[1] * o, y];
function slab(M, F, s0, s1, o0, o1, y0, y1, col, r = 0.6) { // a box in that frame, without its back
  const q = (...P) => face(M, P.map((p) => F(...p)), col, r);
  q([s0, o1, y0], [s1, o1, y0], [s1, o1, y1], [s0, o1, y1]); q([s0, o0, y0], [s0, o1, y0], [s0, o1, y1], [s0, o0, y1]); q([s1, o1, y0], [s1, o0, y0], [s1, o0, y1], [s1, o1, y1]);
  q([s0, o1, y1], [s1, o1, y1], [s1, o0, y1], [s0, o0, y1]); q([s0, o0, y0], [s1, o0, y0], [s1, o1, y0], [s0, o1, y0]);
}
const box = (M, a0, a1, b0, b1, y0, y1, c, r) => { const F = (s, o, y) => [s, o, y]; slab(M, F, a0, a1, b0, b1, y0, y1, c, r); face(M, [[a1, b0, y0], [a0, b0, y0], [a0, b0, y1], [a1, b0, y1]], c, r); };
function sash(M, F, s0, s1, y0, y1, n, lod, o = 0) { // dark panes in a frame, n lights wide, on the face at o
  slab(M, F, s0, s1, o, o + 0.012, y0, y1, PANE, 0.12); const t = 0.05, bar = (a, b, c, d) => slab(M, F, a, b, o, o + 0.04, c, d, FRAME, 0.5); if (lod > 1) return;
  bar(s0, s0 + t, y0, y1); bar(s1 - t, s1, y0, y1); bar(s0, s1, y1 - t, y1); bar(s0, s1, y0, y0 + t); bar(s0, s1, (y0 + y1) / 2 - 0.02, (y0 + y1) / 2 + 0.02); for (let i = 1; i < n; i++) { const s = s0 + (s1 - s0) * i / n; bar(s - 0.018, s + 0.018, y0, y1); }
}
function doors(M, F, w, y0, y1, o, lod) { // two leaves of three panels, w wide in all
  for (const k of [-1, 1]) { const c = k * w / 4, h = w / 4; if (lod > 1) continue;
    for (const [p, q] of [[0.06, 0.32], [0.36, 0.62], [0.66, 0.95]]) { const a = y0 + (y1 - y0) * p, b = y0 + (y1 - y0) * q; slab(M, F, c - h + 0.13, c + h - 0.13, o, o + 0.025, a, b, OAK_D, 0.45); slab(M, F, c - h + 0.2, c + h - 0.2, o, o + 0.045, a + 0.07, b - 0.07, OAK, 0.45); }
    slab(M, F, k * 0.1 - 0.015, k * 0.1 + 0.015, o, o + 0.08, y0 + (y1 - y0) * 0.36, y0 + (y1 - y0) * 0.5, [0.5, 0.4, 0.2], 0.3); }
  if (lod < 2) slab(M, F, -0.012, 0.012, o, o + 0.03, y0, y1, SHADE);
}
// pulls, locks, hinges, kick plates, a metal sill and a mat for a pair of leaves w wide in all, their face at o: assumed, no page shows them close by
function fittings(M, F, w, y0, y1, o, plate = true, mat = true) {
  const BR = [0.30, 0.205, 0.085], KP = [0.21, 0.15, 0.07], MAT = [0.042, 0.04, 0.038];
  for (const k of [-1, 1]) { const s = (a, b, d, y, z, c, r) => slab(M, F, Math.min(k * a, k * b), Math.max(k * a, k * b), o, o + d, y, z, c, r), h = w / 2;
    s(0.07, 0.13, 0.012, y0 + 0.88, y0 + 1.3, BR, 0.35); s(0.089, 0.111, 0.08, y0 + 0.92, y0 + 1.26, BR, 0.3); s(0.088, 0.112, 0.02, y0 + 1.27, y0 + 1.295, SHADE, 0.6); if (plate) s(0.05, h - 0.05, 0.014, y0 + 0.03, y0 + 0.24, KP, 0.4); for (const y of [y0 + 0.28, (y0 + y1) / 2, y1 - 0.26]) s(h - 0.03, h - 0.004, 0.024, y - 0.06, y + 0.06, BR, 0.4); }
  slab(M, F, -w / 2, w / 2, o, o + 0.11, y0, y0 + 0.018, [0.46, 0.455, 0.44], 0.35); if (!mat) return; slab(M, F, -w / 2 + 0.15, w / 2 - 0.15, o + 0.16, o + 0.9, y0, y0 + 0.016, MAT, 0.9); for (let i = 0; i < 13; i++) slab(M, F, -w / 2 + 0.2, w / 2 - 0.2, o + 0.18 + i * 0.055, o + 0.2 + i * 0.055, y0 + 0.012, y0 + 0.02, [0.075, 0.071, 0.066], 0.8);
}
// --- Walsh: the three pairs of leaves of the baked model have neither handle nor hinge [middle b, width]
function* walsh(l, Mesh) {
  if (l) return; const T = new Mesh(); for (const [b, w] of [[211.5, 1.9], [188.5, 2], [165, 1.9]]) { const F = frame([-89.45, b], [1, 0]); fittings(T, F, w, 1.66, 4.56, 0.004, false);
    for (const k of [-1, 1]) for (const [p, q] of [[1.86, 2.85]]) { const c = k * w / 4, h = 0.33; for (const [a, d, y, z] of [[-h, -h + 0.03, p, q], [h - 0.03, h, p, q], [-h, h, p, p + 0.03], [-h, h, q - 0.03, q]]) slab(T, F, c + a, c + d, 0, 0.02, y, z, [0.055, 0.028, 0.03], 0.5); } }
  yield ['plain', T.build()];
}
function chimney(B, T, a0, a1, b0, b1, y0, y1) { // corbelled head under a stone cap
  box(B, a0, a1, b0, b1, y0, y1 - 0.9, WHITE, 0.88); for (const [d, h, k] of [[0.08, 0.9, 0.68], [0.16, 0.68, 0.3]]) box(B, a0 - d, a1 + d, b0 - d, b1 + d, y1 - h, y1 - k, WHITE, 0.88);
  box(B, a0 - 0.04, a1 + 0.04, b0 - 0.04, b1 + 0.04, y1 - 0.3, y1 - 0.14, WHITE, 0.88); box(T, a0 - 0.12, a1 + 0.12, b0 - 0.12, b1 + 0.12, y1 - 0.14, y1, BUFF, 0.7);
}

// --- Sorin's towers: smooth cones of slate that swell a little, a brown moulding under them, a brown cap of lead under the finial (by eye: residentiallife.nd.edu, sorin-college). Places and height: the baked model
const TOWERS = [[-78.44, 84.45], [-78.44, 121.65], [-102.34, 84.35], [-102.34, 121.55]], SWELL = [[2.7, 15.55], [2.62, 15.9], [2.36, 16.95], [1.97, 18.3], [1.5, 19.45], [1.0, 20.4], [0.5, 21.25]], MOULD = [[2.52, 15.26], [2.62, 15.34], [2.76, 15.42], [2.78, 15.56], [2.66, 15.6]], LEAD = [[0.55, 21.2], [0.55, 21.3], [0.36, 21.55], [0.24, 21.95], [0.2, 22.15]];
function cones(B, R, T, l) {
  const n = l < 2 ? 40 : l < 3 ? 24 : 12, k = [0.41667, 0.41667]; for (const [a, b] of TOWERS) { const at = (i, [r, y]) => [a + Math.cos(i / n * 2 * Math.PI) * r, b + Math.sin(i / n * 2 * Math.PI) * r, y];
    const ring = (M, L, c, rough, uv) => { for (let j = 0; j + 1 < L.length; j++) for (let i = 0; i < n; i++) face(M, [at(i + 1, L[j]), at(i, L[j]), at(i, L[j + 1]), at(i + 1, L[j + 1])], c, rough, uv); };
    ring(R, SWELL, [0.70, 0.80, 0.98], 0.6, k); if (l < 3) { ring(T, MOULD, BROWN, 0.55); ring(T, LEAD, BROWN, 0.5); }
    if (l < 2) for (let j = 0; j < 26; j++) { const w = j / 26 * 2 * Math.PI, c = Math.cos(w), s = Math.sin(w), q = (r, t, y) => [a + c * r - s * t, b + s * r + c * t, y], i = 2.44, o = 2.63, h = -0.12, y = 14.42, z = 14.62, e = 15.3; // brick corbels under the moulding
      face(B, [q(o, -h, z), q(o, h, z), q(o, h, e), q(o, -h, e)], WHITE, 0.88); face(B, [q(i, -h, y), q(i, h, y), q(o, h, z), q(o, -h, z)], WHITE, 0.88); face(B, [q(i, -h, y), q(o, -h, z), q(o, -h, e), q(i, -h, e)], WHITE, 0.88); face(B, [q(o, h, z), q(i, h, y), q(i, h, e), q(o, h, e)], WHITE, 0.88); } }
}
// --- Sorin: the two gabled dormers of the north and south fronts and the great chimney in the court (all in the lidar), an oak door under the porch
function* sorin(l, Mesh) {
  const B = new Mesh(), T = new Mesh(), R = new Mesh(), h = 2.6, y0 = 13.9, ey = 15.42, top = 17.72;
  for (const [at, dir] of [[[-90.5, 82.8], [0, -1]], [[-90, 121.6], [0, 1]]]) { // as the dormers of the front: brick gable, three small windows
    const F = frame(at, dir), back = (y) => -0.5 - (y - 14.2) / 0.83 + 1.0, q = (M, P, c, r, k) => face(M, P.map((p) => F(...p)), c, r, k), o = 0.03;
    q(B, [[-h, o, y0], [h, o, y0], [h, o, ey], [-h, o, ey]], WHITE, 0.88); q(B, [[-h, o, ey], [h, o, ey], [0, o, top], [0, o, top]], WHITE, 0.88);
    for (const s of [-1, 1]) { const e = s * (h + 0.32), u = top + 0.28, d = ey, S = [[e, 0.3, d], [0, 0.3, u], [0, back(u) - 0.3, u], [e, back(d) - 0.3, d]], C = [[s * h, o, y0], [s * h, back(y0), y0], [s * h, back(ey), ey], [s * h, o, ey]];
      q(R, s < 0 ? S : S.reverse(), SLATE, 0.6, [0.41667, 0.41667]); q(R, s > 0 ? C : C.reverse(), SLATE, 0.6, [0.41667, 0.41667]);
      // the dark raking board, its underside and its edge
      const V = [[e, 0.34, d - 0.36], [0, 0.34, u - 0.42], [0, 0.34, u + 0.03], [e, 0.34, d + 0.03]]; q(T, s < 0 ? V : V.reverse(), BROWN, 0.55); const U = [[e, 0, d - 0.36], [0, 0, u - 0.42], [0, 0.34, u - 0.42], [e, 0.34, d - 0.36]]; q(T, s < 0 ? U : U.reverse(), BROWN, 0.55); const E = [[e, 0.34, d - 0.36], [e, back(d), d - 0.1], [e, back(d), d + 0.03], [e, 0.34, d + 0.03]]; q(T, s > 0 ? E : E.reverse(), BROWN, 0.55); }
    if (l < 3) for (const s of [-1.25, 0, 1.25]) { sash(T, F, s - 0.43, s + 0.43, 14.47, 15.22, 2, l, o); if (l < 2) { slab(T, F, s - 0.52, s + 0.52, o, o + 0.1, 14.33, 14.47, BUFF, 0.7); slab(T, F, s - 0.56, s + 0.56, o, o + 0.05, 15.22, 15.5, BUFF, 0.7); } }
  }
  yield; cones(B, R, T, l); chimney(B, T, -99.1, -96.9, 109.7, 111.5, 0, 23.6);
  if (l < 2) doors(T, frame([-75.23, 103], [1, 0]), 1.9, 1.07, 3.67, 0.004, l);
  yield ['brick', B.build()]; yield ['slate2', R.build()]; yield ['plain', T.build()];
}

// --- LaFortune: a panelled door in the portico; the half-hexagon bays of two storeys on its north and south sides, which the lidar shows
function* laFortune(l, Mesh) {
  const B = new Mesh(), T = new Mesh();
  for (const [b, k] of [[78.6, -1], [112.05, 1]]) {
    const P = [[82.4, b], [83.7, b + k * 2.9], [86.4, b + k * 2.9], [87.7, b]]; if (k > 0) P.reverse(); P.reverse(); const top = 7.05;
    for (let i = 0; i < 3; i++) {
      const p = P[i], q = P[i + 1], n = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / n, (q[1] - p[1]) / n], F = frame([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], [-d[1], d[0]]), h = n / 2;
      wall(B, p, q, 0.2, top - 0.5, WHITE); slab(T, F, -h - 0.22, h + 0.22, 0, 0.32, top - 0.22, top, BROWN); slab(T, F, -h - 0.06, h + 0.06, 0, 0.1, top - 0.6, top - 0.22, BROWN); if (l > 2) continue;
      if (l > 1) slab(T, F, -h, h, 0, 0.07, 0.2, 1.3, ASH, 0.7); else { // the plinth: three courses of dressed stone with open joints under a sloped cap
        slab(T, F, -h, h, 0, 0.055, -0.4, 1.2, ASH.map((v) => v * 0.6), 0.8); for (let c = 0; c < 3; c++) { const nb = 3, y = -0.4 + c * 0.535; for (let j = 0; j <= nb; j++) { const w = 2 * h / nb, x0 = Math.max(-h - 0.07, -h + (j - (c % 2 ? 0.5 : 0)) * w), x1 = Math.min(h + 0.07, -h + (j + (c % 2 ? 0.5 : 1)) * w); if (x1 - x0 > 0.1) slab(T, F, x0 + 0.006, x1 - 0.006, 0, 0.075, y + 0.006, y + 0.529, ASH.map((v) => v * (0.93 + 0.14 * ((i * 0.37 + c * 0.618 + j * 0.271) % 1))), 0.72); } }
        slab(T, F, -h - 0.1, h + 0.1, 0, 0.12, 1.2, 1.32, CREAM, 0.7); } if (l < 2) slab(T, F, -h, h, 0, 0.06, 3.85, 4.02, CREAM, 0.7);
      for (const y of [1.75, 4.35]) { sash(T, F, -0.5, 0.5, y, y + 1.8, 2, l, 0.01); if (l < 2) { slab(T, F, -0.6, 0.6, 0, 0.1, y - 0.14, y, CREAM, 0.7); slab(T, F, -0.64, 0.64, 0, 0.07, y + 1.8, y + 2.05, CREAM, 0.7); } }
    }
    const [p, q, r, s] = P; face(T, [[...p, top], [...q, top], [...r, top], [...s, top]], [0.17, 0.17, 0.175], 0.8);
  }
  lafWindows(l, B, T, { frame, slab, face });
  for (const b of [90.5, 100.5]) { box(B, 73.5, 74.5, b - 0.36, b + 0.36, 18, 19.5, WHITE, 0.88); box(B, 73.42, 74.58, b - 0.44, b + 0.44, 19.12, 19.4, WHITE, 0.88); box(T, 73.4, 74.6, b - 0.46, b + 0.46, 19.4, 19.52, CREAM, 0.7); }
  if (l < 2) { const F = frame([72.1, 95.2], [-1, 0]); doors(T, F, 2.0, 1.93, 4.55, 0.004, l); if (!l) fittings(T, F, 2.0, 1.93, 4.55, 0.006, false, false); if (l < 2) for (const [p, q] of [[89.38, 93.94], [96.46, 101.02]]) box(T, 71.73, 71.81, p, q, 2.99, 3.17, CREAM, 0.7); /* the sill course, which the bake ran across the door */ sash(T, F, -0.95, 0.95, 4.72, 5.78, 4, l, 0.004); slab(T, F, -1, 1, 0, 0.06, 4.55, 4.72, OAK_D, 0.45); }
  if (l < 3) { // the door OpenStreetMap has in the corner to the south, beside the tall window there; its look is assumed: one oak leaf in a plain cream frame, a stone step
    const F = frame([103.41, 112.52], [-1, 0]); for (const k of [-1, 1]) slab(T, F, k * 0.61 - 0.11, k * 0.61 + 0.11, 0, 0.12, 0.3, 2.62, CREAM, 0.7); slab(T, F, -0.8, 0.8, 0, 0.16, 2.62, 2.86, CREAM, 0.7); slab(T, F, -0.5, 0.5, 0, 0.05, 0.45, 2.62, OAK, 0.45); slab(T, F, -1.1, 1.1, 0, 1.2, 0.1, 0.45, BUFF, 0.75);
    if (l < 2) { for (const [y0, y1] of [[0.62, 1.2], [1.32, 1.62]]) slab(T, F, -0.36, 0.36, 0.05, 0.07, y0, y1, OAK_D, 0.45); slab(T, F, -0.34, 0.34, 0.05, 0.065, 1.75, 2.45, PANE, 0.12); slab(T, F, 0.36, 0.41, 0.05, 0.12, 1.35, 1.6, [0.5, 0.4, 0.2], 0.3); }
  }
  yield ['brick', B.build()]; yield ['plain', T.build()];
}

// --- St Edward's: the two porches of the south front are open arcades three metres deep, under a brick parapet, not closed boxes
const PORCH = [0, 14.79].map((d, i) => ({ a: 64.33 + d, back: -56.2 - i * 0.29, front: -53.2 - i * 0.29 }));
const inPorch = (P) => PORCH.some(({ a, back }) => { const h = (p) => Math.abs(p[0] - a);
  if (!P.every((p) => h(p) < 2.85 && p[1] > back - 0.2 && p[2] < 6)) return false;
  return P.some((p) => p[1] > back + 0.25) || P.every((p) => h(p) > 2.0 && p[2] < 5.7 && p[2] > 5.2) || P.every((p) => h(p) > 2.35) || P.every((p) => p[2] > 5.2) || (P.every((p) => p[2] > 1.8 && p[2] < 2.06) && Math.max(...P.map((p) => p[0])) - Math.min(...P.map((p) => p[0])) > 3); }); // the last: a course of stone that ran on across the door
function arcade(B, F, h, o0, o1, w, y0, spring, top, l, bays = 1) { // a wall from -h to h at o1, o1 - o0 thick, with round openings w wide
  const n = l > 1 ? 4 : l ? 8 : 12, r = w / 2, q = (M, P, c, e = 0.88) => face(M, P.map((p) => F(...p)), c, e), L = 2 * h / bays;
  for (let k = 0; k < bays; k++) {
    const c = -h + L * (k + 0.5), arc = Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * i / n; return [c - Math.cos(a) * r, spring + Math.sin(a) * r]; });
    for (const s of [-1, 1]) { const x0 = s < 0 ? c - L / 2 : c + r, x1 = s < 0 ? c - r : c + L / 2; q(B, [[x0, o1, y0], [x1, o1, y0], [x1, o1, spring], [x0, o1, spring]], WHITE); q(B, [[x1, o0, y0], [x0, o0, y0], [x0, o0, spring], [x1, o0, spring]], WHITE);
      const x = c + s * r, J = [[x, o1, y0], [x, o0, y0], [x, o0, spring], [x, o1, spring]]; q(B, s < 0 ? J : J.reverse(), WHITE); }
    for (let i = 0; i < n; i++) { const [x0, a] = arc[i], [x1, b] = arc[i + 1], u0 = i ? x0 : c - L / 2, u1 = i < n - 1 ? x1 : c + L / 2;
      for (const [o, f] of [[o1, 0], [o0, 1]]) { const P = [[x0, o, a], [x1, o, b], [u1, o, top], [u0, o, top]]; q(B, f ? P.reverse() : P, WHITE); if (i === 0 || i === n - 1) { const e = i ? c + L / 2 : c - L / 2, Q = i ? [[x1, o, b], [e, o, b], [e, o, top], [e, o, top]] : [[e, o, a], [x0, o, a], [e, o, top], [e, o, top]]; q(B, f ? Q.reverse() : Q, WHITE); } }
      q(B, [[x1, o1, b], [x0, o1, a], [x0, o0, a], [x1, o0, b]], WHITE);
      if (l < 2) { const g = 0.34, R = ([x, y]) => [c + (x - c) * (r + g) / r, spring + (y - spring) * (r + g) / r], [p0, p1] = [R(arc[i]), R(arc[i + 1])], e = o1 + 0.03; q(B, [[x0, e, a], [x1, e, b], [p1[0], e, p1[1]], [p0[0], e, p0[1]]], WHITE); q(B, [[p0[0], e, p0[1]], [p1[0], e, p1[1]], [p1[0], o1, p1[1]], [p0[0], o1, p0[1]]], WHITE); } // a raised ring of brick
    }
  }
}
const BUFF_E = [0.33, 0.275, 0.205];
function* stEdwards(l, Mesh) {
  const B = new Mesh(), T = new Mesh(), g = 1.44, y1 = 4.36;
  for (const { a, back, front } of PORCH) {
    const h = 2.5, d = front - back, F = frame([a, front], [0, 1]);
    arcade(B, F, h, -0.42, 0, 2.0, g, 3.05, y1, l);
    for (const s of [-1, 1]) arcade(B, frame([a + s * h, (front + back) / 2], [s, 0]), d / 2, -0.42, 0, 1.7, g, 3.2, y1, l);
    box(T, a - h - 0.09, a + h + 0.09, back, front + 0.09, y1, y1 + 0.24, BUFF_E, 0.75); box(B, a - h, a + h, back, front, y1 + 0.24, 5.34, WHITE, 0.88); box(T, a - h - 0.07, a + h + 0.07, back, front + 0.07, 5.34, 5.5, BUFF_E, 0.75); // stone band, brick parapet, coping: 5.4 in the lidar
    if (l < 3) slab(T, F, -0.95, 0.95, 0, 0.04, y1 + 0.3, 5.28, BUFF_E, 0.75); // the stone panel, left blank
    box(T, a - h, a + h, back, front, 0.6, g, BUFF_E, 0.75); box(T, a - 1.7, a + 1.7, front, front + 0.35, 0.6, g - 0.16, BUFF_E, 0.75); box(T, a - 1.85, a + 1.85, front, front + 0.7, 0.5, g - 0.32, BUFF_E, 0.75);
    if (l < 2) { const q = [a, back - 0.31, 1.9]; setEdward(q); const D = frame(q, [0, 1]); doors(T, D, 2.0, g, 3.3, 0.004, l); }
    yield;
  }
  if (l > 0) { const R = new Mesh(); stripes(R); yield ['slate2', R.build()]; }
  yield ['brick', B.build()]; yield ['plain', T.build()];
}

// --- Zahm: where a wing runs into another roof the bake ends it with a gable and coping that stand through that roof, dormers caught between them.
// Here the wing's two slopes run on to a valley. ax: axis of the wing; jn: where it ended; ridge: its middle and height; to: where the ridge meets the other roof; foot: half width and height of the valley at jn; plane: height of the other roof at jn and its rise a metre
const JUNCTIONS = [
  { ax: 0, jn: 139, mid: -63, y: 16.12, to: 145, yt: 16.12, foot: 6, yf: 12.07 },
];
function inJunction(P) {
  for (const { ax, jn, mid, y, to, yt, foot, yf, half = foot + 1.1 } of JUNCTIONS) {
    let end = true, over = true, high = false; const d = Math.sign(to - jn), rise = (yt - yf) / Math.abs(to - jn);
    for (const p of P) { const s = (p[ax] - jn) * d, t = Math.abs(p[1 - ax] - mid); if (p[2] < 11.05 || t > half) { end = over = false; break; } if (Math.abs(s) > 0.6) end = false; if (s < -1.2 || s > 4.8 || p[2] > y + 0.6) over = false; if (p[2] > yf + rise * s + 0.14) high = true; }
    if (end && P.some((p) => Math.abs(p[ax] - jn) < 0.4 && p[2] > y - (y - yf) / foot * Math.abs(p[1 - ax] - mid) + 0.1)) return true; // coping, finial and gable over the wing's own roof
    if (over && high && P.every((p) => (p[ax] - jn) * d > 0.02)) return true; // dormers of the other roof under the wing's
  }
  return false;
}
// The string courses across the gables ran on past the coping into the air: [b, middle, half length under the coping].
const COURSES = [[-43, 146, 3.8], [-88, 146, 3.8]];
// Cavanaugh stands in the same model; it is drawn from measured boxes now (easthalls.js), this side of b = -40 of the model is left out. A point of the world:
export const cavanaughAt = (t) => hero(t[0], -t[2])[1] > -40;
function moveZ(p, n, c) {
  if (c === 'lime' && p[2] > 13.65 && p[2] < 14.15) for (const [b, m, h] of COURSES) { const t = p[0] - m; if (Math.abs(p[1] - b) < 0.3 && Math.abs(t) > h + 1.4 && Math.abs(t) < 6.6) { p[0] = m + Math.sign(t) * h; return true; } }
  return false;
}
function valleys(M) {
  const q = (A, B, C) => { const e = [B[0] - A[0], B[1] - A[1]], f = [C[0] - A[0], C[1] - A[1]]; face(M, e[1] * f[0] - e[0] * f[1] > 0 ? [A, B, C, C] : [A, C, B, B], [0.319, 0.337, 0.384], 0.85, [0.41667, 0.41667]); };
  for (const { ax, jn, mid, y, to, yt, foot, yf } of JUNCTIONS) { const at = (s, t, h) => (ax ? [t, s, h] : [s, t, h]), d = Math.sign(to - jn); for (const e of [-1, 1]) { q(at(jn - 0.3 * d, mid, y + 0.02), at(to, mid, yt + 0.02), at(jn, mid + e * foot, yf + 0.02)); q(at(jn - 0.3 * d, mid, y + 0.02), at(jn, mid + e * foot, yf + 0.02), at(jn - 0.3 * d, mid + e * foot, yf + 0.02)); } }
}

// --- Zahm: plank doors with iron straps, a small light in the leaf, in the two arched doorways of the south front [middle, b, foot, head]
function* zahm(l, Mesh) {
  { const R = new Mesh(); valleys(R); yield ['slate2', R.build()]; } if (l > 1) return; const T = new Mesh(), IRON = [0.03, 0.028, 0.026];
  for (const [a, b, y0, y1] of [[103.35, -56.81, 0.7, 3.6], [136.7, -56.66, 0.85, 3.45]]) {
    const F = frame([a, b], [0, 1]), n = 7, w = 1.46 / n; for (let i = 0; i < n; i++) slab(T, F, -0.73 + w * i + 0.008, -0.73 + w * (i + 1) - 0.008, 0, 0.022, y0 + 0.03, y1, i % 3 === 1 ? [0.23, 0.10, 0.038] : i % 3 ? [0.27, 0.12, 0.045] : [0.25, 0.112, 0.042], 0.5);
    for (const h of [0.35, 1.25, 2.05]) { slab(T, F, -0.7, 0.42, 0.02, 0.034, y0 + h, y0 + h + 0.07, IRON, 0.45); slab(T, F, 0.38, 0.47, 0.02, 0.034, y0 + h - 0.03, y0 + h + 0.1, IRON, 0.45); }
    slab(T, F, -0.2, 0.2, 0.02, 0.05, y0 + 1.44, y0 + 1.96, OAK_D, 0.45); slab(T, F, -0.15, 0.15, 0.02, 0.055, y0 + 1.49, y0 + 1.91, PANE, 0.12); slab(T, F, -0.01, 0.01, 0.05, 0.062, y0 + 1.49, y0 + 1.91, IRON); slab(T, F, -0.15, 0.15, 0.05, 0.062, y0 + 1.69, y0 + 1.71, IRON);
    slab(T, F, 0.55, 0.61, 0.02, 0.09, y0 + 0.95, y0 + 1.22, [0.42, 0.33, 0.17], 0.35); slab(T, F, -0.72, 0.72, 0, 0.03, y0 + 0.02, y0 + 0.22, [0.3, 0.24, 0.13], 0.4); yield;
  }
  { const B = new Mesh(); face(B, [[153.004, -84.0, 1.4], [153.004, -86.6, 1.4], [153.004, -86.6, 4.2], [153.004, -84.0, 4.2]], WHITE, 0.88, [0.953, 0.953]); yield ['brickH', B.build()]; } // the pair of windows that gives way to the door of the east side, see northDoors()
  yield ['plain', T.build()];
}
// --- St Edward's: two bands of darker slate round the mansard. Eaves at 15.19, top at 19.59 with the slope 1.75 m back: [a0, a1, b0, b1] of the eaves
const MANSARD = [[61.65, 93.35, -69.35, -57.15], [49.15, 62.35, -97.35, -56.65]], BANDS = [[16.35, 16.8], [17.75, 18.2]], DARKER = [0.40, 0.36, 0.40];
function stripes(M) {
  for (const [a0, a1, b0, b1] of MANSARD) for (const [y0, y1] of BANDS) {
    const c = (y, i) => { const d = (y - 15.19) * 1.75 / 4.4 - 0.025; return [[a0 + d, b1 - d], [a1 - d, b1 - d], [a1 - d, b0 + d], [a0 + d, b0 + d]][i % 4]; };
    for (let i = 0; i < 4; i++) face(M, [[...c(y0, i), y0], [...c(y0, i + 1), y0], [...c(y1, i + 1), y1], [...c(y1, i), y1]].map((p) => { setEdward(p); return p; }), DARKER, 0.7);
  }
}
const banded = (m, v) => { if (m.c !== 'slate2') return; const s = new Uint16Array(v.buffer, v.byteOffset), k = m.s / 65535, c = enc(DARKER); for (let i = 0; i < m.n; i++) { const y = m.lo[1] + s[i * 10 + 1] * k; if (BANDS.some(([p, q]) => y > p && y < q)) v.set(c, i * 20 + 16); } };

// --- for walkers: the piers of St Edward's porches and the bays of LaFortune are solid, the porches and steps before the doors carry (corners and points in plan)
const CS = Math.cos(0.0412241), SN = Math.sin(0.0412241), site = ([a, b]) => [19.4 + a * CS + b * SN, -28.5 + a * SN - b * CS], hero = (x, y) => [(x - 19.4) * CS + (y + 28.5) * SN, (x - 19.4) * SN - (y + 28.5) * CS];
const STED = 16214784, LAF = 16135449;
export function heroSolids(id) {
  const r = (a0, a1, b0, b1) => [[a0, b1], [a1, b1], [a1, b0], [a0, b0]].map(site);
  if (id === STED) return PORCH.flatMap(({ a, back, front }) => [-1, 1].flatMap((s) => { const q = (x, y, b0, b1) => r(Math.min(a + s * x, a + s * y), Math.max(a + s * x, a + s * y), b0, b1); return [q(1, 2.5, front - 0.42, front), q(2.08, 2.5, back, front)]; }));
  if (id === LAF) return [[[82.4, 78.8], [83.7, 75.7], [86.4, 75.7], [87.7, 78.8]], [[82.4, 111.8], [83.7, 114.95], [86.4, 114.95], [87.7, 111.8]]].map((P) => P.map(site));
  return [];
}
// Surveyed entrances (OpenStreetMap) where a walk ends at a baked wall without a door: Main Building's north and east side, LaFortune's north side. The kind of door is assumed. [a, b, way it looks, building]
export const northDoors = () => [[-31.3, -45.81, [0, -1], 16131680], [48.23, -33.35, [1, 0], 16131680], [105.95, 73.93, [0, -1], LAF]].map(([a, b, d, id, kit = 'sash']) => {
  const p = site([a, b]), q = site([a + d[0], b + d[1]]), n = [q[0] - p[0], q[1] - p[1]], e = (s) => [p[0] - n[1] * s, p[1] + n[0] * s]; return [...p, ...n, 0, id, kit, e(-3), e(3)];
});
const floor = (a0, a1, b0, b1, h) => { const P = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(site), x = P.map((p) => p[0]), y = P.map((p) => p[1]); return { level: null, x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y), h: (px, py) => { const [a, b] = hero(px, py); return a < a0 || a > a1 || b < b0 || b > b1 ? null : h(a, b); } }; };
export const northGround = () => [
  ...PORCH.map(({ a, back, front }) => floor(a - 2.5, a + 2.5, back - 0.4, front + 0.35, (x, y) => (y <= front ? 1.44 : Math.abs(x - a) < 1.7 ? 1.28 : null))),
  floor(-75.5, -70.62, 97.1, 108.9, (a, b) => (a < -72.43 ? 1.07 : b > 101.42 && b < 104.58 ? 1.07 - Math.ceil((a + 72.43) / 0.299) * 0.157 : null)), // Sorin: porch and front steps, as the baked model has them
  floor(68, 72.1, 88.4, 101.99, (a, b) => { const d = Math.min(b - 88.4, 101.99 - b); return d > 2.2 ? (a > 71.8 ? 1.93 : 1.61) : a < 69.7 ? 0.49 + Math.floor(d / 0.318) * 0.16 : null; }), // LaFortune: two flights along the wall up to the portico
];

// Hayes-Healy: the bake's porch stood 12 m too far west and was half as wide as the real one (lidar 2017, NAIP 2022); the porch is drawn in midquad.js. Hurley, in the same model, is drawn there too.
const HAYES_OUT = (P) => P.every((p) => p[1] > 213.75) || P.every((p) => p[0] > 92 && p[0] < 109.8 && p[1] < 194.05 && p[2] < 4.6 && (p[1] < 193.62 || p[0] < 99.75)) && P.some((p) => p[1] < 193.62);
export const noBikes = (m, v, ix) => edit(m, v, ix, () => false, (P) => P.every((p) => p[0] > 103.5 && p[0] < 125.6 && p[1] > 189.7 && p[1] < 192.1 && p[2] < 2) || P.every((p) => (p[0] > 104 && p[0] < 115.6 || p[0] > 130 && p[0] < 138.6) && p[1] > -16.6 && p[1] < -10.6 && p[2] > 1.1 && p[2] < 2.8)); // the bake's rows of bicycles with solid wheels: before Hayes' steps, and north of Cavanaugh and Zahm
export const BAKED_RACKS = [[109.8, -13.8], [134.4, -13.8]]; // where the latter stood: extras/streetscape puts its own there
// Sorin's windows were baked as casements with glazing bars: they are sashes, one pane over one, with a transom light on the ground floor only (by eye: tour.nd.edu, sorin-hall).
// Bars and middle posts go; the rail of the upper floors comes down to the middle of its window
function sashes(m, v, ix) {
  const s = new Uint16Array(v.buffer, v.byteOffset), k = m.s / 65535, X = (i) => m.lo[0] + s[i * 10] * k, Y = (i) => m.lo[1] + s[i * 10 + 1] * k, Z = (i) => m.lo[2] + s[i * 10 + 2] * k, frame = (i) => v[i * 20 + 16] === 50 && v[i * 20 + 17] === 52 && v[i * 20 + 18] === 55;
  const span = (t) => { const [i, j, l] = [ix[t], ix[t + 1], ix[t + 2]], w = (p, q) => Math.hypot(X(p) - X(q), Z(p) - Z(q)), y = [Y(i), Y(j), Y(l)]; return [Math.max(w(i, j), w(j, l), w(l, i)), Math.max(...y) - Math.min(...y), (X(i) + X(j) + X(l)) / 3, (y[0] + y[1] + y[2]) / 3, (Z(i) + Z(j) + Z(l)) / 3]; };
  const rails = new Map(), down = new Set(); for (let t = 0; t < ix.length; t += 3) { if (!frame(ix[t])) continue; const [w, h] = span(t); if (w < 0.85 || w > 1.55 || h < 0.08 || h > 0.105) continue; const y = Y(ix[t]); if (y < 4 || y > 13) continue;
    const lo = [0, 1, 2].map((i) => ix[t + i]), x0 = Math.min(...lo.map(X)), x1 = Math.max(...lo.map(X)), z0 = Math.min(...lo.map(Z)), z1 = Math.max(...lo.map(Z)), c = [(x0 + x1) / 2, (z0 + z1) / 2]; rails.set(c.map((q) => Math.round(q * 4)).join() + (y | 0), [...c, y, Math.hypot(x1 - x0, z1 - z0) / 2]); }
  const W = [...rails.values()], keep = new Uint32Array(ix.length), TH = 0.0412241, cs = Math.cos(TH), sn = Math.sin(TH); let o = 0;
  const inTower = (x, z, w) => { const p = x - 19.4, q = -z + 28.5, a = p * cs + q * sn, b = p * sn - q * cs; return TOWERS.some((c) => { const r = Math.hypot(a - c[0], b - c[1]); if (r < 2.15 || r > 2.42) return false; const d = Math.atan2(b - c[1], a - c[0]) / (Math.PI / 2); return w < 0.062 || Math.abs(d - Math.round(d)) < 0.055; }); }; // bars, and the post in the middle of a window that looks along an axis
  for (let t = 0; t < ix.length; t += 3) {
    if (frame(ix[t])) { const [w, h, x, y, z] = span(t); if (y > 2.3 && y < 14) {
      if (w < 0.13 && h > 0.35 && inTower(x, z, w)) continue;
      if (w < 0.1 && h < 0.1 && W.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[3] - 0.13 && Math.abs(y - q[2]) < 2)) continue; // their ends
      if (h < 0.066 && w > 0.5 && w < 1.6 && W.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[3] && Math.abs(y - q[2]) < 2 && Math.abs(y - q[2]) > (h > 0.001 ? 0 : 0.11))) continue; // bars across
      if (w < 0.13 && h > 0.35 && W.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[3] - 0.13 && y - q[2] < 1.2 && y - q[2] > -2)) continue; // bars and posts upright
      if (h < 0.105 && (y > 8.4 && y < 8.8 || y > 12.1 && y < 12.45)) for (let i = 0; i < 3; i++) down.add(ix[t + i]); } }
    keep[o++] = ix[t]; keep[o++] = ix[t + 1]; keep[o++] = ix[t + 2];
  }
  for (const i of down) s[i * 10 + 1] = Math.max(0, Math.round(s[i * 10 + 1] - 0.385 / k)); return keep.subarray(0, o);
}
export const NORTH_EDIT = {
  HayesHurley9: (m, v, ix) => edit(m, v, ix, () => false, HAYES_OUT),
  KofC5: (m, v, ix) => edit(m, v, ix, () => false, KOFC_OUT),
  Sorin3: (m, v, ix) => { if (m.c === 'plain') ix = sashes(m, v, ix); repaint('Sorin3', m, v); return m.c === 'slate2' ? edit(m, v, ix, () => false, (P) => TOWERS.some((c) => P.every((p) => p[2] > 15.4 && Math.hypot(p[0] - c[0], p[1] - c[1]) < 2.75))) : ix; }, LaFortune6: (m, v, ix, l) => { repaint('LaFortune6', m, v); return edit(m, v, ix, () => false, (P, c) => l < 2 && lafOut(P, c) || P.every((p) => p[0] > 71.6 && p[0] < 71.95 && p[1] > 89.3 && p[1] < 101.1 && p[2] > 2.95 && p[2] < 3.2) || P.every((p) => p[0] > 71.7 && p[0] < 71.99 && p[1] > 94.5 && p[1] < 95.9 && p[2] > 1.6 && p[2] < 2.4)); }, /* the course across the door, and the head of something below that came through the floor */
  ZahmCavanaugh11: (m, v, ix) => { repaint('ZahmCavanaugh11', m, v); return edit(m, v, ix, moveZ, (P, c) => P.every((p) => p[1] > -40) /* Cavanaugh, which has boxes of its own now */ || inJunction(P) || !/^brick/.test(c) && P.every((p) => p[0] > 152.3 && p[0] < 153.4 && p[1] > -86.75 && p[1] < -83.85 && p[2] > 1.4 && p[2] < 4.4)); },
  StEdwards10: (m, v, ix, l) => { repaint('StEdwards10', m, v); if (l === 0) banded(m, v); return edit(m, v, ix, (p) => { setEdward(p); }, (P) => inPorch(P)); },
};
// --- Knights of Columbus: the bake closed the two arches of the front with a black sheet. Behind them now a shallow porch with a pair of oak doors to each arch (assumed: no picture of the inside; floor, arches and side walls are the model's) [a from -99 to -92.7, b 244.5 to 246.5]
const KOFC_OUT = (P, c) => c === 'plain' && P.every((p) => p[0] > -98.7 && p[0] < -93 && p[1] > 246.2 && p[1] < 246.48 && p[2] > 0.4 && p[2] < 6.8);
function* kofc(l, Mesh) {
  const B = new Mesh(), T = new Mesh(), a0 = -98.95, a1 = -92.75, b0 = 244.5, b1 = 246.5, y0 = 0.5, y1 = 4.95, br = brickTint(595099291), K2 = [0.953, 0.953], w = (p, q) => face(B, [[...p, y0], [...q, y0], [...q, y1], [...p, y1]], br, 0.88, K2);
  w([a0, b0], [a1, b0]); w([a0, b1], [a0, b0]); w([a1, b0], [a1, b1]); face(T, [[a0, b0, y0], [a0, b1, y0], [a1, b1, y0], [a1, b0, y0]], [0.36, 0.33, 0.28], 0.8); face(T, [[a0, b1, y1], [a0, b0, y1], [a1, b0, y1], [a1, b1, y1]], [0.20, 0.10, 0.045], 0.6);
  for (const c of [-97.2, -94.6]) { const F = frame([c, b0], [0, 1]); slab(T, F, -1.05, 1.05, 0, 0.05, y0, 3.0, BUFF, 0.75); slab(T, F, -0.88, 0.88, 0.05, 0.07, y0, 2.8, OAK, 0.45); doors(T, F, 1.76, y0, 2.8, 0.074, l); }
  if (l < 2) for (let i = 1; i < 6; i++) box(T, a0 + (a1 - a0) * i / 6 - 0.07, a0 + (a1 - a0) * i / 6 + 0.07, b0, b1, y1 - 0.16, y1, [0.14, 0.07, 0.03], 0.6);
  yield ['brickR', B.build()]; yield ['plain', T.build()];
}
export const NORTH_ADD = (Mesh) => ({ KofC5: (l) => kofc(l, Mesh), Sorin3: (l) => sorin(l, Mesh), LaFortune6: (l) => laFortune(l, Mesh), Walsh7: (l) => walsh(l, Mesh), StEdwards10: (l) => stEdwards(l, Mesh), ZahmCavanaugh11: (l) => zahm(l, Mesh) });
