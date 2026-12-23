// Takes the still that index.html shows while the campus loads. Run again when the look of the campus changes:
//   node tools/poster.cjs [x,h,y,tx,th,ty,fov]        (needs Playwright with Chromium; ROOT and CDN as in tools/perf.cjs)
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ROOT = process.env.ROOT || path.join(__dirname, '..'), CDN = process.env.CDN || path.join(os.tmpdir(), 'nd47-cdn'), view = (process.argv[2] || '25,2.2,-262,25,20,-60,46').split(',').map(Number); fs.mkdirSync(CDN, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
(async () => {
  const srv = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(q.url.split('?')[0])] || (q.url.split('?')[0] === '/' ? 'text/html' : 'application/octet-stream') }); r.end(b); })); await new Promise((r) => srv.listen(0, r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-gpu'] }), pg = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await pg.route(/^https:/, (rt) => { const u = rt.request().url(), f = path.join(CDN, encodeURIComponent(u).slice(0, 200)); if (/fonts/.test(u)) return rt.abort(); if (!fs.existsSync(f)) { try { cp.execFileSync('curl', ['-sfL', '-m', '60', '-o', f, u]); } catch (e) { return rt.abort(); } } rt.fulfill({ body: fs.readFileSync(f), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await pg.addInitScript(() => { window.__q = []; window.requestAnimationFrame = (f) => { window.__q.push(f); return 1; }; window.__step = () => { const q = window.__q; window.__q = []; q.forEach((f) => f(performance.now())); }; });
  await pg.goto(`http://localhost:${srv.address().port}/#ultra`); await pg.waitForFunction(() => window.__nd, null, { polling: 500, timeout: 300000 });
  await pg.evaluate((a) => { document.getElementById('hud').style.display = 'none'; __nd.setMode('drone'); __nd.camera.fov = a[6] || 50; __nd.camera.updateProjectionMatrix(); __nd.setView(a.slice(0, 3), a.slice(3, 6)); __step(); __step(); }, view);
  for (let i = 0; i < 60; i++) { if (await pg.evaluate(() => { const g = __nd.gq; if (!g) return true; g.update(1, __nd.camera.position); return !!g.ready(); }) && i > 2) break; await new Promise((r) => setTimeout(r, 250)); }
  const d = await pg.evaluate(() => { __step(); __step(); return __nd.renderer.domElement.toDataURL('image/webp', 0.8); }), out = path.join(ROOT, 'assets/poster.webp'); fs.writeFileSync(out, Buffer.from(d.split(',')[1], 'base64')); console.log(out, fs.statSync(out).size, 'bytes');
  await b.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
