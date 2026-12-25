// Serve the repository on a loopback HTTP port first. Use the pinned Three build locally in CI.
const { chromium } = require('playwright');
const path = require('node:path');
const url = process.env.STUDIO_URL || 'http://127.0.0.1:4173/character.html';
exports.run = async function run(work, viewport = { width: 960, height: 720 }) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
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
    await p.goto(url + '?test=1');
    await p.waitForFunction(() => window.ready);
    await work(p);
    if (errors.length) throw Error(errors.join('\n'));
  } finally {
    await browser.close();
  }
};
