// node halls.mjs <repo> <out>: top heights of the hand-built God Quad halls on the 1 m grid of scene.py (float32, -999 = nothing)
import fs from 'node:fs';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const [, , repo, out] = process.argv, D = JSON.parse(fs.readFileSync(repo + '/data/campus.json')), [X0, Y0, X1, Y1] = D.bounds, W = X1 - X0, H = Y1 - Y0, T = new Float32Array(W * H).fill(-999);
await MeshoptDecoder.ready;
for (const f of fs.readdirSync(repo + '/assets/godquad').filter((n) => /\.far\.bin$/.test(n) && !/^site/.test(n))) {
  const b = fs.readFileSync(`${repo}/assets/godquad/${f}`), n = b.readUInt32LE(0), p = JSON.parse(b.subarray(4, 4 + n)), d = new Uint8Array(b.subarray(4 + n)); let tris = 0;
  for (const m of p.m) {
    if (m.f || m.l !== 2) continue;
    const v = new Uint8Array(m.n * 20), ix = new Uint8Array(m.i * 4);
    MeshoptDecoder.decodeVertexBuffer(v, m.n, 20, d.subarray(m.v[0], m.v[0] + m.v[1])); MeshoptDecoder.decodeIndexBuffer(ix, m.i, 4, d.subarray(m.x[0], m.x[0] + m.x[1]));
    const u = new Uint16Array(v.buffer), I = new Uint32Array(ix.buffer), q = m.s / 65535, P = (i) => [m.lo[0] + u[i * 10] * q - X0, -(m.lo[2] + u[i * 10 + 2] * q) - Y0, m.lo[1] + u[i * 10 + 1] * q];
    for (let t = 0; t < I.length; t += 3) {
      const a = P(I[t]), b2 = P(I[t + 1]), c = P(I[t + 2]), x0 = Math.max(0, Math.ceil(Math.min(a[0], b2[0], c[0]) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(a[0], b2[0], c[0]) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(a[1], b2[1], c[1]) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(a[1], b2[1], c[1]) - 0.5));
      const den = (b2[1] - c[1]) * (a[0] - c[0]) + (c[0] - b2[0]) * (a[1] - c[1]); if (Math.abs(den) < 1e-9) continue;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5 - c[0], py = y + 0.5 - c[1], s = ((b2[1] - c[1]) * px + (c[0] - b2[0]) * py) / den, r = ((c[1] - a[1]) * px + (a[0] - c[0]) * py) / den; if (s < -1e-4 || r < -1e-4 || s + r > 1.0001) continue; const z = s * a[2] + r * b2[2] + (1 - s - r) * c[2], k = y * W + x; if (z > T[k]) T[k] = z; }
      tris++;
    }
  }
  console.log(f, tris);
}
fs.writeFileSync(out, Buffer.from(T.buffer));
