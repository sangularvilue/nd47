// What does a rule of src/instances.js (RULES) save, and can it be seen? One page load, frozen clock: every view is counted and photographed
// with the rules off, then on. Written after each view, so a run that is cut short keeps what it has.
//
//   node tools/compare.cjs OUT_DIR [--rules speck,sight,mirror] [--views "name=x,h,y,tx,th,ty[,fov];..."] [--walk "x,h,y,tx,th,ty > x,h,y,tx,th,ty"] [--stills 8] [--tall 1800]
//
//   node tools/compare.cjs OUT_DIR --budget     before a release: counts only, no pictures, against tools/budget.json. Ends with 2 if a view is over, or if merged meshes fell apart
//
// Rules: those of RULES, and fuse (the merged meshes of src/ranges.js).
// NAME@speck=... switches only that rule off for this view (NAME@sight+mirror for two).
// Pictures: NAME_off.png, NAME_on.png, NAME_diff.png (eight times the difference), NAME_again.png (the rules off once more: squirrels, birds and people
// find new places at every visit, and what differs there too is not the rules' doing). Counts are taken for a screen TALL lines high: rules that go by pixels must
// not look better than they are because the headless window is small. The usual frame refreshes the first cascade, the worst one every cascade and the mirror.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { instrument, attach, VIEWS } = require('./perf.cjs');
const ROOT = process.env.ROOT || path.join(__dirname, '..'), CDN = process.env.CDN || path.join(os.tmpdir(), 'nd47-cdn'), args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args.splice(i, 2)[1]; };
const rules = opt('rules', 'speck,sight,mirror').split(','), tall = +opt('tall', 1800), stills = +opt('stills', 8), walk = opt('walk'), only = opt('views'), nums = (s) => s.split(',').map(Number);
const views = only ? only.split(';').map((s) => { const [n, v] = s.split('='); return [n, nums(v)]; }) : VIEWS;
if (walk) { const [a, b] = walk.split('>').map(nums); for (let i = 0; i < stills; i++) views.push([`walk${i + 1}`, a.map((v, k) => v + (b[k] - v) * i / (stills - 1))]); }
const check = args.includes('--budget'), limits = check ? JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/budget.json'), 'utf8')) : null; let over = 0;
const out = args.find((a) => !a.startsWith('--')); fs.mkdirSync(out, { recursive: true }); const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png' };

(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-gpu'] });
  const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); }); await new Promise((r) => srv.listen(0, r));
  const pg = await b.newPage({ viewport: { width: 1280, height: 800 } }); let bad = 0; pg.on('pageerror', (e) => console.log('PAGE ERROR', e.message)); pg.on('console', (m) => { if (m.type() === 'error' && !/404|ERR_/.test(m.text()) && bad++ < 8) console.log('console', m.text().slice(0, 300)); });
  await pg.route(/^https:/, async (rt) => { const u = rt.request().url(), f = path.join(CDN, encodeURIComponent(u).slice(0, 200)); if (/fonts/.test(u) || !fs.existsSync(f)) return rt.abort(); rt.fulfill({ body: fs.readFileSync(f), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await pg.addInitScript(instrument);
  await pg.addInitScript(() => { let s = 12345; Math.random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; Element.prototype.requestPointerLock = () => Promise.resolve(); const real = performance.now.bind(performance); window.__T = null; performance.now = () => (window.__T == null ? real() : window.__T); window.__adv = (d) => { window.__T += d; __step(); }; });
  await pg.goto(`http://localhost:${srv.address().port}/?stage#ultra`); await pg.waitForFunction(() => window.__perf, null, { polling: 500, timeout: 1500000 }); await pg.evaluate(async () => { await __perf.refined; }); console.log('loaded');
  await pg.evaluate(attach); await pg.evaluate(([rules, tall]) => {
    document.getElementById('hud').style.display = 'none'; __nd.setMode('drone'); window.__T = 1e6; __gl.nodraw = true; const C = __perf.cull, was = { ...C.rules };
    window.__rules = (on, only) => { __rules0(true, rules); if (!on) __rules0(false, only || rules); };
    const __rules0 = (on, rules) => { for (const k of rules) if (k === 'fuse') __nd.scene.userData.fused.set(on); else C.rules[k] = on ? was[k] : k === 'speck' ? 0 : false; if (rules.includes('mirror')) for (const [o, B] of C.inst.of) { const O = o.userData.instances, m = B.copies[B.copies.length - 1]; if (O.mirrorIndex) m.geometry.setIndex(on ? O.mirrorIndex : o.geometry.index); } };
    window.__stand = (p) => { const N = __nd; N.camera.fov = p[6] || 50; N.camera.updateProjectionMatrix(); N.setView([p[0], p[1], p[2] + 50], p.slice(3, 6)); __adv(0); N.setView(p.slice(0, 3), p.slice(3, 6)); for (let i = 0; i < 8; i++) __adv(0); }; // from elsewhere, so that everything is placed anew
    const all = () => { for (const l of __nd.csm.lights) l.shadow.needsUpdate = true; for (const M of __perf.cull.mirrors) { M.seen = true; M.wait = false; } };
    window.__shot = () => { __gl.nodraw = false; all(); __adv(0); all(); __adv(0); const u = __nd.renderer.domElement.toDataURL('image/png'); __gl.nodraw = true; return u; };
    window.__count = () => { C.lens.tall = tall; const sum = (n) => { const r = { draws: 0, tris: 0, main: [0, 0], shadow: [0, 0], mirror: [0, 0] }; for (const [p, q] of Object.entries(__c.pass)) { if (p === 'post') continue; const k = /shadow/.test(p) ? 'shadow' : p === 'main' ? 'main' : 'mirror'; r[k][0] += q.calls / n; r[k][1] += q.tris / n; r.draws += q.calls / n; r.tris += q.tris / n; } r.own = {}; for (const [o, w] of Object.entries(__c.own)) { const e = [0, 0]; for (const p in w) if (p !== 'post') { e[0] += w[p][0] / n; e[1] += w[p][1] / n; } r.own[o] = e; } return r; }, reset = () => Object.assign(__c, { pass: {}, own: {}, ms: {} });
      for (let i = 0; i < 6; i++) __adv(16); for (const M of C.mirrors) { M.seen = false; M.wait = false; } reset(); __c.on = true; for (let i = 0; i < 8; i++) { for (const M of C.mirrors) M.seen = false; __adv(16); } const usual = sum(8); reset(); all(); __adv(16); const worst = sum(1); __c.on = false; C.lens.tall = 0; return { usual, worst }; };
  }, [rules, tall]);
  const k = (n) => (n / 1e6).toFixed(2) + 'M', line = (q) => `${Math.round(q.draws)} draws ${k(q.tris)} (shadows ${k(q.shadow[1])}, mirror ${Math.round(q.mirror[0])}/${k(q.mirror[1])})`, res = {};
  for (const [full, v] of views) {
    const [name, some] = full.split('@'), these = some ? some.split('+') : null;
    const R = res[name] = {};
    if (check) { const q = R.on = await pg.evaluate(([v]) => { __rules(true, null); __stand(v); return __count(); }, [v]), L = limits.views[name]; fs.writeFileSync(out + '/result.json', JSON.stringify(res));
      for (const w of ['usual', 'worst']) { const l = L?.[w], bad = l && (q[w].draws > l[0] || q[w].tris > l[1] * 1e6); if (bad) over++; console.log(`${name}\t${w}\t${line(q[w])}\t${l ? `limit ${l[0]} draws ${l[1]}M\t${bad ? 'OVER' : 'ok'}` : 'no limit set'}`); } continue; }
    for (const s of ['off', 'on', 'again']) { const u = await pg.evaluate(([v, on, only]) => { __rules(on, only); __stand(v); return __shot(); }, [v, s === 'on', these]); fs.writeFileSync(`${out}/${name}_${s}.png`, Buffer.from(u.split(',')[1], 'base64')); } // pictures first: counting lets the clock run on
    for (const s of ['off', 'on']) R[s] = await pg.evaluate(([v, on, only]) => { __rules(on, only); __stand(v); return __count(); }, [v, s === 'on', these]);
    R.diff = await pg.evaluate(async ([a, c, z]) => { const px = async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const q = document.createElement('canvas'); q.width = i.width; q.height = i.height; const g = q.getContext('2d'); g.drawImage(i, 0, 0); return [g.getImageData(0, 0, i.width, i.height), q, g]; }; const [A] = await px(a), [B, q, g] = await px(c), [Z] = await px(z), n = A.data.length / 4; let sum = 0, n8 = 0, n24 = 0, max = 0, self = 0, only = 0;
      for (let i = 0; i < n * 4; i += 4) { let d = 0; for (let j = 0; j < 3; j++) { const e = Math.abs(A.data[i + j] - B.data[i + j]); d = Math.max(d, e); B.data[i + j] = Math.min(255, e * 8); } sum += d; if (d > 8) n8++; if (d > 24) n24++; max = Math.max(max, d); const own = Math.max(...[0, 1, 2].map((j) => Math.abs(A.data[i + j] - Z.data[i + j]))) > 8; if (own) self++; else if (d > 8) only++; } g.putImageData(B, 0, 0); return { mean: +(sum / n).toFixed(4), over8: +(n8 / n * 100).toFixed(4), over24: +(n24 / n * 100).toFixed(4), max, self: +(self / n * 100).toFixed(4), only: +(only / n * 100).toFixed(4), url: q.toDataURL('image/png') }; }, ['off', 'on', 'again'].map((s) => fs.readFileSync(`${out}/${name}_${s}.png`).toString('base64')));
    fs.writeFileSync(`${out}/${name}_diff.png`, Buffer.from(R.diff.url.split(',')[1], 'base64')); delete R.diff.url; fs.writeFileSync(out + '/result.json', JSON.stringify(res));
    console.log(`${name}${some ? ' (' + some + ')' : ''}\n  usual  ${line(R.off.usual)} -> ${line(R.on.usual)}\n  worst  ${line(R.off.worst)} -> ${line(R.on.worst)}\n  picture: mean ${R.diff.mean} of 255, ${R.diff.over8} % of the pixels differ by more than 8, ${R.diff.over24} % by more than 24, most ${R.diff.max}; two pictures without the rules differ in ${R.diff.self} %; only the rules explain ${R.diff.only} %`);
  }
  const ch = await pg.evaluate(() => { const F = __nd.scene.userData.fused; F?.check(); return F?.out || []; }); if (ch.length) console.log('NO LONGER MERGED', ch.length, ch.slice(0, 8).join('; '));
  if (check) console.log(over || ch.length ? `NOT WITHIN THE BUDGET: ${over} over, ${ch.length} no longer merged` : 'within the budget');
  await b.close(); srv.close(); process.exit(check && (over || ch.length) ? 2 : 0);
})().catch((e) => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
