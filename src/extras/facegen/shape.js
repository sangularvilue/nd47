// Generated faces, the geometry: a face is a few dozen numbers on a shape basis (tools/faces/basis.py). No three.js here: the game and the generator run the same code.
export const REC = 64, MODES = 35, SPAN = 0.025; // bytes per person; shapes used of the basis; largest offset in metres (one byte per axis)
// record: 0 host, 1 2 3 skin donors and their mix, 4-6 skin, 7 flush, 8-10 hair, 11 grey, 12-14 iris, 15 stubble, 16 freckles, 17 age, 18 lips, 19 brows, 20 cropped, 21 beard, 22 smile and raised brows (a half byte each), 23 narrowed eyes and open smile, 24-27 two library faces and their share, 28 asymmetry, 29-63 shapes
export const K = { coef: 48, share: 200 }; // steps per unit

export function readBasis(buf) {
  const n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), B = {};
  for (const s of ['m', 'f']) { const h = H[s], o = h.off.map((v) => v + 4 + n), k = h.donors.length + h.shapes + 5; B[s] = { ...h, uv: new Uint16Array(buf, o[0], h.n * 2), mean: Float32Array.from(new Int16Array(buf, o[1], h.n * 3), (v) => v / 12000), D: new Int8Array(buf, o[2], h.n * 3 * k) }; }
  return B;
}
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const fade = (y, z, B) => { const [, ey, ez] = B.eye, d = B.sex === 'm' ? 0 : 0.012; return (1 - sm(ez + 0.038, ez + 0.068, z)) * sm(ez - 0.195 + d, ez - 0.125 + d, z) * (1 - sm(ey + 0.085, ey + 0.135, y)); };

// how one avatar's own vertices hang on the shared face. A: { sex, attrs: { position, uv, aK }, lods }; pos and uv in the file's units (metres, 0..1)
export function bind(A, basis) { // a child: brought to grown-up size about the eyes, keeps its own head and takes a softer share of the shapes
  const B = basis[A.sex]; B.sex = A.sex; const kid = A.eye && Math.abs(A.eye[2] - B.eye[2]) > 0.1, size = kid ? B.eye[0] / A.eye[0] : 1, P = kid ? A.pos.map((v, i) => (v - (i % 3 ? A.eye[i % 3] : 0)) * size + (i % 3 ? B.eye[i % 3] : 0)) : A.pos, U = A.uv, k = A.aK, ids = []; for (let i = 0; i < P.length / 3; i++) if (k[i * 4] === 1 || k[i * 4] === 2) ids.push(i);
  const n = ids.length, key = (u, v) => u * 65536 + v, at = new Map(); for (let j = 0; j < B.n; j++) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) at.set(key((B.uv[j * 2] >> 6) + a, (B.uv[j * 2 + 1] >> 6) + b), j);
  const own = new Int32Array(n).fill(-1), near = [], base = new Float32Array(n * 3), eye = [[], []], X = (i, a) => P[ids[i] * 3 + a], w = (i) => k[ids[i] * 4 + 3], head = (i) => k[ids[i] * 4] === 1;
  for (let i = 0; i < n; i++) if (head(i)) {
    if (w(i) === 250) { eye[X(i, 0) > 0 ? 1 : 0].push(i); continue; }
    const j = at.get(key((U[ids[i] * 2] * 65535) >> 6, (U[ids[i] * 2 + 1] * 65535) >> 6)); if (j === undefined || Math.hypot(B.mean[j * 3] - X(i, 0), B.mean[j * 3 + 1] - X(i, 1), B.mean[j * 3 + 2] - X(i, 2)) > (kid ? 0.04 : 0.024)) continue;
    own[i] = j; const f = fade(X(i, 1), X(i, 2), B); const v = [0, 1, 2].map((a) => (kid ? 0 : B.mean[j * 3 + a] - X(i, a))), g = f / Math.max(1, Math.hypot(...v) / 0.009); for (let a = 0; a < 3; a++) base[i * 3 + a] = g * v[a];
  }
  const src = []; for (let i = 0; i < n; i++) if (own[i] >= 0 && w(i) !== 220) src.push(i);
  for (let i = 0; i < n; i++) { if (own[i] >= 0 || (head(i) && w(i) === 250)) continue; const c = head(i) ? 4 : 8, best = []; // hair cards and odd vertices follow the skin next to them
    for (const s of src) { const d = (X(i, 0) - X(s, 0)) ** 2 + (X(i, 1) - X(s, 1)) ** 2 + (X(i, 2) - X(s, 2)) ** 2; if (best.length < c || d < best[best.length - 1][0]) { best.push([d, s]); best.sort((a, b) => a[0] - b[0]); if (best.length > c) best.pop(); } }
    let t = 0; const far = fade(X(i, 1), X(i, 2), B) * (1 - sm(0.03, 0.09, Math.sqrt(best[0][0]))); for (const b of best) { b[0] = 1 / (b[0] + 1e-6); t += b[0]; } for (const b of best) b[0] *= far / t; near.push([i, best]); }
  const weld = new Map(), group = new Int32Array(n); for (let i = 0; i < n; i++) { const q = [0, 1, 2].map((a) => Math.round(X(i, a) * 8000)).join(); if (!weld.has(q)) weld.set(q, weld.size); group[i] = weld.get(q); }
  const col = new Int32Array(P.length / 3).fill(-1); ids.forEach((v, i) => { col[v] = i; }); const L = A.lods[0], tri = []; for (let t = 0; t < L.length; t += 3) { const a = col[L[t]], b = col[L[t + 1]], c = col[L[t + 2]]; if (a >= 0 && b >= 0 && c >= 0 && head(a) && head(b) && head(c) && w(a) !== 250) tri.push(a, b, c); }
  const pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) pos[i * 3 + a] = X(i, a);
  const lid = [], outer = []; for (let i = 0; i < n; i++) if (head(i) && w(i) !== 250) { const s = pos[i * 3] > 0 ? 1 : 0, d = Math.hypot(pos[i * 3] - (s ? 1 : -1) * B.eye[0], pos[i * 3 + 1] - B.eye[1], pos[i * 3 + 2] - B.eye[2]); if (d < B.eye[3] * 1.4) lid.push([i, s, d]); }
  for (let t = 0; t < tri.length; t += 3) if (!tri.slice(t, t + 3).some((i) => Math.abs(X(i, 2) - B.mouth[2]) < 0.006)) outer.push(t); // lips touch: what happens in the slit does not count
  const jm = [0, 1].map((s) => { let b = 9, r = 0; for (let j = 0; j < B.n; j++) { const d = Math.hypot(B.mean[j * 3] - (s ? 1 : -1) * B.mouth[0], B.mean[j * 3 + 1] - B.mouth[1], B.mean[j * 3 + 2] - B.mouth[2]); if (d < b) { b = d; r = j; } } return r; });
  const je = [0, 1].map((s) => { const r = []; for (let j = 0; j < B.n; j++) if (B.uv[j * 2 + 1] > 57000 && (B.mean[j * 3] > 0) === !!s && Math.hypot(Math.abs(B.mean[j * 3]) - B.eye[0], B.mean[j * 3 + 1] - B.eye[1], B.mean[j * 3 + 2] - B.eye[2]) < B.eye[3] * 1.2) r.push(j); return r; });
  const H = { B, size, n, ids, own, near, base, eye, group, groups: weld.size, tri: new Int32Array(tri), outer, pos, lid, jm, je }; H.nrm = normals(H, pos); return H;
}
function normals(H, p) { // smooth over seams
  const g = new Float32Array(H.groups * 3), T = H.tri, out = new Float32Array(H.n * 3);
  for (let t = 0; t < T.length; t += 3) { const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const i of [a, b, c]) { const o = H.group[i / 3] * 3; g[o] += x; g[o + 1] += y; g[o + 2] += z; } }
  for (let i = 0; i < H.n; i++) { const o = H.group[i] * 3, l = Math.hypot(g[o], g[o + 1], g[o + 2]) || 1; for (let a = 0; a < 3; a++) out[i * 3 + a] = g[o + a] / l; } return out;
}
// record r (64 bytes) on head H: offsets of positions and normals, where eyes and mouth corners went, and figures to judge it by
export function bake(H, r, judge = false) {
  const { B, n } = H, nd = B.donors.length; let half = [new Float32Array(B.n * 3), new Float32Array(B.n * 3)]; const c = new Int8Array(r.buffer, r.byteOffset, REC), asym = r[28] / 255;
  const add = (row, a, b) => { const o = row * B.n * 3, s = B.scale[row], D = B.D, [L, R] = half; const kid = H.size > 1 ? 0.55 : 1; a *= s * kid; b *= s * kid; for (let i = 0; i < B.n * 3; i++) { L[i] += D[o + i] * a; R[i] += D[o + i] * b; } };
  for (const q of [24, 26]) if (r[q + 1]) add(r[q] % nd, r[q + 1] / K.share, r[q + 1] / K.share);
  for (let m = 0; m < MODES; m++) { const v = c[29 + m] / K.coef, j = (((r[29 + m] * 53 + m * 97) % 61) / 30 - 1) * asym * 0.5; if (v || j) add(nd + m, v - j, v + j); }
  const blend = ([l, r]) => { for (let j = 0; j < B.n; j++) { const f = 0.5 + 0.5 * Math.tanh(B.mean[j * 3] / 0.012); for (let a = 0; a < 3; a++) l[j * 3 + a] += (r[j * 3 + a] - l[j * 3 + a]) * f; } return l; }, S = blend(half);
  // expression: smile, raised brows, narrowed eyes, a constant correction (the library heads frown a little and hang their mouths: measured against a neutral scan), smile that shows teeth. Moves along the face, so the rule for the forehead below does not hold it back
  half = [new Float32Array(B.n * 3), new Float32Array(B.n * 3)]; const lop = (r[28] / 255) * 0.5 * (r[29] & 1 ? 1 : -1); [r[22] & 15, r[22] >> 4, r[23] & 15, 15, r[23] >> 4].forEach((v, x) => { if (v) add(nd + B.shapes + x, (v / 15) * (1 - (x < 2 ? lop : 0)), (v / 15) * (1 + (x < 2 ? lop : 0))); }); const X3 = blend(half);
  const d = new Float32Array(n * 3), mean = (l) => [0, 1, 2].map((a) => l.reduce((s, j) => s + S[j * 3 + a], 0) / Math.max(1, l.length)), eyes = H.je.map(mean), mouth = H.jm.map((j) => [0, 1, 2].map((a) => S[j * 3 + a] + X3[j * 3 + a]));
  for (let i = 0; i < n; i++) { const j = H.own[i]; if (j >= 0) for (let a = 0; a < 3; a++) d[i * 3 + a] = H.base[i * 3 + a] + S[j * 3 + a]; }
  // under the brim of a cap the forehead must not come forward
  for (let i = 0; i < n; i++) { const z = H.pos[i * 3 + 2] - B.eye[2]; if (H.own[i] < 0 || z < 0.016) continue; const x = H.pos[i * 3], y = H.pos[i * 3 + 1] - B.eye[1] - 0.075, l = Math.hypot(x, y) || 1, o = (d[i * 3] * x + d[i * 3 + 1] * y) / l, k = sm(0.014, 0.034, z), cap = 0.012 * (1 - k) - 0.0006 * k; d[i * 3 + 2] *= 1 - k; if (o > cap) { d[i * 3] -= x / l * (o - cap); d[i * 3 + 1] -= y / l * (o - cap); } }
  for (let i = 0; i < n; i++) { const j = H.own[i]; if (j >= 0) for (let a = 0; a < 3; a++) d[i * 3 + a] += X3[j * 3 + a]; }
  // eyelids stay on the eyeball: neither inside it nor standing off
  const F = [new Float32Array(H.groups * 3), new Float32Array(H.groups)], er = B.eye[3]; 
  for (const [i, s, was] of H.lid) if (H.own[i] >= 0) { const q = [0, 1, 2].map((a) => H.pos[i * 3 + a] + d[i * 3 + a] - ((a ? B.eye[a] : (s ? 1 : -1) * B.eye[0]) + eyes[s][a])), l = Math.hypot(...q), k = 1 - sm(er * 1.12, er * 1.4, was), lo = was * 0.995, hi = was * 1.05, t = l < lo ? lo : l > hi ? hi : l; for (let a = 0; a < 3; a++) d[i * 3 + a] += q[a] * (t / l - 1) * k; }
  for (const [i, b] of H.near) for (const [w, s] of b) for (let a = 0; a < 3; a++) d[i * 3 + a] += w * d[s * 3 + a];
  for (const s of [0, 1]) for (const i of H.eye[s]) for (let a = 0; a < 3; a++) d[i * 3 + a] = eyes[s][a];
  for (let i = 0; i < n; i++) { const g = H.group[i]; F[1][g]++; for (let a = 0; a < 3; a++) F[0][g * 3 + a] += d[i * 3 + a]; }
  const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const g = H.group[i]; for (let a = 0; a < 3; a++) { d[i * 3 + a] = F[0][g * 3 + a] / F[1][g]; p[i * 3 + a] = H.pos[i * 3 + a] + d[i * 3 + a]; } }
  const N = normals(H, p), dn = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) dn[i] = N[i] - H.nrm[i];
  if (H.size > 1) { for (let i = 0; i < n * 3; i++) d[i] /= H.size; for (const e of [...eyes, ...mouth]) for (let a = 0; a < 3; a++) e[a] /= H.size; }
  const out = { d, dn, eyes, mouth, jaw: mouth[0].map((v, a) => (v + mouth[1][a]) * 0.25) };
  if (judge) { let flips = 0, fold = 0, lid = 0, crown = 0, big = 0; const T = H.tri, tn = (q, t) => { const a = T[t] * 3, b = T[t + 1] * 3, e = T[t + 2] * 3, u = [0, 1, 2].map((x) => q[b + x] - q[a + x]), v = [0, 1, 2].map((x) => q[e + x] - q[a + x]); return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
    for (const t of H.outer) { const a = tn(H.pos, t), b = tn(p, t), la = Math.hypot(...a), lb = Math.hypot(...b); if (la < 6e-6 || lb < 1e-7) continue; const k = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / la / lb; if (k < -0.1) flips++; else if (k < 0.35) fold++; }
    for (let i = 0; i < n; i++) { const m = Math.hypot(d[i * 3], d[i * 3 + 1], d[i * 3 + 2]); big = Math.max(big, m); if (H.pos[i * 3 + 2] > B.eye[2] + 0.062 || H.pos[i * 3 + 2] < B.eye[2] - 0.19) crown = Math.max(crown, m); }
    for (const [i, s, was] of H.lid) lid = Math.max(lid, Math.min(was, er) - Math.hypot(...[0, 1, 2].map((a) => p[i * 3 + a] - ((a ? B.eye[a] : (s ? 1 : -1) * B.eye[0]) + eyes[s][a]))));
    if (H.flips0 === undefined && !judge.first) H.flips0 = bake(H, new Uint8Array(REC), { first: true }).flips; if (H.flips0) flips = Math.max(0, flips - H.flips0); Object.assign(out, { flips, fold, crown, big, lid }); }
  return out;
}
