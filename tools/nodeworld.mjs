// The campus built in plain node, for checks that need its walls, doors, beds and drawn triangles but no picture: data, terrain and builders are the real ones,
// three.js and whatever only makes materials, ground pictures and water are dummies. Fails loudly when a builder throws. About ten seconds.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { register } from 'node:module';
const ROOT = path.resolve(new URL('..', import.meta.url).pathname), any = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : k === Symbol.iterator ? function* () {} : any()), apply: () => any(), construct: () => any(), set: () => true });
globalThis.__any = any;
// 8-bit RGB(A) pictures without interlacing
function png(f) { const b = fs.readFileSync(f), w = b.readUInt32BE(16), h = b.readUInt32BE(20), n = b[25] === 6 ? 4 : 3, z = []; if (b[24] !== 8 || b[28] || (b[25] !== 2 && b[25] !== 6)) throw new Error('png kind ' + f);
  for (let i = 8; i < b.length;) { const L = b.readUInt32BE(i); if (b.toString('latin1', i + 4, i + 8) === 'IDAT') z.push(b.subarray(i + 8, i + 8 + L)); i += 12 + L; }
  const q = zlib.inflateSync(Buffer.concat(z)), s = w * n, o = new Uint8Array(h * s), data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) { const t = q[y * (s + 1)]; for (let x = 0; x < s; x++) { const a = x >= n ? o[y * s + x - n] : 0, u = y ? o[(y - 1) * s + x] : 0, c = x >= n && y ? o[(y - 1) * s + x - n] : 0, p = a + u - c, pa = Math.abs(p - a), pu = Math.abs(p - u), pc = Math.abs(p - c); o[y * s + x] = q[y * (s + 1) + 1 + x] + (t === 1 ? a : t === 2 ? u : t === 3 ? (a + u) >> 1 : t === 4 ? (pa <= pu && pa <= pc ? a : pu <= pc ? u : c) : 0); } }
  for (let i = 0, j = 0; i < w * h; i++) { for (let k = 0; k < 4; k++) data[i * 4 + k] = k < n ? o[j + k] : 255; j += n; } return { width: w, height: h, data }; }
const file = (u) => path.join(ROOT, String(u).replace(/^https?:\/\/x\//, '').replace(/^file:\/\//, '').replace(ROOT, '').split('?')[0]);
const canvas = () => { let img = null; return { width: 1, height: 1, style: {}, getContext: () => new Proxy({}, { get: (t, k) => (k === 'drawImage' ? (i) => { if (i?.px) img = i.px; } : k === 'getImageData' ? (x, y, w, h) => img || { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } : any()), set: () => true }) }; };
Object.assign(globalThis, { document: { createElement: (t) => (t === 'canvas' ? canvas() : any()), createElementNS: () => any(), getElementById: () => null, baseURI: 'http://x/', head: any(), body: any(), addEventListener() {}, querySelector: () => null }, window: globalThis, self: globalThis, location: { search: '', href: 'http://x/', hash: '', pathname: '/' }, addEventListener() {}, innerWidth: 1280, innerHeight: 800, localStorage: any(),
  Image: class { set src(u) { this.px = png(file(u)); this.width = this.px.width; this.height = this.px.height; queueMicrotask(() => this.onload?.()); } },
  fetch: async (u) => { const b = fs.readFileSync(file(u)); return { ok: true, json: async () => JSON.parse(b), text: async () => b.toString(), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; } });
// dummies: every name anybody asks for
const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : [])), names = {}, bare = (s) => !/^[./]/.test(s);
for (const f of files(ROOT + '/src')) { const t = fs.readFileSync(f, 'utf8'); for (const m of t.matchAll(/import\s*(?:\*\s*as\s+(\w+)|(\w+)?\s*,?\s*(?:\{([^}]*)\})?)\s*from\s*'([^']+)'/g)) { if (!bare(m[4])) continue; const s = (names[m[4]] ||= new Set()); for (const n of (m[3] || '').split(',')) { const q = n.trim().split(/\s+as\s+/)[0]; if (q) s.add(q); } if (m[1]) for (const q of t.matchAll(new RegExp('\\b' + m[1] + '\\.(\\w+)', 'g'))) s.add(q[1]); } }
const REAL = globalThis.__real || {}; // tools/plans.mjs wants some of them as they are: { keep: names, three: address of three.js }
const FLAT = ['ground', 'water', 'lakeshore', 'foliage', 'ranges', 'street_paint', 'materials', 'masonry', 'extras/walls'].filter((n) => !REAL.keep?.includes(n)).map((n) => [`/src/${n}.js`, [...fs.readFileSync(`${ROOT}/src/${n}.js`, 'utf8').matchAll(/export\s+(?:async\s+)?(?:const|let|function\*?|class)\s+(\w+)(?:[^;]*?)/g)].map((m) => m[1]).concat([...fs.readFileSync(`${ROOT}/src/${n}.js`, 'utf8').matchAll(/export\s*\{([^}]*)\}/g)].flatMap((m) => m[1].split(',').map((q) => q.trim().split(/\s+as\s+/).pop())))]);
const dummy = (l) => 'data:text/javascript,' + encodeURIComponent('const a = globalThis.__any; export default a();' + [...new Set(l)].filter((n) => n && n !== 'default').map((n) => `export const ${n} = a();`).join(''));
const bares = Object.fromEntries(Object.entries(names).map(([k, v]) => [k, k === 'three' && REAL.three || dummy(v)])), flat = FLAT.map(([k, v]) => [k, dummy(v)]);
register('data:text/javascript,' + encodeURIComponent(`const B=${JSON.stringify(bares)},F=${JSON.stringify(flat)};export async function resolve(s,c,n){if(B[s])return{url:B[s],shortCircuit:true};const r=await n(s,c);for(const [k,v] of F)if(r.url.endsWith(k))return{url:v,shortCircuit:true};return r}`));

export const src = (f) => import(new URL('../src/' + f, import.meta.url)), json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f)));
// the same steps as src/main.js, up to the buildings; tris(f): f gets nine numbers of every triangle the builders drew, plan x, plan y, world height
// openings false: as if no door of a hall without rooms opened, to compare with
export async function campus({ lite = false, openings = true, ground2 } = {}) {
  if (!openings) (await src('signature/openings.js')).OPENINGS.push = () => 0;
  const data = json('data/campus.json'), survey = json('data/campus.json').doors, { TER, Terrain } = await src('terrain.js'), { SURF } = await src('surface.js'), geo = await src('geo.js'), G = geo.GeoBuilder.prototype, drawn = [], build = G.build;
  const add = SURF.add; SURF.add = (f) => { add(Object.assign((...a) => { const h = f(...a); return typeof h === 'number' ? h : null; }, { deck: f.deck === true })); return f; }; // dummies know no height
  await (await src('godquad.js')).prepareGodQuad(data); (await src('extras/corby/plan.js')).prepareCorby(data); await (await src('eztrees.js')).settleTrees(data); (await src('signature/outdoors.js')).prepareOutdoors(data);
  TER.t = new Terrain(Uint8Array.from(atob(fs.readFileSync(ROOT + '/data/dtm.b64.txt', 'utf8')), (c) => c.charCodeAt(0)).buffer, data.bounds); TER.t.cutGrotto(); (await src('extras/corby/plan.js')).grade(TER.t); TER.t.carveWater(data.areas.filter((a) => a.t === 'water' || a.t === 'fountain'));
  const L = await src('library.js'), X = await src('libext.js'); data.libDoor = L.libraryDoor(data); if (data.libDoor) data.trees.push(...X.libraryTrees(data.libDoor)); { const lb = data.buildings.find((b) => b.id === L.LIB_BASE); TER.t.flatten(lb.o, lb.g - 223.04); for (const r of X.forecourt(data.libDoor)) TER.t.flatten(r, lb.g - 223.04); }
  G.build = function (...a) { if (this.count) drawn.push(this.pos.a.slice(0, this.pos.length)); return build.apply(this, a); };
  const T = new Proxy({ lite, ultra: false, skipTrees: true, scan: null, ...(ground2 && { ground2 }) }, { get: (t, k) => (k in t ? t[k] : any()) }), { buildWorld } = await src('world.js'); const world = buildWorld(data, T, any(), {}); G.build = build;
  const tris = (f) => { const q = new Float64Array(9); for (const P of drawn) for (let i = 0; i + 8 < P.length; i += 9) { for (let k = 0; k < 9; k += 3) { q[k] = P[i + k]; q[k + 1] = -P[i + k + 2]; q[k + 2] = P[i + k + 1]; } f(q); } };
  return { data, survey, TER, SURF, geo, world, tris };
}
