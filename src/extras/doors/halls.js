// Corrections to the baked halls of God Quad, applied as each level of detail arrives (godquad.js), so a hall that was let go and comes back is corrected again.
// EDIT[hall](mesh, packed vertices, indices, level) -> indices that stay (colours may change in place); ADD[hall](level) yields [material, geometry] in campus space, or nothing where the caller may take a break.
// Main Building: painted pointed hoods with one clean mitre in place of the baked ones (assets/godquad/hoods.json: place, facing and arch of every window, buried ones left out),
//   no dark bands between them, window casings in the tan of the sashes instead of black, worn treads on the iron side stairs. LaFortune: the notch in two corner pilasters filled.
import * as THREE from 'three';
import { MASS_EDIT, MASS_ADD } from './masses.js';
import { mainRoof, gutter, roofs, dormers, mainFront, furnish, shiftY, toHero, HOODS } from '../../signature/mainroof.js';
import { cutDoor } from '../mainhall/cut.js';
import { cutBake, restOf } from './bakecut.js';
import { NORTH_EDIT, NORTH_ADD } from '../../signature/north.js';
import { gqAdd, gqOut } from '../../signature/gqnear.js';

const MAROON = [0.050, 0.041, 0.036], CASING = [0.33, 0.255, 0.19], IRON = [0.034, 0.033, 0.032], TREAD = [0.190, 0.184, 0.175], CAST = [0.075, 0.073, 0.070], enc = (c) => c.map((x) => Math.round(Math.sqrt(x / 4) * 255));
const near3 = (v, o, r, g, b) => Math.abs(v[o] - r) < 3 && Math.abs(v[o + 1] - g) < 3 && Math.abs(v[o + 2] - b) < 3;
const place = (m, v) => { const s = new Uint16Array(v.buffer, v.byteOffset), k = m.s / 65535; return (i) => [m.lo[0] + s[i * 10] * k, m.lo[1] + s[i * 10 + 1] * k, -(m.lo[2] + s[i * 10 + 2] * k)]; }; // plan x, height, plan y

// --- black paint reflects about 3 %; the bake has 0.5 %, which turns every rail and stair in the shade into a hole
export function ironOut(m, v) { if (m.c !== 'plain') return; const c = enc(IRON); for (let o = 16; o < v.length; o += 20) if (v[o] < 14 && v[o + 1] < 14 && v[o + 2] < 14) v.set(c, o); }

const ODD = [[-10.6, -5.9, 7.0, 10.8, -12.6, -11.3], [43.6, 47.6, 7.0, 10.8, -10.2, -9.1], [-10.7, -5.9, 16.9, 21.1, -11.6, -10.5], [17.2, 21.9, 16.9, 21.1, -32.1, -31.0], [43.2, 47.9, 16.9, 21.1, -9.3, -8.2], [10.5, 28.6, 9.0, 9.9, -36, -28]]; // what stays of the baked ones: the arched brackets of the side doors, the big twin windows, the porch
const inside = (b, p) => p[0] > b[0] && p[0] < b[1] && p[1] > b[2] && p[1] < b[3] && p[2] > b[4] && p[2] < b[5];
const band = (p) => (Math.abs(p[1] - 7.6) < 0.25 || Math.abs(p[1] - 12.5) < 0.25 || Math.abs(p[1] - 17.2) < 0.25) && p[0] > 3 && p[0] < 36 && Math.abs(p[2] + 28.6) < 1.1;
const STAIR = [[-10.4, -6.0, -17.8, -9.6], [43.6, 47.8, -16.2, -8.9]]; // the iron flights to the side doors
const floor = (h) => (h > 1.9 && h < 4.0) || (h > 5.3 && h < 9.4) || (h > 10.9 && h < 14.4) || (h > 15.7 && h < 19.0);
function mainBuilding(m, v, ix, l) {
  if (m.c !== 'plain') return ix; const at = place(m, v), out = new Uint32Array(ix.length), hood = (i) => near3(v, i * 20 + 16, 32, 22, 20), n8 = new Int8Array(v.buffer, v.byteOffset); let o = 0;
  for (let t = 0; t < ix.length; t += 3) {
    if (hood(ix[t])) { const P = [at(ix[t]), at(ix[t + 1]), at(ix[t + 2])]; if (P.every(band) || (l < 2 && !ODD.some((b) => P.every((p) => inside(b, p))))) continue; }
    out[o++] = ix[t]; out[o++] = ix[t + 1]; out[o++] = ix[t + 2];
  }
  const ma = enc(MAROON), ca = enc(CASING), tr = enc(TREAD), cs = enc(CAST);
  for (let i = 0; i < m.n; i++) {
    const q = i * 20 + 16; if (hood(i)) { v.set(ma, q); v[q + 3] = 128; continue; } if (v[q] > 13 || v[q + 1] > 13 || v[q + 2] > 13) continue; const p = at(i), st = STAIR.find((b) => p[0] > b[0] && p[0] < b[1] && p[2] > b[2] && p[2] < b[3]);
    if (st) { const up = p[1] < 4.7 && n8[i * 20 + 9] > 114; v.set(up ? tr : cs, q); v[q + 3] = up ? 165 : 135; }
    else if (floor(p[1]) && p[2] > -33 && !(p[2] < -30.9 && p[1] > 7.2 && p[1] < 9.3) && p[0] < 65.9) { v.set(ca, q); v[q + 3] = 150; }
  }
  return out.subarray(0, o);
}

// ---- geometry with the attributes of the baked meshes
// (positions and uv as floats, normal, colour and roughness in bytes), four corners a quad; written into growing buffers
class Mesh {
  constructor() { this.n = 0; this.f = new Float32Array(5 * 1024); this.b = new Uint8Array(8 * 1024); this.i = []; }
  at(p, n, u, c, r) {
    const k = this.n++; if (k * 5 >= this.f.length) { const f = new Float32Array(this.f.length * 2), b = new Uint8Array(this.b.length * 2); f.set(this.f); b.set(this.b); this.f = f; this.b = b; }
    this.f.set([p[0], p[1], p[2], u[0], u[1]], k * 5); const o = k * 8, B = this.b; for (let q = 0; q < 3; q++) { B[o + q] = Math.round(n[q] * 127) & 255; B[o + 4 + q] = Math.round(c[q] * 255); } B[o + 7] = Math.round(r * 255); return k;
  }
  tri(P, N, U, c, r) { for (let i = 0; i < 3; i++) this.i.push(this.at(P[i], N[i], U[i], c, r)); }
  quad(P, N, U, c, r, flip) { const k = this.n; for (let i = 0; i < 4; i++) this.at(P[i], N[i], U[i], c, r); if (flip) this.i.push(k, k + 2, k + 1, k, k + 3, k + 2); else this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  build() {
    const g = new THREE.BufferGeometry(), f = new THREE.InterleavedBuffer(this.f.slice(0, this.n * 5), 5), b = this.b.slice(0, this.n * 8), s8 = new THREE.InterleavedBuffer(new Int8Array(this.n * 4), 4), u8 = new THREE.InterleavedBuffer(new Uint8Array(this.n * 4), 4), A = (q, n, o, t) => new THREE.InterleavedBufferAttribute(q, n, o, t);
    const w = new Uint32Array(b.buffer), a = new Uint32Array(s8.array.buffer), c = new Uint32Array(u8.array.buffer); for (let i = 0; i < this.n; i++) { a[i] = w[i * 2]; c[i] = w[i * 2 + 1]; }
    g.setAttribute('position', A(f, 3, 0)); g.setAttribute('uv', A(f, 2, 3)); g.setAttribute('normal', A(s8, 3, 0, true)); g.setAttribute('color', A(u8, 3, 0, true)); g.setAttribute('aRough', A(u8, 1, 3, true)); g.setAttribute('aMetal', A(s8, 1, 3, true));
    g.setIndex(new THREE.BufferAttribute(this.n < 65536 ? new Uint16Array(this.i) : new Uint32Array(this.i), 1)); return g;
  }
}
const root = (c) => c.map((x) => Math.sqrt(x / 4));

// half of a two-centred arch from the springing to the point, or the straight leg below it: [x, y] at t = 0..1 (x > 0)
const arc = (w, ys, top) => { const h = top - ys, R = (w * w + h * h) / (2 * w), a = Math.asin(Math.min(1, h / R)); return (t) => [w - R + R * Math.cos(a * t), ys + R * Math.sin(a * t)]; };
// across the hood: share of the way from the opening to the outer edge, and how far it stands out. A bead on the opening, a sunk plate, a fillet, the big outer roll
const PROF = [[[0, -0.006], [0, 0.028], [0.07, 0.052], [0.19, 0.050], [0.25, 0.026], [0.58, 0.034], [0.63, 0.078], [0.72, 0.112], [0.84, 0.122], [0.95, 0.098], [1, 0.045], [1, -0.02]], [[0, -0.006], [0.03, 0.04], [0.58, 0.036], [0.78, 0.118], [1, 0.05], [1, -0.02]]];
function hood(M, row, lod, seed) {
  const [x, y, deg, w, b0, sp, ap, W, top] = row.map((q, i) => (i === 2 ? q / 10 : q / 100)), a = deg * Math.PI / 180, nx = Math.cos(a), ny = Math.sin(a), I = arc(w + 0.01, sp, ap + 0.015), O = arc(W, sp - 0.05, top), n = lod ? 4 : 7, pr = PROF[lod], shade = 0.86 + 0.28 * ((seed * 0.618) % 1), col = root(MAROON.map((q) => q * shade));
  const world = (s, h, z) => [x - ny * s + nx * z, h, -(y + nx * s + ny * z)], dir = (s, h, z) => [-ny * s + nx * z, h, -(nx * s + ny * z)];
  const S = []; for (let i = 0; i <= n; i++) { const t = i / n; S.push([I(t), O(t), 1]); } S.push([[w + 0.01, b0 + 0.16], [W, b0 + 0.16], 1]); // stations from the point down: arch, leg, foot
  const L = [...S.slice(0, n + 1).reverse(), S[n + 1]], mid = (w + W) / 2, hw = (W - w) / 2; for (const [c, h] of lod ? [[1, 0]] : [[1, 0.015], [0.94, 0], [0.02, -0.002]]) L.push([[mid - hw * c, b0 + h], [mid + hw * c, b0 + h], c < 0.5 ? 0.1 : 1]); // square feet, as photographed
  L[0][0][0] = L[0][1][0] = 0;
  for (const s of [-1, 1]) {
    const P = L.map(([i, o, k]) => pr.map(([f, z]) => [s * (i[0] + (o[0] - i[0]) * f), i[1] + (o[1] - i[1]) * f, z > 0 ? z * k : z])), m = P.length, sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]], cr = (p, q) => { const r = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], l = Math.hypot(...r) || 1; return r.map((k) => k / l); };
    const along = (i, j) => sub(P[Math.min(m - 1, i + 1)][j], P[Math.max(0, i - 1)][j]), N = (i, j) => cr(sub(P[i][j + 1], P[i][j]), along(i, j)).map((k) => -s * k); // smooth along the arch, crisp across it
    for (let i = 0; i + 1 < m; i++) for (let j = 0; j + 1 < pr.length; j++) {
      const q = [P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]], na = N(i, j), nb = N(i + 1, j), nn = [na, nb, nb, na].map((k) => dir(...k)), W4 = q.map((k) => world(...k)), uv = q.map((k) => [k[0], k[1]]);
      M.quad(W4, nn, uv, col, 0.6, s < 0);
    }
  }
  if (!lod) { // a small leaf carved in the spandrel
    const yc = (ap + top) / 2 - 0.05, tip = [0, yc, 0.075], ring = [[0, 0.115], [-0.035, 0.03], [-0.12, 0.035], [-0.05, -0.035], [0, -0.13], [0.05, -0.035], [0.12, 0.035], [0.035, 0.03]].map(([u, h]) => [u, yc + h, 0.03]);
    for (let i = 0; i < 8; i++) { const p = ring[i], q = ring[(i + 1) % 8], e = [q[0] - p[0], q[1] - p[1], 0], f = [tip[0] - p[0], tip[1] - p[1], tip[2] - p[2]]; let c = [e[1] * f[2], -e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...c) || 1; c = dir(...c.map((k) => k / l)); M.tri([p, q, tip].map((k) => world(...k)), [c, c, c], [p, q, tip].map((k) => [k[0], k[1]]), col, 0.5); }
  }
}

// --- LaFortune: the pilasters of these two corners stop short of each other; a brick post closes the gap. Frame of the hero model: a east, b south
const TH = 0.0412241, CS = Math.cos(TH), SN = Math.sin(TH), hero = (a, b) => [19.4 + a * CS + b * SN, -28.5 + a * SN - b * CS];
const POSTS = [[72.125, 72.44, 84.325, 84.64, 0.315, 14.328], [80.025, 80.34, 78.325, 78.64, 0.335, 14.338]];
function post(M, [a0, a1, b0, b1, y0, y1]) {
  const col = root([0.90, 0.88, 0.88]), e = 0.014, W = (a, b, y) => { const [x, py] = hero(a, b); return [x, y, -py]; }, D = (a, b) => { const x = a * CS + b * SN, y = a * SN - b * CS; return [x, 0, -y]; };
  const wall = (p, q, n) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), u0 = (p[0] + p[1]) / 2.1, N = D(...n), V = [[p, y0, 0], [q, y0, l], [q, y1, l], [p, y1, 0]]; for (const t of [[0, 1, 2], [0, 2, 3]]) M.tri(t.map((k) => W(...V[k][0], V[k][1])), [N, N, N], t.map((k) => [u0 + V[k][2] / 2.1, V[k][1] / 2.1]), col, 0.88); };
  const c = [[a0, b1], [a0, b0 + e], [a0 + e, b0], [a1, b0]]; wall(c[1], c[0], [-1, 0]); wall(c[2], c[1], [-Math.SQRT1_2, -Math.SQRT1_2]); wall(c[3], c[2], [0, -1]);
  for (const t of [[[a0, b0], [a0, b1], [a1, b1]], [[a0, b0], [a1, b1], [a1, b0]]]) M.tri(t.map((p) => W(...p, y1)), [[0, 1, 0], [0, 1, 0], [0, 1, 0]], t, col, 0.88);
}

// Main Building: panels inside the walls beside the inner corners of the side courts (a, b as above, from the front's middle; mirrored). At the very corner the shading wall is
// closer than the depth bias of the shadow map, and the sun drew a bright line up it.
const INNER = [[8.72, 23.55, 22.75], [17.3, 23.55, 22.75], [8.72, 14.65, 15.45], [34.9, 24.85, 24.05]];
function shade(M) {
  for (const s of [-1, 1]) for (const [a, b0, b1] of INNER) { const P = (b, y) => { const [x, py] = hero(s * a, -b); return [x, y, -py]; }, q = [P(b0, 2), P(b1, 2), P(b1, 18.3), P(b0, 18.3)], n = [0, 1, 0], c = [0.5, 0.5, 0.5];
    for (const t of [[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]]) M.tri(t.map((k) => q[k]), [n, n, n], [[0, 0], [0, 0], [0, 0]], c, 0.9); }
}

let rows = null;
export async function loadHallFixes(dir) { rows = rows || await fetch(dir + 'hoods.json').then((r) => (r.ok ? r.json() : null)).then((l) => l && [...l.filter((q) => q[4] < 2100).map((q) => q.map((z, i) => ([4, 5, 6, 8].includes(i) ? Math.round(shiftY(z / 100, ...toHero(q[0] / 100, q[1] / 100)) * 100) : z))), ...HOODS]).catch(() => null); }
export const EDIT = { MainBuilding1: (m, v, ix, l) => cutBake('MainBuilding1', m, v, cutDoor(m, v, mainRoof(m, v, rows ? mainBuilding(m, v, ix, l) : ix, l)), l), ...MASS_EDIT, ...NORTH_EDIT };
for (const h of ['Washington4', 'Crowley8', 'LaFortune6', 'Sorin3']) { const was = EDIT[h]; EDIT[h] = (m, v, ix, l) => gqOut(h, m, v, was(m, v, ix, l)); }
export const ADD = {
  *MainBuilding1(l) {
    yield* restOf('MainBuilding1', l, Mesh);
    const F = new Mesh(); gutter(F, (P) => THREE.ShapeUtils.triangulateShape(P.map((q) => new THREE.Vector2(...q)), [])); const R = new Mesh(), G = new Mesh(); roofs(R, F, l); const B = new Mesh(); dormers(B, R, F, G, l); yield ['brick', B.build()]; yield ['glass', furnish(G.build(), THREE)]; yield ['plain', F.build()]; yield ['slate', R.build()];
    if (l < 2) yield* mainFront(Mesh, l);
    if (!rows || l > 1) return; const C = {}; for (const [i, r] of rows.entries()) { const k = Math.round(r[0] / 2600) + (r[1] > -2000 ? 'n' : 's'); hood(C[k] = C[k] || new Mesh(), r, l, i + 1); yield; }
    for (const M of Object.values(C)) yield ['plain', M.build()]; const S = new Mesh(); shade(S); yield ['brick', S.build()];
  },
  *Washington4(l) { yield* MASS_ADD.Washington4(l, Mesh); yield* gqAdd('Washington4', l, Mesh); },
  *Crowley8(l) { yield* MASS_ADD.Crowley8(l, Mesh); yield* gqAdd('Crowley8', l, Mesh); },
  ...NORTH_ADD(Mesh),
  *Sorin3(l) { yield* NORTH_ADD(Mesh).Sorin3(l); yield* gqAdd('Sorin3', l, Mesh); },
  *LaFortune6(l) { yield* NORTH_ADD(Mesh).LaFortune6(l); yield* gqAdd('LaFortune6', l, Mesh); if (l > 2) return; const M = new Mesh(); for (const p of POSTS) post(M, p); yield ['brick', M.build()]; },
};
