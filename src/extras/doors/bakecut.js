// A doorway cut into a baked hall for a portal of doors.js that opens: the pieces of wall that run through it are dropped from every level of detail as it arrives, and what is left
// of them (and what hangs before the leaves, like the sill of a window that was there) beside and over the opening is drawn again. No data of its own. Called from halls.js.
import { OPENINGS, DEEP, SIDE } from '../../signature/openings.js';
import { part, box } from './cutout.js';
export const BAKED = { MainBuilding1: 16131680 };
const left = {}; // hall + level -> material -> polygons, corner: s, height, o, normal, uv, colour, roughness
export function cutBake(hall, m, v, ix, l) {
  const Q = OPENINGS.filter((q) => q.id === BAKED[hall] && !q.own); if (!Q.length) return ix; const s = new Uint16Array(v.buffer, v.byteOffset, v.byteLength >> 1), n8 = new Int8Array(v.buffer, v.byteOffset, v.byteLength), k = m.s / 65535, U = m.us / 65535, out = new Uint32Array(ix.length); let n = 0, now = ix;
  for (const q of Q) {
    const y0 = q.base + q.up, y1 = y0 + q.high, X = q.half + (q.side ?? SIDE) + 0.1, D = -(q.deep ?? DEEP) - 0.1, cut = [box(-q.half, q.half, y0, y1, D, 0.6), box(-X, X, y0 - 0.02, y1 + 0.26, D, -0.06)], at = (i) => { const x = m.lo[0] + s[i * 10] * k - q.x, y = -(m.lo[2] + s[i * 10 + 2] * k) - q.y; return [x * q.t[0] + y * q.t[1], m.lo[1] + s[i * 10 + 1] * k, x * q.nx + y * q.ny]; }; n = 0;
    for (let t = 0; t < now.length; t += 3) {
      const l3 = [at(now[t]), at(now[t + 1]), at(now[t + 2])]; let rest = null;
      if (l3.some((p) => p[0] > -X) && l3.some((p) => p[0] < X) && l3.some((p) => p[1] > y0 - 0.02) && l3.some((p) => p[1] < y1 + 0.26) && l3.some((p) => p[2] > D) && l3.some((p) => p[2] < 0.6)) {
        l3.forEach((p, j) => { const o = now[t + j] * 20, i = now[t + j] * 10; p.push(n8[o + 8] / 127, n8[o + 9] / 127, n8[o + 10] / 127, m.u[0] + s[i + 6] * U, m.u[1] + s[i + 7] * U, v[o + 16] / 255, v[o + 17] / 255, v[o + 18] / 255, v[o + 19] / 255); });
        for (const c of cut) { const r = (rest || [l3]).map((p) => part(p, c)); if (r.some(Boolean)) rest = (rest || [l3]).flatMap((p, j) => (r[j] ? r[j].out : [p])); }
      }
      if (rest) { const L = ((left[hall + l] ||= {})[m.c] ||= []); for (const p of rest) L.push([q, p]); } else { out[n++] = now[t]; out[n++] = now[t + 1]; out[n++] = now[t + 2]; }
    }
    now = out.slice(0, n);
  }
  return now.length === ix.length ? ix : now;
}
export function* restOf(hall, l, Mesh) {
  const L = left[hall + l]; delete left[hall + l]; for (const [c, list] of Object.entries(L || {})) { const M = new Mesh();
    for (const [q, p] of list) { const id = p.map((a) => M.at([q.x + q.t[0] * a[0] + q.nx * a[2], a[1], -(q.y + q.t[1] * a[0] + q.ny * a[2])], [a[3], a[4], a[5]], [a[6], a[7]], [a[8], a[9], a[10]], a[11])); for (let i = 1; i + 1 < id.length; i++) M.i.push(id[0], id[i], id[i + 1]); }
    if (M.n) yield [c, M.build()]; }
}
