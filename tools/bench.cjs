// Does ?bench (src/bench.js) work, and does each of its steps really take away what it says? No graphics card needed: the run itself is done with the draws
// stubbed out, so its times mean nothing here; one real picture is taken in every step. The numbers count on the user's computer only.
//   node tools/bench.cjs OUT_DIR [--lose] (--lose: the graphics context is lost half way; what was measured must still be shown)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { instrument } = require('./perf.cjs');
const ROOT = process.env.ROOT || path.join(__dirname, '..'), CDN = process.env.CDN || path.join(os.tmpdir(), 'nd47-cdn'), out = process.argv[2], lose = process.argv.includes('--lose'); fs.mkdirSync(out, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png' };
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-gpu'] });
  const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); }); await new Promise((r) => srv.listen(0, r));
  const pg = await b.newPage({ viewport: { width: 800, height: 500 }, deviceScaleFactor: 1.25 }); let bad = 0; pg.on('pageerror', (e) => console.log('PAGE ERROR', e.message)); pg.on('console', (m) => { if (m.type() === 'error' && !/404|ERR_/.test(m.text()) && bad++ < 8) console.log('console', m.text().slice(0, 300)); });
  await pg.route(/^https:/, async (rt) => { const u = rt.request().url(), f = path.join(CDN, encodeURIComponent(u).slice(0, 200)); if (/fonts/.test(u) || !fs.existsSync(f)) return rt.abort(); rt.fulfill({ body: fs.readFileSync(f), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await pg.addInitScript(() => { window.__raf = requestAnimationFrame.bind(window); }); await pg.addInitScript(instrument); await pg.exposeFunction('__save', (n, u) => { fs.writeFileSync(`${out}/${n}.png`, Buffer.from(u.split(',')[1], 'base64')); console.log('  picture', n); });
  await pg.addInitScript((lose) => { const seen = {}; window.__benchSee = async (v, c, shoot) => {
    if (lose) { if (v !== 'hero' && !seen.lost) { seen.lost = 1; __nd.renderer.forceContextLoss(); await new Promise((r) => setTimeout(r, 500)); } return; }
    if (!/^(hero (full|ao|effects|turf|trees|people)|lakeside (full|mirror))$/.test(v + ' ' + c) || seen[v + c]) return; seen[v + c] = 1; __gl.nodraw = false; shoot(); if (c === 'full') shoot(); const u = __nd.renderer.domElement.toDataURL('image/png'); __gl.nodraw = true; await __save(v + '_' + c, u); }; }, lose);
  await pg.goto(`http://localhost:${srv.address().port}/?stage&bench#${lose ? 'low' : 'ultra'}`); await pg.waitForFunction(() => window.__perf, null, { polling: 500, timeout: 800000 }); console.log('loaded');
  // instrument() holds requestAnimationFrame back for tools that step the game by hand. The speed test runs on real ones: give them back, with what is waiting already.
  await pg.evaluate(() => { __gl.nodraw = true; window.requestAnimationFrame = window.__raf; const q = window.__q; window.__q = []; for (const f of q) __raf(f); });
  { const cdp = await pg.context().newCDPSession(pg), t0 = Date.now(), sec = () => ((Date.now() - t0) / 1000).toFixed(1) + ' s'; let doing = null, since = Date.now(), over = false;
    while (!over) {
      await new Promise((r) => setTimeout(r, 250)); const now = await Promise.race([pg.evaluate(() => ({ over: !!window.__bench || !!document.querySelector('h2')?.textContent.startsWith('Speed test'), doing: JSON.parse(localStorage.getItem('nd47-bench') || '{}').doing ?? 'not begun' })), new Promise((r) => setTimeout(() => r(null), 5000))]);
      if (now) { over = now.over; if (now.doing !== doing && !over) { doing = now.doing; since = Date.now(); console.log(`${sec()}\t${doing}`); } }
      if (!over && Date.now() - since > 150000) { // where is it?
        const at = await Promise.race([(async () => { const p = new Promise((r) => cdp.once('Debugger.paused', r)); await cdp.send('Debugger.enable'); await cdp.send('Debugger.pause'); return (await p).callFrames.slice(0, 12).map((f) => `  ${f.functionName || '(anonymous)'} ${f.url.split('/').pop()}:${f.location.lineNumber + 1}`).join('\n'); })(), new Promise((r) => setTimeout(() => r('  nothing is running: it waits for something that does not come'), 8000))]);
        console.log(`STUCK for 150 s in "${doing}"\n${at}`); process.exit(1); } }
    console.log(sec() + '\tover'); }
  const said = await pg.evaluate(async () => { document.querySelector('button[style*="8px 16px"]').click(); await new Promise((r) => setTimeout(r, 300)); return JSON.parse(localStorage.getItem('nd47-bench')); }); fs.writeFileSync(out + '/result.json', JSON.stringify(said, null, 1)); await pg.screenshot({ path: out + '/table.png', fullPage: true, timeout: 60000 }).catch((e) => console.log('no screenshot', e.message.slice(0, 80)));
  console.log(said.state, said.rows.length, 'rows,', said.seconds, 's without the pictures'); for (const r of said.rows) console.log(`${r.view}\t${r.name}\t${r.avg.toFixed(1)} ms\t${r.draws} draws\t${(r.tris / 1e6).toFixed(2)}M\tk${r.k}`); for (const d of said.draws) console.log(d.name, d.total.toFixed(3), d.js.toFixed(3)); console.log(said.notes.join('\n'));
  await b.close(); srv.close(); process.exit(0);
})().catch((e) => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
