// Where the God Quad's beds lie: the bark sheets of the baked quad painted on a 25 cm plan, for the crowd to keep out of.
// Usage: node beds.mjs <meshopt_decoder.module.js> <repository root>  ->  assets/planting/beds.json: { c, x, y, rows: [[from, to, from, to, ...] cells, ...] south to north }
import fs from 'fs'; import { pathToFileURL } from 'url';
const [, , dec, root] = process.argv, { MeshoptDecoder: D } = await import(pathToFileURL(dec)); await D.ready;
const c = 0.25, x0 = -125, y0 = -330, NX = 1220, NY = 1660, M = new Uint8Array(NX * NY), b = fs.readFileSync(root + '/assets/godquad/site.near.bin'), n = b.readUInt32LE(0), P = JSON.parse(b.subarray(4, 4 + n)), B = new Uint8Array(b.subarray(4 + n)); let area = 0;
for (const m of P.m) {
  if (m.c !== 'mulch') continue;
  const v = new Uint8Array(m.n * 20), ix = new Uint8Array(m.i * 4); D.decodeVertexBuffer(v, m.n, 20, B.subarray(m.v[0], m.v[0] + m.v[1])); D.decodeIndexBuffer(ix, m.i, 4, B.subarray(m.x[0], m.x[0] + m.x[1]));
  const u = new Uint16Array(v.buffer), I = new Uint32Array(ix.buffer), at = (i) => [(m.lo[0] + u[i * 10] / 65535 * m.s - x0) / c, (-(m.lo[2] + u[i * 10 + 2] / 65535 * m.s) - y0) / c];
  for (let t = 0; t < I.length; t += 3) {
    const p = at(I[t]), q = at(I[t + 1]), r = at(I[t + 2]), A = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]); area += Math.abs(A) / 2 * c * c;
    const N = Math.max(1, Math.ceil(Math.max(Math.hypot(p[0] - q[0], p[1] - q[1]), Math.hypot(q[0] - r[0], q[1] - r[1]), Math.hypot(r[0] - p[0], r[1] - p[1])) * 2.5));
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) { const a = i / N, e = j / N, f = 1 - a - e, x = Math.floor(p[0] * f + q[0] * a + r[0] * e), y = Math.floor(p[1] * f + q[1] * a + r[1] * e); if (x >= 0 && y >= 0 && x < NX && y < NY) M[y * NX + x] = 1; }
  }
}
const rows = []; let on = 0; for (let j = 0; j < NY; j++) { const r = []; for (let i = 0; i <= NX; i++) { const v = i < NX && M[j * NX + i]; if (v) on++; if (!!v !== (r.length % 2 === 1)) r.push(i); } rows.push(r); }
let a = rows.findIndex((r) => r.length), z = rows.length; while (!rows[z - 1].length) z--;
fs.writeFileSync(root + '/assets/planting/beds.json', JSON.stringify({ c, x: x0, y: y0 + a * c, rows: rows.slice(a, z) })); console.log('sheets', area.toFixed(0), 'm2 of triangles, plan', (on * c * c).toFixed(0), 'm2, rows', z - a, 'from y', y0 + a * c, 'to', y0 + z * c);
