// Coyle Hall and Grojean Hall. Looked at: residentiallife.nd.edu: coyle-hall, grojean-hall (both show the architects' views of the halls opened in 2026).
// Coyle and Grojean stand on their outlines in OpenStreetMap; no lidar has seen them. Assumed there: ridges, eaves, which gable carries which bay, every door but the one under Grojean's tower.
// The low chapel wing of Coyle is in the picture but not in the outline, and is left out.
import { cage } from './hardware.js';
import { Face, gable, merlons, oriel as bay, prism, stoneBay, portal, pane, win, LIME, LIME_D, U } from './eastparts.js';
import { smallGable } from './newdorms.js';

export const COYLE = 76245853, GROJEAN = 76245789;
// the way from the doors to the mapped walk before them (assumed)
export const NEW_WALKS = { [COYLE]: [[-298.2, -345], [-298.2, -338.2]], [GROJEAN]: [[-360.4, -350.8], [-362.3, -337.8]] };
const TW = [-364.4, -356.4, -358.9, -351.1]; // Grojean's tower: its share of the outline's north-east corner by the drawing's proportions
export const NEW_MASS = {
  [COYLE]: [[-302.1, -289.4, -414, -350.3, 10.6, 1, 7.6, 'v'], [-302.9, -293.5, -362, -345.5, 10.6, 1, 5.8, 'v'], [-298, -281.2, -362.3, -350.5, 10.6, 1, 6.6, 'u'], [-298, -282, -415.4, -406.6, 10.6, 1, 5.2, 'u'], [-303, -290.7, -421, -408, 10.6, 1, 7.1, 'v'],
    [-338, -298, -413.5, -405.4, 10.6, 1, 4.8, 'u'], [-343.6, -334.9, -419.3, -405.3, 10.6, 1, 5.3, 'v'], [-340, -298, -372.7, -362.3, 10.6, 1, 6, 'u']],
  [GROJEAN]: [[-372.6, -356.6, -422.8, -366, 10.6, 1, 8.6, 'v'], [-420, -366, -378.8, -366, 10.6, 1, 7.4, 'u'], [-425.7, -415.2, -418.2, -358.5, 10.6, 1, 6, 'v'], [-390.8, -368, -415.9, -400.3, 10.6, 1, 8.2, 'u'], [...TW, 18, 0, 0, 'u', 0, 'NESW'], [-369.2, -361, -372, -352.3, 9, 1, 4.6, 'v'], [-365, -356.6, -372, -357.2, 10.6, 1, 5.2, 'v']],
};
const out = (i, ls, c) => ls.flatMap((l) => [[i, l, c, 1.9, 13.1], [i, l, -c, 1.9, 13.1]]);
export const NEW_LEVEL = { [COYLE]: 222.35, [GROJEAN]: 221.5 }; // ground floors at the uphill side; the slope of 2 m shows as plinth on the other
export const NEW_DORM = { [GROJEAN]: [...out(1, [-14, -8, -2, 4], 6.15), ...out(0, [-21, -15, -9, 2.5], 7.75)] };
export const NEW_STACK = { [GROJEAN]: [[0, -13, 0, 1.6, 1.1, 21.4], [2, -14, 0, 1.4, 1, 18.6]] };
export const NEW_DOORS = { [COYLE]: [[-298.2, -345.5, 'N', 0], [-289.4, -384, 'E', 0]], [GROJEAN]: [[-420.45, -418.2, 'S', 0]] };
const side = (w, y0, y1, s, n = 2) => [-s, s].map((q) => [q, w, y0, y1, n, [(y0 + y1) / 2]]);
export const NEW_OPEN = {
  [COYLE]: [['N', -345.5, -298.2, [...side(0.9, 4.6, 6.4, 3.2, 1), ...side(0.9, 8, 9.7, 3.2, 1)]], ['E', -281.2, -356.4, []], ['N', -350.3, -291.45, [[0, 1.4, 7.9, 9.8, 2, [9.2]]]]], [GROJEAN]: [['N', -352.3, -366.8, []], ['E', -356.6, -371.2, []]],
};
const ends = (gbs, look, d, at, m, w, e, r) => { const F = look(d, at, m, w); pane(F, gbs, w / 2, 1.7, e + 1, e + 2.7, 0, 2); F.flat(gbs.trim, 0.02, w - 0.02, e - 0.2, e + 0.1, 0.02, LIME); const y = e + r * 0.62, h = w / 2 * 0.38; F.flat(gbs.trim, w / 2 - h + 0.05, w / 2 + h - 0.05, y, y + 0.28, 0.02, LIME); return F; };

export const NEW_HALLS = (oriel, lookAt, breast) => ({
  [COYLE](P, gbs, tint) {
    const look = (...q) => lookAt(P, ...q); oriel(P, gbs, 'N', -345.5, -298.2, { w: 3, y0: 4.4, y1: 9.7, rows: [[4.9, 6.6], [7.8, 9.3]], corbel: 0.9 });
    const T = gbs.trim;
    // the drawing is taken from the north-east: chimney gable to the east, three small gables on the north side of that wing, a stone bay of two storeys under a battlement in the corner, then the gable with the door. The chapel before it stands on no map yet
    const E = look('E', -281.2, -356.4, 11.8); breast(E, gbs, 5.9, 2.4, 0.9, 13, 1.7, 20.4, tint); for (const [y, h] of [[10.5, 5.88], [13.5, 3.2]]) for (const s of [-1, 1]) E.flat(T, ...[5.9 + s * 1.2, 5.9 + s * h].sort((p, q) => p - q), y, y + 0.3, 0.02, LIME);
    prism(P, gbs, [[-289.9, -350.3], [-290.4, -349.1], [-292.4, -349.1], [-292.9, -350.3]], -2.6, 7, { stone: LIME, skip: [3], cap: 0.2, wins: (i, L) => [[1, 3], [4.5, 6.2]].map(([y, z]) => win(L / 2, L - 0.4, y, z, { n: i === 1 ? 3 : 1, ny: [y + (z - y) * 0.68], ring: 0, w: 0.09 })) }); { const B = look('N', -349.1, -291.4, 2); for (const s of [0.18, 1, 1.82]) B.box(T, s - 0.22, s + 0.22, -0.3, 0.04, 7.2, 7.6, LIME); for (const y of [3.4, 3.85]) B.box(gbs.fine || T, 0, 2, 0, 0.04, y, y + 0.06, LIME); }
    const row = (d, at, list, y = 10.6) => { for (const c of list) smallGable(look(d, at, c, 4), gbs, 2, y, tint); }; row('N', -350.5, [-282.8, -285.3, -287.8]); row('E', -289.4, [-398, -393, -388, -383, -378, -373]); row('W', -302.1, [-399, -393, -387, -381]); row('N', -362.3, [-333, -327, -321, -315]); row('S', -372.7, [-333, -327, -321, -315]);
    for (const [d, at, m, w, r] of [['N', -345.5, -298.2, 9.4, 5.8], ['N', -350.3, -295.75, 12.7, 7.6], ['E', -282, -411, 8.8, 5.2], ['S', -421, -296.85, 12.3, 7.1], ['S', -419.3, -339.25, 8.7, 5.3], ['N', -405.3, -339.25, 8.7, 5.3], ['W', -340, -367.5, 10.4, 6]]) ends(gbs, look, d, at, m, w, 10.6, r);
  },
  [GROJEAN](P, gbs, tint) {
    // facilities.nd.edu (Therese Mary Grojean Hall) and residentiallife.nd.edu, the architects' view from the north-east; heights by counting storeys and people in it (+-1 m)
    const look = (...q) => lookAt(P, ...q), [u0, u1, v0, v1] = TW, T = gbs.trim, D = gbs.fine || T, DW = { N: [2.6, 2.1, 1.35], E: [1.7, 2.2, 1.25] }, door = ([w, y1, r], m) => ({ a: m - w / 2, b: m + w / 2, y0: 0, y1, r, pt: true }), top = 18.4, S0 = 1.05;
    prism(P, gbs, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], -2.6, top, { tint, courses: [16.4, 17.2], cap: 0.12, roof: false, wins: (i, L) => (i === 2 ? [door(DW.N, L / 2), win(L / 2, 2.1, 5.5, 7.3, { n: 2, lead: 1 })] : i === 1 ? [door(DW.E, L / 2), win(L / 2, 1.5, 5.5, 7.5, { n: 2, lead: 1 }), win(L / 2, 2.1, 9, 15.4, { n: 3, ny: [11.1, 13.3], lead: 1 })] : []) });
    // battlement: brick piers on the corners above five small merlons on each side
    for (const [a, c] of [[[u0, v0], [u1, v0]], [[u1, v0], [u1, v1]], [[u1, v1], [u0, v1]], [[u0, v1], [u0, v0]]]) { const F = new Face(P(...a), P(...c)); merlons(F, gbs, 1.55, F.L - 1.55, 0, top + 0.12, tint, { w: 0.62, h: 0.85, d: 0.4 }); F.box(gbs.plain, -0.06, 1, -1, 0.06, 17.4, top + 1.65, tint, true); F.box(T, -0.12, 1.06, -1.06, 0.12, top + 1.65, top + 1.85, LIME); }
    for (const d of ['N', 'E']) { const n = d === 'N', F = n ? look('N', v1, (u0 + u1) / 2, u1 - u0) : look('E', u1, (v0 + v1) / 2, v1 - v0), L = F.L, m = L / 2, [w, sp, r] = DW[d], h = w / 2, f = n ? 1.95 : 1.4;
      F.wall(T, m - f, m + f, -1, 5.1, [door(DW[d], m)], 0.03, LIME); for (let j = 0; j < 9; j++) if (j % 2) for (const e of [-1, 1]) { const a = m + e * f, c = a + e * (n ? 0.38 : 0.26); F.flat(D, Math.min(a, c), Math.max(a, c), 0.9 + j * 0.44, 1.34 + j * 0.44, 0.03, LIME); } // the stone field runs into the brick block by block
      portal(F, gbs, m, w, 0, { spring: sp, rise: r, deep: 0.9, ring: 0.3, y0: 0.05, oak: [0.2, 0.105, 0.05] }); F.box(T, m - f + 0.3, m + f - 0.3, 0.03, 0.08, 4.05, 4.95, LIME); F.flat(T, m - f + 0.42, m + f - 0.42, 4.17, 4.83, 0.085, LIME_D); for (const e of [-1, 1]) cage(F, gbs, m + e * (f + 0.2), 0.24, 2.45, { w: 0.13, h: 0.5, top: 3.1 }); // the panel for the name stays blank: the drawing is too small to read
      F.box(T, 0, L, 0, 0.1, 5.1, 5.3, LIME); for (const [a, c] of [[S0, m - h - 0.32], [m + h + 0.32, L - S0]]) F.box(T, a, c, 0, 0.12, -2.6, 0.85, LIME);
      for (const s of [-0.28, L - S0]) { const a = s, c = s + S0 + 0.28; F.box(gbs.plain, a, c, 0, 0.28, 0.85, 14, tint, true); F.box(T, a - 0.04, c + 0.04, 0, 0.36, -2.6, 0.85, LIME); for (const [y, y1] of [[4.7, 5.5], [8.3, 9.4], [11.9, 13.4]]) F.box(T, a - 0.02, c + 0.02, 0, 0.31, y, y1, LIME); T.quad(F.P(a, 0.28, 14), F.P(c, 0.28, 14), F.P(c, 0, 14.9), F.P(a, 0, 14.9), ...U, LIME); for (const [x, k] of [[a, 0], [c, 1]]) { const v = [F.P(x, 0, 14), F.P(x, 0.28, 14), F.P(x, 0, 14.9)]; T.tri(...(k ? [v[1], v[0], v[2]] : v), ...U.slice(0, 3), LIME); } }
      if (!n) { F.box(T, m - 1.25, m + 1.25, 0, 0.05, 15.6, 16.35, LIME); for (const e of [-1, 0, 1]) F.flat(D, m + e * 0.72 - 0.27, m + e * 0.72 + 0.27, 15.7, 16.25, 0.055, LIME_D); F.box(T, m - 1.05, m + 1.05, 0, 0.04, 7.7, 8.8, LIME); for (const e of [-1, 1]) F.flat(D, m + e * 0.48 - 0.36, m + e * 0.48 + 0.36, 7.85, 8.65, 0.045, LIME_D); } }
    oriel(P, gbs, 'N', v1, (u0 + u1) / 2, { w: 4.9, deep: 0.95, y0: 8.8, y1: 15.7, rows: [[9.2, 11], [11.5, 13.3], [13.8, 15.4]], front: 3, corbel: 1.25 });
    { const N = look('N', -352.3, -365.1, 8.2); stoneBay(N, gbs, 5.1, 3, 0.5, 9.3, [[0.9, 3.1], [4.5, 6.2], [7.4, 9]], 3); N.flat(T, 1.9, 6.3, 11, 11.3, 0.02, LIME); N.box(T, 4.8, 8.2, 0, 0.1, -2.6, 0.7, LIME); } // the gable beside the tower
    for (const c of [-360.9, -364]) smallGable(look('E', -356.6, c, 3), gbs, 1.5, 10.6, tint);
    { const E = look('E', -356.6, -371.2, 9.6), w3 = (y0, y1) => win(2.4, 2.3, y0, y1, { n: 3, lead: 1 }); gable(E, gbs, 0, 9.6, -0.4, 0.9, -2.6, 10.6, 16.2, [w3(1, 3), win(7.2, 2.3, 1, 3, { n: 3, lead: 1 })], tint, { back: 7.5 }); const Q = E.xy(4.8, 0.9), G = new Face([Q[0] - E.d[0] * 4.8, Q[1] - E.d[1] * 4.8], [Q[0] + E.d[0] * 4.8, Q[1] + E.d[1] * 4.8]); bay(G, gbs, 4.8, 3.2, 4.2, 10.4, [[4.7, 6.5], [7.9, 9.6]], 3); } // the gable with the stone bay south of them; how far it stands forward is assumed
    for (const [d, at, m, w, r] of [['N', -358.5, -420.45, 10.5, 6], ['S', -418.2, -420.45, 10.5, 6], ['S', -422.8, -364.6, 16, 8.6], ['W', -390.8, -408.1, 15.6, 8.2]]) ends(gbs, look, d, at, m, w, 10.6, r);
  },
});
export const newBites = (id) => (id === GROJEAN ? [[(TW[0] + TW[1]) / 2, TW[3], 'N'], [TW[1], (TW[2] + TW[3]) / 2, 'E']].map(([u, v, d]) => (d === 'N' ? [[u - 1.3, v], [u - 1.3, v - 0.85], [u + 1.3, v - 0.85], [u + 1.3, v]] : [[u, v - 0.85], [u - 0.85, v - 0.85], [u - 0.85, v + 0.85], [u, v + 0.85]])) : null);
