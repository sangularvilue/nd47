// Fieldstones as real geometry. Every stone is a rounded polyhedron: the soft minimum of a handful of planes, pushed about by noise.
// A wall is laid by dropping large and small seeds on the unrolled face, cutting their cells against each other, against the arch and
// against the few stones with a shape of their own, and then chinking whatever gap is left with small ones.
import * as THREE from 'three';
import { mulberry } from '../geo.js';
import { patch } from '../materials.js';
import { clamp, ss, lerp, fbm, noise, frame, reach, inRing, MOUTH, MOUTH_L, mouthAt, carrier, NICHE, SLOT, OWN, X0, X1, topAt, RACK_GLOW } from './plan.js';

// linear colours round 1: mid grey, pale, grey, pink, tan, blue-grey, dark
const TONES = [[0.74, 0.74, 0.73, 26], [1.1, 1.1, 1.08, 17], [0.55, 0.55, 0.54, 17], [0.86, 0.71, 0.65, 9], [0.76, 0.67, 0.54, 8], [0.6, 0.65, 0.69, 10], [0.3, 0.3, 0.3, 13]], TW = TONES.reduce((s, t) => s + t[3], 0);
export const pickTone = (r) => { let x = r * TW; for (const t of TONES) if ((x -= t[3]) <= 0) return t; return TONES[0]; };

export class Rocks { // collects stones into one geometry
  constructor() { this.p = []; this.c = []; this.uv = []; this.i = []; this.n = 0; }
  // F: { p, U, V, N } frame. planes: [nx, ny, nz, d] in that frame. o: { k rounding, tone, half: front only, soot, floor: height of the mortar, detail, rough, seed, r: rough size }
  add(F, planes, o) {
    const { k = 9, tone, half = false, bed = -9, lod = 0, r, seed, moss = 0, soot = 0, rough = 1 } = o, big = Math.sqrt(clamp(r / 0.45, 0.25, 2.2));
    const nr = Math.max(3, Math.round((half ? 8 : 12) * big * [0.9, 0.56, 0.34][lod])), T = half ? 1.72 : Math.PI, base = this.n, ax = seed * 91.7, lum = Math.min(1, (tone[0] + tone[1] + tone[2]) / 2.6), f = 1.35 / Math.max(0.3, r), A = 0.13 * rough * Math.min(r, 0.7), O = [(seed * 7.13) % 1, (seed * 13.7) % 1];
    // meridians: through the corners of the outline if there is one, so that corners stay corners, and evenly between them
    let ns = Math.max(7, Math.round((half ? 19 : 22) * big * [1, 0.62, 0.4][lod])), az;
    if (o.az) { az = o.az.map((q) => (q + 12.56636) % 6.283185).sort((p, q) => p - q); while (az.length < ns) { let bi = 0, bg = -1; for (let i = 0; i < az.length; i++) { const e = i + 1 < az.length ? az[i + 1] - az[i] : az[0] + 6.283185 - az[i]; if (e > bg) { bg = e; bi = i; } } az.splice(bi + 1, 0, az[bi] + bg / 2); } ns = az.length; }
    const dir = (th, ph) => { const st = Math.sin(th), x = Math.cos(ph) * st * o.sx, y = Math.sin(ph) * st * o.sy, z = Math.cos(th) * o.sz, l = 1 / Math.hypot(x, y, z); return [x * l, y * l, z * l]; };
    // where the face turns into the side: the rings close up there, so the arris is crisp without many triangles
    const rim = az?.map((ph) => { for (let i = 1; i < 40; i++) { const d = dir(T * i / 40, ph); let m = 0, w = null; for (const q of planes) { const t = (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / q[3]; if (t > m) { m = t; w = q; } } if (w && w[2] < 0.5) return T * (i - 0.5) / 40; } return T * 0.7; });
    const inner = Math.max(1, Math.round(nr * 0.55)), cuts = [...Array.from({ length: inner }, (_, i) => [0.93 * (i + 1) / inner, 0]), [1.02, 0], ...(lod < 2 ? [[1, 0.22]] : []), [1, 0.6], [1, 1]], rows = az ? cuts.length : nr;
    const theta = (j, i) => (az ? cuts[j - 1][0] * rim[i] + (T - rim[i]) * cuts[j - 1][1] : T * j / nr);
    const ring = (v, th, ph) => {
      const d = dir(th, ph); let s = 0;
      for (const q of planes) { const t = (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / q[3]; if (t > 0) s += t ** k; }
      let R = s ** (-1 / k); const P = [d[0] * R, d[1] * R, d[2] * R], a = fbm(P[0] * f + ax, P[1] * f, P[2] * f) - 0.5, b = fbm(P[0] * f * 3.1 + ax, P[1] * f * 3.1 + 5, P[2] * f * 3.1) - 0.5, cr1 = Math.abs(noise(P[0] * f * 0.9 + ax + 9, P[1] * f * 1.7, P[2] * f) - 0.5); // broad lumps, small ones, and a split running across
      const h = A * (a * 1.25 + b * 0.42) - A * 0.42 * (1 - ss(0, 0.045, cr1)); R += h; for (let i = 0; i < 3; i++) P[i] = d[i] * R;
      const W = [0, 1, 2].map((i) => F.p[i] + F.U[i] * P[0] + F.V[i] * P[1] + F.N[i] * P[2]); this.p.push(...W);
      const wy = F.U[1] * d[0] + F.V[1] * d[1] + F.N[1] * d[2], ao = bed > -5 ? lerp(0.3, 1, ss(bed - 0.01, bed + Math.min(0.13, 0.35 * r), P[2])) : lerp(0.4, 1, ss(-0.75, 0.3, wy)); // dirt and shade gather in the joint
      const blot = 0.8 + 0.5 * fbm(P[0] * 2.3 + ax, P[1] * 2.3, P[2] * 2.3 + 4) + 0.3 * b, dark = 1 - 0.38 * ss(0.56, 0.74, fbm(P[0] * 1.6 + ax * 2, P[1] * 1.6 + 8, P[2] * 1.6)), pale = 0.5 * ss(0.6, 0.72, fbm(P[0] * 3.6 + ax * 3, P[1] * 6, P[2] * 3.6)), m = moss * ss(0.5, 0.66, fbm(W[0] * 1.7, W[1] * 1.7, W[2] * 1.7)) * ss(0.0, 0.7, wy + 0.25), g = ao * blot * dark * (1 - soot);
      const vein = 0.85 * (1 - ss(0.004, 0.03, Math.abs(noise(P[0] * 1.5 + ax * 5, P[1] * 1.5, P[2] * 1.5) - 0.5))) * (seed % 1 < 0.35 ? 1 : 0);
      for (let i = 0; i < 3; i++) this.c.push(lerp(lerp(tone[i], 1.35 * lum, Math.max(pale * 0.6, vein * 0.5)) * g, [0.34, 0.4, 0.2][i] * g, m));
      this.uv.push(O[0], O[1]); this.n++; void v; // the texture is laid on from three sides (rockSkin): uv only says where this stone's piece of it starts
    };
    ring(0, 0, 0); for (let j = 1; j <= rows; j++) for (let i = 0; i < ns; i++) ring(j, theta(j, i), az ? az[i] : 6.28318 * (i + 0.5 * (j & 1)) / ns);
    for (let i = 0; i < ns; i++) this.i.push(base, base + 1 + i, base + 1 + (i + 1) % ns);
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < ns; i++) { const a = base + 1 + j * ns, b = a + ns, n = (i + 1) % ns; if (j & 1 && !az) this.i.push(a + i, b + i, a + n, a + n, b + i, b + n); else this.i.push(a + i, b + i, b + n, a + i, b + n, a + n); }
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setIndex(this.i); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
  }
}

// a loose boulder with half sizes a (along U), b (along V), c (along N)
export function boulder(rocks, F, a, b, c, rng, o = {}) {
  const planes = [], n = 11; for (let i = 0; i < n; i++) { const z = 1 - 2 * (i + 0.5) / n, t = i * 2.39996 + rng() * 0.9, q = Math.sqrt(1 - z * z), x = q * Math.cos(t), y = q * Math.sin(t); planes.push([x, y, z, Math.hypot(x * a, y * b, z * c) * (0.72 + rng() * 0.42)]); }
  rocks.add(F, planes, { k: 13 + rng() * 12, tone: pickTone(rng()), r: Math.cbrt(a * b * c) * 1.05, sx: a, sy: b, sz: c, seed: rng(), moss: 0.5, ...o });
}

// ---------- laying the wall ----------
const area = (P) => { let s = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) s += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return s / 2; };
const cut = (P, a, b, c) => { const o = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], d = a * p[0] + b * p[1] - c, e = a * q[0] + b * q[1] - c; if (d <= 0) o.push(p); if ((d < 0 && e > 0) || (d > 0 && e < 0)) { const t = d / (d - e); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return o; };
const centre = (P) => { const A = area(P); let x = 0, y = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const w = P[j][0] * P[i][1] - P[i][0] * P[j][1]; x += (P[i][0] + P[j][0]) * w; y += (P[i][1] + P[j][1]) * w; } return [x / A / 6, y / A / 6]; };
const ccw = (P) => (area(P) < 0 ? P.slice().reverse() : P);
// the edge of a convex ring that parts it best from a point: a line nx x + ny y = d with the point beyond it
const parting = (R, x, y) => { let b = null; for (let i = 0; i < R.length; i++) { const p = R[i], q = R[(i + 1) % R.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1e-6) continue; const nx = (q[1] - p[1]) / l, ny = -(q[0] - p[0]) / l, d = nx * p[0] + ny * p[1], s = nx * x + ny * y - d; if (!b || s > b.s) b = { nx, ny, d, s }; } return b; };

export function layWall() {
  const rng = mulberry(1896), cells = [], fixed = [];
  { // voussoirs: long stones standing round the arch, longest at the crown
    let l = 1.95; const end = MOUTH_L - 1.75;
    while (l < end) { const mid = Math.abs(l / MOUTH_L - 0.5), key = Math.abs(mouthAt(l)[0] - 0.05) < 0.3 && !fixed.key; let w = key ? 0.62 : 0.24 + rng() ** 1.4 * 0.3; if (end - l - w < 0.24) w = end - l; if (key) fixed.key = true; const len = key ? 1.2 : lerp(1.0, 0.62, ss(0.1, 0.42, mid)) * (0.82 + rng() * 0.36), a = mouthAt(l - 0.015), b = mouthAt(l + w + 0.015), o = (p, d) => [p[0] + p[2] * d, p[1] + p[3] * d], e = mouthAt(l + w * (0.3 + 0.4 * rng())); fixed.push({ P: ccw([o(a, -0.02 - rng() * 0.07), o(e, -0.05 - rng() * 0.07), o(b, -0.02 - rng() * 0.07), o(b, len * (0.8 + rng() * 0.14)), o(e, len * 1.02), o(a, len * (0.8 + rng() * 0.14))]), h: 0.2 + rng() * 0.2, ring: 1 }); l += w; }
    for (let i = 1; i < MOUTH.length; i++) { const p = MOUTH[i - 1], q = MOUTH[i], c = [0, 1]; fixed.push({ P: ccw([p, q, c]), hole: 1 }); }
    fixed.push({ P: ccw([[MOUTH[0][0], -0.3], [MOUTH.at(-1)[0], -0.3], MOUTH.at(-1), [0, 1], MOUTH[0]]), hole: 1 }); // and no foot of a stone reaches in over the threshold
    for (const [P, h] of OWN) fixed.push({ P: ccw(P), h, own: 1 });
    for (const P of [[[3.92, 3.98], [4.98, 3.98], [5.0, 5.1], [3.96, 5.4]], [[3.96, 5.4], [5.0, 5.1], [4.74, 5.5], [4.7, 6.35], [4.2, 6.35], [3.98, 5.7]], SLOT]) fixed.push({ P: ccw(P), hole: 1 });
  }
  // seeds, big ones first; stones lie wider than they are high
  const SX = 1.42, seeds = [], free = (x, y, m) => { for (const f of fixed) { const b = parting(f.P, x, y); if (b.s < m && inRing(x, y, f.P)) return false; if (b.s < m) { const c = centre(f.P); if (Math.hypot(x - c[0], y - c[1]) < 1.2 && b.s < m) return false; } } return true; };
  for (const [r0, r1, tries] of [[0.5, 0.66, 90], [0.33, 0.46, 700], [0.2, 0.31, 4500], [0.11, 0.17, 9000]]) for (let t = 0; t < tries; t++) {
    const u = lerp(X0, X1, rng()), s = rng() * (reach(u) + 0.1), back = s > topAt(u) + 0.5; if (back && (r1 < 0.4 || u > 6.2)) continue; const r = lerp(r0, r1, rng()) * (s < 1.6 ? 1.08 : 1); if (inRing(u, s, MOUTH) || !free(u, s, r * 0.62)) continue;
    if (seeds.every((q) => Math.hypot((q.u - u) / SX, q.s - s) > (q.r + r) * 0.8)) seeds.push({ u, s, r });
  }
  for (const a of seeds) {
    let P = [[a.u - 1.6, a.s - 1.1], [a.u + 1.6, a.s - 1.1], [a.u + 1.6, a.s + 1.1], [a.u - 1.6, a.s + 1.1]]; P = cut(P, 0, -1, 0.12); P = cut(P, 1, 0, a.s > topAt(a.u) + 0.2 ? 6.4 : X1 + 0.06); P = cut(P, -1, 0, 0.06 - X0); P = cut(P, 0, 1, reach(a.u) + 0.1);
    for (const b of seeds) { if (a === b) continue; const dx = (b.u - a.u) / SX, dy = b.s - a.s, D = dx * dx + dy * dy; if (D > 9) continue; const m = (D + a.r * a.r - b.r * b.r) / 2; P = cut(P, dx / SX, dy, m + dx * a.u / SX + dy * a.s); if (P.length < 3) break; }
    if (P.length > 2) for (const f of fixed) { // where a cell runs into something already set, give up as little of it as one straight cut allows
      const c = centre(f.P); if (Math.hypot(c[0] - a.u, c[1] - a.s) > 3.4) continue; let O = f.P; for (let i = 0; i < P.length && O.length > 2; i++) { const p = P[i], q = P[(i + 1) % P.length]; O = cut(O, q[1] - p[1], p[0] - q[0], (q[1] - p[1]) * p[0] - (q[0] - p[0]) * p[1]); } if (O.length < 3 || area(O) < 1e-4) continue;
      let best = [], ba = 0; for (let i = 0; i < f.P.length; i++) { const p = f.P[i], q = f.P[(i + 1) % f.P.length], nx = q[1] - p[1], ny = p[0] - q[0], K = cut(P, -nx, -ny, -(nx * p[0] + ny * p[1])); if (K.length > 2 && area(K) > ba) { ba = area(K); best = K; } } P = best; if (P.length < 3) break; }
    if (P.length > 2 && area(P) > 0.02 && !((c) => inRing(c[0], Math.max(0.03, c[1]), MOUTH))(centre(P))) cells.push({ P, h: 0.13 + 0.3 * a.r * (0.6 + rng() * 0.8) });
  }
  for (const f of fixed) if (!f.hole) cells.push(f);
  // chinking: small stones wherever a gap is left
  const G = 0.045, w = Math.ceil((X1 - X0) / G), hgt = Math.ceil(8.8 / G), full = new Uint8Array(w * hgt), mark = (P) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } for (let j = Math.max(0, Math.floor(y0 / G)); j <= Math.min(hgt - 1, y1 / G); j++) for (let i = Math.max(0, Math.floor((x0 - X0) / G)); i <= Math.min(w - 1, (x1 - X0) / G); i++) if (inRing(X0 + (i + 0.5) * G, (j + 0.5) * G, P)) full[j * w + i] = 1; };
  for (const c of cells) { const m = centre(c.P); mark(c.P.map((p) => { const l = Math.hypot(p[0] - m[0], p[1] - m[1]); return [m[0] + (p[0] - m[0]) * (1 - 0.075 * l / (l + 0.2)), m[1] + (p[1] - m[1]) * (1 - 0.075 * l / (l + 0.2))]; })); } mark(MOUTH); mark(NICHE); mark(SLOT);
  const spots = []; for (let j = 0; j < hgt; j++) for (let i = 0; i < w; i++) if (!full[j * w + i]) { let d = 1; for (; d < 9; d++) { let hit = false; for (let a = 0; a < 12 && !hit; a++) { const x = Math.round(i + Math.cos(a * 0.5236) * d), y = Math.round(j + Math.sin(a * 0.5236) * d); if (y >= 0 && (x < 0 || x >= w || y >= hgt || full[y * w + x])) hit = true; } if (hit) break; } if (d > 1) spots.push([d, i, j]); }
  spots.sort((a, b) => b[0] - a[0]); for (const [d, i, j] of spots) { if (full[j * w + i]) continue; const x = X0 + (i + 0.5) * G, y = (j + 0.5) * G, r = d * G * 0.98, n = 6, a0 = rng() * 6.28, P = Array.from({ length: n }, (_, k) => [x + Math.cos(a0 + k / n * 6.283) * r * 1.3, y + Math.sin(a0 + k / n * 6.283) * r]); if (y > topAt(x) + 0.4) continue; cells.push({ P, h: 0.1 + r * 0.45, small: 1 }); mark(P.map((p) => [x + (p[0] - x) * 1.35, y + (p[1] - y) * 1.35])); }
  return cells;
}

const MORTAR = 0.045;
// one level of detail of the laid wall
export function buildWall(cells, lod, mat) {
  const rocks = new Rocks(), rng = mulberry(77);
  for (const c of cells) {
    const seed = rng(), q = Array.from({ length: 16 }, rng), m = centre(c.P), F = frame(m[0], m[1]), loc = [];
    for (const p of c.P) { const w = frame(p[0], p[1]).p, d = [w[0] - F.p[0], w[1] - F.p[1], w[2] - F.p[2]]; loc.push([d[0] * F.U[0] + d[1] * F.U[1] + d[2] * F.U[2], d[0] * F.V[0] + d[1] * F.V[1] + d[2] * F.V[2]]); }
    const P = ccw(loc), A = Math.abs(area(P)), r = Math.sqrt(A) * 0.56, gap = c.small ? 0 : c.ring ? 0.006 : 0.002 + 0.007 * q[0], planes = [], g = centre(P); if (lod === 2 && c.small) continue;
    let sx = 0, sy = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.02) continue; const nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, t = 0.02 + 0.13 * ((seed * 57.3 + i * 0.618) % 1), d = Math.max(0.03, nx * (a[0] - g[0]) + ny * (a[1] - g[1]) - gap), n = Math.hypot(1, t); planes.push([nx / n, ny / n, t / n, d / n * 1.02]); }
    for (const p of P) { sx = Math.max(sx, Math.abs(p[0] - g[0])); sy = Math.max(sy, Math.abs(p[1] - g[1])); }
    const h = c.h + 0.05, tilt = c.ring ? 0.12 : 0.24, tx = (q[1] - 0.5) * 2 * tilt, ty = (q[2] - 0.6) * 2 * tilt, n = Math.hypot(tx, ty, 1); planes.push([tx / n, ty / n, 1 / n, h]);
    for (let i = 0; i < (c.small ? 1 : 4); i++) { const a = q[3 + i] * 6.283, b = 0.5 + q[7 + i] * 0.6, s = Math.sin(b), z = Math.cos(b), e = Math.abs(Math.cos(a)) * sx + Math.abs(Math.sin(a)) * sy; planes.push([Math.cos(a) * s, Math.sin(a) * s, z, (h * z + e * s * 0.8) * (0.78 + 0.32 * q[12 + i])]); } // broken corners
    if (!c.small) for (let i = 0; i < 2; i++) { const a = q[(15 + i * 5) % 16] * 6.283 + i * 2.4, b = 0.16 + 0.34 * q[(13 + i) % 16], s = Math.sin(b), z = Math.cos(b), e = Math.abs(Math.cos(a)) * sx + Math.abs(Math.sin(a)) * sy; planes.push([Math.cos(a) * s, Math.sin(a) * s, z, h * z + e * s * (0.05 + 0.4 * q[(4 + i * 7) % 16])]); } // the split faces
    planes.push([0, 0, -1, 0.4]);
    const o = [0, 1, 2].map((i) => F.p[i] + F.U[i] * g[0] + F.V[i] * g[1] - F.N[i] * 0.05), near = c.ring ? 0.22 * q[11] : 0, soot = F.p[1] < 4.3 && F.p[0] > -4.4 && F.p[0] < 4.2 ? near : 0, tone = pickTone(q[10]).slice(0, 3).map((v) => v * (0.76 + 0.44 * seed));
    rocks.add({ ...F, p: o }, planes, { k: c.small ? 14 : 24 + q[11] * 26, az: P.map((p) => Math.atan2((p[1] - g[1]) / Math.max(sy, 0.06), (p[0] - g[0]) / Math.max(sx, 0.06))), tone, half: true, bed: MORTAR + 0.05, lod, r, seed, sx: Math.max(sx, 0.06), sy: Math.max(sy, 0.06), sz: h * 0.9, moss: 0.35 * ss(4, 8, F.p[1]) + 0.25, soot });
  }
  // the outline: chunky stones along the long left slope, flat slabs capping the high right end
  for (let u = X0 + 0.3; u < 6.5; ) { const flat = u > -0.6, a = (flat ? 0.42 : 0.33) + rng() * 0.2, b = flat ? 0.13 + rng() * 0.07 : 0.2 + rng() * 0.12, x = u + a * 0.8, y = topAt(x), sl = Math.atan2(topAt(x + 0.3) - topAt(x - 0.3), 0.6) * 0.8 + (rng() - 0.5) * 0.12, c = Math.cos(sl), s = Math.sin(sl), z = carrier(x, y - 0.35)[2]; boulder(rocks, { p: [x, y - (flat ? 0.02 : 0.1), z - 0.16 + rng() * 0.1], U: [c, s, 0], V: [-s, c, 0], N: [0, 0, 1] }, a, b, 0.36, rng, { lod, k: 13, moss: 0.4, tone: pickTone(rng()) }); u += a * 1.75 * c; }
  return rocks.mesh(mat);
}

// the mortar the stones sit in, with holes for the cave and the niches
export function buildMortar(step, mat) {
  const nu = Math.ceil((X1 - X0) / step), nv = Math.ceil(11.5 / step), pos = [], col = [], uv = [], ok = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = X0 + (X1 - X0) * i / nu, s = Math.min(j * step, reach(u)), F = frame(u, s), h = MORTAR + 0.05 * (fbm(u * 5, s * 5) - 0.5), v = 0.62 + 0.5 * fbm(u * 3, s * 3 + 7); pos.push(F.p[0] + F.N[0] * h, F.p[1] + F.N[1] * h, F.p[2] + F.N[2] * h); col.push(0.42 * v, 0.385 * v, 0.33 * v); uv.push(0.3, 0.7); ok.push([u, s]); }
  // a corner that falls into a hole is drawn back to the hole's edge and tucked in behind the stones there
  const holes = [MOUTH, NICHE, SLOT], hole = ok.map((a) => holes.findIndex((R) => inRing(a[0], Math.max(0.03, a[1]), R)));
  hole.forEach((h, k) => { if (h < 0) return; const R = holes[h], [u, s] = ok[k]; let b = null; for (let i = 0; i < R.length - (h ? 0 : 1); i++) { const p = R[i], q = R[(i + 1) % R.length], ex = q[0] - p[0], ey = q[1] - p[1], t = clamp(((u - p[0]) * ex + (s - p[1]) * ey) / (ex * ex + ey * ey)), x = p[0] + ex * t, y = p[1] + ey * t, d = Math.hypot(x - u, y - s); if (!b || d < b[2]) b = [x, y, d]; }
    const l = b[2] || 1, x = b[0] + (b[0] - u) / l * 0.05, y = Math.max(0, b[1] + (b[1] - s) / l * 0.05), F = frame(x, y); for (let i = 0; i < 3; i++) pos[k * 3 + i] = F.p[i] - F.N[i] * 0.03; });
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (j * step > reach(ok[a][0]) + step || (hole[a] >= 0 && hole[b] >= 0 && hole[c] >= 0 && hole[d] >= 0)) continue; idx.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}

// ---------- the cave: rough slabs on their beds, blackened by a century of candles ----------
export function buildCave(lod, mat) {
  const D = 4.6, rocks = new Rocks(), rng = mulberry(33), at = (l, t) => { const [x0, y0, nx, ny] = mouthAt(l), e = 0.24 * (1 - ss(0, 0.3, t)), x = x0 + nx * e, y = y0 + ny * e, k = Math.max(0.001, Math.cos(t)) ** 0.45; return [x * k, y * k * (1 - 0.1 * Math.sin(t)), -0.35 - D * Math.sin(t)]; };
  const n = [250, 220, 160][lod];
  for (let i = 0; i < n; i++) { // a low-discrepancy scatter keeps the cover even
    const l = MOUTH_L * ((i * 0.7548777) % 1), t = Math.asin(((i * 0.5698403) % 1)) * 0.97, p = at(l, t), a = at(l + 0.1, t), b = at(l, Math.min(1.55, t + 0.03)), u = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], v = [b[0] - p[0], b[1] - p[1], b[2] - p[2]], N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], L = Math.hypot(...N); if (L < 1e-6) continue; const s = N[0] * -p[0] + N[1] * (1.4 - p[1]) + N[2] * (-1.8 - p[2]) < 0 ? -1 : 1; for (let k = 0; k < 3; k++) N[k] *= s / L;
    const w = 0.28 + rng() * 0.3, h = 0.11 + rng() * 0.12, H = [N[2], 0, -N[0]], hl = Math.hypot(H[0], H[2]); if (hl < 0.15) { H[0] = 1; H[2] = 0; } else { H[0] /= hl; H[2] /= hl; } const tl = (rng() - 0.5) * 0.3, U = [H[0], tl * 0.5, H[2]], ul = Math.hypot(...U).valueOf(); for (let k = 0; k < 3; k++) U[k] /= ul; const W = [-U[1] * U[0], 1 - U[1] * U[1], -U[1] * U[2]], wl = Math.hypot(...W); for (let k = 0; k < 3; k++) W[k] /= wl; const Z = [U[1] * W[2] - U[2] * W[1], U[2] * W[0] - U[0] * W[2], U[0] * W[1] - U[1] * W[0]];
    const g = 0.1 + rng() * 0.16; boulder(rocks, { p: [p[0] - N[0] * (0.34 - g), Math.max(0, p[1] - N[1] * (0.34 - g)), p[2] - N[2] * 0.1], U, V: W, N: Z }, w, h, 0.26 + rng() * 0.16, rng, { lod: Math.min(2, lod + 1), tone: ((v) => [v, v * 0.95, v * 0.89])((0.012 + 0.02 * rng()) * (1 + 2.6 * ss(0.3, 0, t))), moss: 0 });
  }
  for (let i = 0, n = [64, 48, 30][lod]; i < n; i++) boulder(rocks, { p: [lerp(-2.9, 2.8, (i * 0.7548777) % 1), 2.4 * ((i * 0.5698403) % 1), -4.75 - 0.1 * rng()], U: [1, 0, 0], V: [0, 1, 0], N: [0, 0, 1] }, 0.36 + rng() * 0.2, 0.15 + rng() * 0.1, 0.26, rng, { lod: Math.min(2, lod + 1), tone: ((v) => [v, v * 0.95, v * 0.89])(0.012 + 0.02 * rng()), moss: 0 }); // the end wall
  const m = rocks.mesh(mat); bakeGlow(m.geometry); const back = new THREE.Mesh(caveShell(), new THREE.MeshBasicMaterial({ color: 0x060403, side: THREE.DoubleSide })); back.castShadow = true; back.name = 'grotto cave shell'; m.add(back); return m;
}
// The closed box the cave stones stand in: the outline of the mouth, let out by 0.42 m and carried straight back, down to well below the floor, with a flat
// end and a floor of its own just under the flags. The terrain, its grass and its fallen leaves are all outside or under it.
const SHELL = { front: 0.3, back: -5.5, foot: -0.6, floor: -0.022 };
export function caveShell() {
  const pos = [], idx = [], A = 40, L = [0, ...Array.from({ length: A + 1 }, (_, i) => MOUTH_L * i / A), MOUTH_L], n = L.length;
  for (const [out, deep] of [[0.03, null], [0.42, null], [0.42, SHELL.back]]) L.forEach((l, i) => { const p = mouthAt(l), x = p[0] + p[2] * out, y = i && i < n - 1 ? p[1] + p[3] * out : SHELL.foot; pos.push(x, y, deep ?? carrier(x, Math.max(0, y))[2] - 0.05); }); // a collar close behind the mortar, then straight back
  for (let r = 0; r < 2; r++) for (let i = 0; i < n - 1; i++) { const a = r * n + i; idx.push(a, a + 1, a + 1 + n, a, a + 1 + n, a + n); }
  const c = pos.length / 3; pos.push(0, 1, SHELL.back); for (let i = 0; i < n; i++) idx.push(c, 2 * n + i, 2 * n + (i + 1) % n);
  const f = pos.length / 3; pos.push(-4.4, SHELL.floor, SHELL.front, 4.2, SHELL.floor, SHELL.front, 4.2, SHELL.floor, SHELL.back, -4.4, SHELL.floor, SHELL.back); idx.push(f, f + 1, f + 2, f, f + 2, f + 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// A broken surface: every cell of a loose 3D grid is one flat face with its own tilt
const rnd = (x, y, z, k) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 19.19) * 43758.5453; return v - Math.floor(v); };
export function facets(x, y, z) { let b = 9, v = 0; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); for (let a = i - 1; a <= i + 1; a++) for (let c = j - 1; c <= j + 1; c++) for (let e = k - 1; e <= k + 1; e++) { const px = x - a - rnd(a, c, e, 1), py = y - c - rnd(a, c, e, 2), pz = z - e - rnd(a, c, e, 3), d = px * px + py * py + pz * pz; if (d < b) { b = d; v = rnd(a, c, e, 4) - 0.5 + (rnd(a, c, e, 5) - 0.5) * px * 1.5 + (rnd(a, c, e, 6) - 0.5) * py * 1.5 + (rnd(a, c, e, 7) - 0.5) * pz * 1.5; } } return v; }

// a rough hollow in the rock behind a hole in the face: one broken surface, darker the deeper it goes
export function buildHollow(ring, depth, mat, dark = 0.5, lod = 0) {
  const P = ccw(ring), c = centre(P), z0 = frame(c[0], c[1]).p[2] + 0.02, nu = [64, 36, 20][lod], nv = [20, 11, 6][lod], per = []; let L = 0; for (let i = 0; i < P.length; i++) { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - P[i][0], q[1] - P[i][1]); per.push([L, l, P[i], q]); L += l; }
  const pos = [], col = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) { // from the rim, a little wider inside than at the opening, round to the back
    const l = L * i / nu, e = per.find((q) => l <= q[0] + q[1]) || per.at(-1), t = (l - e[0]) / e[1], x = lerp(e[2][0], e[3][0], t), y = lerp(e[2][1], e[3][1], t), v = j / nv, a = v * 1.5706, k = (1 + 0.3 * Math.sin(Math.min(1, v * 2.2) * 3.14159) + 0.1 * (1 - v)) * Math.cos(a) ** 0.6, D = Math.sin(a), X = c[0] + (x - c[0]) * k, Y = c[1] + (y - c[1]) * k, Z = z0 - depth * D;
    const f = facets(X * 3.1, Y * 3.6, Z * 3.1) * 0.2 + facets(X * 8 + 3, Y * 9, Z * 8) * 0.06, w = ss(0, 0.12, v), nx = (x - c[0]) * Math.cos(a), ny = (y - c[1]) * Math.cos(a), nz = -D * 0.6, q = Math.hypot(nx, ny, nz) || 1, floor = Y < P.reduce((m, p) => Math.min(m, p[1]), 9) + 0.03 ? 0.25 : 1;
    pos.push(X + nx / q * f * w, Y + ny / q * f * w * floor, Z + nz / q * f * w); const g = lerp(0.62, 0.62 * dark, D) * (0.7 + 0.6 * fbm(X * 3, Y * 3, Z * 3)); col.push(g, g * 0.96, g * 0.9); uv.push(0.41, 0.13);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const n = (i + 1) % nu, a = j * nu + i, b = j * nu + n; idx.push(a, a + nu, b + nu, a, b + nu, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  { const n = g.attributes.normal; if (n.getZ((nv >> 1) * nu) + n.getZ(nv * nu - 1) < 0) { const q = g.index.array; for (let i = 0; i < q.length; i += 3) { const t = q[i]; q[i] = q[i + 1]; q[i + 1] = t; } g.computeVertexNormals(); } } // faces out
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}

// Candlelight, baked: what the racks throw on every vertex round them, as `glow`. rockSkin adds it, so it costs no light.
export function bakeGlow(g, gain = 1) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, out = new Float32Array(p.length / 3);
  for (let i = 0; i < out.length; i++) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; let s = 0; for (const [a, b, c] of RACK_GLOW) { const dx = a - x, dy = b - y, dz = c - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 20) continue; const d = Math.sqrt(d2) || 1; s += Math.max(0, (n[i * 3] * dx + n[i * 3 + 1] * dy + n[i * 3 + 2] * dz) / d + 0.15) / (0.12 + d2) * (1 - d2 / 20); } out[i] = s * gain; }
  g.setAttribute('glow', new THREE.BufferAttribute(out, 1)); return g;
}

// The skin of every stone. The scans are laid on along the three axes, so nothing stretches round a corner; the normal map carries roughness in blue.
// Over it: lichen in pale and ochre crusts, water stains running down from the joints, and the baked candlelight.
export const CANDLE = { glow: { value: 1.35 }, wax: { value: 0.26 } }; // strength of the candlelight on the stones and in the wax: the eye opens in this shade, so little is enough
export const rockSkin = (mat, { rep = 0.62, age = 1 } = {}) => { mat.userData.rep = rep; return patch(mat, 'grottoRock' + rep + '_' + age, (sh) => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; varying float vGlow; varying vec3 vRP, vRN;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRP = position; vRN = normal; vGlow = glow;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
    varying float vGlow; varying vec3 vRP, vRN; uniform mat3 normalMatrix; uniform float uCandle; vec3 rkW, rkP; float rkWet, rkLich;
    float rh(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    float rn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(rh(i), rh(i + vec3(1, 0, 0)), f.x), mix(rh(i + vec3(0, 1, 0)), rh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(rh(i + vec3(0, 0, 1)), rh(i + vec3(1, 0, 1)), f.x), mix(rh(i + vec3(0, 1, 1)), rh(i + 1.0), f.x), f.y), f.z); }`)
    .replace('#include <map_fragment>', `
      rkW = abs(normalize(vRN)); rkW = pow(rkW, vec3(5.0)); rkW /= rkW.x + rkW.y + rkW.z; rkP = vRP * ${rep.toFixed(3)} + vec3(vMapUv, vMapUv.x * 1.7 + vMapUv.y);
      vec3 rkC = texture2D(map, rkP.zy).rgb * rkW.x + texture2D(map, rkP.xz).rgb * rkW.y + texture2D(map, rkP.xy).rgb * rkW.z; diffuseColor.rgb *= rkC;
      { float a = ${age.toFixed(2)}, g = dot(rkC, vec3(0.333)), big = rn(vRP * vec3(1.1, 0.9, 1.1)), l = rn(vRP * 9.0 + vMapUv.xyx * 40.0) * 0.6 + rn(vRP * 27.0) * 0.4;
        rkLich = a * smoothstep(0.6, 0.72, l + 0.22 * (big - 0.5)) * smoothstep(-0.2, 0.5, vRN.y + 0.6 * vRN.z);
        vec3 crust = mix(vec3(0.36, 0.38, 0.33), vec3(0.42, 0.33, 0.14), step(0.8, rh(floor(vRP * 2.3)))); diffuseColor.rgb = mix(diffuseColor.rgb, crust * (0.5 + g), rkLich * 0.55);
        float st = rn(vec3(vRP.x * 4.0 + vRP.z * 2.0 + 1.3 * rn(vRP * 1.6), vRP.y * 0.7, 3.0)) * 0.7 + rn(vRP * vec3(9.0, 3.0, 9.0)) * 0.3; rkWet = a * smoothstep(0.55, 0.74, st) * smoothstep(0.35, 0.6, big + 0.2); diffuseColor.rgb *= 1.0 - 0.42 * rkWet; }`)
    .replace('#include <roughnessmap_fragment>', 'vec3 rkX = texture2D(normalMap, rkP.zy).xyz, rkY = texture2D(normalMap, rkP.xz).xyz, rkZ = texture2D(normalMap, rkP.xy).xyz; float roughnessFactor = roughness * mix(rkX.z * rkW.x + rkY.z * rkW.y + rkZ.z * rkW.z, 0.5, rkWet * 0.6);')
    .replace('#include <normal_fragment_maps>', '{ vec2 a = rkX.xy * 2.0 - 1.0, b = rkY.xy * 2.0 - 1.0, c = rkZ.xy * 2.0 - 1.0; vec3 o = normalize(vRN); o += normalScale.x * (vec3(0.0, a.y, a.x) * rkW.x + vec3(b.x, 0.0, b.y) * rkW.y + vec3(c.xy, 0.0) * rkW.z); normal = normalize(normalMatrix * o); }')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.42, 0.12) * vGlow * uCandle;'); sh.uniforms.uCandle = CANDLE.glow;
}); };
