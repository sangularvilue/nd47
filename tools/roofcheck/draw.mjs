// node tools/roofcheck/draw.mjs OUT.bin [THREE_PACKAGE_DIR] [meshopt_decoder.module.js]
// Runs the builders of src/world.js without a browser and writes the highest drawn surface on a grid of half metres over data.bounds: two uint32 (columns, rows), then int16 centimetres
// over DATUM, row 0 in the south; -32768 where nothing is drawn. The baked halls (assets/godquad/*.far.bin) are added if a decoder is given. Halls drawn by modules of their own are listed on the way out.
import fs from 'node:fs'; import path from 'node:path'; import { register } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), [out, three = 'node_modules/three', decoder] = process.argv.slice(2), TH = pathToFileURL(path.resolve(three)).href + '/';
register('data:text/javascript,' + encodeURIComponent(`import fs from 'node:fs';
const T=${JSON.stringify(TH)}, stub='data:text/javascript,'+encodeURIComponent('export default {}; const n=new Proxy(function(){}, {}); export const Effect=class{},EffectAttribute={},BlendFunction={},MeshoptDecoder={};');
export async function resolve(s,c,n){ if(s==='three') return {url:T+'build/three.module.js',format:'module',shortCircuit:true}; if(s.startsWith('three/addons/')){ const u=T+'examples/jsm/'+s.slice(13); return {url:fs.existsSync(new URL(u))?u:stub,format:'module',shortCircuit:true}; } if(!/^[./]|^file:|^node:|^data:/.test(s)) return {url:stub,shortCircuit:true}; return n(s,c); }
export async function load(u,c,n){ if(!/\\/src\\/world\\.js$/.test(u)) return n(u,c); let t=fs.readFileSync(new URL(u),'utf8'); const a=t.indexOf('  const maps = out.maps = new GroundMaps'), b=t.indexOf('  // ---------------- buildings ----------------'); if(a<0||b<0) throw new Error('world.js: the marks round the ground have moved'); return {format:'module',source:t.slice(0,a)+'  const maps = out.maps = globalThis.__any();\\n'+t.slice(b),shortCircuit:true}; }`));
const any = globalThis.__any = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'length' ? 0 : k === Symbol.iterator ? function* () {} : any()), apply: () => any(), construct: () => any(), set: () => true });
Object.assign(globalThis, { document: { createElement: any, createElementNS: any, getElementById: () => null, baseURI: 'http://x/', head: any(), body: any(), addEventListener() {}, querySelector: () => null }, location: { search: '', href: 'http://x/', hash: '' }, addEventListener() {}, innerWidth: 800, innerHeight: 600, Image: class {}, localStorage: any() }); globalThis.window = globalThis.self = globalThis;
const read = (f) => { const b = fs.readFileSync(path.join(root, f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }; globalThis.fetch = async (u) => { const b = read(String(u).replace('http://x/', '').replace(pathToFileURL(root).href + '/', '').split('?')[0]); return { ok: true, json: async () => JSON.parse(Buffer.from(b)), text: async () => Buffer.from(b).toString(), arrayBuffer: async () => b }; };
const imp = (f) => import(pathToFileURL(root + '/src/' + f).href), THREE = await import('three'), { TER, Terrain } = await imp('terrain.js'), data = JSON.parse(Buffer.from(read('data/campus.json')));
TER.t = new Terrain(Uint8Array.from(atob(Buffer.from(read('data/dtm.b64.txt')).toString()), (c) => c.charCodeAt(0)).buffer, data.bounds);
const { buildWorld } = await imp('world.js'), kinds = ['slate', 'tile', 'copper', 'shingle', 'flat', 'lead'], scene = new THREE.Scene();
{ const names = new Set(Object.values(new Function('return ' + fs.readFileSync(root + '/src/godquad.js', 'utf8').match(/const MODELS = (\{[\s\S]*?\n\})/)[1])()).flat()); for (const b of data.buildings) if (names.has(b.n)) b.gq = true; } // the baked halls take the place of these
buildWorld(data, { lite: false, ultra: false, skipTrees: true, scan: null, facade: Array(14).fill({}), siding: {}, wood: {}, roof: Object.fromEntries(kinds.map((k) => [k, {}])) }, scene, {});

const [X0, Y0, X1, Y1] = data.bounds, C = 0.5, W = Math.round((X1 - X0) / C), H = Math.round((Y1 - Y0) / C), G = new Int16Array(W * H).fill(-32768); let tris = 0;
// x east, z south, y up; every centre of a cell that a triangle covers
function lay(ax, ay, az, bx, by, bz, cx, cy, cz) {
  const px = (ax - X0) / C - 0.5, py = (-az - Y0) / C - 0.5, qx = (bx - X0) / C - 0.5, qy = (-bz - Y0) / C - 0.5, rx = (cx - X0) / C - 0.5, ry = (-cz - Y0) / C - 0.5, d = (qx - px) * (ry - py) - (qy - py) * (rx - px); if (Math.abs(d) < 1e-4) return; tris++;
  const i0 = Math.max(0, Math.ceil(Math.min(px, qx, rx))), i1 = Math.min(W - 1, Math.floor(Math.max(px, qx, rx))), j0 = Math.max(0, Math.ceil(Math.min(py, qy, ry))), j1 = Math.min(H - 1, Math.floor(Math.max(py, qy, ry)));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const v = ((i - px) * (ry - py) - (j - py) * (rx - px)) / d, w = ((qx - px) * (j - py) - (qy - py) * (i - px)) / d; if (v < -1e-6 || w < -1e-6 || v + w > 1 + 1e-6) continue; const y = Math.round((ay + v * (by - ay) + w * (cy - ay)) * 100), k = j * W + i; if (y > G[k] && y < 32767) G[k] = y; }
}
scene.updateMatrixWorld(true); const V = new THREE.Vector3(), M = new THREE.Matrix4(), seen = new Set();
scene.traverse((o) => {
  if (!o.isMesh || !o.geometry?.attributes?.position || seen.has(o.geometry)) return; seen.add(o.geometry); const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, many = o.isInstancedMesh ? o.count : 1, q = new Float64Array(9);
  for (let c = 0; c < many; c++) { M.copy(o.matrixWorld); if (o.isInstancedMesh) { const I = new THREE.Matrix4(); o.getMatrixAt(c, I); M.multiply(I); } for (let i = 0; i + 2 < n; i += 3) { for (let k = 0; k < 3; k++) V.fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(M).toArray(q, k * 3); lay(...q); } }
});
if (decoder) {
  const { MeshoptDecoder: D } = await import(pathToFileURL(path.resolve(decoder)).href); await D.ready;
  const { setEdwardAt } = await import(pathToFileURL(path.resolve(root, 'src/signature/sted.js')).href);
  const inZahm = (p) => (p[0] - 19.4) * Math.sin(0.0412241) - (28.5 - p[2]) * Math.cos(0.0412241) <= -40;
  for (const f of fs.readdirSync(root + '/assets/godquad').filter((f) => /\d+\.far\.bin$/.test(f))) { // positions as in src/godquad.js: uint16 steps from a corner
    const b = Buffer.from(read('assets/godquad/' + f)), n = b.readUInt32LE(0), J = JSON.parse(b.subarray(4, 4 + n)), B = b.subarray(4 + n); for (const m of J.m) { if (m.l > 2) continue; const v = new Uint8Array(m.n * 20), ix = new Uint8Array(m.i * 4); D.decodeVertexBuffer(v, m.n, 20, B.subarray(m.v[0], m.v[0] + m.v[1])); D.decodeIndexBuffer(ix, m.i, 4, B.subarray(m.x[0], m.x[0] + m.x[1])); const s = new Uint16Array(v.buffer), I = new Uint32Array(ix.buffer), q = m.s / 65535, at = (k) => [0, 1, 2].map((a) => m.lo[a] + s[k * 10 + a] * q), P = f.startsWith('StEdwards') ? (k) => setEdwardAt(at(k)) : at; const gone = f.startsWith('ZahmCav'); /* Cavanaugh is drawn elsewhere: north.js */ for (let i = 0; i < I.length; i += 3) if (!gone || inZahm(P(I[i]))) lay(...P(I[i]), ...P(I[i + 1]), ...P(I[i + 2])); }
  }
}
fs.writeFileSync(out, Buffer.concat([Buffer.from(new Uint32Array([W, H]).buffer), Buffer.from(G.buffer)])); fs.writeFileSync(out.replace(/\.\w+$/, '') + '.json', JSON.stringify(data.buildings.filter((b) => b.w).map((b) => ({ id: b.id, ax: b.ax, g: b.g, w: b.w, m: b.m, rf: b.rf, o: b.o, hl: b.hl, cut: b.cut, ways: b.ways })))); console.log(`${W} x ${H} cells, ${tris} triangles seen from above, ${(G.reduce((a, v) => a + (v > -32768), 0) / 4e4).toFixed(1)} ha drawn`); process.exit(0);
