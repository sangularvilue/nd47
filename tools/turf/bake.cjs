// Runs bake.html headless and saves the raw 4096 px passes for pack.py.   ROOT=<repo> [EXTRA=<dir searched for missing assets>] [CDN=<cache dir>] node bake.cjs OUTDIR
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = process.env.ROOT || '.', extra = process.env.EXTRA, cdn = process.env.CDN, out = process.argv[2], T = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); let p = path.join(root, u); if (!fs.existsSync(p) && extra) p = path.join(extra, u); fs.readFile(p, (e, b) => { if (e) { console.log('404', u); r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(p)] || 'application/octet-stream' }); r.end(b); }); });
(async () => {
  await new Promise((r) => srv.listen(0, r)); fs.mkdirSync(out, { recursive: true }); const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: { width: 256, height: 256 } });
  pg.on('console', (m) => { if (/error|warn/.test(m.type()) && !/GPU stall/.test(m.text())) console.log(m.text().slice(0, 600)); }); pg.on('pageerror', (e) => console.log(e.stack));
  if (cdn) await pg.route(/^https:/, (rt) => { const f = path.join(cdn, encodeURIComponent(rt.request().url()).slice(0, 200)); return fs.existsSync(f) ? rt.fulfill({ body: fs.readFileSync(f), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }) : rt.continue(); });
  await pg.goto(`http://localhost:${srv.address().port}/tools/turf/bake.html`); await pg.waitForFunction(() => window.ready, null, { timeout: 60000 });
  for (const s of ['lawn', 'straw', 'soil']) for (let p = 0; p < 3; p++) fs.writeFileSync(`${out}/${s}_${p}.png`, Buffer.from(await pg.evaluate(([a, c]) => window.bake(a, c), [s, p]), 'base64')); await b.close(); process.exit(0);
})();
