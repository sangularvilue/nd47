// The north end of the Basilica: chancel aisles, four polygonal chapels, ambulatory, gable, Lady Chapel. apse(lod) -> Geo objects in the building frame (u east, y up, v south).
// SOURCES, element by element
//   outline of all walls      survey footprint (campus.json 16131678), made symmetrical; the chapels are the interior's rooms (../basilica/plan.js) plus a wall of 0.6 m, which is the footprint
//   roofs, eaves, gable       LiDAR survey: great roof ends in a gable at v -12.2 with a cross on it (27.3 m); Lady Chapel ridge 20.2, eaves 13.2; chapels and ambulatory eaves 10.6, ridges 15.3
//   small bay behind the altar, buttresses and how high they reach      LiDAR returns outside the outline (bay to v -30.2, 10.7 to 12 m; buttresses 5 to 8 m)
//   yellow brick, slate roof, French Gothic windows and buttressing      National Register nomination 78000053
//   windows: which wall has one                                          the glass inside (../basilica/model.js); sills as inside, heads, mouldings, tracery assumed, same as the documented nave
//   plinth, corbel table, crown, buttress stones, sill string, raking corbels of the gable: assumed, same as the documented nave and transept; gutters and pipes assumed
import * as THREE from 'three';
import { Geo, foil } from './geo.js';
import { lancet, lobed, plate } from './basilica_leaf.js';
import { BUFF, COPE, PLINTH, rock, mulc, T, slab, rect } from './basilica_shapes.js';
import { flipInto } from './basilica_portal.js';

const o = (c) => ({ c }), LEAD = { c: [0.17, 0.175, 0.185], e: [0.25, 0.62, 0, 0] }, IRON = { c: [0.022, 0.023, 0.025], e: [0.2, 0.5, 0, 0] }, REVEAL = [0.46, 0.375, 0.265], W1 = { c: [1, 1, 1] };
const BU = 0.46875, BV = 0.49213;                                     // brick texture per metre
// ---- plan of the east half, walked so that the outside is on the right hand; the west half is its mirror image
export const RING = [[10.25, 5.75], [10.25, 0.9], [12.68, 0.9], [14.9, -0.86], [14.9, -4.24], [12.9, -5.85], [14.9, -7.46], [14.9, -10.84], [12.85, -12.49], [12.85, -15.1], [10.5, -17.2], [5.6, -17.2]];
export const LADY = [[5.6, -17.2], [5.6, -25.5], [2.4, -28.7], [0, -28.7]];
export const BAY = { hw: 1.5, v: -30.1, y: 10.5 };                    // behind the altar
export const GABLE = -12.2, MAIN = (u) => 25.1 - 1.19 * Math.abs(u);  // north face of the gable; the great roof of the model
const RISE = 0.85;                                                    // the gable stands this much above the slates behind it
const LOW = 10.55, HIGH = 13.05, AISLE = 12.3;                        // eaves
const HW = { chap: 0.62, diag: 0.52, lady: 0.62, end: 0.44 };
// windows: [wall, place along it, half width, sill, springing, rise]
const one = (hw, y0, ys, k = 1.95) => ({ hw, y0, ys, rise: hw * k });
export const WINDOWS = {
  0: [[2.4, { hw: 1.02, y0: 2.95, ys: 9.0, rise: 1.75, two: true }]],
  2: [[null, one(HW.diag, 3.3, 7.1)]], 3: [[null, one(HW.chap, 4.3, 7.25)]], 4: [[null, one(HW.diag, 3.3, 7.1)]],
  5: [[null, one(HW.diag, 3.3, 7.1)]], 6: [[null, one(HW.chap, 4.3, 7.25)]], 7: [[null, one(HW.diag, 3.3, 7.1)]],
  8: [[null, one(HW.chap, 3.4, 7.1)]], 10: [[2.25, { ...one(HW.chap, 3.9, 7.3), east: true }]],                // the ambulatory's north light is on the east side only, a painting hangs in its place in the west
  L0: [[3.15, one(HW.lady, 3.2, 8.2, 1.61)], [7.05, one(HW.end, 3.2, 8.2, 2.27)]], L1: [[3.1, one(HW.end, 3.2, 8.2, 2.27)]], // three a side, as inside: one in the straight wall, two round the end (seen from the middle of the round end; the second keeps clear of the corner buttress)
};
// ---- helpers
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const frame = (a, b) => { const l = len(a, b), x = (b[0] - a[0]) / l, z = (b[1] - a[1]) / l; return new THREE.Matrix4().makeBasis(new THREE.Vector3(x, 0, z), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-z, 0, x)).setPosition(a[0], 0, a[1]); };
const nrm = (a, b) => { const l = len(a, b); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
function miter(P, i) { // direction and stretch of the corner at point i of an open line
  const p = i ? nrm(P[i - 1], P[i]) : nrm(P[0], P[1]), q = i < P.length - 1 ? nrm(P[i], P[i + 1]) : p, x = p[0] + q[0], z = p[1] + q[1], k = 2 / (x * x + z * z); return [x * k, z * k];
}
// horizontal moulding round a plan line: prof = [[out, y], ...] from the bottom to the top
function course(g, P, prof, m, { L = 0, y = 0 } = {}) {
  const M = P.map((_, i) => miter(P, i)), at = (i, [a, h]) => [P[i][0] + M[i][0] * a, h + y, P[i][1] + M[i][1] * a]; let s = 0;
  for (let i = 0; i + 1 < P.length; i++) { const l = len(P[i], P[i + 1]); for (let j = 0; j + 1 < prof.length; j++) g.quad(at(i, prof[j]), at(i + 1, prof[j]), at(i + 1, prof[j + 1]), at(i, prof[j + 1]), L ? { ...m, e: [[s / L, L, 0, 0], [(s + l) / L, L, 0, 0], [(s + l) / L, L, 0, 0], [s / L, L, 0, 0]] } : m); s += l; }
}
const brickFace = (g, pts, holes, z, s, seg = 6) => { const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))); sh.holes = holes.map((h) => new THREE.Path(h.map((p) => new THREE.Vector2(...p)))); const p = new THREE.ShapeGeometry(sh, seg).toNonIndexed().attributes.position.array; for (let i = 0; i < p.length; i += 3) g.vert([p[i], p[i + 1], z], [0, 0, 1], W1.c, [(p[i] + s) * BU, p[i + 1] * BV], [0, 0, 0, 0]); };
const bq = (g, a, b, c, d, u) => g.quad(a, b, c, d, { c: W1.c, u: u.map(([x, y]) => [x * BU, y * BV]) });

// ---- roofs: every piece is the lowest of its planes, y = e + k * (distance from the eaves line p along n)
const plane = (a, b, out, e, k) => { const [x, z] = nrm(a, b); return { a, n: [-x, -z], out, e, k }; }, hgt = (p, u, v) => p.e + p.k * ((u - p.a[0]) * p.n[0] + (v - p.a[1]) * p.n[1] + p.out);
const OUT = 0.36, KC = 1.2, KA = 1.1, chapel = (k, uIn) => ({ planes: [1, 2, 3, 4, 5].map((i) => { const vc = k ? -9.15 : -2.55, R = [[10.25, vc + 3.45], [12.68, vc + 3.45], [14.9, vc + 1.69], [14.9, vc - 1.69], [12.68, vc - 3.45], [10.25, vc - 3.45]]; return plane(R[i - 1], R[i], OUT, LOW, KC); }), box: [uIn, 16, -14, 2] });
export const ROOFS = [
  chapel(0, 8.0), chapel(1, 8.0),
  { planes: [plane(RING[8], RING[9], OUT, LOW, KA), plane(RING[9], RING[10], OUT, LOW, KA), plane(RING[10], RING[11], OUT, LOW, KA)], box: [5.5, 14, -19, GABLE + 0.02] },
  { planes: [plane(LADY[0], LADY[1], 0.42, HIGH, 1.19), plane(LADY[1], LADY[2], 0.42, HIGH, 1.19), plane(LADY[2], LADY[3], 0.42, HIGH, 1.19)], box: [0, 7, -30, GABLE + 0.02] },
];
export const height = (r, u, v) => { const [a, b, c, d] = r.box; if (u < a - 1e-3 || u > b || v < c || v > d + 1e-3) return -1; let y = 1e9; for (const p of r.planes) { const h = hgt(p, u, v); if (h < p.e - 1e-3) return -1; y = Math.min(y, h); } return y; };
export const roofTop = (u, v, skip = -1) => { let y = v > GABLE && u < 10.7 ? MAIN(u) : -1; ROOFS.forEach((r, i) => { if (i !== skip) y = Math.max(y, height(r, u, v)); }); return y; };
const clip = (P, f) => { const r = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], x = f(a), y = f(b); if (x >= 0) r.push(a); if ((x > 0 && y < 0) || (x < 0 && y > 0)) { const t = x / (x - y); r.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return r; };

function roll(g, a, b, r, lod) { const q = [a, b].map((p) => [p[0], p[1] + r * 0.35, p[2]]); g.tube(q, r, LEAD, lod ? 4 : 7); }
// pieces of a line that lie on the outside of everything
function seen(a, b, skip, n = 48) { const P = Array.from({ length: n + 1 }, (_, i) => a.map((x, k) => x + (b[k] - x) * i / n)), ok = P.map(([u, y, v]) => y > roofTop(u, v, skip) - 0.03), out = []; let s = -1; for (let i = 0; i <= n + 1; i++) { if (i <= n && ok[i]) { if (s < 0) s = i; } else if (s >= 0) { if (i - 1 > s) out.push([P[s], P[i - 1]]); s = -1; } } return out; }
function roofs(K, lod) {
  ROOFS.forEach((r, ri) => {
    const [a, b, c, d] = r.box, base = [[a, c], [b, c], [b, d], [a, d]], regs = r.planes.map((p) => { let q = clip(base, ([u, v]) => hgt(p, u, v) - p.e); for (const o2 of r.planes) if (o2 !== p) q = clip(q, ([u, v]) => hgt(o2, u, v) - hgt(p, u, v)); return q; });
    regs.forEach((q, i) => { if (q.length < 3) return; const p = r.planes[i], l = Math.hypot(1, p.k), n = [-p.k * p.n[0] / l, 1 / l, -p.k * p.n[1] / l], P = q.map(([u, v]) => [u, hgt(p, u, v), v]);
      for (let j = 1; j + 1 < P.length; j++) { const t = [P[0], P[j], P[j + 1]], ar = (t[1][0] - t[0][0]) * (t[2][2] - t[0][2]) - (t[2][0] - t[0][0]) * (t[1][2] - t[0][2]); for (const w of ar < 0 ? t : [t[0], t[2], t[1]]) K.slate.vert(w, n, W1.c, [w[0] * 0.222, w[2] * 0.222], [0, 0, 0, 0]); }
      // lower edge: the slates end 3 cm thick over the gutter, boarded underneath
      for (let j = 0; j < P.length; j++) { const A = P[j], B = P[(j + 1) % P.length]; if (Math.abs(A[1] - p.e) > 1e-3 || Math.abs(B[1] - p.e) > 1e-3 || Math.hypot(A[0] - B[0], A[2] - B[2]) < 0.02) continue; const dn = (X, y, s) => [X[0] + p.n[0] * s, X[1] - y, X[2] + p.n[1] * s]; const t = [dn(A, 0.035, 0), dn(B, 0.035, 0), B, A], u = [dn(A, 0.16, 0.42), dn(B, 0.16, 0.42), dn(B, 0.035, 0), dn(A, 0.035, 0)], out = (Q) => { const nx = (Q[1][1] - Q[0][1]) * (Q[3][2] - Q[0][2]) - (Q[1][2] - Q[0][2]) * (Q[3][1] - Q[0][1]), nz = (Q[1][0] - Q[0][0]) * (Q[3][1] - Q[0][1]) - (Q[1][1] - Q[0][1]) * (Q[3][0] - Q[0][0]); return nx * p.n[0] + nz * p.n[1] < 0; }; for (const Q of [t, u]) K.metal.quad(...(out(t) ? Q : [Q[1], Q[0], Q[3], Q[2]]), { c: [0.10, 0.095, 0.085], e: [0, 0.8, 0, 0] }); } });
    // lead rolls on hips and ridges
    for (let i = 0; i < regs.length; i++) for (let j = i + 1; j < regs.length; j++) { const p = r.planes[i], q = r.planes[j], S = regs[i].filter(([u, v]) => Math.abs(hgt(p, u, v) - hgt(q, u, v)) < 1e-6 && regs[j].some((w) => Math.hypot(w[0] - u, w[1] - v) < 1e-4)); if (S.length < 2) continue; const e = S.sort((x, y) => x[0] - y[0] || x[1] - y[1]), A = [e[0][0], hgt(p, ...e[0]), e[0][1]], B = [e.at(-1)[0], hgt(p, ...e.at(-1)), e.at(-1)[1]]; if (Math.hypot(A[0] - B[0], A[2] - B[2]) < 0.1) continue; for (const [x, y] of seen(A, B, ri)) roll(K.metal, x, y, 0.055, lod); }
  });
  { const yr = HIGH + 1.19 * 6.02; roll(K.metal, [0, yr, GABLE], [0, yr, LADY[3][1] - 0.42 + 6.02], 0.075, lod); }
  // valleys and upstands: strips of lead where two pieces meet
  const lie = (A, B, wa, wb, f) => { const dx = B[0] - A[0], dz = B[2] - A[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, n = Math.max(1, lod ? 2 : Math.ceil(l / 0.8)); for (let i = 0; i < n; i++) { const p = [A, B].map((_, k) => { const t = (i + k) / n; return [A[0] + dx * t, A[1] + (B[1] - A[1]) * t, A[2] + dz * t]; }); for (const s of [-1, 1]) { const w = s > 0 ? wb : wa, q = p.map(([u, y, v]) => { const U = u + nx * w * s, V = v + nz * w * s; return [U, Math.max(f(U, V), y - 0.4) + 0.018, V]; }), c = p.map(([u, y, v]) => [u, y + 0.012, v]), Q = s < 0 ? [c[0], c[1], q[1], q[0]] : [c[1], c[0], q[0], q[1]]; K.metal.quad(...Q, LEAD); } } };
  for (const [vc, k] of [[-2.55, 0], [-9.15, 1]]) for (const s of [-1, 1]) { // chapel roof against the great roof: from the end of its ridge down to the eaves
    const top = LOW + KC * (3.45 + OUT), A = [(25.1 - top) / 1.19, top, vc], u = 10.7, y = MAIN(u), B = [u, y, vc + s * (3.45 + OUT - (y - LOW) / KC)]; lie(...(s > 0 ? [A, B] : [B, A]), 0.16, 0.16, (a, b) => Math.max(MAIN(a), height(ROOFS[k], a, b))); }
  { const y = LOW + KC * (OUT + 0.15), vm = -5.85; lie([10.25, y, vm], [13.05, y - 0.1, vm], 0.2, 0.2, (a, b) => Math.max(height(ROOFS[0], a, b), height(ROOFS[1], a, b))); } // between the two chapels
  { const f = (u, v) => [height(ROOFS[1], u, v), height(ROOFS[2], u, v)], P = []; for (let i = 0; i <= 12; i++) { const u = 11.95 + 1.2 * i / 12; let v = GABLE; for (let k = 0; k < 60; k++) { const [a, b] = f(u, v); if (a > b || b < 0) v -= 0.01; } P.push([u, Math.max(...f(u, v)), v]); } lie(P[0], P[12], 0.16, 0.16, (a, b) => Math.max(...f(a, b))); }
  { const P = (v) => [5.6, Math.min(HIGH + 0.6, LOW + KA * (v + 17.2 + OUT)), v]; // the ambulatory's lean-to against the Lady Chapel: stepped lead let into the brick
    if (!lod) for (let v = -17.2, i = 0; v < -14.8; v += 0.3, i++) { const [, a] = P(v), b = a + 0.3 * KA; K.metal.quad([5.625, a - 0.02, v + 0.3], [5.625, a - 0.02, v], [5.625, b + 0.13, v], [5.625, b + 0.13, v + 0.3], LEAD); } }
  if (!lod) for (let u = 5.7; u < 10.2; u += 0.45) { const f = (x) => Math.max(height(ROOFS[2], x, GABLE - 0.02), height(ROOFS[3], x, GABLE - 0.02)); K.metal.quad([u + 0.45, f(u + 0.45) - 0.02, GABLE - 0.02], [u, f(u) - 0.02, GABLE - 0.02], [u, f(u) + 0.16, GABLE - 0.02], [u + 0.45, f(u) + 0.16, GABLE - 0.02], LEAD); }
}

// ---- walls
const hole = (w, x, n, e = 0) => lancet(x, w.hw + e, w.y0 - e, w.ys, w.rise + e * 1.5, n);
function window(K, w, x, lod) { // wall frame, face at z = 0
  const n = lod > 1 ? 3 : lod ? 5 : 14, h = hole(w, x, n), { hw, y0, ys, rise } = w, top = ys + rise, S = K.stone, D = w.two ? 0.40 : 0.27, q = -D;
  S.sweep(h, lod ? [[-0.05, q], [0, 0]] : [[-0.09, q - 0.02], [-0.09, q + 0.05], [-0.06, q + 0.075], [-0.06, -0.10], [-0.035, -0.075], [-0.015, -0.085], [0.0, -0.05], [0.0, 0.0]], o(REVEAL), { L: lod ? 0 : 0.42 });
  { const s = new THREE.ShapeGeometry(new THREE.Shape(h.map((p) => new THREE.Vector2(...p))), 4).toNonIndexed().attributes.position.array; for (let i = 0; i < s.length; i += 3) K.pane.vert([s[i], s[i + 1], q + 0.004], [0, 0, 1], W1.c, [s[i] - x, s[i + 1] - y0], [w.two ? 2 : 1, hw, ys - y0, rise]); }
  // tracery, as in the nave: cusped lights; two of them under a circle in the wide window
  const pl = (outer, holes, z, d, b) => plate(S, outer, holes, z, d, o(BUFF), b);
  if (lod > 1) return;
  if (w.two) { const m = 0.055, lw = (hw - m) / 2 - 0.02, cx = m + lw + 0.005, yl = ys - 0.15, light = (s) => { const L = lancet(x + s * cx, lw, y0 + 0.05, yl, lw * 1.5, lod ? 3 : 7); return lod ? L : [[x + s * cx + lw, y0 + 0.05], ...lobed(L.slice(1, -1), 3, 0.075, 6), [x + s * cx - lw, y0 + 0.05]]; }, R = 0.50, yc = ys + rise * 0.42;
    pl(lancet(x, hw - 0.005, y0, ys, rise - 0.01, n), [light(-1), light(1), lod ? Array.from({ length: 8 }, (_, i) => [x + Math.cos(-i * 0.785) * R * 0.8, yc + Math.sin(-i * 0.785) * R * 0.8]) : foil(x, yc, R, 4, 6)], q + 0.02, 0.12, lod ? 0 : 0.03); }
  else if (!lod) { const lw = hw - 0.075, L = lancet(x, lw, y0 + 0.04, ys, rise * lw / hw, 9); pl(lancet(x, hw - 0.005, y0, ys, rise - 0.01, n), [[[x + lw, y0 + 0.04], ...lobed(L.slice(1, -1), 3, 0.10, 7), [x - lw, y0 + 0.04]]], q + 0.02, 0.10, 0.025); }
  if (!lod) for (let y = y0 + 0.78; y < ys + 0.1; y += 0.78) K.metal.box(x - hw + 0.03, x + hw - 0.03, y - 0.012, y + 0.012, q + 0.012, q + 0.035, IRON);
  // stone hood on label stops, keystone, and the sill that is part of the string course
  const e = 0.21, hd = lancet(x, hw + e, ys - 0.02, ys, rise + e * 1.45, n); S.sweep(hd, lod ? [[-0.03, 0], [0, 0.07], [0.13, 0.07], [0.15, 0]] : [[-0.02, -0.02], [-0.015, 0.03], [0.02, 0.05], [0.035, 0.085], [0.075, 0.095], [0.12, 0.085], [0.15, 0.03], [0.155, -0.02]], o(BUFF), { caps: true, L: lod ? 0 : 0.5 });
  for (const s of [-1, 1]) S.box(x + s * (hw + e + 0.075) - 0.13, x + s * (hw + e + 0.075) + 0.13, ys - 0.24, ys - 0.02, -0.03, 0.12, o(COPE), lod ? 0 : 0.02);
  { const yk = top + e * 1.45; plate(S, [[x - 0.085, yk - 0.10], [x + 0.085, yk - 0.10], [x + 0.15, yk + 0.26], [x - 0.15, yk + 0.26]], [], -0.03, 0.15, o(COPE), lod ? 0 : 0.012); }
  S.sweep([[x + hw + 0.16, y0 - 0.13], [x - hw - 0.16, y0 - 0.13]], [[-0.09, -0.01], [-0.075, 0.12], [0.0, 0.15], [0.03, 0.135], [0.145, q - 0.01]], o(COPE), { caps: true });
  if (!lod) { const A = lancet(x, hw, ys, ys, rise, n), B = lancet(x, hw + e + 0.01, ys, ys, rise + e * 1.45, n); let t = 0; for (let i = 0; i + 1 < A.length; i++) { const l = len(A[i], A[i + 1]) * 1.15, P = [A[i], B[i], B[i + 1], A[i + 1]].map(([a, b]) => [a, b, 0.006]); bq(K.brick, ...P, [[0, t], [0.215, t], [0.215, t + l], [0, t + l]]); t += l; } } // bricks on edge round the arch
}
// brick corbel table: stepped brackets carrying small pointed arches, a band of brick on top
function corbels(K, a, b, E, lod, show = null) { // wall from a to b, eaves at E: band under E - 0.1
  const l = len(a, b), n = lod > 1 ? Math.max(1, Math.round(l / 2)) : Math.max(1, Math.round((l - 0.1) / 0.56)), p = l / n, g = new Geo(), t = 0.13, y1 = E - 0.09, y0 = y1 - 0.40, m = frame(a, b), at = (x) => new THREE.Vector3(x, 0, 0.1).applyMatrix4(m), ok = (x) => { if (!show) return true; const q = at(x); return show(q.x, q.z); };
  for (let i = 0; i < n; i++) { const x0 = i * p, x1 = x0 + p, xm = (x0 + x1) / 2, h = 0.075; if (!ok(xm)) continue;
    if (lod) { bq(g, [x0, y0 + 0.16, t], [x1, y0 + 0.16, t], [x1, y1, t], [x0, y1, t], rect(x0, x1, y0 + 0.16, y1)); bq(g, [x0, y0 + 0.16, 0], [x1, y0 + 0.16, 0], [x1, y0 + 0.16, t], [x0, y0 + 0.16, t], rect(x0, x1, 0, t)); continue; }
    const A = lancet(xm, p / 2 - h, y0, y0 + 0.03, 0.27, 5); brickFace(g, [[x0, y0], ...A.slice().reverse(), [x1, y0], [x1, y1], [x0, y1]], [], t, 0); // arched face, then its soffit
    for (let k = 0; k + 1 < A.length; k++) { const [c, d] = [A[k], A[k + 1]]; bq(g, [c[0], c[1], t], [d[0], d[1], t], [d[0], d[1], 0], [c[0], c[1], 0], [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]]); }
    for (const [q0, q1, s] of [[-0.10, 0, 0.085], [-0.20, -0.10, 0.045]]) for (const e of [0, 1]) { const u0 = e ? x1 - h : x0, u1 = e ? x1 : x0 + h, r = (A2, B, C, D) => bq(g, A2, B, C, D, [[u0, y0 + q0], [u1, y0 + q0], [u1, y0 + q1], [u0, y0 + q1]]); r([u0, y0 + q0, s], [u1, y0 + q0, s], [u1, y0 + q1, s], [u0, y0 + q1, s]); r([u0, y0 + q0, 0], [u1, y0 + q0, 0], [u1, y0 + q0, s], [u0, y0 + q0, s]); if (e) r([u0, y0 + q0, 0], [u0, y0 + q0, s], [u0, y0 + q1, s], [u0, y0 + q1, 0]); else r([u1, y0 + q0, s], [u1, y0 + q0, 0], [u1, y0 + q1, 0], [u1, y0 + q1, s]); }
    for (const e of [0, 1]) { const u0 = e ? x1 - h : x0, u1 = e ? x1 : x0 + h; bq(g, [u0, y0, 0], [u1, y0, 0], [u1, y0, t], [u0, y0, t], rect(u0, u1, 0, t)); } }
  if (!lod) for (const [x, q] of [[0, -1], [l, 1]]) { if (!ok(x ? l - 0.2 : 0.2)) continue; const Q = [[x, y0 - 0.2, t], [x, y0 - 0.2, 0], [x, y1, 0], [x, y1, t]]; bq(g, ...(q > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]]), rect(0, t, y0 - 0.2, y1)); } // ends
  K.brick.merge(g, m);
}
const CROWN = [[0.13, -0.09], [0.15, -0.09], [0.15, 0.0], [0.19, 0.03], [0.23, 0.10], [0.27, 0.13], [0.27, 0.19], [0.0, 0.21]], GUT = (r) => [[r - 0.02, -0.12], [r + 0.05, -0.125], [r + 0.115, -0.08], [r + 0.14, 0.0], [r + 0.145, 0.045], [r + 0.125, 0.05], [r + 0.115, 0.0], [r + 0.02, -0.07]];
// buttress on a corner or a wall: stages [reach, top], each under a sloping stone; the last one under a gablet
function buttress(K, x, z, dir, w, st, lod, y0 = -0.8) {
  const g = new Geo(), S = new Geo(), h = w / 2, back = -0.34; let y = y0;
  st.forEach(([r, top], i) => { const nx = st[i + 1]?.[0] ?? 0.0, last = i === st.length - 1, s = last ? Math.min(0.75, r * 1.5) : (r - nx) * 1.35;
    bq(g, [-h, y, r], [h, y, r], [h, top, r], [-h, top, r], rect(-h, h, y, top)); for (const q of [-1, 1]) for (const Q of [[[r, y], [nx, y], [nx, top + s], [r, top]], [[nx, y], [back, y], [back, top + s], [nx, top + s]]]) bq(g, ...(q > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]]).map(([a, b]) => [q * h, b, a]), (q > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]]).map(([a, b]) => [-q * a, b]));
    for (const q of [-1, 1]) { const x = q * (h - 0.09), A = q > 0 ? r - 0.1 : back, B = q > 0 ? back : r - 0.1; bq(g, [x, y, A], [x, y, B], [x, top, B], [x, top, A], rect(0, 1, y, top)); } // second skin inside, for the same reason as in the walls
    // weathering: thick slab with a drip, sides flush
    const e = 0.05, t = 0.10, P = [[r + e, top - 0.03], [r + e, top + 0.06], [nx - 0.02, top + s + t + 0.02], [nx - 0.02, top + s - 0.05]], c = o(COPE); const X = h + 0.035; for (let k = 0; k < 3; k++) { const [a, b] = [P[k], P[k + 1]]; if (k === 2) break; S.quad([-X, a[1], a[0]], [X, a[1], a[0]], [X, b[1], b[0]], [-X, b[1], b[0]], c); } S.quad([-X, P[0][1], 0], [X, P[0][1], 0], [X, P[0][1], P[0][0]], [-X, P[0][1], P[0][0]], o(mulc(COPE, 0.7)));
    for (const q of [-1, 1]) { const Q = P.map(([a, b]) => [q * X, b, a]); S.quad(...(q > 0 ? [Q[0], Q[3], Q[2], Q[1]] : [Q[3], Q[0], Q[1], Q[2]]), c); } y = top; });
  { const r = st[0][0], b = 0.075; S.box(-h - b, h + b, y0, 0.86, back, r + b, { ...o(mulc(PLINTH, 1.1)), e: [0.7, 0.9, 0, 0] }, lod ? 0 : 0.03, 'b'); const q = [[r + b, 0.86], [r, 0.97]]; S.quad([-h - b, 0.86, r + b], [h + b, 0.86, r + b], [h, 0.97, r], [-h, 0.97, r], o(COPE)); void q; for (const s of [-1, 1]) S.quad(...(s > 0 ? [[h + b, 0.86, r + b], [h + b, 0.86, 0], [h, 0.97, 0], [h, 0.97, r]] : [[-h - b, 0.86, 0], [-h - b, 0.86, r + b], [-h, 0.97, r], [-h, 0.97, 0]]), o(COPE)); }
  const m = T(x, 0, z, Math.atan2(dir[0], dir[1])); K.brick.merge(g, m); K.stone.merge(S, m);
}
const unit = ([a, b]) => { const l = Math.hypot(a, b); return [a / l, b / l]; };
export const BUTT = [ // on the plan: [u, v, direction, width, stages]
  ...[[12.68, 0.9, RING, 2], [14.9, -0.86, RING, 3], [14.9, -4.24, RING, 4], [14.9, -7.46, RING, 6], [14.9, -10.84, RING, 7]].map(([u, v, P, i]) => [u, v, unit(miter(P, i)), 0.56, [[0.50, 3.0], [0.30, 6.0]]]),
  ...[[12.85, -15.1, 9], [10.5, -17.2, 10]].map(([u, v, i]) => [u, v, unit(miter(RING, i)), 0.72, [[0.78, 3.0], [0.48, 6.4]]]),
  [5.6, -22.4, [1, 0], 0.92, [[1.12, 3.0], [0.78, 7.0], [0.44, 10.2]]], ...[1, 2].map((i) => [...LADY[i], unit(miter(LADY, i)), 0.76, [[1.12, 3.0], [0.78, 7.0], [0.44, 10.2]]]),
];
function pipe(K, u, v, d, y1, lod) { const P = [u + d[0] * 0.13, v + d[1] * 0.13]; K.metal.tube([[P[0], -0.4, P[1]], [P[0], y1 - 0.45, P[1]], [P[0] + d[0] * 0.02, y1 - 0.25, P[1] + d[1] * 0.02]], 0.05, LEAD, lod ? 4 : 8); const m = T(P[0], 0, P[1], Math.atan2(d[0], d[1])), g = new Geo(); g.box(-0.15, 0.15, y1 - 0.32, y1 - 0.06, -0.12, 0.13, LEAD, 0.02); if (!lod) for (let y = 1.6; y < y1 - 1; y += 1.9) g.box(-0.09, 0.09, y, y + 0.05, -0.12, 0.062, LEAD, 0.005); K.metal.merge(g, m); }

function walls(K, lod) {
  const SKIN = 0.34; let s = 0; // panels run on behind a re-entrant corner, or the low sun finds its way through there in the shadow map
  const face = (key, a, b, y0, y1, ext) => { const W = (WINDOWS[key] || []).map(([x, w]) => [x ?? len(a, b) / 2, w]), l = len(a, b), g = { brick: new Geo(), stone: new Geo(), metal: new Geo(), pane: new Geo() }, m = frame(a, b);
    const east = W.some(([, w]) => w.east), put = (to, list) => { brickFace(g.brick, [[-ext[0], y0], [l + ext[1], y0], [l + ext[1], y1], [-ext[0], y1]], list.map(([x, w]) => hole(w, x, lod > 1 ? 3 : lod ? 5 : 14)), 0, s); for (const [x, w] of list) window(g, w, x, lod); for (const k in g) { to[k].merge(g[k], m); g[k] = new Geo(); } };
    for (const [x0, x1] of [[ext[0] ? -ext[0] : 0.17, 0.62], [l - 0.62, l + (ext[1] || -0.17)]]) if (l > 1.2) brickFace(g.brick, rect(x0, x1, y0, y1 - 0.12), [], -0.16, 0); // never seen: stops low sun that comes through the hollow building from striking the inner corners
    if (l > 1.2) brickFace(g.brick, rect(0.17, l - 0.17, y0, 2.9), [], -0.10, 0);
    if (key === 'L0') brickFace(g.brick, rect(4.2, 6.2, y0, y1 - 0.12), [], -0.16, 0);
    if (east) { put(K.east, W); put(K.west, []); } else put(K, W); s += l; };
  for (let i = 0; i + 1 < RING.length; i++) { const c = (j) => [1, 5, 8].includes(j) || j === 11; face(i, RING[i], RING[i + 1], -0.8, i ? LOW + 0.42 : AISLE + 0.45, [i && c(i) ? SKIN : 0, c(i + 1) ? SKIN : 0]); }
  s = 0; for (let i = 0; i < 3; i++) face('L' + i, LADY[i], LADY[i + 1], -0.8, HIGH + 0.49, [i ? 0 : SKIN, 0]);
  // the aisle wall above the chapels, between their roofs, and the Lady Chapel's above the lean-to
  const strip = (a, b, f, y1) => { const m = frame(a, b), l = len(a, b), g = new Geo(), n = 40, P = []; for (let i = 0; i <= n; i++) { const q = new THREE.Vector3(l * i / n, 0, 0.02).applyMatrix4(m); P.push([l * i / n, Math.min(y1, f(q.x, q.z) - 0.2)]); } brickFace(g, [...P, [l, y1], [0, y1]], [], 0, 0); K.brick.merge(g, m); };
  const chapelsAt = (u, v) => Math.max(LOW + 0.1, height(ROOFS[0], u, v), height(ROOFS[1], u, v)); strip([10.25, 0.95], [10.25, GABLE], chapelsAt, AISLE + 0.45); strip([5.6, GABLE], [5.6, -17.2], (u, v) => Math.max(LOW, height(ROOFS[2], u + 0.05, v)), HIGH + 0.4);
  // plinth of coursed stone, string course under the sills
  const low = [...RING, ...LADY.slice(1)], ST = { ...o(mulc(PLINTH, 1.1)), e: [0, 0, 0, 0] };
  course(K.stone, low, [[0.07, -0.8], [0.07, 0.80], [0.055, 0.86], [0.0, 0.93]], ST, { L: 0.8 }); if (!lod) for (let i = 0; i + 1 < low.length; i++) { rock(K.stone, low[i], low[i + 1], i * 17, { rows: [-0.3, 0.16, 0.42], off: 0.07, step: 0.17 }); rock(K.stone, low[i], low[i + 1], i * 17 + 9, { rows: [0.43, 0.62, 0.80], top: [0.93, 0.07], off: 0.07, step: 0.17 }); } // rock-faced like the photographed foot of the aisles
  course(K.stone, low, lod ? [[0, 3.02], [0.07, 3.05], [0.07, 3.12], [0, 3.19]] : [[0.0, 3.00], [0.035, 3.01], [0.055, 3.045], [0.085, 3.06], [0.085, 3.115], [0.0, 3.19]], o(COPE), { L: 0.9 });
  // eaves
  for (let i = 0; i + 1 < RING.length; i++) corbels(K, RING[i], RING[i + 1], i ? LOW : AISLE, lod, i ? null : (u, v) => v < 5.5); corbels(K, [10.25, 0.9], [10.25, GABLE], AISLE, lod, (u, v) => chapelsAt(u, v) < AISLE - 0.75);
  corbels(K, [5.6, GABLE], LADY[1], HIGH, lod, (u, v) => height(ROOFS[2], u, v) < HIGH - 0.75); for (const i of [1, 2]) corbels(K, LADY[i], LADY[i + 1], HIGH, lod);
  const eave = (P, E, r) => { course(K.stone, P, CROWN, o(BUFF), { y: E - 0.03 }); course(K.metal, P, lod ? [[r, -0.1], [r + 0.13, -0.05], [r + 0.13, 0.05], [r + 0.02, -0.03]] : GUT(r), LEAD, { y: E }); };
  eave(RING.slice(1), LOW, OUT); eave([[10.25, 5.6], [10.25, GABLE]], AISLE, 0.45); eave([[5.6, GABLE], ...LADY.slice(1)], HIGH, 0.42);
  for (const [u, v, d, w, st] of BUTT) buttress(K, u, v, d, w, st, lod);
  pipe(K, 12.9, -5.85, [1, 0], LOW, lod); pipe(K, 10.25, 1.35, [1, 0], LOW + 0.2, lod); pipe(K, 5.6, -17.9, [1, 0], HIGH, lod); pipe(K, 12.85, -12.95, [1, 0], LOW, lod);
}
// the gable at the end of the great roof (halves meet at u = 0), its coping, raking corbels and the little parapet between two roofs
function gable(K, lod) {
  const v = GABLE, G = new Geo(), f = (u) => Math.max(LOW, height(ROOFS[2], u, v - 0.03), height(ROOFS[3], u, v - 0.03)) - 0.2, top = (u) => MAIN(u) + RISE, m = frame([12.4, v], [0, v]), X = (u) => 12.4 - u;
  const lowP = []; for (let i = 0; i <= 60; i++) { const u = 12.4 * i / 60; lowP.push([X(u), Math.max(f(u), u > 10.25 ? 11.2 : 0)]); } const cap = (u) => height(ROOFS[2], u, v - 0.03) + 0.30;
  brickFace(G, [...lowP.reverse().map(([x, y]) => [x, y]), [X(0), top(0)], [X(10.9), top(10.9)], [X(10.9), cap(10.9)], [X(12.4), cap(12.4)]], [], 0, 0); // north face
  if (!lod) { const n = 17; for (let i = 1; i < n; i++) { const u = 10.6 * i / n, y = top(u) - 0.62; if (y < f(u) + 0.3) continue; const b = new Geo(), q = 0.10; const z = 0.12; bq(b, [-q, -0.15, z], [q, -0.15, z], [q, 0.42 - 0.12, z], [-q, 0.42 + 0.12, z], rect(0, 0.2, 0, 0.5)); bq(b, [-q, -0.15, 0], [q, -0.15, 0], [q, -0.15, z], [-q, -0.15, z], rect(0, 0.2, 0, 0.1)); for (const e of [-1, 1]) bq(b, ...(e > 0 ? [[q, -0.15, z], [q, -0.15, 0], [q, 0.3, 0], [q, 0.3, z]] : [[-q, -0.15, 0], [-q, -0.15, z], [-q, 0.54, z], [-q, 0.54, 0]]), rect(0, 0.12, 0, 0.45)); G.merge(b, T(X(u), y, 0)); } }
  K.brick.merge(G, m);
  { const g = new Geo(), z0 = -0.62; bq(g, [X(0), MAIN(0) - 0.3, z0], [X(10.9), MAIN(10.9) - 0.3, z0], [X(10.9), top(10.9), z0], [X(0), top(0), z0], [[0, 0], [16, 0], [16, 0.7], [0, 0.7]]); K.brick.merge(g, m); } // its back stands a little above the slates
  // coping and kneeler: section across the wall, carried up the slope
  const rake = (u0, y0, u1, y1, z0, z1, h) => { const c = o(COPE), g = new Geo(), dx = X(u1) - X(u0), dy = y1 - y0, l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l, sec = [[z1, 0], [z1 + 0.09, 0.02], [z1 + 0.09, h * 0.55], [(z0 + z1) / 2, h], [z0 - 0.09, h * 0.55], [z0 - 0.09, 0.02], [z0, 0]], P = (k, [z, t]) => [(k ? X(u1) : X(u0)) + nx * t, (k ? y1 : y0) + ny * t, z]; for (let j = 0; j + 1 < sec.length; j++) g.quad(P(0, sec[j]), P(1, sec[j]), P(1, sec[j + 1]), P(0, sec[j + 1]), { ...c, e: [[0, 0.9, 0, 0], [l / 0.9, 0.9, 0, 0], [l / 0.9, 0.9, 0, 0], [0, 0.9, 0, 0]] }); const e = sec.map((s) => P(0, s)); for (let j = 1; j + 1 < e.length; j++) g.quad(e[0], e[j], e[j + 1], e[j + 1], c); K.stone.merge(g, m); };
  rake(10.95, top(10.95), 0, top(0), -0.62, 0, 0.20); rake(12.45, cap(12.45), 10.9, cap(10.9), -0.30, 0, 0.16);
  { const g = new Geo(); bq(g, [X(12.4), 10.9, -0.30], [X(12.4), 10.9, 0], [X(12.4), cap(12.4), 0], [X(12.4), cap(12.4), -0.30], rect(0, 0.3, 0, 1)); bq(g, [X(10.25), 10.9, -0.30], [X(12.4), 10.9, -0.30], [X(12.4), cap(12.4), -0.30], [X(10.25), cap(10.25), -0.30], [[0, 0], [2.15, 0], [2.15, 1.3], [0, 3.6]]); bq(g, [X(10.9), 11.5, -0.62], [X(10.9), 11.5, 0], [X(10.9), top(10.9), 0], [X(10.9), top(10.9), -0.62], rect(0, 0.62, 0, 1.4)); K.brick.merge(g, m); const S = new Geo(); S.box(X(11.12), X(10.5), top(10.9) - 0.40, top(10.9) + 0.52, -0.70, 0.08, o(BUFF), lod ? 0 : 0.03); K.stone.merge(S, m); }
}
// built once, across the middle: cross on the gable, bay behind the altar
function middle(K, lod) {
  const S = K.stone, v = GABLE + 0.31, y = MAIN(0) + RISE, c = o(BUFF); S.box(-0.27, 0.27, y - 0.25, y + 0.42, v - 0.31, v + 0.31, o(COPE), 0.04); S.quad([-0.27, y + 0.42, v + 0.27], [0.27, y + 0.42, v + 0.27], [0.1, y + 0.62, v + 0.1], [-0.1, y + 0.62, v + 0.1], c); S.quad([0.27, y + 0.42, v - 0.31], [-0.27, y + 0.42, v - 0.31], [-0.1, y + 0.62, v - 0.1], [0.1, y + 0.62, v - 0.1], c); for (const s of [-1, 1]) { const q = [[s * 0.27, y + 0.42, v + 0.31], [s * 0.27, y + 0.42, v - 0.31], [s * 0.1, y + 0.62, v - 0.1], [s * 0.1, y + 0.62, v + 0.1]]; S.quad(...(s > 0 ? q : [q[1], q[0], q[3], q[2]]), c); }
  { const t = 0.085, h = 1.32, a = 0.42, yc = y + 0.62 + 0.86, P = [[-t, y + 0.55], [t, y + 0.55], [t, yc - t], [a, yc - t * 1.5], [a, yc + t * 1.5], [t, yc + t], [t * 1.5, y + 0.55 + h], [-t * 1.5, y + 0.55 + h], [-t, yc + t], [-a, yc + t * 1.5], [-a, yc - t * 1.5], [-t, yc - t]]; plate(S, P, [], v - 0.08, 0.16, c, lod ? 0 : 0.025); slab(S, P, [], v - 0.08, BUFF, 0, 0, true); }
  // the bay: three brick sides, lean-to roof in slate, eaves like the rest on a smaller scale
  const { hw, v: z, y: E } = BAY, w0 = LADY[3][1], P = [[hw, w0 + 0.2], [hw, z], [-hw, z], [-hw, w0 + 0.2]], k = 1.05, yr = E + k * (w0 - z + 0.28); let s = 0;
  for (let i = 0; i < 3; i++) { const g = new Geo(), l = len(P[i], P[i + 1]), side = i !== 1; brickFace(g, side ? [[0, -0.8], [l, -0.8], [l, i ? yr + 0.2 : E + 0.2], [0, i ? E + 0.2 : yr + 0.2]].map(([x, h]) => [x, h]) : [[0, -0.8], [l, -0.8], [l, E + 0.25], [0, E + 0.25]], [], 0, s); s += l; K.brick.merge(g, frame(P[i], P[i + 1])); }
  course(S, P, [[0.07, -0.8], [0.07, 0.80], [0.055, 0.86], [0.0, 0.93]], o(mulc(PLINTH, 1.1)), { L: 0.8 }); course(S, P, [[0.0, 3.00], [0.035, 3.01], [0.055, 3.045], [0.085, 3.06], [0.085, 3.115], [0.0, 3.19]], o(COPE), { L: 0.9 });
  corbels(K, P[1], P[2], E, lod); course(S, [P[1], P[2]], CROWN, o(BUFF), { y: E - 0.03 }); course(K.metal, [[hw + 0.2, z], [-hw - 0.2, z]], lod ? [[0.28, -0.1], [0.4, -0.05], [0.4, 0.05], [0.3, -0.03]] : GUT(0.28), LEAD, { y: E });
  { const X = hw + 0.14, a = [X, E, z - 0.28], b = [-X, E, z - 0.28], c2 = [-X, yr, w0 - 0.0], d = [X, yr, w0], l = Math.hypot(1, k), n = [0, 1 / l, -k / l]; for (const q of [a, b, c2, a, c2, d]) K.slate.vert(q, n, W1.c, [q[0] * 0.222, q[2] * 0.222], [0, 0, 0, 0]); K.metal.quad([X, yr - 0.01, w0 - 0.02], [-X, yr - 0.01, w0 - 0.02], [-X, yr + 0.17, w0 - 0.02], [X, yr + 0.17, w0 - 0.02], LEAD);
    for (const e of [-1, 1]) { const A = [e * X, E - 0.10, z - 0.28], B = [e * X, yr - 0.10, w0], C = [e * X, yr + 0.02, w0], D = [e * X, E + 0.02, z - 0.28]; S.quad(...(e > 0 ? [B, A, D, C] : [A, B, C, D]), o(COPE)); } }
}

export function apse(lod = 0) {
  const mk = () => ({ brick: new Geo(), stone: new Geo(), metal: new Geo(), slate: new Geo(), pane: new Geo() }), H = { ...mk(), east: mk(), west: mk() }, C = mk(); walls(H, lod); gable(H, lod); roofs(H, lod); middle(C, lod);
  const out = {}, mir = new THREE.Matrix4().makeScale(-1, 1, 1); for (const k in C) { const q = (out[k] = new Geo()); q.merge(H[k], T(0, 0, 0)); q.merge(H.east[k], T(0, 0, 0)); q.merge(C[k], T(0, 0, 0)); flipInto(q, H[k], mir, true); flipInto(q, H.west[k], mir, true); } return out;
}
