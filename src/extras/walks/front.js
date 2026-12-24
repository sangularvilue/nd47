// The ground in front of the Basilica: the paver plaza with its pale curved band, the concrete round it, and the broad west walk of the God Quad with
// its dark brick edging. Lines come from the survey (OpenStreetMap ways 1599, 146 and the plaza outline) and the 2020s public-domain aerial; sizes, bond
// and colours from looking at the place. Plan frame here: u along the church front, w out from its wall, origin in the middle of the main doors.
import * as THREE from 'three';
import { TER } from '../../terrain.js';
import { areaOf, boxOf, Grid, minus, ribbon, rnd } from './plan.js';
import { seeded, LIFT } from './store.js';
import { Street } from '../streetscape/kit.js';
import { benchIron, bike } from '../streetscape/models.js';
import { MAKERS } from '../planting/plants.js';
import { pavers } from './pavers.js';
import { oval } from './oval.js';

export const SLABS = 10, PAVERS = 9, BRICK = 11; // surface kinds in surface.js
const O = [-43.392, -80.882], C = 0.99915, N = 0.04121; // main doors; the church stands 2.4 degrees off the grid
export const P = (u, w) => [O[0] + u * C + w * N, O[1] + u * N - w * C];
const quad = (u0, w0, u1, w1) => [P(u0, w1), P(u1, w1), P(u1, w0), P(u0, w0)];
const BIL = 'Basilica of the Sacred Heart';

// ---- the plaza ----
const W0 = -8.0, E0 = 9.3, IN = 3.35, FOOT = 14.0, AX = 0.08, HW = 1.3, FL = 1.7, BAND = 0.32; // west and east ends, half width of the pavers by the steps, far edge, the south path and its flare
const arc = (u) => 5.4 - u * u / 36, far = (u) => { const d = Math.abs(u - AX); return d < HW ? FOOT + FL : d > HW + FL ? FOOT : FOOT + FL - Math.sqrt(Math.max(0, FL * FL - (HW + FL - d) ** 2)); };
const cuts = (a, b, step) => { const n = Math.ceil((b - a) / step); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };
const strips = (us, top, foot) => us.slice(1).map((v, i) => { const u = us[i]; return [P(u, foot(u)), P(v, foot(v)), P(v, top(v)), P(u, top(u))]; });
export const FRONT_BEDS = [[1.95, 9.4], [-6.9, -1.79]].map(([a, b]) => { const us = cuts(a, b, 0.5); return [...us.map((u) => P(u, Math.max(far(u) + 0.1, 14.1))), P(b, 17.95), P(a, 17.95)]; }); // the two beds by the church doors
// ---- the west walk: middle line, south to north ----
const WEST = [[-22.9, -173.5], [-23.3, -170], [-22.6, -165], [-21.91, -160], [-19.42, -142], [-18.59, -136], [-17.85, -130], [-17.38, -124], [-16.385, -112], [-15.17, -97.5]], CORE = 2.05, EDGE = 0.30, TRIM = 0.18, FULL = CORE + EDGE + TRIM;
const NODE = [P(22, 7), [-21.5, -85.8], [-20.3, -84.7], [-19.6, -81.6], [-13.6, -81.3], [-9.4, -82.3], [-7.3, -83.9], [-7, -85.9], [-5.4, -87.2], [-5.1, -90.3], [-6, -92.7], [-7.3, -94.3], [-9.1, -96.3], [-10.8, -97.5], [-12.6, -98], [-13.1, -97.5], [-17.4, -97.5], [-18.1, -95.4], [-19.2, -93.8], [-20.7, -93.1], P(22, 13)];
const line = (p, w) => ribbon({ p, w, id: 0 }, () => false), side = (cells, t0, t1) => cells.map((q) => { const at = (p, m, t) => [p[0] + m[0] * t, p[1] + m[1] * t]; return { q, P: [at(q.a, q.A, t0), at(q.b, q.B, t0), at(q.b, q.B, t1), at(q.a, q.A, t1)] }; });
const tri = (ring) => THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(...p)), []).map((t) => t.map((i) => ring[i]));
const ccw = (Q) => (areaOf(Q) < 0 ? Q.slice().reverse() : Q);

// ---- the distance map: signed distance to a ring, negative inside ----
const distTo = (R, x, y) => { let d = 1e9, s = 1; for (let i = 0, k = R.length - 1; i < R.length; k = i++) { const [ax, ay] = R[k], [bx, by] = R[i], ex = bx - ax, ey = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))); d = Math.min(d, (x - ax - ex * t) ** 2 + (y - ay - ey * t) ** 2); if ((ay > y) !== (by > y) && x < ax + (y - ay) * ex / ey) s = -s; } return s * Math.sqrt(d); };
export function erase(maps, ring, ch) { // whatever channel ch says inside the ring, forget it
  const [x0, y0, x1, y1] = boxOf(ring), { S, X0, Y0, W, A } = maps; for (let j = Math.floor((y0 - Y0) * S) - 4; j <= (y1 - Y0) * S + 4; j++) for (let i = Math.floor((x0 - X0) * S) - 4; i <= (x1 - X0) * S + 4; i++) { const k = (j * W + i) * 4 + ch, v = Math.max(0, Math.min(255, (0.5 + distTo(ring, X0 + (i + 0.5) / S, Y0 + (j + 0.5) / S) / 4) * 255)); if (A[k] > v) A[k] = v; }
}

export function front(data, maps, walks = [], plan = null, gate = null) {
  const flats = [], holes = [], west = line(WEST, FULL * 2), kk = (kind, i) => seeded(kind, rnd(i * 37 + 11));
  // surfaces in order of right of way: each gives way to those before it. f: frame [dx, dy, r0, o0, half width or panel size, kind + seed]
  const lay = (Q, f) => { const box = boxOf(Q); let l = [ccw(Q)]; for (const h of holes) if (h.box[0] < box[2] && h.box[2] > box[0] && h.box[1] < box[3] && h.box[3] > box[1]) l = l.flatMap((A) => minus(A, h.q)); for (const A of l) if (areaOf(A) > 1e-4) flats.push({ P: A, f }); }, own = (Q) => { const q = ccw(Q); holes.push({ q, box: boxOf(q), c: { rank: -2, id: -1 }, i: 0 }); };
  const along = (list, t0, kind, n, shift = 0, size = -3) => { for (const { q, P: Q } of list) lay(Q, [q.d[0], q.d[1], q.a[0] * q.d[0] + q.a[1] * q.d[1] - q.s, q.a[1] * q.d[0] - q.a[0] * q.d[1] + t0 - shift, size, kk(kind, n)]); for (const { P: Q } of list) own(Q); };
  // brick edging and the light strip outside it, up the west walk; on the church side it turns with the kerb line towards the plaza
  const off = side(west, CORE + EDGE / 2, 1).map((s) => s.P), mid = [off[0][0], ...off.map((q) => q[1])], bend = line([...mid, [-17.75, -95.6], [-18.95, -93.95], [-20.6, -93.2], P(22.0, 12.83), P(E0, 12.83)], 1);
  along(side(bend, -EDGE / 2, EDGE / 2), -EDGE / 2, BRICK, 1); along(side(bend, EDGE / 2, EDGE / 2 + TRIM), EDGE / 2, SLABS, 2, 1.5);
  along(side(west, -CORE - EDGE, -CORE), -CORE - EDGE, BRICK, 3); along(side(west, -FULL, -CORE - EDGE), -FULL, SLABS, 4, 1.5);
  // plaza: band, pavers either side of it, a border course where the field by the steps ends
  const sq = (r, o, size, kind, n) => [C, N, O[0] * C + O[1] * N + r, O[1] * C - O[0] * N - o, size, kk(kind, n)], up = (r, o, n) => [N, -C, O[0] * N - O[1] * C + r, -(O[1] * N + O[0] * C) - o, -1, kk(PAVERS, n)], us = cuts(W0, E0, 0.5);
  along(side(line(us.map((u) => P(u, arc(u))), 1), -BAND, BAND), 0, SLABS, 5, 1.5, -1.25); // this panel size also means the paler, greener mix
  const main = [...new Set([...cuts(W0, AX - HW - FL, 1), ...cuts(AX - HW - FL, AX - HW, 0.14), ...cuts(AX - HW, AX + HW, 1.3), ...cuts(AX + HW, AX + HW + FL, 0.14), ...cuts(AX + HW + FL, E0, 1)].map((u) => +u.toFixed(4)))];
  const field = sq(0, 0, -1, PAVERS, 6), put = (list, f) => { for (const Q of list) lay(Q, f); for (const Q of list) own(Q); };
  for (const s of [-1, 1]) { const a = s < 0 ? -IN - 0.254 : IN, Q = [P(a, arc(IN)), P(a + 0.254, arc(IN)), P(a + 0.254, 0.1), P(a, 0.1)]; put([Q], up(0, a, 7)); }
  put(strips(main, (u) => arc(u) + BAND - 0.03, far), field); put(strips(cuts(-IN, IN, 0.7), () => -0.1, (u) => arc(u) - BAND + 0.03), field);
  if (plan && walks[1]) pavers(maps, walks[1], plan, { lay, own, along, side, line, seed: kk, SLABS });
  if (gate) oval(gate, { lay, own, along, side, line, seed: kk, BRICK });
  // concrete: links to the drive and to the west walk, aprons each side of the steps, the meeting of the walks at the north end
  put([quad(-18.5, 7, W0, 13), quad(E0, 7, 22, 13)], sq(0, -13, -2, SLABS, 8)); put([quad(W0, 0, -IN, 5.6), quad(IN, 1.2, E0, 5.6), quad(W0, -6.6, -4.3, 0), quad(-16.5, -5.1, W0, -2.5)], sq(W0, 0, -1.85, SLABS, 9)); put(tri(NODE), sq(0, -13, -2, SLABS, 10));

  // the map follows: nothing left of the old square, its kerbs or the red walk
  const ground = quad(-9.9, 24.8, 11.3, -0.6), ring = ccw(ground), pad = ccw([[-34.6, -82.6], [-30.4, -82.6], [-30.4, -79.6], [-34.6, -79.6]]), run = [...side(west, -FULL, FULL)].map((s) => s.P), sleeve = [...run.map((q) => q[0]), run.at(-1)[1], run.at(-1)[2], ...run.map((q) => q[3]).reverse()];
  for (const ch of [0, 2]) erase(maps, ring, ch); erase(maps, [[-46.5, -103], [-39.2, -103], [-39.2, -115.5], [-46.5, -115.5]], 0); erase(maps, sleeve, 2); erase(maps, NODE, 2); erase(maps, pad, 2);
  { const b = west.filter((q) => q.a[1] > -160), z = b.at(-1), f = (-98.4 - z.a[1]) / (z.b[1] - z.a[1]), at = (p, m, t) => [p[0] - m[0] * t, p[1] - m[1] * t], end = [z.a[0] + (z.b[0] - z.a[0]) * f, -98.4], E = (t) => [...b.map((q) => at(q.a, q.A, t)), at(end, z.B, t)]; erase(maps, [...E(FULL + 0.02), ...E(FULL + 2.4).reverse()], 0); maps.seg(0, [-18, -129.6], [-10.5, -128.85], 1.85); } // the survey draws this walk a little wide on the lawn side; the crossing walk goes back in
  const church = data.buildings.filter((b) => b.n === BIL || b.id === 16131678); for (const b of church) if (!b.part) maps.poly(2, b.o, b.hl, 0.15);
  for (const [a, b] of [[1.95, 9.4], [-6.9, -1.79]]) maps.poly(2, ccw([...cuts(a, b, 0.5).map((u) => P(u, Math.max(far(u) + 0.10, 14.1))), P(b, 17.95), P(a, 17.95)]), []); // no grass in the beds
  maps.poly(0, sleeve); maps.poly(0, NODE); for (const Q of [quad(-18.5, 7, W0, 13), quad(E0, 7, 22, 13), quad(W0, -6.6, -4.3, 0), quad(-16.5, -5.1, W0, -2.5), [...main.map((u) => P(u, far(u))), P(E0, 1), P(W0, 0)]]) maps.poly(0, Q);
  const way = (p, w) => { for (let i = 0; i + 1 < p.length; i++) maps.seg(0, p[i], p[i + 1], w / 2); };
  way([P(AX, 13), [-41.7, -120.1]], 2.6); way([[-35.1, -82.4], [-33.9, -81.6], [-30.8, -79.7], [-28.2, -77.2], [-26.2, -74.2], [-24.1, -69.8], [-22.6, -64.9], [-21.4, -60.8]], 3.2); // straight path into the trees; the curving walk along the nave
  way([[-64, -82.3], [-62.5, -84.1], [-61.1, -86.7], [-60.4, -89.2], [-60.4, -90.9], [-61, -94.3], [-62.8, -97.3], [-65.5, -99.6]], 2.6); // round the turning circle
  // the survey gives every footway 2.6 m; lamps and bins keep clear of these by their true widths
  const wide = [[[-18.4, -89.8], [-60.4, -90.9], 6.4], [[-18.3, -130], [-12.9, -89.5], FULL * 2], [[-18.3, -130], [-20.5, -166.8], FULL * 2]], same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.3; for (const [a, b, w] of wide) for (const r of data.roads) if (r.f && ((same(r.p[0], a) && same(r.p.at(-1), b)) || (same(r.p[0], b) && same(r.p.at(-1), a)))) r.w = Math.max(r.w, w);
  // other modules plan by the survey's own squares: hand this one back to them, so no lamp or bed lands on it
  data.areas.push({ t: 'paved', o: ccw([...main.map((u) => P(u, far(u))), P(E0, 0.5), P(W0, 0.5)]), hl: [], n: '' }); for (const Q of [quad(-18.5, 7, W0, 13), quad(E0, 7, 22, 13), sleeve]) data.areas.push({ t: 'paved', o: ccw(Q), hl: [], n: '' });

  const chain = { p: WEST, w: CORE * 2, kind: 0, gq: false, steps: false, trail: false, shut: true, own: true, rank: -1, id: 9001, L: 77 };
  return { chain, holes, flats, walks: walks.flatMap((q) => { const all = [q.o, ...q.hl].flat(); return THREE.ShapeUtils.triangulateShape(q.o.map((p) => new THREE.Vector2(...p)), q.hl.map((r) => r.map((p) => new THREE.Vector2(...p)))).map((t) => ccw(t.map((i) => all[i]))).map((q) => ({ q, box: boxOf(q) })); }), clear: [ring, pad, ...run.map(ccw), ...tri(NODE).map(ccw)].map((q) => ({ q, box: boxOf(q) })), lay: (S) => { const fr = new Map(); for (const { P: Q, f } of flats) { const k = f.join(); if (!fr.has(k)) fr.set(k, S.frame(f[0], f[1], f[2], f[3], 1, f[4], f[5], LIFT + 0.001)); S.flat(Q, fr.get(k)); } } };
}

// The quad's model brings its own floor for these places, some of it streamed in later. Cut our outline out of every such mesh, once.
// Its red walks go altogether: the aerial shows pale concrete, on slightly different lines. Beds and plants beside the middle walk move over with it.
const OLD = /\|gq(field|band|plaza)(\||$)/, FLOOR = /\|gq(mulch|lime|plain)(\||$)/, STRIP = [12, -130, 36, -50], ROW = [13, -57.5, 29, -53.9]; // the steel strips along those beds stay behind on the walk, and a row of shrubs on the landing: both go
export const bedShift = (x, y) => (x > 13 && x < 33.5 && y > -128 && y < -53 ? (x < 21.3 - (y + 60) * 0.0417 ? -0.85 : -0.5) : 0);
export class Cutter {
  constructor(scene, clear, walks) { this.scene = scene; this.walks = walks; clear = [...clear, ...walks]; this.clear = clear; this.grid = new Grid(6); for (const k of clear) this.grid.add(k); this.seen = new WeakSet(); this.todo = []; this.box = clear.reduce((b, c) => [Math.min(b[0], c.box[0]), Math.min(b[1], c.box[1]), Math.max(b[2], c.box[2]), Math.max(b[3], c.box[3])], [1e9, 1e9, -1e9, -1e9]); }
  update(ms = 2.5) { // a mesh waiting its turn stays hidden, so nothing of the old floor shows through meanwhile
    this.root ||= this.scene.getObjectByName('godquad'); const r = this.root; if (!r) return;
    { for (const g of r.children) if (g.isGroup && !this.seen.has(g)) { this.seen.add(g); for (const m of g.children) if (m.isMesh && OLD.test(m.material.userData?.key || '')) m.visible = false; else if (m.isMesh && FLOOR.test(m.material.userData?.key || '') && this.meets(m)) { m.visible = false; this.todo.push(m); } } }
    if (!this.moved) this.shift(r); if (!this.todo.length) return; const t = performance.now(); do { const m = this.todo.pop(); m.visible = true; this.cut(m); } while (this.todo.length && performance.now() - t < ms);
  }
  shift(r) { // what grows in the quad: beside the middle walk it moves with its bed, and nothing stands on a walk
    this.moved = true; const M = new THREE.Matrix4(); for (const m of r.children) { if (m.isMesh && !m.isInstancedMesh && m.geometry.index && m.geometry.boundingBox) { m.updateMatrix(); const g = m.geometry, p = g.attributes.position, I = g.index, e = m.matrix.elements, keep = []; for (let i = 0; i < I.count; i += 3) { const a = I.getX(i), x = e[12] + p.getX(a) * e[0], y = -e[14] - p.getZ(a) * e[0]; if (!(x > ROW[0] && x < ROW[2] && y > ROW[1] && y < ROW[3])) keep.push(a, I.getX(i + 1), I.getX(i + 2)); } if (keep.length < I.count) { g.setIndex(keep); if (!keep.length) m.visible = false; } } if (!m.isInstancedMesh) continue; let n = 0; for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M); const e = M.elements, d = bedShift(e[12], -e[14]), x = e[12] + d, y = -e[14], on = this.walks.some((k) => k.box[0] < x && k.box[2] > x && k.box[1] < y && k.box[3] > y && k.q.every((a, j) => { const b = k.q[(j + 1) % 3]; return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) > 0; })); if (!d && !on) continue; e[12] = x; if (on) e[13] = -900; m.setMatrixAt(i, M); n++; } if (n) m.instanceMatrix.needsUpdate = true; }
  }
  meets(m) { const b = m.geometry.boundingBox; if (!b) return false; /* built by hand on a hall, no floor */ const k = m.material.userData.key, B = /\|gqlime(\||$)/.test(k) ? this.clear[0].box : /\|gqplain(\||$)/.test(k) ? STRIP : this.box, e = m.matrix.elements, s = e[0], ox = e[12], oy = -e[14]; return !(ox + b.min.x * s > B[2] || ox + b.max.x * s < B[0] || oy - b.max.z * s > B[3] || oy - b.min.z * s < B[1]); }
  cut(m) {
    const g = m.geometry, plain = /\|gqplain(\||$)/.test(m.material.userData.key), B = this.box, e = m.matrix.elements, s = e[0], ox = e[12], oy = -e[14], pos = g.attributes.position, ix = g.index, lime = plain || /\|gqlime(\||$)/.test(m.material.userData.key);
    const n = pos.count, X = new Float32Array(n), Y = new Float32Array(n), keep = [], add = []; for (let i = 0; i < n; i++) { X[i] = ox + pos.getX(i) * s; Y[i] = oy - pos.getZ(i) * s; } const mulch = !lime; let moved = false; if (mulch) for (let i = 0; i < n; i++) { const d = bedShift(X[i], Y[i]); if (d) { X[i] += d; moved = true; } }
    for (let t = 0; t < ix.count; t += 3) {
      const a = ix.getX(t), b = ix.getX(t + 1), c = ix.getX(t + 2), x0 = Math.min(X[a], X[b], X[c]), x1 = Math.max(X[a], X[b], X[c]), y0 = Math.min(Y[a], Y[b], Y[c]), y1 = Math.max(Y[a], Y[b], Y[c]);
      if (x0 > B[2] || x1 < B[0] || y0 > B[3] || y1 < B[1]) { keep.push(a, b, c); continue; }
      if (lime) { const x = (x0 + x1) / 2, y = (y0 + y1) / 2, q = plain ? STRIP : this.clear[0].box; if (!(x > q[0] && x < q[2] && y > q[1] && y < q[3] && e[13] + pos.getY(a) * s < TER.h(x, y) + 0.5)) keep.push(a, b, c); continue; }
      const T = [[X[a], Y[a]], [X[b], Y[b]], [X[c], Y[c]]], A = areaOf(T); if (Math.abs(A) < 1e-7) { if (![...this.grid.near([x0, y0, x1, y1])].some((k) => k.box[0] < x0 && k.box[2] > x1 && k.box[1] < y0 && k.box[3] > y1)) keep.push(a, b, c); continue; } if (A < 0) T.reverse();
      let f = [T], hit = false; for (const k of this.grid.near([x0, y0, x1, y1])) { if (k.box[0] >= x1 || k.box[2] <= x0 || k.box[1] >= y1 || k.box[3] <= y0) continue; const h = f.flatMap((P) => { const r = minus(P, k.q); if (r.length !== 1 || r[0] !== P) hit = true; return r; }); f = h; if (!f.length) break; }
      if (!hit) { keep.push(a, b, c); continue; }
      for (const P of f) { const v = P.map(([x, y]) => { const w0 = ((X[b] - x) * (Y[c] - y) - (X[c] - x) * (Y[b] - y)) / (2 * A), w1 = ((X[c] - x) * (Y[a] - y) - (X[a] - x) * (Y[c] - y)) / (2 * A); add.push([a, b, c, w0, w1, 1 - w0 - w1]); return n + add.length - 1; }); if (A < 0) v.reverse(); for (let i = 2; i < v.length; i++) keep.push(v[0], v[i - 1], v[i]); }
    }
    if (keep.length === ix.count && !add.length && !moved) return; if (!keep.length) { m.visible = false; m.geometry.setIndex([]); return; }
    const h = new THREE.BufferGeometry(); for (const k in g.attributes) { const q = g.attributes[k], z = q.itemSize, out = new Float32Array((n + add.length) * z); for (let i = 0; i < n; i++) for (let c = 0; c < z; c++) out[i * z + c] = q.getComponent(i, c); if (moved && k === 'position') for (let i = 0; i < n; i++) out[i * z] = (X[i] - ox) / s; add.forEach(([a, b, c, u, v, w], i) => { for (let j = 0; j < z; j++) out[(n + i) * z + j] = out[a * z + j] * u + out[b * z + j] * v + out[c * z + j] * w; }); h.setAttribute(k, new THREE.BufferAttribute(out, z)); }
    h.setIndex(keep); h.boundingBox = g.boundingBox; h.boundingSphere = g.boundingSphere; g.dispose(); m.geometry = h;
  }
}

// ---- what stands round the plaza ----
const DARK = { t: 'benchIron', c: 0.60 };
const dark = (l) => { // the cast-iron bench without its footing slab, in weathered near-black slats
  const g = benchIron(l), M = g.attributes.aMat, A = g.attributes.aCol, I = g.index, keep = []; for (let i = 0; i < I.count; i += 3) if (Math.round(M.getZ(I.getX(i)) * 25.5) !== 4) keep.push(I.getX(i), I.getX(i + 1), I.getX(i + 2)); g.setIndex(keep); for (let i = 0; i < A.array.length; i++) if (i % 4 < 3) A.array[i] *= DARK.c; g.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1)); return g;
};
// late in the year the heads have gone from pink to cream, some already the tan of paper
const october = (g) => { const c = g.attributes.color, u = g.attributes.uv, v = g.attributes.aV; for (let i = 0; i < c.count; i++) if (u.getX(i) > 0.75 && u.getY(i) > 0.5 && u.getY(i) < 0.75) { const t = Math.max(0, v.getY(i) * 1.5 - 0.5); c.setXYZ(i, c.getX(i) * (1.06 - 0.20 * t), c.getY(i) * (1.42 - 0.42 * t), c.getZ(i) * (0.98 - 0.42 * t)); } return g; };
export class Furnish {
  constructor(ctx, group) {
    this.scene = ctx.scene; this.group = group; const at = (t, u, w, a, o = {}) => { const [x, y] = P(u, w); return { t, x, y, z: LIFT, a: a + N, ...o }; }, F = Math.PI;
    const items = [at('bench', 6.0, 13.35, F), at('bike', 7.75, 13.5, 0.12, { tint: '#3aa79f', s: 1 })];
    for (const it of items) if (it.t === 'bike') { it.m = new THREE.Matrix4().compose(new THREE.Vector3(it.x, TER.h(it.x, it.y) + it.z, -it.y), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.09, it.a, 0, 'YXZ')), new THREE.Vector3(1, 1, 1)); }
    this.street = new Street({ bench: { lods: [dark(0), dark(1)], near: 30, cull: 240 }, bike: { lods: [bike(0), bike(1)], near: 26, cull: 160 } }, items, group, TER);
    ctx.colliders.push({ o: quad(5.05, 13.0, 6.95, 13.7) }, { o: quad(6.95, 13.3, 8.6, 13.7) }); this.items = items;
    // hydrangeas either side of the path's mouth, three deep, not quite in rows
    this.beds = [[1.95, 9.4], [-6.9, -1.79]]; const pl = this.plants = []; for (const [a, b] of this.beds) for (let r = 0; r < 3; r++) { const n = Math.round((b - a) / 1.22); for (let i = 0; i < n; i++) { const h = rnd(i * 71 + r * 13 + Math.round(a * 9)), g = rnd(i * 31 + r * 97 + 5), u = a + (i + 0.5 + (r % 2 ? 0.25 : -0.2)) * (b - a) / n + (h - 0.5) * 0.3, w = 14.95 + r * 1.1 + (g - 0.5) * 0.3; if (Math.abs(u - AX) < HW + 0.75 || (r === 0 && w < far(u) + 0.6)) continue; pl.push([...P(u, w), h * 6.283, 0.92 + 0.26 * g]); } }
  }
  // the planting module owns the plants, their atlas and their mulch; once it has been built, borrow them
  plant() {
    const G = this.scene.getObjectByName('planting'), mulch = this.scene.getObjectByName('planting-mulch'); if (!G) return false; const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    for (let l = 0; l < 3; l++) { const src = G.getObjectByName('planting-hydrangea-' + l); if (!src) continue; const im = new THREE.InstancedMesh(october(MAKERS.hydrangea(l)), src.material, this.plants.length); this.plants.forEach(([x, y, a, s], i) => { im.setMatrixAt(i, M.compose(new THREE.Vector3(x, TER.h(x, y) + 0.05, -y), q.setFromAxisAngle(up, a), new THREE.Vector3(s, s * 0.98, s))); const v = 0.88 + 0.22 * rnd(i * 7 + 3); im.setColorAt(i, c.setRGB(v, v * 0.97, v * 0.9)); }); im.customDepthMaterial = src.customDepthMaterial; im.castShadow = l < 2; im.receiveShadow = true; im.computeBoundingSphere(); this.group.add(im); }
    if (mulch) { // a low mound cut clean along its edge
      const p = [], uv = [], col = [], ix = []; for (const [a, b] of this.beds) { const us = cuts(a, b, 0.35), R = 9, v0 = p.length / 3; us.forEach((u) => { const e = Math.min(1, Math.min(u - a, b - u) / 0.5), w0 = Math.max(far(u) + 0.10, 14.1), w1 = 17.95 - 0.55 * (1 - e) ** 2; for (let k = 0; k <= R; k++) { const t = k / R, w = w0 + (w1 - w0) * t, [x, y] = P(u, w), h = Math.min(1, Math.min(t, 1 - t) * 7) * Math.min(1, e * 1.5 + 0.1), ao = 0.55 + 0.35 * rnd(Math.round(x * 5) * 7 + Math.round(y * 5)); p.push(x, TER.h(x, y) - 0.03 + 0.10 * h, -y); uv.push(x / 1.5, y / 1.5); col.push(ao * 1.9, ao * 1.95, ao * 1.85); } }); // the shared mulch goes black in the church's shade
        for (let i = 0; i + 1 < us.length; i++) for (let k = 0; k < R; k++) { const o = v0 + i * (R + 1) + k, n = o + R + 1; ix.push(o, o + 1, n, o + 1, n + 1, n); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; g.setIndex(ix); g.computeVertexNormals(); }
      const m = new THREE.Mesh(g, mulch.material); m.receiveShadow = true; this.group.add(m);
    } return true;
  }
  update(cam) { this.street.update(cam.x, -cam.z); if (!this.done) this.done = this.plant(); }
}
