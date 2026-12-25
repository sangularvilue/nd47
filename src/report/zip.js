// ZIP files without a library: writes stored entries (JPEGs do not shrink), reads stored and deflated ones.
const TABLE = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
export function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

// files: [{ name, data: Uint8Array | string, time: Date }]
export function writeZip(files) {
  const enc = new TextEncoder(), parts = [], dir = []; let at = 0, dirSize = 0;
  if (files.length > 65000) throw new Error('too many files for one ZIP');
  for (const f of files) {
    const name = enc.encode(f.name), d = typeof f.data === 'string' ? enc.encode(f.data) : f.data, t = f.time || new Date(), crc = crc32(d);
    if (at + d.length > 4e9) throw new Error('more than 4 GB, too large for one ZIP');
    const time = (t.getHours() << 11) | (t.getMinutes() << 5) | (t.getSeconds() >> 1), date = (Math.max(0, t.getFullYear() - 1980) << 9) | ((t.getMonth() + 1) << 5) | t.getDate();
    const fields = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x0800, true); /* names in UTF-8 */ v.setUint16(o + 6, time, true); v.setUint16(o + 8, date, true); v.setUint32(o + 10, crc, true); v.setUint32(o + 14, d.length, true); v.setUint32(o + 18, d.length, true); v.setUint16(o + 22, name.length, true); };
    const head = new DataView(new ArrayBuffer(30)); head.setUint32(0, 0x04034b50, true); fields(head, 4);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); fields(c, 6); c.setUint32(42, at, true);
    parts.push(head.buffer, name, d); dir.push(c.buffer, name); at += 30 + name.length + d.length; dirSize += 46 + name.length;
  }
  const end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, dirSize, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...dir, end.buffer], { type: 'application/zip' });
}

// → Map name → async () => Uint8Array. Nothing is unpacked before it is asked for, and never more than `most` bytes of it.
export function readZip(buffer, most = 64e6) {
  const b = new Uint8Array(buffer), v = new DataView(buffer), out = new Map(), bad = () => new Error('this is not a ZIP file that can be read'); let e = b.length - 22;
  while (e >= 0 && e > b.length - 65600 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0 || v.getUint32(e, true) !== 0x06054b50) throw bad();
  let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true), dec = new TextDecoder();
  for (let i = 0; i < n; i++) {
    if (p + 46 > b.length || v.getUint32(p, true) !== 0x02014b50) throw bad();
    const how = v.getUint16(p + 10, true), crc = v.getUint32(p + 16, true), size = v.getUint32(p + 20, true), full = v.getUint32(p + 24, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), name = dec.decode(b.subarray(p + 46, p + 46 + nl));
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    out.set(name, async () => {
      if (full > most || at + 30 > b.length || v.getUint32(at, true) !== 0x04034b50) throw bad();
      const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = b.subarray(from, from + size); let d = raw;
      if (how === 8) d = await inflate(raw, full); else if (how !== 0) throw bad();
      if (d.length !== full || crc32(d) !== crc) throw new Error(name + ' is damaged');
      return d;
    });
  }
  return out;
}
async function inflate(raw, full) {
  if (typeof DecompressionStream === 'undefined') throw new Error('this browser cannot unpack a compressed ZIP');
  const r = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), out = new Uint8Array(full); let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; if (n + value.length > full) { r.cancel(); throw new Error('damaged ZIP'); } out.set(value, n); n += value.length; }
  return out.subarray(0, n);
}
