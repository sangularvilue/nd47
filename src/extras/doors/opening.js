// Doors of halls without an interior that open all the same. Behind the leaves lies a shallow plain vestibule with a second, glazed door that stays shut: nobody sees into the empty shell, nobody falls through.
// Far off nothing of this exists: the entrance is drawn as always. Within MAKE metres the frame, the loose leaves and the vestibule are built and take its place; beyond DROP metres they are thrown away.
// Assumed, for want of a source: that the leaves swing inwards (a pointed leaf cannot swing out under its arch), and all of the vestibule: plain plaster, a stone floor, a mat, one lamp.
import * as THREE from 'three';
import { Geo } from './geo.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DEEP, SIDE } from '../../signature/openings.js';
import { KITS } from './kits.js';
import { furnishPanes } from '../../masonry.js';

export const MAKE = 25, HIDE = 29, DROP = 60; // SIDE: from the opening to the side walls, as Door.fixedSegs() in engine/doors.js has it
// clear opening of each kit before it is drawn out sideways: half its width, its height, the plane of the leaves' backs
export const CLEAR = { gothicGrand: [1.05, 2.66, 0.01], gothic: [0.62, 2.48, 0.01], sash: [0.875, 2.16, 0.005], modernGrand: [0.98, 2.34, 0.08], modern: [0.93, 2.37, 0.08] };

const E = (rough, glow = 0, metal = 0) => [metal, rough, glow, 0], WALL = [0.60, 0.52, 0.40], // finishes: the wall, its lower part and how high that goes, the rail on it, the skirting and its height
  LOOK = { tile: { wall: [0.60, 0.545, 0.45], low: [0.27, 0.15, 0.095], dado: 1.14, rough: 0.35, rail: [0.17, 0.09, 0.055], foot: [0.12, 0.085, 0.055], K: 0.10 }, wood: { wall: [0.62, 0.575, 0.49], low: [0.62, 0.575, 0.49], dado: 0.92, rough: 0.95, rail: [0.20, 0.105, 0.05], foot: [0.20, 0.105, 0.05], K: 0.17 }, light: { wall: [0.56, 0.565, 0.555], low: [0.40, 0.47, 0.46], dado: 2.05, rough: 0.12, rail: [0.10, 0.10, 0.105], foot: [0.10, 0.10, 0.105], K: 0.08 } },
  CEIL = [0.62, 0.56, 0.46], FLOOR = [0.21, 0.185, 0.15], MAT = [0.035, 0.034, 0.033], RIB = [0.068, 0.065, 0.062];
// The room behind an opening, in the frame of the entrance (x right seen from outside, y up from the threshold, z out). w: half the opening, top(x): its head, back: the wall it is cut into, from: how far the room begins behind z = 0
export function vestibule({ w, high, top = () => high, z = -0.005, foot = 0, side = SIDE, frame = null, reach = null, mate = null, step = false, finish = 'tile', view = [5, 0.8], deep = DEEP, wood = [0.13, 0.07, 0.035], metal = 0 }) {
  const M = new Geo(), G = new Geo(), X = w + side, B = z - deep, H = high + 0.24, n = 10, Q = LOOK[finish], K = Q.K, D = Q.dado, tile = finish === 'tile', light = finish === 'light';
  // light falls off from the lamp under the ceiling: brighter at the top and in the middle of the depth
  const lit = (x, y, d) => 0.05 + 0.30 / (1 + 0.55 * ((x * x) + (H - y) ** 2 + (d - (z + B) / 2) ** 2)), wall = (a, b, c, d, col = Q.wall, rough = 0.95) => M.quad(a, b, c, d, { c: col, e: [a, b, c, d].map((p) => E(rough, lit(...p))) });
  const N = 3, cells = (f) => { for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const v = (k) => (k ? D + (H - D) * (k - 1) / (N - 1) : K), u = (k) => k / N; f(u(i), u(i + 1), v(j), v(j + 1)); } };
  cells((p, q, y0, y1) => { const a = B + (z - B) * p, b = B + (z - B) * q, m = y0 < D - 0.01 ? [Q.low, Q.rough] : []; wall([-X, y0, b], [-X, y0, a], [-X, y1, a], [-X, y1, b], ...m); wall([X, y0, a], [X, y0, b], [X, y1, b], [X, y1, a], ...m); });
  // on both side walls: a strip [z from, z to] x [y from, y to] standing o before the wall
  const strip = (z0, z1, y0, y1, o, col, rough) => { for (const s of [-1, 1]) { const x = s * (X - o); s < 0 ? wall([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1], col, rough) : wall([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], col, rough); } };
  strip(B, z, D - 0.045, D + 0.035, 0.012, Q.rail, 0.5); if (tile) for (let i = 1; i < 4; i++) strip(B, z, K + (D - K) * i / 4 - 0.005, K + (D - K) * i / 4 + 0.005, 0.003, [0.16, 0.12, 0.09], 0.9); if (light) for (const f of [0.02, 0.35, 0.68, 0.98]) strip(B + (z - B) * f - 0.02, B + (z - B) * f + 0.02, K, D, 0.012, Q.rail, 0.4);
  for (const s of [-1, 1]) { const x = s * X, i = s * (X - 0.018), l = s < 0 ? [[i, 0, z], [i, 0, B], [i, K, B], [i, K, z]] : [[i, 0, B], [i, 0, z], [i, K, z], [i, K, B]]; wall(...l, Q.foot, 0.5); wall([Math.min(x, i), K, z], [Math.max(x, i), K, z], [Math.max(x, i), K, B], [Math.min(x, i), K, B], Q.foot, 0.5); }
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = -X + 2 * X * i / N, b = a + 2 * X / N, c = B + (z - B) * j / N, d = c + (z - B) / N; wall([a, H, c], [b, H, c], [b, H, d], [a, H, d], CEIL); wall([a, foot, d], [b, foot, d], [b, foot, c], [a, foot, c], FLOOR, 0.55); }
  // the side towards the street, seen on the way out: plaster round the opening
  for (const s of [-1, 1]) { const a = s < 0 ? -X : w, b = s < 0 ? -w : X; if (tile) { wall([b, 0, z], [a, 0, z], [a, D, z], [b, D, z], Q.low, Q.rough); wall([b, D, z], [a, D, z], [a, H, z], [b, H, z]); } else wall([b, 0, z], [a, 0, z], [a, H, z], [b, H, z]); if (finish === 'wood') { const e = s * (w + 0.09), g = Math.min(e, s * w), h = Math.max(e, s * w); wall([h, 0, z - 0.012], [g, 0, z - 0.012], [g, high, z - 0.012], [h, high, z - 0.012], Q.rail, 0.5); } }
  for (let i = 0; i < n; i++) { const a = -w + 2 * w * i / n, b = a + 2 * w / n; wall([b, top(b), z], [a, top(a), z], [a, H, z], [b, H, z]); }
  // keeps the sun out, unseen: the front wall runs on past its corners, where a thin line of light came in, and a sheet stands behind the inner panes, turned to the back
  const over = 0.18; wall([X, H, z], [-X, H, z], [-X, H + over, z], [X, H + over, z]); for (const [a, b] of [[-X - over, -X], [X, X + over]]) wall([b, 0, z], [a, 0, z], [a, H + over, z], [b, H + over, z]); wall([X, 0, B - 0.03], [-X, 0, B - 0.03], [-X, H, B - 0.03], [X, H, B - 0.03]); for (const s of [-1, 1]) { const x = s * (X + 0.07); wall([x, -over, B], [x, -over, z], [x, H + over, z], [x, H + over, B]); } // a second sheet behind each side wall, from under the floor to over the ceiling: the skirting stands nearer to the wall than the shadows are exact, and had a bright edge
  if (z < -0.06) wall([X, high + 0.02, z + 0.05], [-X, high + 0.02, z + 0.05], [-X, H + over, z + 0.05], [X, H + over, z + 0.05]); // and one before the front wall, over the leaves of a hall's own door
  // a surround drawn for the street only: plaster up to its frame, reach metres out, and round a plain one ([half its width, its height, how far out]) a one-sided back that nobody outside sees
  if (reach != null) { wall([-w, 0, reach], [w, 0, reach], [w, 0, z], [-w, 0, z], FLOOR, 0.95); wall([-w, high, z], [w, high, z], [w, high, reach], [-w, high, reach]); wall([-w, 0, reach], [-w, 0, z], [-w, high, z], [-w, high, reach]); wall([w, 0, z], [w, 0, reach], [w, high, reach], [w, high, z]); }
  if (frame) { const [q, t, o] = frame; wall([w, high, o], [-w, high, o], [-w, t, o], [w, t, o]); for (const s of [-1, 1]) { const a = s < 0 ? -q : w, b = s < 0 ? -w : q; wall([b, 0, o], [a, 0, o], [a, t, o], [b, t, o]); } }
  if (step) { const o = -0.035; wall([-w, 0, o], [w, 0, o], [w, 0, z], [-w, 0, z], FLOOR, 0.95); wall([-w, -0.12, o], [w, -0.12, o], [w, 0, o], [-w, 0, o], FLOOR, 0.95); } // the floor runs on under the leaves of a hall's own door
  if (mate) { const e = Math.sign(mate), [a, b] = [Math.min(mate, e * (w + 0.02)), Math.max(mate, e * (w + 0.02))]; const o = z + 0.006; wall([b, 0, o], [a, 0, o], [a, high, o], [b, high, o]); } // the portal next door stands a hand's breadth across this opening (Keenan and Stanford): plaster over it, or it shows as a dark slit beside the leaf
  // the mat, and the lamp: a shallow bowl of glass in a metal ring
  if (foot) wall([-X, 0, z], [X, 0, z], [X, foot, z], [-X, foot, z], FLOOR, 0.55);
  const y = foot + 0.012, m0 = z - 0.45, m1 = B + 0.75, mw = Math.min(w, 0.9); M.box(-mw, mw, foot, y, m1, m0, { c: MAT, e: E(0.95, 0.02) }, 0, 'b'); for (let q = m1 + 0.05; q < m0 - 0.03; q += 0.09) M.quad([-mw + 0.04, y + 0.002, q + 0.024], [mw - 0.04, y + 0.002, q + 0.024], [mw - 0.04, y + 0.002, q], [-mw + 0.04, y + 0.002, q], { c: RIB, e: E(0.8, 0.04) });
  const c = (z + B) / 2, R = 0.17, k = 16, P = (r, h, i) => [Math.cos(i / k * 2 * Math.PI) * r, h, c + Math.sin(i / k * 2 * Math.PI) * r]; for (let i = 0; i < k; i++) { M.quad(P(R, H - 0.05, i), P(R, H - 0.05, i + 1), P(0.1, H - 0.1, i + 1), P(0.1, H - 0.1, i), { c: [1, 0.80, 0.54], e: E(0.6, 2.2) }); M.quad(P(0.1, H - 0.1, i), P(0.1, H - 0.1, i + 1), P(0, H - 0.115, i), P(0, H - 0.115, i), { c: [1, 0.80, 0.54], e: E(0.6, 2.4) }); M.quad(P(R + 0.015, H, i), P(R + 0.015, H, i + 1), P(R + 0.015, H - 0.05, i + 1), P(R + 0.015, H - 0.05, i), { c: [0.2, 0.15, 0.08], e: E(0.35, 0, 1) }); }
  // the inner door: two leaves of glass in a frame with sidelights to the walls, a plastered head over it
  const d = Math.min(0.95, X - 0.12), h = Math.min(2.2, high), F = (x0, x1, y0, y1, t = 0.05) => M.box(x0, x1, y0, y1, B, B + t, { c: wood, e: [0, 1, 2, 3].map(() => E(0.45, 0.12, metal)) }, 0, 'b'), pane = (x0, x1, y0, y1) => G.quad([x0, y0, B + 0.02], [x1, y0, B + 0.02], [x1, y1, B + 0.02], [x0, y1, B + 0.02], { c: [1, 1, 1], e: [-1, view[0], view[1], 0.1] });
  wall([-X, h, B], [X, h, B], [X, H, B], [-X, H, B]); F(-X, X, h - 0.07, h + 0.03, 0.07); for (const s of [-1, 1]) { const o = (a, b) => (s < 0 ? [-b, -a] : [a, b]); F(...o(d, X), 0, h - 0.02); F(...o(0.004, 0.10), 0.01, h - 0.02); F(...o(d - 0.10, d - 0.004), 0.01, h - 0.02); F(...o(0.10, d - 0.10), 0.01, 0.24); F(...o(0.10, d - 0.10), h - 0.18, h - 0.02); pane(...o(0.10, d - 0.10), 0.24, h - 0.18); const [p, q] = o(0.045, 0.06); M.box(p, q, 0.95, 1.3, B + 0.085, B + 0.10, { c: [0.6, 0.58, 0.54], e: E(0.3, 0.05, 1) }); for (const v of [0.97, 1.27]) M.box(p, q, v, v + 0.014, B + 0.05, B + 0.085, { c: [0.6, 0.58, 0.54], e: E(0.3, 0.05, 1) }); }
  return { metal: M, glass: G };
}
// leaf i with a back: the back of the other one (a single leaf: its own) turned round, without its panes, which are clear from within; and its two upright edges
export function backed(O, i, far) {
  const Q = O.leaves[i], n = O.leaves.length, turn = new THREE.Matrix4().makeScale(-1, 1, -1).setPosition(0, 0, 2 * O.z + 0.045), out = { wood: new Geo(), metal: new Geo(), glass: Q.glass }, id = new THREE.Matrix4();
  for (const p of ['wood', 'metal']) { out[p].merge(Q[p], id); out[p].merge(far.leaves[n - 1 - i][p], turn); }
  const w = O.half - 0.005, X = n === 1 ? [-w, w] : i ? [0.005, w] : [-w, -0.005], g = Q.wood.p.length ? out.wood : out.metal, o = Q.wood.p.length ? { c: [0.6, 0.6, 0.6] } : { c: [0.036, 0.029, 0.023], e: E(0.36, 0, 0.75) }, z0 = O.z, z1 = O.z + 0.045;
  for (const [x, s] of [[X[0], -1], [X[1], 1]]) { const y = O.top(x) - 0.01, a = [x, 0.018, z0], b = [x, 0.018, z1], c = [x, y, z1], d = [x, y, z0]; s < 0 ? g.quad(a, b, c, d, o) : g.quad(b, a, d, c, o); }
  if (Q.wood.p.length) for (let k = 0; k < 10; k++) { const a = X[0] + (X[1] - X[0]) * k / 10, b = a + (X[1] - X[0]) / 10, p = O.top(a) - 0.008, q = O.top(b) - 0.008; g.quad([a, p, z1], [b, q, z1], [b, q, z0], [a, p, z0], o); } // the arched top edge, seen when the leaf stands open
  return out;
}

const P4 = ['stone', 'wood', 'metal', 'glass'];
// One opening door. s: a spot of doors.js, or { x, y, nx, ny, t, floor, m, half, high, z, leaf } of a hall that draws its own (leaf: its two loose leaves, src/signature/eastparts.js portal())
// make(kind) -> { frame, leaves, half, high, z, top }; mats: the materials of the portals; glass: the pane with the photographed hall behind it
export class Opening {
  constructor({ s, wide = 1, make = null, mats, glass, inner, oak, engine, group, own = null, swing = 'in' }) {
    Object.assign(this, { s, wide, make, mats, glass, inner, oak, group, own, root: null, shown: false, panes: [], boards: [], far: [] });
    const [w, h, z] = own ? [own.half, own.high, 0] : CLEAR[s.kit], hw = w * wide, n = own ? own.n || 2 : /^gothic$/.test(s.kit) ? 1 : 2; this.n = n; this.z = z; this.hw = hw;
    // hinges: left and right jamb in the plane of the leaves
    this.hinges = (n === 2 ? [-1, 1] : [-1]).map((e) => new THREE.Vector3(s.x + s.t[0] * e * hw + s.nx * z, 0, -(s.y + s.t[1] * e * hw + s.ny * z))); this.pivots = this.hinges.map((p) => { const g = new THREE.Group(); g.position.copy(p); return g; });
    this.door = engine.registerDoor({ name: s.name || 'hall ' + s.id, x: s.x + s.nx * z, y: s.y + s.ny * z, out: [s.nx, s.ny], width: hw * 2, height: h, leaves: n, hinge: 'left', swing, max: 90, hold: 1.4, pocket: (s.deep ?? DEEP) + 0.05, beside: s.side, recess: own ? own.recess || 0 : KITS[s.kit].depth - z, meshes: this.pivots });
    engine.addGround(pocketGround(s, hw, z)); if (own) for (const p of this.pivots) { p.visible = false; group.add(p); }
  }
  // the leaves of a hall that draws its own: parts[i][k] are builders, mats[k] their materials. Far off both leaves are one piece a material
  leaves(parts, mats, base) {
    for (const k of Object.keys(mats)) { const l = parts.map((p) => { if (!p[k].count) return null; const g = p[k].build().translate(0, base, 0); return k === 'glass' && !g.attributes.aPane ? furnishPanes(g) : g; }); if (!l.some(Boolean)) continue; const put = (g, at) => { const m = new THREE.Mesh(g, mats[k]); g.computeBoundingSphere(); m.castShadow = m.receiveShadow = true; at.add(m); return m; };
      this.far.push(put(mergeGeometries(l.filter(Boolean)), this.group)); l.forEach((g, i) => { if (!g) return; const h = this.pivots[i].position, m = put(g.translate(-h.x, 0, -h.z), this.pivots[i]); if (k === 'glass') this.panes.push(m); }); }
  }
  part(geo, m, at, cast) { // one-off InstancedMesh: the very programs of the portals, and the same grain and stains, which they take from the instance
    const q = new THREE.InstancedMesh(geo.build(), m, 1); q.setMatrixAt(0, this.s.m); q.frustumCulled = false; q.userData.instances = {}; q.receiveShadow = m !== this.glass && m !== this.inner; q.castShadow = cast; at.add(q); this.meshes.push(q); return q;
  }
  build() {
    this.meshes = []; const root = this.root = new THREE.Group(); root.name = 'opening'; let O = null;
    if (this.make) { O = this.make(0, true); const far = this.make(2, true); for (const p of P4) if (O.frame[p].p.length) this.part(O.frame[p], p === 'glass' ? this.glass : this.mats[p], root, p === 'stone' || p === 'metal');
      this.loose = O.leaves.map((_, i) => { const g = new THREE.Group(); g.position.copy(this.hinges[i]).negate(); this.pivots[i].add(g); const L = backed(O, i, far); for (const p of ['wood', 'metal', 'glass']) if (L[p].p.length) { const q = this.part(L[p], p === 'glass' ? this.glass : this.mats[p], g, p === 'metal'); if (p === 'glass') this.panes.push(q); if (p === 'wood') this.boards.push(q); } return g; }); for (const p of this.pivots) root.add(p); }
    const s0 = this.s, bronze = /^modern/.test(this.s.kit || ''), V = vestibule({ w: O ? O.half : this.hw, high: O ? O.high : this.own.high, top: O?.top, z: O ? (bronze ? -0.056 : -0.005) : -(this.own.back || 0.06) - 0.006, reach: O ? (bronze ? 0.041 : null) : this.own.back ? -0.05 : null, frame: s0.kit === 'modern' ? [KITS.modern.hw - 0.03, KITS.modern.top - 0.1, 0.16] : null, mate: s0.mate, step: !O, foot: this.s.foot, side: (s0.side ?? SIDE) / this.wide, finish: s0.finish, deep: s0.deep, view: s0.view, wood: bronze ? [0.036, 0.029, 0.023] : s0.finish === 'light' ? [0.07, 0.066, 0.062] : this.own?.wood, metal: bronze ? 0.75 : 0 }); this.part(V.metal, this.mats.metal, root, true); /* throws a shadow, or the sun shines in through walls that are only drawn from outside */ this.part(V.glass, this.inner, root, false);
    this.group.add(root); this.tris = this.meshes.reduce((n, q) => n + q.geometry.attributes.position.count / 3, 0);
  }
  drop() { for (const q of this.meshes) { q.geometry.dispose(); q.dispose(); } for (const g of this.loose || []) g.removeFromParent(); this.group.remove(this.root); this.root = this.loose = null; this.meshes = []; this.boards = []; if (!this.own) this.panes = []; this.shown = false; }
  // the eye at (x, h, z). True when what is shown has changed
  near(cam) {
    const s = this.s, was = this.shown, d = Math.hypot(s.x - cam.x, s.y + cam.z, s.floor - cam.y); if (d > DROP) { if (this.root) this.drop(); this.shown = false; if (was && this.own) { for (const p of this.pivots) p.visible = false; for (const m of this.far) m.visible = true; } return was; }
    this.shown = d < MAKE || (was && (d < HIDE || this.door.openness > 0)); if (this.shown && !this.root) this.build(); if (this.root) { this.root.visible = this.shown; const outside = (cam.x - s.x) * s.nx + (-cam.z - s.y) * s.ny > this.z; for (const p of this.panes) p.visible = outside; for (const b of this.boards) { b.material = outside ? this.mats.wood : this.oak; b.castShadow = !outside; /* no sun through a shut door */ } } /* the photographed hall in the panes is for whoever stands outside, the light of the lamp on the oak for whoever stands within */
    if (was !== this.shown && this.own) { for (const p of this.pivots) p.visible = this.shown; for (const m of this.far) m.visible = !this.shown; } return was !== this.shown;
  }
}
// the floor of a vestibule for whoever walks in: level with the threshold
export function pocketGround(s, hw, z) {
  const X = hw + (s.side ?? SIDE), c = [[-X, s.front ?? 0.2], [X, s.front ?? 0.2], [-X, z - (s.deep ?? DEEP) - 0.1], [X, z - (s.deep ?? DEEP) - 0.1]].map(([u, o]) => [s.x + s.t[0] * u + s.nx * o, s.y + s.t[1] * u + s.ny * o]), xs = c.map((p) => p[0]), ys = c.map((p) => p[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), h: (x, y) => { const dx = x - s.x, dy = y - s.y, o = dx * s.nx + dy * s.ny, u = dx * s.t[0] + dy * s.t[1]; return Math.abs(u) <= X && o <= (s.front ?? 0.2) && o >= z - (s.deep ?? DEEP) - 0.1 ? s.floor + (o < z - 0.05 ? s.foot || 0 : 0) : null; } };
}
