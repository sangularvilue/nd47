// The geothermal plant built against the north side of the Joyce Center, 2023-25. Page looked at (nothing of it is copied or shipped): facilities.nd.edu/projects, southeast-campus-geothermal-plant.
// By that page: buff brick, glass between brick piers in two tiers with a stone band between them, sunk panels of brick laid in herringbone with small stone corners above, a stone coping, three bays in the middle higher, a clipped hedge along the foot.
// Plan, the eleven bays and the planted roof: the state's public aerial. The height is read against the corner block of the concourse beside it (lidar 11.4 m), to about half a metre.
//   Guesses: the east end like the west one, the plain south wall over the concourse, the size of the units on the roof.
import { turn, shade, win, front, LIME, U } from './eastparts.js';
import { look } from './easthalls.js';
import { W } from '../geo.js';
import { boxes } from './odds.js';

export const PLANT = 4294967340;
const X0 = 619.6, X1 = 695.6, Y1 = -386, YM = -393.6, Y0 = -401.4, I0 = 622.3, I1 = 693.2, H = 15, HM = 16.1, M = [649.2, 665.5], PIERS = [620.3, 627.3, 634.6, 641.7, 649.2, 654.6, 660.1, 665.5, 672.8, 680.1, 687.5, 694.9];
const STEEL = [0.03, 0.036, 0.042], SEDUM = '6f6048', PALE = [0.62, 0.61, 0.57];
const line = (P, d, at, a, c) => look(P, d, at, (a + c) / 2, c - a);

export function preparePlant(data, j) {
  data.buildings.push(boxes(j, PLANT, j.g - 223, 0, [[I0, I1, Y0, YM, H - 0.5, SEDUM], [X0, X1, YM, Y1, H - 0.5, SEDUM]], { w: [], par: 0, blankBrick: 1 }));
  if (data.trees) data.trees = data.trees.filter(([x, y]) => !(x > X0 - 2 && x < X1 + 2 && y > Y0 && y < Y1 + 5)); // the lidar of 2017 still had a grove here
  data.plants ||= []; for (let i = 0, n = 52; i < n; i++) data.plants.push(['hedge', X0 + 0.7 + (i + 0.5) * (X1 - X0 - 1.4) / n, Y1 + 1.3, 0, 0.8, 1.02, -1, (i * 0.618) % 1]);
}

export function drawPlant(P, gbs, tint) {
  const T = gbs.trim, D = gbs.detail || T, buff = [tint[0] * 1.05, tint[1], tint[2] * 0.93], dark = shade(tint, 0.5), light = [tint[0] * 1.16, tint[1] * 1.08, tint[2] * 0.92]; tint = buff;
  // one stretch of wall between piers: s of the piers, top; one: a single panel over all of it
  const wall = (F, S, h, { one = false, o = 0 } = {}) => {
    const w = 0.7, B = S.slice(1).map((s, i) => [S[i] + w, s - w]), a0 = S[0] - w, a1 = S[S.length - 1] + w, holes = B.flatMap(([a, b]) => { const n = Math.max(4, Math.round((b - a) / 0.74)), k = (ny) => ({ n, ny, ring: 0, frame: STEEL, z: 0.32 }); return [win((a + b) / 2, b - a, 0.12, 6.85, k([1.8, 3.5, 5.2])), win((a + b) / 2, b - a, 7.7, 10.9, k([8.8]))]; });
    front(F, gbs, tint, a0, a1, -1.5, h, holes, { o, foot: false });
    for (const [a, b] of B) { F.box(T, a, b, o, o + 0.12, 6.85, 7.55, LIME); F.box(T, a, b, o, o + 0.2, 7.55, 7.7, LIME); F.box(gbs.plain, a, b, o, o + 0.03, 10.9, 11.24, dark, true, false); } // the band; bricks on end over the upper glass
    for (const s of S) { F.box(gbs.plain, s - w, s + w, o, o + 0.32, -1.5, h, tint, true, false); F.box(T, s - w - 0.06, s + w + 0.06, o, o + 0.42, 6.85, 7.55, LIME); F.box(T, s - w - 0.12, s + w + 0.12, o, o + 0.5, 7.55, 7.7, LIME); F.box(T, s - w - 0.1, s + w + 0.1, o - 0.4, o + 0.44, h, h + 0.32, LIME); }
    F.box(T, a0, a1, o - 0.4, o + 0.14, h, h + 0.25, LIME); F.box(gbs.plain, a0, a1, o - 0.4, o - 0.38, h - 1.4, h, tint, true, false);
    for (const [a, b] of one ? [[S[0] + w, S[S.length - 1] - w]] : B) { const p = a + 0.95, q = b - 0.95, y0 = h - 3.15, y1 = h - 1.35, r = 0.24, e = o + 0.05, k = 1 / 1.6 * 0.7071; // panel: a rim of bricks on end, stones in its corners, the brick inside laid across
      for (const [c, d, u, v] of [[p, q, y0, y0 + r], [p, q, y1 - r, y1], [p, p + r, y0 + r, y1 - r], [q - r, q, y0 + r, y1 - r]]) F.box(gbs.plain, c, d, o, e, u, v, dark, true, false); for (const c of [p, q - r]) for (const y of [y0, y1 - r]) F.box(D, c, c + r, o, e + 0.015, y, y + r, LIME);
      const g = [[p + r, y0 + r], [q - r, y0 + r], [q - r, y1 - r], [p + r, y1 - r]]; gbs.plain.quad(...g.map(([s, y]) => F.P(s, o + 0.012, y)), ...g.map(([s, y]) => [(s + y) * k, (y - s) * k]), light); }
  };
  const N = line(P, 'N', Y1, X0, X1), s = PIERS.map((x) => X1 - x).reverse();
  wall(N, s.slice(0, 5), H); wall(N, s.slice(7), H); wall(N, s.slice(4, 8), HM, { one: true, o: 0.18 });
  for (const x of [X1 - M[1] - 0.7, X1 - M[0] + 0.68]) N.box(gbs.plain, x, x + 0.02, -0.4, 0.18, H, HM, tint, true, false); // the ends of the higher middle
  for (const [d, x, xi] of [['W', X0, I0], ['E', X1, I1]]) {
    const F = line(P, d, x, YM, Y1); wall(F, [0.7, F.L - 0.7], H);
    const G = line(P, d, xi, Y0, YM); G.flat(gbs.plain, 0, G.L, -1.5, H, 0, tint, true); G.box(T, 0, G.L, -0.4, 0.14, H, H + 0.25, LIME); G.box(gbs.plain, 0, G.L, -0.4, -0.38, H - 1.4, H, tint, true, false);
    const K = line(P, 'S', YM, Math.min(x, xi), Math.max(x, xi)); K.flat(gbs.plain, 0, K.L, -1.5, H, 0, tint, true); K.box(T, 0, K.L, -0.4, 0.14, H, H + 0.25, LIME);
  }
  { const F = line(P, 'S', Y0, I0, I1); F.flat(gbs.plain, 0, F.L, 8, H, 0, tint, true); F.box(T, 0, F.L, -0.4, 0.14, H, H + 0.25, LIME); F.box(gbs.plain, 0, F.L, -0.4, -0.38, H - 1.4, H, tint, true, false); }
  // on the roof: pale walks through the sedum and the hoods beside them (aerial)
  const y = H - 0.44, slab = (a, b, c, d) => T.quad(...[[a, c], [b, c], [b, d], [a, d]].map((p) => W(P(...p), y)), ...U, PALE);
  for (const [a, b, c, d] of [[649.5, 650.1, -400, -387], [641, 641.8, -399, -392], [671, 671.8, -399, -391], [678.4, 679.1, -399, -392], [630, 692, -400.6, -400]]) slab(a, b, c, d);
  for (const [u, v, r, h] of [[629.4, -396.6, 1.4, 1.8], [672.6, -389.9, 0.8, 1.3], [679.9, -392.4, 1, 1.4], [686.6, -396.2, 1.6, 1.9], [655.9, -400, 1, 1.5], [659.8, -400, 1, 1.5]]) for (const d of ['N', 'S', 'E', 'W']) { const n = d === 'N' || d === 'S', F = line(P, d, n ? v + (d === 'N' ? r : -r) : u + (d === 'E' ? r : -r), (n ? u : v) - r, (n ? u : v) + r); if (d === 'N') F.box(D, 0, 2 * r, -2 * r, 0, y, y + h, [0.62, 0.62, 0.6]); }
}
