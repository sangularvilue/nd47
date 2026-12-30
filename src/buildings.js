// Buildings with measured massing: every wing carries the eave height and roof that USGS LiDAR shows, so rooflines are the
// real ones rather than guesses from the footprint (see tools/fit_roofs.py for the data layout).
import { isHome } from './opposite.js';
import { HALLS } from './halls.js';
import { W, mulberry, pip } from './geo.js';
import { OPEN, openRect } from './windows.js';
import { signature } from './signature.js';
import { TER, baseOf } from './terrain.js';
import { OPENINGS, around, doorHoles } from './signature/openings.js';
import { flatDormer, sashWall, Face, rect } from './signature/sash.js';

// roof tint from the aerial photo: [r,g,b] 0..1 with the summer haze taken out
const dehaze = (hex) => [0, 2, 4].map((i) => Math.min(1, Math.max(0, (parseInt(hex.slice(i, i + 2), 16) - 74) / 165)));
const LIME = [0.52, 0.475, 0.39], LIME_D = [0.42, 0.385, 0.32], FASCIA = [0.86, 0.85, 0.82], METAL = [0.42, 0.42, 0.42];

// Facade family for campus brick: 0 collegiate gothic, 7 modern academic, 8 tall-sash (Old College era)
const COPPER = [0.20, 0.36, 0.29]; // verdigris
const SASH = /Sorin|Corby|Brownson|St\. Edward|Badin|Walsh Hall|Crowley|LaFortune|Riley|Carroll|Columba|Fatima/;
const GOTHIC = /Coyle|South Dining|Rockne Memorial|Corbett Family|Duncan Student|O'Neill Hall|Jordan Hall/, HALL = /South Dining/; // collegiate gothic under flat roofs the massing rule would call modern
const PITCHED7 = /^Walsh Family|Raclin Murphy|McKenna|Irish Athletic|Loftus|Eck Tennis|Ricci/; // pitched roofs, but nothing on record of gothic windows
const PLAIN = /Irish Athletic|Loftus|Eck Tennis|Ricci/; // sports and rehearsal halls: no record of any windows, so none are drawn
export function facadeOf(b) {
  if (b.k !== 0) return b.k;
  const h = HALLS[b.id]; if (h?.win && !HALL.test(b.n) && !PLAIN.test(b.n) && (h.sure || h.win === 'pair')) return h.win === 'pair' ? 11 : h.win === 'mull' ? 0 : h.win === 'sash' || h.win === 'arch' ? 8 : 7;
  if (SASH.test(b.n)) return 8; if (GOTHIC.test(b.n)) return 0; if (PITCHED7.test(b.n)) return 7;
  let pitched = 0, all = 0;
  for (const m of b.m) { const a = m[2] * m[3]; all += a; if (m[6]) pitched += a; }
  return pitched > all * 0.3 ? 0 : 7;
}

let slim = false; // phones: gutters, leaders and copings in their plain form (set by buildFitted from gbs.lite)
// A box from p0 to p1 (plan), pushed `o0..o1` along the outward normal n, from y0 to y1.
// drop: the top falls that much to the front, to shed the rain. bev: the upper front edge really cut round, for edges seen against the sky
export function bar(gb, p0, p1, n, o0, o1, y0, y1, col, bottom = true, { drop = 0, bev = 0, splay = 0 } = {}) { // splay: the underside slopes down to the wall by so much. Flat, it is a black line a quarter of a pixel high from across a lawn and runs along the wall as dots
  if (slim) bev = 0;
  const P = (p, o) => [p[0] + n[0] * o, p[1] + n[1] * o], a = P(p0, o1), b = P(p1, o1), c = P(p1, o0), d = P(p0, o0), dark = col.map((c2) => c2 * 0.9), k = o0 < -0.05 ? 1 : 0, yf = y1 - drop - bev, yt = y1 - drop;
  const f = gb.face ? (...q) => gb.face(...q) : (q, r, s, t, k2) => gb.quad(q, r, s, t, [0, 0], [1, 0], [1, 1], [0, 1], k2), a2 = bev ? P(p0, o1 - bev) : a, b2 = bev ? P(p1, o1 - bev) : b;
  f(W(a, y0), W(b, y0), W(b, yf), W(a, yf), col, [1, 1, 1, bev ? 0 : 1]);
  f(W(a2, yt), W(b2, yt), W(c, y1), W(d, y1), col, [1, 1, bev ? 0 : 1, k]);
  if (o0 !== 0) f(W(c, y0), W(d, y0), W(d, y1), W(c, y1), dark, [1, 1, 1, k]);        // at 0 it lies against the wall
  f(W(b, y0), W(c, y0), W(c, y1), W(b, yf), dark, [1, k, 1, 1]); f(W(d, y0), W(a, y0), W(a, yf), W(d, y1), dark, [k, 1, 1, 1]);
  if (bev) { const F = [n[0], 0, -n[1]], T = [0, 1, 0]; gb.smooth([W(a, yf), W(b, yf), W(b2, yt), W(a2, yt)], [F, F, T, T], col); const u = [[0, 0], [1, 0], [0, 1]]; gb.tri(W(b, yf), W(c, y1), W(b2, yt), ...u, dark); gb.tri(W(d, y1), W(a, yf), W(a2, yt), ...u, dark); }
  if (splay) { const D = P(p0, 0), C = P(p1, 0), u = [[0, 0], [1, 0], [0, 1]]; f(W(D, y0 - splay), W(C, y0 - splay), W(b, y0), W(a, y0), col, [1, 1, 1, 1]); gb.tri(W(D, y0 - splay), W(a, y0), W(D, y0), ...u, col); gb.tri(W(C, y0 - splay), W(C, y0), W(b, y0), ...u, col); }
  else if (bottom) f(W(d, y0), W(c, y0), W(b, y0), W(a, y0), dark, [1, 1, k, 1]);
}
// A sloping coping along a gable: from a (low) to b (high), w wide centred on the wall, t thick. Drawn from both sides by its material.
function rake(gb, a, ya, b, yb, n, w, t, col) {
  const P = (p, o) => [p[0] + n[0] * o, p[1] + n[1] * o], h = w / 2, v = slim ? 0 : Math.min(0.025, t * 0.3), L = Math.hypot(b[0] - a[0], b[1] - a[1], yb - ya), s = (yb - ya) / L, up = [-(b[0] - a[0]) / L * s, Math.hypot(b[0] - a[0], b[1] - a[1]) / L, (b[1] - a[1]) / L * s];
  for (const e of [1, -1]) { const q = h * e, c = e > 0 ? col : col.map((x) => x * 0.9); gb.face(W(P(a, q), ya), W(P(b, q), yb), W(P(b, q), yb + t - v), W(P(a, q), ya + t - v), c, [1, 0, 1, slim ? 1 : 0]); if (slim) continue;
    // the two upper edges cut round; the normals follow the side the triangle shows
    const F = [n[0] * e, 0, -n[1] * e], g = [W(P(a, q), ya + t - v), W(P(b, q), yb + t - v), W(P(b, q - v * e), yb + t), W(P(a, q - v * e), ya + t)], x = g.map((p) => p.map((c2, i) => c2 - g[0][i])), cr = [x[1][1] * x[2][2] - x[1][2] * x[2][1], x[1][2] * x[2][0] - x[1][0] * x[2][2], x[1][0] * x[2][1] - x[1][1] * x[2][0]];
    if (cr[0] * F[0] + cr[1] + cr[2] * F[2] > 0) gb.smooth(g, [F, F, up, up], col); else gb.smooth([g[1], g[0], g[3], g[2]], [F, F, up, up], col); }
  gb.face(W(P(a, h - v), ya + t), W(P(b, h - v), yb + t), W(P(b, v - h), yb + t), W(P(a, v - h), ya + t), col, slim ? [1, 0, 1, 1] : [1, 0, 0, 0]);
  gb.face(W(P(a, h), ya), W(P(a, -h), ya), W(P(a, -h), ya + t - v), W(P(a, h), ya + t - v), col.map((x) => x * 0.9)); gb.face(W(P(a, -h), ya), W(P(b, -h), yb), W(P(b, h), yb), W(P(a, h), ya), col.map((x) => x * 0.85), [1, 0, 1, 1]);
}
// Round pipe through the points P [x, y, z], smooth all round
function pipe(gb, P, r, seg, col) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nz = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; let last = null;
  const D = P.slice(1).map((p, i) => nz(sub(p, P[i]))), side = nz(D.reduce((s, d) => { const c = X(d, [0.31, 0, 0.95]); return s || (Math.hypot(...c) > 0.2 ? c : null); }, null) || [1, 0, 0]);
  P.forEach((p, i) => { const t = nz(i && i < D.length ? D[i - 1].map((x, k) => x + D[i][k]) : D[i ? i - 1 : 0]), u = nz(X(t, X(side, t))), v = X(t, u), N = Array.from({ length: seg + 1 }, (_, k) => { const a = k / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return u.map((x, q) => x * c + v[q] * s); }), R = N.map((q) => q.map((x, k) => p[k] + x * r));
    if (last) for (let k = 0; k < seg; k++) gb.smooth([last[1][k], last[1][k + 1], R[k + 1], R[k]], [last[0][k], last[0][k + 1], N[k + 1], N[k]], col); last = [N, R]; });
}
// Half-round eaves gutter with its straps and the wider sleeves where two lengths meet. Its back stands against the fascia at p-q, the lip at height y
function gutter(gb, p, q, n, y, r, col, core = gb, strap = 1.9) {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]), t = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], at = (s, o) => [p[0] + t[0] * s + n[0] * o, p[1] + t[1] * s + n[1] * o];
  const half = (s0, s1, r2, seg) => { for (let i = 0; i < seg; i++) { const g = [i, i + 1].map((k) => k / seg * Math.PI), [A, B] = g, Q = (s, a) => W(at(s, r + Math.cos(a) * r2), y - Math.sin(a) * r2), N = (a) => [n[0] * Math.cos(a), -Math.sin(a), -n[1] * Math.cos(a)]; gb.smooth([Q(s0, B), Q(s1, B), Q(s1, A), Q(s0, A)], [N(B), N(B), N(A), N(A)], col); } };
  if (slim && core !== gb) { gb = core; half(0, L, r, 4); for (const [s, e] of [[0, 1], [L, 0]]) { const T = [0, 0.3, 0.7, 1].map((k) => W(at(s, r + Math.cos(k * Math.PI) * r), y - Math.sin(k * Math.PI) * r)); if (!e) T.reverse(); gb.quad(...T, [0, 0], [1, 0], [1, 1], [0, 1], col); } return; } // one smooth trough; straps and sleeves of a few millimetres are left out
  if (core !== gb) { const g = gb; gb = core; half(0, L, r * 0.94, 3); gb = g; }
  half(0, L, r, 6); for (const [s, e] of [[0, 1], [L, 0]]) for (let i = 1; i < 5; i++) { const Q = (k) => W(at(s, r + Math.cos(k / 5 * Math.PI) * r), y - Math.sin(k / 5 * Math.PI) * r), T = [Q(0), Q(i), Q(i + 1)]; if (!e) T.reverse(); gb.tri(...T, [0, 0], [1, 0], [0, 1], col); }
  const k = Math.max(1, Math.round(L / strap)); for (let i = 0; i <= k; i++) { if (strap > 4 && (!i || i === k)) continue; const s = 0.12 + (L - 0.24) * i / k, w = strap > 4 ? 0.045 : i && i < k && i % 2 === 0 ? 0.045 : 0.016; half(s - w, s + w, r + (w > 0.02 ? 0.007 : 0.004), 4); }
}

// Two wings that share a wall line leave coincident walls; keep the taller one and trim the other to what sticks out.
function dedupe(ws) {
  const out = [], list = ws.slice().sort((p, q) => (q[6] > 0) - (p[6] > 0) || q[5] - p[5]);
  for (const w of list) {
    const L = Math.hypot(w[2] - w[0], w[3] - w[1]); if (L < 0.05) continue;
    let parts = [[0, L, w[4]]]; const dx = (w[2] - w[0]) / L, dy = (w[3] - w[1]) / L;
    if (!(w[6] > 0)) for (const e of out) {
      const M = Math.hypot(e[2] - e[0], e[3] - e[1]); if (((e[2] - e[0]) * dx + (e[3] - e[1]) * dy) / M < 0.999 || Math.abs((e[0] - w[0]) * dy - (e[1] - w[1]) * dx) > 0.35) continue;
      const s0 = (e[0] - w[0]) * dx + (e[1] - w[1]) * dy, s1 = s0 + M;
      parts = parts.flatMap(([a, c, z]) => {
        if (s1 <= a + 0.05 || s0 >= c - 0.05 || e[4] > z + 0.3 || e[5] < z + 0.3) return [[a, c, z]];
        return [[a, Math.min(c, s0), z], [Math.max(a, s1), c, z], [Math.max(a, s0), Math.min(c, s1), e[5]]].filter(([p, q, z2]) => q - p > 0.05 && w[5] - z2 > 0.3);
      });
    }
    for (const [a, c, z] of parts) out.push([w[0] + dx * a, w[1] + dy * a, w[0] + dx * c, w[1] + dy * c, z, w[5], w[6]]);
  }
  return out;
}

// Does another wall turn away from this end at an outside corner? Coded for the wall shader, which lays the quoins: 1000 at the start, 2000 at the end.
function corner(ws, x, y, dx, dy, z0, end) {
  for (const w of ws) { const L = Math.hypot(w[2] - w[0], w[3] - w[1]); if (L < 1 || w[4] > z0 + 0.5) continue; const ex = (w[2] - w[0]) / L, ey = (w[3] - w[1]) / L, c = end ? dx * ey - dy * ex : ex * dy - ey * dx; if (c > 0.7 && Math.hypot((end ? w[0] : w[2]) - x, (end ? w[1] : w[3]) - y) < 0.4) return end ? 2000 : 1000; }
  return 0;
}

// The foot of a wall: photographs on tour.nd.edu show a smooth grey course a hand or two high under the brick (Coleman-Morse, McCourtney), a strip of bare concrete at others (Geddes). Its height elsewhere is a guess.
const GRANITE = [0.37, 0.355, 0.325], CONC = [0.33, 0.32, 0.295], H1 = (b, z1, tall, kind, fh) => z1 / (tall && kind !== 9 ? tall : fh);
function plinth(gb, p0, p1, L, n, base, h, col, gaps, wins, outer) {
  const dx = (p1[0] - p0[0]) / L, dy = (p1[1] - p0[1]) / L, at = (s) => [p0[0] + dx * s, p0[1] + dy * s], g = (s) => TER.h(p0[0] + dx * s + n[0] * 0.35, p0[1] + dy * s + n[1] * 0.35) - base, O = 0.045, runs = [];
  for (let k = 0, m = Math.max(1, Math.round(L / 1.5)); k < m; k++) { const a = L * k / m, c = L * (k + 1) / m, q = [g(a), g((a + c) / 2), g(c)], r = runs.at(-1), lo = Math.min(...q) - 0.2, hi = Math.ceil((Math.max(...q) + h) / 0.12 - 0.35) * 0.12; if (r && Math.abs(r[3] - hi) < 0.01) { r[1] = c; r[2] = Math.min(r[2], lo); } else runs.push([a, c, lo, hi]); }
  for (let [a, c, lo, hi] of runs) {
    for (const w of wins) if (w[0] < c && w[2] > a && w[1] < hi + 0.14 && w[3] > lo) hi = Math.min(hi, w[1] - 0.14); // stays under the sills
    if (hi - lo < 0.28) continue; let s = a;
    for (const q of [...gaps.map((q) => [q[2] - q[3] - 0.02, q[2] + q[3] + 0.02]), [c, c]]) { const e = Math.min(c, q[0]); if (e - s > 0.05) bar(gb, s < 0.01 && outer ? at(-O) : at(s), at(e), n, 0, O, lo, hi, col, false, { drop: 0.03 }); s = Math.max(s, q[1]); if (s >= c) break; }
  }
}

// A concrete trough on the lawn under a leader's shoe, two lips and a sloping floor (usual under leaders that end above ground; none of the photographs shows one)
function splash(gb, p, n, t, y) {
  const P = (s, o) => [p[0] + t[0] * s + n[0] * o, p[1] + t[1] * s + n[1] * o];
  bar(gb, P(-0.10, 0), P(0.10, 0), n, 0.06, 0.66, y - 0.12, y + 0.05, CONC, false, { drop: 0.03 }); for (const e of [-1, 1]) bar(gb, P(e * 0.13 - 0.03, 0), P(e * 0.13 + 0.03, 0), n, 0.06, 0.68, y - 0.12, y + 0.085, CONC, false, { drop: 0.03 });
}

/**
 * gbs: { fine (optional), walls[], roofs{}, plain (brick without windows), plainRed, trim, units, bay[][] }
 */
export function buildFitted(b, gbs, tint) {
  if (b.tint) tint = b.tint; if (b.lean) gbs = b.lean(gbs); if (b.mixed) gbs = { ...gbs, plain: gbs.blend || gbs.plain, walls: gbs.walls.map((g, i) => (i === 0 && gbs.mixed) || g) }; /* bricks of many colours, windows and all */ slim = !!gbs.lite;
  const { walls, roofs, trim, units, bay } = gbs, fine = gbs.fine || trim;   // fine: round pipes, straps and sockets, drawn only close by over a plain core in trim
  const kind0 = facadeOf(b), rng = mulberry(b.id | 0), house = b.k === 1, campus = b.k === 0, great = HALL.test(b.n); let kind = kind0, gbw = walls[kind], [bw, fh] = bay[kind];
  const cs = Math.cos(b.ax), sn = Math.sin(b.ax);
  const blank = campus ? gbs.plain : b.k === 2 ? gbs.plainRed : null;           // gables and slivers carry no windows
  const small = b.bt === 'garage' || b.bt === 'shed' || b.bt === 'garages' || !!b.logs;

  // plan-space frame of each wing: u along the ridge
  const M = b.m.map(([x, y, hu, hv, turn, e, k, r, cap, c]) => {
    const u = turn ? [-sn, cs] : [cs, sn];
    return { x, y, hu, hv, u, v: [-u[1], u[0]], e, k, r, cap, c };
  });
  const owner = (x, y, e) => M.find((m) => { const dx = x - m.x, dy = y - m.y; return Math.abs(m.e - e) < 0.02 && Math.abs(dx * m.u[0] + dy * m.u[1]) < m.hu + 0.05 && Math.abs(dx * m.v[0] + dy * m.v[1]) < m.hv + 0.05; });

  // surveyed storeys (tools/survey_fixes.py) set the height of one, where the usual height gives the main wing another count and its eave leaves room for them
  const main = b.m.reduce((p, q) => (q[2] * q[3] > p[2] * p[3] ? q : p)), storey = campus && b.lv ? main[5] / b.lv : 0, tall = storey > 2.4 && storey < 5.4 && (b.sq || Math.round(main[5] / fh) !== b.lv) ? storey : 0, windowless = campus && (PLAIN.test(b.n) || b.src === 'box');
  const cell0 = gbs.cells ? gbs.cells.length : 0;
  // ---- walls
  for (const [x0, y0, x1, y1, z0, z1, gab] of campus ? dedupe(b.w) : b.w) {
    const p0 = [x0, y0], p1 = [x1, y1], L = Math.hypot(x1 - x0, y1 - y0); if (L < 0.05) continue;
    if (gbs.bowl && pip([(x0 + x1) / 2 + (y1 - y0) / L * 0.4, (y0 + y1) / 2 - (x1 - x0) / L * 0.4], gbs.bowl)) continue; // party walls with the stadium show nothing
    const plan = b.plan?.([x0, y0, x1, y1, z0, z1, gab]); if (plan === 'own') continue; // src/signature: a wall drawn there, or with its windows where they are
    kind = great && z0 <= 0 && z1 > 8.5 && L > 3.8 ? 9 : kind0; gbw = walls[kind]; [bw, fh] = bay[kind];
    const n = [(y1 - y0) / L, -(x1 - x0) / L], mx = (x0 + x1) / 2 - n[0] * 0.3, my = (y0 + y1) / 2 - n[1] * 0.3;
    const own = owner(mx, my, z1), flat = !own || own.k === 0, par = flat && !house && !small ? (campus ? b.par ?? 0.95 : 0.6) : 0;
    const top = z1 + par, base = z0 <= 0 ? Math.min(-1.5, z0) : z0;
    // stretches of this wall behind a portal of src/extras/doors.js: no windows, no water table through the doorway
    const gaps = z0 > 0 ? [] : (b.portals || []).flatMap((d) => { const s = ((d.x - x0) * (x1 - x0) + (d.y - y0) * (y1 - y0)) / L, off = Math.abs((d.x - x0) * n[0] + (d.y - y0) * n[1]); return off < 0.3 && d.nx * n[0] + d.ny * n[1] > 0.9 && s > -d.right && s < L + d.hw ? [[s - d.hw, s + d.right, s, d.half, d.up - 1.5, d.up + d.top]] : []; }).sort((p, q) => p[0] - q[0]);
    const doorways = OPENINGS.length ? doorHoles(p0, [(x1 - x0) / L, (y1 - y0) / L], n, 0, null, L) : [], round = (a, c, ya, yb, draw) => around(doorways, a, c, ya, yb, draw); // round a door that opens
    if (z1 > z0 + 0.01) {
      const H = z1, nf = Math.max(1, Math.round(H / (tall && kind !== 9 ? tall : fh))), k = nf / H, bays = Math.max(1, Math.round(L / bw));
      const plain = blank && (windowless || b.plainWall?.([x0, y0, x1, y1, z0, z1]) || L < bw * 0.62 || z1 - Math.max(z0, 0) < fh * 0.6);
      const put = (g, ya, yb, blankUV) => {
        if (yb - ya < 0.02) return;
        const s = blankUV ? 1.6 : 1, uv = (l, y) => (blankUV ? [l / s, y / s] : [l / L * bays, y * k]), P = (l, y) => W(l === 0 ? p0 : l === L ? p1 : [x0 + (x1 - x0) * l / L, y0 + (y1 - y0) * l / L], y);
        round(0, L, ya, yb, (a, c, ya, yb) => g.quad(P(a, ya), P(c, ya), P(c, yb), P(a, yb), uv(a, ya), uv(c, ya), uv(c, yb), uv(a, yb), tint));
      };
      if (plan) { sashWall(gbs, tint, p0, p1, base, z1, plan, gaps, b.stone); if (par) put(blank, z1, top, true); }
      else if (plain) put(blank, base, top, true);
      else if (campus && OPEN[kind]) {
        // window bays: record each whole window for the near-camera units; bays with a door get plain brick on the ground floor
        const by = gbs.base, F = H / nf, B = L / bays, dx = (x1 - x0) / L, dy = (y1 - y0) / L, [ox0, oy0, ox1, oy1, oa] = openRect(kind), taken = new Set();
        for (const d of b.doors || []) { const s = (d[0] - x0) * dx + (d[1] - y0) * dy, off = Math.abs((d[0] - x0) * n[0] + (d[1] - y0) * n[1]); if (off < 0.9 && s > -1 && s < L + 1 && z0 <= 0) for (let i = Math.floor((s - 1.9) / B); i <= Math.floor((s + 1.9) / B); i++) if (i >= 0 && i < bays) taken.add(i); }
        // a window whose foot lies a hand's breadth or more under the lawn is walled up: no bank of grass runs across the glass (all but residence halls, which have their own plans)
        const soil = z0 > 0 || b.gq || (b.bt === 'dormitory' && !b.uphill) || !TER.t ? null : Array.from({ length: bays }, (_, i) => { const q = [0.2, 0.5, 0.8].map((e) => [x0 + dx * B * (i + e) + n[0] * 0.5, y0 + dy * B * (i + e) + n[1] * 0.5]); return Math.max(...q.map((p) => TER.h(...p))) - baseOf(b); }), sunk = (i, j) => soil && soil[i] > (j + oy0) * F + (b.uphill ? -0.2 : 0.15);
        const shut = (i, j) => (j === 0 && taken.has(i)) || sunk(i, j) || gaps.some((g) => i >= Math.floor((g[0] + 0.15) / B) && i <= Math.floor((g[1] - 0.15) / B) && (j + oy0) * F < g[5] + 0.1 && (j + oy1 + oa) * F > g[4]); // no window here
        const mask = Array.from({ length: bays }, (_, i) => { let m = 0; for (let j = 0; j < nf; j++) if (shut(i, j)) m |= 1 << j; return m; });
        const at = (l) => [x0 + dx * l, y0 + dy * l], fr = [x0, by, -y0, B, dx, -dy, kind === 0 || kind === 9 ? L + corner(b.w, x0, y0, dx, dy, z0, 0) + corner(b.w, x1, y1, dx, dy, z0, 1) : 0, F, by + base, by + z1]; if (!isHome(b)) fr[6] += 4000; /* for the painted windows: no curtains */
        const strip = (i, j, ya, yb) => round(i * B, j * B, ya, yb, (a, c, ya, yb) => { i = a / B; j = c / B; gbw.quad(W(at(i * B), ya), W(at(j * B), ya), W(at(j * B), yb), W(at(i * B), yb), [i, ya * k], [j, ya * k], [j, yb * k], [i, yb * k], tint); });
        const solid = (i, j, ya, yb) => round(i * B, j * B, ya, yb, (a, c, ya, yb) => { i = a / B; j = c / B; gbs.plain.quad(W(at(i * B), ya), W(at(j * B), ya), W(at(j * B), yb), W(at(i * B), yb), [i * B / 1.6, ya / 1.6], [j * B / 1.6, ya / 1.6], [j * B / 1.6, yb / 1.6], [i * B / 1.6, yb / 1.6], tint); });
        gbw.frame([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
        const low = b.uphill && base < 0 ? 0 : base; if (low > base) solid(0, bays, base, low); // under the ground floor the slope shows a plain plinth, not the tops of another row
        for (let i = 0; i < bays;) { let j = i + 1; const t = mask[i]; while (j < bays && mask[j] === t) j++; for (let r = 0; r < nf;) { let q = r + 1; const c = t >> r & 1; while (q < nf && (t >> q & 1) === c) q++; (c ? solid : strip)(i, j, r ? r * F : low, q === nf ? z1 : q * F); r = q; } i = j; }
        gbw.frame(fr);
        for (let i = 0; i < bays; i++) for (let j = 0; j < nf + 1; j++) {
          if (mask[i] >> j & 1 || by + j * F + oy0 * F <= by + base + 0.1 || by + j * F + (oy1 + oa) * F >= by + z1 - 0.1) continue;
          const [px, py] = at(i * B), [qx, qy] = at((i + 0.5) * B);
          gbs.cells.push({ k: kind, x: px, y: by + j * F, z: -py, dx, dz: -dy, sx: B / bw, sy: F / fh, cx: qx, cy: by + (j + 0.5) * F, cz: -qy });
        }
        if (par) put(blank || gbw, z1, top, !!blank);
      } else { put(gbw, base, z1, false); if (par) put(blank || gbw, z1, top, !!blank); }
      const outer = campus && L > 0.6 && corner(b.w, x0, y0, (x1 - x0) / L, (y1 - y0) / L, z0, 0), turn = (o) => (outer ? [x0 - (x1 - x0) / L * o, y0 - (y1 - y0) / L * o] : p0); // round an outside corner one of the two courses runs on, so no notch is left
      if (par) {                                                                   // parapet: inner face + stone coping
        const q0 = [x0 - n[0] * 0.3, y0 - n[1] * 0.3], q1 = [x1 - n[0] * 0.3, y1 - n[1] * 0.3];
        trim.quad(W(q1, z1), W(q0, z1), W(q0, top), W(q1, top), [0, 0], [1, 0], [1, 1], [0, 1], LIME_D);
        bar(trim, turn(0.06), p1, n, -0.34, 0.06, top, top + 0.12, campus ? LIME_D : METAL, true, campus ? (top < 7 ? { drop: 0.015, bev: 0.028 } : { drop: 0.006, splay: b.splay }) : {}); // high up the bevel is half a pixel wide: in the sun over a shaded wall it broke into light dashes
        if (campus && L > 2) bar(trim, turn(0.09), p1, n, 0, 0.09, z1 - 0.35, z1 - 0.12, LIME, true, { drop: z1 < 7 ? 0.045 : 0.01, splay: b.splay }); // cornice course
      }
      if (campus && !plan && z0 <= 0 && L > 0.6) {
        const course = (o, ya, yb, bottom) => { let a = 0; const run = (s, e) => { if (e - s > 0.05) bar(trim, s ? [x0 + (x1 - x0) * s / L, y0 + (y1 - y0) * s / L] : turn(o), [x0 + (x1 - x0) * e / L, y0 + (y1 - y0) * e / L], n, 0, o, ya, yb, LIME, bottom, { drop: o * 0.55 }); }; for (const g of gaps) if (yb > g[4] && ya < g[5]) { run(a, Math.min(L, g[2] - g[3])); a = Math.max(a, g[2] + g[3]); } run(a, L); }; // stops at a portal
        const wt = OPEN[kind] ? Math.min(0.92, openRect(kind)[1] * H / nf - 0.28) : 0.92; course(0.1, wt, wt + 0.14, false);                                               // water table
        if ((kind === 0 || kind === 9) && nf > 2 && L > 2) course(0.07, H / nf - 0.1, H / nf + 0.08, true);
      }
      // the stone or concrete foot of the wall, following the ground in level steps; gothic walls with windows have theirs in the masonry (src/materials.js)
      if (campus && !slim && TER.t && z0 <= 0 && L > 0.6 && !b.logs && !b.gq && !b.noFoot && !(plan && b.bt === 'dormitory')) {
        const nf = Math.max(1, Math.round(H1(b, z1, tall, kind, fh))), F = z1 / nf, open = !plan && !(blank && (windowless || b.plainWall?.([x0, y0, x1, y1, z0, z1]) || L < bw * 0.62 || z1 - Math.max(z0, 0) < fh * 0.6));
        if (!open || (kind !== 0 && kind !== 9)) plinth(fine, p0, p1, L, n, baseOf(b), kind0 === 7 ? 0.2 : 0.36, kind0 === 7 ? CONC : GRANITE, gaps, plan ? plan.win.map(rect) : open ? [[0, OPEN[kind] ? openRect(kind)[1] * F : 0.6, L, 99]] : [], !plan && corner(b.w, x0, y0, (x1 - x0) / L, (y1 - y0) / L, z0, 0));
      }
    }
    if (gab > 0) {                                                                  // gable wall
      const c = [(x0 + x1) / 2, (y0 + y1) / 2], pk = z1 + gab, up = !campus ? 0 : plan?.edge ? 0.08 : 0.32, s = 1.6, cope = plan?.edge || b.stone || LIME;
      const g = blank || gbs.siding, wall = blank ? tint : tint;
      // a taller wing standing flush over the gable hides it: neither its bricks nor its coping may lie across that wing's windows
      const lid = (p) => { const x = (p[0] + c[0]) / 2 - n[0] * 0.15, y = (p[1] + c[1]) / 2 - n[1] * 0.15; return campus && M.some((o) => o.e > z1 + gab / 2 + 0.3 && Math.abs((x - o.x) * o.u[0] + (y - o.y) * o.u[1]) < o.hu && Math.abs((x - o.x) * o.v[0] + (y - o.y) * o.v[1]) < o.hv); }, l0 = lid(p0), l1 = lid(p1); if (l0 && l1) continue;
      if (plan?.gable) { const F = new Face(p0, p1); F.gable(gbs.plain, 0, L, z1, z1, pk, plan.gable.map(rect), tint); for (const q of plan.gable) F.sash(gbs, q); } else g.tri(W(l0 ? c : p0, z1), W(l1 ? c : p1, z1), W(c, pk), [l0 ? L / 2 / s : 0, z1 / s], [l1 ? L / 2 / s : L / s, z1 / s], [L / 2 / s, pk / s], wall);
      if (campus) {
        const q0 = [x0 - n[0] * 0.32, y0 - n[1] * 0.32], q1 = [x1 - n[0] * 0.32, y1 - n[1] * 0.32], cc = [c[0] - n[0] * 0.32, c[1] - n[1] * 0.32];
        if (!l0) g.quad(W(p0, z1), W(c, pk), W(c, pk + up), W(p0, z1 + up), [0, 0], [1, 0], [1, 0.2], [0, 0.2], wall); if (!l1) g.quad(W(c, pk), W(p1, z1), W(p1, z1 + up), W(c, pk + up), [0, 0], [1, 0], [1, 0.2], [0, 0.2], wall);
        const lu = L / s, a0 = z1 / s, a1 = (z1 + up) / s, e = 0.32 / s; // the back of the parapet over the slates, up to the coping all along (the sky showed between the two), and its two ends
        if (!l0 && !l1) g.quad(W(q1, z1), W(q0, z1), W(q0, z1 + up), W(q1, z1 + up), [0, a0], [lu, a0], [lu, a1], [0, a1], wall); g.tri(W(l1 ? cc : q1, z1 + up), W(l0 ? cc : q0, z1 + up), W(cc, pk + up), [0, a1], [lu, a1], [lu / 2, (pk + up) / s], wall);
        if (!l0) g.quad(W(q0, z1), W(p0, z1), W(p0, z1 + up), W(q0, z1 + up), [0, a0], [e, a0], [e, a1], [0, a1], wall); if (!l1) g.quad(W(p1, z1), W(q1, z1), W(q1, z1 + up), W(p1, z1 + up), [0, a0], [e, a0], [e, a1], [0, a1], wall);
        if (!l0) rake(trim, p0, z1 + up, c, pk + up, [n[0], n[1]], 0.5, 0.16, cope); if (!l1) rake(trim, p1, z1 + up, c, pk + up, [n[0], n[1]], 0.5, 0.16, cope);
      }
    }
  }

  kind = kind0; gbw = walls[kind]; [bw, fh] = bay[kind];

  // ---- dormers and chimneys the lidar shows standing on the pitched roofs (tools/roof_features.py)
  if (campus) for (const f of b.rf || []) {
    const m = M[f[1]]; if (!m || !m.r) continue;
    const half = m.k === 1 ? m.hv : Math.min(m.hu, m.hv), sl = m.r / half, P = (l, c) => [m.x + m.u[0] * l + m.v[0] * c, m.y + m.u[1] * l + m.v[1] * c], U = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const slope = (c) => m.e + Math.max(0, Math.min(m.cap ? m.cap - m.e : m.r, sl * (m.hv - Math.abs(c))));
    if (f[0] === 2) {
      if (kind === 7) continue;
      const [, , l, c, , , top] = f, w = Math.min(1.5, Math.max(f[4], 0.9)) / 2, d = Math.min(1.1, Math.max(f[5], 0.7)) / 2, y0 = Math.min(slope(c), slope(c + d), slope(c - d), m.k === 2 ? m.e + Math.max(0, sl * (m.hu - Math.abs(l) - w)) : 1e3, top - 1) - 0.3; // hip ends slope too
      const ring = (w2, d2, ya, yb, g, col) => { const q = [P(l - w2, c - d2), P(l + w2, c - d2), P(l + w2, c + d2), P(l - w2, c + d2)]; for (let i = 0; i < 4; i++) { const A = q[i], B = q[(i + 1) % 4], L2 = Math.hypot(B[0] - A[0], B[1] - A[1]) / 1.6; g.quad(W(A, ya), W(B, ya), W(B, yb), W(A, yb), [0, ya / 1.6], [L2, ya / 1.6], [L2, yb / 1.6], [0, yb / 1.6], col); } g.quad(W(q[0], yb), W(q[1], yb), W(q[2], yb), W(q[3], yb), ...U, col); };
      ring(w, d, y0, top - 0.42, blank, tint); ring(w + 0.05, d + 0.05, top - 0.42, top - 0.3, blank, tint); ring(w + 0.1, d + 0.1, top - 0.3, top - 0.2, blank, tint); ring(w + 0.14, d + 0.14, top - 0.2, top - 0.06, trim, LIME);
      for (let i = 0, k = Math.max(1, Math.round(w / 0.32)); i < k; i++) { const x = l + (k > 1 ? (i / (k - 1) - 0.5) * 2 * (w - 0.24) : 0), q = (r, t) => P(x + Math.cos(t) * r, c + Math.sin(t) * r); for (let j = 0; j < 8; j++) { const t0 = j / 8 * 6.2832, t1 = (j + 1) / 8 * 6.2832; trim.quad(W(q(0.13, t0), top - 0.06), W(q(0.13, t1), top - 0.06), W(q(0.1, t1), top + 0.26), W(q(0.1, t0), top + 0.26), ...U, [0.42, 0.27, 0.18]); trim.tri(W(P(x, c), top + 0.2), W(q(0.1, t0), top + 0.26), W(q(0.1, t1), top + 0.26), ...U.slice(0, 3), [0.03, 0.03, 0.03]); } }
      continue;
    }
    if (kind === 7) continue;
    if (f[0] === 3) { const q = dehaze(m.c), k = (q[0] + q[1] + q[2]) / 3; flatDormer(gbs, m, slope, (y) => Math.max(0, m.hv - (y - m.e) / sl), f, [0.8 + k * 0.6, 0.81 + k * 0.6, 0.84 + k * 0.58].map((v) => v * (b.slate || 1)), b.edge, b.board); continue; }
    // gabled dormer: brick (gothic) or painted (older halls) face, coped gable, slate cheeks, one paired window
    const [, , l, c, wid, top] = f, sd = Math.sign(c), hw = wid / 2, yb = slope(c), te = Math.max(yb + 0.85, top - hw * 0.95), back = (y) => sd * Math.max(0, m.hv - (y - m.e) / sl); if (top - yb < 0.9) continue;
    const n = [m.v[0] * sd, m.v[1] * sd], F = (x, y, o = 0) => { const p = P(l + x * sd, c); return W([p[0] - n[0] * o, p[1] - n[1] * o], y); }, G = (x, y, cc) => W(P(l + x * sd, cc), y); // x runs left→right seen from outside
    const [r, g0, bl] = dehaze(m.c), lum = (r + g0 + bl) / 3, red = r - bl, tex = g0 - Math.max(r, bl) > 0.07 ? 'copper' : red > 0.2 && lum < 0.75 ? 'tile' : 'slate', rg = roofs[tex], rc = tex === 'slate' ? [0.8 + lum * 0.6, 0.81 + lum * 0.6, 0.84 + lum * 0.58] : [1, 1, 1];
    const stone = kind === 0 || kind === 11, fg = stone ? blank : trim, fc = stone ? tint : b.board || [0.6, 0.57, 0.5], X = (x, y) => [x / 1.6, y / 1.6];
    const L = (x) => -x; // P's along axis runs right→left from outside on the + side; F/G already mirror it
    const q = (x0, y0, x1, y1, z, col, gg = trim) => gg.quad(F(L(x0), y0, -z), F(L(x1), y0, -z), F(L(x1), y1, -z), F(L(x0), y1, -z), X(x0, y0), X(x1, y0), X(x1, y1), X(x0, y1), col);
    fg.quad(F(L(-hw), yb - 0.3), F(L(hw), yb - 0.3), F(L(hw), te), F(L(-hw), te), X(-hw, yb), X(hw, yb), X(hw, te), X(-hw, te), fc); fg.tri(F(L(-hw), te), F(L(hw), te), F(0, top), X(-hw, te), X(hw, te), X(0, top), fc);
    for (const s of [-1, 1]) {
      const A = G(L(s * hw), yb - 0.05, c), B = G(L(s * hw), te, c), C = G(L(s * hw), te, back(te)); s < 0 ? rg.tri(B, C, A, [0, 0.5], [1, 0.5], [0, 0], rc) : rg.tri(C, B, A, [1, 0.5], [0, 0.5], [0, 0], rc); // cheek
      const o = 0.14, sg = (top - te) / hw, E0 = G(L(s * (hw + o)), te - o * sg, c + sd * (stone ? -0.1 : 0.16)), R0 = G(0, top, c + sd * (stone ? -0.1 : 0.16)), R1 = G(0, top, back(top)), E1 = G(L(s * (hw + o)), te - o * sg, back(te - o * sg)), len = Math.abs(c - back(te)) / 4.6, w2 = Math.hypot(hw, top - te) / 4.6;
      s < 0 ? rg.quad(E0, R0, R1, E1, [0, 0], [0, w2], [len, w2], [len, 0], rc) : rg.quad(R0, E0, E1, R1, [0, w2], [0, 0], [len, 0], [len, w2], rc);
      if (stone) rake(trim, P(l - s * sd * hw * 1.04, c), te - 0.02, P(l, c), top + 0.02, n, 0.34, 0.13, LIME); else rake(trim, P(l - s * sd * (hw + 0.14), c), te - 0.18, P(l, c), top - 0.02, n, 0.36, 0.09, [0.6, 0.57, 0.5]);
    }
    const ww = Math.min(hw - 0.22, 0.75), y0 = yb + 0.24, y1 = Math.min(te + 0.05, y0 + 1.5), wc = stone ? LIME : [0.62, 0.59, 0.52];
    if (ww > 0.25 && y1 - y0 > 0.45) {
      q(-ww, y0, ww, y1, 0.012, [0.02, 0.022, 0.025], units); // glass
      if (b.lean) q(-0.045, y0, 0.045, y1, 0.07, wc); for (const x of b.lean ? [-ww, ww] : [-ww, 0, ww]) bar(trim, P(l - L(x - 0.045) * sd, c), P(l - L(x + 0.045) * sd, c), n, 0, 0.07, y0, y1, wc, false);
      const H = (y, h, z, e = 0) => bar(trim, P(l + (-ww - e) * -sd * -1, c), P(l + (ww + e) * -sd * -1, c), n, 0, z, y, y + h, wc); H(y0 - 0.1, 0.1, 0.11, 0.12); H(y1, 0.14, 0.05, 0.1); if (b.lean) q(-ww, (y0 + y1) / 2 - 0.02, ww, (y0 + y1) / 2 + 0.02, 0.05, wc); else H((y0 + y1) / 2 - 0.02, 0.04, 0.05);
      for (const x of [-ww / 2, ww / 2]) q(x - 0.012, y0, x + 0.012, y1, 0.03, wc);
    }
  }

  // ---- roofs
  const buried = (m, p) => M.some((q) => q !== m && q.e > m.e + 0.5 && Math.abs((p[0] - q.x) * q.u[0] + (p[1] - q.y) * q.u[1]) < q.hu && Math.abs((p[0] - q.x) * q.v[0] + (p[1] - q.y) * q.v[1]) < q.hv);
  for (const m of M) {
    const [r, g, bl] = dehaze(m.c), lum = (r + g + bl) / 3, P = (a, c) => [m.x + m.u[0] * a + m.v[0] * c, m.y + m.u[1] * a + m.v[1] * c];
    if (m.k === 0) {
      const v = 0.34 + 1.15 * Math.pow(lum, 1.2), col = [v * (0.9 + (r - lum)), v * (0.9 + (g - lum) * 0.6), v * (0.9 + (bl - lum))];
      const c = [P(-m.hu, -m.hv), P(m.hu, -m.hv), P(m.hu, m.hv), P(-m.hu, m.hv)], uv = (p) => [p[0] / 4, p[1] / 4];
      if (!house && m.hu * m.hv > 170) for (let i = 5 * Math.min(4, 1 + (m.hu * m.hv / 260 | 0)); i > 0; i--) rng(); // machines once stood here by chance; they come from the lidar now (extras/roofs.js). The draws stay, so that what follows does not change
      roofs.flat.quad(...c.map((p) => W(p, m.e)), ...c.map(uv), col); continue;
    }
    const red = r - bl, green = g - Math.max(r, bl);
    const tex = b.logs || b.shingle ? 'shingle' : green > 0.07 ? 'copper' : red > 0.2 && lum < 0.75 ? 'tile' : house || b.k === 2 ? 'shingle' : 'slate', rg = roofs[tex];
    const j = 0.94 + rng() * 0.1;
    const col = tex === 'slate' ? [0.78 + lum * 0.7, 0.79 + lum * 0.7, 0.82 + lum * 0.68].map((c) => Math.min(1.35, c * j)) : b.wood ? b.wood.map((c) => c * j) : tex === 'shingle' ? [0.5 + r * 1.5, 0.5 + g * 1.45, 0.5 + bl * 1.4].map((c) => c * j) : [j, j, j];
    const half = m.k === 1 ? m.hv : Math.min(m.hu, m.hv), s = m.r / half, ov = small ? 0.2 : house ? 0.45 : [-1, 1].some((e) => buried(m, P(0, e * (m.hv - 0.2)))) ? -0.05 : b.over ?? 0.4, sl = Math.hypot(1, s), T = tex === 'slate' ? 4.6 : 2.4;
    const eu = m.k === 2 ? ov : house || b.logs ? 0.35 : -0.3;                                // campus gables stop inside their coping
    // where the roof goes on in another box of the survey under the same ridge, it is not drawn in: a slit of sky stood between the two
    const more = (e) => (eu < 0 && m.k === 1 && M.some((o) => { if (o === m || o.k !== 1 || Math.abs(o.e + o.r - m.e - m.r) > 0.3 || Math.abs(o.u[0] * m.u[0] + o.u[1] * m.u[1]) < 0.99) return false; const x = P(e * (m.hu + 0.4), 0), dx = x[0] - o.x, dy = x[1] - o.y; return Math.abs(dx * o.u[0] + dy * o.u[1]) < o.hu && Math.abs(dx * o.v[0] + dy * o.v[1]) < 0.7; }) ? m.hu + 0.02 : m.hu + eu), H0 = more(-1), H1 = more(1);
    const HU = m.hu + eu, HV = m.hv + ov, ye = m.e - ov * s, D = m.cap ? (m.cap - m.e) / s : half, yt = m.e + D * s;
    const iu = m.k === 1 ? HU : m.hu - D, iv = m.hv - D;
    const o = [P(-H0, -HV), P(H1, -HV), P(H1, HV), P(-H0, HV)], j0 = m.k === 1 ? H0 : iu, j1 = m.k === 1 ? H1 : iu, i4 = [P(-j0, -iv), P(j1, -iv), P(j1, iv), P(-j0, iv)];
    const run = (D + ov) * sl / T;
    // an eave that runs on along the wall of a taller wing: only its free lengths, as [from, to] in 0..1, have an overhang and a gutter; null = free all along
    const free = (p, q) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [(q[1] - p[1]) / L, -(q[0] - p[0]) / L], N = Math.max(1, Math.round(L / 0.5)), hit = (i) => { const x = [p[0] + (q[0] - p[0]) * (i + 0.5) / N - n[0] * (ov + 0.2), p[1] + (q[1] - p[1]) * (i + 0.5) / N - n[1] * (ov + 0.2)]; return buried(m, x) || (b.flush && M.some((o2) => o2 !== m && o2.k === 1 && Math.abs(o2.e - m.e) < 0.1 && Math.abs((x[0] - o2.x) * o2.u[0] + (x[1] - o2.y) * o2.u[1]) < o2.hu && Math.abs((x[0] - o2.x) * o2.v[0] + (x[1] - o2.y) * o2.v[1]) < o2.hv)); }, out = []; let s0 = -1, any = false; for (let i = 0; i <= N; i++) { const h = i === N || hit(i); if (i < N && h) any = true; if (!h && s0 < 0) s0 = i; if (h && s0 >= 0) { if ((i - s0) * L / N > 0.7) out.push([s0 / N, i / N]); s0 = -1; } } return any ? out : null; };
    const side = (a, c, d, e, l0, l1, k0, k1) => { const fr = campus && ov > 0 && free(o[a], o[c]); if (fr) { const n = [(o[c][1] - o[a][1]), -(o[c][0] - o[a][0])], l = Math.hypot(...n), y1 = ye + ov * s, v1 = ov * sl / T, on = (t, k) => [o[a][0] + (o[c][0] - o[a][0]) * t - n[0] / l * k, o[a][1] + (o[c][1] - o[a][1]) * t - n[1] / l * k], U = (t) => (l0 + (l1 - l0) * t) / T, cut = m.k === 2 ? ov / l : 0;
        rg.quad(W(on(cut, ov), y1), W(on(1 - cut, ov), y1), W(i4[d], yt), W(i4[e], yt), [U(cut), v1], [U(1 - cut), v1], [k1 / T, run], [k0 / T, run], col); for (const [t0, t1] of fr) rg.quad(W(on(t0, 0), ye), W(on(t1, 0), ye), W(on(Math.min(t1, 1 - cut), ov), y1), W(on(Math.max(t0, cut), ov), y1), [U(t0), 0], [U(t1), 0], [U(Math.min(t1, 1 - cut)), v1], [U(Math.max(t0, cut)), v1], col); return; }
      rg.quad(W(o[a], ye), W(o[c], ye), W(i4[d], yt), W(i4[e], yt), [l0 / T, 0], [l1 / T, 0], [k1 / T, run], [k0 / T, run], col); };
    side(0, 1, 1, 0, -HU, HU, -iu, iu); side(2, 3, 3, 2, -HU, HU, -iu, iu);
    if (m.k === 2) { side(1, 2, 2, 1, -HV, HV, -iv, iv); side(3, 0, 0, 3, -HV, HV, -iv, iv); }
    if (iv > 0.05 && iu > 0.05 && (m.k === 2 || m.cap)) roofs.flat.quad(...i4.map((p) => W(p, yt)), ...i4.map((p) => [p[0] / 4, p[1] / 4]), [0.55, 0.55, 0.56]);
    else if (Math.max(iu, iv) > 0.2) { const al = iu >= iv; bar(trim, i4[0], al ? i4[1] : i4[3], al ? [m.u[1], -m.u[0]] : [-m.u[0], -m.u[1]], -0.14, 0.14, yt - 0.04, yt + 0.1, house ? [0.25, 0.24, 0.23] : [0.3, 0.32, 0.34], false); } // ridge
    // fascia, gutter and soffit
    const fc = b.fascia || (campus ? LIME_D : FASCIA), edges = m.k === 2 ? [[0, 1], [1, 2], [2, 3], [3, 0]] : [[0, 1], [2, 3]];
    for (const [a, c] of edges) {
      const p = o[a], q = o[c], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [(q[1] - p[1]) / L, -(q[0] - p[0]) / L];
      if (campus && !free(p, q)?.length && buried(m, [(p[0] + q[0]) / 2 - n[0] * (ov + 0.2), (p[1] + q[1]) / 2 - n[1] * (ov + 0.2)])) continue; // this eave runs inside a taller wing
      // half-round gutter, and leaders down the wall every couple of bays where this eave stands over an outside wall
      if (campus && kind !== 7 && L > 5 && !b.logs) { const k = Math.max(2, Math.round(L / 14) + 1); for (let i = 0; i < k; i++) { const tx = (q[0] - p[0]) / L, ty = (q[1] - p[1]) / L; let s0 = 0.75 + (L - 1.5) * i / (k - 1);
        for (let g = cell0; g < gbs.cells.length; g++) { const c = gbs.cells[g], a = (c.cx - p[0]) * tx + (-c.cz - p[1]) * ty, o = (c.cx - p[0]) * n[0] + (-c.cz - p[1]) * n[1], w = c.sx * bw / 2; if (Math.abs(o) < 1.2 && Math.abs(a - s0) < w) { s0 = a + (s0 < a ? -w : w); break; } } // on the pier between two bays
        if (s0 < 0.2 || s0 > L - 0.2) continue; const X0 = [p[0] + tx * s0, p[1] + ty * s0]; if (b.pipes?.(X0) || buried(m, [X0[0] - n[0] * (ov + 0.2), X0[1] - n[1] * (ov + 0.2)])) continue; const iw = [X0[0] - n[0] * (ov - 0.02), X0[1] - n[1] * (ov - 0.02)], out0 = [iw[0] + n[0] * 0.5, iw[1] + n[1] * 0.5]; if (M.some((o2) => o2 !== m && o2.e > 1 && Math.abs((out0[0] - o2.x) * o2.u[0] + (out0[1] - o2.y) * o2.u[1]) < o2.hu && Math.abs((out0[0] - o2.x) * o2.v[0] + (out0[1] - o2.y) * o2.v[1]) < o2.hv)) continue;
        const head = OPENINGS.length ? doorHoles(iw, [tx, ty], n, 0, null, 0.2).find((h) => h[0] < 0.2 && h[2] > -0.2 && h[1] < 2) : null, ft = head ? head[3] : TER.t && !b.gq ? Math.max(-1.4, TER.h(iw[0] + n[0] * 0.3, iw[1] + n[1] * 0.3) - baseOf(b)) : 0; /* over a door that opens the leader ends behind its lintel */ if (ye - ft < 1.6) continue; const dk = b.pale || [0.16, 0.13, 0.1], at = (o, y) => W([iw[0] + n[0] * o, iw[1] + n[1] * o], y), side = (w) => [[iw[0] - tx * w, iw[1] - ty * w], [iw[0] + tx * w, iw[1] + ty * w]], c0 = 0.115;
        if (slim) { // one round pipe with its hopper and the two lowest sockets
          bar(trim, ...side(0.13), n, 0.0, 0.23, ye - 0.52, ye - 0.40, dk); pipe(trim, [at(ov + 0.05, ye - 0.07), at(ov + 0.05, ye - 0.16), at(c0, ye - 0.40)], 0.04, 5, dk); pipe(trim, [at(c0, ye - 0.52), at(c0, ft + 0.27), at(c0 + 0.12, ft + 0.13)], 0.05, 6, dk);
          for (let y = head ? 4.8 : 2.2; y < Math.min(5, ye - 1); y += 2.6) pipe(fine, [at(c0, y - 0.045), at(c0, y + 0.045)], 0.062, 6, dk); continue; }
        if (fine !== trim) bar(trim, ...side(0.028), n, c0 - 0.028, c0 + 0.028, ft + 0.2, ye - 0.5, dk, false);
        pipe(fine, [at(ov + 0.05, ye - 0.07), at(ov + 0.05, ye - 0.16), at(c0, ye - 0.36), at(c0, ye - 0.46)], 0.04, 6, dk);                          // swan neck out of the gutter into the hopper head
        bar(trim, ...side(0.13), n, 0.0, 0.23, ye - 0.52, ye - 0.40, dk); bar(fine, ...side(0.09), n, 0.03, 0.19, ye - 0.62, ye - 0.52, dk);
        pipe(fine, [at(c0, ye - 0.6), at(c0, ft + 0.30), at(c0 + 0.03, ft + 0.20), at(c0 + 0.12, ft + 0.13)], 0.05, 6, dk); if (!head && gbs.soft?.(iw[0] + n[0] * 0.55, iw[1] + n[1] * 0.55)) splash(fine, iw, n, [tx, ty], ft);                                       // down the wall, and a shoe to throw the water clear
        for (let y = head ? 4.8 : 2.2; y < ye - 1; y += 2.6) { pipe(fine, [at(c0, y - 0.045), at(c0, y + 0.045)], 0.062, 6, dk); bar(fine, ...side(0.10), n, 0, c0 - 0.03, y - 0.02, y + 0.02, dk); } } }   // sockets, with the ears that hold them
      for (const [t0, t1] of (campus && free(p, q)) || [[0, 1]]) { const P0 = [p[0] + (q[0] - p[0]) * t0, p[1] + (q[1] - p[1]) * t0], Q0 = [p[0] + (q[0] - p[0]) * t1, p[1] + (q[1] - p[1]) * t1]; bar(trim, P0, Q0, n, -ov, 0.0, ye - 0.22, ye - 0.01, fc); if (!small) { if (house) bar(trim, P0, Q0, n, 0, 0.1, ye - 0.14, ye + 0.01, FASCIA); else gutter(fine, P0, Q0, n, ye + 0.0, 0.075, b.fascia ? b.fascia : HALLS[b.id]?.gutter === 'copper' ? COPPER : [0.2, 0.21, 0.22], trim, b.lean ? 4.5 : 1.9); } }
    }
    if (m.k === 1 && house) for (const e of [-1, 1]) {                               // barge boards + the underside of the verge
      const a = P(e * HU, -HV), c = P(e * HU, 0), d = P(e * HU, HV), n = [m.u[0] * e, m.u[1] * e];
      rake(trim, a, ye - 0.2, c, yt - 0.2, n, 0.06, 0.19, FASCIA); rake(trim, d, ye - 0.2, c, yt - 0.2, n, 0.06, 0.19, FASCIA);
    }
  }
  signature(b, gbs, tint); const paint = HALLS[b.id]?.frame; if (paint && gbs.cells) for (let i = cell0; i < gbs.cells.length; i++) gbs.cells[i].f = paint;
}

// Entrances where the survey or a footpath puts one. Steps, surround and leaves; modern blocks get glazed doors.
export function buildDoors(doors, byId, gbs, base, ground) {
  const { trim, wood, glass } = gbs, U = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (const [x, y, nx, ny, main, id] of doors) {
    const b = byId.get(id); if (!b?.m || b.k === 1) continue;
    const n = [nx, ny], t = [-ny, nx], y0 = Math.max(base(b), ground(x + nx, y + ny) - 0.1), kind = facadeOf(b), modern = b.k !== 0 || kind === 7;
    const w = modern ? 1.5 : main === 2 ? 1.35 : 1.05, h = modern ? 2.6 : 2.35, P = (s, o = 0) => [x + t[0] * s + nx * o, y + t[1] * s + ny * o];
    const B = (g, s0, s1, o0, o1, a, c, col, bot = true) => bar(g, P(s1), P(s0), n, o0, o1, y0 + a, y0 + c, col, bot);
    const drop = Math.max(0, y0 + 0.16 - ground(x + nx * 1.6, y + ny * 1.6)), steps = Math.min(8, Math.max(1, Math.round(drop / 0.16)));
    for (let i = 0; i < steps; i++) B(trim, w + 0.7, -w - 0.7, -0.1, 1.5 + i * 0.34, -0.9 - i * 0.16, 0.14 - i * 0.16, LIME_D);
    if (modern) {
      const F = [0.13, 0.13, 0.14];
      B(trim, w + 0.35, w, 0, 0.32, 0.1, h + 0.5, LIME); B(trim, -w, -w - 0.35, 0, 0.32, 0.1, h + 0.5, LIME); B(trim, w + 0.35, -w - 0.35, 0, 0.36, h + 0.45, h + 0.95, LIME);
      glass.quad(W(P(-w, 0.06), y0 + 0.14), W(P(w, 0.06), y0 + 0.14), W(P(w, 0.06), y0 + h + 0.45), W(P(-w, 0.06), y0 + h + 0.45), ...U, [1, 1, 1]);
      for (const s of [-w, -w / 2 - 0.02, 0, w / 2 + 0.02, w]) B(trim, s + 0.045, s - 0.045, 0.02, 0.13, 0.14, h + 0.45, F);
      B(trim, w, -w, 0.02, 0.13, h - 0.25, h - 0.15, F); B(trim, w, -w, 0.02, 0.13, 0.14, 0.3, F);
      for (const s of [-0.12, 0.12]) B(trim, s + 0.02, s - 0.02, 0.14, 0.2, 1.0, 1.5, [0.6, 0.6, 0.6]);
      B(trim, w + 0.5, -w - 0.5, 0, 1.5, h + 0.62, h + 0.8, F);                       // canopy
    } else {
      // stone surround with a four-centred arch, oak leaves, iron lantern each side
      const S = w + 0.38; B(trim, S, w, 0, 0.3, 0.1, h, LIME); B(trim, -w, -S, 0, 0.3, 0.1, h, LIME);
      const arc = (r, rise, i) => { const a = i / 12 * Math.PI; return [Math.cos(a) * r, h + Math.pow(Math.sin(a), 0.72) * rise]; };
      for (let i = 0; i < 12; i++) {
        const [s0, a0] = arc(w, 0.72, i), [s1, a1] = arc(w, 0.72, i + 1), [q0, c0] = arc(S, 1.12, i), [q1, c1] = arc(S, 1.12, i + 1), q = (s, a, o) => W(P(s, o), y0 + a);
        trim.quad(q(s0, a0, 0.3), q(q0, c0, 0.3), q(q1, c1, 0.3), q(s1, a1, 0.3), ...U, LIME); trim.quad(q(q0, c0, 0.3), q(q0, c0, 0), q(q1, c1, 0), q(q1, c1, 0.3), ...U, LIME);
        trim.quad(q(s0, a0, 0.05), q(s0, a0, 0.3), q(s1, a1, 0.3), q(s1, a1, 0.05), ...U, LIME_D);
        wood.tri(q(0, h, 0.05), q(s0, a0, 0.05), q(s1, a1, 0.05), [0, 0], [0.4, 0], [0.4, 0.3], [0.8, 0.8, 0.8]);
      }
      for (const [a, c] of [[w, 0.015], [-0.015, -w]]) {
        const l = Math.abs(a - c); wood.quad(W(P(c, 0.06), y0 + 0.14), W(P(a, 0.06), y0 + 0.14), W(P(a, 0.06), y0 + h), W(P(c, 0.06), y0 + h), [0, 0], [l, 0], [l, h], [0, h], [1, 1, 1]);
        for (const f of [0.35, 1.15, 1.95]) B(trim, a - 0.05, a - l * 0.7, 0.06, 0.085, f, f + 0.07, [0.07, 0.07, 0.07]);
      }
      if (main === 2 || b.a > 900) for (const s of [S + 0.45, -S - 0.45]) { B(trim, s + 0.1, s - 0.1, 0.08, 0.3, 2.0, 2.45, [0.08, 0.08, 0.08]); B(glass, s + 0.07, s - 0.07, 0.3, 0.31, 2.05, 2.4, [6, 4.6, 2.6]); }
    }
  }
}
