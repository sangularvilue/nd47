// What makes a hall recognisable and no roof fit can show: the open archways of the Law School and Graham Family Hall. Drawn into the shared builders of buildFitted, so nothing here costs a draw call.
// Lyons, Morrissey, Howard and Badin have files of their own in signature/; that its arch frames the lake and carries St Joseph the Worker (Eugene Kormendi) is in en.wikipedia.org and magazine.nd.edu/news/11440.
// Sources. The other three archways: OpenStreetMap ways 723922118, 721202201, 1210825307 (building passages);
// "double archway", magazine.nd.edu/stories/hall-portrait-howard; "covered archway", tour.nd.edu/locations/law-school; "arched opening through the first floor", residentiallife.nd.edu.
// Log Chapel: "hand-hewn with a broadaxe", archives.nd.edu/ringel/art25.htm; "one-room cabin with an attic", mcgrathblog.nd.edu. Door, windows and the grey of the logs: tour.nd.edu/locations/log-chapel, drawn in signature/northquad.js.
// Assumed, for want of a photograph we may use: width, height and pointed shape of these arches, their plain stone surround.
import { drawnDoors, niche } from './signature/drawndoors.js';
import { preparePaving } from './signature/paving.js';
import { roofHues } from './signature/odds.js';
import { W } from './geo.js';
import { prepareMid, drawMid, midSolids } from './signature/midquad.js';
import { TER, baseOf } from './terrain.js';
import { badinSolids, drawBadin, prepareBadin } from './signature/badin.js';
import { drawHoward, howardPassage, howardSolids, prepareHoward } from './signature/howard.js';
import { prepareZahm } from './signature/zahm.js';
import { drawWalsh, prepareWalsh, walshSolids } from './signature/walsh.js';
import { LAWSCHOOL, drawLaw, lawSolids, prepareLaw } from './signature/law.js';
import { lawBoxes } from './signature/lawarch.js';
import { COLEMAN, colemanSolids, drawColeman, prepareColeman } from './signature/coleman.js';
import { drawMorrissey, morrisseySolids, prepareMorrissey } from './signature/morrissey.js';
import { drawFoot, footSolids } from './signature/northfoot.js';
import { drawNorthQuad, northSolids, prepareNorthQuad } from './signature/northquad.js';
import { drawLyons, lyonsSolids, lyonsStand, prepareLyons } from './signature/south.js';
import { prepareOutdoors } from './signature/outdoors.js';
import { east, eastBite, eastSolids, prepareEast } from './signature/east.js';
import { drawDuncan, prepareDuncan } from './signature/duncan.js';
import { drawLoose, drawWestQuad, looseSolids, prepareWestQuad } from './signature/westquad.js';
import { prepareYards } from './extras/planting/yards.js';
import { drawSouthQuad, prepareSouthQuad, quadBites, quadSolids } from './signature/southquad.js';

const LYONS = 152173982, LYONS_BLOCK = LYONS + 2 ** 32, HOWARD = 152173956, GRAHAM = 1152230781, MORRISSEY = 152173977, BADIN = 152174002, CHAPEL = 594304557;
const LIME = [0.52, 0.475, 0.39], LIME_D = [0.42, 0.385, 0.32], PAINT = [0.6, 0.57, 0.5];
const turn = (ax) => { const c = Math.cos(ax), s = Math.sin(ax); return (u, v) => [u * c - v * s, u * s + v * c]; };
const mid = (w) => [(w[0] + w[2]) / 2, (w[1] + w[3]) / 2];

// a surveyed passage (OpenStreetMap tunnel=building_passage), drawn out 7 m past both ends to meet fitted walls that stand a little off the outline
const way = (a, b, o) => () => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (b[0] - a[0]) / L * 7, y = (b[1] - a[1]) / L * 7; return { a: [a[0] - x, a[1] - y], b: [b[0] + x, b[1] + y], ...o }; };
// a, b: two points on the line people walk, outside either front; w: clear width; spring and rise: above the higher threshold
const PASSAGES = {
  [HOWARD]: () => { const { a, b, ...o } = howardPassage(); return way(a, b, o)(); }, // two arches side by side, drawn in signature/howard.js
  [GRAHAM]: way([587.1, 111.6], [599.8, 112.0], { w: 4.4, spring: 2.2, rise: 1.25 }),
};

// Before anything is built from the survey: cut the archways out of the walls and lead a walk through Lyons (the others are surveyed)
export function prepareSignature(data) {
  if (data.signature) return; data.signature = true; prepareLyons(data); prepareMorrissey(data); prepareBadin(data); prepareWalsh(data); prepareColeman(data); prepareLaw(data); prepareEast(data); prepareOutdoors(data);
  { const b = data.buildings.find((q) => q.id === CHAPEL); if (b?.w) { b.logs = b.w; b.w = []; } } // no brick: buildFitted draws its roof, logCabin its walls
  prepareZahm(data); prepareNorthQuad(data); prepareSouthQuad(data); prepareMid(data); prepareWestQuad(data); prepareDuncan(data); roofHues(data); preparePaving(data);
  for (const b of data.buildings) {
    const make = PASSAGES[b.id]; if (!make || !b.w) continue; const p = make(b), L = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]), e = [(p.b[0] - p.a[0]) / L, (p.b[1] - p.a[1]) / L], t = [-e[1], e[0]], cuts = [];
    const at = (x, y) => [(x - p.a[0]) * e[0] + (y - p.a[1]) * e[1], (x - p.a[0]) * t[0] + (y - p.a[1]) * t[1]];       // along the walk, across it
    for (const w of b.w) { // walls square to the walk (a long one may lean a little) that reach into it; s: where the walk meets them
      if (w[4] > 0) continue; const q = at(w[0], w[1]), r = at(w[2], w[3]), across = r[1] - q[1], lean = (r[0] - q[0]) / (across || 1e-6), s = q[0] - q[1] * lean;
      if (Math.abs(lean) < 0.1 && Math.min(q[1], r[1]) < p.w / 2 - 0.05 && Math.max(q[1], r[1]) > 0.05 - p.w / 2 && s > 0 && s < L) cuts.push([s, w]);
    }
    if (cuts.length < 2) { console.warn('no archway through', b.id); continue; }
    const s0 = Math.min(...cuts.map((c) => c[0])), s1 = Math.max(...cuts.map((c) => c[0])); if (s1 - s0 < 2) { console.warn('archway with one front', b.id); continue; } const on = (s, o = 0) => [p.a[0] + e[0] * s + t[0] * o, p.a[1] + e[1] * s + t[1] * o], base = baseOf(b), hs = [s0, s1].map((s) => TER.h(...on(s)) - base);
    Object.assign(p, { e, t, on, s0, s1, spring: Math.max(...hs) + p.spring }); p.crown = p.spring + p.rise;
    const hole = (w) => { const [, o0] = at(w[0], w[1]), [, o1] = at(w[2], w[3]), k = (o) => (o - o0) / (o1 - o0), [i, j] = [k(-p.w / 2), k(p.w / 2)].sort((x, y) => x - y), P = (k) => { const f = Math.min(1, Math.max(0, k)); return [w[0] + (w[2] - w[0]) * f, w[1] + (w[3] - w[1]) * f]; }; return [P(i), P(j)]; };
    b.w = b.w.flatMap((w) => {
      const c = cuts.find((q) => q[1] === w); if (!c) return [w]; const [i, j] = hole(w), over = p.crown;
      if (over > w[5] - 0.4) console.warn('archway taller than its wall', b.id, over, w[5]);
      return [[w[0], w[1], ...i, w[4], w[5], 0], [...j, w[2], w[3], w[4], w[5], 0], [...i, ...j, over, w[5], 0], ...(w[6] ? [[w[0], w[1], w[2], w[3], w[5], w[5], w[6]]] : [])].filter((q) => Math.hypot(q[2] - q[0], q[3] - q[1]) > 0.05);
    });
    b.passage = p;
    data.doors = (data.doors || []).filter((d) => d[5] !== b.id || Math.abs(at(d[0], d[1])[1]) > p.w / 2 + 0.6); // where a walk met the closed wall a door was assumed
  }
  prepareHoward(data); drawnDoors(data); prepareYards(data);
}

// Solid boxes of a building with an archway: the wing the passage crosses falls into two. o: a wing's four corners
export const solids = (b, o) => (b.leaves ? solidsOf(b, o).flatMap((r) => niche(b, r)) : solidsOf(b, o));
function solidsOf(b, o) {
  if (b.law) return lawBoxes(b, o); const n = eastBite(b); if (n) return [bite(o, n)]; if (b.sq) return [quadBites(b).reduce(bite, o)]; const p = b.passage; if (!p) return [o]; const at = (q) => [(q[0] - p.a[0]) * p.e[0] + (q[1] - p.a[1]) * p.e[1], (q[0] - p.a[0]) * p.t[0] + (q[1] - p.a[1]) * p.t[1]], l = o.map(at);
  const s = l.map((q) => q[0]), c = l.map((q) => q[1]), S = [Math.min(...s), Math.max(...s)], C = [Math.min(...c), Math.max(...c)], h = p.w / 2; if (C[0] >= h || C[1] <= -h) return [o];
  const box = (a, d) => [p.on(S[0], a), p.on(S[1], a), p.on(S[1], d), p.on(S[0], d)]; return [...(C[0] < -h - 0.05 ? [box(C[0], -h)] : []), ...(C[1] > h + 0.05 ? [box(h, C[1])] : [])];
}
const HERO = new Set([16214784, 16135449]); // St Edward's, LaFortune: parts added to the baked models
// a recess cut out of the edge of a box it opens on: its first and last corner lie on that edge
function bite(o, n) { for (let i = 0; i < o.length; i++) { const a = o[i], c = o[(i + 1) % o.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]), s = (p) => ((p[0] - a[0]) * (c[0] - a[0]) + (p[1] - a[1]) * (c[1] - a[1])) / L, d = (p) => Math.abs((p[0] - a[0]) * (c[1] - a[1]) - (p[1] - a[1]) * (c[0] - a[0])) / L, f = n[0], l = n[n.length - 1]; if (d(f) > 0.15 || d(l) > 0.15 || Math.min(s(f), s(l)) < 0 || Math.max(s(f), s(l)) > L) continue; return [...o.slice(0, i + 1), ...(s(f) < s(l) ? n : [...n].reverse()), ...o.slice(i + 1)]; } return o; }
// the posts of the porch
export const posts = (b) => { const l = [...postsOf(b), ...looseSolids(b), ...footSolids(b)]; return b.leaves ? l.flatMap((o) => niche(b, o).map((r) => (r === o || !o.low ? r : Object.assign(r, { low: true })))) : l; };
const postsOf = (b) => midSolids(b) || eastSolids(b) || (b.sq ? quadSolids(b) : b.parts || HERO.has(b.id) ? northSolids(b) : b.passage?.own ? lyonsSolids(b) : b.id === MORRISSEY ? morrisseySolids(b) : b.id === LAWSCHOOL ? lawSolids(b) : b.id === COLEMAN ? colemanSolids(b) : b.passage?.twin ? howardSolids(b) : b.id === BADIN ? badinSolids(b) : b.walsh ? walshSolids(b) : []);
// where St Joseph stands: plan point, height above the building's base, the way he looks
export function lyonsStatue(data) { const b = data.buildings.find((q) => q.id === LYONS_BLOCK), p = b?.passage; return p ? lyonsStand(b) : null; }



export function signature(b, gbs, tint) {
  drawLyons(b, gbs, tint); east(b, gbs, tint); drawHoward(b, gbs, tint); if (b.passage && !b.passage.own && !b.passage.twin) archway(b, gbs, tint);
  if (b.id === MORRISSEY) drawMorrissey(b, gbs, tint);
  drawBadin(b, gbs, tint); drawWalsh(b, gbs, tint); drawColeman(b, gbs, tint); drawLaw(b, gbs, tint);
  if (b.logs) logCabin(b, gbs);
  drawNorthQuad(b, gbs, tint); if (b.sq) drawSouthQuad(b, gbs, tint); drawMid(b, gbs, tint); if (b.west) drawWestQuad(b, gbs); drawDuncan(b, gbs, tint); drawLoose(b, gbs, tint); drawFoot(b, gbs, tint);
}

// a flat face through four points, turned to look along n (three.js axes)
function toward(gb, q, uv, n, col) {
  const [a, b, , d] = q, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], s = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
  if (s < 0) { q = [q[1], q[0], q[3], q[2]]; uv = [uv[1], uv[0], uv[3], uv[2]]; } gb.quad(...q, ...uv, col);
}

function archway(b, { plain, trim }, tint) {
  const p = b.passage, h = p.w / 2, R = (h * h + p.rise * p.rise) / (2 * h), N = 12, base = baseOf(b), B = 1.6, floor = (s, o = 0) => TER.h(...p.on(s, o)) - base;
  const curve = (grow = 0) => Array.from({ length: N + 1 }, (_, i) => { const half = N / 2, k = i <= half ? i / half : (N - i) / half, c = R - h, t1 = Math.asin(p.rise / R), a = Math.PI - t1 * k, x = c + Math.cos(a) * (R + grow), y = Math.sin(a) * (R + grow); const m = k === 1 && grow ? [0, Math.sqrt((R + grow) ** 2 - c * c)] : [Math.min(0, x), y]; return [i <= half ? m[0] : -m[0], p.spring + m[1]]; });
  const inner = curve(), dir = (e) => [e[0], 0, -e[1]];
  // brick sides and vault
  for (const o of [-1, 1]) for (let i = 0; i < 4; i++) { const a = p.s0 + (p.s1 - p.s0) * i / 4, c = p.s0 + (p.s1 - p.s0) * (i + 1) / 4, y0 = floor(a) - 0.4, y1 = floor(c) - 0.4; toward(plain, [W(p.on(a, o * h), y0), W(p.on(c, o * h), y1), W(p.on(c, o * h), p.spring), W(p.on(a, o * h), p.spring)], [[a / B, y0 / B], [c / B, y1 / B], [c / B, p.spring / B], [a / B, p.spring / B]], dir([-o * p.t[0], -o * p.t[1]]), tint); }
  let run = 0; for (let i = 0; i < N; i++) { const [x0, y0] = inner[i], [x1, y1] = inner[i + 1], l = Math.hypot(x1 - x0, y1 - y0), m = [-(x0 + x1) / 2, p.spring - (y0 + y1) / 2]; toward(plain, [W(p.on(p.s0, x0), y0), W(p.on(p.s1, x0), y0), W(p.on(p.s1, x1), y1), W(p.on(p.s0, x1), y1)], [[p.s0 / B, run / B], [p.s1 / B, run / B], [p.s1 / B, (run + l) / B], [p.s0 / B, (run + l) / B]], [p.t[0] * m[0], m[1] - 0.2, -p.t[1] * m[0]], tint); run += l; }
  // paving, laid on the ground as it falls
  for (let i = 0; i < 6; i++) { const a = p.s0 - 0.3 + (p.s1 - p.s0 + 0.6) * i / 6, c = p.s0 - 0.3 + (p.s1 - p.s0 + 0.6) * (i + 1) / 6, y = (s) => Math.max(floor(s, -h), floor(s), floor(s, h)) + 0.03; toward(trim, [W(p.on(a, -h), y(a)), W(p.on(c, -h), y(c)), W(p.on(c, h), y(c)), W(p.on(a, h), y(a))], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 1, 0], LIME_D); }
  // both fronts: brick between the curve and the wall above, a plain stone surround
  for (const f of [-1, 1]) {
    const s = f < 0 ? p.s0 : p.s1, n = dir([p.e[0] * f, p.e[1] * f]), top = p.crown, out = s + f * 0.09, ring = curve(0.3);
    for (let i = 0; i < N; i++) {
      const [x0, y0] = inner[i], [x1, y1] = inner[i + 1], [u0, v0] = ring[i], [u1, v1] = ring[i + 1], U = [[0, 0], [1, 0], [1, 1], [0, 1]];
      toward(plain, [W(p.on(s, x0), y0), W(p.on(s, x1), y1), W(p.on(s, x1), top), W(p.on(s, x0), top)], [[x0 / B, y0 / B], [x1 / B, y1 / B], [x1 / B, top / B], [x0 / B, top / B]], n, tint);
      toward(trim, [W(p.on(out, x0), y0), W(p.on(out, x1), y1), W(p.on(out, u1), v1), W(p.on(out, u0), v0)], U, n, LIME);
      const m = [(x0 + x1) / 2, (y0 + y1) / 2 - p.spring], up = [p.t[0] * m[0], m[1], -p.t[1] * m[0]];
      toward(trim, [W(p.on(s, u0), v0), W(p.on(s, u1), v1), W(p.on(out, u1), v1), W(p.on(out, u0), v0)], U, up, LIME); toward(trim, [W(p.on(s, x0), y0), W(p.on(s, x1), y1), W(p.on(out, x1), y1), W(p.on(out, x0), y0)], U, up.map((v) => -v), LIME_D);
    }
    for (const o of [-1, 1]) block(trim, p.on(s + f * 0.045, o * (h + 0.15)), p.e, 0.045, 0.15, floor(s) - 0.4, p.spring, LIME);
  }
}

// an upright box: centre, one axis in plan, half sizes along and across it
function block(gb, c, e, a, b, y0, y1, col) {
  const t = [-e[1], e[0]], P = (i, j) => [c[0] + e[0] * a * i + t[0] * b * j, c[1] + e[1] * a * i + t[1] * b * j], q = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)];
  for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; gb.face(W(q[i], y0), W(q[k], y0), W(q[k], y1), W(q[i], y1), col); } gb.face(W(q[0], y1), W(q[1], y1), W(q[2], y1), W(q[3], y1), col); gb.face(W(q[3], y0), W(q[2], y0), W(q[1], y0), W(q[0], y0), col);
}

// hewn logs, flat-faced and a little uneven, laid up with pale chinking; at the corners every other one runs through
function logCabin(b, { trim, fine = trim }) {
  const CHINK = [0.43, 0.36, 0.255], ax = Math.cos(b.ax), ay = Math.sin(b.ax), noise = (i) => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); };
  b.logs.forEach(([x0, y0, x1, y1, , e, rise], w) => {
    const L = Math.hypot(x1 - x0, y1 - y0), d = [(x1 - x0) / L, (y1 - y0) / L], n = [d[1], -d[0]], n3 = [n[0], 0, -n[1]], P = (s, o, y) => W([x0 + d[0] * s + n[0] * o, y0 + d[1] * s + n[1] * o], y), U = [[0, 0], [1, 0], [1, 1], [0, 1]], gable = Math.abs(d[0] * ax + d[1] * ay) < 0.5;
    toward(trim, [P(0, 0, -1), P(L, 0, -1), P(L, 0, e), P(0, 0, e)], U, n3, CHINK); if (rise) toward(trim, [P(0, 0, e), P(L, 0, e), P(L / 2, 0, e + rise), P(L / 2, 0, e + rise)], U, n3, CHINK);
    for (let y = -0.75 + (gable ? 0.18 : 0), i = 0; ; i++) {
      const h = 0.27 + 0.12 * noise(i * 7 + w), y1 = y + h; if (y1 > e + (rise ? rise - 0.1 : 0)) break;
      const at = (t) => (t > e ? (t - e) / rise * L / 2 + 0.03 : 0), cut = y1 > e ? at(y1) : -0.16, a = cut, c = L - cut, a0 = y > e ? at(y) : Math.min(cut, 0), c0 = L - a0, o = 0.05 + 0.025 * noise(i * 3 + w * 5), v = 0.82 + 0.3 * noise(i * 11 + w * 3), red = noise(i * 17 + w * 2) > (gable ? 0.95 : 0.8), col = (red ? [0.27, 0.175, 0.105] : [0.345, 0.31, 0.255]).map((q) => q * v), uv = [[a / 3, y], [c / 3, y], [c / 3, y1], [a / 3, y1]];
      for (let g = 0, N = 5; g < N; g++) { const S = (p, q, t) => p + (q - p) * t, J = (t, e) => 0.035 * noise(i * 19 + w * 7 + t * 3 + e), A = [P(S(a0, c0, g / N), o, y - J(g, 0)), P(S(a0, c0, (g + 1) / N), o, y - J(g + 1, 0)), P(S(a, c, (g + 1) / N), o, y1 + J(g + 1, 50)), P(S(a, c, g / N), o, y1 + J(g, 50))]; toward(trim, A, uv.map(([, q], z) => [S(a, c, (g + (z === 1 || z === 2 ? 1 : 0)) / N) / 3, q]), n3, col.map((q) => q * (0.93 + 0.14 * noise(i + g * 5 + w)))); } // the axe left no straight edge
       toward(trim, [P(a, 0, y1), P(c, 0, y1), P(c, o, y1), P(a, o, y1)], U, [0, 1, 0], col); toward(trim, [P(a0, 0, y), P(c0, 0, y), P(c0, o, y), P(a0, o, y)], U, [0, -1, 0], col);
      if (cut < 0) for (const [s, k] of [[a, -1], [c, 1]]) { toward(trim, [P(s, o, y), P(s, -0.2, y), P(s, -0.2, y1), P(s, o, y1)], U, [d[0] * k, 0, -d[1] * k], [0.085, 0.07, 0.055]); }
      toward(trim, [P(a0, 0.012, y - 0.085), P(c0, 0.012, y - 0.085), P(c0, 0.012, y), P(a0, 0.012, y)], U, n3, [0.13, 0.105, 0.075]); // the shade under each log
      // weathered: cracks along the grain, paler and browner stretches
      for (let j = 0; j < 5; j++) { const r = (q) => noise(i * 31 + j * 7 + w * 13 + q), l = 0.8 + 2.4 * r(1), s = Math.max(a, a0) + 0.1 + (Math.min(c, c0) - Math.max(a, a0) - l - 0.2) * r(2), yy = y + h * (0.15 + 0.7 * r(3)), t = j < 3 ? 0.006 + 0.008 * r(4) : 0.05 + 0.05 * r(4), k = j < 3 ? 0.22 : r(5) > 0.5 ? 1.35 : 0.72; if (yy + t < y1 && yy - t > y && s > Math.max(a, a0) && s + l < Math.min(c, c0)) toward(fine, [P(s, o + 0.004, yy - t * 0.2), P(s + l, o + 0.004, yy + t * 0.1 * (r(6) - 0.5)), P(s + l * 0.9, o + 0.004, yy + t), P(s + l * 0.12, o + 0.004, yy + t)], U, n3, j > 2 && !gable && r(5) > 0.5 ? [0.25, 0.145, 0.075] : col.map((q) => q * k)); }
      y = y1 + 0.075 + 0.06 * noise(i * 5 + w);
    }
  });
}

