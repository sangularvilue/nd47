// Leaves of the Basilica's south doors: honey oak with black carved trim, finished on both faces. This file only makes them; src/extras/basilica.js hangs them.
//   leafParts(side)            -> { wood, metal } geometries (position, normal, color, uv, aExt)
//   basilicaLeaf(side, tex)    -> Group with the stage-lit materials of this folder (tex from loadDoorTextures)
// side -1 = west leaf (hinge at u = -1.5), +1 = east leaf (hinge at u = +1.5). Origin: hinge line at floor level, middle of the thickness; x = u, y up, z = v (out of the church).
// All heights are above the FLOOR (campus datum 0.93): head 3.55 at the hinge, 3.87 where the leaves meet.
import * as THREE from 'three';
import { Geo, extrude, foil } from './geo.js';
import { stainedOak, metalwork } from './materials.js';

export const LEAF = { w: 1.5, h0: 3.55, h1: 3.87, d: 0.07, floor: 0.93, v: 47.8 };
export const BLACK = { c: [0.014, 0.012, 0.011], e: [0, 0.34, 0, 0] }, HONEY = [1.0, 0.62, 0.27], RUSSET = [0.62, 0.27, 0.105], DARKOAK = [0.30, 0.135, 0.06];
const mul = (c, k) => c.map((v) => v * k);

// pointed arch, foot to foot over the apex: right springing first, so "across" of a sweep points out of the opening
export function lancet(cx, hw, y0, ys, rise, n = 9) {
  const k = rise / hw, c = (k * k - 1) / 2, R = 1 + c, A = Math.acos(c / R), h = []; if (y0 < ys) h.push([hw, y0]);
  for (let i = 0; i <= n; i++) { const a = A * i / n; h.push([(-c + R * Math.cos(a)) * hw, ys + R * Math.sin(a) * hw]); } h[h.length - 1][0] = 0;
  return [...h, ...h.slice(0, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [cx + x, y]);
}
// the same line broken into k foils whose cusps reach `d` into the opening (the opening lies to the left of the path)
export function lobed(path, k, d, per = 8) {
  const L = [0]; for (let i = 1; i < path.length; i++) L.push(L[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])); const T = L[L.length - 1], out = [], N = k * per; let j = 0;
  for (let i = 0; i <= N; i++) { const s = T * i / N; while (j < path.length - 2 && L[j + 1] < s) j++; const a = path[j], b = path[j + 1], l = L[j + 1] - L[j] || 1, f = (s - L[j]) / l, q = d * (1 - Math.abs(Math.sin(Math.PI * i / per))) ** 1.4, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l; out.push([a[0] + (b[0] - a[0]) * f - ty * q, a[1] + (b[1] - a[1]) * f + tx * q]); }
  return out;
}
export const shapeOf = (pts, holes = []) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); s.holes = holes.map((h) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))); return s; };
export const plate = (g, outer, holes, z, t, o, bevel = 0.004) => g.add(extrude(shapeOf(outer, holes), t, bevel, 1, 4), o, new THREE.Matrix4().makeTranslation(0, 0, z));
// flat board; the grain runs up (default) or across
export function board(g, pts, z, c, across = false, seed = 0) { const u = ([x, y]) => (across ? [y + seed * 0.37, x + seed * 0.61] : [x + seed * 0.37, y + seed * 0.61]); g.quad(...pts.map(([x, y]) => [x, y, z]), { c, u: pts.map(u) }); }
const field = (g, pts, z, c) => { const s = new THREE.ShapeGeometry(shapeOf(pts)); s.translate(0, 0, z); g.add(s, { c }); };
const BEAD = (w, h) => [[-w, -0.004], [-w, h * 0.55], [-w * 0.72, h * 0.95], [-w * 0.4, h], [-w * 0.18, h * 0.7], [0, h * 0.62], [w * 0.16, h * 0.25], [w * 0.2, -0.004]];
export const mould = (g, path, w, h, z, o = BLACK, closed = true) => { let a = 0; for (let i = 0; i < path.length; i++) { const p = path[i], q = path[(i + 1) % path.length]; a += p[0] * q[1] - q[0] * p[1]; } g.sweep(a > 0 === closed || !closed ? path : path.slice().reverse(), BEAD(w, h).map(([x, y]) => [-x, y + z]).reverse(), o, { closed, caps: !closed }); };

// one face of a leaf in door coordinates: t = distance from the meeting line, drawn looking at +z
function face(K, z, inside) {
  const W = K.wood, B = K.metal, { w, h0, h1 } = LEAF, top = (t) => h1 + (h0 - h1) * t / w, hc = inside ? [0.60, 0.27, 0.115] : HONEY, pc = inside ? [0.40, 0.165, 0.07] : RUSSET, a = 0.012, b = w - 0.008, y0 = 0.012;
  // stiles and rails, each its own piece of wood
  const rail = (t0, t1, y, yb, s, c = 1) => board(W, [[t0, y], [t1, y], [t1, yb], [t0, yb]], z, mul(hc, c), true, s);
  board(W, [[a, y0], [0.205, y0], [0.205, top(0.205) - 0.004], [a, top(a) - 0.004]], z, mul(hc, 0.96), false, 1); board(W, [[1.30, y0], [b, y0], [b, top(b) - 0.004], [1.30, top(1.30) - 0.004]], z, mul(hc, 1.03), false, 2);
  rail(0.205, 1.30, y0, 0.45, 3); rail(0.205, 1.30, 0.45, 1.20, 4, 0.97); rail(0.205, 1.30, 1.20, 1.50, 5, 1.04); board(W, [[0.70, 1.50], [0.84, 1.50], [0.84, 3.04], [0.70, 3.04]], z, hc, false, 6); board(W, [[0.205, 1.50], [0.70, 1.50], [0.70, 3.04], [0.205, 3.04]], z, hc, false, 7); board(W, [[0.84, 1.50], [1.30, 1.50], [1.30, 3.04], [0.84, 3.04]], z, hc, false, 8);
  rail(0.205, 1.30, 3.04, 3.20, 9, 1.02); board(W, [[0.205, 3.20], [1.30, 3.20], [1.30, top(1.30) - 0.004], [0.205, top(0.205) - 0.004]], z, hc, true, 10);
  for (const [p, q] of [[[0.205, y0], [0.205, top(0.205)]], [[1.30, y0], [1.30, top(1.30)]], [[0.205, 1.20], [1.30, 1.20]], [[0.205, 3.04], [1.30, 3.04]]]) { const v = p[0] === q[0]; W.quad([p[0] - (v ? 0.0015 : 0), p[1] - (v ? 0 : 0.0015), z + 0.0006], [q[0] + (v ? 0.0015 : 0), (v ? p[1] : q[1] - 0.0015), z + 0.0006], [q[0] + (v ? 0.0015 : 0), q[1] + (v ? 0 : 0.0015), z + 0.0006], [p[0] - (v ? 0.0015 : 0), v ? q[1] : p[1] + 0.0015, z + 0.0006], { c: mul(hc, 0.35) }); }
  // raking panel under the head
  { const o = [[0.235, 3.225], [1.255, 3.225], [1.255, 3.345], [0.235, 3.585]]; field(W, o, z + 0.003, pc);
    mould(B, o, 0.052, 0.034, z); const L = lobed([[1.20, 3.318], [0.29, 3.528]], 5, 0.030), F = lobed([[0.29, 3.275], [1.20, 3.275]], 7, 0.016, 6); plate(B, o, [[...F, ...L]], z + 0.003, 0.014, BLACK, 0.003); }
  // paired lancets with a gablet at the foot
  for (const c of [0.475, 1.075]) {
    const o = lancet(c, 0.225, 1.52, 2.62, 0.385, 8), i = lancet(c, 0.170, 1.56, 2.62, 0.30, 8); field(W, o, z + 0.003, pc); mould(B, o, 0.055, 0.040, z);
    const arc = i.slice(1, -1), head = lobed(arc, 5, 0.042); plate(B, lancet(c, 0.224, 2.56, 2.62, 0.384, 8), [[[c + 0.166, 2.575], ...head, [c - 0.166, 2.575]]], z + 0.003, 0.015, BLACK, 0.003);
    const gab = [[c + 0.172, 1.755], [c, 1.885], [c - 0.172, 1.755]]; plate(B, [[c - 0.224, 1.54], [c + 0.224, 1.54], [c + 0.224, 1.72], ...gab, [c - 0.224, 1.72]], [[[c + 0.128, 1.565], ...lobed(lancet(c, 0.128, 1.60, 1.66, 0.150, 6), 5, 0.030), [c - 0.128, 1.565]]], z + 0.003, 0.018, BLACK, 0.004);
    B.sweep([[c + 0.18, 1.758], [c, 1.895], [c - 0.18, 1.758]], [[-0.012, z], [-0.012, z + 0.026], [0.010, z + 0.026], [0.010, z]], BLACK, { caps: true });
    for (const [x, y] of [[c, 1.905], [c - 0.10, 1.835], [c + 0.10, 1.835]]) B.add(new THREE.OctahedronGeometry(0.018, 0), BLACK, new THREE.Matrix4().makeTranslation(x, y, z + 0.022));
    plate(B, [[c - 0.262, 1.505], [c - 0.10, 1.505], [c, 1.462], [c + 0.10, 1.505], [c + 0.262, 1.505], [c + 0.262, 1.545], [c - 0.262, 1.545]], [], z, 0.045, BLACK, 0.008);
  }
  // gable near the foot, quarter panels in the corners above it
  { const o = [[0.235, 0.46], [1.265, 0.46], [1.265, 0.70], [0.75, 1.045], [0.235, 0.70]]; field(W, o, z + 0.003, pc); mould(B, o, 0.055, 0.038, z);
    const mid = lobed(lancet(0.75, 0.165, 0.50, 0.66, 0.26, 6), 5, 0.036), side = (c) => lobed([[c + 0.13, 0.50], [c + 0.13, 0.62], [c, 0.745], [c - 0.13, 0.62], [c - 0.13, 0.50]].map(([x, y]) => [x, Math.min(y, 0.69 + 0.62 * (0.515 - Math.abs(x - 0.75)) - 0.05)]), 4, 0.026);
    plate(B, o, [mid, side(0.44), side(1.06)], z + 0.003, 0.016, BLACK, 0.004); plate(B, [[0.205, 0.445], [1.295, 0.445], [1.295, 0.485], [0.205, 0.485]], [], z, 0.044, BLACK, 0.008);
    for (const m of [0, 1]) { const q = [[0.30, 0]]; for (let i = 0; i <= 6; i++) { const t = (-24 + 48 * i / 6) * Math.PI / 180; q.push([0.30 - 0.30 * Math.cos(t), 0.36 * Math.sin(t)]); } const P = q.map(([x, y]) => [m ? 1.5 - (x + 0.232) : x + 0.232, y + 1.035]); field(W, P, z + 0.003, pc); mould(B, P, 0.036, 0.032, z);
      const f = foil(m ? 1.5 - 0.352 : 0.352, 1.035, 0.062, 3, 5, m ? Math.PI : 0); plate(B, P, [f], z + 0.003, 0.012, BLACK, 0.002); } }
  // ring pull outside; kick plate and closer inside
  if (!inside) { const x = 0.72, y = 1.34, IR = { c: [0.018, 0.018, 0.02], e: [0.3, 0.45, 0, 0] }; plate(B, [[x - 0.045, y + 0.0], [x + 0.045, y + 0.0], [x + 0.045, y + 0.09], [x, y + 0.125], [x - 0.045, y + 0.09]], [], z, 0.012, IR); plate(B, [[x - 0.014, y - 0.12], [x + 0.014, y - 0.12], [x + 0.014, y + 0.02], [x - 0.014, y + 0.02]], [], z + 0.008, 0.012, IR); plate(B, [[x - 0.045, y - 0.075], [x + 0.045, y - 0.075], [x + 0.045, y - 0.05], [x - 0.045, y - 0.05]], [], z + 0.008, 0.012, IR); B.tube(Array.from({ length: 22 }, (_, i) => { const t = i / 22 * Math.PI * 2; return [x + Math.cos(t) * 0.085, y - 0.055 + Math.sin(t) * 0.085, z + 0.030]; }), 0.0085, IR, 7, true); }
  else { plate(B, [[0.03, 0.02], [w - 0.03, 0.02], [w - 0.03, 0.24], [0.03, 0.24]], [], z, 0.004, { c: [0.012, 0.012, 0.013], e: [0.1, 0.4, 0, 0] }, 0.001); B.box(0.98, 1.34, 3.33, 3.47, z, z + 0.075, { c: [0.03, 0.022, 0.017], e: [0.2, 0.4, 0, 0] }, 0.008); B.box(0.045, 0.085, 0.92, 1.42, z + 0.045, z + 0.065, { c: [0.03, 0.025, 0.02], e: [0.5, 0.4, 0, 0] }, 0.006); for (const y of [0.96, 1.38]) B.box(0.05, 0.08, y - 0.015, y + 0.015, z, z + 0.05, { c: [0.03, 0.025, 0.02], e: [0.5, 0.4, 0, 0] }); }
}
// copy of a Geo under x -> sx * x + dx, z -> sz * z, keeping faces outward
function place(to, from, sx, dx, sz) {
  const n = from.p.length / 9, flip = sx * sz < 0;
  for (let i = 0; i < n; i++) for (const k of flip ? [0, 2, 1] : [0, 1, 2]) { const j = i * 3 + k; to.vert([from.p[j * 3] * sx + dx, from.p[j * 3 + 1], from.p[j * 3 + 2] * sz], [from.n[j * 3] * sx, from.n[j * 3 + 1], from.n[j * 3 + 2] * sz], from.c.slice(j * 3, j * 3 + 3), from.u.slice(j * 2, j * 2 + 2), from.e.slice(j * 4, j * 4 + 4)); }
}
export function leafGeos(side) {
  const out = { wood: new Geo(), metal: new Geo() }, half = LEAF.d / 2, { w, h0, h1 } = LEAF;
  for (const inside of [false, true]) { const K = { wood: new Geo(), metal: new Geo() }; face(K, half, inside); for (const k of ['wood', 'metal']) place(out[k], K[k], side, -side * w, inside ? -1 : 1); }
  const E = new Geo(), c = mul(HONEY, 0.7), a = 0.012, b = w - 0.008, y0 = 0.012, ya = h1 - 0.007, yb = h0 - 0.003; // edges
  E.quad([a, y0, -half], [a, y0, half], [a, ya, half], [a, ya, -half], { c }); E.quad([b, y0, half], [b, y0, -half], [b, yb, -half], [b, yb, half], { c }); E.quad([a, ya, half], [b, yb, half], [b, yb, -half], [a, ya, -half], { c }); E.quad([a, y0, -half], [b, y0, -half], [b, y0, half], [a, y0, half], { c }); place(out.wood, E, side, -side * w, 1);
  return out;
}
export const leafParts = (side) => { const g = leafGeos(side); return { wood: g.wood.build(), metal: g.metal.build() }; };
export function basilicaLeaf(side, tex) {
  const p = leafParts(side), g = new THREE.Group(); g.name = 'basilica-leaf';
  for (const m of [new THREE.Mesh(p.wood, stainedOak(tex, 0xffffff)), new THREE.Mesh(p.metal, metalwork(tex))]) { m.castShadow = m.receiveShadow = true; g.add(m); } return g;
}
