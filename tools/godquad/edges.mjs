// Finds the hard outer edges of the baked halls at their two closest levels and writes assets/godquad/edges/<hall>.bin and <hall>.near.bin, which src/godquad.js reads to round and chip them:
// four bits a triangle: one for each of its sides that is an arris, and 8 for "already bevelled by the bake, only wear it" (alone: the bevel itself). Header: [mesh index, vertices, indices, byte offset] for every mesh with any.
//   node tools/godquad/edges.mjs      (needs meshoptimizer; run again after bake.mjs)
import fs from 'fs'; import { MeshoptDecoder as M } from 'meshoptimizer'; await M.ready;
const DIR = new URL('../../assets/godquad/', import.meta.url).pathname, MIN = { hi: 0.05, near: 0.35 }, KEEP = { hi: /^(brick|lime|plain|ashlar)/, near: /^(brick|lime|ashlar)/ };   // from further off only the longer ones of masonry
const sb = fs.readFileSync(DIR + 'stone.bin'), sh = sb.readUInt32LE(0), sn = sb.readUInt32LE(4), stone = JSON.parse(sb.subarray(8, 8 + sh)), runs = new Uint16Array(sb.buffer.slice(sb.byteOffset + 8 + sh, sb.byteOffset + 8 + sh + sn));
fs.mkdirSync(DIR + 'edges', { recursive: true });
for (const f of fs.readdirSync(DIR).filter((q) => /^(?!site).*\.(hi|near)\.bin$/.test(q))) { const lod = f.split('.')[1], min = MIN[lod];
  const b = fs.readFileSync(DIR + f), L = b.readUInt32LE(0), j = JSON.parse(b.subarray(4, 4 + L)), d = b.subarray(4 + L), head = [], parts = []; let off = 0, tris = 0, hard = 0, open = 0, sides = 0, bev = 0;
  j.m.forEach((m, q) => {
    if (!KEEP[lod].test(m.c) || m.f) return; const v = new Uint8Array(m.n * 20), ix = new Uint8Array(m.i * 4); M.decodeVertexBuffer(v, m.n, 20, d.subarray(m.v[0], m.v[0] + m.v[1])); M.decodeIndexBuffer(ix, m.i, 4, d.subarray(m.x[0], m.x[0] + m.x[1]));
    const u = new Uint16Array(v.buffer), I = new Uint32Array(ix.buffer), n = I.length / 3, W = new Map(), id = new Uint32Array(m.n), P = [];
    // the Basilica's plinth is stood upright when it loads (sandstone() in src/godquad.js): do the same first
    const sr = f.startsWith('Basilica2') && stone.s[f + ':' + q]; if (sr && sr[0] === m.n) { let i = 0; const z = m.s / 65535; for (let k = sr[1]; k < sr[1] + sr[2]; k += 4) { i += runs[k]; for (const e = i + (runs[k + 1] & 32767); i < e; i++) { const y = m.lo[1] + u[i * 10 + 1] * z; if (m.lo[2] + u[i * 10 + 2] * z <= 74 && y >= 0.1 && y <= 0.8) u[i * 10 + 1] = Math.round(((y < 0.15 ? y + 0.52 : 0.67 + (y - 0.15) * 0.34) - m.lo[1]) / z); } } }
    for (let i = 0; i < m.n; i++) { const k = (u[i * 10] * 65536 + u[i * 10 + 1]) * 65536 + u[i * 10 + 2]; let w = W.get(k); if (w === undefined) { W.set(k, w = P.length); P.push([0, 1, 2].map((a) => u[i * 10 + a] / 65535 * m.s)); } id[i] = w; }
    const N = [], E = new Map(), sub = (a, c) => [a[0] - c[0], a[1] - c[1], a[2] - c[2]], dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
    for (let t = 0; t < n; t++) { const T = [0, 1, 2].map((k) => id[I[t * 3 + k]]), [a, c, e] = T.map((k) => P[k]), x = sub(c, a), y = sub(e, a), g = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...g); N.push(l > 1e-9 ? g.map((z) => z / l) : null); if (l <= 1e-9) continue;
      for (let k = 0; k < 3; k++) { const p = T[k], r = T[(k + 1) % 3], key = Math.min(p, r) * 2097152 + Math.max(p, r); let s = E.get(key); if (!s) E.set(key, s = []); s.push([t, k, T[(k + 2) % 3]]); } }
    const bits = new Uint8Array(Math.ceil(n / 2)); let any = 0; const set = (t, k) => { bits[t >> 1] |= 1 << (k + (t & 1) * 4); any++; };
    for (const [key, s] of E) { const p = P[Math.floor(key / 2097152)], r = P[key % 2097152]; if (Math.hypot(...sub(p, r)) < min) continue; sides++; if (s.length === 1) open++; if (s.length < 2 || s.length > 4) continue;
      for (const [t, k] of s) for (const [t2, , o] of s) { if (t === t2) continue; const c = dot(N[t], N[t2]); if (c < 0.77 && c > -0.6 && dot(N[t], sub(P[o], p)) < -0.0015) { set(t, k); break; } } }
    // bevels: from a broad face over narrow facets, all within 35 mm of its edge, to another broad face turned more than 40 degrees outwards
    const low = N.map((g, t) => { if (!g) return 0; const [a, c, e] = [0, 1, 2].map((k) => P[id[I[t * 3 + k]]]), x = sub(c, a), y = sub(e, a), z = sub(e, c), A = Math.hypot(x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]); return A / Math.max(Math.hypot(...x), Math.hypot(...y), Math.hypot(...z)); });
    const nb = (t) => { const o = []; for (let k = 0; k < 3; k++) { const p = id[I[t * 3 + k]], r = id[I[t * 3 + (k + 1) % 3]], s = E.get(Math.min(p, r) * 2097152 + Math.max(p, r)); if (s && s.length < 5) for (const [q] of s) if (q !== t) o.push(q); } return o; }, strip = new Set(), worn = [];
    for (const [key, s] of E) { const p = P[Math.floor(key / 2097152)], r = P[key % 2097152], e = sub(r, p), l = Math.hypot(...e); if (l < min || s.length < 2 || s.length > 4) continue;
      const off = (i) => { const w = sub(P[i], p), h = dot(w, e) / l; return Math.sqrt(Math.max(0, dot(w, w) - h * h)); };
      for (const [t, k] of s) { if (low[t] < 0.035 || bits[t >> 1] >> ((t & 1) * 4) & 1 << k) continue; const seen = new Set([t]), Q = s.map((q) => q[0]).filter((q) => q !== t && low[q] < 0.035 && dot(N[t], N[q]) < 0.996), way = []; let end = 0;
        while (Q.length && way.length < 40) { const q = Q.pop(); if (seen.has(q)) continue; seen.add(q); if (low[q] >= 0.035) { if (dot(N[t], N[q]) < 0.77 && [0, 1, 2].every((j) => dot(N[t], sub(P[id[I[q * 3 + j]]], p)) < 0.002)) end = 1; continue; } if (![0, 1, 2].every((j) => off(id[I[q * 3 + j]]) < 0.035)) continue; way.push(q); Q.push(...nb(q).filter((o) => N[o])); }
        if (end) { worn.push([t, k]); way.forEach((q) => strip.add(q)); } } }
    const cut = (t) => bits[t >> 1] >> ((t & 1) * 4) & 7; for (const t of strip) if (!cut(t)) { bits[t >> 1] |= 8 << ((t & 1) * 4); any++; }
    for (const [t, k] of worn) { const b = bits[t >> 1] >> ((t & 1) * 4) & 15; if ((b & 7) && !(b & 8)) continue; bits[t >> 1] |= (8 | 1 << k) << ((t & 1) * 4); any++; bev++; }
    tris += n; if (any) { hard += any; head.push(q, m.n, m.i, off); parts.push(Buffer.from(bits)); off += bits.length; }
  });
  const h = Buffer.from(new Uint32Array([head.length / 4, ...head]).buffer), out = Buffer.concat([h, ...parts]); fs.writeFileSync(DIR + 'edges/' + f.replace('.hi', ''), out); console.log(f, 'triangles', tris, 'arrises', hard, 'bevelled', bev, 'sides', sides, 'open', open, 'bytes', out.length);
}
