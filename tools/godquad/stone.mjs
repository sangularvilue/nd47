// Finds the old sandstone in the baked halls and writes assets/godquad/stone.bin, which src/godquad.js reads next to the models:
//   which vertices are sandstone (sills, string courses, plinths) and how high each lies in its own stone, and where the rain runs off a sill down the brick below.
//   node tools/godquad/stone.mjs      (needs meshoptimizer; run again after bake.mjs)
import fs from 'fs'; import { MeshoptDecoder as M } from 'meshoptimizer'; await M.ready;
const DIR = new URL('../../assets/godquad/', import.meta.url).pathname;
// colour: every untextured part of that baked colour is stone. Otherwise by shape: lying flat, or a plinth
const HALLS = { Basilica2: { c: 'lime', low: 0.8 }, MainBuilding1: { c: 'lime' }, Washington4: { c: 'plain', col: '74,66,56' }, StEdwards10: { c: 'plain', col: '74,66,56' }, Sorin3: { c: 'plain', col: '71,70,67' }, LaFortune6: { c: 'plain', col: '91,75,71' }, Walsh7: { c: 'lime', stains: 1 }, Crowley8: { c: 'lime', stains: 1 } };
const load = (f) => { const b = fs.readFileSync(DIR + f), L = b.readUInt32LE(0), j = JSON.parse(b.subarray(4, 4 + L)), d = b.subarray(4 + L);
  return j.m.map((m, k) => { const v = new Uint8Array(m.n * 20), ix = new Uint8Array(m.i * 4); M.decodeVertexBuffer(v, m.n, 20, d.subarray(m.v[0], m.v[0] + m.v[1])); M.decodeIndexBuffer(ix, m.i, 4, d.subarray(m.x[0], m.x[0] + m.x[1])); return { m, k, v, u: new Uint16Array(v.buffer), I: new Uint32Array(ix.buffer) }; }); };
const pos = (o, i, q) => o.m.lo[q] + o.u[i * 10 + q] / 65535 * o.m.s, colour = (o, i) => o.v.subarray(i * 20 + 16, i * 20 + 19).join();
function stones(o) { // connected parts, corners welded
  const n = o.m.n, p = new Int32Array(n).map((_, i) => i), f = (a) => { while (p[a] !== a) a = p[a] = p[p[a]]; return a; }, H = new Map(), C = new Map(), of = new Array(n);
  for (let i = 0; i < n; i++) { const k = o.u[i * 10] + ',' + o.u[i * 10 + 1] + ',' + o.u[i * 10 + 2] + ',' + colour(o, i), q = H.get(k); if (q === undefined) H.set(k, i); else p[f(i)] = f(q); }
  for (let i = 0; i < o.I.length; i += 3) { const a = f(o.I[i]); p[f(o.I[i + 1])] = a; p[f(o.I[i + 2])] = a; }
  for (let i = 0; i < n; i++) { const r = f(i); let c = C.get(r); if (!c) C.set(r, c = { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], v: [], col: colour(o, i) }); c.v.push(i); of[i] = c; for (let q = 0; q < 3; q++) { const x = pos(o, i, q); c.lo[q] = Math.min(c.lo[q], x); c.hi[q] = Math.max(c.hi[q], x); } }
  return { C: [...C.values()], of };
}
const flat = (c) => { const s = c.hi.map((x, q) => x - c.lo[q]), l = Math.hypot(s[0], s[2]); return s[1] > 0.05 && s[1] < 0.45 && l > 0.6; };
const out = { v: 1, s: {}, r: {} }, runs = [], rain = [];
for (const [h, H] of Object.entries(HALLS)) for (const lod of ['hi', 'near', 'far']) {
  const file = `${h}.${lod}.bin`, all = load(file), ground0 = Math.min(...all.map((o) => o.m.lo[1])); let sills = [];
  for (const o of all) { if (o.m.c !== H.c) continue; const { C, of } = stones(o);
    const is = (c) => (H.col ? c.col === H.col : flat(c) || (H.low && c.hi[1] < H.low && c.lo[2] < 74)); C.forEach((c) => { c.is = is(c); c.plinth = h !== 'Basilica2' && c.hi[1] - c.lo[1] > 0.45 && c.hi[1] - c.lo[1] < 3.2 && Math.hypot(c.hi[0] - c.lo[0], c.hi[2] - c.lo[2]) > 1.6 && c.lo[1] < ground0 + 2.2; });   // plinth: laid in courses
    if (lod === 'hi') sills.push(...C.filter((c) => c.is && flat(c)));
    if (H.stains) continue;
    const a = runs.length; let last = 0; for (let i = 0; i < o.m.n;) { const c = of[i]; if (!c.is) { i++; continue; } let e = i; while (e < o.m.n && of[e] === c && e - i < 32767) e++; let s = i - last, n = e - i; while (s > 65535) { runs.push(65535, 0, 0, 0); s -= 65535; }
      const q = (y) => Math.round((y - o.m.lo[1]) / o.m.s * 65535); runs.push(s, n | (c.plinth ? 32768 : 0), q(c.lo[1]), q(c.hi[1])); last = i = e; }
    if (runs.length > a) out.s[file + ':' + o.k] = [o.m.n, a, runs.length - a]; }
  if (lod !== 'hi') continue;
  // rain below each sill: rays across to the wall, only plain brick counts
  const G = new Map(), key = (x, z) => Math.floor(x) + ',' + Math.floor(z);
  for (const o of all) for (let i = 0; i < o.I.length; i += 3) { const t = [0, 1, 2].map((k) => [0, 1, 2].map((q) => pos(o, o.I[i + k], q))); t.c = o.m.c; const x0 = Math.min(...t.map((p) => p[0])), x1 = Math.max(...t.map((p) => p[0])), z0 = Math.min(...t.map((p) => p[2])), z1 = Math.max(...t.map((p) => p[2]));
    for (let x = Math.floor(x0); x <= Math.floor(x1); x++) for (let z = Math.floor(z0); z <= Math.floor(z1); z++) { const k = x + ',' + z; let g = G.get(k); if (!g) G.set(k, g = []); g.push(t); } }
  const cast = (x, y, z, dx, dz, far) => { let best = far, c = null; const seen = new Set(); for (let s = 0; s <= far + 0.5; s += 0.5) seen.add(key(x + dx * Math.min(s, far), z + dz * Math.min(s, far)));
    for (const k of seen) for (const [a, b, d] of G.get(k) || []) { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], h1 = -dz * f[1], h2 = dz * f[0] - dx * f[2], h3 = dx * f[1], A = e[0] * h1 + e[1] * h2 + e[2] * h3; if (Math.abs(A) < 1e-9) continue;
      const s = [x - a[0], y - a[1], z - a[2]], u = (s[0] * h1 + s[1] * h2 + s[2] * h3) / A; if (u < 0 || u > 1) continue; const q = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], w = (dx * q[0] + dz * q[2]) / A; if (w < 0 || u + w > 1) continue; const t = (f[0] * q[0] + f[1] * q[1] + f[2] * q[2]) / A; if (t > 1e-4 && t < best) { best = t; c = G.get(k).find((T) => T[0] === a)?.c; } }
    return c === 'brick' ? best : null; };
  const o0 = all.find((o) => o.m.c === H.c), first = rain.length; let ground = Math.min(...all.map((o) => o.m.lo[1]));
  // vertex positions of every sill, for its long axis
  sills = []; for (const o of all) if (o.m.c === H.c) for (const c of stones(o).C) if ((H.col ? c.col === H.col : true) && flat(c)) sills.push([o, c]);
  for (const [o, c] of sills) {
    let mx = 0, mz = 0, xx = 0, zz = 0, xz = 0; const P = c.v.map((i) => [pos(o, i, 0), pos(o, i, 2)]); for (const [x, z] of P) { mx += x / P.length; mz += z / P.length; } for (const [x, z] of P) { xx += (x - mx) ** 2; zz += (z - mz) ** 2; xz += (x - mx) * (z - mz); }
    const th = 0.5 * Math.atan2(2 * xz, xx - zz), ax = Math.cos(th), az = Math.sin(th); let a0 = 1e9, a1 = -1e9, n0 = 1e9, n1 = -1e9; for (const [x, z] of P) { const a = (x - mx) * ax + (z - mz) * az, n = -(x - mx) * az + (z - mz) * ax; a0 = Math.min(a0, a); a1 = Math.max(a1, a); n0 = Math.min(n0, n); n1 = Math.max(n1, n); }
    if (a1 - a0 < 0.5 || n1 - n0 > 0.8 || c.lo[1] < ground + 0.9 || (h === 'Basilica2' && mz > 70)) continue;   // the Basilica's front is drawn by src/extras/basilica_front.js
    for (const s of [1, -1]) { const nx = -az * s, nz = ax * s, N1 = s > 0 ? n1 : -n0, dep = n1 - n0; // look back at the wall from just in front of the sill
      const n = Math.max(3, Math.min(60, Math.ceil((a1 - a0) / 0.25))), at = (a, y) => { const x = mx + ax * a + nx * (N1 + 0.3), z = mz + az * a + nz * (N1 + 0.3), t = cast(x, y, z, -nx, -nz, 0.3 + dep + 0.05); return t == null || t < 0.31 ? null : N1 + 0.3 - t; };
      const drop = (a) => { const w = at(a, c.lo[1] - 0.05); if (w == null) return null; let d = 0.05; for (const y of [0.2, 0.4, 0.6, 0.8, 1.05, 1.3, 1.6]) { const q = at(a, c.lo[1] - y); if (q == null || Math.abs(q - w) > 0.006) break; d = y; } return [w, d]; };
      let run = null; const flush = () => { if (run && run.b - run.a > 0.35 && run.d >= 0.2) { const m = (run.a + run.b) / 2, x = mx + ax * m + nx * run.w, z = mz + az * m + nz * run.w; rain.push(x, c.lo[1], z, Math.atan2(nx, nz), run.b - run.a, run.d); } run = null; };
      for (let i = 0; i <= n; i++) { const a = a0 + 0.02 + (a1 - a0 - 0.04) * i / n, r = drop(a); if (!r) { flush(); continue; } if (run && Math.abs(r[0] - run.w) < 0.006 && Math.abs(r[1] - run.d) < 0.45 && a - run.a < 6) { run.b = a; run.d = Math.min(run.d, r[1]); } else { flush(); run = { a, b: a, w: r[0], d: r[1] }; } } flush(); } }
  out.r[h] = [first / 6, (rain.length - first) / 6];
}
const head = Buffer.from(JSON.stringify(out)), pad = Buffer.alloc((4 - (head.length & 3)) & 3, 32), len = Buffer.alloc(4); len.writeUInt32LE(head.length + pad.length); const R = Buffer.from(new Uint16Array(runs).buffer), rp = Buffer.alloc((4 - (R.length & 3)) & 3);
const two = Buffer.alloc(4); two.writeUInt32LE(R.length + rp.length); fs.writeFileSync(DIR + 'stone.bin', Buffer.concat([len, two, head, pad, R, rp, Buffer.from(new Float32Array(rain).buffer)]));
console.log(out, 'runs', runs.length / 4, 'rain', rain.length / 6, fs.statSync(DIR + 'stone.bin').size);
