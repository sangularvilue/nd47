// What src/extras/basilica_front.js draws anew is taken out of the baked Basilica as each level of detail arrives (called from godquad.js), so nothing is drawn twice.
// Limestone that stays is toned from white to the buff of the building; sheet metal high up to tan.
import { oldTracery } from './basilica_side.js';
import { SPIRE, VC } from './basilica_tower.js';
import { toUV, fromUV } from '../basilica/plan.js';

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

// The bays of the aisles. The model has five windows a side and its last one stands where the survey has the stair turret; the real church has four, and the turret beside the
// fourth. So windows and buttresses move along the wall to four even bays, brickwork and all; the fifth window and the buttress before it end up inside the turret and are dropped.
const ZONES = [[19.59, 1.66, 21.0], [22.18, 0.76, 23.75], [24.77, 1.66, 26.5], [27.36, 0.76, 29.25], [29.95, 1.66, 32.0], [32.54, 0.76, 34.75], [35.13, 1.66, 37.5], [37.72, 0.76, 40.75, 1], [40.31, 1.66, 41.1, 1]]; // middle, half width, new middle, gone
const KNOTS = [[17.8, 17.8], ...ZONES.flatMap(([c, h, n, g], i) => (!i ? [[c - 1.72, n - 1.72], [c + h, n + h]] : g ? [[c - h, n - 0.12], [c + h, n + 0.12]] : [[c - h, n - h], [c + h, n + h]])), [42.15, 42.15]];
const LOW = [[17.8, 17.8], [18.75, 18.75], ...KNOTS.slice(1, -1).filter((_, i) => i % 4 > 1), [42.15, 42.15]]; // below the sills only the buttresses count, and the plinth still starts at the transept
// new place along the wall of a point of the aisle wall, or the same if it does not take part; hidden: belongs to what goes
export function bay(a, y, v, c = 'brick') {
  if (a < 9.55 || a > 12.35 || v < 17.8 || v > 42.1 || (a > 10.62 && v < 21) || y > 11.8) return v;
  const pier = (a > 10.55 || (a < (c === 'lime' ? 10.5 : 10.28) && y < 11.63)) && ZONES.some(([q, h]) => h < 1 && Math.abs(v - q) < 0.6);
  if (y > 11.54 && !pier && (c === 'brick' || !ZONES.some(([q, h]) => h > 1 && Math.abs(v - q) < 0.26))) return v; // the brick frieze stays, the tips of the stone hoods in front of it go along
  if (c === 'brick' && y > 11.25 && !pier && a > 10.262 && a < 10.55) return v; // its corbels, whose feet are lower in the coarse levels
  const N = y < 2.6 ? LOW : KNOTS; for (let i = 0; i + 1 < N.length; i++) { const [p, q] = N[i], [r2, t] = N[i + 1]; if (v <= r2) return q + (v - p) / (r2 - p) * (t - q); } return v;
}
export const dropped = (a, y, v) => y < (a > 10.55 ? 11.8 : 11.565) && a > 9.55 && a < 12.35 && ((v > 36.9 && v < 38.5 && a > 10.27) || (v > 38.6 && v < 42 && a > 10.27));

// North of the transept everything but the great roof is drawn anew (basilica_apse.js). That roof stops at the back of its gable: its last points are pulled there.
// Points outside its plane belong to the old hips, walls and windows of that end.
const END = -11.9, onRoof = (u, y) => Math.abs(y - 25.1 + 1.19 * Math.abs(u)) < 0.14 || (Math.abs(u) < 0.35 && y > 24.7);
export function north(c, P) {
  let v = 0, a = 0, off = 0, far = 0; for (const [u, y, w] of P) { v += w / 3; a += Math.abs(u) / 3; if (w < END) { far++; if (!onRoof(u, y)) off++; } }
  if (far === 3 || off) return true;
  return c !== 'slate2' && v < 5.55 && a < 10.22 && !P.every(([u, y]) => Math.abs(u) < 0.35 && y > 24.7);
}

// rest(): takes a break if the frame is used up (100,000 triangles in one piece would be felt as a jolt)
export async function carve(m, v, ix, level, rest) {
  const s = new Uint16Array(v.buffer), n = m.n, U = new Float32Array(n), Y = new Float32Array(n), W = new Float32Array(n);
  let move = false; if (m.c !== 'slate2' && m.c !== 'd47') for (let i = 0, q = m.s / 65535; i < n && !move; i++) { const [a, b] = toUV(m.lo[0] + s[i * 10] * q, -(m.lo[2] + s[i * 10 + 2] * q)); move = Math.abs(b - bay(Math.abs(a), m.lo[1] + s[i * 10 + 1] * q, b, m.c)) > 1e-3; }
  if (move) { const e = 3.3, w = m.s + 2 * e; for (let i = 0; i < n; i++) for (const c of [0, 1, 2]) s[i * 10 + c] = Math.round((s[i * 10 + c] / 65535 * m.s + e) / w * 65535); m.lo = m.lo.map((q) => q - e); m.h = m.h.map((q) => q + e); m.s = w; } // room for the bays to move past the edge of the tile
  const k = m.s / 65535, out = new Uint32Array(ix.length); let o = 0;
  const o0 = toUV(m.lo[0], -m.lo[2]), ex = toUV(m.lo[0] + 1, -m.lo[2]), ez = toUV(m.lo[0], -m.lo[2] - 1), xu = (ex[0] - o0[0]) * k, xv = (ex[1] - o0[1]) * k, zu = (ez[0] - o0[0]) * k, zv = (ez[1] - o0[1]) * k; // the frame is a plain rotation
  for (let i = 0; i < n; i++) { const x = s[i * 10], z = s[i * 10 + 2]; U[i] = o0[0] + x * xu + z * zu; W[i] = o0[1] + x * xv + z * zv; Y[i] = m.lo[1] + s[i * 10 + 1] * k; }
  await rest();
  for (let t = 0; t < ix.length; t += 3) { if (t % 24576 === 0) await rest(); const a = ix[t], b = ix[t + 1], c = ix[t + 2]; if ((W[a] < 8 || W[b] < 8 || W[c] < 8) && north(m.c, [[U[a], Y[a], W[a]], [U[b], Y[b], W[b]], [U[c], Y[c], W[c]]])) continue; if ((m.c === 'lime' || (U[a] > 17 && W[a] < 15.1 && W[a] > 8.9 && Y[a] < 7.6)) && oldTracery(m.c, [a, b, c].map((q) => [U[q], Y[q], W[q]]))) continue; if ((Math.hypot(Math.abs(U[a]) - 10.15, W[a] - 44.3) <= 3.2 && turret(m.c, [[U[a], Y[a], W[a]], [U[b], Y[b], W[b]], [U[c], Y[c], W[c]]])) || gone(m.c, (U[a] + U[b] + U[c]) / 3, (Y[a] + Y[b] + Y[c]) / 3, (W[a] + W[b] + W[c]) / 3, m.c === 'brick' && (tooth(Math.abs(W[a] - VC), Math.abs(W[b] - VC), Math.abs(W[c] - VC), Math.abs(U[a])) || tooth(Math.abs(U[a]), Math.abs(U[b]), Math.abs(U[c]), Math.abs(W[a] - VC))))) continue; out[o++] = a; out[o++] = b; out[o++] = c; }
  for (let i = 0; i < n; i++) if (W[i] < END) { const d = END - W[i], l = xv * xv + zv * zv; s[i * 10] = Math.max(0, Math.min(65535, Math.round(s[i * 10] + d * xv / l))); s[i * 10 + 2] = Math.max(0, Math.min(65535, Math.round(s[i * 10 + 2] + d * zv / l))); W[i] = END; }
  await rest();
  if (move) { // the bays
    if (m.c === 'brick') { const w = m.us + 4; for (let i = 0; i < n; i++) { s[i * 10 + 6] = Math.round((s[i * 10 + 6] / 65535 * m.us + 2) / w * 65535); s[i * 10 + 7] = Math.round(s[i * 10 + 7] / 65535 * m.us / w * 65535); } m.u = [m.u[0] - 2, m.u[1]]; m.us = w; } // room for the texture to slide with the bays
    const n8 = new Int8Array(v.buffer), sg = {}, side = (i) => { const w = (n8[i * 20 + 8] * xu + n8[i * 20 + 10] * zu) / k / 127; return Math.abs(w) > 0.92 ? Math.sign(w) * (U[i] > 0 ? 1 : 2) : 0; };
    let q = 0; for (let t = 0; t < o; t += 3) { if (t % 24576 === 0) await rest(); if (Math.abs(U[out[t]]) <= 9.55) { out[q++] = out[t]; out[q++] = out[t + 1]; out[q++] = out[t + 2]; continue; } const T3 = [out[t], out[t + 1], out[t + 2]]; if (T3.every((i) => dropped(Math.abs(U[i]), Y[i], W[i])) || (T3.some((i) => Math.abs(U[i]) > 10.32) && T3.every((i) => Math.abs(U[i]) > 10.18 && Y[i] < 11.565 && W[i] > 36.9 && W[i] < 42)) || (m.c !== 'brick' && T3.every((i) => Math.abs(U[i]) > 9.55 && Math.abs(U[i]) < 12.35 && Y[i] < 11.8 && W[i] > 38.6 && W[i] < 42))) continue; for (const i of T3) out[q++] = i; } o = q;
    if (m.c === 'brick') for (let t = 0; t < o; t += 3) { const a = out[t], K1 = side(a); if (!K1 || sg[K1] || Math.abs(U[a]) < 9.5 || Math.abs(U[a]) > 12) continue; for (const [p, r] of [[a, out[t + 1]], [a, out[t + 2]], [out[t + 1], out[t + 2]]]) if (Math.abs(W[r] - W[p]) > 0.4) { const d = (s[r * 10 + 6] - s[p * 10 + 6]) / 65535 * m.us / (W[r] - W[p]); if (Math.abs(Math.abs(d) - 0.46875) < 0.05) sg[K1] = Math.sign(d); } } // which way the bricks run on each face
    await rest();
    const stay = new Uint8Array(n); // the transept's own wall meets the aisle here and does not move
    for (let t = 0; t < o; t += 3) { const [a, b, c] = [out[t], out[t + 1], out[t + 2]]; if (Math.max(W[a], W[b], W[c]) < 18.75 && Math.max(Math.abs(U[a]), Math.abs(U[b]), Math.abs(U[c])) > 10.5) stay[a] = stay[b] = stay[c] = 1; }
    if (m.c === 'brick') for (let i = 0; i < n; i++) if (Math.abs(U[i]) > 10.2 && (Math.abs(W[i] - 18.5) < 0.045 || W[i] < 17.96)) stay[i] = 1;
    for (let i = 0; i < n; i++) { const a = Math.abs(U[i]); if (stay[i] || a < 9.55 || a > 12.35) continue; const w = bay(a, Y[i], W[i], m.c), d = w - W[i]; if (Math.abs(d) < 1e-4) continue;
      s[i * 10] = Math.max(0, Math.min(65535, Math.round(s[i * 10] + d * xv / (xv * xv + zv * zv)))); s[i * 10 + 2] = Math.max(0, Math.min(65535, Math.round(s[i * 10 + 2] + d * zv / (xv * xv + zv * zv)))); W[i] = w;
      const e = m.c === 'brick' && sg[side(i)]; if (e) s[i * 10 + 6] = Math.max(0, Math.min(65535, Math.round(s[i * 10 + 6] + d * e * 0.46875 / m.us * 65535))); }
  }
  await rest();
  if (m.c === 'brick') o = square(out, o, s, U, W, Y, [xu, xv, zu, zv], new Int8Array(v.buffer));
  if (m.c === 'lime') for (let i = 0; i < n; i++) { const tan = Y[i] > 43 || (Math.abs(U[i]) > 7 && W[i] > 38.5 && Y[i] > 17.5), f = tan ? [1.02, 0.90, 0.80] : [0.97, 0.90, 0.81]; for (let c = 0; c < 3; c++) v[i * 20 + 16 + c] = Math.round(v[i * 20 + 16 + c] * f[c]); }
  return out.subarray(0, o);
}

// the rain stains under the sills (x, y, z, angle, width, length each) go with their windows; those of the lost window go
export function bayRain(r) {
  const out = []; for (let i = 0; i < r.length; i += 6) { const [u, v] = toUV(r[i], -r[i + 2]), a = Math.abs(u); if (v < 5.5 && a < 10.22) continue; if (a > 9.6 && a < 11 && v > 38.6 && v < 42 && r[i + 1] < 11.5) continue; const w = bay(a, Math.max(2.7, r[i + 1]), v), q = fromUV(u, w); out.push(w === v ? r[i] : q[0], r[i + 1], w === v ? r[i + 2] : -q[1], r[i + 3], r[i + 4], r[i + 5]); }
  return new Float32Array(out);
}

// The corners of the tower's brickwork are bevelled by 7 mm in the model, far less than a pixel at any distance. Close them to true corners: a clean edge, and 1,500 triangles less.
function square(ix, o, s, U, W, Y, [xu, xv, zu, zv], n8) {
  const near = (i) => Math.abs(U[i]) < 6.2 && Math.abs(W[i] - VC) < 6.2, to = new Map(), key = (i) => s[i * 10] + s[i * 10 + 1] * 65536 + s[i * 10 + 2] * 4294967296, dd = xu * xu + zu * zu, bev = []; let q = 0;
  for (let t = 0; t < o; t += 3) {
    if (!near(ix[t])) { const a = ix[t], b = ix[t + 1], c = ix[t + 2]; ix[q++] = a; ix[q++] = b; ix[q++] = c; continue; }
    const T3 = [ix[t], ix[t + 1], ix[t + 2]]; if (T3.every(near)) {
      const u = T3.map((i) => U[i]), w = T3.map((i) => W[i]), y = T3.map((i) => Y[i]), u0 = Math.min(...u), u1 = Math.max(...u), w0 = Math.min(...w), w1 = Math.max(...w);
      if (u1 - u0 < 0.03 && w1 - w0 < 0.03 && u1 - u0 > 0.0015 && w1 - w0 > 0.0015 && Math.max(...y) - Math.min(...y) > 0.05) {
        const N = [0, 1, 2].map((c) => (n8[T3[0] * 20 + 8 + c] + n8[T3[1] * 20 + 8 + c] + n8[T3[2] * 20 + 8 + c]) / 381), l = Math.sqrt(dd), nu = (N[0] * xu + N[2] * zu) / l, nw = (N[0] * xv + N[2] * zv) / l;
        if (Math.abs(nu) > 0.25 && Math.abs(nw) > 0.25) { const K = T3.map(key); K.forEach((k, j) => to.has(k) || to.set(k, [u[j], w[j]])); bev.push([K, nu > 0 ? Math.max : Math.min, nw > 0 ? Math.max : Math.min]); continue; }
      }
    }
    ix[q++] = T3[0]; ix[q++] = T3[1]; ix[q++] = T3[2];
  }
  for (let k = 0; k < 6; k++) for (const [K, f, g] of k % 2 ? bev.slice().reverse() : bev) { const c = K.map((z) => to.get(z)), a = f(c[0][0], c[1][0], c[2][0]), b = g(c[0][1], c[1][1], c[2][1]); for (const p of c) { p[0] = a; p[1] = b; } } // a bevel has two strips: agree on one corner
  if (to.size) for (let i = 0; i < U.length; i++) if (near(i)) { const c = to.get(key(i)); if (!c) continue; const du = c[0] - U[i], dw = c[1] - W[i]; s[i * 10] = Math.round(s[i * 10] + (du * xu + dw * xv) / dd); s[i * 10 + 2] = Math.round(s[i * 10 + 2] + (du * zu + dw * zv) / dd); U[i] = c[0]; W[i] = c[1]; }
  return q;
}
