// Shape tools for carved stone, joinery and ironwork. Local frame of an entrance: x to the right seen from outside, y up from the threshold, z out of the wall.
import * as THREE from 'three';

// Every vertex: position, normal, colour (tint x baked occlusion), uv, and four free numbers the materials read:
//   stone [metres along / block length, block length, metres across / course height, course height] (length 0 = no joints)
//   metal [metalness, roughness, glow, 0]      glass [lead pattern, quarry width, quarry height, waviness]
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.e = []; }
  vert(p, n, c, u, e) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); this.u.push(u[0], u[1]); this.e.push(e[0], e[1], e[2], e[3]); }
  get tris() { return this.p.length / 9; }
  // flat quad, counter-clockwise seen from its front. o: { c, k: [ao per corner], u: [uv per corner], e: ext or [ext per corner] }
  quad(a, b, c, d, o) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    let n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx], l = Math.hypot(...n); if (l < 1e-9) { n = [wy * vz - wz * vy, wz * vx - wx * vz, wx * vy - wy * vx]; l = Math.hypot(...n); if (l < 1e-9) return; } n = n.map((v) => v / l);
    const q = [a, b, c, d], ax = Math.abs(n[0]) > 0.7 ? 2 : 0, ay = Math.abs(n[1]) > 0.7 ? 2 : 1, E = o.e || [0, 0, 0, 0];
    for (const i of [0, 1, 2, 0, 2, 3]) { const s = o.k ? o.k[i] : 1; this.vert(q[i], n, o.c.map((v) => v * s), o.u ? o.u[i] : [q[i][ax], q[i][ay]], Array.isArray(E[0]) ? E[i] : E); }
  }
  // box with chamfered front edges; skip: letters of faces left out (l r t b f)
  box(x0, x1, y0, y1, z0, z1, o, b = 0, skip = '') {
    b = Math.min(b, (x1 - x0) * 0.45, (y1 - y0) * 0.45); const zb = z1 - b, has = (s) => !skip.includes(s), e = b && o.arris ? { ...o, c: o.c.map((v) => v * o.arris) } : o;
    if (has('f')) this.quad([x0 + b, y0 + b, z1], [x1 - b, y0 + b, z1], [x1 - b, y1 - b, z1], [x0 + b, y1 - b, z1], o);
    if (b) { this.quad([x0, y0, zb], [x0 + b, y0 + b, z1], [x0 + b, y1 - b, z1], [x0, y1, zb], e); this.quad([x1 - b, y0 + b, z1], [x1, y0, zb], [x1, y1, zb], [x1 - b, y1 - b, z1], e); this.quad([x0 + b, y1 - b, z1], [x1 - b, y1 - b, z1], [x1, y1, zb], [x0, y1, zb], e); this.quad([x0, y0, zb], [x1, y0, zb], [x1 - b, y0 + b, z1], [x0 + b, y0 + b, z1], e); }
    if (has('l')) this.quad([x0, y0, z0], [x0, y0, zb], [x0, y1, zb], [x0, y1, z0], o); if (has('r')) this.quad([x1, y0, zb], [x1, y0, z0], [x1, y1, z0], [x1, y1, zb], o);
    if (has('t')) this.quad([x0, y1, zb], [x1, y1, zb], [x1, y1, z0], [x0, y1, z0], o); if (has('b')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, zb], [x0, y0, zb], o);
  }
  // Moulding: profile [[across, out], ...] carried along a path [[x, y], ...] in the wall plane, mitred, smooth where the angle is gentle.
  sweep(path, prof, o, { closed = false, L = 0, s0 = 0, caps = false, ao = null } = {}) {
    const n = path.length, m = closed ? n : n - 1, seg = [], len = [s0], occ = ao || profileAO(prof), np = prof.length;
    for (let i = 0; i < m; i++) { const a = path[i], b = path[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6; seg.push([(b[1] - a[1]) / l, -(b[0] - a[0]) / l]); len.push(len[i] + l); }
    const at = (i, side) => { // [offset normal, shading normal]
      const p = closed ? seg[(i - 1 + m) % m] : seg[Math.max(0, i - 1)], q = closed ? seg[i % m] : seg[Math.min(m - 1, i)]; let x = p[0] + q[0], y = p[1] + q[1]; const l = Math.hypot(x, y) || 1; x /= l; y /= l;
      const c = x * q[0] + y * q[1], k = 1 / Math.max(c, 0.35), sh = p[0] * q[0] + p[1] * q[1] > 0.9 ? [x, y] : side ? p : q; return [[x * k, y * k], sh]; };
    const pn = prof.slice(0, -1).map((a, j) => { const b = prof[j + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    const pnAt = (j, k) => { const o2 = pn[j + (k ? 1 : -1)], q = pn[j]; if (o2 && o2[0] * q[0] + o2[1] * q[1] > 0.72) { const x = o2[0] + q[0], y = o2[1] + q[1], l = Math.hypot(x, y); return [x / l, y / l]; } return q; };
    let t = 0; const tl = prof.map((a, j) => (j ? (t += Math.hypot(a[0] - prof[j - 1][0], a[1] - prof[j - 1][1])) : 0));
    for (let i = 0; i < m; i++) {
      const A = at(i, 0), B = at(i + 1, 1), a = path[i], b = path[(i + 1) % n], P = (p, N, j) => [p[0] + N[0] * prof[j][0], p[1] + N[1] * prof[j][0], prof[j][1]];
      for (let j = 0; j < np - 1; j++) {
        const n0 = pnAt(j, 0), n1 = pnAt(j, 1), V = [[a, A, len[i], j, n0], [a, A, len[i], j + 1, n1], [b, B, len[i + 1], j + 1, n1], [b, B, len[i + 1], j, n0]];
        for (const k of [0, 1, 2, 0, 2, 3]) { const [p, N, s, jj, q] = V[k]; this.vert(P(p, N[0], jj), [N[1][0] * q[0], N[1][1] * q[0], q[1]], o.c.map((v) => v * occ[jj]), [tl[jj], s], L ? [s / L, L, 0, 0] : [0, 0, 0, 0]); }
      }
    }
    if (caps && !closed) for (const [i, f] of [[0, 1], [n - 1, 0]]) { const [N] = at(i, 0), P = (j) => [path[i][0] + N[0] * prof[j][0], path[i][1] + N[1] * prof[j][0], prof[j][1]]; for (let j = 1; j < np - 1; j++) f ? this.quad(P(0), P(j + 1), P(j), P(j), o) : this.quad(P(0), P(j), P(j + 1), P(j + 1), o); }
  }
  // round bar through 3-D points
  tube(pts, r, o, sides = 6, closed = false) {
    const V = pts.map((p) => new THREE.Vector3(...p)), n = V.length, rings = []; let up = null;
    for (let i = 0; i < n; i++) {
      const a = V[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = V[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], d = b.clone().sub(a).normalize();
      if (!up) up = Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0); const x = up.clone().cross(d).normalize(), y = d.clone().cross(x); up = y; const R = Array.isArray(r) ? r[i] : r;
      rings.push(Array.from({ length: sides + 1 }, (_, k) => { const t = k / sides * Math.PI * 2, nn = x.clone().multiplyScalar(Math.cos(t)).addScaledVector(y, Math.sin(t)); return [V[i].clone().addScaledVector(nn, R).toArray(), nn.toArray()]; }));
    }
    for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < sides; k++) { const A = rings[i], B = rings[(i + 1) % n], q = [A[k], A[k + 1], B[k + 1], B[k]]; for (const j of [0, 1, 2, 0, 2, 3]) this.vert(q[j][0], q[j][1], o.c, [0, 0], o.e || [0, 0, 0, 0]); }
  }
  // any three.js geometry, e.g. a bevelled extrusion
  add(g, o, m = null) {
    g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m); const p = g.attributes.position.array, n = g.attributes.normal.array;
    const flip = m && m.determinant() < 0; for (let i = 0; i < p.length / 9; i++) for (const k of flip ? [0, 2, 1] : [0, 1, 2]) { const j = (i * 3 + k) * 3; this.vert([p[j], p[j + 1], p[j + 2]], [n[j], n[j + 1], n[j + 2]], o.c, [p[j], p[j + 1]], o.e || [0, 0, 0, 0]); }
  }
  // copy of another Geo moved by a matrix (steps and rails are laid straight into the world)
  merge(g, m) {
    const nm = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3();
    for (let i = 0; i < g.p.length; i += 3) { v.fromArray(g.p, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromArray(g.n, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); }
    for (const k of ['c', 'u', 'e']) for (let i = 0; i < g[k].length; i++) this[k].push(g[k][i]);
  }
  build(ext = true) {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('uv', f(this.u, 2)); if (ext) g.setAttribute('aExt', f(this.e, 4)); return g;
  }
}

// How much sky each point of a moulding sees across its own section
function profileAO(prof) {
  const cr = (a, b, c, d) => a * d - b * c;
  return prof.map((p, i) => {
    const a = prof[Math.max(0, i - 1)], b = prof[Math.min(prof.length - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; const nx = -ty, ny = tx, ox = p[0] + nx * 1e-3, oy = p[1] + ny * 1e-3; let s = 0, w = 0;
    for (let k = -7; k <= 7; k++) { const t = k / 8 * Math.PI / 2, dx = nx * Math.cos(t) + tx * Math.sin(t), dy = ny * Math.cos(t) + ty * Math.sin(t); let hit = 9;
      for (let j = 0; j + 1 < prof.length; j++) { const [cx, cy] = prof[j], ex = prof[j + 1][0] - cx, ey = prof[j + 1][1] - cy, den = cr(dx, dy, ex, ey); if (Math.abs(den) < 1e-9) continue; const u = cr(cx - ox, cy - oy, ex, ey) / den, v = cr(cx - ox, cy - oy, dx, dy) / den; if (u > 1e-3 && v >= 0 && v <= 1) hit = Math.min(hit, u); }
      const c = Math.cos(t); w += c; s += c * (hit > 0.35 ? 1 : 0.25 + 0.75 * hit / 0.35); }
    return 0.35 + 0.65 * s / w;
  });
}

// Four-centred arch from the right springing over the apex to the left one, with straight jambs down to y0.
export function archPath(w, y0, ys, rise, r1, deg, seg = 10, jamb = 1) {
  const th = deg * Math.PI / 180, c = Math.cos(th), s = Math.sin(th), vx = -(w - r1), vy = rise, d = (vx * vx + vy * vy - r1 * r1) / (2 * (r1 - vx * c - vy * s)), C2 = [w - r1 - d * c, -d * s], R = r1 + d, a1 = Math.atan2(rise - C2[1], -C2[0]), pts = [];
  const k1 = Math.max(2, Math.round(seg * 0.4)), k2 = seg - k1;
  for (let i = 0; i <= k1; i++) { const t = th * i / k1; pts.push([w - r1 + r1 * Math.cos(t), ys + r1 * Math.sin(t)]); }
  for (let i = 1; i <= k2; i++) { const t = th + (a1 - th) * i / k2; pts.push([C2[0] + R * Math.cos(t), ys + C2[1] + R * Math.sin(t)]); }
  pts[pts.length - 1] = [0, ys + rise]; const half = []; for (let i = 0; i < jamb; i++) half.push([w, y0 + (ys - y0) * i / jamb]); half.push(...pts);
  return half.concat(half.slice(0, -1).reverse().map(([x, y]) => [-x, y]));
}
// height of the arch above x
export function archAt(path, x) { for (let i = 0; i + 1 < path.length; i++) { const a = path[i], b = path[i + 1]; if (a[0] !== b[0] && (x - a[0]) * (x - b[0]) <= 0) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return path[0][1]; }
export const circle = (cx, cy, r, n, a0 = 0) => Array.from({ length: n }, (_, i) => { const t = a0 - i / n * Math.PI * 2; return [cx + Math.cos(t) * r, cy + Math.sin(t) * r]; });
// quatrefoil: four lobes meeting in cusps, wound so that a moulding's "across" points inwards
export function foil(cx, cy, r, lobes = 4, seg = 7, rot = Math.PI / 4) {
  const out = [], q = r * (lobes === 3 ? 0.5 : 0.56), s = Math.PI / lobes, rr = r * (lobes === 3 ? 0.46 : 0.44), cusp = s + Math.asin(Math.min(1, q * Math.sin(s) / rr));
  for (let l = 0; l < lobes; l++) { const a = rot - l * 2 * s; for (let i = 0; i < seg; i++) { const t = a + cusp - i / (seg - 1) * 2 * cusp * 0.985 - cusp * 0.015; out.push([cx + Math.cos(a) * q + Math.cos(t) * rr, cy + Math.sin(a) * q + Math.sin(t) * rr]); } }
  return out;
}
export function extrude(shape, depth, bevel = 0.003, seg = 1, curve = 6) { return new THREE.ExtrudeGeometry(shape, { depth: depth - bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: curve }); }
