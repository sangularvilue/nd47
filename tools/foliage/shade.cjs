// ROOT=<worktree> node tools/foliage/shade.cjs <outdir> <stage.cjs's cdn cache dir> : how bright crowns are in the shade of a building against the lawn in the same shade, and in sun.
// FAR=1 measures the distant form of the trees. Mean and median of the crown; bright neighbours and sun patches raise the mean.
// Luminance: linear, from the finished picture. Crown: all pixels that change when the trees are hidden, middle of the picture.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = process.env.ROOT, [, , out, cache] = process.argv; fs.mkdirSync(out, { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.txt': 'text/plain' };
const K = (process.env.SP || 'redmaple,oak,spruce,purpleleaf,sycamore,maple').split(','), shade = K.map((s, i) => [361 - i * 7, -215.5, s]), sun = K.map((s, i) => [-290 + (i % 4) * 22, -318 - (i >> 2) * 26, s]);
const srv = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); r.end(b); }));
(async () => {
  await new Promise((r) => srv.listen(0, r)); const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: { width: 640, height: 480 } });
  pg.on('pageerror', (e) => console.log('PAGEERR', e.message.slice(0, 300))); pg.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 300)); });
  await pg.route(/^https:/, (rt) => { const f = path.join(cache, encodeURIComponent(rt.request().url()).slice(0, 200)); return fs.existsSync(f) ? rt.fulfill({ body: fs.readFileSync(f), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }) : rt.continue(); });
  const tree = [...shade, ...sun].map(([x, y, s]) => `${x},${y},10,${s}`).join(';'), more = process.env.FAR ? '&r0=1&r1=2' : '';
  await pg.goto(`http://localhost:${srv.address().port}/tools/stage.html?m=turf&sr=40&bld=341,-221,75&r=1${more}&tree=${tree}`); await pg.waitForFunction(() => window.__stage, null, { polling: 300, timeout: 400000 });
  const save = (n, d) => fs.writeFileSync(`${out}/${n}.jpg`, Buffer.from(d.split(',')[1], 'base64')), res = [];
  for (const [where, L] of [['shade', shade], ['sun', sun]]) for (const [x, y, s] of L) {
    const far = where === 'sun' ? 15 : 8, e = where === 'sun' ? [x - 0.512 * far, 1.7, y - 0.859 * far] : [x + 1, 1.7, y - far];
    const r = await pg.evaluate(async ([e, t, g]) => {
      const px = async (d) => { const i = new Image(); i.src = d; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const k = c.getContext('2d', { willReadFrequently: true }); k.drawImage(i, 0, 0); return k.getImageData(0, 0, c.width, c.height); }, lin = (v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4, lum = (d, i) => 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
      const { localLight } = await import('/src/gi.js'), eye = (e, t) => { const d = Math.hypot(t[0] - e[0], t[2] - e[2]), l = localLight(e[0] + (t[0] - e[0]) / d * 8, e[2] + (t[2] - e[2]) / d * 8), k = Math.min(1, Math.max(0, (l - 0.3) / 0.2)); return Math.min(2.8, Math.max(1, 0.7 / Math.max(l, 0.05) * (1.35 - 0.35 * k * k * (3 - 2 * k)))); };          // as src/main.js opens the eye in the shade
      __stage.renderer.toneMappingExposure = 1.27 * eye(e, t); const a = __stage.shot(e, t, 62), A = await px(a), was = [];
      __stage.scene.traverse((o) => { if (o.name === 'tree') was.push(o); }); for (const o of was) o.layers.disable(0); const B = await px((() => { __stage.renderer.render(__stage.scene, __stage.camera); return __stage.renderer.domElement.toDataURL('image/jpeg', 0.92); })()); for (const o of was) o.layers.enable(0);
      let n = 0, m = 0; const all = []; const w = A.width, h = A.height; for (let y = 0; y < h * 0.62; y++) for (let x = w * 0.33 | 0; x < w * 0.67; x++) { const i = (y * w + x) * 4; if (Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]) > 36) { n++; const v = lum(A.data, i); m += v; all.push(v); } }
      __stage.renderer.toneMappingExposure = 1.27 * eye(e, t); const G = await px(__stage.shot(g[0], g[1], 40)); let q = 0, c = 0; for (let y = h * 0.3 | 0; y < h * 0.7; y++) for (let x = w * 0.3 | 0; x < w * 0.7; x++) { q += lum(G.data, (y * w + x) * 4); c++; }
      all.sort((p, q) => p - q); return { a, n, mid: all[n >> 1], crown: m / n, lawn: q / c };
    }, [e, [x, where === 'sun' ? 5.5 : 5, y], where === 'sun' ? [[-305, 1.7, -300], [-309, 0, -303]] : [[326, 1.7, -221.3], [331, 0, -219.2]]]);
    save(`${where}_${s}`, r.a); console.log(where.padEnd(6), s.padEnd(11), 'px', String(r.n).padEnd(7), 'crown', r.crown.toFixed(4), 'lawn', r.lawn.toFixed(4), 'ratio', (r.crown / r.lawn).toFixed(2), 'median', (r.mid / r.lawn).toFixed(2));
  }
  await b.close(); process.exit(0);
})();
