// Renders shots of the campus film to numbered pictures. Every frame is on disk before the next begins, so it can be stopped at any moment and
// run again: it goes on where it stopped. Usage: node tools/film/film.cjs <out> <shot,shot|all> [first-last|k,k,k]
// SIZE=1920x1080 SS=1.5 (drawn larger, scaled down) SUB=2 (exposures per frame) FPS=24 LIMIT=540 (seconds, then it stops by itself)
// MIX=1: several shots in one session, for stills and animatics; otherwise one shot per run, so that a resumed shot matches exactly.
// QL=film (4K textures from <root>/film_assets, stops if one is missing) FAST=1 (animatic) TIME=1 (cost of each pass) SHADOW=4096 AO=full EV=0.3 CDN=<folder with cached libraries>
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const root = path.resolve(__dirname, '../..'), E = process.env, cache = E.CDN, [W, H] = (E.SIZE || '1920x1080').split('x').map(Number), SS = +(E.SS || 1), fps = +(E.FPS || 24), limit = +(E.LIMIT || 540) * 1000, T0 = Date.now();
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.txt': 'text/plain' };
const srv = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(p, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': mime[path.extname(p)] || 'application/octet-stream' }); r.end(b); }); });
(async () => {
  const [, , out, which, range] = process.argv, { SHOTS } = await import('./shots.mjs'), log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(0) + 's', ...a);
  const name = (s, k) => path.join(out, s, String(k).padStart(5, '0') + '.jpg'), run = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
  const list = (s) => { const n = Math.round(SHOTS[s].sec * fps); if (!range) return run(0, n - 1); if (range.includes('-')) { const [a, b] = range.split('-').map(Number); return run(a, Math.min(n - 1, b)); } return range.split(',').map(Number).filter((k) => k < n); };
  const open = (which === 'all' ? Object.keys(SHOTS) : which.split(',')).filter((s) => list(s).some((k) => !fs.existsSync(name(s, k)))); if (!open.length) { console.log('DONE'); process.exit(0); }
  await new Promise((r) => srv.listen(0, r)); const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-gpu'] });
  const pg = await b.newPage({ viewport: { width: Math.round(W * SS), height: Math.round(H * SS) } }), bad = []; pg.setDefaultTimeout(0); pg.on('console', (m) => { if (/error|warn/.test(m.type()) && !/GPU stall|toNonIndexed|clip failed|avatar|ERR_FAILED/.test(m.text())) bad.push(m.text().slice(0, 400)); }); pg.on('pageerror', (e) => bad.push('PAGEERR ' + e.stack.slice(0, 500)));
  await pg.route(/^https:/, async (rt) => { const u = rt.request().url(); if (!cache) return rt.continue(); const f = path.join(cache, encodeURIComponent(u).slice(0, 200)); if (!fs.existsSync(f)) try { cp.execFileSync('curl', ['-sfL', '-m', '60', '-o', f, u]); } catch (e) { return rt.abort(); } rt.fulfill({ body: fs.readFileSync(f), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await pg.addInitScript(() => { window.__q = []; window.requestAnimationFrame = (f) => { window.__q.push(f); return 1; }; window.__step = () => { const q = window.__q; window.__q = []; q.forEach((f) => f(performance.now())); }; });
  await pg.goto(`http://localhost:${srv.address().port}/?nogov#${E.QL || (E.FAST ? 'low' : 'ultra')}`); await pg.waitForFunction(() => window.__nd || document.getElementById('loadmsg').textContent.startsWith('Error'), null, { polling: 500 });
  if (!await pg.evaluate(() => !!window.__nd)) { console.log('FAIL', bad.join('\n')); process.exit(1); } log('loaded');
  if (E.QL === 'film') { const miss = bad.filter((t) => /film:/.test(t)); if (miss.length) { console.log('FAIL film textures missing, see tools/film\n' + miss.join('\n')); process.exit(1); } } // never spend hours on stand-ins
  await pg.evaluate(async (o) => { const m = await import('/tools/film/rig.mjs'); window.__film = await m.start(o); }, { fps, fast: !!E.FAST, blur: E.BLUR ? +E.BLUR : 1, shadow: +(E.SHADOW || 0), ao: E.AO, out: [W, H] }).catch((e) => { console.log(bad.join('\n')); throw e; }); log('ready');
  let took = 0; const left = () => open.reduce((n, s) => n + list(s).filter((k) => !fs.existsSync(name(s, k))).length, 0);
  for (const todo of E.MIX ? open : open.slice(0, 1)) {
  const dir = path.join(out, todo), side = path.join(dir, 'exposure.json'), ks = list(todo); fs.mkdirSync(dir, { recursive: true }); const ex = fs.existsSync(side) ? JSON.parse(fs.readFileSync(side)) : {};
  if (Date.now() - T0 + took * 1.3 > limit) break; await pg.evaluate((s) => window.__film.open(s), todo); log('flying', todo);
  for (const k of ks) {
    if (fs.existsSync(name(todo, k)) && ex[k]) continue; if (Date.now() - T0 + took * 1.3 > limit) { log('time is up'); break; }
    // automatic exposure like a small camera's: it meters the picture just taken, corrects part of the error, slowly, and never by much
    const p = ex[k - 1]; let ev = +(E.EV || 0); if (p) { const goal = Math.max(-0.4, Math.min(0.4, 0.5 * (p.ev + Math.log2(0.16 / p.mean)))); ev = p.ev + (goal - p.ev) * (1 - Math.exp(-1 / fps / 1.1)); }
    const t = Date.now(), r = await pg.evaluate(([k, o]) => window.__film.frame(k, o), [k, { ev: 2 ** ev, sub: +(E.SUB || 1), time: !!E.TIME }]); took = Date.now() - t;
    fs.writeFileSync(name(todo, k) + '.part', Buffer.from(r.jpg.split(',')[1], 'base64')); fs.renameSync(name(todo, k) + '.part', name(todo, k)); ex[k] = { ev: +ev.toFixed(4), mean: +r.mean.toFixed(4) }; fs.writeFileSync(side + '.part', JSON.stringify(ex)); fs.renameSync(side + '.part', side);
    log(todo, k, (took / 1000).toFixed(1) + 's', 'mean', r.mean.toFixed(3), 'ev', ev.toFixed(2), JSON.stringify({ subs: r.subs, times: r.times, calls: r.calls, tris: r.tris, crowd: r.crowd }));
  }
  }
  if (bad.length) console.log(bad.slice(0, 8).join('\n')); await b.close(); const n = left(); console.log(n ? `LEFT ${n} frames` : 'DONE'); process.exit(n ? 3 : 0);
})().catch((e) => { console.log('FAIL', e.stack.slice(0, 900)); process.exit(1); });
