// Walks: every footpath in the survey as real slabs. walks/plan.js cuts the plan into panels that meet without gap or overlap, walks/surface.js
// draws them, and this file lays them on the lidar grid in 64 m tiles, with their edges, corner fillers, warning plates, covers, drains and steps.
import * as THREE from 'three';
import { TER } from '../terrain.js';
import { GroundMaps, setGround, groundMaterial, terrainTiles, loadGround } from '../ground.js';
import { inPoly, obb } from '../geo.js';
import { dress } from './walks/dressing.js';
import { plan, chains, drape, minus, half, areaOf, boxOf, Grid, KIND, rnd, panelRise } from './walks/plan.js';
import { loadSurface, walkMaterial, JOINT } from './walks/surface.js';

export const LIFT = 0.030; // slabs stand this far above the turf's soil line [m], give or take what each has settled
const TILE = 64, RADIUS = { ultra: 300, high: 190, low: 100 }, EDGE = { ultra: 75, high: 45, low: 0 };
let FLIGHTS = [];
// top of a flight of steps at a plan point, or null: for whoever wants to stand on it
export function stepHeight(x, y) { for (const f of FLIGHTS) { const h = f(x, y); if (h != null) return h; } return null; }

class Batch { // growing typed arrays, cut into tiles
  constructor() { this.m = new Map(); }
  at(x, y) { const k = Math.floor(x / TILE) + ',' + Math.floor(y / TILE); let b = this.m.get(k); if (!b) this.m.set(k, b = { p: [], n: [], f: [], d: [], x: [] }); return b; }
  static v(b, x, y, z, n, s, t, hw, k, dir, low = 0, apron = 0) { b.p.push(x, z, -y); b.n.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); b.f.push(s, t, hw, k); b.d.push(dir[0] * 127, dir[1] * 127, low * 127, apron * 127); return b.p.length / 3 - 1; }
  build(mat, group) {
    const out = []; for (const b of this.m.values()) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b.n), 4, true)); g.setAttribute('aF', new THREE.BufferAttribute(new Float32Array(b.f), 4)); g.setAttribute('aD', new THREE.BufferAttribute(new Int8Array(b.d), 4, true));
      g.setIndex(new THREE.BufferAttribute(b.p.length / 3 > 65535 ? new Uint32Array(b.x) : new Uint16Array(b.x), 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); out.push(m);
    } this.m = null; return out;
  }
}
// terrain normal, blended the way the ground mesh blends it
function normalAt(x, y) {
  const T = TER.t, fx = (x - T.x0) / T.cs - 0.5, fy = (y - T.y0) / T.cs - 0.5, c = Math.max(1, Math.min(T.W - 3, Math.floor(fx))), r = Math.max(1, Math.min(T.H - 3, Math.floor(fy))), u = Math.max(0, Math.min(1, fx - c)), v = Math.max(0, Math.min(1, fy - r)), d = T.d, W = T.W; let gx = 0, gy = 0;
  for (const [i, j, w] of [[c, r, (1 - u) * (1 - v)], [c + 1, r, u * (1 - v)], [c, r + 1, (1 - u) * v], [c + 1, r + 1, u * v]]) { const k = j * W + i; gx += w * (d[k + 1] - d[k - 1]) / 4; gy += w * (d[k + W] - d[k - W]) / 4; }
  const l = Math.hypot(gx, gy, 1); return [-gx / l, 1 / l, gy / l];
}

// slide a line to the middle of the paved strip it runs in, and take that strip's width
function recentre(c, D) {
  const st = []; let L = 0; for (let i = 0; i + 1 < c.p.length; i++) { const a = c.p[i], b = c.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.max(1, Math.round(l / 1.5)); for (let k = 0; k < n; k++) st.push({ p: [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], n: [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] }); L += l; }
  if (st.length < 3) return; st.push({ p: c.p.at(-1), n: st.at(-1).n });
  for (const q of st) { const on = (t) => D(q.p[0] + q.n[0] * t, q.p[1] + q.n[1] * t)[0] < 0; let t0 = null; for (const t of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) if (on(t)) { t0 = t; break; } if (t0 == null) continue; let a = t0, b = t0; while (b - t0 < 4 && on(b + 0.1)) b += 0.1; while (t0 - a < 4 && on(a - 0.1)) a -= 0.1; if (b - a < 6.5) { q.w = b - a; q.m = (a + b) / 2; } }
  const ws = st.filter((q) => q.w).map((q) => q.w).sort((a, b) => a - b); if (ws.length < 3) return; const w = ws[ws.length >> 1]; let last = 0; c.w = Math.max(1.4, Math.min(5.5, w));
  const off = st.map((q) => (q.w && Math.abs(q.w - w) < 0.7 ? q.m : null)); st.forEach((q, i) => { let s = 0, k = 0; for (let j = Math.max(0, i - 3); j <= Math.min(st.length - 1, i + 3); j++) if (off[j] != null) { s += off[j]; k++; } if (k) last = s / k; q.o = last; }); c.p = st.map((q) => [q.p[0] + q.n[0] * q.o, q.p[1] + q.n[1] * q.o]);
}

export async function build(ctx) {
  const { scene, data, renderer, quality } = ctx, lite = ctx.lite; let maps = ctx.world?.maps, stage = null;
  if (ctx.stage) { const s = await import('./walks/stage.js'); stage = await s.setup(ctx, { loadGround, GroundMaps, setGround, groundMaterial, terrainTiles }); maps = stage.maps; }
  const tags = (await fetch(new URL('../../data/walks.json', import.meta.url)).then((r) => r.json()).catch(() => ({ ways: {} }))).ways, group = new THREE.Group(); group.name = 'walks';
  const D = (x, y) => maps.at(x, y), list = stage?.chains || chains(data, tags);
  // hard-surfaced trails join the walks; nothing is drawn in rooms, on roads or in squares
  for (const c of list) if (c.trail) for (let i = 0; i + 1 < c.p.length; i++) maps.seg(0, c.p[i], c.p[i + 1], c.w / 2);
  for (const c of list) if (c.gq && !c.steps) recentre(c, D); // the quad's own plan knows its walks better than the survey's lines do
  const P = plan(data, tags, { chains: list, keep: (x, y) => { const d = D(x, y); return d[1] > 0.12 && d[2] > 0.02; } });

  // corners become part of the paved map, so turf stays off them; beside some of them feet have worn the lawn to soil
  for (const k of P.corners) { if (P.grid.near(boxOf([k.mid])).size && k.tri.length < 1) continue; if (D(...k.mid)[1] < 0.05 || D(...k.mid)[2] < 0.05) continue; maps.poly(0, k.ring, []); if (k.h > 0.6) { const r = 0.35 + 0.7 * k.h, x = k.mid[0] + k.out[0] * r * 0.55, y = k.mid[1] + k.out[1] * r * 0.55; maps.near1([x, y], [x + 0.01, y], r + 0.8, (i, d) => { const e = D(maps.X0 + i % maps.W1 + 0.5, maps.Y0 + Math.floor(i / maps.W1) + 0.5); if (Math.min(e[0], e[1], e[2]) < 0.6) return; const v = 215 * Math.exp(-((d / r) ** 2)); if (v > maps.B[i * 4 + 3]) maps.B[i * 4 + 3] = v; }); } }
  maps.texA.needsUpdate = maps.texB.needsUpdate = true;
  if (lite) { stage?.finish(); return { stats: { chains: list.length, corners: P.corners.length } }; } // phones keep the ground shader's walks

  const mat = walkMaterial(await loadSurface(renderer, new URL('../../assets/walks/', import.meta.url).href, 1024), RADIUS[quality] || 190), top = new Batch(), rim = new Batch();
  const code = (c) => c.kind + 0.02 + 0.93 * rnd(c.id * 7 + 1), T = TER.t, t00 = performance.now(), stats = { chains: list.length, pieces: 0, triangles: 0, rimTriangles: 0, plates: 0, covers: 0, drains: 0, flights: 0 };
  const lift = (x, y) => { const d = D(x, y); return LIFT * Math.max(0, Math.min(1, d[1] / 0.35)); };
  const slabTop = (cell, x, y, pn = null) => { const g = TER.h(x, y), d = D(x, y), f = Math.max(0, Math.min(1, d[1] / 0.35)); if (cell.c.kind !== KIND.concrete) return g + LIFT * 0.7 * f; const sp = JOINT(cell.c.w / 2), s = cell.run(x, y); return g + f * (LIFT + panelRise(cell.c.id, pn ?? Math.floor(s / sp), s, cell.off(x, y), sp)); };
  const lay = (poly, cell, kk, hw, run, off, up = 0, top3 = null) => drape(poly, T, (Q) => {
    let cx = 0, cy = 0; for (const q of Q) { cx += q[0] / Q.length; cy += q[1] / Q.length; } const d = D(cx, cy); if (up === 0 && (d[1] < -1.1 || ((kk < 1 || kk >= 2) && (hw > 0 || hw < -40) && d[2] < -1.1))) return; const b = top.at(cx, cy); let o = -1;
    for (let i = 0; i < Q.length; i++) { const [x, y] = Q[i], v = Batch.v(b, x, y, top3 ? top3(x, y) : TER.h(x, y) + (up || lift(x, y)), normalAt(x, y), run(x, y), off(x, y), hw, kk, cell); if (o < 0) o = v; if (i > 1) b.x.push(o, v - 1, v); } stats.triangles += Q.length - 2;
  });
  const panels = quality !== 'low'; for (const p of P.pieces) slab(p.P, p.cell, p.cell.c.gq ? -p.cell.c.w / 2 : p.corner ? -50 - p.cell.c.w / 2 : p.cell.c.w / 2);
  function slab(poly, q, hw) { // one piece of plan, sawn at every joint
    const kk = code(q.c); stats.pieces++; if (q.c.kind !== KIND.concrete || !panels) return lay(poly, q.d, kk, hw, q.run, q.off, 0, (x, y) => slabTop(q, x, y));
    const sp = JOINT(q.c.w / 2); let lo = 1e9, hi = -1e9; for (const v of poly) { const s = q.run(...v); lo = Math.min(lo, s); hi = Math.max(hi, s); } let rest = poly;
    for (let j = Math.floor(lo / sp + 1e-4); rest.length > 2; j++) {
      const e = (j + 1) * sp, last = e >= hi - 1e-3, f = (e - q.s) / q.L, o = [q.a[0] + (q.b[0] - q.a[0]) * f, q.a[1] + (q.b[1] - q.a[1]) * f], m = [q.A[0] + (q.B[0] - q.A[0]) * f, q.A[1] + (q.B[1] - q.A[1]) * f], l = Math.hypot(...m), a = m[1] / l, b = -m[0] / l, c = a * o[0] + b * o[1], part = last ? rest : half(rest, a, b, c);
      if (part.length > 2) lay(part, q.d, kk, hw, (x, y) => Math.max(j * sp + 1e-4, Math.min(e - 1e-4, q.run(x, y))), q.off, 0, (x, y) => slabTop(q, x, y, j));
      if (last) break; rest = half(rest, -a, -b, -c);
      const cut = part.filter((v) => Math.abs(a * v[0] + b * v[1] - c) < 1e-5); if (cut.length < 2 || !EDGE[quality]) continue; cut.sort((u, v) => q.off(...u) - q.off(...v)); const A = cut[0], B = cut.at(-1), n = Math.max(1, Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) / 0.9)); // the step between two panels has a face: the higher slab's own concrete, dirty where it meets the lower
      for (let i = 0; i < n; i++) { const [u, v] = [i / n, (i + 1) / n].map((k) => [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k]), h = [u, v].map((w) => [slabTop(q, ...w, j), slabTop(q, ...w, j + 1)]), up = h[0][0] + h[1][0] > h[0][1] + h[1][1], N = up ? [q.d[0], 0.4, -q.d[1]] : [-q.d[0], 0.4, q.d[1]], G = rim.at(...u), V = (w, y, low) => Batch.v(G, w[0], w[1], y, N, e + (up ? -0.03 : 0.03), q.off(...w), hw, kk, q.d, low), W = [V(u, Math.min(...h[0]) - 0.002, 0.7), V(v, Math.min(...h[1]) - 0.002, 0.7), V(v, Math.max(...h[1]), 0.1), V(u, Math.max(...h[0]), 0.1)]; if (up) G.x.push(W[0], W[2], W[1], W[0], W[3], W[2]); else G.x.push(W[0], W[1], W[2], W[0], W[2], W[3]); stats.rimTriangles += 2; }
    }
  }
  // inside the quad the outline comes from its own plan, a little wider than the survey's lines: a margin on each side, trimmed by the shader
  { const G = new Grid(); for (const q of P.cells) if (q.c.gq) for (const s of [-1, 1]) { const w = q.c.w / 2, W = w + 0.7, at = (p, m, t) => [p[0] + m[0] * t, p[1] + m[1] * t], Q = s > 0 ? [at(q.a, q.A, w), at(q.b, q.B, w), at(q.b, q.B, W), at(q.a, q.A, W)] : [at(q.a, q.A, -W), at(q.b, q.B, -W), at(q.b, q.B, -w), at(q.a, q.A, -w)]; if (areaOf(Q) < 0.01) continue; const box = boxOf(Q); let f = [Q]; for (const o of P.grid.near(box)) if (o !== q) f = f.flatMap((A) => minus(A, o.q)); for (const o of G.near(box)) f = f.flatMap((A) => minus(A, o.q)); if (Q.every((v, i) => { const a = Q[(i + 1) % 4], b = Q[(i + 2) % 4]; return (a[0] - v[0]) * (b[1] - a[1]) - (a[1] - v[1]) * (b[0] - a[0]) > 0; })) G.add({ q: Q, box }); for (const A of f) if (areaOf(A) > 0.01 && A.some((v) => D(v[0], v[1])[0] < 0.3)) slab(A, q, -w); }
  }

  // squares in clay pavers, coursed along their long side
  const squares = (stage?.squares || data.areas).filter((a) => a.t === 'plaza');
  squares.forEach((a, id) => { const o = obb(a.o); if (!o) return; const d = o.u, kk = KIND.brick + 0.02 + 0.93 * rnd(id * 13 + 5), run = (x, y) => (x - o.c[0]) * d[0] + (y - o.c[1]) * d[1], off = (x, y) => -(x - o.c[0]) * d[1] + (y - o.c[1]) * d[0], pts = a.o.map((p) => new THREE.Vector2(...p)), hl = (a.hl || []).map((r) => r.map((p) => new THREE.Vector2(...p))), all = pts.concat(...hl); let f = []; try { f = THREE.ShapeUtils.triangulateShape(pts, hl); } catch (e) { return; } for (const t of f) { let Q = t.map((i) => [all[i].x, all[i].y]); if (areaOf(Q) < 0) Q.reverse(); lay(Q, d, kk, 500, run, off); } });

  // an edge breaks where its slabs do, so each length of arris belongs to one panel
  function atJoints({ a, b, cell }) {
    if (cell.c.kind !== KIND.concrete || !panels) return [[a, b]]; const sp = JOINT(cell.c.w / 2), s0 = cell.run(...a) / sp, s1 = cell.run(...b) / sp, at = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], cut = [0];
    if (Math.abs(s1 - s0) > 1e-6) for (let j = Math.ceil(Math.min(s0, s1)); j <= Math.max(s0, s1); j++) { const u = (j - s0) / (s1 - s0); if (u > 0.002 && u < 0.998) cut.push(u); } cut.push(1); cut.sort((p, q) => p - q);
    return cut.slice(1).map((u, i) => [at(cut[i]), at(u)]);
  }
  // slab sides: a rounded arris and a face that runs down into the soil
  if (EDGE[quality]) for (const e of P.edges) for (const [a, b] of atJoints(e)) {
    const { n, cell } = e, k = code(cell.c), hw = cell.c.w / 2, B = rim.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), rows = [a, b].map((p) => { const N = normalAt(...p), s = cell.run(...p), t = cell.off(...p), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], pj = Math.floor(cell.run(...mid) / JOINT(hw)), u = slabTop(cell, ...p, pj) - TER.h(...p), far = 0.05 + 0.09 * rnd(Math.round(p[0] * 41) + Math.round(p[1] * 37) * 1009); return [[0, u, 0.0], [0.007, u - 0.004, 0.25], [0.012, u - 0.013, 0.55], [0.014, 0.005, 1], [far, 0.002, 0.9, 1]].map(([o, h, l, ap = 0]) => { const x = p[0] + n[0] * o, y = p[1] + n[1] * o, w = ap ? 0 : l * 1.3, m = [N[0] + n[0] * w, N[1], N[2] - n[1] * w], L = Math.hypot(...m); return Batch.v(B, x, y, TER.h(p[0], p[1]) + h, m.map((v) => v / L), s, t, hw, k, cell.d, l, ap); }); });
    for (let i = 0; i < 4; i++) B.x.push(rows[0][i], rows[1][i], rows[0][i + 1], rows[1][i], rows[1][i + 1], rows[0][i + 1]); stats.rimTriangles += 8;
  }

  if (EDGE[quality]) for (const { a, b, cell } of P.seams) { // cold joints between neighbouring pours
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], w = 0.0055, Q = [[a[0] + d[1] * w, a[1] - d[0] * w], [b[0] + d[1] * w, b[1] - d[0] * w], [b[0] - d[1] * w, b[1] + d[0] * w], [a[0] - d[1] * w, a[1] + d[0] * w]];
    drape(Q, T, (q) => { const B = rim.at(...q[0]); let o = -1; q.forEach(([x, y], i) => { const v = Batch.v(B, x, y, slabTop(cell, x, y) + 0.003, normalAt(x, y), 0, 0, 9, 8.5, cell.d); if (o < 0) o = v; if (i > 1) B.x.push(o, v - 1, v); }); }); stats.seams = (stats.seams || 0) + 1;
  }

  // ironwork: warning plates where a walk meets a street, box lids, round covers, drains at the low points
  const iron = (cell, c, d, size, L, W, round = 0) => { // L along d, W across; tiled every `size`
    const n = [-d[1], d[0]], nx = Math.max(1, Math.round(W / size)), ny = Math.max(1, Math.round(L / size)), at = (s, t) => [c[0] + d[0] * s + n[0] * t, c[1] + d[1] * s + n[1] * t];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const t0 = (i - nx / 2) * size, s0 = (j - ny / 2) * size; const Q = round ? Array.from({ length: 28 }, (_, k) => at(s0 + size / 2 + Math.cos(k / 28 * 6.28318) * size / 2, t0 + size / 2 - Math.sin(k / 28 * 6.28318) * size / 2)) : [at(s0, t0 + size), at(s0, t0), at(s0 + size, t0), at(s0 + size, t0 + size)]; if (areaOf(Q) < 0) Q.reverse(); lay(Q, d, KIND.iron + cell + 0.5, 9, (x, y) => ((x - c[0]) * d[0] + (y - c[1]) * d[1] - s0) / size, (x, y) => ((x - c[0]) * n[0] + (y - c[1]) * n[1] - t0) / size, LIFT + 0.009); }
  };
  const STREET = new Set(['unclassified', 'residential', 'tertiary', 'secondary', 'primary']), streets = new Grid(16);
  for (const r of data.roads) if (!r.f) for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], m = r.w / 2 + 1; streets.add({ r, a, b, box: [Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m] }); }
  const seat = []; const clear = (p, r) => !seat.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < r + q[2]);
  for (const c of list) {
    if (c.steps || c.kind === KIND.gravel) continue; let since = 14 + 40 * rnd(c.id + 3), was = null; const sp = JOINT(c.w / 2), hw = c.w / 2;
    for (const q of c.cells) { const st = 0.2; for (let u = 0; u < q.L; u += st) {
      const p = [q.a[0] + q.d[0] * u, q.a[1] + q.d[1] * u], sR = D(...p)[1], sgn = sR < 0; since += st;
      if (was != null && sgn !== was) { // over the edge of some asphalt: a street, not a drive?
        const o = [...streets.near([p[0], p[1], p[0], p[1]])].find((o) => { const ex = o.b[0] - o.a[0], ey = o.b[1] - o.a[1], L = Math.hypot(ex, ey) || 1, t = Math.max(0, Math.min(1, ((p[0] - o.a[0]) * ex + (p[1] - o.a[1]) * ey) / L / L)); return STREET.has(o.r.t) && Math.hypot(p[0] - o.a[0] - ex * t, p[1] - o.a[1] - ey * t) < o.r.w / 2 + 0.9 && Math.abs(ex * q.d[1] - ey * q.d[0]) / L > 0.72; });
        if (o) { const back = sgn ? -1 : 1, m = 0.52, e = [p[0] + q.d[0] * back * m, p[1] + q.d[1] * back * m], ok = [-1, 1].every((s) => { const x = e[0] - q.d[1] * s * hw * 0.6, y = e[1] + q.d[0] * s * hw * 0.6, d = D(x, y); return d[0] < 0.05 && d[1] > 0.12 && d[2] > 0.1; }); if (ok && clear(e, 2.2)) { iron(0, e, q.d, 0.61, 0.61, Math.max(0.61, Math.floor((2 * hw - 0.2) / 0.61) * 0.61)); seat.push([...e, 0.4]); stats.plates++; } }
      }
      was = sgn;
      if (since > 62 && !c.gq) { // set lids mid-panel, clear of joints, junctions and roads
        const s = q.s + u, f = s / sp - Math.floor(s / sp); if (f < 0.42 || f > 0.58) continue; const h = rnd(Math.round(p[0] * 3) + Math.round(p[1] * 5) * 911), t = (h < 0.5 ? -1 : 1) * hw * 0.38, e = [p[0] - q.d[1] * t, p[1] + q.d[0] * t], d = D(...e); if (d[0] > -0.42 || d[1] < 1.5 || d[2] < 1 || !clear(e, 6) || [...P.grid.near(boxOf([[e[0] - 0.6, e[1] - 0.6], [e[0] + 0.6, e[1] + 0.6]]))].some((o) => o.c !== c)) continue;
        if (h > 0.62) iron(1, e, q.d, 0.62, 0.62, 0.62, 1); else iron(2, e, q.d, 0.46, 0.46, 0.46); seat.push([...e, 0.6]); stats.covers++; since = -45 * h;
      }
      if (u % 2 < st && !c.gq && sR > 1.6 && q.L > 4) { const e = [p[0] - q.d[1] * (hw - 0.34), p[1] + q.d[0] * (hw - 0.34)], z = TER.h(...e); let low = 0; for (let k = 0; k < 8; k++) low += TER.h(e[0] + Math.cos(k * 0.785) * 6, e[1] + Math.sin(k * 0.785) * 6) - z > 0.03 ? 1 : 0; if (low >= 7 && clear(e, 25) && D(...e)[0] < -0.28) { iron(3, e, [-q.d[1], q.d[0]], 0.46, 0.46, 0.46); seat.push([...e, 0.6]); stats.drains++; } }
    } }
  }

  // steps, only where the lidar shows a real change of level and no building or detailed quad already has them
  FLIGHTS = []; const pipe = []; if (!stage?.chains) for (const c of list) {
    if (!c.steps || c.gq) continue; const a = c.p[0], b = c.p.at(-1), L = Math.hypot(b[0] - a[0], b[1] - a[1]), dh = TER.h(...b) - TER.h(...a); if (Math.abs(dh) < 0.6 || L < 1.5 || data.buildings.some((o) => inPoly(a, o.o, []) || inPoly(b, o.o, []))) continue;
    const up = dh > 0, o = up ? a : b, e = up ? b : a, d = [(e[0] - o[0]) / L, (e[1] - o[1]) / L], n = [-d[1], d[0]], N = Math.round(Math.abs(dh) / 0.155), r = Math.abs(dh) / N, h0 = TER.h(...o), hw = c.w / 2, kk = KIND.concrete + 0.02 + 0.93 * rnd(c.id), at = (s, t) => [o[0] + d[0] * s + n[0] * t, o[1] + d[1] * s + n[1] * t], cuts = [];
    for (let i = 0; i < N; i++) { let s = 0; while (s < L && Math.max(...[-hw, 0, hw].map((t) => TER.h(...at(s, t)))) < h0 + r * (i + 0.55)) s += 0.02; cuts.push(Math.max(s, i ? cuts[i - 1] + 0.29 : 0)); }
    const B = top.at(...o), V = (s, t, z, nn, u, v) => { const p = at(s, t); return Batch.v(B, p[0], p[1], z, nn, u, v, -hw, kk, d); }, quad = (...i) => B.x.push(i[0], i[1], i[2], i[0], i[2], i[3]), w3 = (s, t, y) => new THREE.Vector3(...((p) => [p[0], y, -p[1]])(at(s, t)));
    const tread = (i) => h0 + r * (i + 1) + 0.012, end = (i) => (i + 1 < N ? cuts[i + 1] : Math.max(L, cuts[i] + 0.4));
    for (let i = 0; i < N; i++) { const s0 = cuts[i], s1 = end(i), z = tread(i), z0 = z - r - 0.02, back = [-d[0], 0, d[1]], g = 0.91;
      quad(V(s0, hw, z, [0, 1, 0], g - 0.3, hw), V(s0, -hw, z, [0, 1, 0], g - 0.3, -hw), V(s1, -hw, z, [0, 1, 0], g - 0.3 + s1 - s0, -hw), V(s1, hw, z, [0, 1, 0], g - 0.3 + s1 - s0, hw)); quad(V(s0, hw, z0, back, g, hw), V(s0, -hw, z0, back, g, -hw), V(s0, -hw, z, back, g + r, -hw), V(s0, hw, z, back, g + r, hw));
      for (const m of [-1, 1]) { const f = [n[0] * m, 0, -n[1] * m], q = [V(s0, hw * m, z, f, g, 0.4), V(s1, hw * m, z, f, g + 0.3, 0.4), V(s1, hw * m, z - 0.6, f, g + 0.3, 0.9), V(s0, hw * m, z - 0.6, f, g, 0.9)]; if (m > 0) q.reverse(); quad(...q); } }
    for (const m of [-1, 1]) { const t = m * (hw - 0.12), pts = [], S = [Math.max(0, cuts[0] - 0.3), ...cuts.filter((_, i) => i % 5 === 0), end(N - 1) - 0.1], zAt = (s) => { let i = -1; while (i + 1 < N && cuts[i + 1] <= s) i++; return i < 0 ? h0 : tread(i); }; const u = [...new Set(S.map((s) => +s.toFixed(2)))].sort((p, q) => p - q).filter((s, i, A) => !i || s - A[i - 1] > 0.5 || i === A.length - 1); for (const s of u) { const z = zAt(s); pts.push(w3(s, t, z + 0.9)); pipe.push([w3(s, t, z - 0.05), w3(s, t, z + 0.9)]); } for (let i = 0; i + 1 < pts.length; i++) { pipe.push([pts[i], pts[i + 1]]); const k = new THREE.Vector3(0, 0.42, 0); pipe.push([pts[i].clone().sub(k), pts[i + 1].clone().sub(k)]); } ctx.colliders.push({ segs: [[at(cuts[0], t), at(end(N - 1), t)]] }); }
    FLIGHTS.push((x, y) => { const X = x - o[0], Y = y - o[1], s = X * d[0] + Y * d[1], t = X * n[0] + Y * n[1]; if (Math.abs(t) > hw || s < cuts[0] || s > end(N - 1)) return null; let i = 0; while (i + 1 < N && cuts[i + 1] <= s) i++; return tread(i); }); stats.flights++;
  }
  if (pipe.length) { const g = new THREE.CylinderGeometry(0.021, 0.021, 1, 10), m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.42, metalness: 0.6 }), pipe.length), q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), M = new THREE.Matrix4(); pipe.forEach(([a, b], i) => { v.subVectors(b, a); const l = v.length(); q.setFromUnitVectors(U, v.normalize()); m.setMatrixAt(i, M.compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, l + 0.03, 1))); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); group.add(m); }

  ctx.footing = (x, y) => { const h = stepHeight(x, y); if (h != null) return h; const d = D(x, y); return d[0] < 0 && d[2] > 0 ? TER.h(x, y) + LIFT * Math.max(0, Math.min(1, d[1] / 0.35)) : null; }; // where a shoe rests on a walk
  const near2 = EDGE[quality] ? await dress(ctx, P, slabTop, group, { stage: !!stage }) : null;
  const tops = top.build(mat, group), rims = rim.build(mat, group), far = RADIUS[quality] || 190, near = EDGE[quality] || 0; scene.add(group); stage?.finish([mat, ...(near2?.mats || [])]);
  const seen = (m, cam, R) => { const s = m.geometry.boundingSphere; m.visible = Math.hypot(s.center.x - cam.x, s.center.y - cam.y, s.center.z - cam.z) - s.radius < R; };
  stats.ms = Math.round(performance.now() - t00); stats.vertices = [...tops, ...rims].reduce((n, m) => n + m.geometry.attributes.position.count, 0); stats.tiles = tops.length; return { stats, group, seat, corners: P.corners, update(dt, cam) { for (const m of tops) seen(m, cam, far); for (const m of rims) seen(m, cam, near); near2?.update(cam); stage?.update(); } };
}
