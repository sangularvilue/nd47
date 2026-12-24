// ROOT=<repo> node tools/stadium_bake.cjs <tmpdir>   then: python tools/stadium_pack.py <tmpdir>
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = process.env.ROOT, cache = process.env.CDN || '', out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png' };
const srv = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); r.end(b); }));
(async () => {
  await new Promise((r) => srv.listen(0, r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage();
  pg.on('console', (m) => console.log(m.text().slice(0, 300))); pg.on('pageerror', (e) => { console.log(e.stack.slice(0, 600)); process.exit(1); });
  if (cache) await pg.route(/^https:/, (rt) => { const f = path.join(cache, encodeURIComponent(rt.request().url()).slice(0, 200)); return fs.existsSync(f) ? rt.fulfill({ body: fs.readFileSync(f), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }) : rt.continue(); });
  await pg.goto(`http://localhost:${srv.address().port}/tools/${process.env.PAGE || 'stadium_bake'}.html`); await pg.waitForFunction(() => window.__bake, null, { polling: 500, timeout: 380000 });
  const r = await pg.evaluate(() => window.__bake); for (const [k, v] of Object.entries(r.files)) fs.writeFileSync(path.join(out, k), Buffer.from(v.split(',')[1], 'base64'));
  fs.writeFileSync(path.join(out, (process.env.NAME || 'fans') + '.bin'), Buffer.from(r.bin, 'base64')); fs.writeFileSync(path.join(out, (process.env.NAME || 'fans') + '.json'), r.json); console.log('tris', r.tris.join(' ')); await b.close(); process.exit(0);
})();
