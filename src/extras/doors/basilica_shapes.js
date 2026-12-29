// Shapes shared by the Basilica's portal and tower. Frame: x = u (east), y up (campus datum), z = v (south).
import * as THREE from 'three';
import { Geo } from './geo.js';
import { lancet, shapeOf } from './basilica_leaf.js';

export const BUFF = [0.50, 0.415, 0.31], ORDER = [0.47, 0.38, 0.28], BROWN = [0.33, 0.24, 0.165], COPE = [0.36, 0.295, 0.225], PALE = [0.42, 0.385, 0.32], CREAM = [0.66, 0.61, 0.52], TAN = { c: [0.50, 0.355, 0.25], e: [0, 0.62, 0, 0] }, TANDK = { c: [0.40, 0.275, 0.19], e: [0, 0.7, 0, 0] }, IRONK = { c: [0.016, 0.017, 0.018], e: [0.2, 0.45, 0, 0] }, VOID = { c: [0.010, 0.008, 0.007], e: [0, 0.95, 0, 0] };
export const kits = () => ({ stone: new Geo(), wood: new Geo(), metal: new Geo(), glass: new Geo(), brick: new Geo(), cloth: new Geo() });
export const mulc = (c, k) => c.map((v) => v * k);
export const T = (x, y, z, ry = 0, s = 1) => new THREE.Matrix4().makeRotationY(ry).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, z);

// flat stone face with coursed joints
export function slab(g, pts, holes, z, c, L = 0, H = 0, back = false) {
  const s = new THREE.ShapeGeometry(shapeOf(pts, holes), 6), p = s.toNonIndexed().attributes.position.array, n = back ? -1 : 1;
  for (let i = 0; i < p.length / 9; i++) for (const k of back ? [0, 2, 1] : [0, 1, 2]) { const j = (i * 3 + k) * 3, x = p[j], y = p[j + 1], row = L && H ? Math.floor(y / H) * 0.5 : 0; void row; g.vert([x, y, z], [0, 0, n], c, [x, y], L ? [x / L, L, H ? y / H : 0, H] : [0, 0, 0, 0]); }
}
export const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
// surface through rows of equal length. prof = [[across, z], ...] decides where the section is sharp and where it is round; shade per row
export function loft(g, rows, prof, c, { ao = null, L = 0, half = null, dark = null } = {}) {
  const m = rows.length, n = rows[0].length, mid = rows[m >> 1], S = [0], nr = prof.slice(0, -1).map((a, j) => { const b = prof[j + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
  for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(mid[i][0] - mid[i - 1][0], mid[i][1] - mid[i - 1][1]));
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nm = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); }, apex = half ?? (n - 1) / 2;
  const N = (j, i, seg, lo) => { // along tangent (creased at the apex), across tangent (creased where the section turns sharply)
    const R = rows[j], a = i === apex && !lo ? i : Math.max(0, i - 1), b = i === apex && lo ? i : Math.min(n - 1, i + 1), t = sub(R[b], R[a]); let q = sub(rows[seg + 1][i], rows[seg][i]); const o = j === seg ? seg - 1 : seg + 1;
    if (o >= 0 && o < m - 1 && nr[o][0] * nr[seg][0] + nr[o][1] * nr[seg][1] > 0.72) { const w = nm(sub(rows[o + 1][i], rows[o][i])); q = nm(q).map((v, k) => v + w[k]); }
    return nm([q[1] * t[2] - q[2] * t[1], q[2] * t[0] - q[0] * t[2], q[0] * t[1] - q[1] * t[0]]); };
  for (let j = 0; j + 1 < m; j++) for (let i = 0; i + 1 < n; i++) {
    const v = [[j, i, 0], [j + 1, i, 0], [j + 1, i + 1, 1], [j, i + 1, 1]].map(([a, b, lo]) => [rows[a][b], N(a, b, j, lo), mulc(c, (ao ? ao[a] : 1) * (dark?.has(i) ? 0.3 : 1)), [prof[a][0], S[b]], L ? [S[b] / L, L, 0, 0] : [0, 0, 0, 0]]);
    for (const k of [0, 1, 2, 0, 2, 3]) g.vert(...v[k]);
  }
}
export const archRow = (hw, rise, y0, ys, z, n = 14) => lancet(0, hw, y0, ys, rise, n).map(([x, y]) => [x, y, z]);
export function lathe(g, x, z, prof, o, seg = 16) { g.add(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), seg), o, T(x, 0, z)); }
export function prism(g, x, z, prof, n, o, ph = Math.PI / n) { // n-sided flat-shaded lathe, prof bottom to top
  for (let j = 0; j + 1 < prof.length; j++) for (let k = 0; k < n; k++) { const P = (r, y, q) => { const a = ph + q / n * Math.PI * 2; return [x + Math.sin(a) * r, y, z + Math.cos(a) * r]; }, [r0, y0] = prof[j], [r1, y1] = prof[j + 1]; g.quad(P(r0, y0, k), P(r0, y0, k + 1), P(r1, y1, k + 1), P(r1, y1, k), o); }
}
// leaf-capital finial: stem, collar, ring of curled leaves, spike. (x, y, z) = top of the cone it stands on
export function finial(g, x, y, z, s, o, lod = 0) {
  prism(g, x, z, [[0.10 * s, y], [0.055 * s, y + 0.10 * s], [0.055 * s, y + 0.42 * s], [0.11 * s, y + 0.62 * s], [0.12 * s, y + 0.74 * s], [0.045 * s, y + 0.80 * s], [0.004, y + 1.35 * s]], lod ? 4 : 6, o); prism(g, x, z, [[0.06 * s, y + 0.02 * s], [0.17 * s, y + 0.07 * s], [0.17 * s, y + 0.13 * s], [0.06 * s, y + 0.16 * s]], lod ? 4 : 8, o);
  if (!lod) for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, d = [Math.sin(a), Math.cos(a)], P = (r, yy, w) => [x + d[0] * r * s + d[1] * w * s, y + yy * s, z + d[1] * r * s - d[0] * w * s], q = (a0, a1) => { g.quad(P(...a0, -a0[2] || 0), P(...a0), P(...a1), P(a1[0], a1[1], -a1[2]), o); g.quad(P(...a0), P(a0[0], a0[1], -a0[2]), P(a1[0], a1[1], -a1[2]), P(...a1), o); }; void q;
    const L = [[0.06, 0.48, 0.03], [0.17, 0.58, 0.055], [0.23, 0.70, 0.05], [0.25, 0.62, 0.025]]; for (let i = 0; i < 3; i++) { const [r0, y0, w0] = L[i], [r1, y1, w1] = L[i + 1]; g.quad(P(r0, y0, w0), P(r0, y0, -w0), P(r1, y1, -w1), P(r1, y1, w1), o); g.quad(P(r0, y0, -w0), P(r0, y0, w0), P(r1, y1, w1), P(r1, y1, -w1), o); } }
}
// brick faces need uv in metres x (0.46875, 0.49213) to line up with the baked walls
// a course of rock-faced blocks along the wall from a to b (u, v; walked from south to north the outside is east): heights of the rows, top [height, set back], off = in front of the line
export const PLINTH = [0.39, 0.365, 0.30], MOSS = [0.20, 0.215, 0.09];
export function rock(g, a, b, k0, { rows, top = null, off = 0, step = 0.13, c = PLINTH }) {
  const H = (p, q) => { const r = Math.sin(p * 91.7 + q * 47.3) * 43758.5; return r - Math.floor(r); }, L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], out = [-t[1], t[0]], nb = Math.max(1, Math.round(L / 1.5)), at = (s, y, d) => [a[0] + t[0] * s + out[0] * (d + off), y, a[1] + t[1] * s + out[1] * (d + off)], m = rows.length - 1;
  for (let q = 0; q < nb; q++) { const s0 = L * q / nb + 0.006, s1 = L * (q + 1) / nb - 0.006, n = Math.max(2, Math.round((s1 - s0) / step)), tone = 0.88 + 0.24 * H(k0 + q, 3), P = (i, j) => at(s0 + (s1 - s0) * i / n, rows[j], i === 0 || i === n || j === m ? 0.012 : 0.02 + 0.085 * H(k0 + q * 40 + i, j + 7) * (0.5 + 0.5 * H(k0 + q * 40 + (i >> 1), j)));
    for (let i = 0; i < n; i++) { for (let j = 0; j < m; j++) g.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), { c: mulc(c, tone * (0.9 + 0.2 * H(i + q * 9, j))), k: j ? [1, 1, 1, 1] : [0.6, 0.6, 1, 1] });
      const u0 = s0 + (s1 - s0) * i / n, u1 = s0 + (s1 - s0) * (i + 1) / n, w = H(k0 + q * 13 + (i >> 1), 21); if (top) g.quad(P(i, m), P(i + 1, m), at(u1, top[0], -top[1]), at(u0, top[0], -top[1]), { c: PLINTH.map((v, z) => (v + (MOSS[z] - v) * w) * tone) }); }
    if (q) g.quad(at(s0 - 0.012, rows[0], 0.004), at(s0, rows[0], 0.004), at(s0, rows[m], 0.004), at(s0 - 0.012, rows[m], 0.004), { c: PALE }); }
}
// cuts a mortar joint into rows of points at the given lengths along the row "mid": narrow strips for loft to darken
export function jointed(rows, mid, at, wide = 0.009) {
  const M = rows[mid], n = M.length, S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(M[i][0] - M[i - 1][0], M[i][1] - M[i - 1][1]));
  const cut = []; let half = (n - 1) / 2; for (const s of [...at].sort((a, b) => a - b)) for (const d of [-wide / 2, wide / 2]) { let i = 0; while (i < n - 2 && S[i + 1] < s + d) i++; cut.push([i, (s + d - S[i]) / (S[i + 1] - S[i])]); if (i < (n - 1) / 2) half++; }
  const dark = new Set(), out = rows.map(() => []); for (let i = 0; i < n; i++) { rows.forEach((r, j) => out[j].push(r[i])); cut.forEach(([k, t], q) => { if (k !== i || i === n - 1) return; if (q % 2 === 0) dark.add(out[0].length); rows.forEach((r, j) => out[j].push(r[i].map((v, c) => v + (r[i + 1][c] - v) * t))); }); }
  return { rows: out, dark, half };
}
export function brickBox(g, x0, x1, y0, y1, z0, z1, skip = '') {
  const q = (a, b, c, d, u) => g.quad(a, b, c, d, { c: [1, 1, 1], u: u.map(([s, t]) => [s * 0.46875, t * 0.49213]) }), has = (s) => !skip.includes(s);
  if (has('f')) q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], rect(x0, x1, y0, y1)); if (has('n')) q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], rect(-x1, -x0, y0, y1));
  if (has('r')) q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], rect(-z1, -z0, y0, y1)); if (has('l')) q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], rect(z0, z1, y0, y1));
}
