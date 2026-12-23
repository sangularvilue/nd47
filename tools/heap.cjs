// What stays in memory after each loading step, and who holds it:  node tools/heap.cjs [phone|low|high|ultra] [query]
// Garbage is collected before every reading, so the figures are what is really kept (a page that never collects shows more).
const { chromium, devices } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const ROOT = process.env.ROOT || path.join(__dirname, '..'), CDN = process.env.CDN || path.join(os.tmpdir(), 'nd47-cdn'), mode = process.argv[2] || 'phone', query = process.argv[3] || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
function spy() {
  const S = window.__heap = { steps: [], live: [] }, read = () => { gc(); return Math.round(performance.memory.usedJSHeapSize / 1e5) / 10; };
  // every large typed array, with the source line that made it
  for (const n of ['Float32Array', 'Uint16Array', 'Uint8Array', 'Int8Array', 'Int16Array', 'Uint32Array', 'Uint8ClampedArray', 'Float64Array', 'ArrayBuffer']) {
    const C = window[n]; window[n] = new Proxy(C, { construct(t, a, nt) { const o = Reflect.construct(t, a, nt === window[n] ? t : nt); if (o.byteLength > 60000 && !(a[0] instanceof ArrayBuffer)) { const st = new Error().stack.split('\n').slice(2).map((l) => (/\/((?:src|npm)\/.*?)\)?$/.exec(l) || [])[1]).filter(Boolean); S.live.push({ r: new WeakRef(n === 'ArrayBuffer' ? o : o.buffer), b: o.byteLength, w: st.find((l) => l.startsWith('src/')) || st[0] || '?' }); } return o; } });
  }
  addEventListener('DOMContentLoaded', () => { const m = document.getElementById('loadmsg'); let last = ''; new MutationObserver(() => { const t = m.textContent.replace(/[\d,]+\/\d+/g, '#'); if (t === last) return; last = t; S.steps.push([t, read()]); }).observe(m, { childList: true, characterData: true, subtree: true }); S.steps.push(['start', read()]); });
  S.read = read; window.__q = []; window.requestAnimationFrame = (f) => { window.__q.push(f); return 1; }; window.__step = () => { const q = window.__q; window.__q = []; q.forEach((f) => f(performance.now())); };
}
(async () => {
  let bytes = 0; const srv = http.createServer((q, r) => { const u = q.url.split('?')[0], p = path.join(ROOT, u === '/' ? 'index.html' : decodeURIComponent(u)); fs.readFile(p, (e, b) => { if (e) { console.log('404', u); r.writeHead(404); return r.end(); } bytes += b.length; r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(b); }); }); await new Promise((r) => srv.listen(0, r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  const pg = await (await b.newContext(mode === 'phone' ? { ...devices['iPhone 13'], deviceScaleFactor: 1 } : { viewport: { width: 640, height: 360 } })).newPage(); pg.on('pageerror', (e) => console.log('PAGE ERROR', e.stack.slice(0, 500)));
  await pg.route(/^https:/, (rt) => { const f = path.join(CDN, encodeURIComponent(rt.request().url()).slice(0, 200)); if (!fs.existsSync(f)) return rt.abort(); rt.fulfill({ body: fs.readFileSync(f), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await pg.addInitScript(spy); const t0 = Date.now(); await pg.goto(`http://localhost:${srv.address().port}/${query}${mode === 'phone' ? '' : '#' + mode}`);
  await pg.waitForFunction(() => window.__nd || document.getElementById('loadmsg').textContent.startsWith('Error'), null, { polling: 500, timeout: 300000 }); await pg.waitForTimeout(500);
  const raw = await pg.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6)), info = () => pg.evaluate(() => ({ ...__nd.renderer.info.memory, programs: __nd.renderer.info.programs.length, kept: __heap.read() }));
  console.log(`loaded in ${(Date.now() - t0) / 1000 | 0} s, ${(bytes / 1e6).toFixed(1)} MB read, heap before collecting ${raw} MB`, JSON.stringify(await info()));
  const steps = await pg.evaluate(() => __heap.steps); steps.push(['title', (await info()).kept]); for (let i = 0; i + 1 < steps.length; i++) console.log(String((steps[i + 1][1] - steps[i][1]).toFixed(1)).padStart(8), 'MB', steps[i][0]);
  await pg.evaluate(() => { document.querySelector('.spawn').click(); __step(); __step(); }); console.log('first walk', JSON.stringify(await info()));
  console.log(await pg.evaluate(() => {
    const out = [], by = {}; for (const l of __heap.live) if (l.r.deref()) { const k = l.w.replace(/\?.*?:/, ':'); (by[k] = by[k] || [0, 0])[0] += l.b; by[k][1]++; }
    let sum = 0; for (const k in by) sum += by[k][0]; out.push(`large arrays alive: ${(sum / 1e6).toFixed(1)} MB`); for (const [k, v] of Object.entries(by).sort((a, b) => b[1][0] - a[1][0]).slice(0, 45)) out.push(`${(v[0] / 1e6).toFixed(1).padStart(7)} MB ${String(v[1]).padStart(5)}x ${k}`);
    // scene: geometry count and bytes by owner; `gpu` = on the GPU now
    const N = __nd, seen = new Set(), G = {}; N.scene.children.forEach((top, i) => top.traverse((o) => { const g = o.geometry; if (!g || seen.has(g)) return; seen.add(g); const m = [].concat(o.material)[0], k = (top.name || top.type) + ' | ' + (o.parent !== top && o.parent !== N.scene && o.parent?.name || '') + ' | ' + (o.name || (m?.userData?.key || '').slice(0, 40) || m?.type), q = G[k] = G[k] || [0, 0, 0]; let b = 0; for (const n in g.attributes) { const a = g.attributes[n]; b += (a.array || a.data.array).byteLength / (a.data ? Object.values(g.attributes).filter((c) => c.data === a.data).length : 1); } if (g.index) b += g.index.array.byteLength; q[0]++; q[1] += b; if (g._listeners?.dispose) q[2]++; }));
    out.push('\ngeometries in the scene: ' + seen.size); for (const [k, v] of Object.entries(G).sort((a, b) => b[1][2] - a[1][2]).slice(0, 50)) out.push(`${String(v[0]).padStart(5)} geometries, ${String(v[2]).padStart(5)} uploaded ${(v[1] / 1e6).toFixed(1).padStart(7)} MB  ${k}`);
    out.push('\nby size'); for (const [k, v] of Object.entries(G).sort((a, b) => b[1][1] - a[1][1]).slice(0, 25)) out.push(`${String(v[0]).padStart(5)} ${(v[1] / 1e6).toFixed(1).padStart(7)} MB  ${k}`); return out.join('\n');
  }));
  await b.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
