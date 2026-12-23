// node pack.mjs WORK OUT name... : three levels of detail per statue, quantised to 16 bytes a vertex and compressed with meshoptimizer.
// File: u32 header length, JSON header, then the encoded vertex and index buffers. Vertex: u16 x 3 position, u8 occlusion, u8 curvature, i16 x 2 octahedral normal, 4 spare -> 12 bytes.
import fs from 'fs'; import { MeshoptSimplifier as S, MeshoptEncoder as E } from 'meshoptimizer';
await S.ready; await E.ready; const [, , W, OUT, ...names] = process.argv, TRIS = [90000, 16000, 2600];
for (const n of names) {
  const b = fs.readFileSync(`${W}/${n}.raw`), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), [nv, nf] = new Uint32Array(ab, 0, 2); let o = 8; const V = new Float32Array(ab, o, nv * 3); o += nv * 12; const N = new Float32Array(ab, o, nv * 3); o += nv * 12; const A = new Float32Array(ab, o, nv * 2); o += nv * 8; let idx = new Uint32Array(ab, o, nf * 3);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], V[i * 3 + k]); hi[k] = Math.max(hi[k], V[i * 3 + k]); }
  const sc = Math.max(...hi.map((v, k) => v - lo[k])), blobs = [], lods = []; let err = [];
  for (const T of TRIS) {
    const [q, e] = S.simplifyWithAttributes(idx, V, 3, N, 3, [0.35, 0.35, 0.35], null, Math.min(T * 3, idx.length), 0.05, T < 5000 ? ['Prune'] : []); idx = q; const re = q.slice(), [map, cnt] = E.reorderMesh(re, true, true);
    const vb = new Uint8Array(cnt * 12), dv = new DataView(vb.buffer);
    for (let i = 0; i < map.length; i++) { const j = map[i]; if (j === 0xffffffff) continue; for (let k = 0; k < 3; k++) dv.setUint16(j * 12 + k * 2, Math.round((V[i * 3 + k] - lo[k]) / sc * 65535), true); dv.setUint8(j * 12 + 6, Math.round(A[i * 2] * 255)); dv.setUint8(j * 12 + 7, Math.round(A[i * 2 + 1] * 255));
      let [x, y, z] = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]; const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= s; y /= s; if (z < 0) { const t = x; x = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(t)) * (y < 0 ? -1 : 1); } dv.setInt16(j * 12 + 8, Math.round(x * 4095) * 8, true); dv.setInt16(j * 12 + 10, Math.round(y * 4095) * 8, true); }
    const ev = E.encodeVertexBufferLevel(vb, cnt, 12, 2, 0), ei = E.encodeIndexBuffer(new Uint8Array(re.buffer, re.byteOffset, re.byteLength), re.length, 4); lods.push({ v: cnt, i: re.length, vl: ev.length, il: ei.length }); blobs.push(ev, ei); err.push(+(e * sc).toFixed(4));
  }
  const h = Buffer.from(JSON.stringify({ lo: lo.map((v) => +v.toFixed(5)), s: +sc.toFixed(6), lods })), pad = Buffer.alloc((4 - (h.length % 4)) % 4, 32), len = Buffer.alloc(4); len.writeUInt32LE(h.length + pad.length); fs.writeFileSync(`${OUT}/${n}.bin`, Buffer.concat([len, h, pad, ...blobs.map((x) => Buffer.from(x))])); console.log(n, lods.map((l) => l.i / 3 + ' tris'), 'err', err, (fs.statSync(`${OUT}/${n}.bin`).size / 1024 | 0) + ' KB');
}
