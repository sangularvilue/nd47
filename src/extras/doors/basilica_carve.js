// What src/extras/basilica_front.js draws anew is taken out of the baked Basilica as each level of detail arrives (called from godquad.js), so nothing is drawn twice.
// Limestone that stays is toned from white to the buff of the building; sheet metal high up to tan.
import { SPIRE, VC } from './basilica_tower.js';
import { toUV } from '../basilica/plan.js';

const between = (x, a, b) => x > a && x < b;
// u east, y up, v south of a triangle's middle; c = baked material
function gone(c, u, y, v, ring) {
  const a = Math.abs(u), r = v - VC, b = Math.abs(r), brick = c === 'brick', flat = Math.hypot(u, r);
  if (c === 'd47' && y > 48) return false;                                                         // slates of the spire
  if (y < 1.3 && !brick && a < 3.36 && between(v, 46.9, 54)) return true; // steps, rails, plinth
  if (y < 13.4 && !brick && a < 3.37 && between(v, 46.9, 51.5)) return true; // doors, portal, fanlight, gable, string courses
  if (c === 'lime' && y < 1.08 && between(a, 3.05, 5.42) && between(v, 49.6, 53)) return true;       // plinth inside the new buttresses
  if (!brick && c !== 'lime' && between(a, 3.3, 6.75) && y < 1.3 && between(v, 49.6, 54)) return true; // urns that stood where the buttresses are
  if (!brick && between(a, 3.3, 8.2) && between(y, 1.0, 11.2) && v > 49.45 && v < 57) return c !== 'lime' || (a < 6.2 && y < 8.4) || (a < 5.2 && y < 9.7); // plaques, flags, small gables
  if (y < 13.4) return false;
  if (!brick) {
    if (between(y, 13.4, 25.2) || between(y, 26.9, 38.4)) { if ((a < 2.75 && between(b, 2.9, 4.65)) || (b < 2.75 && between(a, 2.9, 4.65))) return true; }
    if (between(y, 36.95, 43.3) && ((a < 3.42 && between(b, 3.4, 5.0)) || (b < 3.42 && between(a, 3.4, 5.0)))) return true; // gable bands and the string under them
    if (between(y, 38.35, 50) && between(a, 3.3, 6.2) && between(b, 3.3, 6.2)) return true;        // corner caps and pinnacles
    if (y > 40.9 && y < 57 && flat < 6.6) return !(y > 50.6 && flat < SPIRE(y) + 0.17);            // clock stage; the ribs of the spire stay
    if (y >= 57 && flat < 4) return c === 'goldS' || y > 65.7 || flat > SPIRE(y) + 0.17;            // collar, cap, cross
  } else if (ring && (between(y, 20.4, 25.2) || between(y, 33.4, 37.75))) return true;                // toothed arch rings over the belfry windows
  else if (between(y, 38.75, 41.3) && between(a, 3.9, 5.6) && between(b, 3.9, 5.6)) return true;  // stumps of the corner shafts
  return false;
}
// bricks of the baked arch rings: they stand 3 cm behind to 7 cm before the wall face (4.2 from the tower's axis); the wall itself is flat, the window reveals go deep
const tooth = (p, q, r, s) => { const a = Math.min(p, q, r), b = Math.max(p, q, r); return a > 4.14 && b < 4.30 && (b - a > 0.055 || (b > 4.225 && b - a > 0.03) || Math.abs((a + b) / 2 - 4.2) > 0.022) && s < 2.6; };

// the stair turrets of the model stood free before the front (axis 10.15, 44.3); new ones: basilica_turret.js. Judged by all three corners, so walls and roofs next to them stay whole
function turret(c, P) {
  let far = 0, u1 = 0, v1 = -1e9, y0 = 1e9, y1 = -1e9, u0 = 1e9, w0 = 1e9, w1 = -1e9; for (const [u, y, v] of P) { const a = Math.abs(u); far = Math.max(far, Math.hypot(a - 10.15, v - 44.3)); v1 = Math.max(v1, v); y0 = Math.min(y0, y); y1 = Math.max(y1, y); u0 = Math.min(u0, a); u1 = Math.max(u1, a); w0 = Math.min(w0, v); w1 = Math.max(w1, v); }
  if (far > 3.2) return false;
  if (y0 > 18.5) return true;                                                      // lantern, spire
  if (c === 'brick' && far < 2.05 && v1 > 43.0) return true;                       // shaft
  if (c !== 'brick' && c !== 'slate2' && far < 2.6 && v1 > 43.3 && u0 > 8.3) return true; // plinth, strings, slits
  if (c === 'lime' && y1 - y0 < 0.35 && y0 > 5 && u0 > 8.1 && u1 > 9.8 && w1 > 42.3) return true; // what is left of its string courses, also in the coarsest level
  return u0 > 10.2 && w0 > 42.1 && w1 < 43.7 && y1 < 13 && c !== 'slate2';         // buttress on the corner of the aisle, now inside the turret
}

export function carve(m, v, ix) {
  const s = new Uint16Array(v.buffer), n = m.n, U = new Float32Array(n), Y = new Float32Array(n), W = new Float32Array(n), k = m.s / 65535, out = new Uint32Array(ix.length); let o = 0;
  const o0 = toUV(m.lo[0], -m.lo[2]), ex = toUV(m.lo[0] + 1, -m.lo[2]), ez = toUV(m.lo[0], -m.lo[2] - 1), xu = (ex[0] - o0[0]) * k, xv = (ex[1] - o0[1]) * k, zu = (ez[0] - o0[0]) * k, zv = (ez[1] - o0[1]) * k; // the frame is a plain rotation
  for (let i = 0; i < n; i++) { const x = s[i * 10], z = s[i * 10 + 2]; U[i] = o0[0] + x * xu + z * zu; W[i] = o0[1] + x * xv + z * zv; Y[i] = m.lo[1] + s[i * 10 + 1] * k; }
  for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2]; if ((Math.abs(U[a]) > 7 && turret(m.c, [[U[a], Y[a], W[a]], [U[b], Y[b], W[b]], [U[c], Y[c], W[c]]])) || gone(m.c, (U[a] + U[b] + U[c]) / 3, (Y[a] + Y[b] + Y[c]) / 3, (W[a] + W[b] + W[c]) / 3, m.c === 'brick' && (tooth(Math.abs(W[a] - VC), Math.abs(W[b] - VC), Math.abs(W[c] - VC), Math.abs(U[a])) || tooth(Math.abs(U[a]), Math.abs(U[b]), Math.abs(U[c]), Math.abs(W[a] - VC))))) continue; out[o++] = a; out[o++] = b; out[o++] = c; }
  if (m.c === 'lime') for (let i = 0; i < n; i++) { const tan = Y[i] > 43 || (Math.abs(U[i]) > 7 && W[i] > 40 && Y[i] > 17.5), f = tan ? [1.02, 0.90, 0.80] : [0.97, 0.90, 0.81]; for (let c = 0; c < 3; c++) v[i * 20 + 16 + c] = Math.round(v[i * 20 + 16 + c] * f[c]); }
  return out.subarray(0, o);
}
