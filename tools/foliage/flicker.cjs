// ROOT=<worktree> node tools/foliage/flicker.cjs <outdir> <stage.cjs's cdn cache dir> [name=species,height,distance[,towards]] ... : trees seen by somebody who walks past at 1.4 m/s, 60 frames a second,
// through the campus' own film curve and edge smoothing, with the pixels a 1280x800 window would have. Writes lossless frames; tools/foliage/flicker.py says how much they flicker once the motion is taken out.
// N=<frames> (40), SPEED=<m/s> (1.4). MS=4: with that many samples to a pixel. towards: walks up to the tree and past `distance` half way, to see it change form.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = process.env.ROOT, [, , out, cache, ...V] = process.argv, N = +(process.env.N || 40), SPEED = +(process.env.SPEED || 1.4);
const T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.txt': 'text/plain' };
const views = V.map((v) => { const [n, s] = v.split('='), [sp, h, d, to] = s.split(','); return { n, sp, h: +h, d: +d, to: !!to }; }), kinds = [...new Set(views.map((v) => v.sp + ',' + v.h))], at = (k) => [40 + 0.859 * k * 45, -150 - 0.512 * k * 45];
const srv = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); r.end(b); }));
(async () => {
  await new Promise((r) => srv.listen(0, r)); const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: { width: 520, height: 400 } });
  pg.on('pageerror', (e) => console.log('PAGEERR', e.message.slice(0, 300))); pg.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 300)); });
  await pg.route(/^https:/, (rt) => { const f = path.join(cache, encodeURIComponent(rt.request().url()).slice(0, 200)); return fs.existsSync(f) ? rt.fulfill({ body: fs.readFileSync(f), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }) : rt.continue(); });
  const tree = kinds.map((k, i) => { const [sp, h] = k.split(','), [x, y] = at(i); return `${x.toFixed(1)},${y.toFixed(1)},${h},${sp}`; }).join(';');
  await pg.goto(`http://localhost:${srv.address().port}/tools/stage.html?m=&sr=16&noao&noatmo&norays&noflare&tree=${tree}`); await pg.waitForFunction(() => window.__stage, null, { polling: 300, timeout: 400000 });
  await pg.evaluate(async (ms) => { const { makePost } = await import('/src/post.js'), s = __stage; window.__post = makePost(s.renderer, s.scene, s.camera, 'high', {}); __post.composer.multisampling = ms; __post.setSize(innerWidth, innerHeight); __post.setLook({ exposure: 1.27, density: 0, outdoors: true }); await new Promise((r) => setTimeout(r, 2500)); }, +(process.env.MS || 0));
  for (const v of views) {
    const [x, y] = at(kinds.indexOf(v.sp + ',' + v.h)), dir = `${out}/${v.n}`; fs.mkdirSync(dir, { recursive: true }); const t = Date.now();
    for (let i = -1; i <= N; i++) {
      const d = await pg.evaluate(([x, y, v, i, N, step]) => {
        const s = __stage, u = [-0.35, -0.937], a = [0.937, -0.35], k = (Math.min(Math.max(i, 0), N - 1) - (N - 1) / 2) * step, e = v.to ? [x + u[0] * (v.d - k), y + u[1] * (v.d - k)] : [x + u[0] * v.d + a[0] * k, y + u[1] * v.d + a[1] * k], C = s.camera;
        if (i < 0) { s.shot([x + u[0] * v.d, 1.65, y + u[1] * v.d], [x, 2, y], 32.2, 12); s.scene.traverse((o) => { if (o.name === 'tree') o.layers.enable(0); }); }
        C.fov = 32.2; C.updateProjectionMatrix(); const h = s.TER.h(x + u[0] * v.d, y + u[1] * v.d) + 1.65, up = Math.min(v.h * 0.5, 1.65 + v.d * 0.2); C.position.set(e[0], h, -e[1]); C.lookAt(e[0] - u[0] * v.d, h - 1.65 + up, -(e[1] - u[1] * v.d)); C.updateMatrixWorld();
        s.extras.update(1 / 60, C.position, { x: e[0], y: e[1] });
        if (i === N) s.scene.traverse((o) => { if (o.name === 'tree') o.layers.disable(0); });       // last: without the tree, to find its pixels
        __post.composer.render(0); return s.renderer.domElement.toDataURL('image/png');
      }, [x, y, v, i, N, SPEED / 60]);
      if (i >= 0) fs.writeFileSync(`${dir}/${i === N ? 'bare' : String(i).padStart(3, '0')}.png`, Buffer.from(d.split(',')[1], 'base64'));
    }
    console.log(v.n, ((Date.now() - t) / 1000).toFixed(0) + ' s');
  }
  await b.close(); process.exit(0);
})();
