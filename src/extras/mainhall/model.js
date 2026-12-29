// The rooms themselves: one mesh for everything fixed, a few instanced pieces (balusters, globes, brackets), the window glass apart. Kinds of surface: K, drawn in shade.js.
import * as THREE from 'three';
import { Mesher, Wall, lathe, T as at, V } from '../basilica/kit.js';
import { R, RING, DOME, Y, HALL, C, DOOR as D, SIDES, oct, into, lens, sconces, hanging, STAIR as Q, well } from './plan.js';

export const K = { plain: 0, wall: 1, wood: 2, woodv: 3, tile: 4, ceil: 5, frieze: 6, gilt: 7, dome: 8, leaf: 9, board: 10, damask: 11, hall: 12, print: 13, spandrel: 14, glow: 15, metal: 16, relief: 18, notice: 17, mat: 19, arrow: 20, clock: 21 };
const col = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const M = {
  rose: { k: K.wall, c: col('#ad877b'), r: 0.8 }, cream: { k: K.wall, c: col('#cbbd9e'), r: 0.72 }, straw: { k: K.wall, c: col('#b7a67e'), r: 0.7 }, mauve: { k: K.wall, c: col('#ab93a0'), r: 0.8 }, white: { k: K.plain, c: col('#d9d3cb'), r: 0.62 }, pale: { k: K.plain, c: col('#b8ad97'), r: 0.62 },
  oak: { k: K.wood, c: col('#5a3620'), r: 0.34 }, oakv: { k: K.woodv, c: col('#5a3620'), r: 0.34 }, dark: { k: K.wood, c: col('#3d2115'), r: 0.3 }, darkv: { k: K.woodv, c: col('#3d2115'), r: 0.3 }, board: { k: K.board, c: col('#6f4529'), r: 0.34 },
  tile: { k: K.tile, c: col('#c9bda4'), r: 0.2 }, ceil: { k: K.ceil, c: col('#cbb8a2'), r: 0.8 }, hall: { k: K.hall, c: col('#d8cdb8'), r: 0.8 }, frieze: { k: K.frieze, c: col('#c3a874'), r: 0.6 }, gilt: { k: K.gilt, c: col('#d8a848'), r: 0.34, m: 0.75 }, damask: { k: K.damask, c: col('#8f8a70'), r: 0.6 },
  leaf: { k: K.leaf, c: col('#8a4a34'), r: 0.75 }, brown: { k: K.plain, c: col('#7d4230'), r: 0.75 }, spandrel: { k: K.spandrel, c: col('#c79a5e'), r: 0.6 }, dome: { k: K.dome, c: [1, 1, 1], r: 0.8 }, print: { k: K.print, c: col('#b9b79c'), r: 0.85 }, gold: { k: K.plain, c: col('#dcb45e'), r: 0.5, m: 0.25 },
  notice: { k: K.notice, c: col('#8a6440'), r: 0.9 }, mat: { k: K.mat, c: col('#4a4038'), r: 0.95 }, arrow: { k: K.arrow, c: [0.02, 0.02, 0.02], r: 0.3 }, clock: { k: K.clock, c: [0.7, 0.68, 0.6], r: 0.3 }, red: { k: K.plain, c: col('#8f1a14'), r: 0.3 }, tread: { k: K.wood, c: col('#83573a'), r: 0.42 },
  brass: { k: K.metal, c: col('#8a6a35'), r: 0.3, m: 1 }, iron: { k: K.metal, c: col('#2a2420'), r: 0.45, m: 0.7 }, glow: { k: K.glow, c: [1, 1, 1], r: 0.3 }, relief: { k: K.relief, c: col('#d9d0c2'), r: 0.7 },
};

class Build extends Mesher {
  tri(p, n, uv, m, x = 0) { const b = this.count; for (let i = 0; i < 3; i++) this.vert(p[i], Array.isArray(n) ? n[i] : n, uv[i], m, x); this.i.push(b, b + 1, b + 2); }
  vert(p, n, uv, m, x = 0) { this.p.push(p.x, p.y, p.z); this.n.push(n.x * 127, n.y * 127, n.z * 127, 0); this.u.push(uv[0], uv[1]); this.c.push(Math.sqrt(m.c[0]) * 255, Math.sqrt(m.c[1]) * 255, Math.sqrt(m.c[2]) * 255, 255); this.a.push(m.k, m.r * 255, (m.m || 0) * 255, x * 255); this.count++; }
  // four corners in order round the edge; the side that shows is the one n points to
  quad(p, n, uv, m, x = 0) {
    const N = Array.isArray(n) ? n : [n, n, n, n], b = this.count; for (let i = 0; i < 4; i++) this.vert(p[i], N[i], uv[i], m, x);
    const e = V().subVectors(p[1], p[0]), f = V().subVectors(p[2], p[0]), g = e.cross(f), h = V().addVectors(N[0], N[2]); if (g.lengthSq() < 1e-14) { const q = V().subVectors(p[2], p[0]), r = V().subVectors(p[3], p[0]); g.copy(q.cross(r)); }
    g.dot(h) >= 0 ? this.i.push(b, b + 1, b + 2, b, b + 2, b + 3) : this.i.push(b, b + 2, b + 1, b, b + 3, b + 2);
  }
  rect(w, s0, s1, y0, y1, d, m, x = 0) { this.quad([w.at(s0, y0, d), w.at(s1, y0, d), w.at(s1, y1, d), w.at(s0, y1, d)], w.side, [[s0, y0], [s1, y0], [s1, y1], [s0, y1]], m, x); }
  /** A board standing out of a wall from depth d0 to d1, without its back */
  slab(w, s0, s1, y0, y1, d1, m, d0 = 0, x = 0) {
    this.rect(w, s0, s1, y0, y1, d1, m, x); const X = V().crossVectors(V(0, 1, 0), w.side), e = d1 - d0;
    for (const [s, n] of [[s0, -1], [s1, 1]]) this.quad([w.at(s, y0, d0), w.at(s, y0, d1), w.at(s, y1, d1), w.at(s, y1, d0)], X.clone().multiplyScalar(n), [[0, y0], [e, y0], [e, y1], [0, y1]], m, x);
    for (const [y, n] of [[y0, -1], [y1, 1]]) this.quad([w.at(s0, y, d0), w.at(s1, y, d0), w.at(s1, y, d1), w.at(s0, y, d1)], V(0, n, 0), [[s0, 0], [s1, 0], [s1, e], [s0, e]], m, x);
  }
  /** Any outline [[s, y], ...] on a wall, with holes */
  shape(w, out, d, m, holes = [], x = 0) { const s = new THREE.Shape(out.map((p) => new THREE.Vector2(...p))); for (const h of holes) s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(...p)))); const g = new THREE.ShapeGeometry(s); g.translate(0, 0, d); this.add(g, m, w.m, x); }
  /** The inside of an opening, front edge at depth d0, back edge at d1 */
  reveal(w, out, d0, d1, m, flip = 1) { let l = 0; for (let i = 0; i + 1 < out.length; i++) { const [a, b] = [out[i], out[i + 1]], e = Math.hypot(b[0] - a[0], b[1] - a[1]), X = V().crossVectors(V(0, 1, 0), w.side), n = X.multiplyScalar(-(b[1] - a[1]) / e * flip).add(V(0, (b[0] - a[0]) / e * flip, 0)).negate(); this.quad([w.at(...a, d0), w.at(...b, d0), w.at(...b, d1), w.at(...a, d1)], n, [[l, 0], [l + e, 0], [l + e, Math.abs(d1 - d0)], [l, Math.abs(d1 - d0)]], m); l += e; } }
  /**
   * A moulding along a line in plan [[u, v], ...], the room on its left. prof: [[out into the room, y], ...] from below upwards; m: one material or one a step of the profile.
   * uv: metres along the line, and height
   */
  run(path, prof, m, { closed = false, round = false } = {}) {
    const n = path.length, P = path.map(([a, b]) => V(a, 0, b)), N = []; for (let i = 0; i < (closed ? n : n - 1); i++) { const e = V().subVectors(P[(i + 1) % n], P[i]).normalize(); N.push(V(-e.z, 0, e.x)); }
    const mit = P.map((_, i) => { const a = closed ? N[(i + n - 1) % n] : N[Math.max(0, i - 1)], b = closed ? N[i] : N[Math.min(N.length - 1, i)]; return V().addVectors(a, b).multiplyScalar(1 / (1 + a.dot(b))); }), put = (i, [o, y]) => V(P[i].x + mit[i].x * o, y, P[i].z + mit[i].z * o);
    let l = 0; for (let i = 0; i < N.length; i++) { const j = (i + 1) % n, len = P[i].distanceTo(P[j]);
      for (let k = 0; k + 1 < prof.length; k++) { const a = prof[k], b = prof[k + 1], q = Math.hypot(b[0] - a[0], b[1] - a[1]); if (q < 1e-6) continue; const no = (b[1] - a[1]) / q, ny = -(b[0] - a[0]) / q, f = (h) => V(h.x * no, ny, h.z * no).normalize(), mat = Array.isArray(m) ? m[k % m.length] : m; if (!mat) continue;
        this.quad([put(i, a), put(j, a), put(j, b), put(i, b)], round ? [f(mit[i]), f(mit[j]), f(mit[j]), f(mit[i])] : f(N[i]), ...(mat.k === K.frieze ? [[[l, 0], [l + len, 0], [l + len, q], [l, q]], mat, Math.min(1, q * 2)] : [[[l, a[1]], [l + len, a[1]], [l + len, b[1]], [l, b[1]]], mat, k / Math.max(1, prof.length - 2)])); }
      l += len; }
  }
  /** A level sheet, seen from above or from below */
  sheet(out, y, up, m, holes = []) { const s = new THREE.Shape(out.map(([a, b]) => new THREE.Vector2(a, b))); for (const h of holes) s.holes.push(new THREE.Path(h.map(([a, b]) => new THREE.Vector2(a, b)))); const g = new THREE.ShapeGeometry(s), P = g.attributes.position, I = g.index.array, n = V(0, up ? 1 : -1, 0), v = (i) => V(P.getX(i), y, P.getY(i)); for (let t = 0; t < I.length; t += 3) { let q = [I[t], I[t + 1], I[t + 2]]; const [a, b, c] = q.map(v), z = b.clone().sub(a).cross(c.clone().sub(a)); if (z.y * n.y < 0) q = [q[0], q[2], q[1]]; this.tri(q.map(v), n, q.map((i) => [P.getX(i), P.getY(i) - C]), m); } }
}
const circle = (r, n, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * Math.PI * 2; return [Math.cos(a) * r, C + Math.sin(a) * r]; }); // clockwise seen from above: its left is the middle
const seg = (hw, y0, rise, n = 12) => { const r = (hw * hw + rise * rise) / (2 * rise), a = Math.asin(Math.min(1, hw / r)); return Array.from({ length: n + 1 }, (_, i) => { const t = -a + 2 * a * i / n; return [r * Math.sin(t), y0 + rise - r + r * Math.cos(t)]; }); }; // a flat arch from left to right
const cutHead = (hw, y0, head, c) => [[-hw, y0], [-hw, head - c], [-hw + c, head], [hw - c, head], [hw, head - c], [hw, y0]];
const move = (l, s) => l.map(([a, b]) => [a + s, b]);

export const DOORS = [[0, -1, 4], [0, 1, 4], [1, -1, 4], [1, 1, 4], [3, -1, 4], ...[-1, 1].flatMap((s) => [2.1, 8.4, 16.2, 22.4].map((t) => [2, s, t]))]; // corridor, side, how far in

export const BENCHES = [[0, -1, 2.3], [2, -1, 14.6]]; // corridor, side, how far in

export function buildModel({ lite = false } = {}) {
  const B = new Build(), G = new Build(), inst = [], n = lite ? 36 : 72;
  const face = (k, h = R.h) => { const o = oct(h); return new Wall(o[k], o[k + 1 & 7]); };
  // a piece of the wall of corridor k: side -1 left, 1 right, from t0 to t1; s of the wall runs with t on the left, against it on the right
  const flank = (k, side, t0, t1, w = HALL.w) => (side < 0 ? new Wall(into(k, -w, t0), into(k, -w, t1)) : new Wall(into(k, w, t1), into(k, w, t0)));
  const across = (k, t, w = HALL.w, back = false) => (back ? new Wall(into(k, w, t), into(k, -w, t)) : new Wall(into(k, -w, t), into(k, w, t)));

  // a panelled leaf of dark oak in a case with a small gable; W: the wall, s: middle, y: floor
  const door = (W, s, y, { w = 0.96, h = 2.3, gable = true, two = false, far = false } = {}) => {
    const c = 0.17, a = s - w / 2, b = s + w / 2; for (const x of [a - c, b]) { B.slab(W, x, x + c, y, y + h + 0.52, 0.09, M.darkv); if (!far) B.slab(W, x - 0.02, x + c + 0.02, y, y + 0.3, 0.12, M.darkv); }
    B.slab(W, a, b, y + h, y + h + 0.07, 0.08, M.dark); B.rect(W, a, b, y + h + 0.07, y + h + 0.42, 0.02, M.damask); B.slab(W, a - c - 0.05, b + c + 0.05, y + h + 0.42, y + h + 0.56, 0.14, M.dark); B.slab(W, a - c - 0.1, b + c + 0.1, y + h + 0.56, y + h + 0.62, 0.2, M.dark);
    if (gable) { const o = [[a - c - 0.1, y + h + 0.62], [b + c + 0.1, y + h + 0.62], [s, y + h + 0.94]]; B.shape(W, o, 0.14, M.dark); B.reveal(W, [o[0], o[2], o[1]], 0, 0.19, M.dark, -1); }
    const leaf = (p, q) => { B.rect(W, p, q, y, y + h, 0.02, M.oakv); const g = 0.12; for (const [u, v] of [[0.16, 0.62], [0.76, 1.02], [1.14, h - 0.14]]) for (const [i, j] of q - p > 0.7 ? [[p + g, (p + q) / 2 - g / 2], [(p + q) / 2 + g / 2, q - g]] : [[p + g, q - g]]) { B.slab(W, i, j, y + u, y + v, 0.035, M.darkv, 0.02); if (!far) B.slab(W, i + 0.035, j - 0.035, y + u + 0.035, y + v - 0.035, 0.05, M.oakv, 0.035); } };
    two ? (leaf(a, s - 0.004), leaf(s + 0.004, b)) : leaf(a, b); B.slab(W, two ? s + 0.05 : b - 0.09, two ? s + 0.09 : b - 0.05, y + 1.0, y + 1.16, 0.06, M.brass, 0.02);
  };

  // ---- the eight-sided room, three floors with the same walls
  const CROWN = (y) => [[0, y - 0.62], [0.03, y - 0.6], [0.03, y - 0.55], [0.06, y - 0.52], [0.06, y - 0.36], [0.1, y - 0.33], [0.1, y - 0.3], [0.16, y - 0.06], [0.2, y - 0.04], [0.2, y]], CROWNM = [M.gilt, M.gold, M.cream, M.cream, M.gold, M.gilt, M.frieze, M.gilt, M.cream];
  for (let f = 0; f < 3; f++) {
    const y = Y.floor[f], c = Y.ceil[f], top = f < 2 ? c : 14.1, wall = f < 2 ? M.rose : M.mauve, post = f < 2 ? M.cream : M.white, inn = f < 2 ? M.straw : M.white, st = (R.w - HALL.w) + 0.001;
    for (let k = 0; k < 4; k++) { // the four ways out, their heads cut at the corners
      const W = face(k * 2), m = W.L / 2, o = move(cutHead(HALL.w, y, y + HALL.open, HALL.cut), m); B.shape(W, [[0, y], ...o, [W.L, y], [W.L, top], [0, top]], 0, post); B.reveal(W, o, 0, -0.35, post);
      for (const s of [st / 2 - 0.02, W.L - st / 2 + 0.02]) { B.slab(W, s - 0.15, s + 0.15, y + (f ? 0.1 : 1.16), y + 3.42, 0.05, post); B.slab(W, s - 0.08, s + 0.08, y + (f ? 0.9 : 1.5), y + 3.1, 0.056, inn, 0.05); B.slab(W, s - 0.2, s + 0.2, y + 3.42, y + 3.5, 0.1, f < 2 ? M.gold : post); B.slab(W, s - 0.17, s + 0.17, y + 3.5, y + 3.66, 0.07, post); }
    }
    for (let i = 1; i < 8; i += 2) { // the four short sides: a niche under a gilt arch, a globe on either side, leaves over it
      const W = face(i), m = W.L / 2, hw = 0.56, sp = y + 2.75, arc = seg(hw, sp, hw * 0.999, 14), nic = [[-hw, y + 1.16], ...arc, [hw, y + 1.16]];
      if (f < 2) { B.shape(W, [[0, y], [W.L, y], [W.L, c], [0, c]], 0, wall, [move(nic, m)]); B.shape(W, move(nic, m), -0.12, M.damask); B.reveal(W, move([...nic, nic[0]], m), 0, -0.12, M.cream);
        const ring = (r) => seg(r, sp, r * 0.999, 14); { const o = [[-hw - 0.085, y + 1.16], ...ring(hw + 0.085), [hw + 0.085, y + 1.16]], q = [[-hw, y + 1.16], ...ring(hw), [hw, y + 1.16]]; for (let j = 0; j + 1 < o.length; j++) B.quad([W.at(m + o[j][0], o[j][1], 0.035), W.at(m + o[j + 1][0], o[j + 1][1], 0.035), W.at(m + q[j + 1][0], q[j + 1][1], 0.02), W.at(m + q[j][0], q[j][1], 0.02)], W.side, [[j, 1], [j + 1, 1], [j + 1, 0], [j, 0]], M.gilt); }
        B.rect(W, m - 0.55, m + 0.55, sp + 0.36, sp + 1.0, 0.01, M.relief); }
      else B.rect(W, 0, W.L, y, Y.cove, 0, wall), B.rect(W, m - 0.6, m + 0.6, 15.2, 16.9, 0.01, M.relief);
      if (f < 2) for (const s of [0.17, W.L - 0.17]) { B.slab(W, s - 0.17, s + 0.17, y + (f ? 0.1 : 1.16), y + 3.42, 0.05, post); B.slab(W, s - 0.09, s + 0.09, y + 1.5, y + 3.1, 0.056, inn, 0.05); B.slab(W, s - 0.17, s + 0.17, y + 3.42, y + 3.5, 0.1, M.gold); B.slab(W, s - 0.17, s + 0.17, y + 3.5, y + 3.66, 0.07, post); }
    }
    if (f < 2) { B.run(oct(R.h), CROWN(c), CROWNM, { closed: true }); B.sheet(oct(R.h), c, false, M.ceil, [circle(RING + 0.02, n).reverse()]);
      const u = Y.floor[f + 1], w = f ? n * 0.75 : n, rim = [[0, c + 0.02], [0.05, c - 0.02], [0.07, c + 0.04], [0.07, c + 0.12], [0.03, c + 0.15], [0.03, c + 0.34], [0.06, c + 0.36], [0.06, c + 0.42], [0.12, c + 0.5], [0.15, c + 0.52], [0.15, u + 0.03], [0, u + 0.05]]; B.run(circle(RING, w), rim, [M.gold, M.dark, M.dark, M.dark, M.oak, M.dark, M.dark, M.dark, M.dark, M.dark, M.dark], { closed: true, round: true });
      B.run(circle(RING - 0.05, w), [[-0.05, u + 0.86], [0.055, u + 0.86], [0.075, u + 0.89], [0.075, u + 0.93], [0.04, u + 0.97], [-0.03, u + 0.97], [-0.07, u + 0.93], [-0.07, u + 0.89], [-0.05, u + 0.86]], M.dark, { closed: true, round: true }); B.run(circle(RING - 0.05, w), [[-0.05, u + 0.1], [0.05, u + 0.1], [0.05, u + 0.16], [-0.05, u + 0.16], [-0.05, u + 0.1]], M.dark, { closed: true, round: true }); }
  }
  B.sheet([...oct(R.h)], 0, true, M.tile);
  // turned balusters of the two railings
  { const prof = [[0.034, 0], [0.034, 0.05], [0.02, 0.08], [0.037, 0.18], [0.018, 0.37], [0.026, 0.41], [0.018, 0.44], [0.03, 0.53], [0.022, 0.61], [0.034, 0.65], [0.034, 0.7]], far = lathe([0, 3, 4, 7, 10].map((i) => prof[i]), lite ? 4 : 5), near = lite ? far : lathe(prof, 8);
    const ring = (y, cnt) => circle(RING - 0.05, cnt).map(([u, v]) => at(u, y + 0.16, v)); inst.push({ name: 'baluster', geo: near, mat: M.darkv, m: ring(Y.floor[1], 104) }, { name: 'balusterFar', geo: far, mat: M.darkv, m: ring(Y.floor[2], 84) });
    // and of the arches of the fourth floor
    const list = []; for (let k = 0; k < 4; k++) { const W = face(k * 2); for (let i = 0; i < 20; i++) { const p = W.at(W.L / 2 - 1.86 + i * 3.72 / 19, Y.floor[3] + 0.16, -0.12); list.push(at(p.x, p.y, p.z)); } } inst.push({ name: 'balusterArch', geo: far, mat: M.darkv, m: list }); }

  // ---- third and fourth floor as one tall room: arches over the ways out, pilasters in white, a cove of leaves up to the eye
  for (let k = 0; k < 4; k++) {
    const W = face(k * 2), m = W.L / 2, y = Y.floor[3], hw = 1.95, arc = seg(hw, 15.15, 1.75, 20), o = move([[-hw, y], ...arc, [hw, y]], m); B.shape(W, [[0, y], ...o, [W.L, y], [W.L, Y.cove], [0, Y.cove]], 0, M.mauve); B.reveal(W, o, 0, -0.3, M.white);
    const out = seg(hw + 0.2, 15.15, 1.95, 20), q = arc; for (let j = 0; j < 20; j++) B.quad([W.at(m + out[j][0], out[j][1], 0.05), W.at(m + out[j + 1][0], out[j + 1][1], 0.05), W.at(m + q[j + 1][0], q[j + 1][1], 0.02), W.at(m + q[j][0], q[j][1], 0.02)], W.side, [[j, 1], [j + 1, 1], [j + 1, 0], [j, 0]], M.white); B.rect(W, m - 0.8, m + 0.8, 16.95, 17.75, 0.012, M.relief);
    B.slab(W, 0.5, W.L - 0.5, y - 0.42, y + 0.02, 0.06, M.white); B.slab(W, m - hw, m + hw, y + 0.1, y + 0.16, -0.07, M.dark, -0.17); B.slab(W, m - hw, m + hw, y + 0.86, y + 0.97, -0.05, M.dark, -0.19);
    // the passage behind the arch: a flat vault, a back wall with a door
    const A = [into(k, -hw, 0.3), into(k, hw, 0.3)], E = new Wall(into(k, -2.4, 3.6), into(k, 2.4, 3.6)); B.rect(E, 0, E.L, y, 17.3, 0, M.straw); for (const s of [-1, 1]) { const F = flank(k, s, 0.3, 3.6, 2.4); B.rect(F, 0, F.L, y, 17.3, 0, M.straw); } B.sheet([A[0], A[1], into(k, 2.4, 0.3), into(k, 2.4, 3.6), into(k, -2.4, 3.6), into(k, -2.4, 0.3)], 17.3, false, M.hall); door(E, E.L / 2, y, { far: true });
  }
  for (let i = 0; i < 8; i++) { const W = face(i), e = 0.24; for (const s of [e, W.L - e]) { const w = i & 1 ? 0.24 : 0.22; B.slab(W, s - w, s + w, 9.6, 17.2, 0.09, M.white); B.slab(W, s - w * 0.55, s + w * 0.55, 10.4, 16.8, 0.1, M.mauve, 0.09); B.slab(W, s - w, s + w, 17.2, 17.32, 0.15, M.white); B.slab(W, s - w, s + w, 17.32, 17.72, 0.12, M.white); } }
  { const y = Y.cove, prof = [[0, y - 0.3], [0.05, y - 0.27], [0.05, y - 0.16], [0.13, y - 0.12], [0.13, y - 0.04], [0.2, y], [0.22, y + 0.06], [0.23, y + 0.35], [0.28, y + 0.62], [0.38, y + 0.84], [0.5, y + 0.96], [0.62, y + 1.0], [0.62, y + 0.97], [1.1 - 0.06, y + 0.97], [1.1 - 0.06, y + 0.9], [1.1, y + 0.9], [1.1, Y.eye]], mats = [M.white, M.gold, M.white, M.white, M.gold, M.gold, M.leaf, M.leaf, M.leaf, M.leaf, M.leaf, M.gold, M.brown, M.dark, M.dark, M.dark]; B.run(oct(R.h), prof, mats, { closed: true });
    const E = oct(R.eye + 0.02, 0.62); B.run(E, [[-0.1, Y.eye + 0.72], [0.04, Y.eye + 0.72], [0.06, Y.eye + 0.78], [0, Y.eye + 0.84], [-0.1, Y.eye + 0.84]], M.dark, { closed: true }); const bal = []; for (let i = 0; i < 8; i++) { const a = E[i], b = E[i + 1 & 7], L = Math.hypot(b[0] - a[0], b[1] - a[1]), c = Math.round(L / 0.29); for (let j = 0; j < c; j++) { const t = (j + 0.5) / c; bal.push(at(a[0] + (b[0] - a[0]) * t, Y.eye, a[1] + (b[1] - a[1]) * t)); } } inst.push({ name: 'balusterEye', geo: lathe([[0.026, 0], [0.034, 0.2], [0.018, 0.4], [0.03, 0.55], [0.026, 0.72]], 4), mat: M.darkv, m: bal }); }

  // ---- the drum: four windows, white wood round them, then the painted dome over a gilt ring
  for (let i = 0; i < 8; i++) { const W = face(i, R.drum), m = W.L / 2, y0 = Y.eye, y1 = Y.plate;
    if (i & 1) B.rect(W, 0, W.L, y0, y1, 0, M.pale), B.slab(W, 0.7, W.L - 0.7, Y.sill, Y.head, 0.04, M.rose);
    else { const hw = 1.5, arc = seg(hw, Y.head - 0.1, 0.55, 12), o = move([[-hw, Y.sill], ...arc, [hw, Y.sill]], m); B.shape(W, [[0, y0], [W.L, y0], [W.L, y1], [0, y1]], 0, M.pale, [o]); B.reveal(W, [...o, o[0]], 0, -0.4, M.pale); G.shape(W, o, -0.38, M.glow);
      for (const s of [-0.75, 0, 0.75]) B.slab(W, m + s - 0.05, m + s + 0.05, Y.sill, Y.head + 0.4, -0.26, M.white, -0.36); for (const y of [33.5, 34.4, 35.3]) B.slab(W, m - hw, m + hw, y - 0.03, y + 0.03, -0.28, M.white, -0.36); B.slab(W, m - hw - 0.15, m + hw + 0.15, Y.sill - 0.16, Y.sill, 0.12, M.pale); }
    for (const s of [0.25, W.L - 0.25]) B.slab(W, s - 0.25, s + 0.25, Y.eye, y1 - 0.5, 0.12, M.white); }
  { const y = Y.plate; B.run(oct(R.drum), [[0, y - 0.5], [0.1, y - 0.45], [0.1, y - 0.2], [0.2, y - 0.12], [0.3, y - 0.05], [0.3, y + 0.05], [0.42, y + 0.12], [0.42, y + 0.2]], [M.pale, M.gold, M.pale, M.gold, M.pale, M.gilt, M.gold], { closed: true }); B.sheet(oct(R.drum - 0.4), y + 0.2, false, M.spandrel, [circle(DOME + 0.02, 64).reverse()]);
    const z = y + 0.2; B.run(circle(DOME, 64), [[0, z], [0, z + 0.05], [0.1, z + 0.08], [0.1, z + 0.3], [0.2, z + 0.34], [0.2, z + 0.46], [0.14, z + 0.52], [0.14, z + 0.62]], [M.gilt, M.gilt, M.gold, M.gilt, M.gilt, M.gilt, M.gilt], { closed: true, round: true });
    const r = DOME - 0.12, h = Y.crown - (z + 0.6), rows = 14, cols = 48, p = (i, j) => { const e = i / rows * Math.PI / 2, a = j / cols * Math.PI * 2; return { v: V(Math.cos(a) * Math.cos(e) * r, z + 0.6 + Math.sin(e) * h, C + Math.sin(a) * Math.cos(e) * r), n: V(-Math.cos(a) * Math.cos(e) / r, -Math.sin(e) / h, -Math.sin(a) * Math.cos(e) / r).normalize(), u: [Math.cos(a) * (1 - i / rows), Math.sin(a) * (1 - i / rows)] }; };
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const q = [p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)]; if (i === rows - 1) B.tri((V().subVectors(q[1].v, q[0].v).cross(V().subVectors(q[2].v, q[0].v)).dot(q[0].n) > 0 ? [q[0], q[1], q[2]] : [q[0], q[2], q[1]]).map((e) => e.v), q[0].n, (V().subVectors(q[1].v, q[0].v).cross(V().subVectors(q[2].v, q[0].v)).dot(q[0].n) > 0 ? [q[0], q[1], q[2]] : [q[0], q[2], q[1]]).map((e) => e.u), M.dome); else B.quad(q.map((e) => e.v), q.map((e) => e.n), q.map((e) => e.u), M.dome); }
    // glass in front of the crown is not needed: the eye is open
  }

  // ---- the corridors. A pair of piers with a cut head: in the wall line t0 to t1, clear half width g
  const gate = (k, t0, t1, g, y0, top) => { const o = cutHead(g, y0, y0 + 3.6, 0.36), sh = (W) => { const m = W.L / 2; B.shape(W, [[0, y0], ...move(o, m), [W.L, y0], [W.L, top], [0, top]], 0, M.cream); for (const s of [-1, 1]) { const x = m + s * (g + (HALL.w - g) / 2); B.slab(W, x - 0.15, x + 0.15, y0 + 1.5, y0 + 3.1, 0.02, M.straw); } }; sh(across(k, t0)); sh(across(k, t1, HALL.w, true)); B.reveal(new Wall(into(k, -HALL.w, t0), into(k, HALL.w, t0)), move(o, HALL.w), 0, t0 - t1, M.cream); };
  const DADO = [[0, 1.0], [0.05, 1.01], [0.07, 1.05], [0.07, 1.09], [0.03, 1.13], [0, 1.16]], SKIRT = [[0.045, 0], [0.045, 0.16], [0.02, 0.2], [0.01, 0.2]], CORN = (y) => [[0, y - 0.34], [0.03, y - 0.32], [0.03, y - 0.2], [0.1, y - 0.12], [0.1, y - 0.08], [0.18, y]], CORNM = [M.gold, M.frieze, M.cream, M.gilt, M.cream];
  const CH = 4.1, VH = 4.72; // ceilings: corridor, the bay behind the great door
  for (let k = 0; k < 4; k++) {
    const T = lens[k], g = HALL.gate, p = HALL.porch, parts = k === 2 ? [[0.35, g[0], CH], [g[1], p[0], CH], [p[1], T, VH]] : [[0.35, T, CH]];
    { const q = [into(k, -HALL.w, 0), into(k, HALL.w, 0), into(k, HALL.w, T + (k === 2 ? 0.6 : 0)), into(k, -HALL.w, T + (k === 2 ? 0.6 : 0))]; B.sheet(q, 0, true, M.tile); }
    { const W = across(k, 0.35, HALL.w, true), o = cutHead(HALL.w, 0, HALL.open, HALL.cut); B.shape(W, [...move(o.slice(1, 5), HALL.w), [W.L, CH], [0, CH]], 0, M.cream); }
    for (const [a, b, H] of parts) {
      B.sheet([into(k, -HALL.w, a), into(k, HALL.w, a), into(k, HALL.w, b), into(k, -HALL.w, b)], H, false, M.hall);
      for (const s of [-1, 1]) { const W = flank(k, s, a, b), pos = (t) => (s < 0 ? t - a : b - t), here = DOORS.filter((d) => d[0] === k && d[1] === s && d[2] > a && d[2] < b).map((d) => d[2]).sort((x, y) => x - y), cuts = [], up = k === Q.k && s > 0; if (up) { B.rect(W, 0, pos(Q.t1), 0, H, 0, M.rose, H / 5); B.rect(W, pos(Q.t0), W.L, 0, H, 0, M.rose, H / 5); B.rect(W, pos(Q.t1), pos(Q.t0), 3.4, H, 0, M.rose, H / 5); cuts.push([pos(Q.t1) - 0.13, pos(Q.t0) + 0.13]); for (const x of [pos(Q.t1) - 0.13, pos(Q.t0)]) B.slab(W, x, x + 0.13, 0, 3.53, 0.06, M.darkv); B.slab(W, pos(Q.t1), pos(Q.t0), 3.4, 3.53, 0.06, M.dark); B.slab(W, pos(Q.t1) - 0.2, pos(Q.t0) + 0.2, 3.53, 3.6, 0.13, M.dark); } else B.rect(W, 0, W.L, 0, H, 0, M.rose, H / 5);
        for (const t of here) { door(W, pos(t), 0); cuts.push([pos(t) - 0.65, pos(t) + 0.65]); } cuts.sort((x, y) => x[0] - y[0]);
        let s0 = 0; for (const [c0, c1] of [...cuts, [W.L, W.L]]) { if (c0 - s0 > 0.05) { B.rect(W, s0, c0, 0, 1.02, 0.02, M.board, 0); const e = [s0, c0].map((x) => { const q = W.at(x, 0); return [q.x, q.z]; }); B.run(e, DADO, M.oak); B.run(e, SKIRT, M.dark);
          if (k === 2 && c0 - s0 > 2.2) { const c = (s0 + c0) / 2, h = Math.min(1.9, (c0 - s0) / 2 - 0.25), y0 = 1.36, y1 = 3.4; B.rect(W, c - h, c + h, y0, y1, 0.03, M.print); for (const [x0, x1, u0, u1] of [[c - h - 0.09, c + h + 0.09, y1, y1 + 0.09], [c - h - 0.09, c + h + 0.09, y0 - 0.09, y0], [c - h - 0.09, c - h, y0, y1], [c + h, c + h + 0.09, y0, y1]]) B.slab(W, x0, x1, u0, u1, 0.06, M.gilt); } } s0 = c1; }
        { const e = [W.at(0, 0), W.at(W.L, 0)].map((q) => [q.x, q.z]); B.run(e, CORN(H), CORNM); } }
    }
    if (k === 2) { gate(k, ...g, 0, CH); gate(k, ...p, 0, VH); }
    else { const W = across(k, T); B.rect(W, 0, W.L, 0, CH, 0, M.rose, CH / 5); door(W, W.L / 2, 0, { w: 1.6, h: 2.5, two: true }); for (const [a, c] of [[0, 1.12], [W.L - 1.12, W.L]]) { B.rect(W, a, c, 0, 1.02, 0.02, M.board); const e = [a, c].map((x) => { const q = W.at(x, 0); return [q.x, q.z]; }); B.run(e, DADO, M.oak); B.run(e, SKIRT, M.dark); } { const e = [W.at(0, 0), W.at(W.L, 0)].map((q) => [q.x, q.z]); B.run(e, CORN(CH), CORNM); } }
    for (const f of [1, 2]) { const y = Y.floor[f], H = y + 4.05, t1 = 6; B.sheet([into(k, -HALL.w, 0.35), into(k, HALL.w, 0.35), into(k, HALL.w, t1), into(k, -HALL.w, t1)], H, false, M.hall); if (f === 1 && k === Q.k) B.sheet([into(k, -HALL.w, 0.35), into(k, HALL.w, 0.35), into(k, HALL.w, t1), into(k, -HALL.w, t1)], y, true, M.tread); for (const s of [-1, 1]) { const W = flank(k, s, 0.35, t1), up = f === 1 && k === Q.k && s > 0, wm = f === 1 ? M.rose : M.mauve; if (up) { B.rect(W, 0, t1 - Q.t1, y, H, 0, wm, 0.8); B.rect(W, t1 - Q.t0, W.L, y, H, 0, wm, 0.8); B.rect(W, t1 - Q.t1, t1 - Q.t0, Q.top, H, 0, wm, 0.8); } else { B.rect(W, 0, W.L, y, H, 0, wm, 0.8); door(W, W.L / 2, y, { far: true }); } const e = [W.at(0, 0), W.at(W.L, 0)].map((q) => [q.x, q.z]); B.run(e, CORN(H), CORNM); } const E = across(k, t1); B.rect(E, 0, E.L, y, H, 0, M.straw, 0.8); door(E, E.L / 2, y, { w: 1.6, two: true, far: true });
      const W = across(k, 0.35, HALL.w, true), o = cutHead(HALL.w, y, y + HALL.open, HALL.cut); B.shape(W, [...move(o.slice(1, 5), HALL.w), [W.L, H], [0, H]], 0, M.cream); }
  }
  // wainscot of the rotunda, from one opening to the next
  for (let i = 1; i < 8; i += 2) { const k = i >> 1, o = oct(R.h), path = [into(k, HALL.w, 0), o[i], o[i + 1 & 7], into(k + 1 & 3, -HALL.w, 0)]; for (let j = 0; j < 3; j++) { const W = new Wall(path[j], path[j + 1]); B.rect(W, 0, W.L, 0, 1.02, 0.02, M.board); } B.run(path, DADO.map(([a, b]) => [a + 0.03, b]), M.oak); B.run(path, SKIRT, M.dark); }

  // ---- the stair
  { const { t0, t1, mid, d, foot, tread, rise, n: N, rope, top } = Q, L = N * rise, w = HALL.w, e = (i) => foot + tread * i, SW = (x, a, b, c) => flank(Q.k, 1, a, b, w + x + (c || 0)), beam = (p, q, a, h, m) => { const X = V().subVectors(q, p), l = X.length(), nn = V(-X.z, 0, X.x).normalize().multiplyScalar(a / 2), up = V(0, h, 0), U = V().crossVectors(X, nn).normalize(); if (U.y < 0) U.negate(); const c = (P, s, u) => P.clone().addScaledVector(nn, s).add(u ? up : V()); B.quad([c(p, -1, 1), c(q, -1, 1), c(q, 1, 1), c(p, 1, 1)], U, [[0, 0], [l, 0], [l, a], [0, a]], m); B.quad([c(p, -1), c(q, -1), c(q, 1), c(p, 1)], U.clone().negate(), [[0, 0], [l, 0], [l, a], [0, a]], m); for (const s of [-1, 1]) B.quad([c(p, s), c(q, s), c(q, s, 1), c(p, s, 1)], nn.clone().normalize().multiplyScalar(s), [[0, 0], [l, 0], [l, h], [0, h]], m); };
    const P = (t, x, y) => { const q = well(t, x); return V(q[0], y, q[1]); }, west = new Wall(well(t1, 0), well(t1, d)), east = new Wall(well(t0, d), well(t0, 0)), north = SW(d, t0, t1), south = new Wall(well(t0, 0), well(t1, 0));
    for (const W of [west, east]) B.rect(W, 0, W.L, 0, top, 0, M.rose, 0.2); { const m = north.L / 2, o = move([[-0.8, 3.5], ...seg(0.8, 5.9, 0.4, 10), [0.8, 3.5]], m); B.shape(north, [[0, 0], [north.L, 0], [north.L, top], [0, top]], 0, M.rose, [o]); B.reveal(north, [...o, o[0]], 0, -0.25, M.cream); G.shape(north, o, -0.22, M.glow, [], 0.25); for (const x of [-0.27, 0.27]) B.slab(north, m + x - 0.025, m + x + 0.025, 3.5, 6.25, -0.14, M.white, -0.2); for (const y of [4.3, 5.1, 5.9]) B.slab(north, m - 0.8, m + 0.8, y - 0.02, y + 0.02, -0.15, M.white, -0.2); B.slab(north, m - 0.95, m + 0.95, 3.4, 3.5, 0.1, M.oak); }
    B.rect(south, 0, south.L, 3.4, 4.9, 0, M.rose, 0.2); B.sheet([well(t0, 0), well(t1, 0), well(t1, d), well(t0, d)], top, false, M.hall); B.sheet([well(t0, -0.05), well(t1, -0.05), well(t1, 0.4), well(t0, 0.4)], 0.002, true, M.tile);
    for (let i = 0; i < N; i++) { // up to the landing, and back over the closed string to the second floor
      const A = SW(e(i), t0, mid), y = i * rise, m = i === N - 1; B.rect(A, 0, A.L, y, y + rise - 0.03, 0, M.oak); B.slab(A, 0, A.L, y + rise - 0.035, y + rise, 0.028, M.tread); if (!m) B.quad([P(t0, e(i), y + rise), P(mid, e(i), y + rise), P(mid, e(i + 1), y + rise), P(t0, e(i + 1), y + rise)], V(0, 1, 0), [[0, 0], [1.5, 0], [1.5, tread], [0, tread]], M.tread);
      const F = new Wall(well(mid, e(N - 1 - i)), well(t1, e(N - 1 - i))), z = L + y; B.rect(F, 0, F.L, z, z + rise - 0.03, 0, M.oak); B.slab(F, 0, F.L, z + rise - 0.035, z + rise, 0.028, M.tread); const b = m ? 0 : e(N - 2 - i); B.quad([P(mid, e(N - 1 - i), z + rise), P(t1, e(N - 1 - i), z + rise), P(t1, b, z + rise), P(mid, b, z + rise)], V(0, 1, 0), [[0, 0], [1.4, 0], [1.4, tread], [0, tread]], M.tread); }
    B.quad([P(t0, e(N - 1), L), P(t1, e(N - 1), L), P(t1, d, L), P(t0, d, L)], V(0, 1, 0), [[0, 0], [2.9, 0], [2.9, 1.6], [0, 1.6]], M.tread);
    const slope = rise / tread, line = (x) => L + (e(N - 1) - x) * slope, S = new Wall(well(mid, 0.3), well(mid, e(N - 1))), X = S.L; B.shape(S, [[0, 0], [X, 0], [X, line(e(N - 1)) + 0.22], [0, line(0.3) + 0.22]], 0, M.oakv); B.shape(new Wall(well(mid + 0.08, e(N - 1)), well(mid + 0.08, 0.3)), [[0, L], [X, line(0.3)], [X, line(0.3) + 0.22], [0, L + 0.22]], 0, M.oakv);
    beam(P(mid + 0.04, 0.3, line(0.3) + 0.2), P(mid + 0.04, e(N - 1), L + 0.2), 0.12, 0.05, M.dark); beam(P(mid + 0.04, 0.3, line(0.3) + 0.9), P(mid + 0.04, e(N - 1), L + 0.9), 0.075, 0.07, M.dark); for (const [x, y0] of [[e(N - 1), L]]) { const W = SW(x + 0.02, mid - 0.05, mid + 0.13, 0); B.slab(W, 0, W.L, y0, y0 + 1.15, 0.16, M.darkv); }
    { const st = []; for (let i = 0; i < 13; i++) for (const f of [0.25, 0.75]) { const x = e(i) + tread * f; st.push(at(...P(mid + 0.04, x, line(x) + 0.23).toArray())); } inst.push({ name: 'balusterStair', geo: lathe([[0.022, 0], [0.03, 0.12], [0.016, 0.38], [0.026, 0.5], [0.022, 0.68]], 4), mat: M.darkv, m: st }); }
    for (const [t, s] of [[t0 + 0.07, 1], [mid - 0.07, 1]]) { beam(P(t, foot - 0.1, 0.86), P(t, e(N - 1), L + 0.88), 0.05, 0.05, M.dark); void s; }
    { const W = SW(0.3, mid, t1); B.rect(W, 0, W.L, 0, 4.6, 0, M.rose, 0.2); door(W, W.L / 2, 0, { w: 0.76, h: 2.05, gable: false }); }
    { const a = P(mid + 0.1, rope, L + 0.92), b = P(t1, rope, L + 0.92); let p = a; for (let i = 1; i <= 8; i++) { const f = i / 8, q = a.clone().lerp(b, f); q.y -= 0.16 * 4 * f * (1 - f); beam(p, q, 0.03, 0.03, M.red); p = q; } } // roped off
  }

  // ---- the small things of a building at work
  { const mat = [[-0.95, 2.0], [0.95, 2.0], [0.95, -0.9], [-0.95, -0.9]]; B.sheet(mat, 0.012, true, M.mat);
    const on = (k, s, t, f) => { const W = flank(k, s, t - 1.5, t + 1.5); f(W, 1.5); }; // a stretch of wall with its middle at t
    for (const [k, s, t] of [[2, -1, 5.2], [2, 1, 5.2], [2, -1, 19.3], [2, 1, 19.3]]) on(k, s, t, (W, m) => { for (let i = 0; i < 11; i++) { const x = m - 0.5 + i * 0.092; B.slab(W, x, x + 0.062, 0.12, 0.80, 0.2, M.iron, 0.07); } B.slab(W, m - 0.54, m + 0.53, 0.83, 0.86, 0.24, M.dark, 0.02); B.slab(W, m - 0.5, m + 0.48, 0.16, 0.22, 0.19, M.iron, 0.08); }); // radiators
    for (const [k, s, t] of [[1, -1, 6.4], [3, -1, 1.9], [0, 1, 6.2]]) on(k, s, t, (W, m) => { B.rect(W, m - 0.68, m + 0.68, 1.35, 2.45, 0.035, M.notice); for (const [a, b, c, e] of [[-0.74, 0.74, 2.45, 2.51], [-0.74, 0.74, 1.29, 1.35], [-0.74, -0.68, 1.35, 2.45], [0.68, 0.74, 1.35, 2.45]]) B.slab(W, m + a, m + b, c, e, 0.055, M.oak); });
    const bench = (k, s, t) => on(k, s, t, (W, m) => { B.slab(W, m - 0.8, m + 0.8, 0.42, 0.46, 0.5, M.oak, 0.04); B.slab(W, m - 0.8, m + 0.8, 0.56, 0.98, 0.11, M.board, 0.06); for (const x of [-0.78, 0.72]) { B.slab(W, m + x, m + x + 0.06, 0, 0.66, 0.48, M.darkv, 0.04); B.slab(W, m + x - 0.01, m + x + 0.07, 0.66, 0.70, 0.52, M.dark, 0.04); } }); BENCHES.forEach((b) => bench(...b));
    const lp = (x, y, m, p, g = 10) => B.add(lathe(p, g), m, at(x[0], y, x[1])); lp(into(2, 1.86, 27.6), 0, M.brass, [[0.10, 0], [0.12, 0.02], [0.11, 0.05], [0.115, 0.55], [0.125, 0.57], [0.105, 0.58], [0.10, 0.1], [0, 0.1]]); lp(into(0, -1.86, 1.0), 0, M.iron, [[0.12, 0], [0.15, 0.62], [0.16, 0.64], [0.14, 0.64], [0.12, 0.2], [0, 0.2]]);
    for (const [k, s, t] of [[2, 1, 11.6], [1, 1, 6.6]]) { const x = into(k, s * (HALL.w - 0.12), t); lp(x, 1.05, M.red, [[0, 0], [0.07, 0.01], [0.075, 0.04], [0.075, 0.36], [0.05, 0.42], [0.02, 0.44], [0.02, 0.5], [0, 0.5]], 9); on(k, s, t, (W, m) => { B.slab(W, m - 0.03, m + 0.03, 1.5, 1.56, 0.16, M.iron); B.slab(W, m - 0.1, m + 0.1, 1.72, 1.92, 0.012, M.red); }); }
    for (const [k, s, t] of [[2, -1, 1.2], [2, 1, 7.3], [2, -1, 17.4], [1, -1, 5.0], [0, -1, 5.0], [3, -1, 5.0]]) on(k, s, t, (W, m) => { B.slab(W, m - 0.04, m + 0.04, 1.3, 1.42, 0.012, M.brass); B.slab(W, m - 0.008, m + 0.008, 1.345, 1.375, 0.026, M.iron, 0.012); }); // switches
    { const W = across(2, HALL.gate[0]), r = 0.24, c = [HALL.w, 3.86]; B.quad([[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => W.at(c[0] + a, c[1] + b, 0.05)), W.side, [[-r, -r], [r, -r], [r, r], [-r, r]], M.clock); const Z = new Wall([HALL.w, D.wall], [-HALL.w, D.wall]); B.slab(Z, HALL.w + 1.86, HALL.w + 2.1, 3.5, 3.66, 0.07, M.iron); { const b = Z.at(HALL.w + 1.98, 3.58, 0.072), x = V(Z.m.elements[0], 0, Z.m.elements[2]).multiplyScalar(0.11), y = V(0, 0.07, 0); B.quad([b.clone().sub(x).sub(y), b.clone().add(x).sub(y), b.clone().add(x).add(y), b.clone().sub(x).add(y)], Z.side, [[-0.11, -0.07], [0.11, -0.07], [0.11, 0.07], [-0.11, 0.07]], M.arrow); } }
  }

  // ---- the great door seen from the hall: posts, side lights, fanlight; its leaves hang apart (leaves())
  { const W = new Wall([HALL.w, D.wall], [-HALL.w, D.wall]), m = HALL.w, arc = seg(D.hw, 4.22, D.h - 4.22, 16), o = move([[-D.hw, 0], ...arc, [D.hw, 0]], m); B.shape(W, [[0, 0], ...o, [W.L, 0], [W.L, VH], [0, VH]], 0, M.rose, [], VH / 5); B.reveal(W, o, 0, -0.3, M.oakv);
    const bar = (a, b, y0, y1, d1 = -0.08, d0 = -0.28, mt = M.darkv) => B.slab(W, m + a, m + b, y0, y1, d1, mt, d0); for (const s of [-1, 1]) { bar(...(s < 0 ? [-1.08, -0.91] : [0.91, 1.08]), 0, 4.4, -0.05); bar(...(s < 0 ? [-1.8, -1.6] : [1.6, 1.8]), 0, 4.3); bar(...(s < 0 ? [-1.6, -1.08] : [1.08, 1.6]), 0, 1.17); bar(...(s < 0 ? [-1.5, -1.18] : [1.18, 1.5]), 0.25, 0.95, -0.05, -0.08, M.oakv); bar(...(s < 0 ? [-0.36, -0.28] : [0.28, 0.36]), 3.49, 4.55); bar(...(s < 0 ? [-1.6, -1.08] : [1.08, 1.6]), 2.32, 2.36, -0.14, -0.2); }
    bar(-1.8, 1.8, 3.3, 3.49, -0.04); const gl = (a, b, y0, y1) => G.rect(W, m + a, m + b, y0, y1, -0.2, M.glow, 1); gl(-1.6, -1.08, 1.17, 3.3); gl(1.08, 1.6, 1.17, 3.3); G.shape(W, move([[-1.75, 3.49], ...arc.map(([x, y]) => [x * 0.97, y - 0.03]), [1.75, 3.49]], m), -0.2, M.glow, [], 1);
    const q = seg(D.hw + 0.14, 4.22, D.h - 4.22 + 0.12, 16); for (let j = 0; j < 16; j++) B.quad([W.at(m + q[j][0], q[j][1], 0.05), W.at(m + q[j + 1][0], q[j + 1][1], 0.05), W.at(m + arc[j + 1][0], arc[j + 1][1], 0.03), W.at(m + arc[j][0], arc[j][1], 0.03)], W.side, [[j * 0.2, 0], [j * 0.2 + 0.2, 0], [j * 0.2 + 0.2, 0.14], [j * 0.2, 0.14]], M.dark); for (const s of [m - D.hw - 0.14, m + D.hw]) B.slab(W, s, s + 0.14, 0, 4.24, 0.05, M.darkv); }

  // ---- lamps: a globe on a bracket beside every niche, hanging rings of five in the corridors
  const globe = new THREE.PlaneGeometry(2, 2), orbs = [], arms = [], S = sconces(), H = hanging();
  { const pr = [[0.0, -0.16], [0.012, -0.15], [0.05, -0.12], [0.055, -0.1], [0.02, -0.08]], arm = lathe(pr, 7); S.forEach(([u, y, v], i) => { orbs.push(at(u, y, v, 0, 0.105)); const o = oct(R.h), k = Math.floor((i % 8) / 2) * 2 + 1, a = o[k], b = o[k + 1 & 7], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; arms.push(at(u, y, v)); const W = face(k), s = (u - a[0]) * (b[0] - a[0]) / L + (v - a[1]) * (b[1] - a[1]) / L; B.slab(W, s - 0.045, s + 0.045, y - 0.3, y - 0.08, 0.03, M.iron); B.slab(W, s - 0.012, s + 0.012, y - 0.17, y - 0.145, 0.2, M.iron); void nx; void nz; }); inst.push({ name: 'arm', geo: arm, mat: M.iron, m: arms }); }
  { const hub = lathe([[0, -0.42], [0.03, -0.4], [0.05, -0.34], [0.03, -0.28], [0.06, -0.2], [0.02, -0.12], [0.014, 0.1], [0.014, 1.12], [0.09, 1.2], [0.1, 1.24]], 6), ringG = new THREE.TorusGeometry(0.42, 0.014, 3, 20); ringG.rotateX(Math.PI / 2); ringG.translate(0, -0.3, 0); const hubs = []; for (const { p } of H) { hubs.push(at(...p)); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; orbs.push(at(p[0] + Math.cos(a) * 0.42, p[1] - 0.16, p[2] + Math.sin(a) * 0.42, 0, 0.095)); } } inst.push({ name: 'hub', geo: hub, mat: M.brass, m: hubs }, { name: 'ring', geo: ringG, mat: M.brass, m: hubs }); }
  for (const q of inst) { const b = new Mesher(); b.add(q.geo, q.mat); q.geo = b.geometry(); q.k = q.mat; delete q.mat; }
  return { solid: B.geometry(), glass: G.geometry(), inst, orbs: { geo: globe, m: orbs } };
}
const PANELS = [[0.11, 0.41, 0.14, 0.52], [0.5, 0.8, 0.14, 0.52], [0.11, 0.8, 0.68, 0.92], [0.11, 0.41, 1.03, 2.98], [0.5, 0.8, 1.03, 2.98]];
const leaf = (B, W, m, inn, s) => { const L = 0.9; B.rect(W, 0, L, 0.01, D.top - 0.01, 0, m); for (const [a, b, y0, y1] of PANELS) { B.slab(W, a, b, y0, y1, 0.02, m); B.slab(W, a + 0.045, b - 0.045, y0 + 0.05, y1 - 0.06, 0.04, inn, 0.02); } void s; };
/** One leaf of the great door from inside, its hinge at 0; s: -1 west, 1 east */
export function leafInside(s) { const B = new Build(), W = s < 0 ? new Wall([0.9, -0.05], [0, -0.05]) : new Wall([0, -0.05], [-0.9, -0.05]); leaf(B, W, M.oakv, M.darkv); const x = s < 0 ? 0.04 : 0.82; B.slab(W, x, x + 0.04, 1.05, 1.5, 0.07, M.brass); { const X = s < 0 ? 0.9 : -0.9, n = V(-s, 0, 0); B.quad([V(X, 0, -0.05), V(X, 0, 0.06), V(X, D.top, 0.06), V(X, D.top, -0.05)], n, [[0, 0], [0.1, 0], [0.1, 3], [0, 3]], M.oakv); } return B.geometry(); }
/** The same leaf from the porch, as the baked model had it: [wood, handle] */
export function leafOutside(s) { const l = () => (s < 0 ? new Wall([0, 0.06], [0.9, 0.06]) : new Wall([-0.9, 0.06], [0, 0.06])), B = new Build(), H = new Build(), x = s < 0 ? 0.82 : 0.04, W = l(), L = 0.9; // tour page of the Dome: upright boards over a rail and low panels; five to a leaf, by eye
  B.rect(W, 0, L, 0.01, D.top - 0.01, 0, M.oakv); for (const [a, b, y0, y1] of [[0, 0.1, 0.01, D.top - 0.01], [0.8, L, 0.01, D.top - 0.01], [0.1, 0.8, D.top - 0.17, D.top - 0.01], [0.1, 0.8, 0.97, 1.13], [0.1, 0.8, 0.56, 0.68], [0.1, 0.8, 0.01, 0.13]]) B.slab(W, a, b, y0, y1, 0.035, M.oakv);
  for (let i = 0; i < 5; i++) B.slab(W, 0.112 + i * 0.1365, 0.112 + i * 0.1365 + 0.13, 1.14, D.top - 0.18, 0.018, M.oakv); for (const [a, b, y0, y1] of PANELS.slice(0, 3)) B.slab(W, a + 0.03, b - 0.03, y0 + 0.04, y1 - 0.04, 0.02, M.darkv);
  H.slab(l(), x, x + 0.04, 1.13, 1.64, 0.09, M.brass); return [B, H].map((b) => { const g = b.geometry(); for (const n of ['aC', 'aP']) g.deleteAttribute(n); return g; }); }
/** The dark board behind the glass of the door, seen from the porch, with the doorway left open */
export function backing() { const B = new Build(), W = new Wall([-1.81, 2.49], [1.81, 2.49]); B.rect(W, 0, 0.92, 0, 4.56, 0, M.dark); B.rect(W, 2.7, 3.62, 0, 4.56, 0, M.dark); B.rect(W, 0.92, 2.7, 3.36, 4.56, 0, M.dark); return B.geometry(); }
