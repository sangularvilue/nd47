// The nearest detail level of a head, rounder: long edges of skull, jaw and hair that bend are split once (twice on the crown) and the new point is lifted onto the curve
// through its ends (a PN edge). Further levels, eyelids, mouth and everything below the neck stay as they are. Also takes out lone locks that hang at the neck.
import * as THREE from 'three';

export function dropLocks(A, eye) { // islands of hair that start below the ears and end above the shoulders; a pony tail reaches further down
  const P = A.attrs.position.array, K = A.attrs.aK.array, key = (i) => `${Math.round(P[i * 3] * 1000)},${Math.round(P[i * 3 + 1] * 1000)},${Math.round(P[i * 3 + 2] * 1000)}`;
  A.lods = A.lods.map((L) => {
    const up = new Map(), f = (x) => { while (up.get(x) !== x) x = up.get(x); return x; }, box = new Map(), out = [];
    for (let t = 0; t < L.length; t += 3) if (K[L[t] * 4] === 2) { const q = [key(L[t]), key(L[t + 1]), key(L[t + 2])]; for (const v of q) if (!up.has(v)) up.set(v, v); up.set(f(q[0]), f(q[1])); up.set(f(q[1]), f(q[2])); }
    for (const v of up.keys()) { const r = f(v), z = +v.split(',')[2] / 1000 - eye[2], b = box.get(r); if (!b) box.set(r, [z, z]); else { b[0] = Math.min(b[0], z); b[1] = Math.max(b[1], z); } }
    for (let t = 0; t < L.length; t += 3) { if (K[L[t] * 4] === 2) { const [lo, hi] = box.get(f(key(L[t]))); if (hi < 0.045 && lo < -0.045 && lo > -0.2) continue; const m = (a) => (P[L[t] * 3 + a] + P[L[t + 1] * 3 + a] + P[L[t + 2] * 3 + a]) / 3 - (a ? eye[a] : 0); if (/05$/.test(A.name || '') && Math.abs(m(0)) < 0.062 && m(1) < 0.022 && m(2) < 0.048 && Math.hypot(Math.abs(m(0)) - eye[0], m(1), m(2)) > 0.026) continue; /* a forelock that ends as a thorn in the brow */ } out.push(L[t], L[t + 1], L[t + 2]); }
    return out.length === L.length ? L : new L.constructor(out);
  });
}

export function roundHead(A, eye, { len = 0.008, passes = 2, all = false } = {}) { // all: every pass goes over the whole head
  const n0 = A.attrs.position.count, first = A.lods[0], names = Object.keys(A.attrs), V = {}, mid = []; for (const n of names) V[n] = Array.from(A.attrs[n].array); const P = V.position, K = V.aK; let L = Array.from(first), count = n0;
  for (let pass = 0; pass < passes; pass++) {
    // one normal per place and kind, from the triangles
    const at = new Map(), g = new Int32Array(count).fill(-1), pk = (i) => `${Math.round(P[i * 3] * 8000)},${Math.round(P[i * 3 + 1] * 8000)},${Math.round(P[i * 3 + 2] * 8000)}`, used = new Map(), N = [];
    const id = (i) => { if (g[i] < 0) { const k = pk(i) + '|' + K[i * 4]; let v = at.get(k); if (v === undefined) { v = at.size; at.set(k, v); N.push(0, 0, 0); } g[i] = v; } return g[i]; };
    for (let t = 0; t < L.length; t += 3) { const [a, b, c] = [L[t] * 3, L[t + 1] * 3, L[t + 2] * 3], kind = K[L[t] * 4]; if (kind !== 1 && kind !== 2) { for (let x = 0; x < 3; x++) used.set(pk(L[t + x]), 1); continue; }
      const u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], w = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]], q = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (let x = 0; x < 3; x++) { const o = id(L[t + x]) * 3; N[o] += q[0]; N[o + 1] += q[1]; N[o + 2] += q[2]; } }
    for (let o = 0; o < N.length; o += 3) { const l = Math.hypot(N[o], N[o + 1], N[o + 2]) || 1; N[o] /= l; N[o + 1] /= l; N[o + 2] /= l; }
    const bend = new Map(), make = new Map();
    const split = (a, b) => { // the point between a and b, or -1
      const ga = g[a], gb = g[b], k = ga < gb ? ga * 1e6 + gb : gb * 1e6 + ga; let e = bend.get(k);
      if (e === undefined) { e = null; const i = a * 3, j = b * 3, d = [P[j] - P[i], P[j + 1] - P[i + 1], P[j + 2] - P[i + 2]], l = Math.hypot(...d), x = ga * 3, y = gb * 3, dot = N[x] * N[y] + N[x + 1] * N[y + 1] + N[x + 2] * N[y + 2], z = Math.min(P[i + 2], P[j + 2]) - eye[2];
        const plain = K[a * 4] === 2 || (K[a * 4 + 3] === 0 && K[b * 4 + 3] === 0), high = all ? z > -0.13 : z > 0.07;
        if (plain && l > len && dot < (all ? 0.994 : 0.988) && dot > 0.2 && (pass === 0 || high) && !(used.has(pk(a)) && used.has(pk(b)))) { const wa = d[0] * N[x] + d[1] * N[x + 1] + d[2] * N[x + 2], wb = -(d[0] * N[y] + d[1] * N[y + 1] + d[2] * N[y + 2]); e = [0, 1, 2].map((c) => -(wa * N[x + c] + wb * N[y + c]) / 8); const m = Math.hypot(...e); if (m > 0.004) e = e.map((v) => v * 0.004 / m); }
        bend.set(k, e); }
      if (!e) return -1; const k2 = a < b ? a * 1e6 + b : b * 1e6 + a; let v = make.get(k2); if (v !== undefined) return v; v = count++; make.set(k2, v);
      for (const n of names) { if (n === 'aJ' || n === 'aW') continue; const s = A.attrs[n].itemSize, T = V[n], whole = !(A.attrs[n].array instanceof Float32Array); for (let c = 0; c < s; c++) { const m = (T[a * s + c] + T[b * s + c]) / 2; T.push(whole ? Math.round(m) : m); } }
      for (let c = 0; c < 3; c++) P[v * 3 + c] += e[c]; if (V.normal) { const s = A.attrs.normal.itemSize, T = V.normal, l = Math.hypot(T[v * s], T[v * s + 1], T[v * s + 2]) || 1, f = (A.attrs.normal.array instanceof Float32Array ? 1 : 127) / l; for (let c = 0; c < 3; c++) T[v * s + c] *= f; }
      K[v * 4] = K[a * 4]; K[v * 4 + 1] = K[a * 4 + 1]; K[v * 4 + 3] = K[a * 4 + 3] === K[b * 4 + 3] ? K[a * 4 + 3] : 0; if (K[a * 4] === 1 && K[a * 4 + 2] > 127 !== K[b * 4 + 2] > 127) K[v * 4 + 2] = 0;
      const w = new Map(); for (const i of [a, b]) for (let c = 0; c < 4; c++) if (V.aW[i * 4 + c]) w.set(V.aJ[i * 4 + c], (w.get(V.aJ[i * 4 + c]) || 0) + V.aW[i * 4 + c]); const top = [...w].sort((p, q) => q[1] - p[1]).slice(0, 4), sum = top.reduce((s, p) => s + p[1], 0) || 1, by = A.attrs.aW.array instanceof Float32Array ? 1 : A.attrs.aW.array instanceof Uint16Array ? 65535 : 255; let left = by; const W = top.map((p) => { const q = by === 1 ? p[1] / sum : Math.round((p[1] / sum) * by); left -= q; return q; }); if (W.length) W[0] += left;
      for (let c = 0; c < 4; c++) { V.aJ.push(top[c]?.[0] ?? 0); V.aW.push(W[c] ?? 0); } mid.push(a, b); return v; };
    const out = [];
    for (let t = 0; t < L.length; t += 3) { const a = L[t], b = L[t + 1], c = L[t + 2], k = K[a * 4]; if (k !== 1 && k !== 2) { out.push(a, b, c); continue; }
      let q = [a, b, c], m = [split(a, b), split(b, c), split(c, a)]; const n = m.filter((v) => v >= 0).length; if (!n) { out.push(a, b, c); continue; }
      if (n === 3) { out.push(a, m[0], m[2], m[0], b, m[1], m[2], m[1], c, m[0], m[1], m[2]); continue; }
      while (n === 1 ? m[0] < 0 : m[2] >= 0) { q = [q[1], q[2], q[0]]; m = [m[1], m[2], m[0]]; } // one: on the first edge; two: on the first and second
      if (n === 1) out.push(q[0], m[0], q[2], m[0], q[1], q[2]); else out.push(m[0], q[1], m[1], q[0], m[0], m[1], q[0], m[1], q[2]); }
    L = out;
  }
  if (count === n0) return; A.own = { count: n0, lod: first, mid }; // gen.js: what the shapes hang on, and the parents of every new point
  for (const n of names) { const a = A.attrs[n]; A.attrs[n] = new THREE.BufferAttribute(new a.array.constructor(V[n]), a.itemSize, a.normalized); } A.lods = [new (count > 65535 ? Uint32Array : first.constructor)(L), ...A.lods.slice(1)];
}
