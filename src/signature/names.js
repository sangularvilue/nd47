// A line of raised capitals on a face of a hall. g: builder with tri(); F: the face; m, y: middle of the line and its foot; o: how far out the letters stand
import { letters } from '../extras/stadium/letters.js';
export function nameOn(g, F, text, m, y, o, col, opts) {
  const put = (a, b, c, h) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], d = (u[1] * v[2] - u[2] * v[1]) * h[0] + (u[2] * v[0] - u[0] * v[2]) * h[1] + (u[0] * v[1] - u[1] * v[0]) * h[2]; g.tri(a, d < 0 ? c : b, d < 0 ? b : c, [0, 0], [0.1, 0], [0, 0.1], col); };
  letters({ tri: put, quad: (a, b, c, d, h) => { put(a, b, c, h); put(a, c, d, h); } }, text, (x, v, z) => F.P(m + x, o + z, y + v), { depth: 0.03, bevel: 0.006, ...opts });
}
