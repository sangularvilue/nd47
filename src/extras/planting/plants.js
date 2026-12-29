// Plant geometry: every plant is a set of cards cut from one atlas (assets/planting/plants.webp), grown at three densities.
// Attributes: normal = way out of the plant (soft shading), color = tint, aC = card centre + sway weight, aV = [inner shade, random, light let through, takes the plant's own colour]
import { pack } from '../../treegen.js';
import * as THREE from 'three';
import { mulberry } from '../../geo.js';

// atlas cells: [column, row] with the part of the cell that is used (u0, v0 top, u1, v1 bottom)
const C4 = (c, r, a = 0, b = 0, d = 1, e = 1) => [(c + a) / 4, 1 - (r + e) / 4, (c + d) / 4, 1 - (r + b) / 4, (d - a) / (e - b)];
const Q = (c, r, k) => C4(c, r, (k % 2) * 0.5 + 0.004, (k >> 1) * 0.5 + 0.004, (k % 2) * 0.5 + 0.496, (k >> 1) * 0.5 + 0.496);
export const CELL = {
  yew: [C4(0, 0, 0.27, 0.13, 0.84), C4(1, 0, 0.25, 0.13, 0.84)], box: [C4(2, 0, 0, 0.2, 0.86, 0.98), C4(3, 0, 0, 0.26, 0.9, 0.98)], bush: [C4(0, 1, 0.09, 0.05, 0.84), C4(1, 1, 0.12, 0.05, 0.88)],
  hydLeaf: [C4(2, 1, 0.14, 0.24, 0.9)], panicle: [C4(3, 1, 0.04, 0.05, 0.96)], mum: [0, 1, 2, 3].map((k) => Q(0, 2, k)), pansy: [0, 1, 2, 3].map((k) => Q(1, 2, k)), mumLeaf: [C4(2, 2, 0.2, 0.08, 0.86)],
  blade: Array.from({ length: 8 }, (_, k) => C4(3, 2, k / 8 + 0.004, 0.002, (k + 1) / 8 - 0.004, 0.998)), blades: [C4(3, 2)], plume: Array.from({ length: 4 }, (_, k) => C4(0, 3, k / 4 + 0.005, 0.002, (k + 1) / 4 - 0.005, 0.998)), plumes: [C4(0, 3)],
  ivy: [C4(1, 3, 0.02, 0.02, 0.98, 0.98)], ivy1: [0, 1].map((k) => Q(2, 3, k)), runner: [2, 3].map((k) => Q(2, 3, k)), hosta: [Q(3, 3, 0), Q(3, 3, 1)], cover: [Q(3, 3, 2)], maple: [Q(3, 3, 3)],
};
// The last hand's breadth of a spray, for plants within reach: [whole ends, ends the shears went through]
const TIPS = {
  yew: [[C4(0, 0, 0.36, 0.14, 0.76, 0.5), C4(1, 0, 0.34, 0.14, 0.74, 0.5), C4(0, 0, 0.3, 0.36, 0.62, 0.68)], [C4(0, 0, 0.4, 0.3, 0.76, 0.62), C4(1, 0, 0.36, 0.29, 0.72, 0.61)]],
};
const SOLID = [(0 + 0.262) / 4, 1 - (2 + 0.13) / 4, (0 + 0.268) / 4, 1 - (2 + 0.12) / 4, 1];       // a plain spot on a petal: stems and bark chips take their colour from the vertices
const DENSE = { yew: C4(0, 0, 0.42, 0.42, 0.68, 0.72), box: C4(3, 0, 0.36, 0.45, 0.62, 0.72) };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
class Kit {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.k = []; this.v = []; }
  vert(p, n, u, v, col, cen, flex, a) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.c.push(col[0], col[1], col[2]); this.k.push(cen.x, cen.y, cen.z, flex); this.v.push(...a); }
  // a card with its foot at `foot`, running along `up`, facing `out`; nx, ny subdivide it, bend curls the tip away from `out`, cup folds it along the midrib
  card(foot, up, out, h, cell, { w = h * cell[4], col = [1, 1, 1], ao = 1, r = 0, tr = 1, own = 0, flex = 1, nor = null, nx = 1, ny = 1, bend = 0, cup = 0, foot0 = 1 } = {}) {
    const side = up.clone().cross(out).normalize(), face = side.clone().cross(up).normalize(), P = [], cen = foot.clone().addScaledVector(up, h * 0.5), N = nor || face;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const s = i / nx - 0.5, t = j / ny, th = bend * t, y = bend ? Math.sin(th) / bend : t, z = bend ? -(1 - Math.cos(th)) / bend : 0;
      const q = foot.clone().addScaledVector(up, y * h).addScaledVector(face, z * h + Math.abs(s) * 2 * cup * w).addScaledVector(side, s * w), nn = nor ? N : N.clone().multiplyScalar(Math.cos(th)).addScaledVector(up, Math.sin(th)).addScaledVector(side, -s * cup * 3).normalize();
      P.push([q, nn, cell[0] + (cell[2] - cell[0]) * (s + 0.5), cell[1] + (cell[3] - cell[1]) * t, [ao * (foot0 + (1 - foot0) * t), r, tr, own]]);
    }
    const X = nx + 1; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (const k of [0, 1, X + 1, 0, X + 1, X]) { const e = P[j * X + i + k]; this.vert(e[0], e[1], e[2], e[3], col, cen, flex, e[4]); }
  }
  // flower head: a shallow dome of four facets
  head(c, out, R, cell, o) { const t = Math.abs(out.y) < 0.9 ? UP.clone().cross(out).normalize() : V(1, 0, 0), b = out.clone().cross(t), a = [o.ao, o.r, 0.5, o.own ?? 1], P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [c.clone().addScaledVector(t, x * R).addScaledVector(b, y * R).addScaledVector(out, -R * 0.42), cell[0] + (cell[2] - cell[0]) * (x + 1) / 2, cell[1] + (cell[3] - cell[1]) * (y + 1) / 2]);
    const rim = [o.ao * 0.3, o.r, 0.5, o.own ?? 1];          // darker between the heads, so that each stands by itself
    if (o.flat) { for (const k of [0, 1, 2, 0, 2, 3]) this.vert(P[k][0], out, P[k][1], P[k][2], o.col, c, 0.6, a); return; }
    const m = [c.clone().addScaledVector(out, R * 0.12), (cell[0] + cell[2]) / 2, (cell[1] + cell[3]) / 2]; for (let k = 0; k < 4; k++) for (const e of [P[k], P[(k + 1) % 4], m]) this.vert(e[0], out, e[1], e[2], o.col, c, 0.6, e === m ? a : rim); }
  // tapering stem along a list of points
  tube(pts, r0, r1, col, sides = 3, flex = 0.5, ao = 0.8) { const uv = [(SOLID[0] + SOLID[2]) / 2, (SOLID[1] + SOLID[3]) / 2]; let prev = null; pts.forEach((p, i) => { const d = (pts[i + 1] || p).clone().sub(pts[i - 1] || pts[0]).normalize(), t = d.clone().cross(Math.abs(d.x) < 0.9 ? V(1) : V(0, 0, 1)).normalize(), b = d.clone().cross(t), r = r0 + (r1 - r0) * i / (pts.length - 1), ring = Array.from({ length: sides }, (_, k) => { const a = k / sides * 6.283, n = t.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a)); return [p.clone().addScaledVector(n, r), n]; });
    if (prev) for (let k = 0; k < sides; k++) { const a = prev[k], c = prev[(k + 1) % sides], e = ring[k], f = ring[(k + 1) % sides]; for (const q of [a, c, f, a, f, e]) this.vert(q[0], q[1], ...uv, col, q[0], flex, [ao, 0.5, 0, 0]); } prev = ring; }); }
  chip(c, d, l, w, t, col) { // splinter of bark
    const uv = [(SOLID[0] + SOLID[2]) / 2, (SOLID[1] + SOLID[3]) / 2], s = d.clone().cross(UP).normalize(), n = s.clone().cross(d).normalize(), P = (a, b, h) => c.clone().addScaledVector(d, a * l / 2).addScaledVector(s, b * w / 2).addScaledVector(n, h * t), T = [P(-1, -0.5, 1), P(-0.8, 0.6, 1), P(0.9, 0.9, 0.8), P(1, -0.35, 0.9)], B = [P(-1, -0.6, 0), P(-0.85, 0.75, 0), P(0.95, 1, 0), P(1.05, -0.5, 0)];
    const q = (a, b, e, f, k) => { const nn = b.clone().sub(a).cross(e.clone().sub(a)).normalize(); if (nn.dot(a.clone().add(e).multiplyScalar(0.5).sub(c)) < 0) nn.negate(); for (const x of [a, b, e, a, e, f]) this.vert(x, nn, ...uv, col.map((v) => v * k), c, 0, [1, 0.5, 0, 0]); };
    q(T[0], T[1], T[2], T[3], 1); q(B[0], B[1], T[1], T[0], 0.7); q(B[1], B[2], T[2], T[1], 0.7); q(B[2], B[3], T[3], T[2], 0.7); q(B[3], B[0], T[0], T[3], 0.7); }
  build(top) { // corners that two triangles of a card share are written once, and every number at half its size
    const L = [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3], ['aC', this.k, 4], ['aV', this.v, 4]], N = this.p.length / 3, idx = new Uint32Array(N), from = []; let n = 0;
    const same = (a, b) => { for (const [, d, w] of L) for (let k = 0; k < w; k++) if (d[a * w + k] !== d[b * w + k]) return false; return true; };
    for (let i = 0; i < N; i++) { let k = n - 1; const lo = Math.max(0, n - 10); while (k >= lo && !same(from[k], i)) k--; if (k < lo) { k = n++; from.push(i); } idx[i] = k; }
    const g = new THREE.BufferGeometry(); for (const [k, d, w] of L) { const o = new Float32Array(n * w); for (let i = 0; i < n; i++) for (let c = 0; c < w; c++) o[i * w + c] = d[from[i] * w + c]; g.setAttribute(k, new THREE.BufferAttribute(o, w)); }
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? idx : new Uint16Array(idx), 1)); pack(g); g.userData = { tris: this.p.length / 9, top }; return g; }
}

// a shrub's outline: superellipsoid (p high = boxy) of half sizes a, c and height H, its underside rounded by pb, drawn in towards the top by taper.
// lump: the branches behind it push the surface out and leave hollows between them
function body(a, H, c, p, { taper = 0, pb = 9, lump = 0.03, f = 1 } = {}) {
  const cy = H * 0.46, up = H - cy, dn = cy * 1.02, W = [[8.3, 6.1, 3.2, 0.7], [-4.1, 7.7, 9.4, 2.1], [13.7, -9.2, 11.9, 4.4], [17.3, 12.8, -15.1, 1.3]].map((w) => [w[0] * f, w[1] * f, w[2] * f, w[3]]);
  return (d) => { // direction -> [point, normal, how far up, bulge -1..1]
    const ry = d.y > 0 ? up : dn, q = d.y > 0 ? p : pb, r = (Math.abs(d.x / a) ** q + Math.abs(d.y / ry) ** q + Math.abs(d.z / c) ** q) ** (-1 / q), v = d.clone().multiplyScalar(r), s = (x, k) => Math.sign(x) * Math.abs(x / k) ** (q - 1) / k, n = V(s(v.x, a), s(v.y, ry), s(v.z, c)).normalize(), t = Math.max(0, (v.y + cy) / H);
    if (taper) { const k = 1 - taper * t ** 1.25; v.x *= k; v.z *= k; n.y += taper * a / H * 1.2; n.normalize(); }
    let b = 0; for (const w of W) b += Math.sin(v.x * w[0] + v.y * w[1] + v.z * w[2] + w[3]) * 0.36; b = Math.max(-1, Math.min(1, b));
    v.addScaledVector(n, b * lump); v.y += cy; return [v, n, t, b];
  };
}
// Leaves on that outline. Three depths: spray tips that stand out of the surface by uneven amounts, a darker layer of sprays behind them that shows
// through the gaps, and a small, almost black heart so that no daylight comes through. The foot is left open on a few bare stems.
function shrub(kit, rng, fn, [a, H, c], { n, inner = n / 4, size, cells, dense, tint = [1.72, 1.45, 1.5], detail = 1, open = [0.35, 0.8], jag = 0.03, base = 0.03, stems = 0, stray = 0.05, core = 0.72, tr = 0.55, nx = 1, bark = [0.2, 0.15, 0.1], paint = null, twigs = 0, close = null }) {
  if (close) { n = Math.round(n * close.n); core = close.core; twigs = Math.round(twigs * 0.6); }
  const A0 = 4 * a * c, A1 = 2 * a * H, A2 = 2 * c * H, sum = A0 + A1 * 2 + A2 * 2, fr = (x) => x - Math.floor(x);
  { const g = new THREE.IcosahedronGeometry(1, detail), P = g.attributes.position; for (let i = 0; i < P.count; i += 3) { const T = [0, 1, 2].map((k) => { const [v, nn] = fn(V(P.getX(i + k), P.getY(i + k), P.getZ(i + k))); v.x *= core; v.z *= core; v.y = Math.max(base + 0.05, H * 0.48 + (v.y - H * 0.48) * (core + 0.06)); return [v, nn]; }), uv = [[0, 0], [1, 0], [0.5, 1]], cen = T[0][0].clone().add(T[1][0]).add(T[2][0]).divideScalar(3); T.forEach(([v, nn], k) => kit.vert(v, nn, dense[0] + (dense[2] - dense[0]) * uv[k][0], dense[1] + (dense[3] - dense[1]) * uv[k][1], tint.map((q) => q * (close ? 0.3 : 0.5)), cen, 0.1, [(0.16 + 0.16 * Math.min(1, v.y / H)) * (close ? 0.7 : 1), 0.5, 0, 1])); } }
  for (let i = 0; i < stems; i++) { const e = i / stems * 6.283 + rng(), q = 0.35 + rng() * 0.5, p0 = V(Math.cos(e) * a * 0.22 * (0.4 + rng()), -0.03, Math.sin(e) * c * 0.22 * (0.4 + rng())); kit.tube([p0, V(Math.cos(e) * a * 0.4 * q, H * 0.2, Math.sin(e) * c * 0.4 * q), V(Math.cos(e + 0.2) * a * 0.75 * q, H * 0.5, Math.sin(e + 0.2) * c * 0.75 * q)], 0.011 + rng() * 0.007, 0.006, bark, 4, 0.05, 0.55); }
  // shoots the shears missed: bare below, a few leaves at the end or none
  for (let i = 0; i < twigs; i++) { const d = V(rng() * 2 - 1, rng() * 1.1 - 0.25, rng() * 2 - 1).normalize(), [v, nn] = fn(V(d.x * a, d.y * H * 0.5, d.z * c).normalize()), up = nn.clone().multiplyScalar(0.75).add(V((rng() - 0.5) * 0.9, 0.25 + rng() * 0.6, (rng() - 0.5) * 0.9)).normalize(), L = Math.min(size, 0.13) * (0.5 + rng() * 0.8), p0 = v.clone().addScaledVector(nn, -size * 0.8), p1 = v.clone().addScaledVector(up, L * 0.45), p2 = v.clone().addScaledVector(up, L).add(V((rng() - 0.5) * 0.02, 0.006, (rng() - 0.5) * 0.02));
    kit.tube([p0, p1, p2], 0.0026, 0.0014, [bark[0] * 0.5, bark[1] * 0.62, bark[2] * 0.42].map((q) => q * (0.8 + rng() * 0.5)), 3, 0.5, 0.7); if (rng() < 0.92) { const out = nn.clone().addScaledVector(up, -nn.dot(up)).add(V(rng() - 0.5, rng() - 0.5, rng() - 0.5)); out.addScaledVector(up, -out.dot(up)).normalize(); kit.card(p1.clone().lerp(p2, 0.55), up, out, size * (0.5 + rng() * 0.3), cells[(rng() * cells.length) | 0], { col: tint.map((q) => q * 1.15), ao: 1, r: rng(), tr, own: 1, flex: 0.6, nor: nn }); } }
  // clipped, but alive: hollows and swellings a hand wide, patches of fresh and of old growth, and thin spots where the twigs show
  const f3 = (v, k, e) => 0.5 + 0.25 * (Math.sin(v.x * k + 1.7 * e + 1.9 * Math.sin(v.z * k * 0.7 + e)) + Math.sin(v.y * k * 1.15 - v.z * k * 0.8 + e * 2.3 + 1.6 * Math.sin(v.x * k * 0.6)));
  for (let i = 0, N = Math.round(n + inner); i < N; i++) {
    const deep = i >= n; let q = fr(i * 0.8191725134 + 0.31) * sum, d; const x = fr(i * 0.6710436067 + 0.17) * 2 - 1 + (rng() - 0.5) * 0.04, y = fr(i * 0.5497004779 + 0.73) * 2 - 1 + (rng() - 0.5) * 0.04; // an even spread over the bounding box: chance alone would leave bald patches
    if (q < A0) d = V(x * a, H * 0.54, y * c); else if ((q -= A0) < A1 * 2) d = V(x * a, y * H * 0.5, q < A1 ? c : -c); else d = V(q - A1 * 2 < A2 ? a : -a, y * H * 0.5, x * c);
    const [v, nn, t, b] = fn(d.normalize()); if (v.y < base + rng() * base) continue; const s = size * (0.74 + rng() * 0.5) * (deep ? 1.45 : 1), wild = !deep && rng() < stray && close?.tips !== 'box', bare = f3(v, 9.5 / Math.sqrt(H), 4), fresh = f3(v, 6.5, 1), hump = (f3(v, 21, 2) - 0.5) * 0.07 * Math.min(1, H);
    if (!deep && !paint && bare > 0.8 && rng() < 0.72) { if (twigs && rng() < 0.4) { const p1 = v.clone().addScaledVector(nn, -0.03), p0 = p1.clone().addScaledVector(nn, -size * 1.3).add(V((rng() - 0.5) * size, -size * 0.7, (rng() - 0.5) * size)); kit.tube([p0, p1], 0.0036, 0.0016, bark.map((q) => q * (0.5 + rng() * 0.45)), 3, 0.3, 0.55); } continue; }
    if (deep) { const k = 0.83 + rng() * 0.07; v.x *= k; v.z *= k; v.y = H * 0.48 + (v.y - H * 0.48) * (k + 0.03); }
    if (close && !deep && !wild) { // within reach: short shoots seen from the end, each a star of three sprigs, all ending at the one plane the shears ran along; some blunt
      const h = close.size * (0.78 + rng() * 0.5), a = rng() * 6.283, e = nn.clone().cross(Math.abs(nn.y) < 0.9 ? UP : V(1)).normalize(), f = nn.clone().cross(e), low = Math.min(1, v.y / (H * 0.5)), k = (0.6 + rng() * 0.5) * (0.82 + 0.4 * fresh), hu = (rng() - 0.45) * 0.2, dry = rng() < 0.007;
      const axis = nn.clone().add(V(rng() - 0.5, rng() * 0.8 - 0.1, rng() - 0.5).multiplyScalar(close.loose)).normalize(), foot = v.clone().addScaledVector(nn, hump + (rng() - 0.6) * close.jag).addScaledVector(axis, -h * 0.66), col = (dry ? [tint[0] * 1.8, tint[1] * 0.9, tint[2] * 0.8] : [tint[0] * (1 + hu) * (0.92 + 0.22 * fresh), tint[1], tint[2] * (1 - hu)]), ao = (0.7 + 0.3 * low) * (0.84 + 0.16 * nn.y) * (0.78 + 0.22 * b) * (0.8 + 0.35 * rng());
      if (close.tips === 'box') { // box: single leaves, a thumbnail long, in pairs round the end of the shoot
        for (let j = 0; j < 5; j++) { const q = a + j * 2.4, el = 0.25 + 0.2 * j + rng() * 0.3, up = e.clone().multiplyScalar(Math.cos(q)).addScaledVector(f, Math.sin(q)).multiplyScalar(Math.cos(el)).addScaledVector(axis, Math.sin(el)).normalize(), out = axis.clone().addScaledVector(up, -axis.dot(up)).add(V(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(0.5)); out.addScaledVector(up, -out.dot(up)).normalize(); const L = close.size * (0.8 + rng() * 0.4), g = k * (0.75 + rng() * 0.5) * (0.8 + 0.07 * j), y = fresh * (0.5 + 0.12 * j);
          kit.card(v.clone().addScaledVector(nn, hump + (rng() - 0.6) * close.jag).addScaledVector(axis, L * (0.22 * j - 1)), up, out, L, CELL.hosta[1], { w: L * 0.68, col: dry ? [0.3 * g, 0.2 * g, 0.07 * g] : [(0.085 + 0.055 * y) * (1 + hu) * g, (0.15 + 0.045 * y) * g, 0.042 * g], ao, foot0: 0.45, r: rng(), tr: tr * 0.8, own: 1, flex: 0.2, nor: nn.clone().addScaledVector(up, 0.4).normalize() }); } continue; }
      for (let j = 0; j < 3; j++) { const cut = rng() < close.cut, set = TIPS[close.tips][cut ? 1 : 0], q = a + j * 2.094 + (rng() - 0.5) * 0.7, el = 0.62 + rng() * 0.62, up = e.clone().multiplyScalar(Math.cos(q)).addScaledVector(f, Math.sin(q)).multiplyScalar(Math.cos(el)).addScaledVector(axis, Math.sin(el)).normalize(), out = axis.clone().addScaledVector(up, -axis.dot(up)).normalize(), g = k * (0.85 + rng() * 0.3) * (cut ? 0.88 : 1.05);
        kit.card(foot, up, out, h, set[(rng() * set.length) | 0], { col: col.map((w) => w * g), ao, foot0: 0.1, r: rng(), tr, own: 1, flex: 0.2, nor: nn.clone().addScaledVector(up, 0.45).normalize() }); } continue; }
    const t1 = V(rng() - 0.5, rng() * 0.9 - 0.12, rng() - 0.5).cross(nn).normalize().cross(nn).negate().normalize(), ang = deep ? 0.15 + rng() * 0.3 : wild ? 1 + rng() * 0.4 : open[0] + rng() * (open[1] - open[0]);
    const up = t1.multiplyScalar(Math.cos(ang)).addScaledVector(nn, Math.sin(ang)).normalize(), out = nn.clone().addScaledVector(up, -nn.dot(up)).add(V(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(0.5)); out.addScaledVector(up, -out.dot(up)).normalize();
    const foot = v.clone().addScaledVector(up, -s * (wild ? 0.45 : 0.68)).addScaledVector(nn, (rng() - 0.55) * 2 * jag + (deep ? 0 : hump)), k = (0.66 + rng() * 0.62) * (deep ? (close ? 0.5 : 0.88) : 1), hu = (rng() - 0.45) * 0.34, dry = !deep && rng() < 0.01, low = Math.min(1, v.y / (H * 0.5)), col = paint ? paint(rng, t) : dry ? [tint[0] * 2.1, tint[1] * 0.95, tint[2] * 0.9] : [tint[0] * (1 + hu), tint[1], tint[2] * (1 - hu * 0.8)];
    kit.card(foot, up, out, s, cells[(rng() * cells.length) | 0], { col: col.map((w, e) => w * k * (paint || deep ? 1 : (0.8 + 0.62 * fresh) * (e === 0 ? 0.9 + 0.32 * fresh : 1))), ao: deep ? 0.22 + 0.16 * low : (0.7 + 0.3 * low) * (0.86 + 0.14 * nn.y) * (0.76 + 0.24 * b) * (0.84 + 0.32 * Math.max(0, Math.min(1, 0.5 + hump * 14))), foot0: deep ? 0.8 : 0.2, r: rng(), tr, own: 1, flex: wild ? 0.6 : 0.25, nx, cup: nx > 1 ? 0.12 : 0, nor: nn.clone().addScaledVector(up, 0.3).add(V(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(0.35)).normalize() });
  }
}
const rndDir = (rng, y0 = -0.1) => { const a = rng() * 6.283, y = y0 + (1 - y0) * rng(), q = Math.sqrt(Math.max(0, 1 - y * y)); return V(Math.cos(a) * q, y, Math.sin(a) * q); };
const arc = (p, d, L, sag, n) => { const o = [p.clone()], v = d.clone(); for (let i = 0; i < n; i++) { v.y -= sag / n; v.normalize(); o.push(o[i].clone().addScaledVector(v, L / n)); } return o; };

// each returns the geometry for level l = 0 close, 1 middle, 2 far
const L3 = (l, ...a) => a[Math.max(0, l)], HAND = (l, tips, n, size, core, jag, cut, loose) => (l < 0 ? { tips, n, size, core, jag, cut, loose } : null);     // level -1: within reach
const clipped = (l, seed, D, p, taper) => { const k = new Kit(), close = HAND(l, 'yew', 1.6, 0.05, 0.9, 0.02, 0.12, 1); shrub(k, mulberry(seed), body(...D, p, { taper, pb: 12, lump: 0.035, f: 0.6 }), D, { close, twigs: L3(l, 16, 0, 0), n: L3(l, 11000, 5200, 1900), inner: L3(l, 1500, 700, 260), size: L3(l, 0.105, 0.15, 0.25), cells: CELL.yew, dense: DENSE.yew, detail: L3(l, 4, 3, 2), jag: 0.022, stray: 0.012, open: [0.5, 1.1], base: 0.02, core: 0.84, stems: 0 }); return k.build(1); };
export const MAKERS = {
  yew(l) { const k = new Kit(), close = HAND(l, 'yew', 1.5, 0.056, 0.82, 0.03, 0.2, 0.9), D = [0.76, 1.02, 0.64]; shrub(k, mulberry(5), body(...D, 3.1, { pb: 6, lump: 0.035 }), D, { close, twigs: L3(l, 34, 10, 0), n: L3(l, 2100, 700, 230), inner: L3(l, 460, 130, 40), size: L3(l, 0.122, 0.192, 0.34), cells: CELL.yew, dense: DENSE.yew, detail: L3(l, 3, 2, 1), base: 0.07, stems: L3(l, 7, 4, 0) }); return k.build(1); },
  hedge(l) { const k = new Kit(), close = HAND(l, 'yew', 1.45, 0.05, 0.88, 0.012, 0.45, 0.5), D = [0.76, 0.96, 0.42]; shrub(k, mulberry(6), body(...D, 9, { lump: 0.018 }), D, { close, twigs: L3(l, 16, 0, 0), n: L3(l, 2150, 700, 230), inner: L3(l, 440, 120, 34), size: L3(l, 0.112, 0.182, 0.32), cells: CELL.yew, dense: DENSE.yew, detail: L3(l, 3, 2, 1), jag: 0.016, stray: 0.025, open: [0.3, 0.62], core: 0.78, base: 0.06, stems: L3(l, 7, 3, 0) }); return k.build(1); },
  // its end: rounded over, with some twigs the shears missed
  tip(l) { const k = new Kit(), close = HAND(l, 'yew', 1.45, 0.052, 0.84, 0.024, 0.3, 0.8), D = [0.42, 0.95, 0.43]; shrub(k, mulberry(31), body(...D, 2.9, { pb: 4, lump: 0.04 }), D, { close, twigs: L3(l, 26, 8, 0), n: L3(l, 1150, 390, 130), inner: L3(l, 250, 74, 22), size: L3(l, 0.116, 0.182, 0.32), cells: CELL.yew, dense: DENSE.yew, detail: L3(l, 3, 2, 1), jag: 0.04, stray: 0.12, open: [0.35, 0.8], base: 0.07, stems: L3(l, 5, 3, 0) }); return k.build(1); },
  lowTip(l) { const k = new Kit(), close = HAND(l, 'box', 2.0, 0.031, 0.8, 0.02, 0.2, 0.8), D = [0.3, 0.54, 0.29]; shrub(k, mulberry(32), body(...D, 2.8, { pb: 4, lump: 0.03 }), D, { close, twigs: L3(l, 14, 0, 0), n: L3(l, 520, 190, 60), inner: L3(l, 120, 40, 12), size: L3(l, 0.1, 0.156, 0.26), cells: CELL.box, dense: DENSE.box, tint: [0.4, 0.43, 0.95], detail: L3(l, 2, 2, 1), jag: 0.03, stray: 0.12, open: [0.35, 0.8], base: 0.04, stems: L3(l, 4, 0, 0) }); return k.build(0.6); },
  // the same, knee high: 1.5 m of it
  low(l) { const k = new Kit(), close = HAND(l, 'box', 2.0, 0.031, 0.84, 0.014, 0.3, 0.6), D = [0.76, 0.54, 0.28]; shrub(k, mulberry(25), body(...D, 9, { lump: 0.014 }), D, { close, twigs: L3(l, 10, 0, 0), n: L3(l, 950, 340, 110), inner: L3(l, 210, 70, 20), size: L3(l, 0.1, 0.156, 0.26), cells: CELL.box, dense: DENSE.box, tint: [0.4, 0.43, 0.95], detail: L3(l, 2, 2, 1), jag: 0.014, stray: 0.03, open: [0.3, 0.62], core: 0.74, base: 0.04, stems: L3(l, 5, 0, 0) }); return k.build(0.6); },
  cone(l) { const k = new Kit(), D = [0.52, 2.15, 0.52]; shrub(k, mulberry(7), body(...D, 3, { taper: 0.8, lump: 0.03 }), D, { n: L3(l, 2300, 720, 240), inner: L3(l, 500, 140, 40), size: L3(l, 0.128, 0.203, 0.36), cells: CELL.yew, dense: DENSE.yew, tint: [1.95, 1.6, 1.6], detail: L3(l, 3, 2, 1), base: 0.08, stems: L3(l, 5, 3, 0) }); return k.build(2); },
  // round yew, clipped once a year and grown out since: tips stand proud
  round(l) { const k = new Kit(), close = HAND(l, 'yew', 1.7, 0.06, 0.82, 0.045, 0.14, 1.1), D = [0.65, 1.14, 0.65]; shrub(k, mulberry(21), body(...D, 2.25, { pb: 2.4, lump: 0.065 }), D, { close, twigs: L3(l, 44, 12, 0), n: L3(l, 2000, 680, 220), inner: L3(l, 460, 130, 36), size: L3(l, 0.13, 0.202, 0.35), cells: CELL.yew, dense: DENSE.yew, detail: L3(l, 3, 2, 1), jag: 0.06, stray: 0.11, open: [0.5, 1.12], base: 0.11, stems: L3(l, 9, 5, 0) }); return k.build(1); },
  // the old yews of the South Quad, clipped to domes far taller than a person: shoots as small as on the others, green to the bark
// clipped yews taller than a man: a beehive, a cone and a broad dome, all widest at the foot and closed to the ground, sheared smooth. Fine sprays: at twice the size they read as the leaves of a laurel
  bigyew: (l) => clipped(l, 41, [1.36, 2.7, 1.3], 2.5, 0.34), yewcone: (l) => clipped(l, 57, [1.3, 2.7, 1.24], 2.2, 0.66), yewbroad: (l) => clipped(l, 73, [1.55, 2.7, 1.45], 2.7, 0.24),
  ball(l) { const k = new Kit(), close = HAND(l, 'box', 1.25, 0.03, 0.82, 0.02, 0.2, 0.8), D = [0.42, 0.66, 0.42]; shrub(k, mulberry(8), body(...D, 2.3, { pb: 2.9, lump: 0.026, f: 1.5 }), D, { close, twigs: L3(l, 18, 0, 0), n: L3(l, 1200, 400, 110), inner: L3(l, 280, 80, 22), size: L3(l, 0.08, 0.13, 0.24), cells: CELL.box, dense: DENSE.box, tint: [0.43, 0.46, 1.0], detail: L3(l, 2, 1, 1), jag: 0.028, stray: 0.06, base: 0.045, stems: L3(l, 7, 4, 0) }); return k.build(0.7); },
  dome(l) { const k = new Kit(), close = HAND(l, 'box', 1.3, 0.033, 0.8, 0.04, 0.1, 1.1), D = [0.625, 1.06, 0.6]; shrub(k, mulberry(22), body(...D, 2.15, { pb: 2.3, lump: 0.075 }), D, { close, twigs: L3(l, 46, 14, 0), n: L3(l, 2200, 720, 220), inner: L3(l, 480, 130, 38), size: L3(l, 0.088, 0.148, 0.265), cells: CELL.box, dense: DENSE.box, tint: [0.4, 0.43, 0.95], detail: L3(l, 3, 2, 1), jag: 0.05, stray: 0.15, open: [0.45, 1.1], base: 0.1, stems: L3(l, 9, 5, 0) }); return k.build(1); },
  // arrowwood viburnum in October: broad toothed leaves, dark green with some gone wine red, never clipped close
  viburnum(l) { const k = new Kit(), r = mulberry(23), D = [0.7, 1.3, 0.68], bark = [0.27, 0.22, 0.17], form = body(...D, 2.1, { pb: 2.3, lump: 0.1, f: 0.75 }), hand = l < 0, red = (q) => q() < 0.1 ? [0.34, 0.13, 0.36] : q() < 0.09 ? [0.5, 0.46, 0.55] : [0.2, 0.4, 0.5];
    shrub(k, r, form, D, { n: hand ? 320 : L3(l, 1150, 400, 120), inner: hand ? 260 : L3(l, 230, 80, 22), size: hand ? 0.12 : L3(l, 0.142, 0.225, 0.4), cells: CELL.hydLeaf, dense: DENSE.box, tint: [0.4, 0.5, 0.45], detail: L3(l, 2, 1, 1), jag: hand ? 0.02 : 0.07, stray: hand ? 0 : 0.16, open: [0.45, 1.15], base: 0.13, stems: L3(l, 12, 6, 0), core: hand ? 0.66 : 0.58, tr: 0.8, nx: l ? 1 : 2, bark, paint: red });
    // within reach: shoots as long as a hand, their leaves in pairs that stand crosswise, each leaf folded a little along its rib and hanging from the middle on
    if (hand) for (let i = 0; i < 560; i++) {
      const [v, nn, t] = form(rndDir(r, -0.86)); if (v.y < 0.12) continue; const L = 0.1 + r() * 0.1, dir = nn.clone().multiplyScalar(0.7).add(V((r() - 0.5) * 1.1, 0.25 + r() * 0.5, (r() - 0.5) * 1.1)).normalize(), p0 = v.clone().addScaledVector(nn, -0.09 - r() * 0.07), pts = arc(p0, dir, L, 0.12, 2), side = dir.clone().cross(Math.abs(dir.y) < 0.9 ? UP : V(1)).normalize(), other = dir.clone().cross(side), low = Math.min(1, v.y / (D[1] * 0.5)), turn = r() * 6.283, c = red(r), g0 = 0.52 + r() * 0.35;
      k.tube(pts, 0.0028, 0.0014, [bark[0] * 0.8, bark[1] * 0.75, bark[2] * 0.6], 3, 0.5, 0.6);
      for (let j = 0; j < 2; j++) for (const s of [0, 3.1416]) { const a = turn + j * 1.571 + s + (r() - 0.5) * 0.4, o = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(other, Math.sin(a)), up = o.addScaledVector(dir, 0.35 + 0.35 * j).add(V(0, -0.12, 0)).normalize(), out = dir.clone().add(V(0, 0.55, 0)); out.addScaledVector(up, -out.dot(up)).normalize(); const own = r() < 0.12 ? red(r) : c, g = g0 * (0.82 + r() * 0.36) * (j ? 1.08 : 0.92);
        k.card(pts[1 + j], up, out, (0.066 + r() * 0.034) * (j ? 0.85 : 1.1), CELL.hydLeaf[0], { col: [own[0] * g, own[1] * g, own[2] * g * 0.78], ao: (0.5 + 0.5 * low) * (j ? 1 : 0.8), foot0: 0.7, r: r(), tr: 0.8, own: 1, flex: 0.5, nx: 2, ny: 2, bend: 0.35 + r() * 0.5, cup: 0.16, nor: nn.clone().addScaledVector(out, 0.8).normalize() }); }
    }
    if (l <= 0) for (let i = 0; i < 16; i++) { const e = rndDir(r, 0.15), p = V(e.x * D[0] * 0.7, D[1] * 0.5 + e.y * D[1] * 0.36, e.z * D[2] * 0.7); k.tube(arc(p, e.clone().add(V((r() - 0.5) * 0.5, 0.5, (r() - 0.5) * 0.5)).normalize(), 0.3 + r() * 0.16, 0.05, 2), 0.005, 0.0022, bark, 3, 0.7, 0.8); }
    return k.build(1.3); },
  euonymus(l) {
    const k = new Kit(), r = mulberry(9), a = 0.82, H = 1.42, n = L3(l, 460, 135, 36), s = L3(l, 0.235, 0.38, 0.66), bark = [0.3, 0.25, 0.19];
    if (l < 2) for (let i = 0; i < (l ? 7 : 16); i++) { const e = rndDir(r, 0.45), p = arc(V(e.x * 0.12, 0, e.z * 0.12), V(e.x * 0.75, 1, e.z * 0.75).normalize(), H * (0.62 + r() * 0.25), -0.2, l ? 2 : 4); k.tube(p, 0.014, 0.005, bark, 3, 0.3, 0.6); if (!l) for (let q = 0; q < 2; q++) k.tube(arc(p[2], V(r() - 0.5, 0.8, r() - 0.5).normalize(), 0.42, 0, 2), 0.007, 0.003, bark, 3, 0.4, 0.6); }
    for (let i = 0; i < n; i++) {
      const inn = i % 4 === 0 ? 0.62 : 1, d = rndDir(r, -0.72), lump = 0.9 + 0.13 * Math.sin(d.x * 7 + 1) * Math.sin(d.z * 6 + d.y * 5), v = V(d.x * a * inn * lump, H * 0.54 + d.y * H * 0.46 * inn * lump, d.z * a * inn * lump), up = d.clone().multiplyScalar(0.75).add(V((r() - 0.5) * 0.9, 0.45 + r() * 0.35, (r() - 0.5) * 0.9)).normalize(), out = d.clone().add(V(r() - 0.5, 0.6 + r() * 0.5, r() - 0.5)).normalize();
      const g = 0.72 + r() * 0.42, low = r() < (d.y < 0 || inn < 1 ? 0.42 : 0.07); k.card(v.addScaledVector(up, -s * 0.6), up, out, s * (0.8 + r() * 0.4), CELL.bush[i & 1], { col: low ? [g * 0.24, g * 0.8, g * 0.42] : [g * 0.46, g * (0.85 + 0.5 * r()), g * 1.0], ao: inn < 1 ? 0.45 : 0.55 + 0.45 * Math.min(1, v.y / 0.8), r: r(), own: 1, flex: 0.8, nor: d, nx: l ? 1 : 2, cup: l ? 0 : 0.12 });
    } return k.build(1.5);
  },
  hydrangea(l) {
    const k = new Kit(), r = mulberry(10), R = 0.62, H = 1.12;
    if (l < 2) for (let i = 0; i < (l ? 6 : 13); i++) { const e = rndDir(r, 0.55); k.tube(arc(V(e.x * 0.1, 0, e.z * 0.1), V(e.x * 0.6, 1, e.z * 0.6).normalize(), H * 0.85, 0.1, 3), 0.009, 0.005, [0.36, 0.27, 0.17], 3, 0.4, 0.6); }
    const n = L3(l, 105, 46, 16), s = L3(l, 0.34, 0.44, 0.62); for (let i = 0; i < n; i++) { const d = rndDir(r, -0.45), v = V(d.x * R * 0.82, H * 0.5 + d.y * H * 0.33, d.z * R * 0.82), up = d.clone().add(V((r() - 0.5) * 0.7, 0.15 - r() * 0.5, (r() - 0.5) * 0.7)).normalize(), g = 0.72 + r() * 0.5, br = r() < 0.2; k.card(v.addScaledVector(up, -s * 0.5), up, d.clone().add(V(0, 0.9, 0)).normalize(), s * (0.75 + r() * 0.4), CELL.hydLeaf[0], { col: br ? [g * 0.75, g * 0.42, g * 0.55] : r() < 0.45 ? [g * 0.4, g * 0.56, g * 0.8] : [g * 0.66, g * 0.62, g * 0.85], ao: 0.45 + 0.55 * Math.min(1, v.y / 0.8), r: r(), flex: 0.8, nx: l ? 1 : 2, ny: l ? 1 : 2, bend: 0.6, cup: 0.1 }); }
    for (let i = 0, m = L3(l, 26, 24, 13); i < m; i++) { // papery heads, each three crossed cards so it is round from any side
      const y = 1 - 0.95 * (i + 0.5) / m, a = i * 2.39996, q = Math.sqrt(1 - y * y), d = V(Math.cos(a) * q, y, Math.sin(a) * q), v = V(d.x * R * 0.9, H * 0.5 + d.y * H * 0.36, d.z * R * 0.9), up = d.clone().multiplyScalar(0.7).add(V(0, 0.75 - 0.3 * q, 0)).normalize(), h = (l === 2 ? 0.34 : 0.23) * (0.8 + r() * 0.4), t = up.clone().cross(V(0.3, 0.1, 1)).normalize(), g = 0.82 + r() * 0.35, warm = 0.9 + r() * 0.2;
      for (let c = 0, cn = l === 0 ? 3 : l === 1 ? 2 : 1; c < cn; c++) k.card(v, up, t.clone().applyAxisAngle(up, c * Math.PI / cn), h, CELL.panicle[0], { w: h * 0.82, col: [g * warm * 0.98, g * 0.86, g * 0.78], ao: 1, r: r(), tr: 0.7, flex: 1.1, nor: d.clone().add(UP).normalize() });
    } return k.build(1.2);
  },
  grass(l) { // feather reed grass: straw leaves, stiff upright seed heads
    const k = new Kit(), r = mulberry(11), out = (a) => V(Math.cos(a), 0, Math.sin(a));
    const n = L3(l, 300, 40, 10); for (let i = 0; i < n; i++) { const a = r() * 6.283, o = out(a), lean = 0.1 + r() ** 1.6 * 0.85, h = (0.55 + r() * 0.42) * (l ? 0.92 : 1), st = r(), c = i % 5 < 2 ? [0.85 + st * 0.7, 0.85 + st * 0.25, 0.8] : [1.9 + st * 1.3, 0.95 + st * 0.42, 1.2 + st * 0.6], g = 0.5 + r() * 0.42, up = V(o.x * lean, 1, o.z * lean).normalize(), f = V(o.x * r() * 0.13, 0, o.z * r() * 0.13); k.card(f, up, o.clone().negate().addScaledVector(out(a + 1.57), r() - 0.5).normalize(), h, l ? CELL.blades[0] : CELL.blade[i % 8], { w: l ? L3(l, 0, 0.24, 0.46) : 0.019, col: c.map((q) => q * g), ao: 0.8, r: r(), flex: 1.6, ny: l ? 2 : 4, bend: -(0.5 + r() * 1.1), nor: up.clone().addScaledVector(o, 0.8).normalize() }); }
    const m = L3(l, 78, 11, 3); for (let i = 0; i < m; i++) { const a = r() * 6.283, o = out(a), lean = r() * 0.2, h = 1.12 + r() * 0.38, up = V(o.x * lean, 1, o.z * lean).normalize(), g = 0.68 + r() * 0.4, face = out(r() * 6.283); k.card(V(o.x * 0.08 * r(), 0, o.z * 0.08 * r()), up, face, h, l ? CELL.plumes[0] : CELL.plume[i % 4], { w: l ? L3(l, 0, 0.32, 0.5) : 0.075, col: [g * 1.12, g * 0.88, g * 0.62], ao: 1, r: r(), flex: 2, ny: 2, bend: 0.1 + r() * 0.35, nor: up.clone().addScaledVector(face, 0.6).normalize() }); }
    return k.build(1.5);
  },
  lavender(l) { // after its last cut: a grey-green cushion with a few spent spikes
    const k = new Kit(), r = mulberry(24), n = L3(l, 260, 46, 12); for (let i = 0; i < n; i++) { const d = rndDir(r, 0.05), g = 0.65 + r() * 0.55, up = d.clone().add(V(0, 0.35, 0)).normalize(), h = (0.27 + r() * 0.1) * (l ? 1.1 : 1), o = V(-up.y * d.x, 1 - up.y * up.y, -up.y * d.z).normalize(); k.card(V(d.x * 0.09, 0.03 + r() * 0.05, d.z * 0.09), up, o, h, l ? CELL.blades[0] : CELL.blade[i % 8], { w: l ? L3(l, 0, 0.17, 0.32) : 0.011, col: [1.35 * g, 0.92 * g, 2.5 * g], ao: 0.5 + 0.4 * d.y, foot0: 0.35, r: r(), flex: 0.9, nor: d.clone().add(V(0, 0.4, 0)).normalize(), ny: l ? 1 : 2, bend: -0.35 }); }
    for (let i = 0, m = L3(l, 9, 2, 0); i < m; i++) { const d = rndDir(r, 0.55), g = 0.6 + r() * 0.35, up = d.clone().add(V(0, 0.5, 0)).normalize(), f = V(-up.z, 0, up.x).normalize(); k.card(V(d.x * 0.12, 0.1, d.z * 0.12), up, f, 0.42 + r() * 0.1, l ? CELL.plumes[0] : CELL.plume[i % 4], { w: l ? 0.2 : 0.045, col: [g, g * 0.86, g], ao: 0.95, r: r(), flex: 1.3, nor: UP.clone().add(d).normalize() }); }
    return k.build(0.6);
  },
  mum(l) { // cushion chrysanthemum: a few shoots grown into each other, so the dome has shoulders and hollows; flowers open, half open and in bud, thicker in some places than others
    const k = new Kit(), r = mulberry(12), R = 0.27, H = 0.36, lump = (d) => 1 + 0.1 * Math.sin(d.x * 4.6 + 0.8) * Math.sin(d.z * 5.3 - 0.6) + 0.06 * Math.sin(d.x * 9.1 + d.z * 7.3 + d.y * 6) - 0.09 * Math.max(0, d.y) ** 6, thick = (d) => 0.5 + 0.3 * Math.sin(d.x * 7.7 + 2) * Math.sin(d.z * 8.9 + d.y * 3) + 0.2 * Math.sin(d.x * 15 - d.z * 13);
    for (let i = 0, n = L3(l, 95, 30, 7), s = L3(l, 0.12, 0.17, 0.27); i < n; i++) { const d = rndDir(r, -0.25), v = V(d.x * R * 0.82, 0.13 + d.y * (H - 0.15) * 0.82, d.z * R * 0.82), up = d.clone().add(V((r() - 0.5) * 1.2, 0.3, (r() - 0.5) * 1.2)).normalize(), g = 0.5 + r() * 0.42; v.multiplyScalar(lump(d) * (0.98 + r() * 0.14)); k.card(v.addScaledVector(up, -s * 0.5), up, d, s, CELL.mumLeaf[0], { col: [g * 0.72, g * 0.62, g * 0.5], ao: 0.3 + 0.4 * Math.max(0, d.y), r: r(), flex: 0.3, nor: d }); }
    for (let i = 0, n = L3(l, 640, 200, 40); i < n; i++) {
      const y = Math.max(-0.08, Math.min(1, 1 - 1.02 * (i + 0.5) / n + (r() - 0.5) * 0.09)), a = i * 2.39996 + (r() - 0.5) * 0.35 / Math.max(0.3, Math.sqrt(1 - y * y)), q = Math.sqrt(Math.max(0, 1 - y * y)), d = V(Math.cos(a) * q, y, Math.sin(a) * q), t = thick(d); if (l < 2 && r() > 0.84 + t) continue;
      const f = lump(d) * (0.95 + r() * 0.15), v = V(d.x * R * f, 0.12 + d.y * (H - 0.12) * f, d.z * R * f), o = d.clone().add(V((r() - 0.5) * 0.8, 0.3 + r() * 0.3, (r() - 0.5) * 0.8)).normalize(), g = 0.44 + r() * 0.44, w = r(), bud = w < 0.13, old = w > 0.93, s = L3(l, 0.02, 0.032, 0.062) * (bud ? 0.42 + r() * 0.18 : 0.7 + r() * 0.55);
      k.head(v, o, s, CELL.mum[(r() * 4) | 0], { col: old ? [g * 0.55, g * 0.45, g * 0.36] : bud ? [g * 0.8, g * 0.85, g * 0.6] : [g, g * (0.93 + 0.1 * r()), g], ao: (0.5 + 0.5 * Math.max(0, y)) * (0.45 + 0.55 * Math.min(1, Math.max(0, (f - 0.86) / 0.26))), r: r(), flat: l > 0 });
    }
    return k.build(0.4);
  },
  pansy(l) { // a strip of six bedding plants
    const k = new Kit(), r = mulberry(13);
    for (let p = 0; p < 6; p++) { const c = V((p % 3 - 1) * 0.2 + (r() - 0.5) * 0.04, 0, (p >> 1 & 1 ? 0.09 : -0.09) + (r() - 0.5) * 0.04), kind = r() < 0.72 ? [0, 1, 3][(r() * 3) | 0] : 2;
      for (let i = 0; i < L3(l, 11, 4, 1); i++) { const d = rndDir(r, 0.1), s = L3(l, 0.085, 0.13, 0.2), up = d.clone().add(V(0, 0.2, 0)).normalize(), g = 0.8 + r() * 0.5; k.card(c.clone().addScaledVector(d, 0.02), up, UP.clone().addScaledVector(d, -0.3).normalize(), s, CELL.cover[0], { col: [g * 1.1, g * 1.25, g], ao: 0.7, r: r(), flex: 0.3, nor: V(d.x * 0.5, 1, d.z * 0.5).normalize() }); }
      for (let i = 0; i < L3(l, 8, 5, 2); i++) { const d = rndDir(r, 0.35), g = 0.85 + r() * 0.3; k.head(c.clone().add(V(d.x * 0.085, 0.075 + d.y * 0.06, d.z * 0.085)), V(d.x * 0.9 + 0.1, 0.55, d.z * 0.9 + 0.3).normalize(), L3(l, 0.027, 0.034, 0.055), CELL.pansy[kind], { col: [g, g, g], ao: 0.95, r: r(), flat: l > 0, own: 0 }); }
    } return k.build(0.2);
  },
  aster(l) { // looser and taller than a mum, small flowers all over, some already gone to seed
    const k = new Kit(), r = mulberry(41), R = 0.3, H = 0.5;
    for (let i = 0, n = L3(l, 80, 26, 6), s = L3(l, 0.13, 0.19, 0.32); i < n; i++) { const d = rndDir(r, -0.3), v = V(d.x * R * 0.8, 0.2 + d.y * (H - 0.22) * 0.8, d.z * R * 0.8), up = d.clone().add(V(r() - 0.5, 0.7, r() - 0.5)).normalize(), g = 0.7 + r() * 0.5; k.card(v.addScaledVector(up, -s * 0.5), up, d, s, CELL.mumLeaf[0], { col: [g * 0.6, g * 0.55, g * 0.42], ao: 0.4 + 0.45 * Math.max(0, d.y), r: r(), flex: 0.6, nor: d }); }
    for (let i = 0, n = L3(l, 180, 70, 22); i < n; i++) { const y = 1 - 1.02 * (i + 0.5) / n, a = i * 2.39996, q = Math.sqrt(Math.max(0, 1 - y * y)), f = 0.9 + r() * 0.24, d = V(Math.cos(a) * q, y, Math.sin(a) * q), v = V(d.x * R * f, 0.2 + d.y * (H - 0.2) * f, d.z * R * f), o = d.clone().add(V((r() - 0.5) * 0.7, 0.35, (r() - 0.5) * 0.7)).normalize(), g = 0.75 + r() * 0.4, seed = r() < 0.12; k.head(v, o, L3(l, 0.022, 0.033, 0.06) * (0.8 + r() * 0.4), CELL.mum[(r() * 4) | 0], { col: seed ? [g * 0.5, g * 0.42, g * 0.3] : [g, g, g], ao: 0.62 + 0.38 * Math.max(0, y), r: r(), flat: l > 0, own: seed ? 0 : 1 }); }
    return k.build(0.6);
  },
  rose(l) { // low shrub rose: small dark leaves on arching shoots, crimson flowers here and there
    const k = new Kit(), r = mulberry(47), R = 0.42, H = 0.6, DARK = [0.2, 0.36, 0.24], WINE = [0.36, 0.17, 0.2];
    if (l < 2) for (let i = 0; i < (l ? 5 : 12); i++) { const e = rndDir(r, 0.35); k.tube(arc(V(e.x * 0.06, 0, e.z * 0.06), V(e.x * 0.8, 1, e.z * 0.8).normalize(), H * (0.8 + 0.3 * r()), -0.35, l ? 2 : 4), 0.005, 0.002, [0.2, 0.16, 0.09], 3, 0.4, 0.7); }
    for (let i = 0, n = L3(l, 300, 80, 18), s = L3(l, 0.085, 0.155, 0.3); i < n; i++) { const d = rndDir(r, -0.4), f = (i % 4 ? 0.82 + r() * 0.26 : 0.55) * (0.9 + 0.13 * Math.sin(d.x * 6 + 1) * Math.sin(d.z * 7)), v = V(d.x * R * f, 0.28 + d.y * (H - 0.28) * f, d.z * R * f), up = d.clone().add(V((r() - 0.5) * 1.1, 0.25, (r() - 0.5) * 1.1)).normalize(), g = 0.85 + r() * 0.5; k.card(v.addScaledVector(up, -s * 0.5), up, d.clone().add(V(0, 0.4, 0)).normalize(), s, CELL.mumLeaf[0], { col: (r() < 0.12 ? WINE : DARK).map((q) => q * g), ao: (i % 4 ? 0.5 : 0.3) + 0.4 * Math.max(0, d.y), r: r(), flex: 0.6, nor: d, nx: l ? 1 : 2, cup: l ? 0 : 0.12 }); }
    for (let i = 0, n = L3(l, 19, 15, 7); i < n; i++) { const y = 0.95 - 0.95 * (i + 0.5) / n, a = i * 2.39996 + r(), q = Math.sqrt(1 - y * y), f = 0.98 + r() * 0.14, d = V(Math.cos(a) * q, y, Math.sin(a) * q), o = d.clone().add(V((r() - 0.5) * 0.6, 0.5, (r() - 0.5) * 0.6)).normalize(), g = 0.8 + r() * 0.4, v = V(d.x * R * f, 0.28 + d.y * (H - 0.28) * f, d.z * R * f), s = L3(l, 0.031, 0.036, 0.055) * (0.75 + 0.45 * r()); for (let c = 0; c < (l ? 1 : 2); c++) k.head(v.clone().addScaledVector(o, c * 0.007), o, s * (1 - 0.42 * c), CELL.mum[(r() * 4) | 0], { col: [0.4 * g, 0.02 * g, 0.045 * g], ao: 0.95 - 0.2 * c, r: r(), flat: l > 0, own: 0 }); }
    return k.build(0.6);
  },
  lily(l) { // day lilies in autumn: a fountain of strap leaves, green with some gone straw
    const k = new Kit(), r = mulberry(48), n = L3(l, 110, 26, 8); for (let i = 0; i < n; i++) { const a = i * 2.39996 + r() * 0.5, o = V(Math.cos(a), 0, Math.sin(a)), t = r(), lean = 0.3 + t * 1.3, h = 0.44 + r() * 0.24, up = V(o.x * lean, 1, o.z * lean).normalize(), st = r(), g = 0.75 + r() * 0.5, c = st < 0.14 ? [1.3, 0.72, 0.6] : st < 0.36 ? [0.85, 0.6, 0.4] : [0.46, 0.5, 0.36]; k.card(V(o.x * r() * 0.07, 0, o.z * r() * 0.07), up, o.clone().negate().addScaledVector(V(-o.z, 0, o.x), (r() - 0.5) * 0.7).normalize(), h, l ? CELL.blades[0] : CELL.blade[i % 8], { w: L3(l, 0.027, 0.17, 0.32), col: c.map((q) => q * g), own: 0, ao: 0.85, foot0: 0.4, r: r(), flex: 0.9, ny: L3(l, 5, 3, 2), bend: -(1.5 + r() * 1.2), cup: l ? 0 : 0.2, nor: up.clone().addScaledVector(o, 0.5).normalize() }); }
    return k.build(0.5);
  },
  sedum(l) { // stonecrop: flat heads turned rust over pale fleshy leaves
    const k = new Kit(), r = mulberry(42), n = L3(l, 19, 13, 7);
    for (let i = 0; i < n; i++) { const q = Math.sqrt((i + 0.4) / n), a = i * 2.39996, o = V(Math.cos(a), 0, Math.sin(a)), lean = q * 0.55, up = V(o.x * lean, 1, o.z * lean).normalize(), h = 0.4 * (0.86 + r() * 0.22) * (1 - 0.16 * q), foot = o.clone().multiplyScalar(q * 0.09), top = foot.clone().addScaledVector(up, h), g = 0.8 + r() * 0.35;
      if (l < 2) k.tube([foot, top], 0.005, 0.004, [0.3, 0.32, 0.16], 3, 0.4, 0.6);
      for (let j = 0; j < L3(l, 6, 2, 1); j++) { const b = j * 2.4 + r(), e = V(Math.cos(b), 0.35, Math.sin(b)).normalize(), s = L3(l, 0.075, 0.14, 0.24); k.card(foot.clone().addScaledVector(up, h * (0.2 + 0.6 * (j + 0.5) / L3(l, 6, 2, 1))), e, UP, s, CELL.hydLeaf[0], { w: s * 0.8, col: [g * 1.0, g * 1.12, g * 2.3], ao: 0.4 + 0.07 * j, r: r(), flex: 0.4 }); }
      const m = L3(l, 9, 3, 1), R = 0.058 * (0.8 + r() * 0.4); for (let j = 0; j < m; j++) { const b = j * 2.39996, p = R * Math.sqrt(j / m), c = 0.72 + r() * 0.5; k.head(top.clone().add(V(Math.cos(b) * p, 0.012 - p * 0.25, Math.sin(b) * p)), UP.clone().add(V(Math.cos(b) * p * 8, 0, Math.sin(b) * p * 8)).normalize(), L3(l, 0.024, 0.042, 0.075), CELL.mum[(r() * 4) | 0], { col: [c, c * (0.9 + r() * 0.2), c], ao: 0.95 - 0.3 * p / R, r: r(), flat: l > 0 }); }
    }
    return k.build(0.5);
  },
  kale(l) { // ornamental cabbage: a rosette, blue-green outside, coloured heart
    const k = new Kit(), r = mulberry(43), n = L3(l, 30, 15, 7); for (let i = 0; i < n; i++) { const t = i / n, a = i * 2.39996, o = V(Math.cos(a), 0, Math.sin(a)), el = 0.12 + 1.15 * t ** 1.3, up = o.clone().multiplyScalar(Math.cos(el)).add(V(0, Math.sin(el), 0)).normalize(), h = L3(l, 0.135, 0.16, 0.2) * (1.05 - 0.55 * t) * (0.85 + r() * 0.25), g = 0.8 + r() * 0.35, heart = t > 0.42;
      k.card(o.clone().multiplyScalar(0.035 * (1 - t)).add(V(0, 0.06 + 0.05 * t, 0)), up, UP.clone().addScaledVector(o, -0.4).normalize(), h, CELL.hydLeaf[0], { w: h * 1.05, col: heart ? [g * (1.9 - 0.5 * (1 - t)), g * 1.35, g * 3.6] : [g * 1.0, g * 1.12, g * 2.6], own: heart ? 1 : 0, ao: 0.6 + 0.4 * t, r: r(), flex: 0.15, nx: 2, ny: L3(l, 3, 2, 1), bend: -0.7, cup: 0.16 }); }
    return k.build(0.25);
  },
  coral(l) { // coral bells: a low mound of round leaves, burgundy, caramel or lime; a mat where they stand close
    const k = new Kit(), r = mulberry(44), n = L3(l, 46, 20, 7); for (let i = 0; i < n; i++) { const q = Math.sqrt((i + 0.5) / n), a = i * 2.39996 + r() * 0.4, o = V(Math.cos(a), 0, Math.sin(a)), t = UP.clone().addScaledVector(o, 0.25 + q * 0.75).add(V(r() - 0.5, 0, r() - 0.5).multiplyScalar(0.5)).normalize(), up = o.clone().addScaledVector(t, -o.dot(t)).normalize(), s = L3(l, 0.085, 0.13, 0.22) * (0.8 + r() * 0.45), g = 0.7 + r() * 0.6;
      k.card(V(o.x * q * 0.19, 0.17 * (1 - 0.62 * q * q) + r() * 0.03, o.z * q * 0.19).addScaledVector(up, -s * 0.5), up, t, s, CELL.hydLeaf[0], { w: s * 1.12, col: [g, g, g], own: 1, ao: 0.5 + 0.5 * (1 - q * 0.5) * (0.6 + 0.4 * r()), r: r(), flex: 0.3, nx: l ? 1 : 2, ny: 1, cup: l ? 0 : 0.12 }); }
    if (l === 0) for (let i = 0; i < 5; i++) { const a = r() * 6.283, d = V(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).normalize(); k.tube(arc(V(d.x * 0.1, 0.1, d.z * 0.1), d, 0.24 + r() * 0.12, 0.2, 3), 0.0018, 0.001, [0.3, 0.16, 0.1], 3, 1, 0.9); }
    return k.build(0.3);
  },
  tuft(l) { // the lawn's own blades leaning over the edge of a bed, 0.3 m along
    const k = new Kit(), r = mulberry(45); if (l > 1) return null; for (let i = 0, n = L3(l, 26, 7); i < n; i++) { const a = r() * 6.283, x = (r() - 0.5) * 0.34, z = (r() - 0.5) * 0.12, up = V(Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5 + 0.35).normalize(), h = 0.05 + r() * 0.065, st = r() < 0.16, g = 0.7 + r() * 0.5; k.card(V(x, -0.012, z), up, V(-up.z, 0.2, up.x + 0.01).normalize(), h, l ? CELL.blades[0] : CELL.blade[i % 8], { w: l ? 0.09 : 0.0055 + r() * 0.003, col: st ? [2.2 * g, 1.2 * g, 1.3 * g] : [0.95 * g, 0.95 * g, 0.55 * g], own: 0, ao: 0.85, foot0: 0.4, r: r(), flex: 0.3, nor: up.clone(), ny: l ? 1 : 2, bend: -0.7 }); }
    return k.build(0.1);
  },
  litter(l) { // what the trees and the winter leave on bark: a few leaves, curled, and loose splinters; about a square metre
    const k = new Kit(), r = mulberry(46); if (l > 1) return null;
    for (let i = 0; i < 9; i++) { const a = r() * 6.283, g = 0.6 + r() * 0.7, t = V((r() - 0.5) * 0.7, 1, (r() - 0.5) * 0.7).normalize(), up = V(Math.cos(a), 0, Math.sin(a)); up.addScaledVector(t, -up.dot(t)).normalize(); const c = r(); k.card(V((r() - 0.5) * 1.1, 0.02 + r() * 0.012, (r() - 0.5) * 1.1), up, t, 0.075 + r() * 0.055, CELL.maple[0], { col: c < 0.3 ? [g * 0.95, g * 1.9, g * 0.9] : c < 0.5 ? [g * 0.75, g * 0.8, g * 0.8] : [g * 0.42, g * 0.85, g * 1.1], own: 0, ao: 0.95, r: r(), tr: 0.4, flex: 0, nx: l ? 1 : 2, ny: l ? 1 : 2, bend: l ? 0 : 0.6, cup: l ? 0 : 0.12, nor: null }); }
    if (!l) for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = V(Math.cos(a), (r() - 0.4) * 0.5, Math.sin(a)).normalize(), g = 0.6 + r() * 0.75, c = r(), w = c < 0.3 ? [0.27, 0.21, 0.15] : c < 0.45 ? [0.2, 0.185, 0.165] : [0.12, 0.076, 0.046]; k.chip(V((r() - 0.5) * 1.15, 0.004 + r() * 0.012, (r() - 0.5) * 1.15), d, 0.025 + r() ** 3 * 0.07, 0.009 + r() * 0.016, 0.004 + r() * 0.006, w.map((q) => q * g)); }
    return k.build(0.1);
  },
  // late October: a dense crown of overlapping rings, every leaf arching over from its own stalk; most have gone dull yellow and tan, some are green yet, a few of the outermost lie flat
  hosta(l) {
    const k = new Kit(), r = mulberry(14), GREEN = [0.115, 0.155, 0.052], OLIVE = [0.21, 0.2, 0.066], YELLOW = [0.4, 0.31, 0.105], TAN = [0.33, 0.225, 0.125];
    // [leaves, stalk's reach, height of the leaf's foot, rise of the leaf (radians), length]
    L3(l, [[7, 0.13, 0.055, -0.05, 0.2], [10, 0.13, 0.12, 0.3, 0.225], [9, 0.085, 0.17, 0.62, 0.205], [6, 0.045, 0.19, 0.98, 0.165]], [[9, 0.13, 0.09, 0.16, 0.24], [8, 0.09, 0.155, 0.5, 0.235], [4, 0.045, 0.18, 0.95, 0.19]], [[6, 0.1, 0.1, 0.25, 0.3], [3, 0.05, 0.17, 0.8, 0.26]]).forEach(([n, R, H, el0, L], ring) => {
      for (let i = 0; i < n; i++) {
        const a = (i + 0.36 * (r() - 0.5)) / n * 6.283 + ring * 1.3, o = V(Math.cos(a), 0, Math.sin(a)), el = el0 + 0.22 * (r() - 0.5), out = ring === 0, h = L * (0.84 + 0.32 * r()), foot = o.clone().multiplyScalar(R * (0.85 + 0.3 * r())).add(V(0, H * (0.85 + 0.3 * r()), 0));
        const up = o.clone().multiplyScalar(Math.cos(el)).add(V(0, Math.sin(el), 0)).applyAxisAngle(UP, 0.4 * (r() - 0.5)).normalize(), q = r(), c = out ? (q < 0.75 ? TAN : YELLOW) : ring === 1 ? (q < 0.32 ? TAN : q < 0.62 ? YELLOW : q < 0.85 ? OLIVE : GREEN) : q < 0.12 ? TAN : q < 0.42 ? YELLOW : q < 0.72 ? OLIVE : GREEN, g = 0.85 + 0.3 * r();
        if (!l) k.tube([V(o.x * 0.015, 0, o.z * 0.015), foot.clone().multiplyScalar(0.55).add(V(0, H * 0.22, 0)), foot.clone().addScaledVector(up, h * 0.1)], 0.0042, 0.0032, [c[0] * 0.55, c[1] * 0.6, c[2] * 0.6], 3, 0.2, 0.6);
        k.card(foot, up, UP.clone().addScaledVector(o, -0.35).applyAxisAngle(up, 0.5 * (r() - 0.5)).normalize(), h, CELL.hosta[c === TAN || (c === YELLOW && r() < 0.4) ? 0 : 1], { w: h * 0.86, col: c.map((v) => v * g), ao: Math.min(1, 0.6 + 0.14 * ring + (l ? 0.1 : 0)), r: r(), tr: 0.4, flex: 0.4, own: 1, nx: l > 1 ? 1 : 2, ny: L3(l, 5, 3, 2), bend: (out ? 0.35 : 0.95) + 0.5 * r(), cup: out ? 0.02 : 0.07 });
      } });
    return k.build(0.4);
  },
  cover(l) { // pachysandra mat, about 1.0 x 0.55 m
    const k = new Kit(), r = mulberry(15), n = L3(l, 130, 44, 12), s = L3(l, 0.105, 0.17, 0.3); for (let i = 0; i < n; i++) { const x = r() * 2 - 1, z = r() * 2 - 1, e = Math.max(Math.abs(x), Math.abs(z)) ** 3, low = i % 3 === 0, y = (low ? 0.07 : 0.14 + r() * 0.05) * (1 - 0.45 * e), t = V((r() - 0.5) * 0.7 + x * 0.35 * e, 1, (r() - 0.5) * 0.7 + z * 0.5 * e).normalize(), g = 0.7 + r() * 0.55, a = r() * 6.283, up = V(Math.cos(a), 0, Math.sin(a)); up.addScaledVector(t, -up.dot(t)).normalize(); k.card(V(x * 0.5, y, z * 0.27).addScaledVector(up, -s / 2), up, t, s, CELL.cover[0], { col: [g, g, g * 0.95], ao: low ? 0.4 : 0.9, r: r(), flex: 0.25, nor: t }); }
    return k.build(0.3);
  },
  chips(l) { // loose bark and a few leaves on top of the mulch texture, one square metre
    const k = new Kit(), r = mulberry(16); if (l) return null; for (let i = 0; i < 150; i++) { const a = r() * 6.283, d = V(Math.cos(a), (r() - 0.35) * 0.5, Math.sin(a)).normalize(), g = 0.55 + r() * 0.75, big = r() ** 3, w = r() < 0.12 ? [0.25, 0.17, 0.115] : [0.13, 0.072, 0.048]; k.chip(V((r() - 0.5) * 1.05, 0.004 + r() * 0.012, (r() - 0.5) * 1.05), d, 0.022 + big * 0.055, 0.009 + r() * 0.014, 0.004 + r() * 0.005, w.map((q) => q * g)); }
    for (let i = 0; i < 5; i++) { const a = r() * 6.283, g = 0.75 + r() * 0.6, t = V((r() - 0.5) * 0.5, 1, (r() - 0.5) * 0.5).normalize(), up = V(Math.cos(a), 0, Math.sin(a)); up.addScaledVector(t, -up.dot(t)).normalize(); k.card(V((r() - 0.5), 0.022, (r() - 0.5)), up, t, 0.13, CELL.maple[0], { col: r() < 0.5 ? [g * 1.3, g * 2.4, g] : [g, g, g], ao: 0.95, r: r(), tr: 0.4, flex: 0, nx: 2, ny: 2, bend: 0.5, cup: 0.1, nor: null }); }
    return k.build(0.1);
  },
  creeper(l) { // Boston ivy, a flat mat on a wall: z is out of the wall, y up it; about 0.8 m across. The leaves are the same size at every density.
    const k = new Kit(), r = mulberry(17), n = L3(l, 3, 2, 1);
    for (let i = 0; i < n; i++) { const top = i === n - 1, a = (r() - 0.5) * 0.5, up = V(Math.sin(a), Math.cos(a), 0.03).normalize(), s = 0.82 - 0.06 * (n - 1 - i), g = top ? 1 : 0.5; k.card(V((r() - 0.5) * 0.2 * (n > 1), (r() - 0.5) * 0.2 * (n > 1) - s * 0.5, 0.008 + 0.014 * i), up, V((r() - 0.5) * 0.12, 0.05, 1).normalize(), s, CELL.ivy[0], { w: s * (i % 2 ? -1 : 1), col: [g, g, g], ao: top ? 0.95 : 0.55, r: r(), own: 1, flex: 0.2, tr: 0.5, nor: V((r() - 0.5) * 0.3, 0.2, 1).normalize() }); }
    if (!l) for (let i = 0; i < 26; i++) { const a = Math.PI + (r() - 0.5) * 1.1, up = V(Math.sin(a), Math.cos(a), 0.2 + r() * 0.4).normalize(), g = 0.6 + r() * 0.5, q = Math.sqrt(r()) * 0.3, e = r() * 6.283; k.card(V(Math.cos(e) * q, Math.sin(e) * q + 0.05, 0.035 + r() * 0.03), up, V((r() - 0.5) * 0.5, 0.45, 1).normalize(), 0.085 + r() * 0.045, CELL.ivy1[r() < 0.6 ? 0 : 1], { col: [g, g, g], ao: 0.95, r: r(), own: 1, flex: 0.6, cup: 0 }); }
    return k.build(1);
  },
  runner(l) { // a shoot that has left the mat, hanging or climbing: foot at the origin, 0.55 m along y
    const k = new Kit(), r = mulberry(18); for (let i = 0; i < (l ? 1 : 2); i++) k.card(V(0, 0, 0.012 + i * 0.012), V(i * 0.35, 1, 0.05).normalize(), V(0, 0.05, 1).normalize(), i ? 0.4 : 0.55, CELL.runner[i], { ao: 0.95, r: r(), own: 1, flex: 0.45, tr: 0.6, ny: l ? 1 : 2, bend: l ? 0 : -0.15, nor: V(0, 0.2, 1).normalize() });
    return k.build(0.6);
  },
  stock(l) { // the old bare stems at the foot of the wall, forking as they rise
    const k = new Kit(), r = mulberry(19), bark = [0.19, 0.145, 0.105]; if (l > 1) return null; for (let i = 0; i < (l ? 3 : 6); i++) { let x = (r() - 0.5) * 0.16, p = [V(x * 0.4, -0.05, 0.05)]; const lean = (r() - 0.5) * 0.5; for (let q = 1; q <= (l ? 2 : 5); q++) p.push(V(x + lean * q / (l ? 2 : 5) * 0.8 + (r() - 0.5) * 0.07, 1.15 * q / (l ? 2 : 5) * (0.75 + 0.05 * i), 0.016)); k.tube(p, 0.017 - i * 0.0018, 0.006, bark, 3, 0, 0.6); }
    return k.build(1);
  },
};
