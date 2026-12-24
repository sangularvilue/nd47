// Where the halls round the God Quad can have foundation beds: the hall models and the quad's paving are painted on a 10 cm plan, then every facade of the
// survey is walked and the open ground in front of the wall is measured. Steps, porches, window wells, walks, trunks and the quad's own beds all end a run; a row of shrubs that stands on bare lawn gets its bed round it.
// Usage: node halls.mjs <meshopt_decoder.module.js> <repository root> [plan.ppm]   ->  assets/planting/halls.json: [{ b, a, u, n, L, dep: [m, ...] every 0.5 m, end: [door at the start, at the end], h }]
import fs from 'fs'; import { pathToFileURL } from 'url'; import { register } from 'node:module';
const [, , dec, root, ppm] = process.argv, { MeshoptDecoder: D } = await import(pathToFileURL(dec)); await D.ready;
register('data:text/javascript,' + encodeURIComponent("export async function resolve(s,c,n){if(s==='three')return{url:'data:text/javascript,export{}',shortCircuit:true};return n(s,c)} export async function load(u,c,n){return u.endsWith('.js')?{format:'module',shortCircuit:true,source:(await import('node:fs')).readFileSync(new URL(u))}:n(u,c)}"));
const data = JSON.parse(fs.readFileSync(root + '/data/campus.json')), quad = JSON.parse(fs.readFileSync(root + '/assets/planting/quad.json')), trees = JSON.parse(fs.readFileSync(root + '/assets/godquad/trees.json'));
const { facades } = await import(pathToFileURL(root + '/src/extras/planting/plan.js'));
// the terrain as src/terrain.js reads it
const raw = Buffer.from(fs.readFileSync(root + '/data/dtm.b64.txt', 'utf8'), 'base64'), W = raw.readUInt32LE(0), H = raw.readUInt32LE(4), med = raw.readFloatLE(8), G = (c, r) => med + raw.readInt16LE(12 + (Math.max(0, Math.min(H - 1, r)) * W + Math.max(0, Math.min(W - 1, c))) * 2) / 10 - 223, [bx, by] = data.dtmBounds || data.bounds;
const memo = new Map(), g3 = (c, r) => { const k = r * W + c; let v = memo.get(k); if (v == null) { v = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) v += G(c + i, r + j) / 9; memo.set(k, v); } return v; };
const ter = (x, y) => { const f = (x - bx) / 2 - 0.5, g = (y - by) / 2 - 0.5, c = Math.floor(f), r = Math.floor(g), u = f - c, v = g - r; return (g3(c, r) * (1 - u) + g3(c + 1, r) * u) * (1 - v) + (g3(c, r + 1) * (1 - u) + g3(c + 1, r + 1) * u) * v; };
// ---- the plan: 1 wall, 2 low (steps, wells, kerbs), 4 paving, 8 mulch, 32 a shrub of the bake
const C = 0.1, X0 = -125, Y0 = -330, NX = 3050, NY = 4150, M = new Uint8Array(NX * NY), set = (x, y, v) => { const i = Math.floor((x - X0) / C), j = Math.floor((y - Y0) / C); if (i >= 0 && j >= 0 && i < NX && j < NY) M[j * NX + i] |= v; }, get = (x, y) => { const i = Math.floor((x - X0) / C), j = Math.floor((y - Y0) / C); return i >= 0 && j >= 0 && i < NX && j < NY ? M[j * NX + i] : 4; };
const paint = (file, fn) => {
  const b = fs.readFileSync(root + '/assets/godquad/' + file), n = b.readUInt32LE(0), P = JSON.parse(b.subarray(4, 4 + n)), B = new Uint8Array(b.subarray(4 + n));
  for (const m of P.m) {
    const v = new Uint8Array(m.n * 20), ix = new Uint8Array(m.i * 4); D.decodeVertexBuffer(v, m.n, 20, B.subarray(m.v[0], m.v[0] + m.v[1])); D.decodeIndexBuffer(ix, m.i, 4, B.subarray(m.x[0], m.x[0] + m.x[1])); const u = new Uint16Array(v.buffer), I = new Uint32Array(ix.buffer), at = (i) => [m.lo[0] + u[i * 10] / 65535 * m.s, -(m.lo[2] + u[i * 10 + 2] / 65535 * m.s), m.lo[1] + u[i * 10 + 1] / 65535 * m.s];
    for (let t = 0; t < I.length; t += 3) { const p = at(I[t]), q = at(I[t + 1]), r = at(I[t + 2]); if (Math.min(p[2], q[2], r[2]) > 8) continue; const d = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]), N = Math.max(1, Math.ceil(Math.max(d(p, q), d(q, r), d(r, p)) / 0.08)); for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) { const a = i / N, e = j / N, f = 1 - a - e, x = p[0] * f + q[0] * a + r[0] * e, y = p[1] * f + q[1] * a + r[1] * e; fn(m.c, x, y, p[2] * f + q[2] * a + r[2] * e); } }
  }
};
for (const f of fs.readdirSync(root + '/assets/godquad')) if (/near\.bin$/.test(f) && f !== 'site.near.bin') paint(f, (c, x, y, h) => { const z = h - ter(x, y); if (z > 0.35 && z < 2.3) set(x, y, 1); else if (z > -0.3 && z <= 0.35) set(x, y, 2); });
paint('site.near.bin', (c, x, y, h) => { const z = h - ter(x, y); if (z < 2.3) set(x, y, c === 'mulch' ? 8 : 4); });
for (const p of quad) for (let a = 0; a < 6.28; a += 0.3) for (const r of [0, 0.35, 0.7]) set(p[1] + r * p[4] * Math.cos(a), p[2] + r * p[4] * Math.sin(a), 32);
const trunks = [...(trees.t || trees), ...data.trees].map((t) => (Array.isArray(t) ? t : [t.x, t.y])).filter((t) => t[0] > X0 && t[0] < X0 + NX * C && t[1] > Y0 && t[1] < Y0 + NY * C);
for (const t of trunks) for (let a = 0; a < 6.28; a += 0.12) for (let r = 0; r < 0.75; r += 0.09) set(t[0] + r * Math.cos(a), t[1] + r * Math.sin(a), 4);
// ---- outdoors: everything the lawn reaches without passing a gap in the walls narrower than 0.6 m
const OUT = new Uint8Array(NX * NY); { const near = new Uint8Array(NX * NY); for (let j = 3; j < NY - 3; j++) for (let i = 3; i < NX - 3; i++) if (M[j * NX + i] & 1) for (let a = -3; a < 4; a++) near.fill(1, (j + a) * NX + i - 3, (j + a) * NX + i + 4);
  const q = [Math.round((20 - X0) / C) + NX * Math.round((-200 - Y0) / C)]; while (q.length) { const k = q.pop(); if (OUT[k] || near[k]) continue; OUT[k] = 1; const i = k % NX; if (i > 0) q.push(k - 1); if (i < NX - 1) q.push(k + 1); if (k >= NX) q.push(k - NX); if (k < NX * (NY - 1)) q.push(k + NX); } }
const outside = (x, y) => OUT[Math.floor((y - Y0) / C) * NX + Math.floor((x - X0) / C)];
// ---- the facades
const NAMES = new Set(['Main Building', 'Basilica of the Sacred Heart', 'Sorin Hall', 'Washington Hall', 'LaFortune Student Center', 'Walsh Hall', 'Crowley Hall of Music', 'Hayes-Healy Center', 'Hurley Hall', 'Knights of Columbus Council Hall', "Saint Edward's Hall", 'Zahm Hall', 'Cavanaugh Hall']), out = [], sum = {};
for (const b of data.buildings) {
  if (!NAMES.has(b.n) || b.part) continue; const doors = data.doors.filter((d) => d[5] === b.id);
  for (const f of facades(b)) {
    if (f.L < 3) continue; const N = Math.floor(f.L / 0.1), wall = new Float32Array(N).fill(NaN), open = new Float32Array(N), why = new Uint8Array(N);
    for (let i = 0; i < N; i++) { const at = (d) => [f.a[0] + f.u[0] * (i + 0.5) * 0.1 + f.n[0] * d, f.a[1] + f.u[1] * (i + 0.5) * 0.1 + f.n[1] * d]; for (let d = 1.6; d > -2; d -= 0.05) if (get(...at(d)) & 1) { wall[i] = d; break; }
      if (Number.isNaN(wall[i])) continue; let d = wall[i] + 0.2, v = 0; while (d < wall[i] + 3.2 && !(v = get(...at(d)) & 15)) d += 0.05; if (v & 1 && d < wall[i] + 0.7) { why[i] = 9; continue; } open[i] = d - wall[i]; why[i] = v; }
    // the bed's back line: the furthest pier within 0.8 m either way; a step in the wall ends the run
    const back = Array.from(wall, (_, i) => { let m = -9; for (let k = -8; k <= 8; k++) { const w = wall[i + k]; if (w > m) m = w; } return m; }), isDoor = (s) => doors.some((d) => { const o = (d[0] - f.a[0]) * f.n[0] + (d[1] - f.a[1]) * f.n[1], e = (d[0] - f.a[0]) * f.u[0] + (d[1] - f.a[1]) * f.u[1]; return Math.abs(o) < 4 && Math.abs(e - s) < 2.6; });
    const ST = 0.5, n = Math.floor(f.L / ST), dep = [], door = []; for (let k = 0; k < n; k++) { let m = 9, w = -9, paved = false; for (let i = k * 5 - 3; i < k * 5 + 8; i++) { if (i < 0 || i >= N) continue; m = Math.min(m, Number.isNaN(wall[i]) || !outside(f.a[0] + f.u[0] * (i + 0.5) * 0.1 + f.n[0] * (wall[i] + 0.6), f.a[1] + f.u[1] * (i + 0.5) * 0.1 + f.n[1] * (wall[i] + 0.6)) ? -99 : wall[i] + open[i]); w = Math.max(w, back[i]); if (why[i] & 6 && open[i] < 1.1) paved = true; } const s = (k + 0.5) * ST, q = isDoor(s); door.push(q || paved); dep.push([q || w < -5 ? 0 : Math.min(2.3, m - w - 0.4), w]); }
    for (let k = 0; k < n;) { if (dep[k][0] < 0.95) { k++; continue; } let j = k; while (j + 1 < n && dep[j + 1][0] >= 0.95 && Math.abs(dep[j + 1][1] - dep[k][1]) < 0.35) j++; const L = (j - k + 1) * ST;
      if (L >= 2.5) { const w = Math.max(...dep.slice(k, j + 1).map((q) => q[1])), near = (i, g) => { for (let q = 1; q <= 5; q++) if (door[i + g * q]) return true; return false; }, r = (v) => +v.toFixed(2);
        out.push({ b: b.id, a: [r(f.a[0] + f.u[0] * k * ST + f.n[0] * w), r(f.a[1] + f.u[1] * k * ST + f.n[1] * w)], u: f.u.map((v) => +v.toFixed(4)), n: f.n.map((v) => +v.toFixed(4)), L, dep: dep.slice(k, j + 1).map((q) => r(q[0] + q[1] - w)), end: [near(k, -1), near(j, 1)], h: f.h }); sum[b.n] = (sum[b.n] || 0) + L;
        for (let s = 0; s < L; s += 0.05) for (let d = 0; d < out.at(-1).dep[Math.min(j - k, Math.floor(s / ST))]; d += 0.05) set(f.a[0] + f.u[0] * (k * ST + s) + f.n[0] * (w + d), f.a[1] + f.u[1] * (k * ST + s) + f.n[1] * (w + d), 16); }
      k = j + 1; }
  }
}
fs.writeFileSync(root + '/assets/planting/halls.json', JSON.stringify(out)); console.log(out.length, 'runs', sum);
if (ppm) { const k = 2, w = NX / k | 0, h = NY / k | 0, B = Buffer.alloc(w * h * 3); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let v = 0; for (let a = 0; a < k; a++) for (let c = 0; c < k; c++) v |= M[(NY - 1 - j * k - a) * NX + i * k + c]; const c = v & 16 ? (v & 13 ? [255, 0, 0] : v & 32 ? [20, 110, 40] : [40, 200, 60]) : v & 1 ? [30, 30, 40] : v & 40 ? [150, 90, 40] : v & 2 ? [240, 170, 60] : v & 4 ? [170, 170, 175] : [225, 240, 215]; B.set(c, (j * w + i) * 3); } for (const d of data.doors) { const i = Math.round((d[0] - X0) / C / k), j = Math.round((NY - (d[1] - Y0) / C) / k); for (let a = -4; a < 5; a++) for (let c = -4; c < 5; c++) if (i + a >= 0 && i + a < w && j + c >= 0 && j + c < h) B.set([0, 80, 255], ((j + c) * w + i + a) * 3); } fs.writeFileSync(ppm, Buffer.concat([Buffer.from(`P6 ${w} ${h} 255\n`), B])); }
