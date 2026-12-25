// What makes a hall recognisable and no roof fit can show: the open archways of Howard, the Law School and Graham Family Hall, the corner turrets and the one spire of
// Morrissey's tower, the east porch of Badin. Drawn into the shared builders of buildFitted, so nothing here costs a draw call.
// Lyons is in signature/south.js; that its arch frames the lake and carries St Joseph the Worker (Eugene Kormendi) is in en.wikipedia.org and magazine.nd.edu/news/11440.
// Sources. The other three archways: OpenStreetMap ways 723922118, 721202201, 1210825307 (building passages);
// "double archway", magazine.nd.edu/stories/hall-portrait-howard; "covered archway", tour.nd.edu/locations/law-school; "arched opening through the first floor", residentiallife.nd.edu.
// Morrissey: lidar (tower roof 20.5 m, turrets 23.4, a spire on the south-east corner 28.8); "one-sided spire", magazine.nd.edu/news/11318.
// Badin: lidar (flat porch, 10 x 4 m, 6.4 m up); "a large porch and a balcony on the eastern side", en.wikipedia.org.
// Log Chapel: "hand-hewn with a broadaxe", archives.nd.edu/ringel/art25.htm; "one-room cabin with an attic", mcgrathblog.nd.edu. Door, windows and the grey of the logs: tour.nd.edu/locations/log-chapel, drawn in signature/northquad.js.
// Harris track: rear block and building lidar 2017, extent of the seats NAIP 2022, about 1,500 places facilities.nd.edu.
// Assumed, for want of a photograph we may use: width, height and pointed shape of these arches, their plain stone surround, the square posts and plain railing of the porch.
import { W } from './geo.js';
import { TER, baseOf } from './terrain.js';
import { drawNorthQuad, northSolids, prepareNorthQuad } from './signature/northquad.js';
import { drawLyons, lyonsSolids, lyonsStand, prepareLyons } from './signature/south.js';
import { east, eastBite, eastSolids, lean, prepareEast } from './signature/east.js';
import { drawSouthQuad, prepareSouthQuad, quadBites, quadSolids } from './signature/southquad.js';

const LYONS = 152173982, LYONS_BLOCK = LYONS + 2 ** 32, HOWARD = 152173956, LAW = 76245805, GRAHAM = 1152230781, MORRISSEY = 152173977, BADIN = 152174002, CHAPEL = 594304557, TRACK = 16066088;
const LIME = [0.52, 0.475, 0.39], LIME_D = [0.42, 0.385, 0.32], PAINT = [0.6, 0.57, 0.5];
const turn = (ax) => { const c = Math.cos(ax), s = Math.sin(ax); return (u, v) => [u * c - v * s, u * s + v * c]; };
const mid = (w) => [(w[0] + w[2]) / 2, (w[1] + w[3]) / 2];

// a surveyed passage (OpenStreetMap tunnel=building_passage), drawn out 7 m past both ends to meet fitted walls that stand a little off the outline
const way = (a, b, o) => () => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (b[0] - a[0]) / L * 7, y = (b[1] - a[1]) / L * 7; return { a: [a[0] - x, a[1] - y], b: [b[0] + x, b[1] + y], ...o }; };
// a, b: two points on the line people walk, outside either front; w: clear width; spring and rise: above the higher threshold
const PASSAGES = {
  [HOWARD]: way([-213.3, -248.7], [-225.3, -249.2], { w: 3.0, spring: 2.4, rise: 1.7 }),
  [LAW]: way([103.4, -448.5], [113.5, -448.0], { w: 3.6, spring: 2.5, rise: 1.9 }),
  [GRAHAM]: way([587.1, 111.6], [599.8, 112.0], { w: 3.6, spring: 2.5, rise: 1.9 }),
};

// Before anything is built from the survey: cut the archways out of the walls and lead a walk through Lyons (the others are surveyed)
export function prepareSignature(data) {
  if (data.signature) return; data.signature = true; prepareLyons(data); prepareEast(data);
  { const b = data.buildings.find((q) => q.id === CHAPEL); if (b?.w) { b.logs = b.w; b.w = []; } } // no brick: buildFitted draws its roof, logCabin its walls
  prepareNorthQuad(data); prepareSouthQuad(data);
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
}

// Solid boxes of a building with an archway: the wing the passage crosses falls into two. o: a wing's four corners
export function solids(b, o) {
  const n = eastBite(b); if (n) return [bite(o, n)]; if (b.sq) return [quadBites(b).reduce(bite, o)]; const p = b.passage; if (!p) return [o]; const at = (q) => [(q[0] - p.a[0]) * p.e[0] + (q[1] - p.a[1]) * p.e[1], (q[0] - p.a[0]) * p.t[0] + (q[1] - p.a[1]) * p.t[1]], l = o.map(at);
  const s = l.map((q) => q[0]), c = l.map((q) => q[1]), S = [Math.min(...s), Math.max(...s)], C = [Math.min(...c), Math.max(...c)], h = p.w / 2; if (C[0] >= h || C[1] <= -h) return [o];
  const box = (a, d) => [p.on(S[0], a), p.on(S[1], a), p.on(S[1], d), p.on(S[0], d)]; return [...(C[0] < -h - 0.05 ? [box(C[0], -h)] : []), ...(C[1] > h + 0.05 ? [box(h, C[1])] : [])];
}
const HERO = new Set([16214784, 16135449]); // St Edward's, LaFortune: parts added to the baked models
// a recess cut out of the edge of a box it opens on: its first and last corner lie on that edge
function bite(o, n) { for (let i = 0; i < o.length; i++) { const a = o[i], c = o[(i + 1) % o.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]), s = (p) => ((p[0] - a[0]) * (c[0] - a[0]) + (p[1] - a[1]) * (c[1] - a[1])) / L, d = (p) => Math.abs((p[0] - a[0]) * (c[1] - a[1]) - (p[1] - a[1]) * (c[0] - a[0])) / L, f = n[0], l = n[n.length - 1]; if (d(f) > 0.15 || d(l) > 0.15 || Math.min(s(f), s(l)) < 0 || Math.max(s(f), s(l)) > L) continue; return [...o.slice(0, i + 1), ...(s(f) < s(l) ? n : [...n].reverse()), ...o.slice(i + 1)]; } return o; }
// the posts of the porch, the seats of the track
export const posts = (b) => eastSolids(b) || (b.sq ? quadSolids(b) : b.parts || HERO.has(b.id) ? northSolids(b) : b.passage?.own ? lyonsSolids(b) : b.id === TRACK ? [[[STAND.u0, STAND.v0], [STAND.u1, STAND.v0], [STAND.u1, STAND.v1], [STAND.u0, STAND.v1]].map(([u, v]) => turn(b.ax)(u, v))] : b.id === BADIN ? porch(b).posts.map(([u, v]) => { const P = turn(b.ax), r = 0.18; return [P(u - r, v - r), P(u + r, v - r), P(u + r, v + r), P(u - r, v + r)]; }) : []);
// where St Joseph stands: plan point, height above the building's base, the way he looks
export function lyonsStatue(data) { const b = data.buildings.find((q) => q.id === LYONS_BLOCK), p = b?.passage; return p ? lyonsStand(b) : null; }

const STAND = { u0: 785.2, u1: 795.6, v0: -957, v1: -900.5, rows: 13, front: 0.9, rise: 0.42 }; // rake and front assumed; 13 rows of 56 m hold 1,590

const porch = () => ({ u0: -171.1, u1: -167.2, v0: -257.4, v1: -247.6, top: 6.4, posts: [-257.1, -254.4, -250.6, -247.9].map((v) => [-167.45, v]) });

export function signature(b, gbs, tint) {
  drawLyons(b, gbs, tint); east(b, gbs, tint); if (b.passage && !b.passage.own) archway(b, gbs, tint);
  if (b.id === MORRISSEY) turrets(b, gbs, tint);
  if (b.id === BADIN) drawPorch(b, gbs);
  if (b.logs) logCabin(b, gbs);
  drawNorthQuad(b, gbs, tint); if (b.sq) drawSouthQuad(b, lean(gbs), tint);
  if (b.id === TRACK) seats(b, gbs);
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

function turrets(b, { plain, trim }, tint) {
  const P = turn(b.ax), oct = (c, r) => Array.from({ length: 8 }, (_, i) => { const a = Math.PI / 8 + i * Math.PI / 4; return P(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r); }), U = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const tube = (gb, c, r0, y0, r1, y1, col, brick) => { const p = oct(c, r0), q = oct(c, r1), l = r0 * 0.765; for (let i = 0; i < 8; i++) { const k = (i + 1) % 8; gb.quad(W(p[i], y0), W(p[k], y0), W(q[k], y1), W(q[i], y1), ...(brick ? [[i * l / 1.6, y0 / 1.6], [(i + 1) * l / 1.6, y0 / 1.6], [(i + 1) * l / 1.6, y1 / 1.6], [i * l / 1.6, y1 / 1.6]] : U), col); } };
  for (const c of [[-293.4, -211.1], [-284.8, -211.1], [-293.4, -219.1], [-284.9, -219.2]]) {
    const spire = c[0] > -290 && c[1] < -215; tube(plain, c, 0.95, 13.6, 0.95, 22.9, tint, true); tube(trim, c, 0.95, 22.9, 1.06, 23.05, LIME); tube(trim, c, 1.06, 23.05, 1.06, 23.25, LIME);
    if (spire) { tube(trim, c, 1.06, 23.25, 0.86, 23.4, LIME); tube(trim, c, 0.86, 23.4, 0.05, 28.8, LIME); } else tube(trim, c, 1.06, 23.25, 0.05, 23.6, LIME);
  }
}

function drawPorch(b, { trim, fine = trim }) {
  const o = porch(), P = turn(b.ax), e = P(1, 0), y = (u, v) => TER.h(...P(u, v)) - baseOf(b), box = (gb, u0, u1, v0, v1, y0, y1, col = PAINT) => block(gb, P((u0 + u1) / 2, (v0 + v1) / 2), e, (u1 - u0) / 2, (v1 - v0) / 2, y0, y1, col);
  box(trim, o.u0, o.u1, o.v0, o.v1, o.top - 0.42, o.top); box(trim, o.u0, o.u1 + 0.12, o.v0 - 0.12, o.v1 + 0.12, o.top - 0.12, o.top + 0.02);
  box(trim, o.u0, o.u1 + 0.3, o.v0 - 0.3, o.v1 + 0.3, y(o.u1, -252.5) - 0.5, y(o.u1, -252.5) + 0.05, LIME_D);
  for (const [u, v] of o.posts) { box(trim, u - 0.18, u + 0.18, v - 0.18, v + 0.18, y(u, v), o.top - 0.42); box(trim, u - 0.09, u + 0.09, v - 0.09, v + 0.09, o.top, o.top + 1.1); }
  const rail = (u0, u1, v0, v1) => { box(trim, u0 - 0.04, u1 + 0.04, v0 - 0.04, v1 + 0.04, o.top + 0.94, o.top + 1.02); box(trim, u0 - 0.03, u1 + 0.03, v0 - 0.03, v1 + 0.03, o.top + 0.12, o.top + 0.18); const L = Math.max(u1 - u0, v1 - v0), n = Math.round(L / 0.3); for (let i = 1; i < n; i++) { const u = u0 + (u1 - u0) * i / n, v = v0 + (v1 - v0) * i / n; box(fine, u - 0.018, u + 0.018, v - 0.018, v + 0.018, o.top + 0.18, o.top + 0.94); } };
  const f = o.posts[0][0]; rail(f, f, o.v0 + 0.3, o.v1 - 0.3); rail(o.u0, f, o.v0 + 0.3, o.v0 + 0.3); rail(o.u0, f, o.v1 - 0.3, o.v1 - 0.3);
}

// hewn logs, flat-faced and a little uneven, laid up with pale chinking; at the corners every other one runs through
function logCabin(b, { trim }) {
  const CHINK = [0.82, 0.78, 0.68], ax = Math.cos(b.ax), ay = Math.sin(b.ax), noise = (i) => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); };
  b.logs.forEach(([x0, y0, x1, y1, , e, rise], w) => {
    const L = Math.hypot(x1 - x0, y1 - y0), d = [(x1 - x0) / L, (y1 - y0) / L], n = [d[1], -d[0]], n3 = [n[0], 0, -n[1]], P = (s, o, y) => W([x0 + d[0] * s + n[0] * o, y0 + d[1] * s + n[1] * o], y), U = [[0, 0], [1, 0], [1, 1], [0, 1]], gable = Math.abs(d[0] * ax + d[1] * ay) < 0.5;
    toward(trim, [P(0, 0, -1), P(L, 0, -1), P(L, 0, e), P(0, 0, e)], U, n3, CHINK); if (rise) toward(trim, [P(0, 0, e), P(L, 0, e), P(L / 2, 0, e + rise), P(L / 2, 0, e + rise)], U, n3, CHINK);
    for (let y = -0.75 + (gable ? 0.18 : 0), i = 0; ; i++) {
      const h = 0.27 + 0.06 * noise(i * 7 + w), y1 = y + h; if (y1 > e + (rise ? rise - 0.1 : 0)) break;
      const at = (t) => (t > e ? (t - e) / rise * L / 2 + 0.03 : 0), cut = y1 > e ? at(y1) : -0.16, a = cut, c = L - cut, a0 = y > e ? at(y) : Math.min(cut, 0), c0 = L - a0, o = 0.05 + 0.025 * noise(i * 3 + w * 5), v = 0.75 + 0.4 * noise(i * 11 + w * 3), red = !gable && noise(i * 17 + w * 2) > 0.62, col = (red ? [0.27, 0.185, 0.13] : [0.36, 0.335, 0.295]).map((q) => q * v), uv = [[a / 3, y], [c / 3, y], [c / 3, y1], [a / 3, y1]];
      toward(trim, [P(a0, o, y), P(c0, o, y), P(c, o, y1), P(a, o, y1)], uv, n3, col); toward(trim, [P(a, 0, y1), P(c, 0, y1), P(c, o, y1), P(a, o, y1)], U, [0, 1, 0], col); toward(trim, [P(a0, 0, y), P(c0, 0, y), P(c0, o, y), P(a0, o, y)], U, [0, -1, 0], col);
      if (cut < 0) for (const [s, k] of [[a, -1], [c, 1]]) { toward(trim, [P(s, o, y), P(s, -0.2, y), P(s, -0.2, y1), P(s, o, y1)], U, [d[0] * k, 0, -d[1] * k], col); }
      y = y1 + 0.085;
    }
  });
}

function seats(b, { trim }) {
  const P = turn(b.ax), q = STAND, t = (q.u1 - q.u0) / q.rows, U = [[0, 0], [14, 0], [14, 0.2], [0, 0.2]], up = [0, 1, 0], out = P(1, 0), n = [out[0], 0, -out[1]], METAL = [0.62, 0.63, 0.63];
  for (let i = 0; i < q.rows; i++) {
    const u = q.u1 - t * i, y = q.front + q.rise * i, y0 = i ? y - q.rise : -1; toward(trim, [W(P(u, q.v0), y0), W(P(u, q.v1), y0), W(P(u, q.v1), y), W(P(u, q.v0), y)], U, n, METAL); toward(trim, [W(P(u, q.v0), y), W(P(u, q.v1), y), W(P(u - t, q.v1), y), W(P(u - t, q.v0), y)], U, up, METAL);
    for (const [v, s] of [[q.v0, -1], [q.v1, 1]]) toward(trim, [W(P(u, v), -1), W(P(u - t, v), -1), W(P(u - t, v), y), W(P(u, v), y)], [[0, 0], [1, 0], [1, 1], [0, 1]], [-out[1] * s, 0, -out[0] * s], METAL);
  }
}
