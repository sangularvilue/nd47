// The God Quad's own beds: reads the baked planting (assets/godquad/plants.bin) and writes where each plant stands, how wide and how tall it is,
// to assets/planting/quad.json. src/extras/planting.js grows real plants there, and src/godquad.js no longer draws the bake.
// Usage: node quad.mjs <three/examples/jsm/libs/meshopt_decoder.module.js> <assets/godquad/plants.bin> <assets/planting/quad.json> <assets/godquad/site.near.bin>
import fs from 'fs'; import { pathToFileURL } from 'url';
const [, , dec, src, out, site] = process.argv, { MeshoptDecoder: D } = await import(pathToFileURL(dec)); await D.ready;
const b = fs.readFileSync(src), n = b.readUInt32LE(0), P = JSON.parse(b.subarray(4, 4 + n)), B = new Uint8Array(b.subarray(4 + n)), R = (v, k = 2) => +v.toFixed(k), plants = [];
const hash = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };

// ---- the clipped balls: one merged mesh of cores, taken apart again ----
const balls = [];
for (const m of P.m) {
  if (m.c !== 'd79') continue; const v = new Uint8Array(m.n * 20), ix = new Uint8Array(m.i * 4);
  D.decodeVertexBuffer(v, m.n, 20, B.subarray(m.v[0], m.v[0] + m.v[1])); D.decodeIndexBuffer(ix, m.i, 4, B.subarray(m.x[0], m.x[0] + m.x[1]));
  const u = new Uint16Array(v.buffer), I = new Uint32Array(ix.buffer), p = Array.from({ length: m.n }, (_, i) => [0, 1, 2].map((k) => m.lo[k] + u[i * 10 + k] / 65535 * m.s)), par = p.map((_, i) => i), f = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; }, seen = new Map();
  p.forEach((q, i) => { const h = q.map((e) => Math.round(e * 100)).join(); if (seen.has(h)) par[f(i)] = f(seen.get(h)); else seen.set(h, i); }); for (let t = 0; t < I.length; t += 3) { par[f(I[t + 1])] = f(I[t]); par[f(I[t + 2])] = f(I[t]); }
  const C = new Map(); p.forEach((q, i) => { const r = f(i); (C.get(r) || C.set(r, []).get(r)).push(q); });
  for (const c of C.values()) { const lo = [0, 1, 2].map((k) => Math.min(...c.map((q) => q[k]))), hi = [0, 1, 2].map((k) => Math.max(...c.map((q) => q[k]))); balls.push({ x: (lo[0] + hi[0]) / 2, y: -(lo[2] + hi[2]) / 2, d: (hi[0] - lo[0] + hi[2] - lo[2]) / 2, lo: lo[1], hi: hi[1] }); }
}
// balls piled on one spot are an upright evergreen; the others go bed by bed, one kind to a bed. The core sat 0.1 m inside its leaves.
const beds = []; for (const q of balls) { const hit = beds.filter((c) => c.some((e) => Math.hypot(e.x - q.x, e.y - q.y) < 3.2)), nu = [q]; for (const c of hit) { nu.push(...c); beds.splice(beds.indexOf(c), 1); } beds.push(nu); }
for (const c of beds) {
  if (c.length > 8 && Math.max(...c.map((q) => Math.hypot(q.x - c[0].x, q.y - c[0].y))) < 0.4) { const lo = Math.min(...c.map((q) => q.lo)), hi = Math.max(...c.map((q) => q.hi)); plants.push(['cone', R(c[0].x), R(c[0].y), R(hash(c[0].x, 1) * 6.283), 1.1, R((hi - lo + 0.25) / 2.15)]); continue; }
  const big = c.filter((q) => q.d > 0.68).length > c.length / 2, r = hash(Math.round(c[0].x / 3), Math.round(c[0].y / 3)), cx = c.reduce((s, q) => s + q.x, 0) / c.length, cy = c.reduce((s, q) => s + q.y, 0) / c.length, church = Math.hypot(cx + 43, cy + 85) < 14;
  if (big && church) { // beside the Basilica's front: yew, viburnum and box of different heights, two of each three grown into each other
    const w = cx < -43, mix = w ? [['round', 1.22, 1.16, 0.46], ['viburnum', 1.18, 1.26, 0], ['dome', 1.0, 0.82, 0]] : [['dome', 1.16, 0.98, 0.2], ['viburnum', 1.24, 1.32, -0.3], ['round', 1.08, 1.0, 0]];
    [...c].sort((a, b) => a.x - b.x).forEach((q, i) => { const [t, k, tall, dx] = mix[i % 3]; plants.push([t, R(q.x + dx), R(q.y + (hash(q.x, q.y) - 0.5) * 0.3), R(hash(q.y, q.x) * 6.283), k, tall]); }); continue; }
  const kind = !big ? 'ball' : r < 0.42 ? 'round' : r < 0.74 ? 'dome' : 'viburnum', dia = { ball: 0.84, round: 1.3, dome: 1.25, viburnum: 1.4 };
  for (const q of c) { const t = q.d < 0.68 ? 'ball' : kind, h = hash(q.x, q.y), D2 = q.d + 0.2; plants.push([t, R(q.x), R(q.y), R(h * 6.283), R(D2 / dia[t] * (0.96 + 0.08 * h)), R(D2 / dia[t] * (0.93 + 0.12 * hash(q.y, q.x)))]); }
}
// ---- the instanced plants: only their places are used ----
const thin = (list, gap) => { const o = []; for (const q of list) if (!o.some((e) => Math.hypot(e[0] - q[0], e[1] - q[1]) < gap)) o.push(q); return o; }, places = (i) => { const o = [], M = P.m[i].inst; for (let k = 0; k < M.length; k += 16) o.push([M[k + 12], -M[k + 14], Math.hypot(M[k], M[k + 1], M[k + 2])]); return o; };
const add = (type, idx, k, { gap = 0, tint } = {}) => { for (const [x, y, s] of thin(idx.flatMap(places), gap)) { const h = hash(x, y), e = k * s * (0.95 + 0.1 * h); plants.push([type, R(x), R(y), R(h * 6.283), R(e), R(e * (0.96 + 0.08 * hash(y, x))), ...(tint ? [tint(x, y)] : [])]); } };
if (!/Boxwood/.test(P.m[15].name) || !/Lavender/.test(P.m[28].name) || !/Tulip/.test(P.m[32].name)) throw new Error('the bake has changed: check the mesh numbers');
add('cover', [0], 0.95); add('hosta', [1, 4, 6, 9, 12], 1); add('dome', [15, 17, 19], 1.03); add('ball', [21, 22, 23], 0.7, { gap: 0.4 }); add('pansy', [25, 26, 27], 0.95, { gap: 0.36 }); add('viburnum', [24], 0.85);
add('lavender', [28, 30], 1, { gap: 0.42 });
add('mum', [32, 34, 36], 0.98, { gap: 0.44, tint: (x) => (x > 26.5 ? 1 : 2) }); // the bake has tulips; in October the beds hold mums, gold and white
// the two wide beds at the south end of the middle walk are bare in the bake: for the season they get drifts of mums, a colour to a drift, with bark showing between
{ const b2 = fs.readFileSync(site), n2 = b2.readUInt32LE(0), S = JSON.parse(b2.subarray(4, 4 + n2)), B2 = new Uint8Array(b2.subarray(4 + n2)), T = [], E = new Map(), K = (p) => Math.round(p[0] * 100) + ',' + Math.round(p[1] * 100);
  for (const m of S.m) { if (m.c !== 'mulch') continue; const v = new Uint8Array(m.n * 20), ix = new Uint8Array(m.i * 4); D.decodeVertexBuffer(v, m.n, 20, B2.subarray(m.v[0], m.v[0] + m.v[1])); D.decodeIndexBuffer(ix, m.i, 4, B2.subarray(m.x[0], m.x[0] + m.x[1])); const u = new Uint16Array(v.buffer), I = new Uint32Array(ix.buffer), p = (i) => [m.lo[0] + u[i * 10] / 65535 * m.s, -(m.lo[2] + u[i * 10 + 2] / 65535 * m.s)]; for (let i = 0; i < I.length; i += 3) { const t = [p(I[i]), p(I[i + 1]), p(I[i + 2])]; if (t[0][1] < -104 && t[0][1] > -127 && t[0][0] > 12 && t[0][0] < 34) T.push(t); } }
  for (const t of T) for (let k = 0; k < 3; k++) { const a = t[k], c = t[(k + 1) % 3], q = [K(a), K(c)].sort().join(); E.set(q, E.has(q) ? null : [a, c]); } const rim = [...E.values()].filter(Boolean), dist = (x, y) => Math.min(...rim.map(([a, c]) => { const ex = c[0] - a[0], ey = c[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t); })), inside = (x, y) => T.some(([a, c, e]) => { const s = (p, q) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]), i = s(a, c), j = s(c, e), k = s(e, a); return (i >= 0 && j >= 0 && k >= 0) || (i <= 0 && j <= 0 && k <= 0); }), row = plants.filter((p) => p[0] === 'dome'); let n = 0;
  for (let j = 0; j < 40; j++) for (let i = 0; i < 34; i++) { const x = 12 + (i + (j % 2) * 0.5) * 0.68 + (hash(i, j) - 0.5) * 0.34, y = -127 + j * 0.6 + (hash(j, i) - 0.5) * 0.3; if (!inside(x, y)) continue; const e = dist(x, y); if (e < 0.55 || row.some((p) => Math.hypot(p[1] - x, p[2] - y) < 1.15)) continue;
    const w = y + 0.55 * Math.abs(x - 22.6) + 0.7 * Math.sin(x * 0.9 + 1) , f = ((w + 200) % 3.4) / 3.4, c = Math.floor((w + 200) / 3.4) % 3; if (f > 0.6 || hash(x * 3, y) < 0.07) continue; const h = hash(x, y); plants.push(['mum', R(x), R(y), R(h * 6.283), R(0.8 + 0.42 * h), R(0.78 + 0.34 * hash(y, x)), [1, 3, 2][c]]); n++; }
  console.log('mums in the wide beds', n); }
// the rows of box along the walks: heights that wander from bush to bush, and a lower, rounder one where a row ends
{ const row = plants.filter((p) => p[0] === 'dome'), near = row.map((p) => row.filter((q) => q !== p && Math.hypot(q[1] - p[1], q[2] - p[2]) < 1.55).length);
  row.forEach((p, i) => { const h = hash(p[1] * 1.7, p[2]), wave = Math.sin(p[2] * 0.9 + p[1]) * 0.05; if (near[i] === 1) { p[4] = R(p[4] * 0.93); p[5] = R(p[5] * (0.76 + 0.08 * h)); } else if (near[i] > 1) { p[4] = R(p[4] * (0.97 + 0.12 * h)); p[5] = R(p[5] * (0.92 + 0.16 * h + wave)); } }); }
fs.writeFileSync(out, JSON.stringify(plants)); const n2 = {}; for (const p of plants) n2[p[0]] = (n2[p[0]] || 0) + 1; console.log(n2, plants.length, fs.statSync(out).size);
