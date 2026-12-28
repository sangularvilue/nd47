// The measured bowl. data/stadium.json holds, for 120 directions from the centre, the distance at which the stands reach eleven heights, the
// rim wall and every vomitory, all taken from the 2017 USGS lidar. Heights are metres above the campus datum, as in terrain.js.
import * as THREE from 'three';

export class Mesh3 { // indexed quads; the hint says which way a face looks
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  quad(a, b, c, d, hint, col = 1, uv = null, s = 1 / 2.4) {
    let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.hypot(nx, ny, nz) < 1e-9) { const u = [0, 1, 2].map((i) => c[i] - a[i]), v = [0, 1, 2].map((i) => d[i] - b[i]); nx = u[1] * v[2] - u[2] * v[1]; ny = u[2] * v[0] - u[0] * v[2]; nz = u[0] * v[1] - u[1] * v[0]; } // two corners in one place: the diagonals still say where it faces
    if (Math.hypot(nx, ny, nz) < 1e-12) [nx, ny, nz] = hint.some((q) => q) ? hint : [0, 1, 0]; // nothing left of it. A normal of zero length turns into NaN in the shader, and one such pixel blackens the picture once it is blurred
    const l = Math.hypot(nx, ny, nz) || 1, f = nx * hint[0] + ny * hint[1] + nz * hint[2] < 0 ? -1 / l : 1 / l; nx *= f; ny *= f; nz *= f;
    const k = this.p.length / 3; this.p.push(...a, ...b, ...c, ...d); for (let q = 0; q < 4; q++) this.n.push(nx, ny, nz);
    if (uv) this.u.push(...uv); else for (const q of [a, b, c, d]) { if (Math.abs(ny) > 0.7) this.u.push(q[0] * s, q[2] * s); else { const h = Math.hypot(nx, nz) || 1; this.u.push((q[0] * nz - q[2] * nx) / h * s, q[1] * s); } }
    const cc = typeof col === 'number' ? [col, col, col] : col; for (let q = 0; q < 4; q++) this.c.push(...(Array.isArray(cc[0]) ? cc[q] : cc));
    if (f > 0) this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); else this.i.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  beam(a, b, w, col = 1, h = w) { // square bar between two points
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), s = new THREE.Vector3(-d.z, 0, d.x); if (s.lengthSq() < 1e-4) s.set(1, 0, 0); s.normalize(); const t = new THREE.Vector3().crossVectors(s, d);
    const q = (p, i, j) => [p[0] + s.x * i * w / 2 + t.x * j * h / 2, p[1] + s.y * i * w / 2 + t.y * j * h / 2, p[2] + s.z * i * w / 2 + t.z * j * h / 2];
    for (const [i0, j0, i1, j1] of [[1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1]]) this.quad(q(a, i0, j0), q(b, i0, j0), q(b, i1, j1), q(a, i1, j1), [s.x * (i0 + i1) + t.x * (j0 + j1), s.y * (i0 + i1) + t.y * (j0 + j1), s.z * (i0 + i1) + t.z * (j0 + j1)], col);
    for (const [p, k] of [[a, -1], [b, 1]]) this.quad(q(p, 1, 1), q(p, 1, -1), q(p, -1, -1), q(p, -1, 1), [d.x * k, d.y * k, d.z * k], col);
  }
  box(c, sx, sy, sz, yaw = 0, col = 1) { // c is the centre of the underside
    const C = Math.cos(yaw), S = Math.sin(yaw), P = (x, y, z) => [c[0] + x * C + z * S, c[1] + y, c[2] - x * S + z * C], X = sx / 2, Z = sz / 2, D = (x, y, z) => [x * C + z * S, y, -x * S + z * C];
    this.quad(P(-X, 0, Z), P(X, 0, Z), P(X, sy, Z), P(-X, sy, Z), D(0, 0, 1), col); this.quad(P(-X, 0, -Z), P(X, 0, -Z), P(X, sy, -Z), P(-X, sy, -Z), D(0, 0, -1), col);
    this.quad(P(X, 0, -Z), P(X, 0, Z), P(X, sy, Z), P(X, sy, -Z), D(1, 0, 0), col); this.quad(P(-X, 0, -Z), P(-X, 0, Z), P(-X, sy, Z), P(-X, sy, -Z), D(-1, 0, 0), col);
    this.quad(P(-X, sy, -Z), P(X, sy, -Z), P(X, sy, Z), P(-X, sy, Z), [0, 1, 0], col); this.quad(P(-X, 0, -Z), P(X, 0, -Z), P(X, 0, Z), P(-X, 0, Z), [0, -1, 0], col);
  }
  mesh(mat, cast = true) {
    if (!this.i.length) return null; if (Mesh3.slim) return this.small(mat, cast);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    this.p = this.n = this.u = this.c = this.i = null; const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; return m;
  }
  small(mat, cast) { // the phone's form: normals in bytes, colours as half floats (some are brighter than 1), no uv where nothing reads one
    const n = this.p.length / 3, g = new THREE.BufferGeometry(), N = new Int8Array(n * 4), C = new Uint16Array(n * 4), key = mat.userData.key || ''; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { N[i * 4 + k] = Math.round(this.n[i * 3 + k] * 127); C[i * 4 + k] = THREE.DataUtils.toHalfFloat(this.c[i * 3 + k]); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); if (mat.vertexColors || !key) { const b = new THREE.InterleavedBuffer(C, 4); b.isFloat16BufferAttribute = true; g.setAttribute('color', new THREE.InterleavedBufferAttribute(b, 3, 0)); }
    if (mat.map || mat.alphaMap || mat.emissiveMap || (key && key !== '|litLite')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2)); g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    this.p = this.n = this.u = this.c = this.i = null; const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; return m;
  }
}

// Face of the wall round the field, metres from the centre, every 5 degrees from east to north: read off the 2017 survey, people and tents on the turf left out
const WALL = [33.9, 34, 34.4, 35, 36, 37.3, 39, 41, 43.7, 47.3, 52.5, 59.5, 65, 66.5, 66.3, 65, 63.8, 63.1, 62.8, 63, 63.6, 65, 65.8, 65.8, 63.5, 56.5, 50, 45.2, 42, 39.2, 36.8, 34.8, 33.6, 32.9, 32.5, 32.1, 31.9, 32.1, 32.4, 33, 34, 35.2, 36.9, 39.2, 41.8, 45, 49.5, 56, 64, 66.8, 66.8, 65, 64, 63.2, 63, 63.3, 64.5, 65.8, 66.9, 66.8, 63.5, 60, 53.5, 49, 45, 42, 39.5, 37.5, 36.3, 35.2, 34.6, 34.1];
const TAU = Math.PI * 2, RAD = Math.PI / 180, wrap = (t) => ((t % TAU) + TAU) % TAU;
export const FIELD = -1.08, WALK = 13.35, TOP = 21.7, HOOD = 2.8; // playing surface, cross aisle, top walk, underside of the slab over the tunnel mouth
export const TUN = { half: 2.9, x: 438 };

export function measure(J, base) {
  const [cx, cy] = J.c, N = J.r.length, LV = J.lv, nl = LV.length;
  const col = (t, j) => { const f = wrap(t) / TAU * N, i = Math.floor(f), u = f - i, a = J.r[(i + N - 1) % N][j], b = J.r[i % N][j], c = J.r[(i + 1) % N][j], d = J.r[(i + 2) % N][j]; return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a))); };
  const r = (t, h) => { let j = 0; while (j < nl - 2 && h > LV[j + 1]) j++; const a = col(t, j), b = col(t, j + 1); return a + (b - a) * (h - LV[j]) / (LV[j + 1] - LV[j]); };
  const rim = (t) => { const f = wrap(t) / TAU * N, i = Math.floor(f), u = f - i, a = J.rim[i % N], b = J.rim[(i + 1) % N]; return [a[0] + (b[0] - a[0]) * u, a[1]]; };
  const P = (t, q, h) => [cx + Math.cos(t) * q, h, -(cy + Math.sin(t) * q)];
  const wall = (t) => { const f = wrap(t) / TAU * 72, i = Math.floor(f), u = f - i, [a, b, c, d] = [71, 0, 1, 2].map((k) => WALL[(i + k) % 72]); return Math.min(b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a))), r(t, 0.04) - 1.3); };
  const beside = (t) => Math.abs(Math.sin(t)) * wall(t) < 43; // along the sidelines a platform four to five metres deep lies between wall and rows; at the ends and in the corners the seats come down to the wall
  // rows: evenly deep on average, so the measured rake decides how high each one steps
  const mean = LV.map((_, j) => J.r.reduce((s, a) => s + a[j], 0) / N), hOf = (q) => { let j = 0; while (j < nl - 2 && q > mean[j + 1]) j++; return LV[j] + (q - mean[j]) / (mean[j + 1] - mean[j]) * (LV[j + 1] - LV[j]); };
  const rows = []; const tier = (h0, h1, name) => { const a = mean[0] + 0, q0 = (() => { let j = 0; while (j < nl - 2 && h0 > LV[j + 1]) j++; return mean[j] + (h0 - LV[j]) / (LV[j + 1] - LV[j]) * (mean[j + 1] - mean[j]); })(), q1 = (() => { let j = 0; while (j < nl - 2 && h1 > LV[j + 1]) j++; return mean[j] + (h1 - LV[j]) / (LV[j + 1] - LV[j]) * (mean[j + 1] - mean[j]); })(), n = Math.round((q1 - q0) / 0.79); for (let k = 0; k < n; k++) rows.push({ h: hOf(q0 + (q1 - q0) * k / n), h1: hOf(q0 + (q1 - q0) * (k + 1) / n), tier: name, first: k === 0, last: k === n - 1 }); };
  tier(0.04, 12.6, 0); tier(14.5, 21.6, 1);
  const vom = J.voms.map(([a, l]) => ({ t: a * RAD, l, F: [2.1, 8.8, WALK][l], w: [1.15, 1.35, 1.6][l], H: 2.5 })).filter((v) => !(v.l === 0 && Math.abs(wrap(v.t) - Math.PI / 2) < 4 / 70));
  const tunnel = { t: Math.PI / 2, F: FIELD, w: TUN.half, H: HOOD - FIELD + 0.1, tunnel: true };
  return { cx, cy, r, rim, P, wall, beside, rows, vom, tunnel, col, base };
}

// gaps [centre angle, half width in radians] -> filled angular runs over the full circle
export function runs(gaps) {
  const g = gaps.map(([c, w]) => [wrap(c) - w, wrap(c) + w]).sort((a, b) => a[0] - b[0]), m = []; for (const q of g) { const l = m[m.length - 1]; if (l && q[0] <= l[1]) l[1] = Math.max(l[1], q[1]); else m.push([...q]); }
  if (!m.length) return [[0, TAU]]; const out = []; for (let i = 0; i < m.length; i++) { const a = m[i][1], b = i + 1 < m.length ? m[i + 1][0] : m[0][0] + TAU; if (b - a > 0.002) out.push([a, b]); } return out;
}
export const steps = (a, b, n) => { const out = [a], d = TAU / n; for (let k = Math.ceil(a / d + 1e-6); k * d < b - 1e-6; k++) out.push(k * d); out.push(b); return out; };

export function buildStands(B, { seg = 240, rails = true, open = [] } = {}) { // open: arcs [centre, half width] where wall.js builds the outside
  const { P, r, rows, vom, tunnel } = B, SEC = 8, conc = Array.from({ length: SEC }, () => new Mesh3()), bench = Array.from({ length: SEC }, () => new Mesh3()), metal = new Mesh3(), brick = new Mesh3(), stone = new Mesh3(), dark = new Mesh3(), seats = [];
  const sec = (t) => Math.floor(wrap(t) / TAU * SEC) % SEC, inw = (t) => [-Math.cos(t), 0, Math.sin(t)], up = [0, 1, 0], out = (t) => [Math.cos(t), 0, -Math.sin(t)];
  // aisles of the lower tier: one from the front walk up to each vomitory, and one beside it that runs the whole way to the cross aisle
  const cap = new Map(), lowA = vom.filter((v) => v.l < 2).map((v) => (cap.set(v.t, v.F), v.t)), upA = vom.filter((v) => v.l === 2).map((v) => v.t);
  for (let i = 0, s = lowA.slice().sort((a, b) => a - b); i < s.length; i++) { const a = s[i], b = i + 1 < s.length ? s[i + 1] : s[0] + TAU, arc = (b - a) * r((a + b) / 2, 5); if (arc > 6) lowA.push(wrap((a + b) / 2)); }
  B.lowA = lowA; B.reaches = (t, h) => !cap.has(t) || h < cap.get(t); const cuts = [...vom, tunnel];
  // the stage has no spread of dirt; darken risers at the foot and vary each cast unit a little
  const tone = (k, j) => 0.9 + 0.1 * Math.abs(Math.sin(k * 12.9 + j * 4.1));
  rows.forEach((R, k) => {
    const h = R.h, h1 = R.last ? (R.tier ? TOP : WALK) : R.h1, rm = r(1, h), cut = cuts.filter((v) => h > v.F - 0.12 && h < v.F + v.H), gap = cut.map((v) => [v.t, v.w / r(v.t, h)]);
    for (const [a, b] of runs(gap)) { const s = steps(a, b, seg); for (let j = 0; j + 1 < s.length; j++) {
      const A = s[j], Z = s[j + 1], m = (A + Z) / 2, C = conc[sec(m)], ra = r(A, h), rb = r(Z, h), ea = R.last && R.tier === 0 ? r(A, 12.6) : r(A, R.h1), eb = R.last && R.tier === 0 ? r(Z, 12.6) : r(Z, R.h1), seat = !(R.tier ? upA : lowA).some((q) => Math.abs(wrap(q - m + Math.PI) - Math.PI) < TAU / seg * 0.75), v = tone(k, Math.floor(m * 20)) * (seat ? 0.42 : 1.1); // a floor full of feet, bags and shade; the aisles stay pale
     
      const u0 = A * 28, u1 = Z * 28, q0 = k * 0.33;
      C.quad(P(A, ra, h), P(Z, rb, h), P(Z, eb, h), P(A, ea, h), up, [[v, v, v], [v, v, v], [v * 0.7, v * 0.7, v * 0.7], [v * 0.7, v * 0.7, v * 0.7]], [u0, q0, u1, q0, u1, q0 + 0.33, u0, q0 + 0.33]);
      C.quad(P(A, ea, h), P(Z, eb, h), P(Z, eb, h1), P(A, ea, h1), inw(m), [[v * 0.55, v * 0.55, v * 0.55], [v * 0.55, v * 0.55, v * 0.55], [v * 0.86, v * 0.86, v * 0.86], [v * 0.86, v * 0.86, v * 0.86]], [u0, q0 + 0.33, u1, q0 + 0.33, u1, q0 + 0.45, u0, q0 + 0.45]);
    } }
    // aisles, benches, people
    const A = R.tier ? upA : lowA.filter((t) => B.reaches(t, h)), mouth = cuts.filter((v) => h <= v.F - 0.12 && h1 > v.F - 0.12), gaps = [...[...cut, ...mouth].map((v) => [v.t, (v.w + 0.25) / r(v.t, h)]), // nobody sits in the mouth of a vomitory
      ...A.map((t) => [t, 0.74 / r(t, h)])];
    for (const t of A) { if (cut.some((v) => Math.abs(wrap(v.t - t + Math.PI) - Math.PI) * r(t, h) < v.w)) continue; const w = 0.6 / r(t, h), e = R.last && R.tier === 0 ? r(t, 12.6) : r(t, R.h1), y = (h + h1) / 2, C = conc[sec(t)], f = e - 0.36; // half step with a yellow nosing
      C.quad(P(t - w, f, y), P(t + w, f, y), P(t + w, e, y), P(t - w, e, y), up, 1.5); C.quad(P(t - w, f, h), P(t + w, f, h), P(t + w, f, y - 0.05), P(t - w, f, y - 0.05), inw(t), 1.15); C.quad(P(t - w, f - 0.002, y - 0.05), P(t + w, f - 0.002, y - 0.05), P(t + w, f - 0.002, y), P(t - w, f - 0.002, y), inw(t), [1.05, 0.72, 0.1]); C.quad(P(t - w, f, y + 0.003), P(t + w, f, y + 0.003), P(t + w, f + 0.05, y + 0.003), P(t - w, f + 0.05, y + 0.003), up, [1.05, 0.72, 0.1]);
      if (rails === true && k % 4 === 1 && rows[k + 2] && rows[k + 2].tier === R.tier) { const p = P(t, e - 0.6, h), q = P(t, r(t, rows[k + 2].h) - 0.3, rows[k + 2].h); metal.beam(p, [p[0], p[1] + 0.95, p[2]], 0.04); metal.beam(q, [q[0], q[1] + 0.95, q[2]], 0.04); metal.beam([p[0], p[1] + 0.95, p[2]], [q[0], q[1] + 0.95, q[2]], 0.045); metal.beam([p[0], p[1] + 0.5, p[2]], [q[0], q[1] + 0.5, q[2]], 0.03); }
    }
    for (const [a, b] of runs(gaps)) { const s = steps(a, b, seg);
      const bo = (t) => { const f = r(t, h), e = R.last && R.tier === 0 ? r(t, 12.6) : r(t, R.h1); return f + (e - f) * 0.5; };
      for (let j = 0; j + 1 < s.length; j++) { const t0 = s[j], t1 = s[j + 1], G = bench[sec((t0 + t1) / 2)], q0 = bo(t0), q1 = bo(t1), y = h + 0.43, u0 = t0 * 30, u1 = t1 * 30;
        G.quad(P(t0, q0, y), P(t1, q1, y), P(t1, q1 + 0.27, y), P(t0, q0 + 0.27, y), up, 1, [u0, 0, u1, 0, u1, 0.27, u0, 0.27]); if (rails !== 'none') G.quad(P(t0, q0, y - 0.07), P(t1, q1, y - 0.07), P(t1, q1, y), P(t0, q0, y), inw(t0), 0.8, [u0, 0, u1, 0, u1, 0.07, u0, 0.07]); }
      const len = (b - a) * r((a + b) / 2, h), n = Math.floor((len - 0.1) / 0.465); for (let i = 0; i < n; i++) { const t = a + (b - a) * (i + 0.5) / n, e = 0.01, g0 = r(t - e, h), g1 = r(t + e, h), dx = P(t + e, g1, 0), d0 = P(t - e, g0, 0), tx = dx[0] - d0[0], tz = dx[2] - d0[2], p = P(t, bo(t) + 0.12, h); let nx = tz, nz = -tx; const c = inw(t); if (nx * c[0] + nz * c[2] < 0) { nx = -nx; nz = -nz; } seats.push([p[0], h, p[2], Math.atan2(-nx, -nz), t, R.tier, k]); } }
  });
  // ---- front walk, field wall, cross aisle, top walk and rim
  const H0 = rows[0].h, gapT = [[Math.PI / 2, TUN.half / 66]];
  const ring = (mb, r0, h0, r1, h1, hint, c0, c1, gaps = [], s = 1 / 2.4) => { for (const [a, b] of runs(gaps)) { const st = steps(a, b, seg); for (let j = 0; j + 1 < st.length; j++) { const A = st[j], Z = st[j + 1], q = (r0(A) + r1(A)) / 2, L = Math.hypot(r1(A) - r0(A), h1(A) - h0(A)) * s, M = Array.isArray(mb) ? mb[sec((A + Z) / 2)] : mb; M.quad(P(A, r0(A), h0(A)), P(Z, r0(Z), h0(Z)), P(Z, r1(Z), h1(Z)), P(A, r1(A), h1(A)), hint === up ? up : hint === 1 ? out(A) : inw(A), [c0, c0, c1, c1].map((x) => (typeof x === 'number' ? [x, x, x] : x)), [A * 90 * s, 0, Z * 90 * s, 0, Z * 90 * s, L, A * 90 * s, L]); } } };
  const K = (v) => () => v, W = B.wall, r0 = (t) => r(t, H0);
  ring(conc, W, K(H0), r0, K(H0), up, 0.5, 0.55, gapT);
  // the wall stands straight at the turf: buff brick under a thin stone cap along the sidelines, navy pads with seams round the ends and corners, a strip of brick above them
  const CAPH = H0 + 0.5, isPad = (t) => !B.beside(t), ST = Array.from({ length: 360 }, (_, i) => i * TAU / 360), pads = new Mesh3(), covers = [], crews = [];
  ring(brick, W, K(FIELD - 0.1), W, K(CAPH - 0.1), 0, 0.7, 1, gapT); ring(brick, (t) => W(t) + 0.3, K(H0), (t) => W(t) + 0.3, K(CAPH - 0.1), 1, 0.6, 0.9, gapT);
  ring(stone, (t) => W(t) - 0.04, K(CAPH), (t) => W(t) + 0.34, K(CAPH), up, 0.9, 0.9, gapT); ring(stone, (t) => W(t) - 0.04, K(CAPH - 0.1), (t) => W(t) - 0.04, K(CAPH), 0, 0.8, 0.9, gapT);
  for (let i = 0; i < 360; i++) { const A = ST[i], Z = (i === 359 ? TAU : ST[i + 1]), m = (A + Z) / 2; if (!isPad(m) || Math.abs(m - Math.PI / 2) < (TUN.half + 0.9) / 63) continue; // one pad to a degree: 0.8 to 1.2 m
    const g = 0.009 / W(m), a0 = A + g, z0 = Z - g, lo = FIELD + 0.03, hi = H0 + 0.24, Q = (t, d, h) => P(t, W(t) - d, h), tone = 0.92 + 0.12 * (((i * 37) % 11) / 10);
    pads.quad(Q(a0, 0.09, lo), Q(z0, 0.09, lo), Q(z0, 0.09, hi - 0.03), Q(a0, 0.09, hi - 0.03), inw(m), tone); pads.quad(Q(a0, 0.09, hi - 0.03), Q(z0, 0.09, hi - 0.03), Q(z0, 0, hi), Q(a0, 0, hi), up, tone * 1.1); for (const [q, k] of [[a0, -1], [z0, 1]]) pads.quad(Q(q, 0, lo), Q(q, 0.09, lo), Q(q, 0.09, hi - 0.03), Q(q, 0, hi), [-Math.sin(q) * k, 0, -Math.cos(q) * k], tone * 0.5); }
  // seats on the flat behind the wall
  let q7 = 11; const rn = () => ((q7 = (q7 * 16807) % 2147483647) / 2147483647), spot = (t, q, sit) => { const p = P(t, q, H0), c = inw(t); seats.push([p[0], H0, p[2], Math.atan2(-c[0], -c[2]), t, 0, sit ? (rn() < 0.6 ? 0 : -1) : -1, 1.1]); };
  for (let i = 0; i < 360; i++) { const A = ST[i], Z = (i === 359 ? TAU : ST[i + 1]), m = (A + Z) / 2; if (Math.abs(m - Math.PI / 2) < (TUN.half + 1) / 63) continue; const lane = lowA.some((a) => Math.abs(wrap(a - m + Math.PI) - Math.PI) * W(m) < 1.0), depth = r0(m) - W(m);
    if (isPad(m)) { if (lane) continue; const n = Math.max(1, Math.floor((depth - 0.75) / 0.95)); for (let k = 0; k < n; k++) { const o = 0.55 + (depth - 1.25) * (n > 1 ? k / (n - 1) : 0.3); bench[sec(m)].quad(P(A, W(A) + o + 0.1, H0 + 0.43), P(Z, W(Z) + o + 0.1, H0 + 0.43), P(Z, W(Z) + o + 0.38, H0 + 0.43), P(A, W(A) + o + 0.38, H0 + 0.43), up); bench[sec(m)].quad(P(A, W(A) + o + 0.1, H0 + 0.34), P(Z, W(Z) + o + 0.1, H0 + 0.34), P(Z, W(Z) + o + 0.1, H0 + 0.43), P(A, W(A) + o + 0.1, H0 + 0.43), inw(m), 0.8); const c = Math.round((Z - A) * W(m) / 0.52); for (let j = 0; j < c; j++) { const t = A + (Z - A) * (j + 0.5) / c; spot(t, W(t) + o + 0.22, true); } } }
    else { const o = 0.42, w = 2.5, K7 = Math.floor(i / 5) % 7, gold = K7 === 0 || K7 === 1 || K7 === 4, crew = K7 === 3 && i % 5 === 2, cc = K7 === 3 && i % 5 > 0 && i % 5 < 4; if (gold) { const k = Math.floor(i / 5), l = covers[covers.length - 1]; if (l?.k === k) l.b = Z; else covers.push({ k, a: A, b: Z }); } // yellow covers in lengths, as on photographs of the 2020s
      if (crew && depth > 3.4) { const t = (A + Z) / 2, p = P(t, W(t) + 1.55, H0), c = inw(t), a = P(t - 1.15 / W(t), W(t) + 1.55, H0 + 0.17), b = P(t + 1.15 / W(t), W(t) + 1.55, H0 + 0.17); { const C = conc[sec(m)]; C.beam(a, b, 1.9, 0.62, 0.34); } crews.push({ t: 'camera', p: [p[0] + c[0] * 0.35, H0 + 0.34, p[2] + c[2] * 0.35], yaw: Math.atan2(c[0], c[2]) }); const o1 = P(t + 0.35 / W(t), W(t) + 2.1, H0 + 0.34); seats.push([o1[0], H0 + 0.34, o1[2], Math.atan2(-c[0], -c[2]), t, 0, -1, 1.1]); } // a riser with a camera and whoever works it
      if (i % 5 < 4) { const q = (t, d) => P(t, W(t) + d, H0 + 0.02), k = 0.36 + 0.03 * Math.sin(i * 1.7), k1 = 0.36 + 0.03 * Math.sin((i + 1) * 1.7); metal.beam(q(A, k), q(Z, k1), 0.028); metal.beam(q(A, k + 0.05), q(Z, k1 + 0.07), 0.02); } // cables along the foot of the wall
      for (const d of gold ? [w + 1.0, w + 1.7] : cc ? [w + 1.2] : [0.5, 1.15, 1.9, 2.75, w + 1.3]) { const c = Math.max(1, Math.round((Z - A) * W(m) / 0.8)); if (d < depth - 0.2 && (gold || d > 3 || d < 0.6 || i % 5 > 0)) for (let j = 0; j < c; j++) if (rn() < (d < 0.6 ? 0.8 : 0.62)) spot(A + (Z - A) * (j + rn()) / c, W(m) + d, false); } } }
  const tarps = covers.map(({ a, b }) => { const O = 0.42 + 1.31, p = P(a, W(a) + O, H0), q = P(b, W(b) + O, H0), dx = q[0] - p[0], dz = q[2] - p[2], m = inw((a + b) / 2), yaw = Math.atan2(-dz, dx); return { t: 'cover', p: [(p[0] + q[0]) / 2, H0 + 0.004, (p[2] + q[2]) / 2], yaw: m[0] * Math.sin(yaw) + m[2] * Math.cos(yaw) < 0 ? yaw + Math.PI : yaw, sx: Math.hypot(dx, dz) / 5.06 }; }); // stadium/fittings.js draws them
  const w0 = (t) => r(t, 12.6), w1 = (t) => r(t, 14.5) - 0.05, upGap = vom.filter((v) => v.l === 2).map((v) => [v.t, v.w / r(v.t, 14.5)]);
  ring(conc, w0, K(WALK), w1, K(WALK), up, 0.62, 0.5); for (let t = 0; t < TAU; t += 0.0125) for (const d of [0.7, 1.7, 2.6]) if (rn() < 0.55) { const u = t + rn() * 0.01, q = w0(u) + d, p = P(u, q, WALK), c = inw(u); if (q < w1(u) - 0.4) seats.push([p[0], WALK, p[2], Math.atan2(-c[0], -c[2]) + (rn() < 0.35 ? (rn() < 0.5 ? 1.6 : -1.6) : 0), u, 0, -1, 0.9]); }
  ring(conc, w1, K(WALK), w1, K(rows.find((q) => q.tier).h + 0.75), 0, 0.5, 0.66, upGap); ring(conc, w1, K(rows.find((q) => q.tier).h + 0.75), (t) => w1(t) + 0.16, K(rows.find((q) => q.tier).h + 0.75), up, 0.72, 0.72, upGap); ring(conc, (t) => w1(t) + 0.16, K(rows.find((q) => q.tier).h), (t) => w1(t) + 0.16, K(rows.find((q) => q.tier).h + 0.75), 1, 0.6, 0.8, upGap);
  if (rails === true) for (let i = 0; i < seg; i++) { const t0 = i * TAU / seg, t1 = (i + 1) * TAU / seg, p = P(t0, w0(t0) + 0.08, WALK), q = P(t1, w0(t1) + 0.08, WALK), mid = (t0 + t1) / 2; if (lowA.some((a) => !cap.has(a) && Math.abs(wrap(a - mid + Math.PI) - Math.PI) * 90 < 2.2)) continue; metal.beam(p, [p[0], p[1] + 1.05, p[2]], 0.045); metal.beam(q, [q[0], q[1] + 1.05, q[2]], 0.045); for (const y of [1.05, 0.72, 0.4]) metal.beam([p[0], p[1] + y, p[2]], [q[0], q[1] + y, q[2]], 0.035); }
  const PREM = [[0, 0.645], [Math.PI, 0.645]], e0 = (t) => r(t, 21.6), e1 = (t) => B.rim(t)[0], eh = (t) => Math.min(24.1, B.rim(t)[1]);
  ring(conc, e0, K(TOP), e1, K(TOP), up, 0.75, 0.6); ring(brick, e1, K(TOP), e1, eh, 0, 0.7, 1, PREM); ring(brick, (t) => e1(t) + 0.5, K(8.2), (t) => e1(t) + 0.5, eh, 1, 0.8, 1, open);
  ring(stone, (t) => e1(t) - 0.08, eh, (t) => e1(t) + 0.58, eh, up, 1, 1, [...open, ...PREM]); ring(stone, (t) => e1(t) - 0.08, (t) => eh(t) - 0.28, (t) => e1(t) - 0.08, eh, 0, 0.85, 1, PREM); ring(stone, (t) => e1(t) + 0.58, (t) => eh(t) - 0.28, (t) => e1(t) + 0.58, eh, 1, 0.85, 1, open);
  // ---- vomitories: floor, cheek walls that follow the rake, the lit throat and the guard rail over it
  for (const v of vom) {
    const y = v.F, rs = rows.filter((R) => R.h > y - 0.12 && R.h < y + v.H), rIn = v.l === 2 ? r(v.t, 14.5) - 0.1 : r(v.t, rs[0].h), last = rs[rs.length - 1], rOut = r(v.t, last.h1), aw = (q) => v.w / q, C = conc[sec(v.t)], end = rOut + (v.l ? 2.2 : 0); v.in = rIn; v.out = rOut; // the lowest ring runs through to the concourse (hall.js); the others end at closed doors
    const Q = (s, q, h) => P(v.t + s * aw(q), q, h);
    C.quad(Q(-1, rIn, y), Q(1, rIn, y), Q(1, end, y), Q(-1, end, y), up, [[0.9, 0.9, 0.9], [0.9, 0.9, 0.9], [0.5, 0.5, 0.5], [0.5, 0.5, 0.5]]);
    for (const s of [-1, 1]) { const side = [Math.sin(v.t) * s, 0, Math.cos(v.t) * s];
      for (const R of rs) { const a = r(v.t, R.h), b = r(v.t, R.h1), sd = (R.h - y) / v.H; C.quad(Q(s, a, y), Q(s, b, y), Q(s, b, R.h1 + 0.02), Q(s, a, R.h + 0.02), side, 0.8 - 0.35 * sd); C.quad(Q(s * 1.12, a, R.h), Q(s * 1.12, b, R.h), Q(s * 1.12, b, R.h1 + 0.8), Q(s * 1.12, a, R.h + 0.8), [-side[0], 0, -side[2]], 0.85); C.quad(Q(s, a, R.h), Q(s, b, R.h1), Q(s, b, R.h1 + 0.8), Q(s, a, R.h + 0.8), side, 0.92); C.quad(Q(s, a, R.h + 0.8), Q(s, b, R.h1 + 0.8), Q(s * 1.12, b, R.h1 + 0.8), Q(s * 1.12, a, R.h + 0.8), up, 1); }
      if (v.l) C.quad(Q(s, rOut, y), Q(s, end, y), Q(s, end, y + v.H), Q(s, rOut, y + v.H), side, 0.6); }
    if (v.l) { C.quad(Q(-1, end, y), Q(1, end, y), Q(1, end, y + v.H), Q(-1, end, y + v.H), inw(v.t), 0.55); C.quad(Q(-1, rOut, y + v.H - 0.12), Q(1, rOut, y + v.H - 0.12), Q(1, end, y + v.H - 0.12), Q(-1, end, y + v.H - 0.12), [0, -1, 0], 0.45);
      for (const s of [-1, 1]) metal.quad(Q(s * 0.02, end - 0.03, y + 0.02), Q(s * 0.82, end - 0.03, y + 0.02), Q(s * 0.82, end - 0.03, y + 2.15), Q(s * 0.02, end - 0.03, y + 2.15), inw(v.t), 1.6); }
    const top = last.h1 + 0.95; C.quad(Q(-1.12, rOut, y + v.H - 0.12), Q(1.12, rOut, y + v.H - 0.12), Q(1.12, rOut, top), Q(-1.12, rOut, top), inw(v.t), 0.95); C.quad(Q(-1.12, rOut, top), Q(1.12, rOut, top), Q(1.12, rOut + 0.15, top), Q(-1.12, rOut + 0.15, top), up, 1); C.quad(Q(-1.12, rOut + 0.15, last.h), Q(1.12, rOut + 0.15, last.h), Q(1.12, rOut + 0.15, top), Q(-1.12, rOut + 0.15, top), out(v.t), 0.8);
    // section number plate over the opening
    v.sign = { p: P(v.t, rOut - 0.02, (y + v.H + top) / 2), yaw: Math.atan2(-Math.cos(v.t), Math.sin(v.t)) };
  }
  return { pads, tarps, crews, conc, bench, metal, brick, stone, dark, seats, H0 };
}
