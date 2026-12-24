// node tools/people/soles.mjs   every avatar in every clip and at every level of detail: how far the lowest point of the shoes is from the ground (mm).
// Standing clips are judged by their worst frame, walks by the middle of their frames (a toe pushes off and may dip for a moment).
import fs from 'node:fs';
const DIR = new URL('../../assets/people/', import.meta.url).pathname, T = { Int16Array, Int8Array, Uint16Array, Uint8Array, Float32Array, Uint32Array };
const read = (f) => { const b = fs.readFileSync(f), a = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), n = new DataView(a).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(a, 4, n))); h.data = h.parts.map(([t, o, l]) => new T[t](a, 4 + n + o, l)); return h; };
let bad = 0, n = 0; const A = {}; for (const id of ['m', 'f', 'cm', 'cf']) A[id] = read(`${DIR}anim_${id}.bin`); const all = [];
for (const f of fs.readdirSync(DIR).filter((f) => /^\w+_(Male|Female)_\w+\.bin$|^(Male|Female)_\w+\.bin$/.test(f))) {
  const id = (/Child/.test(f) ? 'c' : '') + (/Female/.test(f) ? 'f' : 'm'), B = read(DIR + f), [D] = A[id].data, nb = A[id].bones, [P, , , J, W, K, ...lods] = B.data; const res = [];
  lods.forEach((ix, l) => { const use = [...new Set(ix)].filter((i) => K[i * 4] < 1 && P[i * 3 + 2] / 12000 < 0.16), low = Math.min(...use.map((i) => P[i * 3 + 2])) / 12000, V = use.filter((i) => P[i * 3 + 2] / 12000 < low + 0.03);
    for (const c of A[id].clips) { const lows = []; for (let r = 0; r < c.frames; r += 2) { let m = 9; for (const i of V) { let y = 0, w = 0; for (let k = 0; k < 4; k++) { const g = W[i * 4 + k]; if (!g) continue; w += g; const q = ((c.row + r) * nb + J[i * 4 + k]) * 7; let x = D[q], Y = D[q + 1], z = D[q + 2], R = D[q + 3]; const N = 1 / Math.hypot(x, Y, z, R); x *= N; Y *= N; z *= N; R *= N; const a = P[i * 3] / 12000, b = P[i * 3 + 1] / 12000, e = P[i * 3 + 2] / 12000, tx = 2 * (Y * e - z * b), ty = 2 * (z * a - x * e), tz = 2 * (x * b - Y * a); y += g * (b + R * ty + z * tx - x * tz + D[q + 5] / 8191); } m = Math.min(m, y / w); } lows.push(m * 1000); }
      lows.sort((a, b) => a - b); const mid = lows[lows.length >> 1], lo = lows[0], hi = lows.at(-1); res.push([l, c.name, mid, lo, hi, !!c.speed]); } });
  const q = res.map((r) => (Math.abs(r[5] || Math.abs(r[3]) < Math.abs(r[4]) ? (r[5] ? r[2] : r[4]) : r[3]))), over = res.filter((_, i) => q[i] > 12).sort((a, b) => Math.abs(b[2]) - Math.abs(a[2])); n += res.length; bad += over.length;
  const by = lods.map((_, l) => { const s = res.filter((r) => r[0] === l && !r[5]).map((r) => r[2]); return (s.reduce((a, b) => a + b, 0) / s.length).toFixed(0); }); console.log(f.replace('.bin', '').padEnd(24), `level means ${by.join(' / ')} mm; beyond 12 mm: ${over.length} of ${res.length}`, over.slice(0, 3).map((r) => `${r[1]}@${r[0]} ${r[2].toFixed(0)} (${r[3].toFixed(0)}..${r[4].toFixed(0)})`).join(', '));
}
console.log(bad, 'of', n, 'beyond 12 mm'); process.exit(0);
