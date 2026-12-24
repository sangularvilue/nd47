// Adds a fourth, very coarse level to assets/cars/*.bin for cars some hundred metres away: an index list over the vertices already there.
//   MESHOPT=<dir of the meshoptimizer package> node tools/people/cars_far.mjs [triangles]
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const { MeshoptSimplifier: S } = await import(pathToFileURL(path.join(process.env.MESHOPT, 'meshopt_simplifier.js'))); await S.ready;
const dir = new URL('../../assets/cars/', import.meta.url).pathname, want = +(process.argv[2] || 110), T = { Int16Array, Int8Array, Uint16Array };
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.bin'))) {
  const b = fs.readFileSync(dir + f), n = b.readUInt32LE(0), H = JSON.parse(b.subarray(4, 4 + n)); H.parts.length = 6; const data = b.buffer.slice(b.byteOffset + 4 + n, b.byteOffset + b.length);
  const [P, N, U, , , L] = H.parts.map(([t, o, l]) => new T[t](data, o, l)), pos = Float32Array.from(P, (v) => v / 10000), nv = P.length / 3, at = new Float32Array(nv * 6);
  for (let i = 0; i < nv; i++) { for (let k = 0; k < 3; k++) at[i * 6 + k] = N[i * 4 + k] / 127; at[i * 6 + 3] = U[i * 2] / 65535; at[i * 6 + 4] = U[i * 2 + 1] / 65535; at[i * 6 + 5] = Math.round(N[i * 4 + 3] / 40); }
  let [ix, err] = S.simplifyWithAttributes(new Uint32Array(L), pos, 3, at, 6, [0.15, 0.15, 0.15, 0.6, 0.6, 0.2], null, want * 3, 0.2, ['Permissive', 'Prune']); let how = 'edges';
  if (ix.length > want * 4) { [ix, err] = S.simplifySloppy(new Uint32Array(L), pos, 3, null, want * 3, 0.3); how = 'clusters'; }
  const box = (I) => { const m = [9, 9, 9, -9, -9, -9]; for (const i of I) for (let k = 0; k < 3; k++) { m[k] = Math.min(m[k], pos[i * 3 + k]); m[k + 3] = Math.max(m[k + 3], pos[i * 3 + k]); } return m.map((v) => v.toFixed(2)).join(' '); };
  const end = Math.max(...H.parts.map(([t, o, l]) => o + l * T[t].BYTES_PER_ELEMENT)), at4 = (end + 3) & ~3; H.parts.push(['Uint16Array', at4, ix.length]);
  let h = JSON.stringify(H); while (h.length % 4) h += ' '; const head = Buffer.alloc(4); head.writeUInt32LE(h.length); const body = Buffer.alloc(at4 + ix.length * 2); Buffer.from(data, 0, end).copy(body); Buffer.from(Uint16Array.from(ix).buffer).copy(body, at4);
  fs.writeFileSync(dir + f, Buffer.concat([head, Buffer.from(h), body])); console.log(f, L.length / 3, '->', ix.length / 3, how, 'error', err.toFixed(3), '|', box(L), '|', box(ix));
}
