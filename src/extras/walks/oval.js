// The oval of pavers before the stadium's north gate: a dark ring round a lattice of dark bands, tan pavers in the diamonds. Its place, size and lattice are
// read off the public-domain aerial; the width of ring and bands and the colours from looking at photographs.
import { half } from './plan.js';
import { FIELD } from './pavers.js';

const RING = 0.6, BAND = 0.3;
export function oval(z, k) {
  const { lay, own, along, side, line, seed, BRICK } = k, [cx, cy] = z.at, [A, B] = z.r, n = 96, pt = (a, b, t) => [cx + a * Math.cos(t), cy + b * Math.sin(t)];
  const ring = Array.from({ length: n + 1 }, (_, i) => pt(A, B, (i % n) / n * Math.PI * 2)), e = line(ring, 1); along(side(e, 0, RING), 0, BRICK, 80);
  const inner = side(e, 0, RING).map((s) => s.P[3]), t = z.turn * Math.PI / 180, D = [[Math.cos(t), Math.sin(t)], [-Math.sin(t), Math.cos(t)]], g = z.step * Math.SQRT1_2, N = Math.ceil(A / g) + 1, h = BAND / 2;
  const at = (u, v) => [cx + D[0][0] * u + D[1][0] * v, cy + D[0][1] * u + D[1][1] * v], inside = (P) => { for (let i = 0; i < inner.length && P.length > 2; i++) { const p = inner[i], q = inner[(i + 1) % inner.length]; P = half(P, q[1] - p[1], p[0] - q[0], (q[1] - p[1]) * p[0] + (p[0] - q[0]) * p[1]); } return P; };
  const put = (u0, v0, u1, v1, d, o, kind, s) => { const P = inside([at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]); if (P.length < 3) return; lay(P, [d[0], d[1], o[0] * d[0] + o[1] * d[1], o[1] * d[0] - o[0] * d[1], -1, seed(kind, s)]); own(P); };
  for (let i = -N; i <= N; i++) { // middle of the oval: middle of a diamond
    const c = (i + 0.5) * g; put(-A, c - h, A, c + h, D[0], at(0, c - h), BRICK, 81);
    for (let j = -N; j <= N; j++) { const a = (j - 0.5) * g + h, b = (j + 0.5) * g - h; put(c - h, a, c + h, b, D[1], at(c + h, 0), BRICK, 82); put((i - 0.5) * g + h, a, (i + 0.5) * g - h, b, D[0], at(0, 0), FIELD, 83); }
  }
}
