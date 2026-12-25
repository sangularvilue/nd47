// Geometry kit for the Basilica interior: creased sweeps, pointed arches, vault cells, walls with openings, and two mesh builders
// (one uber-material for everything solid, one for glass).
import * as THREE from 'three';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
// surface kinds of the uber-material (see shade.js)
export const K = { plain: 0, wall: 1, sky: 3, tile: 5, wood: 6, metal: 7, marble: 8, paint: 9, stripe: 10, wax: 11, leaf: 12, mural: 13, diaper: 14, woodv: 15, band: 16, red: 17, mat: 18, ember: 19, golden: 20, frieze: 21, foliage: 22, stencil: 23, heaven: 24, chased: 25, woodz: 26, relic: 27, relicg: 28, enamel: 29, poly: 30, angel: 31, petal: 32, velvet: 33 };
const col = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const M = {
  stone: { k: K.plain, c: col('#d9d1c2'), r: 0.6 }, rib: { k: K.leaf, c: col('#cfc3b0'), r: 0.55 }, band: { k: K.band, c: col('#ddd2b8'), r: 0.5 },
  wall: { k: K.wall, c: col('#d8caa8'), r: 0.82 }, chapel: { k: K.wall, c: col('#cfc8b0'), r: 0.82 }, apse: { k: K.diaper, c: col('#959d92'), r: 0.75 }, mural: { k: K.mural, c: [1, 1, 1], r: 0.7 },
  rcream: { k: K.plain, c: col('#d6cab2'), r: 0.5 }, rmauve: { k: K.plain, c: col('#8d8389'), r: 0.55 },
  shaft: { k: K.plain, c: col('#ebe5d9'), r: 0.4 }, core: { k: K.plain, c: col('#b3a9a6'), r: 0.5 }, block: { k: K.plain, c: col('#a59da3'), r: 0.5 }, sky: { k: K.sky, c: [1, 1, 1], r: 0.75 }, ivory: { k: K.plain, c: col('#efe9dc'), r: 0.32 }, cloth: { k: K.plain, c: col('#d8cbb0'), r: 0.85 }, night: { k: K.plain, c: col('#14224d'), r: 0.6 }, foliage: { k: K.foliage, c: col('#eebb50'), r: 0.42, m: 0.7 }, cut: { k: K.metal, c: col('#3a220c'), r: 0.7, m: 0.2 }, stencil: { k: K.stencil, c: col('#e3ddd0'), r: 0.6 }, heaven: { k: K.heaven, c: [1, 1, 1], r: 0.65 }, mantle: { k: K.plain, c: col('#8fb0d8'), r: 0.4 }, skin: { k: K.plain, c: col('#ecd9c4'), r: 0.45 }, vinyl: { k: K.plain, c: col('#5c5c64'), r: 0.32 }, carved: { k: K.woodv, c: col('#7d4a2a'), r: 0.34 }, azure: { k: K.plain, c: col('#2a56a8'), r: 0.6 }, drape: { k: K.plain, c: col('#3d5c92'), r: 0.75 }, golden: { k: K.golden, c: [1, 1, 1], r: 0.5 }, frieze: { k: K.frieze, c: [1, 1, 1], r: 0.5 },
  tile: { k: K.tile, c: col('#6c675a'), r: 0.45 }, oak: { k: K.wood, c: col('#987443'), r: 0.36 }, honey: { k: K.woodv, c: col('#95683a'), r: 0.3 }, honeyh: { k: K.wood, c: col('#a8763f'), r: 0.26 }, dark: { k: K.wood, c: col('#58391f'), r: 0.4 }, darkv: { k: K.woodv, c: col('#4d3220'), r: 0.36 }, step: { k: K.wood, c: col('#38241a'), r: 0.2 }, blond: { k: K.wood, c: col('#a9743c'), r: 0.45 },
  gold: { k: K.metal, c: col('#f3c35c'), r: 0.36, m: 0.72 }, gild: { k: K.chased, c: col('#d39a3c'), r: 0.42, m: 0.55 }, brass: { k: K.metal, c: col('#b98d45'), r: 0.26, m: 1 }, tin: { k: K.metal, c: col('#cfd2d4'), r: 0.2, m: 1 }, iron: { k: K.plain, c: col('#191715'), r: 0.5, m: 0.6 }, bronze: { k: K.metal, c: col('#6e5131'), r: 0.38, m: 1 },
  bench: { k: K.woodv, c: col('#6e3d25'), r: 0.34 }, benchz: { k: K.woodz, c: col('#6e3d25'), r: 0.34 }, stepz: { k: K.woodz, c: col('#38241a'), r: 0.24 }, clay: { k: K.plain, c: col('#96543a'), r: 0.85 }, soil: { k: K.plain, c: col('#2a1d14'), r: 0.95 }, lily: { k: K.plain, c: col('#f3f1e6'), r: 0.5 }, throat: { k: K.plain, c: col('#c98a1e'), r: 0.7 }, stem: { k: K.plain, c: col('#5d7a37'), r: 0.5 }, blade: { k: K.plain, c: col('#3a6130'), r: 0.42 }, page: { k: K.plain, c: col('#d8cba8'), r: 0.9 }, hymnal: { k: K.plain, c: col('#1f3263'), r: 0.6 },
  polish: { k: K.metal, c: col('#f7c453'), r: 0.2, m: 0.88 }, chase: { k: K.chased, c: col('#eeb345'), r: 0.27, m: 0.8 }, silver: { k: K.metal, c: col('#e9e4d8'), r: 0.2, m: 0.85 }, enamel: { k: K.plain, c: col('#1f5fa8'), r: 0.16 }, casket: { k: K.plain, c: col('#38090d'), r: 0.5 }, navy: { k: K.plain, c: col('#28427f'), r: 0.6 }, leaf: { k: K.plain, c: col('#2f5226'), r: 0.45 }, bloom: { k: K.plain, c: col('#b3182c'), r: 0.6 }, petal: { k: K.plain, c: col('#f0dcd6'), r: 0.6 },
  white: { k: K.marble, c: col('#e6e0d4'), r: 0.3 }, brown: { k: K.marble, c: col('#6f6159'), r: 0.16 }, red2: { k: K.red, c: col('#a5653a'), r: 0.14 }, linen: { k: K.plain, c: col('#ece2cd'), r: 0.9 }, wax: { k: K.wax, c: col('#f3e6c4'), r: 0.5 }, red: { k: K.plain, c: col('#7d1118'), r: 0.85 }, book: { k: K.plain, c: col('#5a1016'), r: 0.6 }, paint: { k: K.paint, c: [1, 1, 1], r: 0.5 }, umbra: { k: K.stripe, c: [1, 1, 1], r: 0.55 }, mat: { k: K.mat, c: col('#6b6156'), r: 0.95 }, ember: { k: K.ember, c: col('#8a0a10'), r: 0.12 },
};

export class Mesher {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.a = []; this.i = []; this.count = 0; }
  // add a BufferGeometry with one material entry; `ax` (optional attribute) is a free 0..1 per-vertex value
  add(g, m, mx = null, x = 0) {
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, X = g.attributes.ax, O = g.attributes.ao, v = new THREE.Vector3(), nm = mx && new THREE.Matrix3().getNormalMatrix(mx), b = this.count, flip = mx && mx.determinant() < 0;
    const cr = m.c[0] * 255, cg = m.c[1] * 255, cb = m.c[2] * 255, ro = m.r * 255, me = (m.m || 0) * 255;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); if (mx) v.applyMatrix4(mx); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i); if (mx) v.applyMatrix3(nm).normalize(); this.n.push(v.x * 127, v.y * 127, v.z * 127, 0);
      U ? this.u.push(U.getX(i), U.getY(i)) : this.u.push(0, 0); this.c.push(Math.sqrt(m.c[0]) * 255, Math.sqrt(m.c[1]) * 255, Math.sqrt(m.c[2]) * 255, O ? O.getX(i) * 255 : 255); this.a.push(m.k, ro, me, (X ? X.getX(i) : x) * 255);
    }
    const I = g.index, n = I ? I.count : P.count, at = (q) => b + (I ? I.getX(q) : q);
    for (let q = 0; q < n; q += 3) flip ? this.i.push(at(q), at(q + 2), at(q + 1)) : this.i.push(at(q), at(q + 1), at(q + 2));
    this.count += P.count; return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.n), 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(this.c.map(Math.round)), 4, true)); g.setAttribute('aP', new THREE.BufferAttribute(new Uint8Array(this.a.map(Math.round)), 4)); g.setIndex(this.count < 65536 ? new THREE.Uint16BufferAttribute(this.i, 1) : new THREE.Uint32BufferAttribute(this.i, 1));
    this.p = this.n = this.u = this.c = this.a = this.i = null; return g;
  }
}
export const T = (x, y, z, ry = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), typeof s === 'number' ? V(s, s, s) : V(...s));
export const raw = (pos, uv, idx, nrm = null, ax = null) => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (ax) g.setAttribute('ax', new THREE.Float32BufferAttribute(ax, 1)); g.setIndex(idx);
  if (nrm) g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); else g.computeVertexNormals(); return g;
};
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// a profile [[s, n], ...] carried through frames {o, B, N}; corners sharper than ~40 deg stay sharp
function skin(frames, prof, closed = false) {
  const seg = [], np = prof.length, m = closed ? np : np - 1;
  for (let i = 0; i < m; i++) { const a = prof[i], b = prof[(i + 1) % np], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; seg.push([-dy / l, dx / l]); }
  const mix = (i, j) => { if (j < 0 || j >= m) { if (!closed) return seg[i]; j = (j + m) % m; } const a = seg[i], b = seg[j]; if (a[0] * b[0] + a[1] * b[1] < 0.74) return a; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  const pos = [], nrm = [], idx = [], uv = [], F = frames.length;
  for (let i = 0; i < m; i++) {
    const a = prof[i], b = prof[(i + 1) % np], na = mix(i, i - 1), nb = mix(i, i + 1), s = pos.length / 3;
    for (const f of frames) for (const [q, w] of [[a, na], [b, nb]]) {
      pos.push(f.o.x + f.B.x * q[0] + f.N.x * q[1], f.o.y + f.B.y * q[0] + f.N.y * q[1], f.o.z + f.B.z * q[0] + f.N.z * q[1]);
      nrm.push(f.B.x * w[0] + f.N.x * w[1], f.B.y * w[0] + f.N.y * w[1], f.B.z * w[0] + f.N.z * w[1]); uv.push(q[0], q[1]);
    }
    for (let j = 0; j + 1 < F; j++) { const p = s + j * 2; idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); }
  }
  // face the way the normals point
  const g = raw(pos, uv, idx, nrm), A = V(), B = V(), C = V(); let d = 0;
  for (let t = 0; t < idx.length; t += Math.max(3, Math.floor(idx.length / 90) * 3)) { A.fromArray(pos, idx[t] * 3); B.fromArray(pos, idx[t + 1] * 3); C.fromArray(pos, idx[t + 2] * 3); B.sub(A); C.sub(A); d += B.cross(C).dot(V(nrm[idx[t] * 3], nrm[idx[t] * 3 + 1], nrm[idx[t] * 3 + 2])); }
  if (d < 0) for (let t = 0; t < idx.length; t += 3) { const q = idx[t]; idx[t] = idx[t + 1]; idx[t + 1] = q; } g.setIndex(idx); return g;
}
// sweep along a path in a vertical plane whose horizontal normal is `side`; +n points to the inside of an arch drawn left to right
export function sweep(path, side, prof, closed = false) {
  const n = path.length, fr = path.map((o, i) => { const t = V().subVectors(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]).normalize(); return { o, B: side, N: V().crossVectors(t, side).normalize() }; });
  return skin(fr, prof, closed);
}
export function lathe(prof, seg = 16, a0 = 0, a1 = Math.PI * 2) { // [[r, y], ...] bottom to top
  const fr = []; for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg; fr.push({ o: V(0, 0, 0), B: V(Math.cos(a), 0, Math.sin(a)), N: V(0, 1, 0) }); }
  const g = skin(fr, prof.slice().reverse()); return g;
}
export function prism(n, r0, r1, h, y = 0, ph = Math.PI / n) { // n-sided, flat-shaded, capped
  const g = new THREE.CylinderGeometry(r1, r0, h, n, 1, false, ph); g.translate(0, y + h / 2, 0); const f = g.toNonIndexed(); f.computeVertexNormals(); f.setIndex([...Array(f.attributes.position.count).keys()]); return f;
}

// pointed arch from (-hw, 0) over (0, H) to (hw, 0)
export function arch(hw, H, n = 10) {
  const k = H / hw, c = (k * k - 1) / 2, R = 1 + c, A = Math.acos(Math.max(-1, Math.min(1, c / R))), r = [];
  for (let i = 0; i <= n; i++) { const a = A * i / n; r.push([(-c + R * Math.cos(a)) * hw, R * Math.sin(a) * hw]); }
  const right = r.map((p) => p.slice()); right[n][0] = 0; return [...right.map(([x, y]) => [-x, y]), ...right.slice(0, n).reverse()];
}
const KV = 1.5, CV = (KV * KV - 1) / 2, RV = 1 + CV;
export const prof = (x) => { x = Math.min(1, Math.abs(x)); return Math.sqrt(Math.max(0, RV * RV - (x + CV) ** 2)) / KV; }; // 1 at the crown, 0 at the wall
const AV = Math.acos(CV / RV), even = (t) => { const s = Math.sign(t), a = (1 - Math.abs(t)) * AV; return s * (RV * Math.cos(a) - CV); }; // spreads samples evenly along the curve

// one web of a rib vault: centre C, springing points A and B ([u, v]), seen from below. ax = nearness to the ribs
export function cell(C, A, B, S, H, nr = 12, nq = 16) {
  const pos = [], uv = [], ax = [], idx = [], mx = (A[0] + B[0]) / 2 - C[0], my = (A[1] + B[1]) / 2 - C[1], hx = (B[0] - A[0]) / 2, hy = (B[1] - A[1]) / 2, lr = Math.hypot(mx, my), lq = Math.hypot(hx, hy);
  for (let i = 0; i <= nr; i++) for (let j = 0; j <= nq; j++) { const r = Math.abs(even(i / nr)), q = even(j / nq * 2 - 1); pos.push(C[0] + mx * r + hx * r * q, S + H * prof(r * q), C[1] + my * r + hy * r * q); uv.push(r * q * lq, r * lr); ax.push(Math.abs(q)); }
  for (let i = 0; i < nr; i++) for (let j = 0; j < nq; j++) { const a = i * (nq + 1) + j, b = a + 1, c = a + nq + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  let g = raw(pos, uv, idx, null, ax), N = g.attributes.normal, s = 0; for (let i = 0; i < N.count; i++) s += N.getY(i);
  if (s > 0) { for (let t = 0; t < idx.length; t += 3) { const q = idx[t]; idx[t] = idx[t + 1]; idx[t + 1] = q; } g = raw(pos, uv, idx, null, ax); }
  return g;
}
const RIB = [[-0.15, -0.05], [-0.15, 0.015], [-0.13, 0.045], [-0.105, 0.035], [-0.1, 0.075], [-0.08, 0.105], [-0.055, 0.095], [-0.045, 0.15], [0, 0.185], [0.045, 0.15], [0.055, 0.095], [0.08, 0.105], [0.1, 0.075], [0.105, 0.035], [0.13, 0.045], [0.15, 0.015], [0.15, -0.05]]; // several thin rolls side by side
export const rib = (k = 1) => RIB.map(([a, b]) => [a * k, b * k]);
// the same rib roll by roll, so that every roll has its own colour and an edge that stays sharp: [material, profile] pairs
const HALF = [['rcream', [[-0.15, -0.05], [-0.15, 0.018], [-0.142, 0.036], [-0.134, 0.038]]], ['gold', [[-0.134, 0.038], [-0.127, 0.054], [-0.116, 0.050]]], ['rmauve', [[-0.116, 0.050], [-0.108, 0.034], [-0.100, 0.066], [-0.095, 0.094], [-0.082, 0.107], [-0.068, 0.103]]], ['gold', [[-0.068, 0.103], [-0.061, 0.117], [-0.050, 0.112]]]], turnOver = (h) => h.map(([m, l]) => [m, l.map(([a, b]) => [-a, b]).reverse()]);
export const RIBS = [...HALF, ['rcream', [[-0.050, 0.112], [-0.047, 0.142], [-0.032, 0.174], [0, 0.189], [0.032, 0.174], [0.047, 0.142], [0.050, 0.112]]], ...turnOver(HALF)];
// rib over the ground line A -> B (whole span, crown in the middle)
export function ribLine(A, B, S, H, k = 1, n = 22, flat = false, pr = null) {
  const path = []; for (let i = 0; i <= n; i++) { const t = flat ? i / n * 2 - 1 : even(i / n * 2 - 1), f = (t + 1) / 2; path.push(V(A[0] + (B[0] - A[0]) * f, flat ? S + H : S + H * prof(t), A[1] + (B[1] - A[1]) * f)); }
  const d = V(B[0] - A[0], 0, B[1] - A[1]).normalize(); return sweep(path, V(-d.z, 0, d.x), pr ? pr.map(([a, b]) => [a * k, b * k]) : rib(k));
}
export function halfRib(A, C, S, H, k = 1, n = 12, pr = null) { // springing A to crown C
  const path = []; for (let i = 0; i <= n; i++) { const t = even(-1 + i / n), f = 1 + t; path.push(V(A[0] + (C[0] - A[0]) * f, S + H * prof(t), A[1] + (C[1] - A[1]) * f)); }
  const d = V(C[0] - A[0], 0, C[1] - A[1]).normalize(); return sweep(path, V(-d.z, 0, d.x), pr ? pr.map(([a, b]) => [a * k, b * k]) : rib(k));
}

// clustered pier: arcs of a plan, `n` big rolls with a small one in every valley; stack() carries them up through levels [[y, scale], ...]
export function rolls(R, n, r1, r2, seg = 7, small = 4) {
  const big = [], little = [], d = R - r1, arc = (cx, cz, r, a, w, m) => Array.from({ length: m + 1 }, (_, i) => { const q = a - w + 2 * w * i / m; return [cx + Math.cos(q) * r, cz + Math.sin(q) * r]; });
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, h = a + Math.PI / n, e = d * Math.cos(Math.PI / n) + r2 * 0.35; big.push(arc(Math.cos(a) * d, Math.sin(a) * d, r1, a, 1.75, seg)); if (r2) little.push(arc(Math.cos(h) * e, Math.sin(h) * e, r2, h, 1.35, small)); }
  return { big, little };
}
export function stack(arcs, levels) {
  const p = [], ix = []; for (const a of arcs) { const s = p.length / 3, m = a.length; for (const [y, k] of levels) for (const [x, z] of a) p.push(x * k, y, z * k); for (let j = 0; j + 1 < levels.length; j++) for (let i = 0; i + 1 < m; i++) { const q = s + j * m + i; ix.push(q, q + m, q + 1, q + 1, q + m, q + m + 1); } }
  return raw(p, null, ix);
}
// a wall from A to B ([u, v]); it faces the left-hand side of A -> B. s runs from A.
export class Wall {
  constructor(A, B) { this.A = A; this.B = B; this.L = Math.hypot(B[0] - A[0], B[1] - A[1]); const x = V((B[0] - A[0]) / this.L, 0, (B[1] - A[1]) / this.L); this.side = V(-x.z, 0, x.x); this.m = new THREE.Matrix4().makeBasis(x, V(0, 1, 0), this.side).setPosition(A[0], 0, A[1]); }
  at(s, y, d = 0) { return V(s, y, d).applyMatrix4(this.m); }
  // notches reach the floor of the panel, holes float: { s, w, y0, S, H } (S springing height, H rise; H = 0 for a square head)
  panel(y0, y1, { notch = [], holes = [], top = [] } = {}) { // top: points of the upper edge between its ends, from L back to 0
    const sh = new THREE.Shape(), out = (h, yb) => [[h.s - h.w / 2, yb], ...(h.H ? arch(h.w / 2, h.H).map(([x, y]) => [h.s + x, h.S + y]) : [[h.s - h.w / 2, h.S], [h.s + h.w / 2, h.S]]), [h.s + h.w / 2, yb]];
    sh.moveTo(0, y0); for (const h of notch.slice().sort((a, b) => a.s - b.s)) for (const p of out(h, y0)) sh.lineTo(...p); sh.lineTo(this.L, y0); for (const p of top.length ? top : [[this.L, y1], [0, y1]]) sh.lineTo(...p); sh.closePath();
    for (const h of holes) { const p = new THREE.Path(); out(h, h.y0).forEach((q, i) => (i ? p.lineTo(...q) : p.moveTo(...q))); p.closePath(); sh.holes.push(p); }
    const g = new THREE.ShapeGeometry(sh); g.applyMatrix4(this.m); return g;
  }
  archLine(s, hw, S, H, d = 0, n = 12, foot = null) { const p = arch(hw, H, n).map(([x, y]) => this.at(s + x, S + y, d)); if (foot != null) { p.unshift(this.at(s - hw, foot, d)); p.push(this.at(s + hw, foot, d)); } return p; }
  sweepArch(s, hw, S, H, pr, d = 0, foot = null, n = 12) { return sweep(this.archLine(s, hw, S, H, d, n, foot), this.side, pr); }
}
export const outline = (hw, y0, S, H, n = 10) => [[-hw, y0], ...arch(hw, H, n).map(([x, y]) => [x, S + y]), [hw, y0]];
export const halfAt = (hw, S, H, y) => { // half-width of a lancet at height y
  if (y <= S) return hw; const k = H / hw, c = (k * k - 1) / 2, R = 1 + c, q = (y - S) / hw; return Math.max(0, (Math.sqrt(Math.max(0, R * R - q * q)) - c) * hw);
};
