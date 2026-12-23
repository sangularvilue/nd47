// What src/extras/basilica_front.js draws anew is taken out of the baked Basilica as each level of detail arrives (called from godquad.js), so nothing is drawn twice.
// Limestone that stays is toned from white to the buff of the building; sheet metal high up to tan.
import { SPIRE, VC } from './basilica_tower.js';
import { toUV } from '../basilica/plan.js';

const between = (x, a, b) => x > a && x < b;
// u east, y up, v south of a triangle's middle; c = baked material
function gone(c, u, y, v) {
  const a = Math.abs(u), r = v - VC, b = Math.abs(r), brick = c === 'brick', flat = Math.hypot(u, r);
  if (c === 'd47' && y > 48) return false;                                                         // slates of the spire
  if (y < 1.3 && !brick && a < 3.36 && between(v, 46.9, 54)) return !(a < 1.55 && y > 0.9 && v < 48.6 && door(c)); // steps, rails, plinth
  if (y < 13.4 && !brick && a < 3.37 && between(v, 46.9, 51.5)) return !(a < 1.55 && y < 5.05 && v < 48.6 && door(c)); // portal, fanlight, gable, string courses
  if (c === 'lime' && y < 1.08 && between(a, 3.05, 5.42) && between(v, 49.6, 53)) return true;       // plinth inside the new buttresses
  if (!brick && c !== 'lime' && between(a, 3.3, 6.75) && y < 1.3 && between(v, 49.6, 54)) return true; // urns that stood where the buttresses are
  if (!brick && between(a, 3.3, 8.2) && between(y, 1.0, 11.2) && v > 49.45 && v < 57) return c !== 'lime' || (a < 6.2 && y < 8.4); // plaques, flags, small gables
  if (y < 13.4) return false;
  if (!brick) {
    if (between(y, 13.4, 25.2) || between(y, 26.9, 38.4)) { if ((a < 2.75 && between(b, 2.9, 4.65)) || (b < 2.75 && between(a, 2.9, 4.65))) return true; }
    if (between(y, 36.95, 43.3) && ((a < 3.42 && between(b, 3.4, 5.0)) || (b < 3.42 && between(a, 3.4, 5.0)))) return true; // gable bands and the string under them
    if (between(y, 38.35, 50) && between(a, 3.3, 6.2) && between(b, 3.3, 6.2)) return true;        // corner caps and pinnacles
    if (y > 40.9 && y < 57 && flat < 6.6) return !(y > 50.6 && flat < SPIRE(y) + 0.17);            // clock stage; the ribs of the spire stay
    if (y >= 57 && flat < 4) return c === 'goldS' || y > 65.7 || flat > SPIRE(y) + 0.17;            // collar, cap, cross
  } else if (between(y, 38.75, 41.3) && between(a, 3.9, 5.6) && between(b, 3.9, 5.6)) return true;  // stumps of the corner shafts
  return false;
}
const door = (c) => c !== 'lime'; // closed doors of the baked portal

export function carve(m, v, ix) {
  const s = new Uint16Array(v.buffer), n = m.n, U = new Float32Array(n), Y = new Float32Array(n), W = new Float32Array(n), k = m.s / 65535, out = new Uint32Array(ix.length); let o = 0;
  const o0 = toUV(m.lo[0], -m.lo[2]), ex = toUV(m.lo[0] + 1, -m.lo[2]), ez = toUV(m.lo[0], -m.lo[2] - 1), xu = (ex[0] - o0[0]) * k, xv = (ex[1] - o0[1]) * k, zu = (ez[0] - o0[0]) * k, zv = (ez[1] - o0[1]) * k; // the frame is a plain rotation
  for (let i = 0; i < n; i++) { const x = s[i * 10], z = s[i * 10 + 2]; U[i] = o0[0] + x * xu + z * zu; W[i] = o0[1] + x * xv + z * zv; Y[i] = m.lo[1] + s[i * 10 + 1] * k; }
  for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2]; if (gone(m.c, (U[a] + U[b] + U[c]) / 3, (Y[a] + Y[b] + Y[c]) / 3, (W[a] + W[b] + W[c]) / 3)) continue; out[o++] = a; out[o++] = b; out[o++] = c; }
  if (m.c === 'lime') for (let i = 0; i < n; i++) { const tan = Y[i] > 43 || (Math.abs(U[i]) > 7 && W[i] > 40 && Y[i] > 17.5), f = tan ? [1.02, 0.90, 0.80] : [0.97, 0.90, 0.81]; for (let c = 0; c < 3; c++) v[i * 20 + 16 + c] = Math.round(v[i * 20 + 16 + c] * f[c]); }
  return out.subarray(0, o);
}
