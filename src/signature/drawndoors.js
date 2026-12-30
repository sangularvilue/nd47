// Doors that stand in a hall's own drawing (src/signature, the baked models of the God Quad) are not in the survey's list, or were taken out of it when the drawing replaced them. Everything that
// asks for a hall's doors - the way kept clear of beds, trees and racks, the crowd, the walk test - looks only at data.doors: here they are named again, where the drawn leaf stands.
// `own` on an entry: the leaf is drawn already, no second portal, steps or plain door is to be put there. Places are read off the drawing; no door is added that is not drawn.
// Rows: [building, the way out (side of the building's frame, or an angle in the plan), x, y of the leaf, 1 for the main entrance]
import { inPoly } from '../geo.js';
import { baseOf } from '../terrain.js';

export const DRAWN = [
  [76235096, 'E', 150.83, -602.16, 1], [76235096, 'E', 153.9, -642.92], [76235096, 'N', 147.31, -597.45], // Stinson-Remick
  [76245805, 'W', 78.25, -480.3, 1], [76245805, 'N', 79.04, -344.15], // Law School
  [76245813, 'N', 147.64, -342.63, 1], [76245813, 'N', 199.56, -340.63], // Cushing
  [76245829, 'E', -365.62, -331.09, 1], // Rockne Memorial: in the recess behind the front steps
  [76245833, 'S', 149.44, -415.76, 1], [76245833, 'S', 194.52, -414.41], // Fitzpatrick
  [152169664, 'N', 138.39, -217.25, 1], // Hayes-Healy: middle of the glass front under the porch
  [152170423, 'W', 178.33, -141.94, 1], [152170423, 'W', 181.11, -200.07], // Nieuwland
  [152170427, 'E', 161.31, 144.47, 1], // Stanford: its name is over one of the two double doors in the link to Keenan
  [152173956, 'S', -225.18, -233.66, 1], [152173956, 'S', -210.29, -224.81], // Howard
  [152173977, 'S', -278.71, -231.68, 1], // Morrissey: foot of the tower
  [152173981, 'S', -118.29, -284.18, 1], [152173981, 'N', -120.49, -229.91], // Coleman-Morse
  [198930069, 'E', -210.81, -175.98, 1], // Bond: top of the front steps
  [198932575, 'E', 369.66, -230.08, 1], // Malloy
  [198932583, 'E', 288.17, -199.11, 1], [198932583, 'E', 287.87, -192.96], // Stepan Chemistry
  [206874639, 'S', -706.68, -115.19, 1], // Carroll: south end of the glass lobby
  [594304557, 'E', -270.87, -161.1, 1], // Log Chapel
  [594304561, 'E', -260.56, -139.19, 1], [594304561, 'N', -270.95, -130.7], // Old College
  [594678479, 'W', -61.56, 64.16, 1], // Sandner
  [595094160, 'S', 107.49, -744.52, 1], [595094160, 'E', 153.89, -721.9], // Hesburgh Center
  [595099291, 'S', -67.64, -276.87, 1], [595099291, 'S', -65.04, -276.76], // Knights of Columbus
  [986070416, 'S', 590.35, 235.27, 1], // Johnson
  [986070427, 'W', 743.2, 459.25, 1], // East plant: the wide door
  [1144488451, 'W', 325.89, -1014.84, 1], // Raclin Murphy
  [1458122198, 'S', 866.7, -379.9, 1], // Shields
  [16109829, 'N', 338.58, -179.61, 1], [16109829, 'N', 342.12, -179.43], [16109829, 'S', 340.76, -204.39], [16109829, 'S', 344.29, -204.21], [16109829, 'S', 330.12, -204.95], // Radiation
  [16109842, 'W', 478.75, -273.32, 1], // Galvin
  [16214784, 'S', 81.35, 30.48, 1], [16214784, 'S', 96.12, 31.39], // St Edward's: both porches
  [16435558, 'W', 344.23, 51.79, 1], // Siegfried
  [16460773, 'E', -62.31, -221.33, 1], [16460773, 'E', -61.37, -244.51], [16460773, 'E', -63.29, -197.35], // Walsh
  [16518932, 'E', -51.52, -134.51, 1], // Sorin
  [16131680, 'S', 45.58, -9.26], [16131680, 'S', -8.27, -11.49], // Main Building: top of the two iron stairs, in place of the survey's points in the wall beside them
  // halls that have other doors in the list, but not the ones drawn by hand
  [43666502, 'W', 223.01, -665.23], [71071152, 'S', -45.73, -730.82], [76158404, 'E', 10.71, -711.4], [76235091, 'S', 85.79, -558.22], [76235091, 'W', 78.52, -548.99], [76235097, 'N', 200.87, -879.61], [76235097, 'N', 197.58, -879.77], // Mendoza, bookstore, Eck visitors, McKenna, DeBartolo Center
  [43656200, -0.863, 277.18, -519.09], [43656200, 0.949, 276.9, -512.26], [76245789, 'N', -342.02, -369.87], [76245789, 'E', -338.76, -372.72], [76245835, 'N', -188.36, -361.94, 1], [76245835, 'N', -184.31, -361.87], [76245835, 'N', -192.41, -362], [152169657, 'S', 142.19, -270.27], // DeBartolo Hall, Grojean, South Dining, Hurley
  [152173969, -2.548, 365.28, -287.94], [448525478, 'W', 597.07, -8.87], [665964202, 'W', 357.22, -895.74], [16149571, 'E', 8.68, -462.95], [16149571, 'E', 10.56, -533.59], [16379762, 'S', 611.43, -295.02], [16461612, 'W', 689.3, -324.35], // Decio, McCourtney West, Walsh Architecture, Morris Inn, Jordan, Rolfs
];
const MAIN = 16131680, SIDE = { E: 0, N: Math.PI / 2, W: Math.PI, S: -Math.PI / 2 };

export function drawnDoors(data) {
  const by = new Map(data.buildings.map((b) => [b.id, b])), l = data.doors ||= [];
  for (const [id, side, x, y, main = 0] of DRAWN) {
    const b = by.get(id); if (!b) continue; const a = typeof side === 'number' ? side : SIDE[side] + (b.ax || 0), n = [Math.cos(a), Math.sin(a)]; (b.leaves ||= []).push([x, y, ...n]); if (id === MAIN) for (let i = l.length; i--;) if (l[i][5] === id && Math.hypot(l[i][0] - x, l[i][1] - y) < 3.5) l.splice(i, 1);
    if (l.some((d) => d[5] === id && Math.hypot(d[0] - x, d[1] - y) < 1.6)) continue; // already in the list: a hall's file may register its door itself
    l.push(Object.assign([x, y, ...n, main, id], { own: true }));
  }
}

// Knights of Columbus: the survey's outline has a corner in the middle of the drawn porch. Both arches are open in the drawing: the corner gives way as far as the porch reaches, up to the wall with the doors;
// in its place stand what is drawn there, the pier between the arches, the left side wall and the wall with the doors. s along the front from the middle of the pair of doors, t outward
const KOFC = 595099291, PORCH = { x: -66.34, y: -276.82, half: 3.05 };
function porch(b, o) {
  const a = SIDE.S + (b.ax || 0), nx = Math.cos(a), ny = Math.sin(a), S = (p) => (p[1] - PORCH.y) * nx - (p[0] - PORCH.x) * ny, T = (p) => (p[0] - PORCH.x) * nx + (p[1] - PORCH.y) * ny, P = (s, t) => [PORCH.x - ny * s + nx * t, PORCH.y + nx * s + ny * t], H = PORCH.half;
  const i = o.findIndex((p) => Math.abs(S(p)) < H && T(p) > 1 && T(p) < 3); if (i < 0) return [o]; const q = [P(S(o[i]), -0.05), P(H, -0.05), P(H, T(o[i]))]; if (S(o[(i + 1) % o.length]) < S(o[i])) q.reverse(); // the outline may run either way
  const box = (s0, s1, t0, t1) => [P(s0, t0), P(s1, t0), P(s1, t1), P(s0, t1)]; return [[...o.slice(0, i), ...q, ...o.slice(i + 1)], ...(o.length > 4 ? [] : [box(-0.28, 0.28, 1.95, 2.42), box(-H - 0.35, -H, 0, 2.42), box(-H - 0.35, 0.8, -2.45, -0.05)])];
}

// A leaf that stands back in its wall: the solid boxes of the hall give way before it, as wide as a double door, so that one can walk up to it. o: corners of a box; what is left of it
const HALF = 0.85, DEEP = 4.6;
export function niche(b, o) {
  let l = b.id === KOFC ? porch(b, o) : [o]; for (const [x, y, nx, ny] of b.leaves || []) l = l.flatMap((o) => {
    const S = (q) => (q[1] - y) * nx - (q[0] - x) * ny, T = (q) => (q[0] - x) * nx + (q[1] - y) * ny, P = (s, t) => [x - ny * s + nx * t, y + nx * s + ny * t]; if (Math.min(...o.map(T)) > DEEP || Math.min(...o.map(S)) > HALF || Math.max(...o.map(S)) < -HALF) return [o];
    const out = (s) => { let m = 1e9, k = -1; for (let i = 0; i < o.length; i++) { const p = o[i], q = o[(i + 1) % o.length], a = S(p) - s, c = S(q) - s; if (a * c > 0 || a === c) continue; const t = T(p) + (T(q) - T(p)) * a / (a - c); if (t > 0.02 && t < m) { m = t; k = i; } } return [m, k]; }, [a, i] = out(-HALF), [c, k] = out(HALF);
    if (inPoly(P(0, 0.02), o, [])) { // the leaf stands in the box: a notch in the edge before it. Deeper than a porch, or across a corner: left alone
      if (i !== k || i < 0 || a > DEEP || c > DEEP) return [o]; const cut = [P(-HALF, a), P(-HALF, 0), P(HALF, 0), P(HALF, c)]; return [[...o.slice(0, i + 1), ...(S(o[i]) < S(o[(i + 1) % o.length]) ? cut : cut.reverse()), ...o.slice(i + 1)]]; }
    const t = o.map(T); if (o.length !== 4 || !(a < DEEP && c < DEEP) || Math.min(...t) < -0.3 || Math.max(...t) > DEEP) return [o]; // a box that lies across the way in: the parts on either side of it stay
    const side = (e) => o.flatMap((p, i) => { const q = o[(i + 1) % 4], a = e * S(p) - HALF, c = e * S(q) - HALF, r = a >= 0 ? [p] : []; if (a * c < 0) { const k = a / (a - c); r.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); } return r; }); return [side(-1), side(1)].filter((r) => r.length > 2); });
  return l;
}

// Raised floors before some of these doors, as drawn: [building, side, x, y of the leaf, half width, height over the building's foot, how far out it is level, steps down from there, their tread]
const FLOORS = [
  [152170423, 'W', 178.33, -141.94, 1.85, 0.6, 1.95, 3, 0.33], [152170423, 'W', 181.11, -200.07, 1.85, 0.6, 1.95, 3, 0.33], // Nieuwland
  [152173956, 'S', -210.29, -224.81, 1.2, 0.62, 1.35, 1, 0.33], // Howard
  [152169657, 'S', 142.19, -270.27, 1.9, 0.3, 1.35, 1, 0.33], // Hurley
  [152169664, 'N', 138.39, -217.25, 5.3, 0.5, 2.9, 2, 0.33], // Hayes-Healy
  [594304561, 'E', -260.56, -139.19, 0.75, 2.05, 1.6, 0, 0.33], // Old College
  [595099291, 'S', -66.34, -276.82, 3.3, 0.45, 2.79, 2, 0.4], // Knights of Columbus: the two steps the model has before the porch
];
export function leafGround(data) {
  return FLOORS.flatMap(([id, side, x, y, w, h, land, n, run]) => { const b = data.buildings.find((q) => q.id === id); if (!b) return [];
    const a = SIDE[side] + (b.ax || 0), nx = Math.cos(a), ny = Math.sin(a), R = Math.hypot(w, land + n * run), Z = baseOf(b);
    return [{ level: null, x0: x - R, x1: x + R, y0: y - R, y1: y + R, h: (px, py) => { const t = (px - x) * nx + (py - y) * ny, s = (py - y) * nx - (px - x) * ny; if (t < -0.1 || Math.abs(s) > w || t > land + n * run) return null; return Z + h - Math.max(0, Math.ceil((t - land) / run)) * 0.15; } }]; });
}
