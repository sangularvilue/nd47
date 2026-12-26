// What one sees beyond the campus: the shops and flats of Eddy Street, the houses south of Angela Boulevard and east of campus, the city's streets and trees.
// Places, outlines: OpenStreetMap. Heights: lidar of 2017; roof colours: NAIP 2022 (beyond.data.js). Brick, shop windows, pent roofs and small dark balconies of Eddy Street after the page
// tour.nd.edu/locations/eddy-street-commons; how many and where, the walls' colours of the houses, doors, roof shapes and every height the lidar does not have are assumed. No names, no signs.
import * as THREE from 'three';
import { GeoBuilder, W, capPoly, inset, inPoly, mulberry, hash1 } from '../geo.js';
import { TER } from '../terrain.js';
import { patch } from '../materials.js';
import { CELL } from '../windows.js';
import { Face, LIME } from './eastparts.js';
import { MASTS } from './lots.js';
import { SMALL, TREES, BIG, ROADS, STREETS } from './beyond.data.js';

const RED = [0.62, 0.36, 0.29], BRICK = [0.5, 0.36, 0.29], SAND = [0.88, 0.62, 0.48], BLACK = [0.02, 0.02, 0.022], GLASS = [0.5, 0.5, 0.5], SIDING = [[0.74, 0.73, 0.69], [0.6, 0.62, 0.64], [0.44, 0.5, 0.57], [0.7, 0.63, 0.48], [0.5, 0.54, 0.46], [0.62, 0.57, 0.48], [0.4, 0.22, 0.17], [0.68, 0.68, 0.7]];
const bytes = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new DataView(a.buffer); };
// blocks drawn with real brick and windows, [walls: 2 red brick, 0 buff], height if the lidar has none
const SHOPS = { 205554774: 17.6, 205554776: 17, 3182437: 17, 461446201: 14.7, 236500141: 15.2, 987184808: 17, 713728334: 14, 713728335: 14 }, GARAGE = 987184806, SCHOOL = 3182438;
const lin = (v) => ((v / 255) ** 2.2) * 0.8, rgb = (q) => (q ? [lin((q >> 11) * 8.2), lin((q >> 5 & 63) * 4.05), lin((q & 31) * 8.2)] : null), hex = (s) => (s ? [0, 2, 4].map((i) => lin(parseInt(s.slice(i, i + 2), 16))) : null);
const pairs = (l) => { const o = []; for (let i = 0; i < l.length; i += 2) o.push([l[i], l[i + 1]]); return o; };

// the ground as world.js carries it on beyond the survey
let BOX = null; const within = ([x, y]) => x > BOX[0] && y > BOX[1] && x < BOX[2] && y < BOX[3];
const grade = (x, y) => { const [a, b, c, d] = BOX, dx = Math.max(a - x, x - c, 0), dy = Math.max(b - y, y - d, 0), f = Math.min(1, Math.max(0, (Math.hypot(dx, dy) - 900) / 3100)); return TER.h(Math.min(c - 6, Math.max(a + 6, x)), Math.min(d - 6, Math.max(b + 6, y))) * (1 - f) + 3 * f; };
let small = null; function houses() { if (small) return small; const v = bytes(SMALL); small = []; for (let i = 0; i + 9 < v.byteLength; i += 10) small.push({ x: v.getInt16(i, true) / 10, y: v.getInt16(i + 2, true) / 10, u: v.getUint8(i + 4) / 4, v: v.getUint8(i + 5) / 4, a: v.getUint8(i + 6) / 256 * Math.PI, h: v.getUint8(i + 7) / 10, q: v.getUint16(i + 8, true) }); return small; }

// a house under its ridge. o: how much is drawn. gb: builder(s); uv of walls in bays and floors, -9 on roofs
function house(k, wall, roof, floorH, bay, full, tint, board) {
  const c = Math.cos(k.a), s = Math.sin(k.a), g = Math.min(grade(k.x, k.y), grade(k.x + c * k.u, k.y + s * k.u), grade(k.x - c * k.u, k.y - s * k.u)), A = k.u * k.v * 4, r0 = hash1(k.x * 1.7 + k.y * 3.1), garage = A < 62, flat = k.v > 11;
  const top = (k.h && Math.min(k.h, A < 70 ? 5 : A < 260 ? 9.8 : 16)) || (garage ? 4 : A > 330 ? 9 : r0 < 0.45 ? 5.6 : 7.8), rise = flat ? 0 : Math.min(k.v * 0.72, top * 0.45, 4.2), e = Math.max(2.2, top - rise), P = (u, v, z) => W([k.x + u * c - v * s, k.y + u * s + v * c], g + z), n = [[-k.u, -k.v], [k.u, -k.v], [k.u, k.v], [-k.u, k.v]];
  n.forEach((p, i) => { const q = n[(i + 1) % 4], L = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / bay)), w = garage ? -9 : 0, z = -1.2, M = 2 * (i % 2 ? k.v : k.u) / 2.4; if (board && garage) board.quad(P(...p, z), P(...q, z), P(...q, e), P(...p, e), [0, 0], [M, 0], [M, (e - z) / 2.4], [0, (e - z) / 2.4], tint); else wall.quad(P(...p, z), P(...q, z), P(...q, e), P(...p, e), [w, z / floorH], [w ? w : L, z / floorH], [w ? w : L, e / floorH], [w, e / floorH], tint);
    if (board && i % 2 && !flat) board.tri(P(...p, e), P(...q, e), P(p[0], 0, e + rise), [0, 0], [M, 0], [M / 2, rise / 2.4], tint); else if (i % 2 && !flat) wall.tri(P(...p, e), P(...q, e), P(p[0], 0, e + rise), [w, -9], [w, -9], [w, -9], tint); });
  const o = full ? 0.45 : 0.3, y = e - o * rise / k.v, U = k.u + o * 0.7, V = k.v + o, S = 4, L = Math.hypot(V, rise) / S, col = rgb(k.q) || [[0.1, 0.095, 0.09], [0.14, 0.12, 0.1], [0.08, 0.08, 0.085]][Math.floor(r0 * 3)], R = (full && r0 > 0.7 && !garage && k.u > k.v * 1.15) ? Math.max(0.3, k.u - k.v) : U, uv = full ? [[0, 0], [2 * U / S, 0], [(U + R) / S, L], [(U - R) / S, L]] : [[-9, -9], [-9, -9], [-9, -9], [-9, -9]], rc = full ? col.map((x) => Math.min(1.4, x * 5)) : col;
  if (flat) { roof.quad(P(-k.u, -k.v, e), P(k.u, -k.v, e), P(k.u, k.v, e), P(-k.u, k.v, e), ...uv, rc); return g; }
  roof.quad(P(-U, -V, y), P(U, -V, y), P(R, 0, e + rise), P(-R, 0, e + rise), ...uv, rc); roof.quad(P(U, V, y), P(-U, V, y), P(-R, 0, e + rise), P(R, 0, e + rise), ...uv, rc);
  if (R < U) for (const t of [1, -1]) roof.tri(P(t * U, -t * V, y), P(t * U, t * V, y), P(t * R, 0, e + rise), [0, 0], [2 * V / S, 0], [V / S, L], rc);
  return g;
}
// walls and roof of a larger block; uv as above
function block(o, holes, g, h, wall, roof, floorH, bay, tint, rc, far) {
  const up = h + (far ? 0 : 0.9); for (const r of [o, ...holes]) { const cw = r !== o; let u = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length], [a, b] = cw ? [q, p] : [p, q], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / bay)), z = -1.5; wall.quad(W(a, g + z), W(b, g + z), W(b, g + up), W(a, g + up), [u, z / floorH], [u + n, z / floorH], [u + n, up / floorH], [u, up / floorH], tint); u += n; }); }
  if (far) { const m = roof.uv.length; capPoly(roof, o, holes, g + h, 4, rc); for (let i = m; i < roof.uv.length; i++) roof.uv[i] = -9; } else capPoly(roof, o, holes, g + h, 4, rc);
}

// a stretch of wall with w windows by n floors of facade k, and their real windows for the eye that comes near
function bayed(gbs, k, F, s0, s1, e, y0, y1, w, n, tint) {
  const wl = gbs.walls[k], B = (s1 - s0) / w, H = (y1 - y0) / n, c = F.xy(s0, e), dx = F.d[0], dz = -F.d[1], [bw, fh] = CELL[k]; wl.frame([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  wl.quad(F.P(s0, e, y0), F.P(s1, e, y0), F.P(s1, e, y1), F.P(s0, e, y1), [0, 0], [w, 0], [w, n], [0, n], tint); wl.frame([c[0], y0, -c[1], B, dx, dz, 0, H, y0, y1]);
  if (gbs.cells) for (let u = 0; u < w; u++) for (let v = 0; v < n; v++) { const x = F.xy(s0 + u * B, e), m = F.xy(s0 + (u + 0.5) * B, e); gbs.cells.push({ k, x: x[0], y: y0 + v * H, z: -x[1], dx, dz, sx: B / bw, sy: H / fh, cx: m[0], cy: y0 + (v + 0.5) * H, cz: -m[1] }); }
}
// four floors of brick over a shop floor, the long fronts broken into houses of some 24 m in two bricks (lengths and turns assumed)
function shops(gbs, o, holes, g, h, id, base = 4.4) {
  const n = Math.max(1, Math.round((h - base) / (base > 1 ? 4.1 : 3.5))); capPoly(gbs.roofs.flat, o, holes, g + h, 4, [0.85, 0.85, 0.84]);
  for (const r of [o, ...holes]) r.forEach((p, i) => { const q = r[(i + 1) % r.length], [a, b] = r === o ? [p, q] : [q, p], F = new Face(a, b), L = F.L, m = Math.max(1, Math.round(L / 24)); for (let k = 0; k < m; k++) { const s0 = L * k / m, s1 = L * (k + 1) / m, e = (k % 2 ? 0.35 : 0) * (r === o ? 1 : 0), t = hash1(id * 0.37 + i * 5.1 + k * 2.3), tint = t < 0.45 ? RED : t < 0.8 ? BRICK : SAND, w = Math.max(1, Math.round((s1 - s0) / 3.4)), up = h + (k % 2 ? 1.3 : 0.9);
    bayed(gbs, 11, F, s0, s1, e, g + base, g + h, w, n, tint);
    for (const [y0, y1] of [[-1.4, base], [h, up]]) F.flat(gbs.plain, s0, s1, g + y0, g + y1, e, tint, true); F.box(gbs.trim, s0, s1, e - 0.3, e + 0.1, g + up, g + up + 0.16, LIME); if (e) for (const s of [s0, s1]) { const c = [F.P(s, 0, g - 1.4), F.P(s, e, g - 1.4), F.P(s, e, g + up), F.P(s, 0, g + up)]; if (s === s1) c.reverse(); gbs.plain.quad(...c, [0, 0], [0.2, 0], [0.2, up / 1.6], [0, up / 1.6], tint); } } });
}

// Angela Boulevard's and Eddy Street's fronts at the ground: glass between brick piers, a pale band over it, pent roofs, balconies above
function front(gbs, o, g, h) {
  o.forEach((p, i) => { const q = o[(i + 1) % o.length], F = new Face(p, q), L = F.L, m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (L < 5) return; const T = gbs.trim, D = gbs.detail;
    if (!(Math.abs(m[0] - 306) < 20 || m[1] > -1150)) return; const n = Math.max(1, Math.round(L / 4.2)), w = L / n; F.box(T, 0, L, 0, 0.47, g + 4.05, g + 4.4, LIME); F.box(T, 0, L, 0, 0.43, g - 1.2, g + 0.45, LIME);
    for (let k = 0; k < n; k++) { const a = k * w + 0.45, b = (k + 1) * w - 0.45, r = hash1(p[0] * 1.3 + p[1] + k * 7.7); F.flat(T, a - 0.08, b + 0.08, g + 0.45, g + 4.05, 0.37, BLACK); F.flat(gbs.glass, a, b, g + 0.6, g + 3.95, 0.4, GLASS); F.flat(D, a, b, g + 3.0, g + 3.1, 0.42, BLACK); F.flat(D, (a + b) / 2 - 0.04, (a + b) / 2 + 0.04, g + 0.5, g + 3.95, 0.42, BLACK);
      if (Math.floor(k / 3) % 2 === 0) F.box(T, a - 0.3, b + 0.3, 0.37, 1.5, g + 3.0, g + 3.12, BLACK); if (k % 4 === 1 && h > 13) for (const z of [4.4 + (h - 4.4) / Math.max(3, Math.round((h - 4.4) / 4.1)), 4.4 + 2 * (h - 4.4) / Math.max(3, Math.round((h - 4.4) / 4.1))]) if (z + 2 < h && r > 0.2) { F.box(T, a + 0.5, b - 0.5, 0, 1.0, g + z, g + z + 0.08, BLACK); for (const e of [0.45, 1.0]) F.box(D, a + 0.5, b - 0.5, 0.96, 1.0, g + z + e, g + z + e + 0.05, BLACK); for (let s = a + 0.5; s <= b - 0.49; s += (b - a - 1) / 8) F.flat(D, s - 0.02, s + 0.02, g + z, g + z + 1, 0.98, BLACK); } } });
}

// before anything is laid: the city's streets inside the square, pavements before Eddy Street's shops
export function prepareBeyond(data, lay) {
  if (!data.bounds) return; for (const [t, n, w, ...l] of STREETS) data.roads.push({ t, f: 0, w, p: pairs(l), n, br: 0 });
  for (const [a, b, c, d] of [[246, -1137.6, 298.6, -1128.6], [313.2, -1137.6, 498, -1128.6], [292, -1297, 298.6, -1137.6], [313.2, -1297, 320, -1137.6]]) lay([[a, b], [c, b], [c, d], [a, d]], 0xaaa394, [], { len: 6 });
  // no tree on these streets, in these houses or round a mast
  BOX = data.bounds; const S = STREETS.flatMap(([, , w, ...l]) => { const p = pairs(l); return p.slice(1).map((b, i) => [p[i], b, w / 2 - 0.2]); }), inside = houses().filter((k) => within([k.x, k.y])), blocks = BIG.map((b) => pairs(b[3])).filter((o) => o.some(within));
  data.trees = data.trees.filter(([x, y]) => (x > -880 && x < 1060 && y > -1100 && y < 640 && !MASTS.some((m) => Math.hypot(m[0] - x, m[1] - y) < 1.2)) || !(MASTS.some((m) => Math.hypot(m[0] - x, m[1] - y) < 1.2) || blocks.some((o) => inPoly([x, y], o)) || inside.some((k) => { const c = Math.cos(k.a), s = Math.sin(k.a), u = x - k.x, v = y - k.y; return Math.abs(u * c + v * s) < k.u + 0.7 && Math.abs(v * c - u * s) < k.v + 0.7; })
    || S.some(([a, b, w]) => { const u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v || 1))); return Math.hypot(x - a[0] - u * t, y - a[1] - v * t) < w; })));
  // islands of the lots by the stadium: low planting between the trees, as the aerial shows it; the kinds are assumed
  for (const a of data.areas) if (a.t === 'parking') for (const h of a.hl || []) { const X = h.map((p) => p[0]), Y = h.map((p) => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), L = x1 - x0; if (x0 < 300 || y1 > -650 || L < 7 || L > 16 || y1 - y0 > 6) continue; for (let i = 1; i < 7; i++) { const x = x0 + L * i / 7, y = (y0 + y1) / 2 + (hash1(x * 3 + y0) - 0.5) * 0.9; if (data.trees.some((t) => Math.hypot(t[0] - x, t[1] - y) < 0.9) || MASTS.some((m) => Math.hypot(m[0] - x, m[1] - y) < 0.8)) continue; const r = hash1(x + y0 * 2); data.plants.push([r < 0.5 ? 'grass' : r < 0.8 ? 'sedum' : 'low', x, y, r * 6.28, 0.7 + r * 0.3, 1, -1, r]); } }
}

export function beyondParts(gbs, data, out) { // what stands inside the surveyed square: textured as the other houses are
  BOX = data.bounds; const mine = data.buildings.map((b) => b.o), W1 = gbs.walls[1], n0 = W1.count;
  for (const k of houses()) { if (!within([k.x, k.y])) continue; const r = hash1(k.x * 3.3 + k.y), tint = SIDING[Math.floor(r * SIDING.length)].map((v) => Math.min(1, v * 1.35)); house(k, W1, gbs.roofs.shingle, 3, 3.6, true, tint, gbs.siding); const c = Math.cos(k.a), s = Math.sin(k.a); out.colliders.push({ o: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [k.x + i * k.u * c - j * k.v * s, k.y + i * k.u * s + j * k.v * c]), n: '' }); }
  for (const [id, h0, col, line, holes = []] of BIG) { const o = pairs(line), H = holes.map(pairs), near = SHOPS[id] || id === GARAGE || id === SCHOOL; if (!near && !o.some(within) || mine.some((m) => inPoly(o[0], m))) continue; const g = Math.min(...o.map(([x, y]) => grade(x, y))), rc = hex(col)?.map((v) => Math.min(1, v * 1.6 + 0.12)) || [0.6, 0.6, 0.6]; out.colliders.push({ o, n: '' });
    if (id === GARAGE) { const h = h0 || 13.9; capPoly(gbs.roofs.flat, o, [], g + h, 4, [0.6, 0.58, 0.54]); o.forEach((p, i) => { const F = new Face(p, o[(i + 1) % o.length]); F.flat(gbs.siding, 0, F.L, g - 1, g + h, -0.6, [0.05, 0.05, 0.05]); for (let z = 0; z < h + 0.5; z += 3.3) F.box(gbs.trim, 0, F.L, -0.6, 0, g + z, g + Math.min(h + 1, z + 1.1), [0.42, 0.4, 0.36]); for (let s = 0; s <= F.L; s += 9) F.box(gbs.trim, Math.max(0, s - 0.3), Math.min(F.L, s + 0.3), -0.55, 0.03, g - 1, g + h, [0.38, 0.36, 0.32]); }); continue; } // decks of concrete, open between; assumed
    if (SHOPS[id]) { const h = h0 && h0 > 5 ? Math.min(h0, SHOPS[id] + 1) : SHOPS[id]; shops(gbs, o, H, g, h, id); front(gbs, o, g, h); continue; }
    const h = h0 || 7, pitch = !H.length && h > 5 && col && parseInt(col.slice(0, 2), 16) < 150 ? inset(o, 4.5) : null; if (id === SCHOOL) { const r = inset(o, 5.5) || inset(o, 3.5); for (const a of [o, ...H]) a.forEach((p, i) => { const q = a[(i + 1) % a.length], F = a === o ? new Face(p, q) : new Face(q, p), T = [1, 0.98, 0.94], w = Math.floor(F.L / 3.2); if (w) bayed(gbs, 0, F, 0, F.L, 0, g + 0.4, g + h - 3, w, Math.max(1, Math.round((h - 3.4) / 4)), T); else F.flat(gbs.plain, 0, F.L, g + 0.4, g + h - 3, 0, T, true); F.box(gbs.trim, 0, F.L, 0, 0.08, g - 1.2, g + 0.4, LIME); }); if (r) roofOn(gbs.roofs.slate, o, r, g + h - 2.6, g + h + 1.2, [1, 1, 1]); continue; }
    if (!pitch) { shops(gbs, o, H, g, h, id, 0.5); continue; } block(o, H, g, h - 2.6, gbs.walls[1], gbs.roofs.flat, 3, 3.6, SIDING[id % SIDING.length].map((v) => v * 1.3), rc); if (pitch) roofOn(gbs.roofs.shingle, o, pitch, g + h - 1.7, g + h, rc.map((v) => v * 1.5)); }
  out.beyondNear = (W1.count - n0) / 3;
}
const roofOn = (gb, o, p, y0, y1, col, u = 0) => { o.forEach((a, i) => { const j = (i + 1) % o.length, L = Math.hypot(o[j][0] - a[0], o[j][1] - a[1]) / 4; gb.quad(W(a, y0), W(o[j], y0), W(p[j], y1), W(p[i], y1), ...(u ? [[u, u], [u, u], [u, u], [u, u]] : [[0, 0], [L, 0], [L, 1.3], [0, 1.3]]), col); }); const m = gb.uv.length; capPoly(gb, p, [], y1, 4, col); if (u) for (let i = m; i < gb.uv.length; i++) gb.uv[i] = u; };

// Far models in square tiles: one mesh each for walls, roofs and streets, shown when near, or when the eye is high enough to look over the trees.
export function beyondGround(scene, out, { lite }) {
  if (!BOX) return; const S = 420, tiles = new Map(), at = (x, y) => { const k = Math.floor(x / S) + ',' + Math.floor(y / S); let t = tiles.get(k); if (!t) tiles.set(k, t = { a: new GeoBuilder(), b: new GeoBuilder() }); return t; }, N = [-9, -9];
  for (const k of houses()) if (!within([k.x, k.y])) { const t = at(k.x, k.y); house(k, t.a, t.a, 3, 3.6, false, SIDING[Math.floor(hash1(k.x * 3.3 + k.y) * SIDING.length)].map((v) => v * 0.8)); }
  for (const [id, h0, col, line, holes = []] of BIG) { const o = pairs(line); if (SHOPS[id] || id === GARAGE || id === SCHOOL || o.some(within)) continue; const H = holes.map(pairs), t = at(...o[0]), g = Math.min(...o.map(([x, y]) => grade(x, y))), h = h0 || 7, rc = hex(col) || [0.3, 0.3, 0.3], pitch = !H.length && h > 5 && col && parseInt(col.slice(0, 2), 16) < 150 ? inset(o, 4.5) : null, tint = h > 12 ? [0.3, 0.2, 0.16] : [[0.34, 0.24, 0.19], [0.42, 0.39, 0.34], [0.5, 0.47, 0.41]][Math.floor(hash1(o[0][0]) * 3)];
    block(o, H, g, pitch ? h - 2.6 : h, t.a, t.a, 3.4, 3.4, tint, rc, true); if (pitch) roofOn(t.a, o, pitch, g + h - 2.6, g + h, rc, -9); }
  for (const [w, ...l] of ROADS) { const p = pairs(l), c = w > 9 ? [0.105, 0.103, 0.1] : [0.13, 0.127, 0.12]; for (let i = 0; i + 1 < p.length; i++) { const [a, b] = [p[i], p[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.ceil(L / 45), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    for (let j = 0; j < n; j++) { const q = (f, s, k) => { const x = a[0] + (b[0] - a[0]) * f + nx * s, y = a[1] + (b[1] - a[1]) * f + ny * s; return W([x, y], grade(x, y) + k); }, f = j / n, e = (j + 1) / n, t = at(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); t.b.quad(q(f, -w / 2, 0.16), q(e, -w / 2, 0.16), q(e, w / 2, 0.16), q(f, w / 2, 0.16), N, N, N, N, c); if (w >= 14) for (const s of [-0.18, 0.12]) t.b.quad(q(f, s, 0.2), q(e, s, 0.2), q(e, s + 0.12, 0.2), q(f, s + 0.12, 0.2), N, N, N, N, [0.5, 0.36, 0.06]); } } }
  const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), 'beyond', (sh) => { // windows by arithmetic, gone into the mean before they flicker
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vBay;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vBay = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vBay;').replace('#include <color_fragment>', `#include <color_fragment>
      if (vBay.x > -0.5 && vBay.y > 0.0) { vec2 f = fract(vBay), w = fwidth(vBay) + 1e-4, k = smoothstep(vec2(0.3, 0.28) - w, vec2(0.3, 0.28) + w, f) * smoothstep(vec2(0.7, 0.8) + w, vec2(0.7, 0.8) - w, f), r = smoothstep(vec2(0.24, 0.22) - w, vec2(0.24, 0.22) + w, f) * smoothstep(vec2(0.76, 0.86) + w, vec2(0.76, 0.86) - w, f); float b = smoothstep(0.35, 0.9, max(w.x, w.y)), pane = mix(k.x * k.y, 0.21, b), trim = mix(r.x * r.y, 0.33, b) - pane;
        diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(0.62, 0.61, 0.57), clamp(trim, 0.0, 1.0)), vec3(0.035, 0.042, 0.05), pane); }`); });
  out.beyondTris = 0; for (const t of tiles.values()) for (const k of ['a', 'b']) { if (!t[k].count) continue; const g = t[k].build(); g.computeBoundingSphere(); const l = new THREE.LOD(), m = new THREE.Mesh(g, mat), { center: c, radius: r } = g.boundingSphere; out.beyondTris += t[k].count / 3; m.receiveShadow = true; m.castShadow = k === 'a'; l.position.copy(c); m.position.copy(c).negate(); l.addLevel(m, 0);
    l.update = (cam) => { const e = cam.matrixWorld.elements, d = Math.hypot(e[12] - c.x, e[14] - c.z) - r, up = Math.max(0, e[13] - 12); m.visible = d < (lite ? 220 : 420) + up * (lite ? 14 : 30); }; scene.add(l); }
}

// Trees out there: where the lidar has them as far as it reaches, by chance beyond (world.js outskirts), but in no house and on no street
export function farTrees(bounds, n, chance) {
  BOX = bounds; const v = bytes(TREES), all = v.byteLength / 5 | 0, m = Math.min(all, Math.round(n * 0.62)), out = [], step = all / m; let reach = 0;
  for (let i = 0; i < m; i++) { const k = Math.floor(i * step) * 5, x = v.getInt16(k, true) / 10, y = v.getInt16(k + 2, true) / 10, h = v.getUint8(k + 4) / 8; reach = Math.max(reach, bounds[0] - x, x - bounds[2], bounds[1] - y, y - bounds[3]); out.push([x, y, Math.min(1.7, Math.max(0.35, h / 16)), hash1(x * 1.9 + y) < 0.1 ? 1 : 0]); }
  const cell = new Set(), mark = (x, y, r) => { for (let i = Math.floor((x - r) / 6); i <= (x + r) / 6; i++) for (let j = Math.floor((y - r) / 6); j <= (y + r) / 6; j++) cell.add(i * 20011 + j); };
  for (const k of houses()) mark(k.x, k.y, Math.max(k.u, k.v) + 1); for (const b of BIG) { const o = pairs(b[3]); for (let i = 0; i < o.length; i++) { const q = o[(i + 1) % o.length]; for (let f = 0; f < 1; f += 0.2) mark(o[i][0] + (q[0] - o[i][0]) * f, o[i][1] + (q[1] - o[i][1]) * f, 6); } } for (const [w, ...l] of ROADS) { const p = pairs(l); for (let i = 0; i + 1 < p.length; i++) { const L = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); for (let s = 0; s < L; s += 5) mark(p[i][0] + (p[i + 1][0] - p[i][0]) * s / L, p[i][1] + (p[i + 1][1] - p[i][1]) * s / L, w / 2 + 1); } }
  // a third of the rest along the streets, the others where chance puts them
  const rng = mulberry(551), far = (x, y) => Math.max(bounds[0] - x, x - bounds[2], bounds[1] - y, y - bounds[3]), free = (x, y) => !cell.has(Math.floor(x / 6) * 20011 + Math.floor(y / 6)), rest = n - m, street = [];
  for (const [w, ...l] of ROADS) { const p = pairs(l); for (let i = 0; i + 1 < p.length; i++) { const L = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]) || 1, t = [(p[i + 1][0] - p[i][0]) / L, (p[i + 1][1] - p[i][1]) / L]; for (let s = 6; s < L; s += 14) for (const e of [-1, 1]) { const o = e * (w / 2 + 7), x = p[i][0] + t[0] * s - t[1] * o + rng() * 3, y = p[i][1] + t[1] * s + t[0] * o + rng() * 3; if (far(x, y) > reach && far(x, y) < 1500 && rng() < 0.6 && free(x, y)) street.push([x, y, 0.6 + rng() * 0.6, 0]); } } }
  const q = Math.min(street.length, Math.round(rest * 0.4)); for (let i = 0; i < q; i++) out.push(street[Math.floor(i * street.length / q)]);
  for (const t of chance(bounds, rest * 3)) { if (out.length >= n) break; if (far(t[0], t[1]) > reach && free(t[0], t[1])) out.push(t); }
  return out;
}
