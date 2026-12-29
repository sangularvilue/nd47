// Back sides nobody photographed: what a visitor sees who walks all round. Shapes from the public aerial of 2022 (NAIP) and the lidar; windows only by the pattern of the same building's known sides.
//   Guesses: the pairs of small windows on the east and south walls of the ice arena and the slits of its low hall to the south (as on its west wall), the number of rows of the lacrosse stand,
//   the stage tower, the plant and the practice sheds without windows.
import { W } from '../geo.js';
import { shade, win, lite, LIME, U } from './eastparts.js';
import { box } from './easthalls.js';
import { flank, line, rail, stand } from './sports.js';

export const COMPTON = 198929102, CORBY = 16138828, LACROSSE = 16058807, PLANT = 986070427, TANK = 986070426, STAGE = 76235097;
export const YARD = [962420162, 1187695755], SHEDS = [473425018, 473425019, 473425021, 473425022, 473425025]; // practice sheds beside the fields; garages on the east edge
const DK = [0.1, 0.09, 0.075], WHITE = [0.66, 0.655, 0.63];

// small windows on a finished wall, a low stone over and under each
const slits = (F, gbs, at, y0, y1, w = 0.72) => { const T = gbs.detail || gbs.trim; for (const s of at) { lite(F, gbs, win(s, w, y0, y1, { n: 1, ring: 0, frame: DK, z: 0 }), 0.03); F.box(T, s - w / 2 - 0.1, s + w / 2 + 0.1, 0, 0.07, y1, y1 + 0.25, LIME, false, false); F.box(T, s - w / 2 - 0.1, s + w / 2 + 0.1, 0, 0.1, y0 - 0.14, y0, LIME, false, false); } };
const pairs = (L, d) => { const n = Math.max(1, Math.round(L / d)); return Array.from({ length: n }, (_, i) => L * (i + 0.5) / n).flatMap((s) => [s - 0.75, s + 0.75]); };

export const BACKS = {
  [COMPTON](P, gbs) { // the rink's own walls: east and south as on the west
    slits(line(P, 'E', 728.7, -1066.6, -997.5), gbs, pairs(69.1, 11), 10, 11.8); slits(line(P, 'S', -1066.6, 653.5, 728.7), gbs, pairs(75.2, 11), 10, 11.8); slits(line(P, 'S', -1060.2, 592.2, 630.8), gbs, [4.6, 11.8, 19, 26.2, 33.4], 5, 7);
    for (const [d, at, a, c, y] of [['E', 728.7, -1066.6, -997.5, 8.1], ['S', -1066.6, 653.5, 728.7, 8.1]]) { const F = line(P, d, at, a, c); F.box(gbs.trim, 0, F.L, 0, 0.1, y, y + 0.26, LIME); }
  },
  [LACROSSE](P, gbs, tint) { // open benches on the field side, a lower block of seats before the middle
    stand(P, gbs, 810.4, 1.5, 800.15, 7.4, -643.8, -558.5, 13, 9); stand(P, gbs, 814.7, 0.6, 810.4, 2.4, -612.8, -589.8, 4, 3);
    for (const v of [-643.8, -558.5]) flank(P, gbs.plain, v, [[800.1, 7.4], [810.4, 1.5]], -1.5, tint, 1.6); for (const v of [-612.8, -589.8]) flank(P, gbs.plain, v, [[810.4, 2.4], [814.7, 0.6]], -1.5, tint, 1.6);
    for (const [a, b] of [[-643.8, -612.8], [-589.8, -558.5]]) rail(P, gbs, [810.5, a], [810.5, b], 1.5); for (const v of [-643.7, -558.6]) rail(P, gbs, [810.4, v], [800.2, v], 1.9, 7.8);
  },
  [TANK](P, gbs, tint, b) { // cold water for the cooling of the campus: a white steel cylinder under a shallow cone
    const n = 48, r = Math.sqrt(b.a / Math.PI), H = 24.3, T = gbs.trim, [cx, cy] = b.c, at = (i, k, y) => { const t = i / n * 2 * Math.PI; return W([cx + Math.cos(t) * k, cy + Math.sin(t) * k], y); }, N = (i) => { const t = i / n * 2 * Math.PI; return [Math.cos(t), 0, -Math.sin(t)]; };
    for (let i = 0; i < n; i++) { for (const [k, y0, y1, c] of [[r, -1.5, H, WHITE], [r + 0.12, H - 0.35, H, shade(WHITE, 0.9)], [r + 0.25, -1.5, 0.35, shade(LIME, 0.9)]]) { const q = [at(i, k, y0), at(i + 1, k, y0), at(i + 1, k, y1), at(i, k, y1)]; if (T.smooth) T.smooth(q, [N(i), N(i + 1), N(i + 1), N(i)], c); else T.quad(...q, ...U, c); }
      T.tri(at(i, r + 0.12, H), at(i + 1, r + 0.12, H), at(0, 0, H + 1.5), [0, 0], [1, 0], [0.5, 1], shade(WHITE, 1.05)); T.quad(at(i, r + 0.25, 0.35), at(i + 1, r + 0.25, 0.35), at(i + 1, r, 0.35), at(i, r, 0.35), ...U, shade(LIME, 0.9)); }
  },
};
const around = (cx, cy, r) => Array.from({ length: 16 }, (_, i) => [cx + Math.cos(i * Math.PI / 8) * r, cy + Math.sin(i * Math.PI / 8) * r]);
export const BACK_SOLID = { [LACROSSE]: [box(800, 810.5, -643.8, -558.5), box(810.4, 814.7, -612.8, -589.8)] }, tankSolid = (b) => around(...b.c, Math.sqrt(b.a / Math.PI) + 0.25);

