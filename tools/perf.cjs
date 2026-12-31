// Headless profiler. Counts what the page asks the GPU to do; it does not time a GPU (the headless browser rasterises in software).
//
//   node tools/perf.cjs [ultra|high|low|phone ...] [--json out.json] [--views "name=x,h,y,tx,th,ty;..."] [--top 14] [--load-only] [--write-preload]
//
// Needs Playwright with Chromium. Third-party modules are cached in $CDN (default: <tmp>/nd47-cdn). ROOT picks another checkout.
// What is measured: draw calls, triangles, texture / buffer bytes, programs, bytes downloaded, load phases, long tasks. All exact counts.
// What is only indicative: JavaScript milliseconds (this machine's CPU, draw calls stubbed out so software rasterising is not included).
const { chromium, devices } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), zlib = require('zlib');
const ROOT = process.env.ROOT || path.join(__dirname, '..'), CDN = process.env.CDN || path.join(os.tmpdir(), 'nd47-cdn'); fs.mkdirSync(CDN, { recursive: true });
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args.splice(i, 2)[1]; }, flag = (n) => { const i = args.indexOf('--' + n); if (i < 0) return false; args.splice(i, 1); return true; };
const noOver = flag('no-overdraw'), noWalk = flag('no-walk'), jsonOut = opt('json'), TOP = +opt('top', 14), loadOnly = flag('load-only'), writePreload = flag('write-preload'), query = opt('query', '?stage'); // ?stage: load the way a visitor does
const VIEWS = opt('views', 'hero=25,1.8,-300,25,14,-60;godquad=0,1.8,-200,60,12,-60;lots=520,6,-700,440,2,-600;lakeside=-420,1.8,60,-100,15,-20;lakepath=-150,8,60,-60,5,-100;northgate=424,2.2,-352,420,1,-368;stands=497,7.6,-498,490,3.4,-506').split(';').map((s) => { const [n, v] = s.split('='); return [n, v.split(',').map(Number)]; });
const modes = args.length ? args : ['ultra', 'phone'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.txt': 'text/plain' };

// --- runs in the page before any script: tracks every GL allocation and draw
function instrument() {
  const P = WebGL2RenderingContext.prototype, S = window.__gl = { tex: new Map(), buf: new Map(), rb: new Map(), draws: 0, tris: 0, nodraw: false, bufferUp: 0, texUp: 0, queries: 0, live: 0, peak: 0, at: '' };
  const move = (d) => { S.live += d; if (S.live > S.peak) { S.peak = S.live; S.at = document.getElementById('loading')?.classList.contains('hidden') ? 'title' : document.getElementById('loadmsg')?.textContent || ''; } }; // all of it at any moment: textures, targets, buffers
  const units = new Map(); let unit = 0; const bound = {}, boundBuf = {}; let boundRb = null;
  const BPP = { 0x8058: 4, 0x8C43: 4, 0x881A: 8, 0x8814: 16, 0x8229: 1, 0x822B: 2, 0x822D: 2, 0x822F: 4, 0x8051: 3, 0x8C41: 3, 0x8C3A: 4, 0x81A5: 2, 0x81A6: 4, 0x88F0: 4, 0x8CAC: 4, 0x822E: 4, 0x8230: 8, 0x8059: 4, 0x881B: 6, 0x1908: 4, 0x1907: 3, 0x8056: 2, 0x8D62: 2, 0x8CAD: 8, 0x8E8C: 1, 0x8E8D: 1, 0x8DBB: 0.5, 0x93B0: 1, 0x93D0: 1 };
  const w = (n, f) => { const o = P[n]; P[n] = function (...a) { return f.call(this, o, a); }; };
  const cur = (t) => { const k = t >= 0x8515 && t <= 0x851A ? 0x8513 : t; return S.tex.get(units.get(unit + ':' + k)); };
  const srcName = (d) => (!d || typeof d === 'number' ? null : d.src ? (/^data:|^blob:/.test(d.src) ? '(embedded ' + d.src.length % 9973 + ')' : d.src.replace(location.origin + '/', '')) : /Canvas/.test(d.constructor.name) ? '(canvas)' : d.constructor.name === 'ImageBitmap' ? '(bitmap)' : '(data)');
  w('createTexture', function (o, a) { const t = o.apply(this, a); S.tex.set(t, { bytes: 0, src: null }); return t; });
  w('deleteTexture', function (o, a) { if (a[0]) a[0].cameFrom = S.tex.get(a[0])?.src; /* its squeezed copy (src/astc.js) has no name of its own */ move(-(S.tex.get(a[0])?.bytes || 0)); S.tex.delete(a[0]); return o.apply(this, a); });
  w('activeTexture', function (o, a) { unit = a[0]; return o.apply(this, a); });
  w('bindTexture', function (o, a) { units.set(unit + ':' + a[0], a[1]); return o.apply(this, a); });
  const size = (T, f, x, y, z, lv) => { T.fmt = f; T.w = x; T.h = y; T.d = z; let b = 0; for (let i = 0; i < lv; i++) b += Math.max(1, x >> i) * Math.max(1, y >> i) * z * (BPP[f] || 4); move(b - T.bytes); T.bytes = b; T.levels = lv; };
  w('texStorage2D', function (o, a) { const T = cur(a[0]); if (T) size(T, a[2], a[3], a[4], a[0] === 0x8513 ? 6 : 1, a[1]); return o.apply(this, a); });
  w('texStorage3D', function (o, a) { const T = cur(a[0]); if (T) size(T, a[2], a[3], a[4], a[5], a[1]); return o.apply(this, a); });
  w('texImage2D', function (o, a) { const T = cur(a[0]), d = a[a.length - 1]; if (T && a[1] === 0) { if (a.length > 6) size(T, a[2], a[3], a[4], a[0] === 0x0DE1 ? 1 : 6, 1); else size(T, a[2], d.width, d.height, 1, 1); T.src = srcName(d) || T.src; } return o.apply(this, a); });
  w('texSubImage2D', function (o, a) { const T = cur(a[0]), d = a[a.length - 1]; if (T) { if (a[1] === 0) T.src = srcName(d) || T.src; S.texUp += a.length > 7 ? a[4] * a[5] * 4 : (d.width || 0) * (d.height || 0) * 4; } return o.apply(this, a); });
  w('compressedTexSubImage2D', function (o, a) { const T = cur(a[0]); if (T) T.src = '(compressed)'; return o.apply(this, a); });
  w('generateMipmap', function (o, a) { const T = cur(a[0]); if (T && T.levels === 1) size(T, T.fmt, T.w, T.h, T.d, Math.floor(Math.log2(Math.max(T.w, T.h))) + 1); return o.apply(this, a); });
  w('createBuffer', function (o, a) { const t = o.apply(this, a); S.buf.set(t, 0); return t; });
  w('deleteBuffer', function (o, a) { move(-(S.buf.get(a[0]) || 0)); S.buf.delete(a[0]); return o.apply(this, a); });
  w('bindBuffer', function (o, a) { boundBuf[a[0]] = a[1]; return o.apply(this, a); });
  w('bufferData', function (o, a) { const b = boundBuf[a[0]], n = typeof a[1] === 'number' ? a[1] : a[1] ? a[1].byteLength : 0; if (b) { move(n - (S.buf.get(b) || 0)); S.buf.set(b, n); } S.bufferUp += n; return o.apply(this, a); });
  w('bufferSubData', function (o, a) { S.bufferUp += a[4] ? a[4] * a[2].BYTES_PER_ELEMENT : a[2].byteLength; return o.apply(this, a); });
  w('bindRenderbuffer', function (o, a) { boundRb = a[1]; return o.apply(this, a); });
  w('renderbufferStorage', function (o, a) { move(a[2] * a[3] * (BPP[a[1]] || 4) - (S.rb.get(boundRb)?.bytes || 0)); S.rb.set(boundRb, { w: a[2], h: a[3], bytes: a[2] * a[3] * (BPP[a[1]] || 4) }); return o.apply(this, a); });
  w('renderbufferStorageMultisample', function (o, a) { move(a[1] * a[3] * a[4] * (BPP[a[2]] || 4) - (S.rb.get(boundRb)?.bytes || 0)); S.rb.set(boundRb, { w: a[3], h: a[4], bytes: a[1] * a[3] * a[4] * (BPP[a[2]] || 4) }); return o.apply(this, a); });
  w('deleteRenderbuffer', function (o, a) { move(-(S.rb.get(a[0])?.bytes || 0)); S.rb.delete(a[0]); return o.apply(this, a); });
  w('beginQuery', function (o, a) { S.queries++; return o.apply(this, a); });
  for (const [n, c, i] of [['drawArrays', 2, -1], ['drawElements', 1, -1], ['drawArraysInstanced', 2, 3], ['drawElementsInstanced', 1, 4], ['drawRangeElements', 3, -1]]) w(n, function (o, a) { S.draws++; if (a[0] === 4) S.tris += a[c] / 3 * (i < 0 ? 1 : a[i]); if (!S.nodraw) return o.apply(this, a); });
  // batched meshes draw many ranges with one call
  w('getExtension', function (o, a) { const x = o.apply(this, a); if (a[0] === 'WEBGL_multi_draw' && x && !x.__own) { x.__own = true; const f = x.multiDrawElementsWEBGL; x.multiDrawElementsWEBGL = function (...b) { S.draws++; if (b[0] === 4) for (let i = 0; i < b[6]; i++) S.tris += b[1][b[2] + i] / 3; if (!S.nodraw) return f.apply(x, b); }; } return x; });
  // load phases, long tasks, first screens
  const L = window.__load = { phases: [], long: [], marks: {} };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) L.long.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
  addEventListener('DOMContentLoaded', () => {
    L.marks.dom = performance.now(); const m = document.getElementById('loadmsg'), put = () => { const t = m.textContent.replace(/\d+\/\d+/g, '#'); if (!L.phases.length || L.phases[L.phases.length - 1][0] !== t) L.phases.push([t, performance.now()]); };
    new MutationObserver(put).observe(m, { childList: true, characterData: true, subtree: true }); put();
    new MutationObserver(() => { if (!L.marks.title && !document.getElementById('title').classList.contains('hidden')) L.marks.title = performance.now(); }).observe(document.getElementById('title'), { attributes: true });
  });
  // the profiler advances frames by hand
  window.__q = []; let id = 0; window.requestAnimationFrame = (f) => { window.__q.push(f); return ++id; }; window.__step = () => { const q = window.__q; window.__q = []; q.forEach((f) => f(performance.now())); };
}

// --- shaded fragments per pixel in the scene pass, counted in the stencil buffer. A shader that writes gl_FragDepth runs for every covered
// pixel, hidden or not; the others only where they pass the depth test. Alpha-tested holes are not counted.
async function overdraw() {
  const T = await import('three'), N = __nd, R = N.renderer, gl = R.getContext(), W = 480, H = Math.round(480 / N.camera.aspect), rt = new T.WebGLRenderTarget(W, H, { stencilBuffer: true }), keep = R.renderBufferDirect, auto = R.autoClear;
  const early = (m) => !m.isShaderMaterial && m.defines && 'VERTEX_DEPTH' in m.defines; let ink = 0, inkEarly = 0;
  R.state.reset(); R.setRenderTarget(rt); R.autoClear = true; gl.enable(gl.STENCIL_TEST); gl.disable = (c) => { if (c !== gl.STENCIL_TEST) WebGL2RenderingContext.prototype.disable.call(gl, c); }; gl.stencilMask(255); gl.stencilFunc(gl.ALWAYS, 0, 255); const nd = __gl.nodraw; __gl.nodraw = false; const sh = R.shadowMap.enabled, su = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false;
  R.renderBufferDirect = function (c, s, g, m, o, gr) { if (c === N.camera) gl.stencilOp(gl.KEEP, early(m) ? gl.KEEP : gl.INCR, gl.INCR); return keep.call(this, c, s, g, m, o, gr); };
  R.render(N.scene, N.camera); R.renderBufferDirect = keep; delete gl.disable; gl.disable(gl.STENCIL_TEST); R.state.reset(); R.autoClear = false; R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(true, false, false);
  const m = new T.ShaderMaterial({ vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(4.0 / 255.0); }', depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, transparent: true, stencilWrite: true, stencilWriteMask: 0, stencilFunc: T.LessStencilFunc }), sc = new T.Scene(), q = new T.Mesh(new T.PlaneGeometry(2, 2), m), c = new T.OrthographicCamera(); q.frustumCulled = false; sc.add(q);
  for (let k = 0; k < 60; k++) { m.stencilRef = k; R.render(sc, c); }
  const px = new Uint8Array(W * H * 4); R.readRenderTargetPixels(rt, 0, 0, W, H, px); let s = 0, over = 0; for (let i = 0; i < px.length; i += 4) { s += px[i] / 4; if (px[i] / 4 > 8) over++; } R.shadowMap.autoUpdate = su; R.setRenderTarget(null); R.autoClear = auto; rt.dispose(); __gl.nodraw = nd; R.state.reset(); return { mean: s / W / H, over8: over / W / H };
}

// --- runs in the page once the world exists: attributes every draw to a pass and an owner
function attach() {
  const N = window.__nd, R = N.renderer, C = window.__c = { on: false, pass: {}, own: {}, ms: {} }, csm = N.csm;
  const label = (o) => {
    let p = o, names = []; while (p && p.parent) { if (p.userData.tag || p.name) names.unshift(p.userData.tag || p.name); p = p.parent; } if (names.length) return names[0];
    const m = [].concat(o.material)[0], key = (m.userData.key || '').split('|').filter(Boolean).join('+').slice(0, 44) || m.name || (m.map && m.map.image && m.map.image.src ? m.map.image.src.slice(-80).split('/').pop().slice(-30) : ''); return `${o.isSkinnedMesh ? 'skinned ' : ''}${o.isInstancedMesh ? 'inst ' : ''}${key || '#' + (m.color ? m.color.getHexString() : m.type)}`;
  };
  const orig = R.renderBufferDirect, cams = csm.lights.map((l) => l.shadow.camera);
  R.renderBufferDirect = function (cam, scene, g, m, o, grp) {
    if (C.on) {
      const ci = cams.indexOf(cam), pass = ci >= 0 ? 'shadow ' + ci : cam === N.camera ? 'main' : cam.isOrthographicCamera || !cam.isPerspectiveCamera ? 'post' : 'mirror/other';
      let n = g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 3; n = Math.min(n, g.drawRange.count, grp ? grp.count : Infinity); const inst = o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1; let t = o.isMesh ? n / 3 * inst : 0;
      const full = pass !== 'post' && /^(Copy|Effect|Lumin|Down|Up|SMAA|Edges|Gauss)/.test(m.name || '') ? 'post' : pass, q = C.pass[full] || (C.pass[full] = { calls: 0, empty: 0, tris: 0 });
      if (o.isBatchedMesh) { const T0 = R.info.render.triangles, out = orig.call(this, cam, scene, g, m, o, grp), t = R.info.render.triangles - T0; if (!o._multiDrawCount) q.empty++; else { q.calls++; q.tris += t; const k = label(o), w = C.own[k] || (C.own[k] = {}), e = w[full] || (w[full] = [0, 0]); e[0]++; e[1] += t; } return out; } // only the ranges that were really drawn
      if (o.userData.ranges) { const out = orig.call(this, cam, scene, g, m, o, grp); t = (Number.isFinite(g.drawRange.count) ? g.drawRange.count : g.index.count) / 3 + (o.userData.extra || 0); if (!t) { q.empty++; return out; } q.calls += o.userData.extra ? 2 : 1; q.tris += t; const k = label(o), w = C.own[k] || (C.own[k] = {}), e = w[full] || (w[full] = [0, 0]); e[0] += o.userData.extra ? 2 : 1; e[1] += t; return out; } // the parts in view, in two calls
      if (inst === 0) q.empty++; else { q.calls++; q.tris += t; const k = label(o), w = C.own[k] || (C.own[k] = {}), e = w[full] || (w[full] = [0, 0]); e[0]++; e[1] += t; }
    }
    return orig.call(this, cam, scene, g, m, o, grp);
  };
  const time = (name, obj, fn) => { if (!obj || !obj[fn]) return; const f = obj[fn]; obj[fn] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { if (C.on) (C.ms[name] || (C.ms[name] = [])).push(performance.now() - t); } }; };
  const sys = window.__perf?.sys || {}; N.people = sys.people || N.people;
  for (const [n, o, f] of [['people', N.people, 'update'], ['god quad', N.gq, 'update'], ['windows', N.windows, 'update'], ['library', N.lib, 'update'], ['csm fit', N.shadows || csm, 'update'], ['trees', sys.trees || N.trees, 'update'], ['undergrowth', sys.undergrowth, 'update'], ['leaves', sys.leaves, 'update'], ['grass', sys.grass, 'update'], ['hud', sys.hud, 'update'], ['shadow submit', R.shadowMap, 'render'], ['scene + post submit (incl. shadows, mirrors)', N.post.composer, 'render']]) time(n, o, f);
}

const mb = (b) => +(b / 1048576).toFixed(1), k = (n) => (n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(0) + 'k' : String(Math.round(n)));
const table = (rows) => { const w = rows[0].map((_, i) => Math.max(...rows.map((r) => String(r[i] ?? '').length))); return rows.map((r) => r.map((c, i) => (i ? String(c ?? '').padStart(w[i]) : String(c ?? '').padEnd(w[i]))).join('  ')).join('\n'); };

// peak resident memory of the browser's processes, from /proc (Linux). In a headless browser the GPU process also holds what would be video memory.
function watchMemory() {
  const peak = {}, look = () => { try { for (const pid of fs.readdirSync('/proc')) { if (!/^\d+$/.test(pid)) continue; let c; try { c = fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8'); } catch (e) { continue; } const m = /--type=(renderer|gpu-process)/.exec(c); if (!m || !mine(pid)) continue; const r = /VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${pid}/status`, 'utf8')); if (r) { peak[m[1]] = Math.max(peak[m[1]] || 0, r[1] / 1024); peak[m[1] + ' now'] = r[1] / 1024; } } } catch (e) { /* a process went away */ } };
  const mine = (pid) => { for (let p = +pid, i = 0; p > 1 && i < 6; i++) { if (p === process.pid) return true; try { p = +/PPid:\s+(\d+)/.exec(fs.readFileSync(`/proc/${p}/status`, 'utf8'))[1]; } catch (e) { return false; } } return false; };
  const t = setInterval(look, 1000); return { peak, look, stop: () => { look(); clearInterval(t); return peak; } };
}

// self time per function over some frames, from the engine's sampling profiler
async function profile(cdp, pg, frames) {
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start');
  for (let i = 0; i < frames; i++) await pg.evaluate(() => __step());
  const { profile: P } = await cdp.send('Profiler.stop'), at = new Map(P.nodes.map((n) => [n.id, n])), up = new Map(), self = {}, incl = {}; for (const n of P.nodes) for (const c of n.children || []) up.set(c, n.id);
  const name = (n) => `${n.callFrame.functionName || '(anonymous)'} ${n.callFrame.url.split('/').slice(-2).join('/').split('?')[0]}:${n.callFrame.lineNumber + 1}`;
  P.samples.forEach((id, i) => { const ms = (P.timeDeltas[i] || 0) / 1000 / frames; let n = at.get(id); const k = name(n); self[k] = (self[k] || 0) + ms; const seen = new Set(); for (let q = id; q; q = up.get(q)) { const m = name(at.get(q)); if (!seen.has(m)) { seen.add(m); incl[m] = (incl[m] || 0) + ms; } } });
  const top = (o, n) => Object.entries(o).filter(([k]) => !/^\((root|program|idle)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, n); return { self: top(self, 45), incl: top(incl, 70) };
}

// a run across campus: what single frames cost when people, trees, textures and tiles come into range
const WALK = [[25, -300], [10, -180], [-20, -90], [-95, -15], [-180, -60], [-200, -200], [25, -300], [200, -300], [424, -352], [440, -372]];
async function walk(pg, speed = 7, dt = 0.05) {
  const at = []; for (let i = 1; i < WALK.length; i++) { const [a, b] = [WALK[i - 1], WALK[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / (speed * dt)); for (let k = 0; k < n; k++) at.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, b[0], b[1]]); }
  const out = await pg.evaluate(async ([at, dt]) => {
    const rec = [], real = performance.now.bind(performance); let T = real(); performance.now = () => T; __gl.nodraw = true; __c.on = true;
    for (let i = 0; i < at.length; i++) {
      const [x, y, u, v] = at[i]; for (const n in __c.ms) __c.ms[n].length = 0; __gl.bufferUp = __gl.texUp = __gl.draws = __gl.tris = 0; const p0 = __nd.renderer.info.programs.length, tx = __gl.tex.size; __nd.setView([x, 1.7, y], [u, 1.9, v]); T += dt * 1000; const t = real(); __step(); const ms = real() - t;
      rec.push({ x: Math.round(x), y: Math.round(y), ms, draws: __gl.draws, tris: __gl.tris, buf: __gl.bufferUp, tex: __gl.texUp, progs: __nd.renderer.info.programs.length - p0, texs: __gl.tex.size - tx }); if (i % 10 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    __c.on = false; performance.now = real; return rec;
  }, [at, dt]); return out;
}

async function run(browser, mode) {
  const stopWatch = watchMemory().stop;
  const served = []; let t0 = 0; const cdn = (rest, r) => { const u = 'https://cdn.jsdelivr.net/' + rest, f = path.join(CDN, encodeURIComponent(u).slice(0, 200)); if (!fs.existsSync(f)) { try { cp.execFileSync('curl', ['-sfL', '-m', '60', '-o', f, u]); } catch (e) { r.writeHead(502); return r.end(); } } const b = fs.readFileSync(f); served.push({ u, raw: b.length, wire: zlib.gzipSync(b).length, t: Date.now() - t0 }); r.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'max-age=600' }); r.end(b); };
  // third-party modules come from this server too: intercepting requests in the browser would switch its cache off and count files twice
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/^\//, '') || 'index.html', p = path.join(ROOT, u); if (u.startsWith('__cdn/')) return cdn(u.slice(6), r); fs.readFile(p, (e, b) => { if (e) { r.writeHead(404); return r.end(); } const text = /\.(js|json|txt|html|css|svg)$/.test(p); served.push({ u, raw: b.length, wire: text ? zlib.gzipSync(b).length : b.length, t: Date.now() - t0 }); if (u === 'index.html') b = Buffer.from(b.toString().replaceAll('https://cdn.jsdelivr.net/', '/__cdn/')); r.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, r));
  const phone = mode === 'phone', cx = await browser.newContext(phone ? { ...devices['iPhone 13'], deviceScaleFactor: 1.2 } : { viewport: { width: 640, height: 360 } }), pg = await cx.newPage(), errors = [];
  pg.on('pageerror', (e) => errors.push(e.message));
await pg.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.resolve(); });
  await pg.addInitScript(instrument);
  t0 = Date.now(); await pg.goto(`http://localhost:${srv.address().port}/${query}${phone ? '' : '#' + mode}`);
  await pg.waitForFunction(() => window.__nd || document.getElementById('loadmsg').textContent.startsWith('Error'), null, { polling: 250, timeout: 1200000 });
  if (!(await pg.evaluate(() => !!window.__nd))) throw new Error('page failed: ' + (await pg.evaluate(() => document.getElementById('loadmsg').textContent)));
  const atTitle = served.length; /* with a preload list in place this counts what had arrived by then */ await pg.evaluate(() => __step()); const firstFrame = Date.now() - t0;
  const allReady = Date.now() - t0; await pg.evaluate(async () => { if (window.__perf) await __perf.refined; });
  const out = { mode, errors, load: await pg.evaluate(() => { __step(); return { phases: __load.phases, long: __load.long, marks: __load.marks, heap: performance.memory.usedJSHeapSize }; }), firstFrame, allReady, views: {} };
  const group = (list) => { const g = {}; for (const s of list) { const n = /^https/.test(s.u) ? 'cdn modules' : /^(src|index)/.test(s.u) ? 'page + src' : s.u.split('/').slice(0, 2).join('/'); g[n] = g[n] || [0, 0, 0]; g[n][0]++; g[n][1] += s.wire; g[n][2] += s.raw; } return g; };
  out.download = { atTitle: served.slice(0, atTitle).reduce((s, q) => s + q.wire, 0), total: served.reduce((s, q) => s + q.wire, 0), groups: group(served) };
  const cdp = await cx.newCDPSession(pg); await pg.evaluate(attach); await pg.evaluate(() => { __nd.setMode('drone'); });
  if (!loadOnly) for (const [name, v] of VIEWS) {
    await pg.evaluate((a) => { __gl.nodraw = true; __nd.camera.fov = 50; __nd.camera.updateProjectionMatrix(); __nd.setView(a.slice(0, 3), a.slice(3, 6)); __step(); __step(); }, v);
    for (let i = 0; i < 80; i++) { if (await pg.evaluate(() => { const g = __nd.gq; if (!g) return true; g.update(1, __nd.camera.position); return !!g.ready(); }) && i > 2) break; await new Promise((r) => setTimeout(r, 200)); }
    // one real frame, shadow maps left out, so that visibility queries have an answer; the counted frames are not rasterised
    await pg.evaluate(() => { const m = __nd.renderer.shadowMap, f = m.render; m.render = function (...a) { const n = __gl.nodraw; __gl.nodraw = true; try { return f.apply(this, a); } finally { __gl.nodraw = n; } }; __gl.nodraw = false; __step(); __gl.nodraw = true; m.render = f; }); await new Promise((r) => setTimeout(r, 150));
    const F = 16; await pg.evaluate(() => { Object.assign(__c, { pass: {}, own: {}, ms: {}, on: true }); __gl.draws = __gl.tris = __gl.bufferUp = 0; __c.frame = []; });
    for (let i = 0; i < F; i++) await pg.evaluate(() => { const t = performance.now(); __step(); __c.frame.push(performance.now() - t); });
    out.worst = out.worst || {}; const steady = await pg.evaluate(() => { const c = { pass: __c.pass, own: __c.own }; Object.assign(__c, { pass: {}, own: {} }); for (const M of __perf?.cull?.mirrors || []) { M.seen = true; M.wait = false; } __nd.csm.lights.forEach((l) => { l.shadow.needsUpdate = true; }); __step(); const w = { pass: __c.pass, own: __c.own }; Object.assign(__c, c); return w; }); // every cascade and the reflection in one frame
    out.worst[name] = { pass: steady.pass, own: Object.entries(steady.own).map(([n, w]) => ({ n, t: Object.entries(w).reduce((s, [p, q]) => s + (p === 'post' ? 0 : q[1]), 0), c: Object.values(w).reduce((s, q) => s + q[0], 0), e: w })).sort((a, b) => b.t - a.t).slice(0, 60) };
    const od = noOver ? { mean: NaN } : await pg.evaluate(overdraw).catch((e) => ({ mean: NaN, err: e.message }));
    out.views[name] = await pg.evaluate((F) => { __c.on = false; const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1]; const ms = {}; for (const n in __c.ms) ms[n] = med(__c.ms[n]); const pass = {}; for (const p in __c.pass) { const q = __c.pass[p]; pass[p] = { calls: q.calls / F, empty: q.empty / F, tris: q.tris / F }; } const own = Object.entries(__c.own).map(([n, w]) => { const e = {}; let t = 0, c = 0; for (const p in w) { e[p] = [w[p][0] / F, w[p][1] / F]; if (p !== 'post') { c += w[p][0] / F; t += w[p][1] / F; } } return { n, c, t, e }; }).sort((a, b) => b.t - a.t);
      return { draws: __gl.draws / F, tris: __gl.tris / F, upload: __gl.bufferUp / F, frame: med(__c.frame), ms, pass, own, programs: __nd.renderer.info.programs.length, progList: __nd.renderer.info.programs.map((p) => (p.name || '') + ' ' + p.cacheKey.slice(0, 60)), objects: (() => { let n = 0; __nd.scene.traverse(() => n++); return n; })() }; }, F); out.views[name].overdraw = od; out.views[name].profile = await profile(cdp, pg, 24);
  }
  if (!loadOnly && !noWalk) out.walk = await walk(pg).catch((e) => { console.log('walk failed', e.message.slice(0, 200)); return null; });
  out.programKeys = await pg.evaluate(() => __nd.renderer.info.programs.map((p) => [p.name, p.cacheKey, p.usedTimes]));
  out.memory = await pg.evaluate(() => { const tex = {}, asp = innerWidth / innerHeight; let img = 0, gen = 0, rtScreen = 0, rtFixed = 0, px = __nd.renderer.domElement.width * __nd.renderer.domElement.height; const rt = (T) => { if (Math.abs(T.w / T.h / asp - 1) < 0.05) rtScreen += T.bytes; else rtFixed += T.bytes; };
    for (const T of __gl.tex.values()) { if (!T.bytes) continue; if (!T.src) { rt(T); const n = `[target ${T.w}x${T.h}${T.d > 1 ? 'x' + T.d : ''}]`; (tex[n] = tex[n] || [0, 0, ''])[0] += T.bytes; tex[n][1]++; continue; } if (/^\(/.test(T.src)) gen += T.bytes; else img += T.bytes; const n = /^\(/.test(T.src) ? `${T.src} ${T.w}x${T.h}` : T.src; (tex[n] = tex[n] || [0, 0, `${T.w}x${T.h}`])[0] += T.bytes; tex[n][1]++; }
    for (const r of __gl.rb.values()) rt(r); let geo = 0; for (const b of __gl.buf.values()) geo += b;
    let kept = 0, canv = 0; const A = new Set(), C = new Set(); __nd.scene.traverse((o) => { if (o.instanceMatrix) A.add(o.instanceMatrix.array.buffer); const g = o.geometry; if (g) { for (const n in g.attributes) { const a = g.attributes[n]; A.add((a.array || a.data.array).buffer); } if (g.index) A.add(g.index.array.buffer); } for (const m of [].concat(o.material || [])) for (const n in m) { const t = m[n]; if (t && t.isTexture && t.image instanceof HTMLCanvasElement) C.add(t.image); } }); for (const a of A) kept += a.byteLength; for (const c of C) canv += c.width * c.height * 4;
    return { kept, canv, images: img, generated: gen, rtScreenPerPixel: rtScreen / px, rtFixed, geometry: geo, buffers: __gl.buf.size, heap: performance.memory.usedJSHeapSize, tex: Object.entries(tex).sort((a, b) => b[1][0] - a[1][0]) }; });
  out.files = served.slice(0, atTitle).filter((q) => /^(assets|data)\//.test(q.u) && !/preload\.json|poster/.test(q.u)).map((q) => q.u);
  out.rss = stopWatch(); await cx.close(); srv.close(); return out;
}

function print(o) {
  const L = o.load; console.log(`\n================ ${o.mode} ================${o.errors.length ? '\nPAGE ERRORS: ' + o.errors.join(' | ') : ''}`);
  console.log(`title after ${(L.marks.title / 1000).toFixed(1)} s · first frame ${(o.firstFrame / 1000).toFixed(1)} s · everything in ${(o.allReady / 1000).toFixed(1)} s (software renderer, local files) · download ${mb(o.download.atTitle)} MB before the title, ${mb(o.download.total)} MB in all`);
  console.log(table([['downloads', 'files', 'MB (gzip)', 'MB raw'], ...Object.entries(o.download.groups).sort((a, b) => b[1][1] - a[1][1]).map(([n, g]) => [n, g[0], mb(g[1]), mb(g[2])])]));
  const ph = L.phases, end = L.marks.title || o.firstFrame; console.log('\n' + table([['load phase', 'starts s', 'takes s', 'longest block ms'], ...ph.map(([n, t], i) => { const e = ph[i + 1] ? ph[i + 1][1] : end; return [n.slice(0, 60), (t / 1000).toFixed(1), ((e - t) / 1000).toFixed(2), Math.round(Math.max(0, ...L.long.filter(([s]) => s >= t - 1 && s < e).map((q) => q[1])))]; })]));
  const M = o.memory; console.log(`\nmemory: image textures ${mb(M.images)} MB · generated textures ${mb(M.generated)} MB · geometry ${mb(M.geometry)} MB in ${M.buffers} buffers · fixed render targets ${mb(M.rtFixed)} MB · screen targets ${M.rtScreenPerPixel.toFixed(0)} B/px (${mb(M.rtScreenPerPixel * 2560 * 1440)} MB at 2560x1440) · JS heap ${mb(M.heap)} MB · array buffers of geometry kept in JS ${mb(M.kept)} MB · canvases kept ${mb(M.canv)} MB`);
  if (o.rss) console.log('process memory, MB: ' + Object.entries(o.rss).map(([n, v]) => `${n} ${Math.round(v)}`).join(' · ') + ' (software renderer: the gpu-process holds textures, buffers and targets in main memory)');
  console.log(table([['texture', 'MB', 'copies', 'size'], ...M.tex.slice(0, TOP * 2).map(([n, [b, c, s]]) => [n.slice(0, 64), mb(b), c, s])]));
  if (!Object.keys(o.views).length) return;
  console.log('\nworst frame: every shadow cascade and the reflection refreshed\n' + table([['view', 'draws', 'tris', 'shadows', 'reflection'], ...Object.entries(o.worst).map(([n, w]) => { const P = Object.entries(w.pass).filter(([p]) => p !== 'post'), sum = (f, i) => P.filter(([p]) => f.test(p)).reduce((s, [, q]) => s + q[i], 0); return [n, sum(/./, 'calls'), k(sum(/./, 'tris')), k(sum(/shadow/, 'tris')), k(sum(/mirror/, 'tris'))]; })]));
  const sumBy = Object.entries(o.views).slice(0, 2); for (const [n, v] of sumBy) if (v.profile) console.log(`\n-- ${n}: JavaScript per frame, self time, ms\n` + table([['function', 'ms'], ...v.profile.self.slice(0, 25).map(([f, ms]) => [f.slice(0, 70), ms.toFixed(2)])]));
  if (o.walk) { const W = o.walk, s = W.map((f) => f.ms).sort((a, b) => a - b), q = (p) => s[Math.floor((s.length - 1) * p)].toFixed(1); console.log(`\nrunning ${W.length} frames across campus, JS ms: median ${q(0.5)}, 95% ${q(0.95)}, 99% ${q(0.99)}, worst ${q(1)}; more than twice the median: ${s.filter((v) => v > 2 * s[s.length >> 1]).length}`);
    console.log(table([['worst frames at', 'ms', 'buffer kB', 'texture kB', 'new programs', 'new textures'], ...W.slice().sort((a, b) => b.ms - a.ms).slice(0, 18).map((f) => [f.x + ',' + f.y, f.ms.toFixed(0), k(f.buf / 1024), k(f.tex / 1024), f.progs, f.texs])])); }
  for (const [n, w] of Object.entries(o.worst)) console.log(`\n-- ${n}, worst frame: biggest owners\n` + table([['owner', 'calls', 'tris', 'main', 'shadows', 'reflection'], ...w.own.slice(0, TOP).map((q) => { const g = (f) => k(Object.entries(q.e).filter(([p]) => f.test(p)).reduce((s, [, v]) => s + v[1], 0)); return [q.n.slice(0, 52), q.c, k(q.t), g(/main/), g(/shadow/), g(/mirror/)]; })]));
  const passes = [...new Set(Object.values(o.views).flatMap((v) => Object.keys(v.pass)))].sort();
  console.log('\n' + table([['view (per frame, 16-frame mean)', 'GL draws', 'tris', ...passes.flatMap((p) => [p + ' calls', 'tris']), 'shaded frag/px', 'programs', 'upload kB', 'JS ms'], ...Object.entries(o.views).map(([n, v]) => [n, Math.round(v.draws), k(v.tris), ...passes.flatMap((p) => { const q = v.pass[p]; return q ? [Math.round(q.calls) + (q.empty > 0.5 ? `(+${Math.round(q.empty)} empty)` : ''), k(q.tris)] : ['-', '-']; }), v.overdraw.err ? '?' : v.overdraw.mean.toFixed(2), v.programs, Math.round(v.upload / 1024), v.frame.toFixed(1)])]));
  const phases = [...new Set(Object.values(o.views).flatMap((v) => Object.keys(v.ms)))]; console.log('\n' + table([['JS ms (this CPU, median)', ...Object.keys(o.views)], ...phases.map((p) => [p, ...Object.values(o.views).map((v) => (v.ms[p] ?? 0).toFixed(2))]), ['scene objects', ...Object.values(o.views).map((v) => v.objects)]]));
  for (const [n, v] of Object.entries(o.views)) console.log(`\n-- ${n}: biggest owners\n` + table([['owner', 'calls', 'tris', ...passes], ...v.own.filter((q) => q.t > 0).slice(0, TOP).map((q) => [q.n.slice(0, 52), Math.round(q.c), k(q.t), ...passes.map((p) => (q.e[p] ? `${Math.round(q.e[p][0])}/${k(q.e[p][1])}` : ''))])]));
}

module.exports = { instrument, attach, watchMemory, VIEWS };
if (require.main === module) (async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-precise-memory-info'] }), all = [];
  for (const m of modes) { const o = await run(browser, m); all.push(o); print(o); if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(all)); }
  if (writePreload) { const f = path.join(ROOT, 'assets/preload.json'), was = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : {}; for (const o of all) was[o.mode] = [...new Set(o.files)]; fs.writeFileSync(f, JSON.stringify(was)); console.log('wrote', f); }
  await browser.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
