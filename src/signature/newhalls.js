// Coyle Hall and Grojean Hall. Looked at: residentiallife.nd.edu: coyle-hall, grojean-hall (both show the architects' views of the halls opened in 2026).
// Coyle and Grojean stand on their outlines in OpenStreetMap; no lidar has seen them. Assumed there: ridges, eaves, which gable carries which bay, every door but the one under Grojean's tower.
// The low chapel wing of Coyle is in the picture but not in the outline, and is left out.
import { prism, stoneBay, portal, pane, win, LIME } from './eastparts.js';
import { smallGable } from './newdorms.js';

export const COYLE = 76245853, GROJEAN = 76245789;
// the way from the doors to the mapped walk before them (assumed)
export const NEW_WALKS = { [COYLE]: [[-298.2, -345], [-298.2, -338.2]], [GROJEAN]: [[-362.4, -350.8], [-362.3, -337.8]] };
const TW = [-368.6, -356.3, -362.6, -351.1];
export const NEW_MASS = {
  [COYLE]: [[-302.1, -289.4, -414, -350.3, 10.6, 1, 7.6, 'v'], [-302.9, -293.5, -362, -345.5, 10.6, 1, 5.8, 'v'], [-298, -281.2, -362.3, -350.5, 10.6, 1, 6.6, 'u'], [-298, -282, -415.4, -406.6, 10.6, 1, 5.2, 'u'], [-303, -290.7, -421, -408, 10.6, 1, 7.1, 'v'],
    [-338, -298, -413.5, -405.4, 10.6, 1, 4.8, 'u'], [-343.6, -334.9, -419.3, -405.3, 10.6, 1, 5.3, 'v'], [-340, -298, -372.7, -362.3, 10.6, 1, 6, 'u']],
  [GROJEAN]: [[-372.6, -356.6, -422.8, -360, 10.6, 1, 8.6, 'v'], [-420, -366, -378.8, -366, 10.6, 1, 7.4, 'u'], [-425.7, -415.2, -418.2, -358.5, 10.6, 1, 6, 'v'], [-390.8, -368, -415.9, -400.3, 10.6, 1, 8.2, 'u'], [...TW, 20.6, 0, 0, 'u', 0, 'NESW']],
};
const out = (i, ls, c) => ls.flatMap((l) => [[i, l, c, 1.9, 13.1], [i, l, -c, 1.9, 13.1]]);
export const NEW_LEVEL = { [COYLE]: 222.35, [GROJEAN]: 221.5 }; // ground floors at the uphill side; the slope of 2 m shows as plinth on the other
export const NEW_DORM = { [GROJEAN]: [...out(1, [-14, -8, -2, 4], 6.15), ...out(0, [-21, -15, -9, 7, 13], 7.75)] };
export const NEW_STACK = { [GROJEAN]: [[0, -16, 0, 1.6, 1.1, 21.4], [2, -14, 0, 1.4, 1, 18.6]] };
export const NEW_DOORS = { [COYLE]: [[-298.2, -345.5, 'N', 0], [-289.4, -384, 'E', 0]], [GROJEAN]: [[-420.45, -418.2, 'S', 0]] };
const side = (w, y0, y1, s, n = 2) => [-s, s].map((q) => [q, w, y0, y1, n, [(y0 + y1) / 2]]);
export const NEW_OPEN = {
  [COYLE]: [['N', -345.5, -298.2, [...side(0.9, 4.6, 6.4, 3.2, 1), ...side(0.9, 8, 9.7, 3.2, 1)]], ['E', -281.2, -356.4, []], ['N', -350.3, -291.45, [[0, 1.4, 7.9, 9.8, 2, [9.2]]]]], [GROJEAN]: [],
};
const gable = (gbs, look, d, at, m, w, e, r) => { const F = look(d, at, m, w); pane(F, gbs, w / 2, 1.7, e + 1, e + 2.7, 0, 2); F.flat(gbs.trim, 0.02, w - 0.02, e - 0.2, e + 0.1, 0.02, LIME); const y = e + r * 0.62, h = w / 2 * 0.38; F.flat(gbs.trim, w / 2 - h + 0.05, w / 2 + h - 0.05, y, y + 0.28, 0.02, LIME); return F; };

export const NEW_HALLS = (oriel, lookAt, breast) => ({
  [COYLE](P, gbs, tint) {
    const look = (...q) => lookAt(P, ...q); oriel(P, gbs, 'N', -345.5, -298.2, { w: 3, y0: 4.4, y1: 9.7, rows: [[4.9, 6.6], [7.8, 9.3]], corbel: 0.9 });
    const T = gbs.trim;
    // the drawing is taken from the north-east: chimney gable to the east, three small gables on the north side of that wing, a stone bay of two storeys under a battlement in the corner, then the gable with the door. The chapel before it stands on no map yet
    const E = look('E', -281.2, -356.4, 11.8); breast(E, gbs, 5.9, 2.4, 0.9, 13, 1.7, 20.4, tint); for (const [y, h] of [[10.5, 5.88], [13.5, 3.2]]) for (const s of [-1, 1]) E.flat(T, ...[5.9 + s * 1.2, 5.9 + s * h].sort((p, q) => p - q), y, y + 0.3, 0.02, LIME);
    prism(P, gbs, [[-289.9, -350.3], [-290.4, -349.1], [-292.4, -349.1], [-292.9, -350.3]], -2.6, 7, { stone: LIME, skip: [3], cap: 0.2, wins: (i, L) => [[1, 3], [4.5, 6.2]].map(([y, z]) => win(L / 2, L - 0.4, y, z, { n: i === 1 ? 3 : 1, ny: [y + (z - y) * 0.68], ring: 0, w: 0.09 })) }); { const B = look('N', -349.1, -291.4, 2); for (const s of [0.18, 1, 1.82]) B.box(T, s - 0.22, s + 0.22, -0.3, 0.04, 7.2, 7.6, LIME); for (const y of [3.4, 3.85]) B.box(gbs.fine || T, 0, 2, 0, 0.04, y, y + 0.06, LIME); }
    const row = (d, at, list, y = 10.6) => { for (const c of list) smallGable(look(d, at, c, 4), gbs, 2, y, tint); }; row('N', -350.5, [-282.8, -285.3, -287.8]); row('E', -289.4, [-398, -393, -388, -383, -378, -373]); row('W', -302.1, [-399, -393, -387, -381]); row('N', -362.3, [-333, -327, -321, -315]); row('S', -372.7, [-333, -327, -321, -315]);
    for (const [d, at, m, w, r] of [['N', -345.5, -298.2, 9.4, 5.8], ['N', -350.3, -295.75, 12.7, 7.6], ['E', -282, -411, 8.8, 5.2], ['S', -421, -296.85, 12.3, 7.1], ['S', -419.3, -339.25, 8.7, 5.3], ['N', -405.3, -339.25, 8.7, 5.3], ['W', -340, -367.5, 10.4, 6]]) gable(gbs, look, d, at, m, w, 10.6, r);
  },
  [GROJEAN](P, gbs, tint) {
    const look = (...q) => lookAt(P, ...q), [u0, u1, v0, v1] = TW, door = (m) => ({ a: m - 1.5, b: m + 1.5, y0: 0, y1: 2.5, r: 1.35, pt: true }), tall = (m, w, y0, y1, n) => win(m, w, y0, y1, { n, ny: [y0 + (y1 - y0) * 0.34, y0 + (y1 - y0) * 0.67] });
    prism(P, gbs, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], -2.6, 21, { tint, merlon: true, courses: [4.95, 19.6], roof: false, wins: (i, L) => { const m = L / 2; return i === 2 ? [door(m), win(m, 2.6, 6.2, 8.2, { n: 3 })] : i === 1 ? [door(m), win(m, 2.6, 6.2, 8.2, { n: 3 }), tall(m - 2.1, 1.7, 10.2, 17.4, 2), tall(m + 2.1, 1.7, 10.2, 17.4, 2)] : i === 3 ? [win(m, 1.7, 13, 15.5, { n: 2 })] : [win(m, 1.7, 17, 18.8, { n: 2 })]; } });
    for (const [d, at, m, w] of [['N', v1, (u0 + u1) / 2, u1 - u0], ['E', u1, (v0 + v1) / 2, v1 - v0]]) { const F = look(d, at, m, w), T = gbs.trim; portal(F, gbs, w / 2, 3, 0, { spring: 2.5, rise: 1.35, deep: 0.9, ring: 0.5, y0: 0.05 }); for (const s of [-2.6, 2.6]) F.box(T, w / 2 + s - 0.12, w / 2 + s + 0.12, 0.05, 0.32, 2.3, 2.85, [0.05, 0.045, 0.04]); for (const s of [0, w]) for (const [h, k] of [[4.9, 0.9], [19.6, 0.55]]) F.box(T, Math.max(-0.05, s - k), Math.min(w + 0.05, s + k), -0.02, 0.1, h - 3, h, LIME); }
    oriel(P, gbs, 'N', v1, (u0 + u1) / 2, { w: 5.4, deep: 1, y0: 10.1, y1: 18.1, rows: [[10.7, 13.9], [14.7, 17.6]], front: 4, corbel: 1.2 });
    for (const [d, at, m, w, r] of [['N', -358.5, -420.45, 10.5, 6], ['S', -418.2, -420.45, 10.5, 6], ['S', -422.8, -364.6, 16, 8.6], ['W', -390.8, -408.1, 15.6, 8.2]]) gable(gbs, look, d, at, m, w, 10.6, r);
    const B = look('E', -356.6, -385, 6); stoneBay(B, gbs, 3, 4.4, 0.6, 10.1, [[1.1, 3.2], [4.6, 6.4], [7.9, 9.5]], 4);
  },
});
export const newBites = (id) => (id === GROJEAN ? [[(TW[0] + TW[1]) / 2, TW[3], 'N'], [TW[1], (TW[2] + TW[3]) / 2, 'E']].map(([u, v, d]) => (d === 'N' ? [[u - 1.5, v], [u - 1.5, v - 0.85], [u + 1.5, v - 0.85], [u + 1.5, v]] : [[u, v - 1.5], [u - 0.85, v - 1.5], [u - 0.85, v + 1.5], [u, v + 1.5]])) : null);
