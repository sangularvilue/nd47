// Fieldstones as real geometry. Every stone is a rounded polyhedron: the soft minimum of a handful of planes, pushed about by noise.
// A wall is laid by dropping large and small seeds on the unrolled face, cutting their cells against each other, against the arch and
// against the few stones with a shape of their own, and then chinking whatever gap is left with small ones.
import * as THREE from 'three';
import { mulberry } from '../geo.js';
import { clamp, ss, lerp, fbm, noise, frame, reach, inRing, MOUTH, MOUTH_L, mouthAt, carrier, NICHE, SLOT, OWN, X0, X1, topAt } from './plan.js';

// linear colours round 1: pale grey, white, warm grey, pink, tan, blue-grey, dark
const TONES = [[0.98, 0.98, 0.96, 28], [1.2, 1.19, 1.16, 17], [0.92, 0.88, 0.8, 13], [1.06, 0.86, 0.78, 15], [0.92, 0.77, 0.6, 9], [0.76, 0.81, 0.86, 12], [0.56, 0.56, 0.56, 8]], TW = TONES.reduce((s, t) => s + t[3], 0);
export const pickTone = (r) => { let x = r * TW; for (const t of TONES) if ((x -= t[3]) <= 0) return t; return TONES[0]; };

export class Rocks { // collects stones into one geometry
  constructor() { this.p = []; this.c = []; this.uv = []; this.i = []; this.n = 0; }
  // F: { p, U, V, N } frame. planes: [nx, ny, nz, d] in that frame. o: { k rounding, tone, half: front only, soot, floor: height of the mortar, detail, rough, seed, r: rough size }
  add(F, planes, o) {
    const { k = 9, tone, half = false, bed = -9, lod = 0, r, seed, moss = 0, soot = 0, rough = 1 } = o, big = Math.sqrt(clamp(r / 0.45, 0.25, 2.2));
    const nr = Math.max(3, Math.round((half ? 8 : 12) * big * [1, 0.62, 0.36][lod])), ns = Math.max(7, Math.round(23 * big * [1, 0.62, 0.4][lod])), T = half ? 1.72 : Math.PI, base = this.n, ax = seed * 91.7, rot = seed * 40, lum = Math.min(1, (tone[0] + tone[1] + tone[2]) / 2.6), cr = Math.cos(rot), sr = Math.sin(rot), f = 1.35 / Math.max(0.3, r), A = 0.2 * rough * Math.min(r, 0.7);
    const ring = (v, th, ph) => {
      const st = Math.sin(th), x = Math.cos(ph) * st * o.sx, y = Math.sin(ph) * st * o.sy, z = Math.cos(th) * o.sz, l = 1 / Math.hypot(x, y, z), d = [x * l, y * l, z * l]; let s = 0;
      for (const q of planes) { const t = (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / q[3]; if (t > 0) s += t ** k; }
      let R = s ** (-1 / k); const P = [d[0] * R, d[1] * R, d[2] * R], a = fbm(P[0] * f + ax, P[1] * f, P[2] * f) - 0.5, b = fbm(P[0] * f * 3.1 + ax, P[1] * f * 3.1 + 5, P[2] * f * 3.1) - 0.5, cr1 = Math.abs(noise(P[0] * f * 0.9 + ax + 9, P[1] * f * 1.7, P[2] * f) - 0.5); // broad lumps, small ones, and a split running across
      const h = A * (a * 1.25 + b * 0.42) - A * 0.42 * (1 - ss(0, 0.045, cr1)); R += h; for (let i = 0; i < 3; i++) P[i] = d[i] * R;
      const W = [0, 1, 2].map((i) => F.p[i] + F.U[i] * P[0] + F.V[i] * P[1] + F.N[i] * P[2]); this.p.push(...W);
      const wy = F.U[1] * d[0] + F.V[1] * d[1] + F.N[1] * d[2], ao = bed > -5 ? lerp(0.3, 1, ss(bed - 0.01, bed + Math.min(0.13, 0.35 * r), P[2])) : lerp(0.4, 1, ss(-0.75, 0.3, wy)); // dirt and shade gather in the joint
      const blot = 0.8 + 0.5 * fbm(P[0] * 2.3 + ax, P[1] * 2.3, P[2] * 2.3 + 4) + 0.3 * b, dark = 1 - 0.38 * ss(0.56, 0.74, fbm(P[0] * 1.6 + ax * 2, P[1] * 1.6 + 8, P[2] * 1.6)), pale = 0.5 * ss(0.6, 0.72, fbm(P[0] * 3.6 + ax * 3, P[1] * 6, P[2] * 3.6)), m = moss * ss(0.5, 0.66, fbm(W[0] * 1.7, W[1] * 1.7, W[2] * 1.7)) * ss(0.0, 0.7, wy + 0.25), g = ao * blot * dark * (1 - soot);
      const vein = 0.85 * (1 - ss(0.004, 0.03, Math.abs(noise(P[0] * 1.5 + ax * 5, P[1] * 1.5, P[2] * 1.5) - 0.5))) * (seed % 1 < 0.35 ? 1 : 0);
      for (let i = 0; i < 3; i++) this.c.push(lerp(lerp(tone[i], 1.35 * lum, Math.max(pale * 0.6, vein * 0.5)) * g, [0.34, 0.4, 0.2][i] * g, m));
      const L = R * th / (st > 1e-3 ? 1 : 1), ux = Math.cos(ph) * L, uy = Math.sin(ph) * L; this.uv.push((ux * cr - uy * sr) * 0.72 + ax, (ux * sr + uy * cr) * 0.72 + ax * 1.7); this.n++; void v;
    };
    ring(0, 0, 0); for (let j = 1; j <= nr; j++) for (let i = 0; i < ns; i++) ring(j, T * j / nr, 6.28318 * (i + 0.5 * (j & 1)) / ns);
    for (let i = 0; i < ns; i++) this.i.push(base, base + 1 + i, base + 1 + (i + 1) % ns);
    for (let j = 0; j < nr - 1; j++) for (let i = 0; i < ns; i++) { const a = base + 1 + j * ns, b = a + ns, n = (i + 1) % ns; if (j & 1) this.i.push(a + i, b + i, a + n, a + n, b + i, b + n); else this.i.push(a + i, b + i, b + n, a + i, b + n, a + n); }
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setIndex(this.i); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
  }
}

// a loose boulder with half sizes a (along U), b (along V), c (along N)
export function boulder(rocks, F, a, b, c, rng, o = {}) {
  const planes = [], n = 13; for (let i = 0; i < n; i++) { const z = 1 - 2 * (i + 0.5) / n, t = i * 2.39996 + rng() * 0.9, q = Math.sqrt(1 - z * z), x = q * Math.cos(t), y = q * Math.sin(t); planes.push([x, y, z, Math.hypot(x * a, y * b, z * c) * (0.8 + rng() * 0.34)]); }
  rocks.add(F, planes, { k: 7 + rng() * 5, tone: pickTone(rng()), r: Math.cbrt(a * b * c) * 1.05, sx: a, sy: b, sz: c, seed: rng(), moss: 0.5, ...o });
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
    while (l < end) { const mid = Math.abs(l / MOUTH_L - 0.5), key = Math.abs(mouthAt(l)[0] - 0.05) < 0.3 && !fixed.key; let w = key ? 0.7 : 0.33 + rng() * 0.22; if (end - l - w < 0.24) w = end - l; if (key) fixed.key = true; const len = key ? 1.2 : lerp(1.0, 0.62, ss(0.1, 0.42, mid)) * (0.82 + rng() * 0.36), a = mouthAt(l + 0.02), b = mouthAt(l + w - 0.02), k = 0.97 + rng() * 0.06; fixed.push({ P: ccw([[a[0] - a[2] * 0.06, a[1] - a[3] * 0.06], [b[0] - b[2] * 0.06, b[1] - b[3] * 0.06], [b[0] + b[2] * len * k, b[1] + b[3] * len * k], [a[0] + a[2] * len, a[1] + a[3] * len]]), h: 0.26 + rng() * 0.12, ring: 1 }); l += w; }
    for (let i = 1; i < MOUTH.length; i++) { const p = MOUTH[i - 1], q = MOUTH[i], c = [0, 1]; fixed.push({ P: ccw([p, q, c]), hole: 1 }); }
    for (const [P, h] of OWN) fixed.push({ P: ccw(P), h, own: 1 });
    for (const P of [[[3.92, 3.98], [4.98, 3.98], [5.0, 5.1], [3.96, 5.4]], [[3.96, 5.4], [5.0, 5.1], [4.74, 5.5], [4.7, 6.35], [4.2, 6.35], [3.98, 5.7]], SLOT]) fixed.push({ P: ccw(P), hole: 1 });
  }
  // seeds, big ones first; stones lie wider than they are high
  const SX = 1.42, seeds = [], free = (x, y, m) => { for (const f of fixed) { const b = parting(f.P, x, y); if (b.s < m && inRing(x, y, f.P)) return false; if (b.s < m) { const c = centre(f.P); if (Math.hypot(x - c[0], y - c[1]) < 1.2 && b.s < m) return false; } } return true; };
  for (const [r0, r1, tries] of [[0.44, 0.56, 200], [0.32, 0.43, 1500], [0.21, 0.31, 4500], [0.13, 0.19, 9000]]) for (let t = 0; t < tries; t++) {
    const u = lerp(X0, X1, rng()), s = rng() * (reach(u) + 0.1), back = s > topAt(u) + 0.5; if (back && (r1 < 0.4 || u > 6.2)) continue; const r = lerp(r0, r1, rng()) * (s < 1.6 ? 1.08 : 1); if (inRing(u, s, MOUTH) || !free(u, s, r * 0.62)) continue;
    if (seeds.every((q) => Math.hypot((q.u - u) / SX, q.s - s) > (q.r + r) * 0.8)) seeds.push({ u, s, r });
  }
  for (const a of seeds) {
    let P = [[a.u - 1.6, a.s - 1.1], [a.u + 1.6, a.s - 1.1], [a.u + 1.6, a.s + 1.1], [a.u - 1.6, a.s + 1.1]]; P = cut(P, 0, -1, 0.12); P = cut(P, 1, 0, a.s > topAt(a.u) + 0.2 ? 6.4 : X1 + 0.06); P = cut(P, -1, 0, 0.06 - X0); P = cut(P, 0, 1, reach(a.u) + 0.1);
    for (const b of seeds) { if (a === b) continue; const dx = (b.u - a.u) / SX, dy = b.s - a.s, D = dx * dx + dy * dy; if (D > 9) continue; const m = (D + a.r * a.r - b.r * b.r) / 2; P = cut(P, dx / SX, dy, m + dx * a.u / SX + dy * a.s); if (P.length < 3) break; }
    if (P.length > 2) for (const f of fixed) { // where a cell runs into something already set, give up as little of it as one straight cut allows
      const c = centre(f.P); if (Math.hypot(c[0] - a.u, c[1] - a.s) > 3.4) continue; let O = f.P; for (let i = 0; i < P.length && O.length > 2; i++) { const p = P[i], q = P[(i + 1) % P.length]; O = cut(O, q[1] - p[1], p[0] - q[0], (q[1] - p[1]) * p[0] - (q[0] - p[0]) * p[1]); } if (O.length < 3 || area(O) < 1e-4) continue;
      let best = [], ba = 0; for (let i = 0; i < f.P.length; i++) { const p = f.P[i], q = f.P[(i + 1) % f.P.length], nx = q[1] - p[1], ny = p[0] - q[0], K = cut(P, -nx, -ny, -(nx * p[0] + ny * p[1])); if (K.length > 2 && area(K) > ba) { ba = area(K); best = K; } } P = best; if (P.length < 3) break; }
    if (P.length > 2 && area(P) > 0.02) cells.push({ P, h: 0.13 + 0.3 * a.r * (0.6 + rng() * 0.8) });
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
    const P = ccw(loc), A = Math.abs(area(P)), r = Math.sqrt(A) * 0.56, gap = c.small ? 0 : c.ring ? 0.006 : 0.004 + 0.014 * q[0], planes = [], g = centre(P); if (lod === 2 && c.small) continue;
    let sx = 0, sy = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.02) continue; const nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, t = 0.04 + 0.18 * ((seed * 57.3 + i * 0.618) % 1), d = Math.max(0.03, nx * (a[0] - g[0]) + ny * (a[1] - g[1]) - gap), n = Math.hypot(1, t); planes.push([nx / n, ny / n, t / n, d / n * 1.02]); }
    for (const p of P) { sx = Math.max(sx, Math.abs(p[0] - g[0])); sy = Math.max(sy, Math.abs(p[1] - g[1])); }
    const h = c.h + 0.05, tilt = c.ring ? 0.1 : 0.2, tx = (q[1] - 0.5) * 2 * tilt, ty = (q[2] - 0.6) * 2 * tilt, n = Math.hypot(tx, ty, 1); planes.push([tx / n, ty / n, 1 / n, h]);
    for (let i = 0; i < (c.small ? 1 : 4); i++) { const a = q[3 + i] * 6.283, b = 0.5 + q[7 + i] * 0.6, s = Math.sin(b), z = Math.cos(b), e = Math.abs(Math.cos(a)) * sx + Math.abs(Math.sin(a)) * sy; planes.push([Math.cos(a) * s, Math.sin(a) * s, z, (h * z + e * s * 0.8) * (0.78 + 0.32 * q[12 + i])]); } // broken corners
    planes.push([0, 0, -1, 0.4]);
    const o = [0, 1, 2].map((i) => F.p[i] + F.U[i] * g[0] + F.V[i] * g[1] - F.N[i] * 0.05), near = c.ring ? 0.22 * q[11] : 0, soot = F.p[1] < 4.3 && F.p[0] > -4.4 && F.p[0] < 4.2 ? near : 0, tone = pickTone(q[10]).slice(0, 3).map((v) => v * (0.86 + 0.26 * seed));
    rocks.add({ ...F, p: o }, planes, { k: c.small ? 9 : 13 + q[11] * 14, tone, half: true, bed: MORTAR + 0.05, lod, r, seed, sx: Math.max(sx, 0.06), sy: Math.max(sy, 0.06), sz: h * 0.9, moss: 0.35 * ss(4, 8, F.p[1]) + 0.25, soot });
  }
  // the outline: chunky stones along the long left slope, flat slabs capping the high right end
  for (let u = X0 + 0.3; u < 6.5; ) { const flat = u > -0.6, a = (flat ? 0.42 : 0.33) + rng() * 0.2, b = flat ? 0.13 + rng() * 0.07 : 0.2 + rng() * 0.12, x = u + a * 0.8, y = topAt(x), sl = Math.atan2(topAt(x + 0.3) - topAt(x - 0.3), 0.6) * 0.8 + (rng() - 0.5) * 0.12, c = Math.cos(sl), s = Math.sin(sl), z = carrier(x, y - 0.35)[2]; boulder(rocks, { p: [x, y - (flat ? 0.02 : 0.1), z - 0.16 + rng() * 0.1], U: [c, s, 0], V: [-s, c, 0], N: [0, 0, 1] }, a, b, 0.36, rng, { lod, k: 13, moss: 0.4, tone: pickTone(rng()) }); u += a * 1.75 * c; }
  return rocks.mesh(mat);
}

// the mortar the stones sit in, with holes for the cave and the niches
export function buildMortar(step, mat) {
  const nu = Math.ceil((X1 - X0) / step), nv = Math.ceil(11.5 / step), pos = [], col = [], uv = [], ok = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = X0 + (X1 - X0) * i / nu, s = Math.min(j * step, reach(u)), F = frame(u, s), h = MORTAR + 0.05 * (fbm(u * 5, s * 5) - 0.5), v = 0.62 + 0.5 * fbm(u * 3, s * 3 + 7); pos.push(F.p[0] + F.N[0] * h, F.p[1] + F.N[1] * h, F.p[2] + F.N[2] * h); col.push(0.66 * v, 0.6 * v, 0.5 * v); uv.push(u, s); ok.push([u, s]); }
  const hole = (a) => inRing(a[0], a[1], MOUTH) || inRing(a[0], a[1], NICHE) || inRing(a[0], a[1], SLOT);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (j * step > reach(ok[a][0]) + step || hole(ok[a]) || hole(ok[b]) || hole(ok[c]) || hole(ok[d])) continue; idx.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}

// ---------- the cave: rough slabs on their beds, blackened by a century of candles ----------
export function buildCave(lod, mat) {
  const D = 4.6, rocks = new Rocks(), rng = mulberry(33), at = (l, t) => { const [x, y] = mouthAt(l), k = Math.max(0.001, Math.cos(t)) ** 0.45; return [x * k, y * k * (1 - 0.1 * Math.sin(t)), -0.35 - D * Math.sin(t)]; };
  const n = [340, 260, 160][lod];
  for (let i = 0; i < n; i++) { // a low-discrepancy scatter keeps the cover even
    const l = MOUTH_L * ((i * 0.7548777) % 1), t = Math.asin(((i * 0.5698403) % 1)) * 0.97, p = at(l, t), a = at(l + 0.1, t), b = at(l, Math.min(1.55, t + 0.03)), u = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], v = [b[0] - p[0], b[1] - p[1], b[2] - p[2]], N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], L = Math.hypot(...N); if (L < 1e-6) continue; const s = N[0] * -p[0] + N[1] * (1.4 - p[1]) + N[2] * (-1.8 - p[2]) < 0 ? -1 : 1; for (let k = 0; k < 3; k++) N[k] *= s / L;
    const w = 0.28 + rng() * 0.3, h = 0.11 + rng() * 0.12, H = [N[2], 0, -N[0]], hl = Math.hypot(H[0], H[2]); if (hl < 0.15) { H[0] = 1; H[2] = 0; } else { H[0] /= hl; H[2] /= hl; } const tl = (rng() - 0.5) * 0.3, U = [H[0], tl * 0.5, H[2]], ul = Math.hypot(...U).valueOf(); for (let k = 0; k < 3; k++) U[k] /= ul; const W = [-U[1] * U[0], 1 - U[1] * U[1], -U[1] * U[2]], wl = Math.hypot(...W); for (let k = 0; k < 3; k++) W[k] /= wl; const Z = [U[1] * W[2] - U[2] * W[1], U[2] * W[0] - U[0] * W[2], U[0] * W[1] - U[1] * W[0]];
    const g = 0.1 + rng() * 0.16; boulder(rocks, { p: [p[0] - N[0] * (0.34 - g), Math.max(0, p[1] - N[1] * (0.34 - g)), p[2] - N[2] * 0.1], U, V: W, N: Z }, w, h, 0.26 + rng() * 0.16, rng, { lod: Math.min(2, lod + 1), tone: ((v) => [v, v * 0.95, v * 0.89])((0.012 + 0.02 * rng()) * (1 + 2.6 * ss(0.3, 0, t))), moss: 0 });
  }
  for (let i = 0, n = [64, 48, 30][lod]; i < n; i++) boulder(rocks, { p: [lerp(-2.9, 2.8, (i * 0.7548777) % 1), 2.4 * ((i * 0.5698403) % 1), -4.75 - 0.1 * rng()], U: [1, 0, 0], V: [0, 1, 0], N: [0, 0, 1] }, 0.36 + rng() * 0.2, 0.15 + rng() * 0.1, 0.26, rng, { lod: Math.min(2, lod + 1), tone: ((v) => [v, v * 0.95, v * 0.89])(0.012 + 0.02 * rng()), moss: 0 }); // the end wall
  const m = rocks.mesh(mat), back = new THREE.Mesh(caveShell(), new THREE.MeshStandardMaterial({ color: 0x040404, roughness: 1, side: THREE.DoubleSide })); back.castShadow = true; back.name = 'grotto cave shell'; m.add(back); return m;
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
// a dark pocket behind a hole in the face
export function buildPocket(ring, depth, mat, rng, lod) {
  const rocks = new Rocks(), c = centre(ccw(ring)), F0 = frame(c[0], c[1]), n = lod ? 14 : 26, P = ccw(ring), per = []; let L = 0; for (let i = 0; i < P.length; i++) { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - P[i][0], q[1] - P[i][1]); per.push([L, l, P[i], q]); L += l; }
  const put = (x, y, z, a, b, d) => boulder(rocks, { p: [x, y, F0.p[2] + z], U: [1, 0, 0], V: [0, 1, 0], N: [0, 0, 1] }, a, b, d, rng, { lod: lod + 1, tone: pickTone(rng()).slice(0, 3).map((q) => q * lerp(0.62, 0.3, -z / depth)), moss: 0 });
  for (let i = 0; i < n; i++) { const l = L * ((i * 0.618034) % 1), e = per.find((q) => l <= q[0] + q[1]) || per.at(-1), t = (l - e[0]) / e[1], nx = (e[3][1] - e[2][1]) / e[1], ny = -(e[3][0] - e[2][0]) / e[1], z = -depth * ((i * 0.7548) % 1), r = 0.17 + rng() * 0.08; put(lerp(e[2][0], e[3][0], t) + nx * r * 0.75, lerp(e[2][1], e[3][1], t) + ny * r * 0.75, z, r * 1.1, r * 0.85, r * 1.3); }
  let x0 = 9, x1 = 0, y0 = 9, y1 = 0; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } for (let y = y0; y < y1 + 0.2; y += 0.34) for (let x = x0; x < x1 + 0.1; x += 0.42) put(x + rng() * 0.12, y + rng() * 0.08, -depth, 0.27, 0.2, 0.16);
  const m = rocks.mesh(mat), w = x1 - x0 + 0.7, h = y1 - y0 + 0.7, k = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth + 0.1).translate((x0 + x1) / 2, (y0 + y1) / 2, F0.p[2] - depth / 2 - 0.25), new THREE.MeshStandardMaterial({ color: 0x0c0b0a, roughness: 1, side: THREE.BackSide })); // nothing shows between the stones but dark
  { const q = k.geometry.index.array; k.geometry.setIndex([...q.slice(0, 24), ...q.slice(30)]); } m.add(k); return m;
}
