// Cloth for the game-day dressing, dropped and left to settle: node tools/dressing/drape.mjs [name]
// Position-based dynamics on square patches cut from cloth, sewn together where a garment is sewn, with friction and self-contact.
// Writes assets/dressing/cloth.bin: u32 header length, JSON, then per piece int16 positions (0.1 mm), int16 uv (0.5 mm), uint16 triangles, near and far.
import { writeFileSync } from 'fs';
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
class Cloth {
  constructor(s) { this.s = s; this.p = []; this.uv = []; this.patch = []; this.c = []; this.sew = []; this.pins = []; }
  // cut a patch: inside(u, v) in metres, place(u, v) -> [x, y, z]
  cut(U0, V0, U1, V1, inside, place) {
    const s = this.s, nu = Math.round((U1 - U0) / s) + 1, nv = Math.round((V1 - V0) / s) + 1, id = new Int32Array(nu * nv).fill(-1), k = this.patch.length;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const u = U0 + i * s, v = V0 + j * s; if (!inside(u, v)) continue; id[j * nu + i] = this.p.length / 3; this.p.push(...place(u, v)); this.uv.push(u, v); }
    const at = (i, j) => (i < 0 || j < 0 || i >= nu || j >= nv ? -1 : id[j * nu + i]), link = (a, b, r, w) => { if (a >= 0 && b >= 0) this.c.push([a, b, r, w]); };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = at(i, j); if (a < 0) continue; link(a, at(i + 1, j), s, 1); link(a, at(i, j + 1), s, 1); link(a, at(i + 1, j + 1), s * Math.SQRT2, 0.35); link(a, at(i - 1, j + 1), s * Math.SQRT2, 0.35); link(a, at(i + 2, j), 2 * s, this.bend ?? 0.05); link(a, at(i, j + 2), 2 * s, this.bend ?? 0.05); }
    this.patch.push({ id, nu, nv, U0, V0 }); return k;
  }
  find(k, u, v) { const q = this.patch[k], i = Math.round((u - q.U0) / this.s), j = Math.round((v - q.V0) / this.s); return i < 0 || j < 0 || i >= q.nu || j >= q.nv ? -1 : q.id[j * q.nu + i]; }
  // sew two patches of the same cut wherever stitch(u, v) says so
  seam(a, b, stitch) { const A = this.patch[a], B = this.patch[b]; for (let i = 0; i < A.id.length; i++) if (A.id[i] >= 0 && B.id[i] >= 0) { const e = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([x, y]) => { const p = i % A.nu + x, q = Math.floor(i / A.nu) + y; return p < 0 || q < 0 || p >= A.nu || q >= A.nv || A.id[q * A.nu + p] < 0; }); if (e && stitch(this.uv[2 * A.id[i]], this.uv[2 * A.id[i] + 1])) this.sew.push([A.id[i], B.id[i]]); } }
  run(steps, env, { th = 0.012, mu = 0.5, it = 14, damp = 0.985, g = 9.8, wind = null } = {}) {
    const n = this.p.length / 3, P = Float64Array.from(this.p), Q = P.slice(), V = new Float64Array(n * 3), dt = 1 / 90, C = this.c, h = th, near = new Set(); for (const [a, b] of C) { near.add(a * n + b); near.add(b * n + a); } for (const [a, b] of this.sew) { near.add(a * n + b); near.add(b * n + a); }
    const fixed = new Uint8Array(n); for (const i of this.pins) fixed[i] = 1; const out = [0, 0, 0, 0];
    for (let t = 0; t < steps; t++) {
      for (let i = 0; i < n; i++) { const o = i * 3; Q[o] = P[o]; Q[o + 1] = P[o + 1]; Q[o + 2] = P[o + 2]; if (fixed[i]) continue; V[o + 1] -= g * dt; if (wind) { V[o] += wind[0] * dt; V[o + 2] += wind[1] * dt; } for (let k = 0; k < 3; k++) { V[o + k] *= damp; P[o + k] += V[o + k] * dt; } }
      // self-contact pairs, once a step
      const cell = h * 1.6, grid = new Map(), pairs = []; for (let i = 0; i < n; i++) { const k = (Math.floor(P[3 * i] / cell) * 73856093) ^ (Math.floor(P[3 * i + 1] / cell) * 19349663) ^ (Math.floor(P[3 * i + 2] / cell) * 83492791), l = grid.get(k); if (l) l.push(i); else grid.set(k, [i]); }
      for (let i = 0; i < n; i++) { const x = Math.floor(P[3 * i] / cell), y = Math.floor(P[3 * i + 1] / cell), z = Math.floor(P[3 * i + 2] / cell); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const l = grid.get(((x + a) * 73856093) ^ ((y + b) * 19349663) ^ ((z + c) * 83492791)); if (l) for (const j of l) if (j > i && !near.has(i * n + j)) { const dx = P[3 * i] - P[3 * j], dy = P[3 * i + 1] - P[3 * j + 1], dz = P[3 * i + 2] - P[3 * j + 2]; if (dx * dx + dy * dy + dz * dz < cell * cell) pairs.push(i, j); } } }
      for (let q = 0; q < it; q++) {
        for (const [a, b, r, w] of C) { const A = 3 * a, B = 3 * b, dx = P[A] - P[B], dy = P[A + 1] - P[B + 1], dz = P[A + 2] - P[B + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; const f = (l - r) / l * w * 0.5; if (!fixed[a]) { P[A] -= dx * f; P[A + 1] -= dy * f; P[A + 2] -= dz * f; } if (!fixed[b]) { P[B] += dx * f; P[B + 1] += dy * f; P[B + 2] += dz * f; } }
        for (const [a, b] of this.sew) for (let k = 0; k < 3; k++) { const m = (P[3 * a + k] + P[3 * b + k]) / 2; P[3 * a + k] += (m - P[3 * a + k]) * 0.5; P[3 * b + k] += (m - P[3 * b + k]) * 0.5; }
        for (let k = 0; k < pairs.length; k += 2) { const A = 3 * pairs[k], B = 3 * pairs[k + 1], dx = P[A] - P[B], dy = P[A + 1] - P[B + 1], dz = P[A + 2] - P[B + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; if (l >= h) continue; const f = (h - l) / l * 0.5; P[A] += dx * f; P[A + 1] += dy * f; P[A + 2] += dz * f; P[B] -= dx * f; P[B + 1] -= dy * f; P[B + 2] -= dz * f; }
        for (let i = 0; i < n; i++) { const o = 3 * i; if (fixed[i]) { P[o] = Q[o]; P[o + 1] = Q[o + 1]; P[o + 2] = Q[o + 2]; continue; } for (const e of env) { e(P[o], P[o + 1], P[o + 2], out); const d = out[3] - h * 0.5; if (d >= 0) continue; P[o] -= out[0] * d; P[o + 1] -= out[1] * d; P[o + 2] -= out[2] * d;
          let tx = P[o] - Q[o], ty = P[o + 1] - Q[o + 1], tz = P[o + 2] - Q[o + 2]; const nn = tx * out[0] + ty * out[1] + tz * out[2]; tx -= nn * out[0]; ty -= nn * out[1]; tz -= nn * out[2]; const l = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1e-9, k = Math.min(1, mu * (-d + 0.0009) / l); P[o] -= tx * k; P[o + 1] -= ty * k; P[o + 2] -= tz * k; } }
      }
      for (let i = 0; i < n * 3; i++) V[i] = Math.max(-4, Math.min(4, (P[i] - Q[i]) / dt));
    }
    this.p = Array.from(P); for (const [a, b] of this.sew) for (let k = 0; k < 3; k++) this.p[3 * a + k] = this.p[3 * b + k] = (this.p[3 * a + k] + this.p[3 * b + k]) / 2; return this;
  }
  mesh(step = 1) { const I = []; for (const { id, nu, nv } of this.patch) for (let j = 0; j + step < nv; j += step) for (let i = 0; i + step < nu; i += step) { const a = id[j * nu + i], b = id[j * nu + i + step], c = id[(j + step) * nu + i + step], d = id[(j + step) * nu + i]; const l = [a, b, c, d].filter((v) => v >= 0); if (l.length === 4) { const D = (p, q) => Math.hypot(...[0, 1, 2].map((k) => this.p[3 * p + k] - this.p[3 * q + k])); if (D(a, c) < D(b, d)) I.push(a, c, b, a, d, c); else I.push(a, d, b, b, d, c); } else if (l.length === 3) I.push(l[0], l[2], l[1]); } return I; }
}
// ---- what the cloth meets: [normal, distance]
const floor = (f = () => 0) => (x, y, z, o) => { const e = 0.02, h = f(x, z), a = (f(x - e, z) - f(x + e, z)) / (2 * e), b = (f(x, z - e) - f(x, z + e)) / (2 * e), l = 1 / Math.hypot(a, 1, b); o[0] = a * l; o[1] = l; o[2] = b * l; o[3] = (y - h) * l; };
const box = (cx, cy, cz, hx, hy, hz, tilt = 0, r = 0.012) => { const c = Math.cos(tilt), s = Math.sin(tilt); return (x, y, z, o) => { const X = x - cx, y0 = y - cy, z0 = z - cz, Y = y0 * c + z0 * s, Z = z0 * c - y0 * s, qx = Math.abs(X) - hx + r, qy = Math.abs(Y) - hy + r, qz = Math.abs(Z) - hz + r; let nx, ny, nz, d;
  if (qx > 0 || qy > 0 || qz > 0) { const a = Math.max(qx, 0), b = Math.max(qy, 0), e = Math.max(qz, 0), l = Math.hypot(a, b, e) || 1; d = l - r; nx = a / l * Math.sign(X); ny = b / l * Math.sign(Y); nz = e / l * Math.sign(Z); } else { const m = Math.max(qx, qy, qz); d = m - r; nx = ny = nz = 0; if (m === qx) nx = Math.sign(X); else if (m === qy) ny = Math.sign(Y); else nz = Math.sign(Z); }
  o[0] = nx; o[1] = ny * c - nz * s; o[2] = nz * c + ny * s; o[3] = d; }; };
const lumps = (x, z) => 0.012 * Math.sin(x * 5.1 + 1) * Math.sin(z * 4.3) + 0.006 * Math.sin(x * 13 + z * 9);
// a hip-length jacket: v up from the hem, sleeves hanging at an angle, neck cut out of the front
const W = 0.30, L = 0.70, jacket = (front) => (u, v) => { const a = Math.abs(u); if (v >= 0 && v <= L && a <= W - 0.02 * Math.sin(v * 4)) return !(front && v > L - 0.10 && a < 0.085) && !(front && a < 0.012 && v < L - 0.09) && !(v > L - 0.035 && a < 0.06); // sleeve: from the shoulder down and out
  const sx = W - 0.04, sy = L - 0.10, dx = 0.70, dy = -0.714, p = (a - sx) * dx + (v - sy) * dy, q = -(a - sx) * dy + (v - sy) * dx; return p > -0.03 && p < 0.56 && Math.abs(q) < 0.105 - 0.045 * p / 0.56; };
const seams = (u, v) => { const a = Math.abs(u); if (v < 0.03) return false; if (a < 0.10 && v > L - 0.13) return false; const p = (a - W + 0.04) * 0.70 - (v - L + 0.10) * 0.714; return p < 0.53; };
const SC = {
  blanket() { const c = new Cloth(0.034); c.bend = 0.10; c.cut(-0.85, -0.7, 0.85, 0.7, () => true, (u, v) => { const k = Math.max(0, u + v - 1.12); return [(u - k * 1.1) * 0.955, 0.05 + 0.02 * rnd() + (k ? 0.05 + 0.10 * Math.sin(Math.min(3.1, k * 6)) : 0), (v - k * 1.1) * 0.962]; }); return c.run(260, [floor(lumps)], { th: 0.016, mu: 0.7 }); },
  jacketbench() { const c = new Cloth(0.027), at = (dy) => (u, v) => [u + 0.03 * Math.sin(v * 5), 1.02 + dy + 0.004 * rnd(), (v - 0.40) * 0.97 - 0.33]; c.bend = 0.04; const a = c.cut(-0.9, 0, 0.9, 0.729, jacket(false), at(0.045)), b = c.cut(-0.9, 0, 0.9, 0.729, jacket(true), at(0)); c.seam(a, b, seams); return c.run(420, [floor(), box(0, 0.72, -0.292, 0.9, 0.175, 0.017, 0.2), box(0, 0.475, -0.02, 0.9, 0.018, 0.23)], { th: 0.013, mu: 0.45 }); },
  jacketheap() { const c = new Cloth(0.027), at = (d) => (u, v) => [u * 0.9 + 0.05 * Math.sin(v * 9), 0.10 + v * 0.80 + 0.05 * Math.abs(u) + 0.01 * rnd(), d + 0.10 * Math.sin(u * 5 + 1) + 0.08 * Math.sin(v * 7)]; c.bend = 0.04; const a = c.cut(-0.9, 0, 0.9, 0.729, jacket(false), at(0.045)), b = c.cut(-0.9, 0, 0.9, 0.729, jacket(true), at(0)); c.seam(a, b, seams); return c.run(420, [floor(lumps)], { th: 0.016, mu: 0.6, wind: [0.6, 1.8] }); },
  tarp() { const c = new Cloth(0.06); c.bend = 0.25; c.cut(-1.2, -1.2, 1.2, 1.2, () => true, (u, v) => { const r = Math.max(0, Math.hypot(u, v) - 1.35); return [u * 0.965 - Math.sign(u) * r * 0.5, 0.06 + 0.03 * rnd() + r * 0.8, v * 0.965 - Math.sign(v) * r * 0.5]; }); return c.run(240, [floor((x, z) => lumps(x, z) * 1.5)], { th: 0.02, mu: 0.6 }); },
  tablecloth() { const c = new Cloth(0.044); c.bend = 0.05; c.cut(-1.232, -0.704, 1.232, 0.704, () => true, (u, v) => [u + 0.03, 0.80 + 0.004 * rnd(), v - 0.02]); return c.run(380, [box(0, 0.722, 0, 0.925, 0.0265, 0.385, 0, 0.006), floor()], { th: 0.012, mu: 0.6, damp: 0.98 }); },
  sheet() { const c = new Cloth(0.052); c.bend = 0.06; c.cut(-1.352, -0.572, 1.352, 0.572, () => true, (u, v) => [u * 0.965, 0.04 + 0.03 * rnd(), v * 0.955]); return c.run(220, [floor(lumps)], { th: 0.014, mu: 0.7 }); },
  scarf() { const c = new Cloth(0.024); c.bend = 0.12; c.cut(-0.768, -0.096, 0.768, 0.096, () => true, (u, v) => { const a = u * 4.4; return [Math.sin(a) * 0.20 + v * Math.cos(a) * 0.9, 0.10 + (u + 0.77) * 0.12 + 0.004 * rnd(), Math.cos(a * 0.5) * 0.28 - v * Math.sin(a) * 0.9]; }); return c.run(260, [floor(lumps)], { th: 0.017, mu: 0.6 }); },
  scarfbench() { const c = new Cloth(0.024); c.bend = 0.12; c.cut(-0.768, -0.096, 0.768, 0.096, () => true, (u, v) => [v + 0.05 * u, 0.98 + 0.01 * rnd(), u - 0.12]); return c.run(420, [floor(), box(0, 0.72, -0.292, 0.9, 0.175, 0.017, 0.2), box(0, 0.475, -0.02, 0.9, 0.018, 0.23)], { th: 0.016, mu: 0.35 }); },
};
const only = process.argv[2], head = {}, parts = []; let off = 0; const add = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), r = [off, a.length]; parts.push(b); off += b.length; if (off & 3) { parts.push(Buffer.alloc(4 - (off & 3))); off += 4 - (off & 3); } return r; };
for (const [k, f] of Object.entries(SC)) { if (only && only !== k) continue; const t = Date.now(), c = f(), i0 = c.mesh(1), i1 = c.mesh(2), y = c.p.filter((_, i) => i % 3 === 1); console.log(k, c.p.length / 3, 'verts', i0.length / 3, 'tris', 'y', Math.min(...y).toFixed(3), Math.max(...y).toFixed(3), Date.now() - t, 'ms');
  head[k] = { p: add(Int16Array.from(c.p, (v) => Math.round(v * 10000))), uv: add(Int16Array.from(c.uv, (v) => Math.round(v * 2000))), i: [add(Uint16Array.from(i0)), add(Uint16Array.from(i1))] }; }
if (!only) { let j = JSON.stringify(head); while (j.length & 3) j += ' '; const n = Buffer.alloc(4); n.writeUInt32LE(j.length); writeFileSync(new URL('../../assets/dressing/cloth.bin', import.meta.url), Buffer.concat([n, Buffer.from(j), ...parts])); console.log('bytes', off + j.length + 4); }
