const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const campus = process.argv.includes('--campus');
const grove = process.argv.includes('--grove');
const cpu = process.argv.includes('--timing');
const fullSize = campus || process.argv.includes('--hd');
const portrait = process.argv.includes('--portrait');
const out = process.argv[2] || 'quad';
const base = process.env.QUAD_URL || 'http://127.0.0.1:4173/';
fs.mkdirSync(out, { recursive: true });
async function main() {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  try {
    const errors = [],
      sizes = {};
    const p = await b.newPage({
      viewport: fullSize ? { width: 1920, height: 1080 } : { width: 960, height: 540 },
    });
    const problem = (s) => {
      console.error(s.slice(0, 900));
      errors.push(s);
    };
    p.on('pageerror', (e) => problem(String(e.stack || e)));
    p.on('console', (m) => {
      if (campus && m.type() === 'log') console.log(m.text().slice(0, 150));
      if (m.type() === 'error') problem(m.text());
    });
    p.on('requestfailed', (r) => problem('Failed ' + r.url()));
    p.on('response', (r) => {
      if (r.status() >= 400) problem(r.status() + ' ' + r.url());
    });
    const prefix = 'https://cdn.jsdelivr.net/npm/three@0.170.0/';
    const root = path.dirname(path.dirname(require.resolve('three')));
    await p.route(prefix + '**', (r) =>
      r.fulfill({
        path: path.join(root, r.request().url().slice(prefix.length)),
        contentType: 'text/javascript',
        headers: { 'access-control-allow-origin': '*' },
      }),
    );
    if (campus) {
      // Use ND47's benchmark hook in this tab only. The page owns its normal loop and all post passes.
      await p.route('**/src/bench.js', (r) =>
        r.fulfill({
          contentType: 'text/javascript',
          body: 'export function runBench(args){window.shotBench=args}',
        }),
      );
      const deps = process.env.QUAD_MODULES;
      if (deps)
        for (const [id, file] of [
          ['postprocessing@6.36.4', 'build/index.js'],
          ['n8ao@1.9.4', 'dist/N8AO.js'],
          ['meshoptimizer@1.2.0', 'meshopt_simplifier.js'],
        ]) {
          await p.route('https://cdn.jsdelivr.net/npm/' + id + '/' + file, (r) =>
            r.fulfill({
              path: path.join(deps, id.split('@')[0], file),
              contentType: 'text/javascript',
              headers: { 'access-control-allow-origin': '*' },
            }),
          );
        }
      await p.addInitScript(() => {
        addEventListener('webglcontextlost', () => console.error('WebGL context lost'), true);
        performance.setResourceTimingBufferSize(4000);
      });
      await p.goto(base + '?q=ultra&bench=1', { waitUntil: 'domcontentloaded', timeout: 180000 });
      await p.waitForFunction(() => window.shotBench, null, { timeout: 2400000 });
    } else {
      const trees = grove ? '&tree=21.5,-280.5,12.64;41.5,-277.5,13.28' : '';
      await p.goto(base + 'tools/stage.html?q=ultra&sr=7&noscans=1' + trees, {
        waitUntil: 'domcontentloaded',
        timeout: 180000,
      });
      await p.waitForFunction(() => window.__stage, null, { timeout: grove ? 420000 : 120000 });
    }
    console.log('Scene ready');
    const summary = await p.evaluate(async (portrait) => {
      const { onStage } = await import('/tools/character/quad.mjs');
      window.quad = await onStage(window.__nd ?? window.__stage, portrait ? { fullDistance: 5 } : {});
      return window.quad.info;
    }, portrait);
    console.log(summary);
    const timing = await p.evaluate(() => [3.5, 8, 25, 80].map(window.quad.timing));
    console.log('CPU', timing);
    if (cpu) {
      // An isolated rerun of the same workload. Keep all batches so the
      // report exposes scheduling variability on the two-vCPU machine.
      const repeats = [timing];
      for (let run = 0; run < 4; run++)
        repeats.push(await p.evaluate(() => [3.5, 8, 25, 80].map(window.quad.timing)));
      const medians = timing.map(({ distance }, i) => ({
        distance,
        ms: repeats.map((rows) => rows[i].medianMs).sort((a, b) => a - b)[2],
      }));
      console.log('Median per update across runs', medians);
      // Run the camera crossing after measuring CPU cost. Force the same
      // shot onto the light head to separate its cost from the full face.
      const passBy = {};
      for (const [name, visible, allow] of [
        ['empty', false, true],
        ['full', true, true],
        ['light', true, false],
      ]) {
        const { image, metrics } = await p.evaluate(
          ([visible, allow]) => window.quad.frame(8.4, 3.5, visible, 0, 0, allow),
          [visible, allow],
        );
        fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(image.split(',')[1], 'base64'));
        passBy[name] = metrics;
      }
      if (passBy.full.level !== 0 || passBy.light.level !== 1) throw Error('Pass-by face level mismatch');
      fs.writeFileSync(
        path.join(out, 'cpu.json'),
        JSON.stringify({ summary, medians, repeats, passBy, errors }, null, 2) + '\n',
      );
      if (errors.length) throw Error('CPU run failed');
      return;
    }
    const shots = [
      ['baseline', 2.7, 3.5, false],
      ['speak', 2.7, 3.5],
      ['stand', 0, 3.5],
      ['start', 7.2, 3.5],
      ['turn', 7.25, 5.5],
      ['walk', 8.4, 3.5],
      ['stride', 9, 6.5],
      ['eight', 2.7, 8],
      ['medium', 2.7, 25],
      ['far', 2.7, 80],
    ];
    // The first tree is 12.64 m high. Cast a ray from eye height into its crown.
    if (grove || campus) shots.push(['shade', 2.7, 3.5, true, -7.2, 26.5]);
    if (campus) shots.unshift(['warm', 2.7, 3.5, false]);
    for (const [name, ...args] of shots) {
      const { image, metrics } = await p.evaluate((args) => window.quad.frame(...args), args);
      fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(image.split(',')[1], 'base64'));
      console.log(name, metrics);
      sizes[name] = metrics;
      fs.writeFileSync(
        path.join(out, 'progress.json'),
        JSON.stringify({ summary, timing, sizes, errors }, null, 2) + '\n',
      );
    }
    const files = await p.evaluate(() =>
      Object.fromEntries(
        performance
          .getEntriesByType('resource')
          .filter((e) => /assets\/(kit|motion2|facerig|pair|clothing|character)\//.test(e.name))
          .map((e) => [new URL(e.name).pathname, e.encodedBodySize]),
      ),
    );
    fs.writeFileSync(
      path.join(out, 'stats.json'),
      JSON.stringify({ summary, timing, sizes, files, errors }, null, 2) + '\n',
    );
    if (errors.length) throw Error(errors.length + ' errors');
  } finally {
    await b.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
