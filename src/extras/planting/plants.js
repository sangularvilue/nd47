// Plant geometry: every plant is a set of cards cut from one atlas (assets/planting/plants.webp), grown at three densities.
// Attributes: normal = way out of the plant (soft shading), color = tint, aC = card centre + sway weight, aV = [inner shade, random, light let through, takes the plant's own colour]
import * as THREE from 'three';
import { mulberry } from '../../geo.js';

// atlas cells: [column, row] with the part of the cell that is used (u0, v0 top, u1, v1 bottom)
const C4 = (c, r, a = 0, b = 0, d = 1, e = 1) => [(c + a) / 4, 1 - (r + e) / 4, (c + d) / 4, 1 - (r + b) / 4, (d - a) / (e - b)];
const Q = (c, r, k) => C4(c, r, (k % 2) * 0.5 + 0.004, (k >> 1) * 0.5 + 0.004, (k % 2) * 0.5 + 0.496, (k >> 1) * 0.5 + 0.496);
export const CELL = {
  yew: [C4(0, 0, 0.27, 0.13, 0.84), C4(1, 0, 0.25, 0.13, 0.84)], box: [C4(2, 0, 0, 0.2, 0.86, 0.98), C4(3, 0, 0, 0.26, 0.9, 0.98)], bush: [C4(0, 1, 0.09, 0.05, 0.84), C4(1, 1, 0.12, 0.05, 0.88)],
  hydLeaf: [C4(2, 1, 0.14, 0.24, 0.9)], panicle: [C4(3, 1, 0.04, 0.05, 0.96)], mum: [0, 1, 2, 3].map((k) => Q(0, 2, k)), pansy: [0, 1, 2, 3].map((k) => Q(1, 2, k)), mumLeaf: [C4(2, 2, 0.2, 0.08, 0.86)],
  blade: Array.from({ length: 8 }, (_, k) => C4(3, 2, k / 8 + 0.004, 0.002, (k + 1) / 8 - 0.004, 0.998)), blades: [C4(3, 2)], plume: Array.from({ length: 4 }, (_, k) => C4(0, 3, k / 4 + 0.005, 0.002, (k + 1) / 4 - 0.005, 0.998)), plumes: [C4(0, 3)],
  ivy: [C4(1, 3, 0.05, 0.03, 0.95, 0.97)], ivy1: [0, 1, 2, 3].map((k) => Q(2, 3, k)), hosta: [Q(3, 3, 0), Q(3, 3, 1)], cover: [Q(3, 3, 2)], maple: [Q(3, 3, 3)],
};
const SOLID = [(0 + 0.262) / 4, 1 - (2 + 0.13) / 4, (0 + 0.268) / 4, 1 - (2 + 0.12) / 4, 1];       // a plain spot on a petal: stems and bark chips take their colour from the vertices
const DENSE = { yew: C4(0, 0, 0.42, 0.42, 0.68, 0.72), box: C4(3, 0, 0.36, 0.45, 0.62, 0.72) };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
class Kit {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.k = []; this.v = []; }
  vert(p, n, u, v, col, cen, flex, a) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.c.push(col[0], col[1], col[2]); this.k.push(cen.x, cen.y, cen.z, flex); this.v.push(...a); }
  // a card with its foot at `foot`, running along `up`, facing `out`; nx, ny subdivide it, bend curls the tip away from `out`, cup folds it along the midrib
  card(foot, up, out, h, cell, { w = h * cell[4], col = [1, 1, 1], ao = 1, r = 0, tr = 1, own = 0, flex = 1, nor = null, nx = 1, ny = 1, bend = 0, cup = 0 } = {}) {
    const side = up.clone().cross(out).normalize(), face = side.clone().cross(up).normalize(), P = [], cen = foot.clone().addScaledVector(up, h * 0.5), N = nor || face;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const s = i / nx - 0.5, t = j / ny, th = bend * t, y = bend ? Math.sin(th) / bend : t, z = bend ? -(1 - Math.cos(th)) / bend : 0;
      const q = foot.clone().addScaledVector(up, y * h).addScaledVector(face, z * h + Math.abs(s) * 2 * cup * w).addScaledVector(side, s * w), nn = nor ? N : N.clone().multiplyScalar(Math.cos(th)).addScaledVector(up, Math.sin(th)).addScaledVector(side, -s * cup * 3).normalize();
      P.push([q, nn, cell[0] + (cell[2] - cell[0]) * (s + 0.5), cell[1] + (cell[3] - cell[1]) * t]);
    }
    const a = [ao, r, tr, own], X = nx + 1; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (const k of [0, 1, X + 1, 0, X + 1, X]) { const e = P[j * X + i + k]; this.vert(e[0], e[1], e[2], e[3], col, cen, flex, a); }
  }
  // flower head: a shallow dome of four facets
  head(c, out, R, cell, o) { const t = Math.abs(out.y) < 0.9 ? UP.clone().cross(out).normalize() : V(1, 0, 0), b = out.clone().cross(t), a = [o.ao, o.r, 0.5, o.own ?? 1], P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [c.clone().addScaledVector(t, x * R).addScaledVector(b, y * R).addScaledVector(out, -R * 0.42), cell[0] + (cell[2] - cell[0]) * (x + 1) / 2, cell[1] + (cell[3] - cell[1]) * (y + 1) / 2]);
    if (o.flat) { for (const k of [0, 1, 2, 0, 2, 3]) this.vert(P[k][0], out, P[k][1], P[k][2], o.col, c, 0.6, a); return; }
    const m = [c.clone().addScaledVector(out, R * 0.12), (cell[0] + cell[2]) / 2, (cell[1] + cell[3]) / 2]; for (let k = 0; k < 4; k++) for (const e of [P[k], P[(k + 1) % 4], m]) this.vert(e[0], out, e[1], e[2], o.col, c, 0.6, a); }
  // tapering stem along a list of points
  tube(pts, r0, r1, col, sides = 3, flex = 0.5, ao = 0.8) { const uv = [(SOLID[0] + SOLID[2]) / 2, (SOLID[1] + SOLID[3]) / 2]; let prev = null; pts.forEach((p, i) => { const d = (pts[i + 1] || p).clone().sub(pts[i - 1] || pts[0]).normalize(), t = d.clone().cross(Math.abs(d.x) < 0.9 ? V(1) : V(0, 0, 1)).normalize(), b = d.clone().cross(t), r = r0 + (r1 - r0) * i / (pts.length - 1), ring = Array.from({ length: sides }, (_, k) => { const a = k / sides * 6.283, n = t.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a)); return [p.clone().addScaledVector(n, r), n]; });
    if (prev) for (let k = 0; k < sides; k++) { const a = prev[k], c = prev[(k + 1) % sides], e = ring[k], f = ring[(k + 1) % sides]; for (const q of [a, c, f, a, f, e]) this.vert(q[0], q[1], ...uv, col, q[0], flex, [ao, 0.5, 0, 0]); } prev = ring; }); }
  chip(c, d, l, w, t, col) { // splinter of bark
    const uv = [(SOLID[0] + SOLID[2]) / 2, (SOLID[1] + SOLID[3]) / 2], s = d.clone().cross(UP).normalize(), n = s.clone().cross(d).normalize(), P = (a, b, h) => c.clone().addScaledVector(d, a * l / 2).addScaledVector(s, b * w / 2).addScaledVector(n, h * t), T = [P(-1, -0.5, 1), P(-0.8, 0.6, 1), P(0.9, 0.9, 0.8), P(1, -0.35, 0.9)], B = [P(-1, -0.6, 0), P(-0.85, 0.75, 0), P(0.95, 1, 0), P(1.05, -0.5, 0)];
    const q = (a, b, e, f, k) => { const nn = b.clone().sub(a).cross(e.clone().sub(a)).normalize(); if (nn.dot(a.clone().add(e).multiplyScalar(0.5).sub(c)) < 0) nn.negate(); for (const x of [a, b, e, a, e, f]) this.vert(x, nn, ...uv, col.map((v) => v * k), c, 0, [1, 0.5, 0, 0]); };
    q(T[0], T[1], T[2], T[3], 1); q(B[0], B[1], T[1], T[0], 0.7); q(B[1], B[2], T[2], T[1], 0.7); q(B[2], B[3], T[3], T[2], 0.7); q(B[3], B[0], T[0], T[3], 0.7); }
  build(top) { const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); f('position', this.p, 3); f('normal', this.n, 3); f('uv', this.u, 2); f('color', this.c, 3); f('aC', this.k, 4); f('aV', this.v, 4); g.userData = { tris: this.p.length / 9, top }; return g; }
}

// a clipped body: superellipsoid (p high = boxy) of half sizes a, c and height H, optionally drawn in towards the top
function body(a, H, c, p, taper = 0) {
  const cy = H * 0.46, up = H - cy, dn = cy * 1.02;
  return (d) => { // direction -> [point, normal, how far up]
    const ry = d.y > 0 ? up : dn, q = d.y > 0 ? p : 9, r = (Math.abs(d.x / a) ** q + Math.abs(d.y / ry) ** q + Math.abs(d.z / c) ** q) ** (-1 / q), v = d.clone().multiplyScalar(r), s = (x, k) => Math.sign(x) * Math.abs(x / k) ** (q - 1) / k, n = V(s(v.x, a), s(v.y, ry), s(v.z, c)).normalize(), t = Math.max(0, (v.y + cy) / H);
    if (taper) { const k = 1 - taper * t ** 1.25; v.x *= k; v.z *= k; n.y += taper * a / H * 1.2; n.normalize(); }
    const w = 1 + 0.018 * Math.sin(v.x * 9 + v.y * 7) + 0.016 * Math.sin(v.z * 11 - v.y * 6 + 2); v.x *= w; v.z *= w; v.y = v.y * w + cy; return [v, n, t];
  };
}
function clipped(kit, rng, fn, dims, n, size, cells, dense, tint, { skip = 1, core = true, coreIn = 0.085, coreCol = 0.16, open = 0.3 } = {}) {
  const [a, H, c] = dims, A = [4 * a * c, 4 * a * H * 0.5, 4 * c * H * 0.5, 0], sum = A[0] + A[1] * 2 + A[2] * 2;
  if (core) { const g = new THREE.IcosahedronGeometry(1, skip), P = g.attributes.position; for (let i = 0; i < P.count; i += 3) { const tr = [0, 1, 2].map((k) => { const [v, nn] = fn(V(P.getX(i + k), P.getY(i + k), P.getZ(i + k))); v.addScaledVector(nn, -Math.min(coreIn, 0.6 * Math.hypot(v.x, v.z))); v.y = Math.max(-0.02, v.y); return [v, nn]; }), uv = [[0, 0], [1, 0], [0.5, 1]], cen = tr[0][0].clone().add(tr[1][0]).add(tr[2][0]).divideScalar(3); tr.forEach(([v, nn], k) => kit.vert(v, nn, dense[0] + (dense[2] - dense[0]) * uv[k][0], dense[1] + (dense[3] - dense[1]) * uv[k][1], tint.map((q) => q * (skip < 3 && n < 120 ? 0.5 : coreCol)), cen, 0.1, [0.35 + 0.4 * Math.min(1, v.y / H), 0.5, 0.2, 1])); } }
  for (let i = 0; i < n; i++) {
    let q = rng() * sum, d; const x = rng() * 2 - 1, y = rng() * 2 - 1; // a point on the bounding box, by area, sends the ray
    if (q < A[0]) d = V(x * a, H * 0.54, y * c); else if ((q -= A[0]) < A[1] * 2) d = V(x * a, y * H * 0.5, q < A[1] ? c : -c); else d = V(q - A[1] * 2 < A[2] ? a : -a, y * H * 0.5, x * c);
    const [v, nn, t] = fn(d.normalize()); if (v.y < 0.03) continue; const s = size * (0.78 + rng() * 0.45), t1 = V(rng() - 0.5, rng() * 0.9 - 0.12, rng() - 0.5).cross(nn).normalize().cross(nn).negate().normalize(), ang = open + rng() * 0.45;
    const up = t1.multiplyScalar(Math.cos(ang)).addScaledVector(nn, Math.sin(ang)).normalize(), out = nn.clone().addScaledVector(up, -nn.dot(up)).normalize(), foot = v.clone().addScaledVector(up, -s * 0.62).addScaledVector(nn, (rng() - 0.6) * 0.035), k = 0.8 + rng() * 0.38;
    kit.card(foot, up, out, s, cells[(rng() * cells.length) | 0], { col: tint.map((q2) => q2 * k), ao: (0.5 + 0.5 * Math.min(1, v.y / (H * 0.5))) * (0.82 + 0.18 * nn.y), r: rng(), tr: 0.55, own: 1, flex: 0.25, nor: nn });
  }
}
const rndDir = (rng, y0 = -0.1) => { const a = rng() * 6.283, y = y0 + (1 - y0) * rng(), q = Math.sqrt(Math.max(0, 1 - y * y)); return V(Math.cos(a) * q, y, Math.sin(a) * q); };
const arc = (p, d, L, sag, n) => { const o = [p.clone()], v = d.clone(); for (let i = 0; i < n; i++) { v.y -= sag / n; v.normalize(); o.push(o[i].clone().addScaledVector(v, L / n)); } return o; };

// each returns the geometry for level l = 0 close, 1 middle, 2 far
const L3 = (l, ...a) => a[l];
export const MAKERS = {
  yew(l) { const k = new Kit(), r = mulberry(5), D = [0.76, 1.02, 0.64], f = body(...D, 3.1); clipped(k, r, f, D, L3(l, 2100, 480, 90), L3(l, 0.118, 0.215, 0.43), CELL.yew, DENSE.yew, [1, 1, 1], { skip: L3(l, 4, 3, 2) }); return k.build(1); },
  hedge(l) { const k = new Kit(), r = mulberry(6), D = [0.76, 0.96, 0.42], f = body(...D, 6); clipped(k, r, f, D, L3(l, 2100, 470, 88), L3(l, 0.118, 0.215, 0.43), CELL.yew, DENSE.yew, [1, 1, 1], { skip: L3(l, 4, 3, 2) }); return k.build(1); },
  cone(l) { const k = new Kit(), r = mulberry(7), D = [0.52, 2.15, 0.52], f = body(...D, 3, 0.8); clipped(k, r, f, D, L3(l, 2300, 520, 100), L3(l, 0.122, 0.22, 0.44), CELL.yew, DENSE.yew, [1.05, 1.06, 0.95], { skip: L3(l, 4, 3, 2) }); return k.build(2); },
  ball(l) { const k = new Kit(), r = mulberry(8), D = [0.42, 0.66, 0.42], f = body(...D, 2.3); clipped(k, r, f, D, L3(l, 1050, 230, 50), L3(l, 0.092, 0.172, 0.33), CELL.box, DENSE.box, [0.62, 0.66, 0.66], { skip: L3(l, 3, 2, 1), coreIn: 0.065, coreCol: 0.2, open: 0.35 }); return k.build(0.7); },
  euonymus(l) {
    const k = new Kit(), r = mulberry(9), a = 0.82, H = 1.42, n = L3(l, 460, 135, 36), s = L3(l, 0.235, 0.38, 0.66), bark = [0.3, 0.25, 0.19];
    if (l < 2) for (let i = 0; i < (l ? 7 : 16); i++) { const e = rndDir(r, 0.45), p = arc(V(e.x * 0.12, 0, e.z * 0.12), V(e.x * 0.75, 1, e.z * 0.75).normalize(), H * (0.62 + r() * 0.25), -0.2, l ? 2 : 4); k.tube(p, 0.014, 0.005, bark, 3, 0.3, 0.6); if (!l) for (let q = 0; q < 2; q++) k.tube(arc(p[2], V(r() - 0.5, 0.8, r() - 0.5).normalize(), 0.42, 0, 2), 0.007, 0.003, bark, 3, 0.4, 0.6); }
    for (let i = 0; i < n; i++) {
      const inn = i % 4 === 0 ? 0.62 : 1, d = rndDir(r, -0.72), lump = 0.9 + 0.13 * Math.sin(d.x * 7 + 1) * Math.sin(d.z * 6 + d.y * 5), v = V(d.x * a * inn * lump, H * 0.54 + d.y * H * 0.46 * inn * lump, d.z * a * inn * lump), up = d.clone().multiplyScalar(0.75).add(V((r() - 0.5) * 0.9, 0.45 + r() * 0.35, (r() - 0.5) * 0.9)).normalize(), out = d.clone().add(V(r() - 0.5, 0.6 + r() * 0.5, r() - 0.5)).normalize();
      const g = 0.72 + r() * 0.42, low = d.y < 0 && r() < 0.35; k.card(v.addScaledVector(up, -s * 0.6), up, out, s * (0.8 + r() * 0.4), CELL.bush[i & 1], { col: low ? [g * 0.8, g * 1.7, g * 0.9] : [g, g, g], ao: inn < 1 ? 0.45 : 0.55 + 0.45 * Math.min(1, v.y / 0.8), r: r(), own: 1, flex: 0.8, nor: d, nx: l ? 1 : 2, cup: l ? 0 : 0.12 });
    } return k.build(1.5);
  },
  hydrangea(l) {
    const k = new Kit(), r = mulberry(10), R = 0.62, H = 1.12;
    if (l < 2) for (let i = 0; i < (l ? 6 : 13); i++) { const e = rndDir(r, 0.55); k.tube(arc(V(e.x * 0.1, 0, e.z * 0.1), V(e.x * 0.6, 1, e.z * 0.6).normalize(), H * 0.85, 0.1, 3), 0.009, 0.005, [0.36, 0.27, 0.17], 3, 0.4, 0.6); }
    const n = L3(l, 105, 46, 16), s = L3(l, 0.34, 0.44, 0.62); for (let i = 0; i < n; i++) { const d = rndDir(r, -0.45), v = V(d.x * R * 0.82, H * 0.5 + d.y * H * 0.33, d.z * R * 0.82), up = d.clone().add(V((r() - 0.5) * 0.7, 0.15 - r() * 0.5, (r() - 0.5) * 0.7)).normalize(), g = 0.72 + r() * 0.5, br = r() < 0.2; k.card(v.addScaledVector(up, -s * 0.5), up, d.clone().add(V(0, 0.9, 0)).normalize(), s * (0.75 + r() * 0.4), CELL.hydLeaf[0], { col: br ? [g * 1.1, g * 0.72, g * 0.6] : [g, g, g], ao: 0.45 + 0.55 * Math.min(1, v.y / 0.8), r: r(), flex: 0.8, nx: l ? 1 : 2, ny: l ? 1 : 2, bend: 0.6, cup: 0.1 }); }
    for (let i = 0, m = L3(l, 26, 24, 13); i < m; i++) { // papery heads, each three crossed cards so it is round from any side
      const y = 1 - 0.95 * (i + 0.5) / m, a = i * 2.39996, q = Math.sqrt(1 - y * y), d = V(Math.cos(a) * q, y, Math.sin(a) * q), v = V(d.x * R * 0.9, H * 0.5 + d.y * H * 0.36, d.z * R * 0.9), up = d.clone().multiplyScalar(0.7).add(V(0, 0.75 - 0.3 * q, 0)).normalize(), h = (l === 2 ? 0.34 : 0.23) * (0.8 + r() * 0.4), t = up.clone().cross(V(0.3, 0.1, 1)).normalize(), g = 0.82 + r() * 0.35, warm = 0.9 + r() * 0.2;
      for (let c = 0, cn = l === 0 ? 3 : l === 1 ? 2 : 1; c < cn; c++) k.card(v, up, t.clone().applyAxisAngle(up, c * Math.PI / cn), h, CELL.panicle[0], { w: h * 0.82, col: [g * warm * 1.25, g * 1.2, g * 1.12], ao: 1, r: r(), tr: 0.7, flex: 1.1, nor: d.clone().add(UP).normalize() });
    } return k.build(1.2);
  },
  grass(l) { // feather reed grass: straw leaves, stiff upright seed heads
    const k = new Kit(), r = mulberry(11), out = (a) => V(Math.cos(a), 0, Math.sin(a));
    const n = L3(l, 210, 34, 9); for (let i = 0; i < n; i++) { const a = r() * 6.283, o = out(a), lean = 0.12 + r() * 0.5, h = (0.62 + r() * 0.42) * (l ? 0.92 : 1), st = r(), c = [2.3 + st * 1.9, 1.15 + st * 0.55, 1.3 + st * 0.7], g = 0.55 + r() * 0.45, up = V(o.x * lean, 1, o.z * lean).normalize(), f = V(o.x * r() * 0.13, 0, o.z * r() * 0.13); k.card(f, up, o.clone().negate().addScaledVector(out(a + 1.57), r() - 0.5).normalize(), h, l ? CELL.blades[0] : CELL.blade[i % 8], { w: l ? L3(l, 0, 0.24, 0.46) : 0.019, col: c.map((q) => q * g), ao: 0.8, r: r(), flex: 1.6, ny: l ? 2 : 4, bend: -(0.5 + r() * 1.1), nor: up.clone().addScaledVector(o, 0.8).normalize() }); }
    const m = L3(l, 40, 9, 3); for (let i = 0; i < m; i++) { const a = r() * 6.283, o = out(a), lean = r() * 0.13, h = 1.2 + r() * 0.32, up = V(o.x * lean, 1, o.z * lean).normalize(), g = 0.95 + r() * 0.4, face = out(r() * 6.283); k.card(V(o.x * 0.08 * r(), 0, o.z * 0.08 * r()), up, face, h, l ? CELL.plumes[0] : CELL.plume[i % 4], { w: l ? L3(l, 0, 0.32, 0.5) : 0.1, col: [g * 1.2, g * 1.02, g * 0.78], ao: 1, r: r(), flex: 2, ny: 2, bend: 0.1 + r() * 0.35, nor: up.clone().addScaledVector(face, 0.6).normalize() }); }
    return k.build(1.5);
  },
  mum(l) { // cushion chrysanthemum
    const k = new Kit(), r = mulberry(12), R = 0.27, H = 0.36;
    for (let i = 0, n = L3(l, 95, 30, 7), s = L3(l, 0.12, 0.17, 0.27); i < n; i++) { const d = rndDir(r, -0.25), v = V(d.x * R * 0.82, 0.13 + d.y * (H - 0.15) * 0.82, d.z * R * 0.82), up = d.clone().add(V(r() - 0.5, 0.3, r() - 0.5)).normalize(), g = 0.75 + r() * 0.5; k.card(v.addScaledVector(up, -s * 0.5), up, d, s, CELL.mumLeaf[0], { col: [g, g, g], ao: 0.45 + 0.4 * Math.max(0, d.y), r: r(), flex: 0.3, nor: d }); }
    for (let i = 0, n = L3(l, 230, 90, 26); i < n; i++) { const y = 1 - 0.98 * (i + 0.5) / n, a = i * 2.39996, q = Math.sqrt(1 - y * y), d = V(Math.cos(a) * q, y, Math.sin(a) * q), v = V(d.x * R * (0.98 + r() * 0.08), 0.12 + d.y * (H - 0.12) * (0.97 + r() * 0.1), d.z * R * (0.98 + r() * 0.08)), o = d.clone().add(V((r() - 0.5) * 0.5, 0.15, (r() - 0.5) * 0.5)).normalize(), g = 0.8 + r() * 0.3, old = r() < 0.05; k.head(v, o, L3(l, 0.025, 0.036, 0.064) * (0.8 + r() * 0.35), CELL.mum[(r() * 4) | 0], { col: old ? [g * 0.6, g * 0.5, g * 0.4] : [g, g, g], ao: 0.62 + 0.38 * y, r: r(), flat: l > 0 }); }
    return k.build(0.4);
  },
  pansy(l) { // a strip of six bedding plants
    const k = new Kit(), r = mulberry(13);
    for (let p = 0; p < 6; p++) { const c = V((p % 3 - 1) * 0.2 + (r() - 0.5) * 0.04, 0, (p >> 1 & 1 ? 0.09 : -0.09) + (r() - 0.5) * 0.04), kind = r() < 0.72 ? [0, 1, 3][(r() * 3) | 0] : 2;
      for (let i = 0; i < L3(l, 11, 4, 1); i++) { const d = rndDir(r, 0.1), s = L3(l, 0.085, 0.13, 0.2), up = d.clone().add(V(0, 0.2, 0)).normalize(), g = 0.8 + r() * 0.5; k.card(c.clone().addScaledVector(d, 0.02), up, UP.clone().addScaledVector(d, -0.3).normalize(), s, CELL.cover[0], { col: [g * 1.1, g * 1.25, g], ao: 0.7, r: r(), flex: 0.3, nor: V(d.x * 0.5, 1, d.z * 0.5).normalize() }); }
      for (let i = 0; i < L3(l, 8, 5, 2); i++) { const d = rndDir(r, 0.35), g = 0.85 + r() * 0.3; k.head(c.clone().add(V(d.x * 0.085, 0.075 + d.y * 0.06, d.z * 0.085)), V(d.x * 0.9 + 0.1, 0.55, d.z * 0.9 + 0.3).normalize(), L3(l, 0.027, 0.034, 0.055), CELL.pansy[kind], { col: [g, g, g], ao: 0.95, r: r(), flat: l > 0, own: 0 }); }
    } return k.build(0.2);
  },
  hosta(l) { // October: yellow, spotted, the outer leaves already down
    const k = new Kit(), r = mulberry(14), n = L3(l, 26, 14, 6); for (let i = 0; i < n; i++) { const t = i / n, a = i * 2.39996, o = V(Math.cos(a), 0, Math.sin(a)), el = 0.25 + 0.95 * t, up = o.clone().multiplyScalar(Math.cos(el)).add(V(0, Math.sin(el), 0)).normalize(), h = L3(l, 0.27, 0.31, 0.4) * (0.8 + r() * 0.35), g = 0.8 + r() * 0.35, foot = o.clone().multiplyScalar(0.06 + 0.09 * (1 - t)).add(V(0, 0.05 + 0.16 * t, 0)), br = r() < 0.16; if (l === 0) k.tube([V(o.x * 0.02, 0, o.z * 0.02), foot.clone().addScaledVector(up, h * 0.1)], 0.005, 0.004, [0.5, 0.45, 0.18], 3, 0.2, 0.6);
      k.card(foot, up, UP.clone().addScaledVector(o, -0.35).normalize(), h, CELL.hosta[r() < 0.68 ? 0 : 1], { w: h * 0.92, col: br ? [g * 0.8, g * 0.55, g * 0.5] : [g, g, g], ao: 0.55 + 0.45 * t, r: r(), flex: 0.5, nx: 2, ny: L3(l, 4, 2, 1), bend: 0.9 + r() * 0.8, cup: 0.13 }); }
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
  creeper(l) { // Boston ivy on a wall: z is out of the wall, y up it; about 0.7 m across
    const k = new Kit(), r = mulberry(17), Z = V(0, 0, 1);
    if (l === 0) for (let i = 0; i < 2; i++) { const x = (r() - 0.5) * 0.4; k.tube([V(x, -0.4, 0.008), V(x + 0.03, -0.1, 0.012), V(x - 0.04, 0.15, 0.01), V(x + (r() - 0.5) * 0.2, 0.42, 0.008)], 0.006, 0.004, [0.17, 0.12, 0.08], 3, 0, 0.5); }
    for (let i = 0, n = L3(l, 9, 4, 1), s = L3(l, 0.46, 0.62, 0.98); i < n; i++) { const a = (r() - 0.5) * 0.5, up = V(Math.sin(a), Math.cos(a), 0.12).normalize(), g = 0.72 + r() * 0.5; k.card(V((r() - 0.5) * (l > 1 ? 0 : 0.5), (r() - 0.5) * (l > 1 ? 0 : 0.5) - s * 0.5, 0.015 + 0.05 * r()), up, V((r() - 0.5) * 0.3, 0.12, 1).normalize(), s, CELL.ivy[0], { w: s * (r() < 0.5 ? 0.95 : -0.95), col: [g, g, g], ao: 0.6 + 0.4 * r(), r: r(), own: 1, flex: 0.35, nor: V((r() - 0.5) * 0.5, 0.25, 1).normalize(), nx: l ? 1 : 2, cup: l ? 0 : -0.05 }); }
    if (!l) for (let i = 0; i < 16; i++) { const a = Math.PI + (r() - 0.5) * 0.9, up = V(Math.sin(a), Math.cos(a), 0.3 + r() * 0.35).normalize(), g = 0.75 + r() * 0.5; k.card(V((r() - 0.5) * 0.74, (r() - 0.35) * 0.72, 0.03 + r() * 0.03), up, V((r() - 0.5) * 0.5, 0.5, 1).normalize(), 0.12 + r() * 0.05, CELL.ivy1[r() < 0.8 ? (r() * 3) | 0 : 3], { col: [g, g, g], ao: 0.95, r: r(), own: 1, flex: 0.6, nx: 2, cup: 0.12 }); }
    return k.build(1);
  },
};
