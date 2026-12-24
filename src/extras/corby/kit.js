// Shape tools for Corby Hall: door-kit geometry (src/extras/doors/geo.js) laid straight into the world along a wall, plus the repeated units.
import * as THREE from 'three';
import { Geo } from '../doors/geo.js';
import { openRect } from '../../windows.js';
import { toSite, ZERO } from './plan.js';

export const LIFT = 6; // laid shapes are stored this much higher and drawn lower, so the stone's splash zone (by height in the mesh) stays out of them
export const STONE = { c: [0.55, 0.50, 0.41], arris: 1.05 }, TAUPE = { c: [0.37, 0.305, 0.235], arris: 1.05 }, PAVE = { c: [0.190, 0.172, 0.150] };
export const BROWN = { c: [0.135, 0.088, 0.058], e: [0, 0.42, 0, 0] }, DARK = { c: [0.040, 0.034, 0.030], e: [0.1, 0.42, 0, 0] }, IRON = { c: [0.020, 0.020, 0.022], e: [0.25, 0.45, 0, 0] }, GREY = { c: [0.40, 0.365, 0.315], e: [0, 0.5, 0, 0] }, YELLOW = { c: [0.80, 0.50, 0.02], e: [0, 0.4, 0, 0] };
export const LEAD = { c: [0.20, 0.205, 0.215], e: [0.35, 0.6, 0, 0] }, GOLD = { c: [0.95, 0.62, 0.22], e: [1, 0.3, 0, 0] }, BLUE = { c: [0.020, 0.075, 0.17], e: [0, 0.6, 0, 0] };

export class Part extends Geo {
  constructor() { super(); this.along([0, 0], [1, 0]); }
  // from here on x runs from A to B (hall plan; left to right seen from outside), y is height over the first floor, z comes out of the wall
  along(A, B) { const a = toSite(...A), b = toSite(...B), l = Math.hypot(b[0] - a[0], b[1] - a[1]); this.o = [a[0], -a[1]]; this.d = [(b[0] - a[0]) / l, -(b[1] - a[1]) / l]; return this; }
  vert(p, n, c, u, e) { const { o, d } = this; super.vert([o[0] + p[0] * d[0] - p[2] * d[1], LIFT + ZERO + p[1], o[1] + p[0] * d[1] + p[2] * d[0]], [n[0] * d[0] - n[2] * d[1], n[1], n[0] * d[1] + n[2] * d[0]], c, u, e); }
  // flat polygon, turned to face `up` ([x, y, z]); any number of corners, convex
  face(P, o, up = [0, 1, 0]) { const s = (a, b) => a.map((v, i) => v - b[i]), u = s(P[1], P[0]), v = s(P[2], P[0]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (n[0] * up[0] + n[1] * up[1] + n[2] * up[2] < 0) P = P.slice().reverse(); for (let i = 1; i + 1 < P.length; i += 2) this.quad(P[0], P[i], P[i + 1], P[i + 2] || P[i + 1], o); }
  // slab with holes standing in the wall plane: outline and holes counter-clockwise [x, y]; front at z0, back at z1. skip: f(ront) b(ack) e(dges) h(ole edges) d(own: the lowest edge)
  slab(out, holes, z0, z1, o, skip = '') {
    const V = (r) => r.map((p) => new THREE.Vector2(...p)), all = out.concat(...holes), tri = THREE.ShapeUtils.triangulateShape(V(out), holes.map(V));
    for (let [a, b, c] of tri) { const A = all[a], D = all[b], G = all[c]; if ((D[0] - A[0]) * (G[1] - A[1]) - (D[1] - A[1]) * (G[0] - A[0]) < 0) [b, c] = [c, b]; const P = (i, z) => [all[i][0], all[i][1], z];
      if (!skip.includes('f')) this.quad(P(a, z0), P(b, z0), P(c, z0), P(c, z0), o); if (!skip.includes('b')) this.quad(P(a, z1), P(c, z1), P(b, z1), P(b, z1), o); }
    const low = skip.includes('d') ? Math.min(...out.map((p) => p[1])) : -1e9, rim = (r, s) => r.forEach((p, i) => { const q = r[(i + 1) % r.length]; if (p[1] === low && q[1] === low) return; const [a, b] = s ? [p, q] : [q, p]; this.quad([...a, z0], [...a, z1], [...b, z1], [...b, z0], o); });
    if (!skip.includes('e')) rim(out, true); if (!skip.includes('h')) for (const h of holes) rim(h, false);
  }
  // level moulding round corners: path in hall plan (counter-clockwise, outside on the right), profile [[out, up], ...] from the wall outwards and up
  band(path, y, prof, o, { closed = false, L = 1.2, caps = true } = {}) {
    const n = path.length, m = closed ? n : n - 1, N = [], len = [0]; for (let i = 0; i < m; i++) { const a = path[i], b = path[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); N.push([(b[1] - a[1]) / l, -(b[0] - a[0]) / l]); len.push(len[i] + l); }
    const miter = (i) => { const p = closed ? N[(i - 1 + m) % m] : N[Math.max(0, i - 1)], q = closed ? N[i % m] : N[Math.min(m - 1, i)], k = 1 + p[0] * q[0] + p[1] * q[1]; return [(p[0] + q[0]) / k, (p[1] + q[1]) / k]; }, keep = [this.o, this.d];
    for (let i = 0; i < m; i++) { const a = path[i], b = path[(i + 1) % n], ma = miter(i), mb = miter(i + 1), t = [-N[i][1], N[i][0]], l = len[i + 1] - len[i]; this.along(a, b);
      const at = (e, M, j) => { const [u, v] = prof[j], w = (M[0] * t[0] + M[1] * t[1]) * u; return [e + w, y + v, u]; };
      for (let j = 0; j + 1 < prof.length; j++) this.quad(at(0, ma, j), at(l, mb, j), at(l, mb, j + 1), at(0, ma, j + 1), L && o.c && !o.e ? { ...o, e: [[len[i] / L, L, 0, 0], [len[i + 1] / L, L, 0, 0], [len[i + 1] / L, L, 0, 0], [len[i] / L, L, 0, 0]] } : o);
      if (caps && !closed) for (const [e, M, end] of [[0, ma, i === 0], [l, mb, i === m - 1]]) if (end) for (let j = 1; j + 1 < prof.length; j++) { const T = [at(e, M, 0), at(e, M, j), at(e, M, j + 1)]; e ? this.quad(T[0], T[2], T[1], T[1], o) : this.quad(T[0], T[1], T[2], T[2], o); } }
    [this.o, this.d] = keep;
  }
  // vertical turned shape at (x, z): rows [[radius, y], ...]
  turned(x, z, rows, o, n = 16) { const g = new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), n); this.add(g, o, new THREE.Matrix4().setPosition(x, 0, z)); }
  matrix(x, y, z, turn = 0, s = 1) { const { o, d } = this, m = new THREE.Matrix4().makeBasis(new THREE.Vector3(d[0], 0, d[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-d[1], 0, d[0])).setPosition(o[0] + x * d[0] - z * d[1], ZERO + y, o[1] + x * d[1] + z * d[0]); if (turn) m.multiply(new THREE.Matrix4().makeRotationY(turn)); if (s !== 1) m.scale(new THREE.Vector3(s, s, s)); return m; }
}
// tight buffers: float positions, byte normals and colours
export function pack(g, { color = true, ext = 'aExt', uv = true } = {}) {
  const n = g.p.length / 3, q = new THREE.BufferGeometry(), N = new Int8Array(n * 4), P = new Float32Array(g.p.length); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { N[i * 4 + k] = Math.round(g.n[i * 3 + k] * 127); P[i * 3 + k] = g.p[i * 3 + k]; }
  q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); if (uv) q.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2));
  if (color) { const c = new Uint16Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) c[i * 3 + k] = Math.min(65535, g.c[i * 3 + k] * 65535); q.setAttribute('color', new THREE.BufferAttribute(c, 3, true)); }
  if (ext) q.setAttribute(ext, new THREE.Float32BufferAttribute(g.e, 4)); q.computeBoundingSphere(); q.computeBoundingBox(); return q;
}

// --- the repeated units, x from the middle, y from the floor of the room. Every opening of a type is the same
export const SILL = 0.9;
export const UNITS = { S: { w: 0.86, h: 2.0, kind: 8, lights: 1 }, W: { w: 1.72, h: 2.0, kind: 0, lights: 2 }, T: { w: 2.36, h: 2.0, kind: 0, lights: 3 }, F: { w: 1.72, h: 2.75, sill: 0.03, kind: 0, lights: 2 }, L: { w: 1.5, h: 1.6, sill: 0.9, kind: 0, lights: 2 } };
function glass(list, u, y0) {
  const r = openRect(u.kind), p = [], uv = [], qd = [], tl = [], N = [], X = (x) => r[0] + (x / u.w + 0.5) * (r[2] - r[0]), Y = (y) => r[1] + (y - y0) / u.h * (r[3] - r[1]);
  list.forEach(([a, b, c, d, z], i) => { const t = [Math.sin(i * 12.9 + a * 40) * 0.5, Math.sin(i * 78.2 + b * 9) * 0.5]; for (const [x, y] of [[a, b], [c, b], [c, d], [a, b], [c, d], [a, d]]) { p.push(x, y, z); N.push(0, 0, 1); uv.push(X(x), Y(y)); qd.push(0, 0, 0, 0); tl.push(...t); } });
  const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(p, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('uv', f(uv, 2)); g.setAttribute('aQuarry', f(qd, 4)); g.setAttribute('aTilt', f(tl, 2)); return g;
}
export function windowUnit(type, q) {
  const u = UNITS[type], y0 = u.sill ?? SILL, y1 = y0 + u.h, w = u.w / 2, stone = new Geo(), metal = new Geo(), panes = [], Z = -0.15, b = q ? 0 : 0.012, door = type === 'F';
  if (q === 2) { stone.quad([-w - 0.12, y1, 0.02], [w + 0.12, y1, 0.02], [w + 0.12, y1 + 0.28, 0.02], [-w - 0.12, y1 + 0.28, 0.02], STONE); if (!door) stone.quad([-w - 0.1, y0 - 0.15, 0.05], [w + 0.1, y0 - 0.15, 0.05], [w + 0.1, y0, 0.05], [-w - 0.1, y0, 0.05], STONE); panes.push([-w, y0, w, y1, 0.03]); return { stone, glass: glass(panes, u, y0) }; }
  stone.box(-w - 0.12, w + 0.12, y1, y1 + 0.29, Z, 0.022, STONE, b, q ? 'lr' : '');
  if (!door) { stone.box(-w - 0.1, w + 0.1, y0 - 0.155, y0 - 0.03, Z, 0.065, STONE, b * 1.3, 't'); stone.quad([-w - 0.1, y0 - 0.031, 0.065], [w + 0.1, y0 - 0.031, 0.065], [w + 0.1, y0 + 0.004, Z], [-w - 0.1, y0 + 0.004, Z], STONE); }
  const n = u.lights, mull = 0.11, lw = (u.w - mull * (n - 1)) / n, mid = n === 3 ? [0.30, 0.40, 0.30].map((k) => k * (u.w - mull * 2)) : Array(n).fill(lw); let x = -w;
  for (let i = 0; i < n; i++) {
    const a = x, c = x + mid[i], e = 0.045; x = c + mull; if (i < n - 1) stone.box(c, c + mull, y0, y1, Z, -0.03, STONE, b, 'tb');
    const bar = (l, r, s, t, z0, z1, k = 0) => metal.box(l, r, s, t, z0, z1, DARK, q ? 0 : k, 'b');
    bar(a, a + e, y0, y1, Z - 0.02, Z + 0.07, 0.006); bar(c - e, c, y0, y1, Z - 0.02, Z + 0.07, 0.006); bar(a + e, c - e, y1 - e, y1, Z - 0.02, Z + 0.07); bar(a + e, c - e, y0, y0 + e * (door ? 4 : 1.3), Z - 0.02, Z + 0.07);
    const g0 = a + e, g1 = c - e, h0 = y0 + e * (door ? 4 : 1.3), h1 = y1 - e, my = door ? y1 - 0.55 : (y0 + y1) / 2, sash = 0.035;
    bar(g0, g1, my - 0.022, my + 0.022, Z - 0.01, Z + 0.045, 0.004);
    const cols = door ? 2 : 2, lo = door ? 3 : 2, hi = door ? 1 : 2;
    if (!q) for (const [s, t, z] of [[h0, my - 0.022, Z], [my + 0.022, h1, Z + 0.018]]) { bar(g0, g0 + sash, s, t, z - 0.01, z + 0.028, 0.004); bar(g1 - sash, g1, s, t, z - 0.01, z + 0.028, 0.004); bar(g0 + sash, g1 - sash, t - sash, t, z - 0.01, z + 0.028); bar(g0 + sash, g1 - sash, s, s + sash, z - 0.01, z + 0.028); }
    for (const [s, t, z, rows] of [[h0, my - 0.022, Z, lo], [my + 0.022, h1, Z + 0.018, hi]]) {
      const G = g0 + sash, H = g1 - sash, s2 = s + sash, t2 = t - sash;
      for (let k = 1; k < cols; k++) { const m = G + (H - G) * k / cols; q ? metal.quad([m - 0.012, s, z + 0.014], [m + 0.012, s, z + 0.014], [m + 0.012, t, z + 0.014], [m - 0.012, t, z + 0.014], DARK) : bar(m - 0.010, m + 0.010, s2, t2, z, z + 0.018, 0.005); }
      for (let k = 1; k < rows; k++) { const m = s2 + (t2 - s2) * k / rows; q ? metal.quad([g0, m - 0.012, z + 0.014], [g1, m - 0.012, z + 0.014], [g1, m + 0.012, z + 0.014], [g0, m + 0.012, z + 0.014], DARK) : bar(G, H, m - 0.010, m + 0.010, z, z + 0.018, 0.005); }
      if (q) panes.push([g0, s, g1, t, z]); else for (let k = 0; k < cols; k++) for (let j = 0; j < rows; j++) panes.push([G + (H - G) * k / cols, s2 + (t2 - s2) * j / rows, G + (H - G) * (k + 1) / cols, s2 + (t2 - s2) * (j + 1) / rows, z]);
    }
    if (door && !q) metal.tube([[c - 0.09, y0 + 0.98, Z + 0.09], [c - 0.09, y0 + 1.16, Z + 0.09]], 0.012, IRON, 6);
  }
  return { stone, metal, glass: glass(panes, u, y0) };
}
// Double oak doors under a transom light in a stone surround (south front, photographed); one glazed panel over a raised one in each leaf
export function doorUnit(q) {
  const stone = new Geo(), wood = new Geo(), metal = new Geo(), pane = new Geo(), w = 0.95, H = 2.32, T = 2.86, Z = -0.17, b = q ? 0 : 0.012, OAK = { c: [1, 1, 1] }, G = (a, c, d, e, z) => pane.quad([a, d, z], [c, d, z], [c, e, z], [a, e, z], { c: [1, 1, 1] });
  if (q === 2) { stone.quad([-w - 0.2, 0, 0.04], [w + 0.2, 0, 0.04], [w + 0.2, T + 0.3, 0.04], [-w - 0.2, T + 0.3, 0.04], STONE); wood.quad([-w, 0, 0.06], [w, 0, 0.06], [w, T, 0.06], [-w, T, 0.06], OAK); return { stone, wood }; }
  for (const s of [-1, 1]) stone.box(Math.min(s * w, s * (w + 0.2)), Math.max(s * w, s * (w + 0.2)), 0, T, Z - 0.05, 0.05, STONE, b * 1.5, 'b'); stone.box(-w - 0.26, w + 0.26, T, T + 0.32, Z - 0.05, 0.07, STONE, b * 1.5); stone.box(-w - 0.2, w + 0.2, -0.16, 0.012, Z - 0.05, 0.12, STONE, b);
  const F = (a, c, d, e, z0 = Z - 0.03, z1 = Z + 0.05, k = 0.006) => wood.box(a, c, d, e, z0, z1, OAK, q ? 0 : k);
  F(-w, -w + 0.07, 0.01, T); F(w - 0.07, w, 0.01, T); F(-w + 0.07, w - 0.07, T - 0.07, T); F(-w + 0.07, w - 0.07, H, H + 0.09); G(-w + 0.07, w - 0.07, H + 0.09, T - 0.07, Z);
  for (const s of [-1, 1]) { const a = s < 0 ? -w + 0.074 : 0.003, c = s < 0 ? -0.003 : w - 0.074, st = 0.115, z = Z - 0.02, y = 0.92;
    F(a, a + st, 0.02, H - 0.004, z - 0.02, z + 0.026, 0.004); F(c - st, c, 0.02, H - 0.004, z - 0.02, z + 0.026, 0.004); F(a + st, c - st, 0.02, 0.27, z - 0.02, z + 0.026); F(a + st, c - st, y - 0.07, y + 0.07, z - 0.02, z + 0.026); F(a + st, c - st, H - 0.13, H - 0.004, z - 0.02, z + 0.026);
    wood.box(a + st, c - st, 0.27, y - 0.07, z - 0.02, z + 0.004, OAK); if (!q) wood.box(a + st + 0.035, c - st - 0.035, 0.305, y - 0.105, z - 0.01, z + 0.018, OAK, 0.014, 'b'); G(a + st, c - st, y + 0.07, H - 0.13, z);
    if (!q) { const m = (a + c) / 2; F(m - 0.011, m + 0.011, y + 0.07, H - 0.13, z - 0.01, z + 0.016, 0.004); for (const k of [0.36, 0.68]) { const yy = y + 0.07 + (H - 0.2 - y) * k; F(a + st, c - st, yy - 0.011, yy + 0.011, z - 0.01, z + 0.016, 0.004); }
      const hx = s < 0 ? c - 0.055 : a + 0.055; metal.box(hx - 0.022, hx + 0.022, 0.92, 1.18, z + 0.026, z + 0.032, GOLD, 0.002); metal.tube([[hx, 0.96, z + 0.03], [hx, 0.97, z + 0.07], [hx, 1.12, z + 0.07], [hx, 1.13, z + 0.03]], 0.008, GOLD, 6); } }
  return { stone, wood, metal, pane };
}
// cast-stone baluster on its rail line: foot at y = 0, 0.62 m high
export function balusterUnit(q) { const g = new Geo(), R = [[0.052, 0], [0.052, 0.05], [0.034, 0.065], [0.040, 0.10], [0.062, 0.19], [0.058, 0.26], [0.036, 0.38], [0.028, 0.47], [0.040, 0.50], [0.030, 0.53], [0.052, 0.56], [0.052, 0.62]]; const L = new THREE.LatheGeometry((q ? [R[0], R[4], R[7], R[11]] : R).map(([r, y]) => new THREE.Vector2(r, y)), q ? 4 : 10); g.add(L, TAUPE); return { stone: g }; }
// rocking chair: turned posts, slatted back, bent runners
export function rockerUnit(q) {
  const g = new Geo(), W = { c: [0.42, 0.42, 0.42] }, n = q ? 4 : 8, T = (p, r) => g.tube(p, r, W, n), hw = 0.27, back = (y) => -0.20 - (y - 0.42) * 0.26;
  for (const s of [-1, 1]) { const x = s * hw, run = []; for (let i = 0, m = q ? 5 : 14; i <= m; i++) { const t = i / m * 2 - 1; run.push([x, 0.022 + 0.07 * t * t, t * 0.44 - 0.03]); } T(run, 0.017); T([[x, 0.03, 0.22], [x, 0.44, 0.23], [x, 0.66, 0.235]], 0.019); T([[x, 0.035, -0.22], [x, 0.42, back(0.42)], [x, 1.12, back(1.12)]], 0.019); T([[x * 1.05, 0.67, 0.27], [x * 1.05, 0.68, 0.05], [x, 0.67, back(0.67)]], 0.024); if (!q) for (const y of [0.18, 0.28]) T([[x, y, 0.225], [x, y, -0.21]], 0.011); }
  for (const [y, z] of [[0.2, 0.225], [0.42, 0.23], [0.4, back(0.4)]]) T([[-hw, y, z], [hw, y, z]], 0.014);
  const S = q ? 3 : 9; for (let i = 0; i < S; i++) { const z = 0.24 - i * 0.45 / S, d = 0.45 / S - 0.008; g.box(-hw + 0.01, hw - 0.01, 0.43 - i * 0.03 / S, 0.447 - i * 0.03 / S, z - d, z, W, q ? 0 : 0.004); }
  for (const y of [0.55, 1.03]) g.box(-hw, hw, y, y + (y > 1 ? 0.10 : 0.05), back(y) - 0.012, back(y) + 0.012, W, q ? 0 : 0.005); const K = q ? 3 : 7; for (let i = 0; i < K; i++) { const x = -hw + 0.075 + i * (2 * hw - 0.15) / (K - 1); T([[x, 0.58, back(0.58)], [x, 1.05, back(1.05)]], q ? 0.016 : 0.011); }
  return { wood: g };
}
// porch armchair of cast metal with loose cushions, as on the screened porch
export function armchairUnit(q) { const m = new Geo(), c = new Geo(), CU = { c: [0.23, 0.20, 0.165], e: [0, 0.95, 0, 0] }, T = (p, r = 0.013) => m.tube(p, r, IRON, q ? 4 : 7);
  for (const s of [-1, 1]) { T([[s * 0.31, 0, 0.30], [s * 0.30, 0.34, 0.27], [s * 0.33, 0.62, 0.30], [s * 0.33, 0.64, 0.0], [s * 0.31, 0.62, -0.30]], 0.015); T([[s * 0.30, 0, -0.34], [s * 0.29, 0.36, -0.28], [s * 0.29, 0.9, -0.40]], 0.015); } T([[-0.3, 0.34, 0.27], [0.3, 0.34, 0.27]]); T([[-0.29, 0.9, -0.4], [0, 0.96, -0.42], [0.29, 0.9, -0.4]]);
  m.box(-0.28, 0.28, 0.33, 0.45, -0.28, 0.29, CU, q ? 0 : 0.045); const b = new Geo(); b.box(-0.27, 0.27, 0, 0.5, -0.06, 0.06, CU, q ? 0 : 0.045); m.merge(b, new THREE.Matrix4().makeRotationX(-0.22).setPosition(0, 0.45, -0.25)); if (!q) for (let i = -4; i <= 4; i++) for (const k of [-1, 1]) T([[i * 0.055, 0.45, -0.345], [i * 0.055 + k * 0.05, 0.9, -0.43]], 0.004); void c; return { metal: m }; }
// park bench: black steel slats
export function benchUnit(q) { const m = new Geo(), T = (p, r) => m.tube(p, r, IRON, q ? 4 : 7); for (const x of [-0.84, 0, 0.84]) { T([[x, 0, 0.24], [x, 0.42, 0.22], [x, 0.42, -0.2], [x, 0.86, -0.33]], 0.02); T([[x, 0, -0.26], [x, 0.42, -0.18]], 0.02); if (x) T([[x, 0.42, 0.22], [x, 0.63, 0.22], [x, 0.64, -0.24]], 0.018); }
  const n = q ? 3 : 9; for (let i = 0; i < n; i++) { const z = 0.22 - i * 0.42 / n; m.box(-0.9, 0.9, 0.435, 0.447, z - 0.42 / n + 0.012, z, IRON, 0); const y = 0.47 + i * 0.38 / n; m.box(-0.9, 0.9, y, y + 0.38 / n - 0.012, -0.226 - (y - 0.47) * 0.3, -0.214 - (y - 0.47) * 0.3, IRON, 0); } return { metal: m }; }
