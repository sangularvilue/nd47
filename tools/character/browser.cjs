// Serve the repository on a loopback HTTP port first. Use the pinned Three build locally in CI.
const { chromium } = require('playwright');
const path = require('node:path');
const url = process.env.STUDIO_URL || 'http://127.0.0.1:4173/character.html';
exports.runCache = (work) => run(work, undefined, true);
exports.run = run;
async function run(work, viewport = { width: 960, height: 720 }, cacheOnly = false) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
      ...(process.env.CHARACTER_CPU_CANVAS === '1' ? ['--disable-accelerated-2d-canvas'] : [])],
  });
  try {
    const p = await browser.newPage({ viewport });
    p.setDefaultTimeout(90000);
    const errors = [];
    p.on('pageerror', (e) => {
      errors.push(e);
      console.error(e);
    });
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await p.route('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js', (r) =>
      r.fulfill({
        path: path.join(path.dirname(require.resolve('three')), 'three.module.js'),
        contentType: 'text/javascript',
      }),
    );
    if (cacheOnly) {
      // Exports and geometric audits import the actor directly. Keep the
      // site's import map and origin, without starting a WebGL render loop
      // on the same CPU that is baking textures or rendering a movie.
      await p.route(url + '?test=1', async (route) => {
        const response = await route.fetch();
        const map = (await response.text()).match(/<script type="importmap">[\s\S]*?<\/script>/);
        if (!map) throw Error('Expected an import map in the character editor');
        await route.fulfill({ response, body: '<!doctype html>' + map[0] });
      });
    }
    await p.goto(url + '?test=1');
    if (!cacheOnly) await p.waitForFunction(() => window.ready);
    await work(p);
    if (errors.length) throw Error(errors.join('\n'));
  } finally {
    await browser.close();
  }
}
