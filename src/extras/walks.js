// Walks: every footpath in the survey as real slabs. walks/plan.js cuts the plan into panels that meet without gap or overlap, walks/store.js keeps that
// plan packed and turns it into triangles on the lidar grid (edges, corner fillers, warning plates, covers, drains, steps), walks/stream.js keeps the tiles
// round the eye built, and walks/surface.js draws them. Out of reach, the ground shader's flat walks take over.
import * as THREE from 'three';
import { TER } from '../terrain.js';
import { SURF } from '../surface.js';
import { GROUND, GroundMaps, setGround, groundMaterial, terrainTiles, loadGround } from '../ground.js';
import { inPoly, obb } from '../geo.js';
import { dress } from './walks/dressing.js';
import { plan, chains, minus, areaOf, boxOf, Grid, KIND, rnd } from './walks/plan.js';
import { finish, jointLines, partsOf, reach, squareGrid } from './walks/joints.js';
import { Lines } from './walks/lines.js';
import { floor } from './walks/floor.js';
import { Store, JOINT, LIFT, SLOTS, seeded } from './walks/store.js';
import { Stream } from './walks/stream.js';
import { loadSurface, walkMaterial } from './walks/surface.js';
import { front, Cutter, Furnish } from './walks/front.js';
import { repave, thread, publish } from './walks/squares.js';
import { amend } from './walks/survey.js';
import { ONE, Sum, take, give } from '../plans.js';

const FAR = { ultra: 120, high: 120, low: 100 }, EDGE = { ultra: 120, high: 75, low: 0 }; // slabs, and their sides and fringes, as far as this [m]
let FLIGHTS = [];
// top of a flight of steps at a plan point, or null: for whoever wants to stand on it
export function stepHeight(x, y) { for (const f of FLIGHTS) { const h = f(x, y); if (h != null) return h; } return null; }

// Ground another module paves itself: claim(ring), plan metres, any simple outline. No slab, edge, joint, paver, cover, drain or step of ours is laid inside it.
// Walks are planned early, so call it while your module loads (at its top level), not in its build(). The ground shader's own colouring there stays yours to cover or change.
const CLAIMS = [];
export function claim(ring) { CLAIMS.push(ring); }
const claimed = (x, y) => CLAIMS.some((r) => inPoly([x, y], r, []));
function claimedCells() { const out = []; for (const r of CLAIMS) for (const t of THREE.ShapeUtils.triangulateShape(r.map((p) => new THREE.Vector2(...p)), [])) { const q = t.map((i) => r[i]); if (areaOf(q) < 0) q.reverse(); if (areaOf(q) > 1e-6) out.push({ q, box: boxOf(q), c: { rank: -3, id: -1 }, i: 0 }); } return out; }

// the plan height of one flight, holding on to nothing but its own numbers
const flight = (o, d, n, hw, cuts, end, h0, r) => (x, y) => { const X = x - o[0], Y = y - o[1], s = X * d[0] + Y * d[1], t = X * n[0] + Y * n[1]; if (Math.abs(t) > hw || s < cuts[0] || s > end) return null; let i = 0; while (i + 1 < cuts.length && cuts[i + 1] <= s) i++; return h0 + r * (i + 1) + 0.012; };

// slide a line to the middle of the paved strip it runs in, and take that strip's width
function recentre(c, D) {
  const st = []; let L = 0; for (let i = 0; i + 1 < c.p.length; i++) { const a = c.p[i], b = c.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.max(1, Math.round(l / 1.5)); for (let k = 0; k < n; k++) st.push({ p: [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], n: [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] }); L += l; }
  if (st.length < 3) return; st.push({ p: c.p.at(-1), n: st.at(-1).n });
  for (const q of st) { const on = (t) => D(q.p[0] + q.n[0] * t, q.p[1] + q.n[1] * t)[0] < 0; let t0 = null; for (const t of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) if (on(t)) { t0 = t; break; } if (t0 == null) continue; let a = t0, b = t0; while (b - t0 < 4 && on(b + 0.1)) b += 0.1; while (t0 - a < 4 && on(a - 0.1)) a -= 0.1; if (b - a < 6.5) { q.w = b - a; q.m = (a + b) / 2; } }
  const ws = st.filter((q) => q.w).map((q) => q.w).sort((a, b) => a - b); if (ws.length < 3) return; const w = ws[ws.length >> 1]; let last = 0; c.w = Math.max(1.4, Math.min(5.5, w));
  const off = st.map((q) => (q.w && Math.abs(q.w - w) < 0.7 ? q.m : null)); st.forEach((q, i) => { let s = 0, k = 0; for (let j = Math.max(0, i - 3); j <= Math.min(st.length - 1, i + 3); j++) if (off[j] != null) { s += off[j]; k++; } if (k) last = s / k; q.o = last; }); c.p = st.map((q) => [q.p[0] + q.n[0] * q.o, q.p[1] + q.n[1] * q.o]);
}

export async function build(ctx) {
  const { scene, renderer, quality } = ctx; let maps = ctx.world?.maps, stage = null;
  if (ctx.stage) { const s = await import('./walks/stage.js'); stage = await s.setup(ctx, { loadGround, GroundMaps, setGround, groundMaterial, terrainTiles }); maps = stage.maps; }
  const text = await fetch(new URL('../../data/walks.json', import.meta.url)).then((r) => r.text()).catch(() => '{"ways":{}}'), tags = JSON.parse(text), group = new THREE.Group(); group.name = 'walks';
  const near = EDGE[quality] ?? 0, far = FAR[quality] ?? 120, out = compile(ctx, maps, tags, stage, near > 0, group, text); maps.texA.needsUpdate = maps.texB.needsUpdate = true;
  const cutter = out.front && new Cutter(scene, out.front.clear, out.front.walks); cutter?.update(Infinity);
  if (!out.store) { const l = out.lines, laid = [l.mesh, out.floor].filter(Boolean); scene.add(...laid); stage?.finish(laid.map((m) => m.material)); return { stats: out.stats, flush: (cam) => l.update(cam), update(dt, cam) { cutter?.update(); l.update(cam); } }; } // phones keep the ground shader's walks and get the joints as lines
  const S = out.store, fade = new Float32Array(SLOTS), mat = walkMaterial(await loadSurface(renderer, new URL('../../assets/walks/', import.meta.url).href, 1024), far, fade);
  SURF.laid = SURF.add((x, y) => S.rest(x, y)); /* by name for tools/audit_people.js */ SURF.add(stepHeight); ctx.footing = (x, y) => { const h = SURF.h(x, y); return h > TER.h(x, y) ? h : null; }; // where a shoe rests on something laid
  const stream = new Stream(S, group, mat, fade, { far, near }), trim = near ? await dress(ctx, S, group) : null; const set = out.front && near ? new Furnish(ctx, group) : null; scene.add(group); stage?.finish([mat, ...(trim?.mats || [])]);
  // flush(): finish everything round this eye at once, for stills and for a cut behind a black screen
  return { stats: out.stats, group, stream, flush(cam) { cutter?.update(Infinity); set?.update(cam); stream.update(0, cam, true); trim?.update(cam, Infinity); }, update(dt, cam) { const all = stream.first; stream.update(dt, cam); trim?.update(cam, all ? Infinity : 0.8); cutter?.update(); set?.update(cam); stage?.update(); } };
}

// What the plan of the walks is made from: the survey as it stands, the ground others have claimed and data/walks.json. The maps follow from the survey (src/ground.js)
export function surveyed(data, maps, text) {
  const s = new Sum().text(text).int(maps.W).int(maps.H).rings(CLAIMS); for (const v of data.bounds) s.num(v);
  for (const r of data.roads) s.text(r.t).int((r.f ? 1 : 0) + (r.gq ? 2 : 0) + (r.br ? 4 : 0)).num(r.w).ring(r.p);
  for (const a of data.areas) s.text(a.t).text(a.n).int((a.slabs ? 1 : 0) + (a.whole ? 2 : 0)).num(a.kind).ring(a.o).rings(a.hl);
  for (const b of data.buildings) if (b.bt !== 'roof' && !b.part) s.ring(b.o).rings(b.hl).rings(b.foot); return s;
}
const whole = (v) => Math.round(v * ONE) / ONE;
function readCorners(f) { const c = f.table(6), p = f.table(2), o = []; let k = 0; for (let i = 0; i < c.length; i += 6) { const ring = []; for (let n = 0; n < c[i]; n++, k += 2) ring.push([p[k] / ONE, p[k + 1] / ONE]); o.push({ ring, mid: [c[i + 1] / ONE, c[i + 2] / ONE], out: [c[i + 3] / ONE, c[i + 4] / ONE], h: c[i + 5] / ONE }); } return o; }

// Everything that needs the whole plan as objects happens in here, so that none of it outlives the call: only the packed store does.
function compile(ctx, maps, tags, stage, relief, group, text) {
  const { data } = ctx, lite = ctx.lite;
  const D = (x, y) => maps.at(x, y), sample = !!stage?.chains, sum = lite && !sample ? surveyed(data, maps, text) : null, ready = sum && take('walks', sum); if (!sample) amend(data, maps, tags); const sq = sample ? null : repave(data, maps, tags); let list = stage?.chains || chains(data, tags.ways);
  const F = sample ? null : front(data, maps, sq.all.filter((q) => q.quad), tags.pavers, tags.oval); if (F) list.unshift(F.chain); // the Basilica's plaza and the walk that leads to it
  // hard-surfaced trails join the walks; nothing is drawn in rooms, on roads or in squares
  for (const c of list) if (c.trail) for (let i = 0; i + 1 < c.p.length; i++) maps.seg(0, c.p[i], c.p[i + 1], c.w / 2);
  if (sq) { list = list.flatMap((c) => thread(c, sq, D, recentre)); list.forEach((c, i) => { if (c.own) return; c.rank = c.id = i; c.L = c.p.reduce((s, q, k) => s + (k ? Math.hypot(q[0] - c.p[k - 1][0], q[1] - c.p[k - 1][1]) : 0), 0); }); } // the quad's own plan knows its walks better than the survey's lines do
  // squares: concrete in a grid along their long side, asphalt, or (kind 12, set by who adds the square) clay pavers in herringbone; clay pavers only in the test stage's sample
  const own = claimedCells(), squares = (ready ? [] : sample ? stage.squares.filter((a) => a.t === 'plaza') : sq.all).map((a, id) => {
    const o = obb(a.o), T = []; if (!o) return null; const pts = a.o.map((p) => new THREE.Vector2(...p)), hl = (a.hl || []).map((r) => r.map((p) => new THREE.Vector2(...p))), all = pts.concat(...hl); let f; try { f = THREE.ShapeUtils.triangulateShape(pts, hl); } catch (e) { return null; }
    for (const t of f) { const Q = t.map((i) => [all[i].x, all[i].y]); if (areaOf(Q) < 0) Q.reverse(); let f = [Q]; for (const o of own) f = f.flatMap((A) => minus(A, o.q)); T.push(...f.filter((A) => areaOf(A) > 1e-3)); } return { a, id, o, T, G: a.kind === 10 ? squareGrid(a.o) : null };
  }).filter(Boolean);
  const P = ready ? null : plan(data, tags.ways, { chains: list, floors: squares.filter((s) => s.G && !s.a.quad).flatMap((s) => s.T.map((q) => ({ q, box: boxOf(q) }))), holes: [...own, ...(F?.holes || [])], keep: (x, y) => { if (claimed(x, y)) return false; const d = D(x, y); return d[1] > 0.12 && d[2] > 0.02; } });

  if (sq) publish(data, maps, sq);
  // corners become part of the paved map, so turf stays off them; beside some of them feet have worn the lawn to soil
  const corners = ready ? readCorners(ready) : P.corners.filter((k) => !claimed(...k.mid) && !(P.grid.near(boxOf([k.mid])).size && k.tri.length < 1) && D(...k.mid)[1] >= 0.05 && D(...k.mid)[2] >= 0.05).map((k) => (lite ? { ring: k.ring.map((p) => p.map(whole)), mid: k.mid.map(whole), out: k.out.map(whole), h: whole(k.h) } : k));
  for (const k of corners) { maps.poly(0, k.ring, []); if (k.h > 0.6) { const r = 0.35 + 0.7 * k.h, x = k.mid[0] + k.out[0] * r * 0.55, y = k.mid[1] + k.out[1] * r * 0.55; maps.near1([x, y], [x + 0.01, y], r + 0.8, (i, d) => { const e = D(maps.X0 + i % maps.W1 + 0.5, maps.Y0 + Math.floor(i / maps.W1) + 0.5); if (Math.min(e[0], e[1], e[2]) < 0.6) return; const v = 215 * Math.exp(-((d / r) ** 2)); if (v > maps.B[i * 4 + 3]) maps.B[i * 4 + 3] = v; }); } }
  if (!sample && P) reach(P, (x, y) => { const d = D(x, y); return Math.max(d[0], -d[1]); });
  if (lite) {
    const L = ready ? ready.table(4) : lines(); if (ready) for (let i = 0; i < L.length; i += 4) { L[i + 2] += L[i]; L[i + 3] += L[i + 1]; }
    else give('walks', sum || new Sum(), (w) => { w.table(corners.map((k) => [k.ring.length, ...k.mid, ...k.out, k.h].map((v, i) => (i ? v * ONE : v))), 6); w.table(corners.flatMap((k) => k.ring.map((p) => [p[0] * ONE, p[1] * ONE])), 2); const o = []; for (let i = 0; i < L.length; i += 4) o.push([L[i], L[i + 1], L[i + 2] - L[i], L[i + 3] - L[i + 1]]); w.table(o, 4); });
    const fl = F && floor(F.flats); return { front: F, lines: new Lines(L, 1 / ONE), floor: fl, stats: { chains: list.length, corners: corners.length, joints: L.length / 4, floor: fl ? fl.geometry.index.count / 3 : 0, floorV: fl ? fl.geometry.attributes.position.count : 0 } };
  }
  function lines() {
    const W = new Grid(); for (const q of P.cells) if (q.c.gq) { const w = q.c.w / 2 + 0.7, at = (p, m, t) => [p[0] + m[0] * t, p[1] + m[1] * t], Q = [at(q.a, q.A, -w), at(q.b, q.B, -w), at(q.b, q.B, w), at(q.a, q.A, w)]; W.add({ q: Q, box: boxOf(Q) }); }
    const L = jointLines(P, squares.filter((s) => s.G).map((s) => ({ G: s.G, parts: partsOf(s.T, minus, (b) => (s.a.quad ? [...P.grid.near(b), ...W.near(b)] : P.grid.near(b))) })), (x, y) => { if (claimed(x, y)) return false; const d = D(x, y); return d[0] < 0 && d[1] > 0; }, 0.7);
    finish(L, (x, y) => { if (claimed(x, y)) return 1; const d = D(x, y); return Math.max(d[0], -d[1]); });
    const o = new Int32Array(L.length * 4); L.forEach((s, i) => { for (let k = 0; k < 4; k++) o[i * 4 + k] = Math.round(s[k] * ONE); }); return o;
  }

  const t0 = performance.now(), S = new Store(TER.t, maps, data.bounds, relief), stats = { chains: list.length, pieces: P.pieces.length, seams: P.seams.length, plates: 0, covers: 0, drains: 0, flights: 0 };
  for (const q of P.cells) S.cell(q); for (const p of P.pieces) S.slab(p.P, p.cell, p.cell.c.gq ? 1 : p.corner ? 2 : p.cell.bare ? 3 : 0);
  // inside the quad the outline comes from its own plan, a little wider than the survey's lines: a margin on each side, trimmed by the shader
  { const G = new Grid(); for (const q of P.cells) if (q.c.gq) for (const s of [-1, 1]) { const w = q.c.w / 2, W = w + 0.7, at = (p, m, t) => [p[0] + m[0] * t, p[1] + m[1] * t], Q = s > 0 ? [at(q.a, q.A, w), at(q.b, q.B, w), at(q.b, q.B, W), at(q.a, q.A, W)] : [at(q.a, q.A, -W), at(q.b, q.B, -W), at(q.b, q.B, -w), at(q.a, q.A, -w)]; if (areaOf(Q) < 0.01) continue; const box = boxOf(Q); let f = [Q]; for (const o of P.grid.near(box)) if (o !== q) f = f.flatMap((A) => minus(A, o.q)); for (const o of G.near(box)) f = f.flatMap((A) => minus(A, o.q)); if (Q.every((v, i) => { const a = Q[(i + 1) % 4], b = Q[(i + 2) % 4]; return (a[0] - v[0]) * (b[1] - a[1]) - (a[1] - v[1]) * (b[0] - a[0]) > 0; })) G.add({ q: Q, box }); for (const A of f) if (areaOf(A) > 0.01 && A.some((v) => D(v[0], v[1])[0] < 0.3)) S.slab(A, q, 1); }
  }

  F?.lay(S);
  for (const { a, id, o, T, G } of squares) { const d = G ? G.d : o.u, fr = S.frame(d[0], d[1], G ? G.s0 : o.c[0] * d[0] + o.c[1] * d[1], G ? G.t0 : o.c[1] * d[0] - o.c[0] * d[1], 1, G ? -G.g : a.kind === 12 ? -1 : 500, seeded(a.kind ?? KIND.brick, rnd(id * 13 + 5)), 0); for (const A of sample ? T : partsOf(T, minus, (b) => P.grid.near(b))) if (areaOf(A) > 1e-3) { S.flat(A, fr); stats.square = (stats.square || 0) + areaOf(A); } }

  GROUND.seams = P.seams; // for the leaves that catch in them
  if (relief) { for (const e of P.edges) S.edge(e); for (const e of P.seams) S.seam(e); } // sides that meet turf; cold joints between neighbouring pours

  // ironwork: warning plates where a walk meets a street, box lids, round covers, drains at the low points
  const iron = (cell, c, d, size, L, W, round = 0) => { // L along d, W across; tiled every `size`
    const n = [-d[1], d[0]], nx = Math.max(1, Math.round(W / size)), ny = Math.max(1, Math.round(L / size)), at = (s, t) => [c[0] + d[0] * s + n[0] * t, c[1] + d[1] * s + n[1] * t];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const t0 = (i - nx / 2) * size, s0 = (j - ny / 2) * size; const Q = round ? Array.from({ length: 28 }, (_, k) => at(s0 + size / 2 + Math.cos(k / 28 * 6.28318) * size / 2, t0 + size / 2 - Math.sin(k / 28 * 6.28318) * size / 2)) : [at(s0, t0 + size), at(s0, t0), at(s0 + size, t0), at(s0 + size, t0 + size)]; if (areaOf(Q) < 0) Q.reverse(); S.flat(Q, S.frame(d[0], d[1], c[0] * d[0] + c[1] * d[1] + s0, c[0] * n[0] + c[1] * n[1] + t0, 1 / size, 9, KIND.iron + cell + 0.5, LIFT + 0.009)); }
  };
  const STREET = new Set(['unclassified', 'residential', 'tertiary', 'secondary', 'primary']), streets = new Grid(16);
  for (const r of data.roads) if (!r.f) for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], m = r.w / 2 + 1; streets.add({ r, a, b, box: [Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m] }); }
  const seat = []; const clear = (p, r) => !claimed(p[0], p[1]) && !seat.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < r + q[2]);
  for (const c of list) {
    if (c.steps || c.own || c.kind === KIND.gravel) continue; let since = 14 + 40 * rnd(c.id + 3), was = null; const sp = JOINT(c.w / 2), hw = c.w / 2;
    for (const q of c.cells) { const st = 0.2; for (let u = 0; u < q.L; u += st) {
      const p = [q.a[0] + q.d[0] * u, q.a[1] + q.d[1] * u], sR = D(...p)[1], sgn = sR < 0; since += st;
      if (was != null && sgn !== was) { // over the edge of some asphalt: a street, not a drive?
        const o = [...streets.near([p[0], p[1], p[0], p[1]])].find((o) => { const ex = o.b[0] - o.a[0], ey = o.b[1] - o.a[1], L = Math.hypot(ex, ey) || 1, t = Math.max(0, Math.min(1, ((p[0] - o.a[0]) * ex + (p[1] - o.a[1]) * ey) / L / L)); return STREET.has(o.r.t) && Math.hypot(p[0] - o.a[0] - ex * t, p[1] - o.a[1] - ey * t) < o.r.w / 2 + 0.9 && Math.abs(ex * q.d[1] - ey * q.d[0]) / L > 0.72; });
        if (o) { const back = sgn ? -1 : 1, m = 0.52, e = [p[0] + q.d[0] * back * m, p[1] + q.d[1] * back * m], ok = [-1, 1].every((s) => { const x = e[0] - q.d[1] * s * hw * 0.6, y = e[1] + q.d[0] * s * hw * 0.6, d = D(x, y); return d[0] < 0.05 && d[1] > 0.12 && d[2] > 0.1; }); if (ok && clear(e, 2.2)) { iron(0, e, q.d, 0.61, 0.61, Math.max(0.61, Math.floor((2 * hw - 0.2) / 0.61) * 0.61)); seat.push([...e, 0.4]); stats.plates++; } }
      }
      was = sgn;
      if (since > 62 && !c.gq) { // set lids mid-panel, clear of joints, junctions and roads
        const s = q.r + u * q.R / q.L, f = s / sp - Math.floor(s / sp); if (f < 0.42 || f > 0.58) continue; const h = rnd(Math.round(p[0] * 3) + Math.round(p[1] * 5) * 911), t = (h < 0.5 ? -1 : 1) * hw * 0.38, e = [p[0] - q.d[1] * t, p[1] + q.d[0] * t], d = D(...e); if (d[0] > -0.42 || d[1] < 1.5 || d[2] < 1 || !clear(e, 6) || [...P.grid.near(boxOf([[e[0] - 0.6, e[1] - 0.6], [e[0] + 0.6, e[1] + 0.6]]))].some((o) => o.c !== c)) continue;
        if (h > 0.62) iron(1, e, q.d, 0.62, 0.62, 0.62, 1); else iron(2, e, q.d, 0.46, 0.46, 0.46); seat.push([...e, 0.6]); stats.covers++; since = -45 * h;
      }
      if (u % 2 < st && !c.gq && sR > 1.6 && q.L > 4) { const e = [p[0] - q.d[1] * (hw - 0.34), p[1] + q.d[0] * (hw - 0.34)], z = TER.h(...e); let low = 0; for (let k = 0; k < 8; k++) low += TER.h(e[0] + Math.cos(k * 0.785) * 6, e[1] + Math.sin(k * 0.785) * 6) - z > 0.03 ? 1 : 0; if (low >= 7 && clear(e, 25) && D(...e)[0] < -0.28) { iron(3, e, [-q.d[1], q.d[0]], 0.46, 0.46, 0.46); seat.push([...e, 0.6]); stats.drains++; } }
    } }
  }

  // steps, only where the lidar shows a real change of level and no building or detailed quad already has them
  FLIGHTS = []; const pipe = []; if (!stage?.chains) for (const c of list) {
    if (!c.steps || c.gq) continue; const a = c.p[0], b = c.p.at(-1), L = Math.hypot(b[0] - a[0], b[1] - a[1]), dh = TER.h(...b) - TER.h(...a); if (Math.abs(dh) < 0.6 || L < 1.5 || claimed((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) || data.buildings.some((o) => inPoly(a, o.o, []) || inPoly(b, o.o, []))) continue;
    const up = dh > 0, o = up ? a : b, e = up ? b : a, d = [(e[0] - o[0]) / L, (e[1] - o[1]) / L], n = [-d[1], d[0]], N = Math.round(Math.abs(dh) / 0.155), r = Math.abs(dh) / N, h0 = TER.h(...o), hw = c.w / 2, kk = seeded(KIND.concrete, rnd(c.id)), at = (s, t) => [o[0] + d[0] * s + n[0] * t, o[1] + d[1] * s + n[1] * t], cuts = [];
    for (let i = 0; i < N; i++) { let s = 0; while (s < L && Math.max(...[-hw, 0, hw].map((t) => TER.h(...at(s, t)))) < h0 + r * (i + 0.55)) s += 0.02; cuts.push(Math.max(s, i ? cuts[i - 1] + 0.29 : 0)); }
    const B = { v: [], i: [] }, V = (s, t, z, nn, u, v) => { const p = at(s, t); B.v.push(p[0], z, p[1], ...nn, u, v, -hw, kk, d[0], d[1], 0, 0); return B.v.length / 14 - 1; }, quad = (...i) => B.i.push(i[0], i[1], i[2], i[0], i[2], i[3]), w3 = (s, t, y) => new THREE.Vector3(...((p) => [p[0], y, -p[1]])(at(s, t)));
    const tread = (i) => h0 + r * (i + 1) + 0.012, end = (i) => (i + 1 < N ? cuts[i + 1] : Math.max(L, cuts[i] + 0.4));
    for (let i = 0; i < N; i++) { const s0 = cuts[i], s1 = end(i), z = tread(i), z0 = z - r - 0.02, back = [-d[0], 0, d[1]], g = 0.91;
      quad(V(s0, hw, z, [0, 1, 0], g - 0.3, hw), V(s0, -hw, z, [0, 1, 0], g - 0.3, -hw), V(s1, -hw, z, [0, 1, 0], g - 0.3 + s1 - s0, -hw), V(s1, hw, z, [0, 1, 0], g - 0.3 + s1 - s0, hw)); quad(V(s0, hw, z0, back, g, hw), V(s0, -hw, z0, back, g, -hw), V(s0, -hw, z, back, g + r, -hw), V(s0, hw, z, back, g + r, hw));
      for (const m of [-1, 1]) { const f = [n[0] * m, 0, -n[1] * m], q = [V(s0, hw * m, z, f, g, 0.4), V(s1, hw * m, z, f, g + 0.3, 0.4), V(s1, hw * m, z - 0.6, f, g + 0.3, 0.9), V(s0, hw * m, z - 0.6, f, g, 0.9)]; if (m > 0) q.reverse(); quad(...q); } }
    for (const m of [-1, 1]) { const t = m * (hw - 0.12), pts = [], S = [Math.max(0, cuts[0] - 0.3), ...cuts.filter((_, i) => i % 5 === 0), end(N - 1) - 0.1], zAt = (s) => { let i = -1; while (i + 1 < N && cuts[i + 1] <= s) i++; return i < 0 ? h0 : tread(i); }; const u = [...new Set(S.map((s) => +s.toFixed(2)))].sort((p, q) => p - q).filter((s, i, A) => !i || s - A[i - 1] > 0.5 || i === A.length - 1); for (const s of u) { const z = zAt(s); pts.push(w3(s, t, z + 0.9)); pipe.push([w3(s, t, z - 0.05), w3(s, t, z + 0.9)]); } for (let i = 0; i + 1 < pts.length; i++) { pipe.push([pts[i], pts[i + 1]]); const k = new THREE.Vector3(0, 0.42, 0); pipe.push([pts[i].clone().sub(k), pts[i + 1].clone().sub(k)]); } ctx.colliders.push({ segs: [[at(cuts[0], t), at(end(N - 1), t)]] }); }
    S.raw(o[0], o[1], B); FLIGHTS.push(flight(o, d, n, hw, cuts, end(N - 1), h0, r)); stats.flights++;
  }
  if (pipe.length) { const g = new THREE.CylinderGeometry(0.021, 0.021, 1, 10), m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.42, metalness: 0.6 }), pipe.length), q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), M = new THREE.Matrix4(); pipe.forEach(([a, b], i) => { v.subVectors(b, a); const l = v.length(); q.setFromUnitVectors(U, v.normalize()); m.setMatrixAt(i, M.compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, l + 0.03, 1))); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); group.add(m); }
  for (const r of CLAIMS) maps.poly(0, r, []); // whoever claimed ground has paved it: no turf comes up there
  S.seal(); stats.ms = Math.round(performance.now() - t0); return { store: S, stats, front: F };
}
