// Deterministic browser evidence and timings. Never use the editor UI clock during captures.
const { run } = require('./browser.cjs');
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
const { execFileSync } = require('node:child_process');
const out = process.argv[2] || 'review',
  kind = process.argv[3] || 'frames';
fs.mkdirSync(out, { recursive: true });
const save = (name, bytes) => fs.writeFileSync(path.join(out, name), bytes);
run(
  async (p) => {
    const info = {
      commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
      cpu: os.cpus()[0].model,
      cores: os.availableParallelism(),
      browser: await p.evaluate(() => navigator.userAgent),
      exposure: 1,
      verticalFov: 28,
      measurements: {},
    };
    await p.evaluate(async () => {
      document.querySelector('#stage').style.cssText =
        'position:fixed;inset:0;z-index:9;height:100%;width:100%';
      const { cast } = await import('./src/character/recipe.mjs');
      window.select = async (i, options, changes = {}) => {
        const { stage } = test;
        await stage.load({ ...cast[i], ...changes }, options);
        test.seek(options.time || 0);
        return stage.stats();
      };
      test.stage.resize();
      document.querySelector('#bench').disabled = true;
    });
    async function load(name, i, options, edits) {
      const stats = await p.evaluate((args) => window.select(...args), [i, options, edits]);
      info.measurements[name] = stats;
      console.log(name, stats.triangles);
    }
    async function capture(name, t) {
      const data = await p.evaluate((time) => {
        test.seek(time);
        return test.stage.canvas.toDataURL('image/png').split(',')[1];
      }, t);
      save(name + '.png', Buffer.from(data, 'base64'));
    }
    if (kind === 'neck') {
      for (let i = 0; i < 3; i++) {
        for (const [name, yaw, mode] of [
          ['front', 0, 'Talk'],
          ['side', 1.33, 'Talk'],
          ['turn', -0.48, 'Turn'],
        ]) {
          await load(name + i, i, { view: 'Face', level: 'studio', mode, yaw, zoom: 1.28, time: 3.79 });
          await capture(name + i, 3.79);
        }
      }
    } else if (kind === 'tiers') {
      for (const level of ['film', 'studio', 'game', 'mobile']) {
        await load(level, 0, { view: 'Body', level, mode: 'Walk', yaw: -0.18 });
        info.measurements[level] = await p.evaluate(async () => {
          const { stage } = test;
          const result = await stage.benchmark(16);
          const buffers = new Set(),
            textures = new Set();
          stage.actor.root.traverse((o) => {
            if (!o.isMesh) return;
            for (const attr of [o.geometry.index, ...Object.values(o.geometry.attributes)])
              if (attr) buffers.add(attr.array);
            for (const m of [o.material].flat())
              for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) textures.add(t);
          });
          result.vertexIndexBytes = [...buffers].reduce((s, b) => s + b.byteLength, 0);
          result.textureBytesApprox = Math.round(
            [...textures].reduce(
              (s, t) => s + t.image.width * t.image.height * 4 * (t.generateMipmaps ? 4 / 3 : 1),
              0,
            ),
          );
          result.bytes = result.vertexIndexBytes + result.textureBytesApprox;
          return result;
        });
        await capture(level, 0.375);
      }
    } else if (kind === 'bench' || kind === 'atlas') {
      for (const n of [48, 192, 384]) {
        await load('crowd' + n, 0, { view: 'Crowd', count: n, impostors: kind === 'atlas' });
        const stats = await p.evaluate(() => test.stage.benchmark(60));
        info.measurements['crowd' + n] = stats;
        console.log(n, stats.p50, stats.p95);
        if (n === 192) await capture('crowd', 0.4375);
      }
    } else {
      for (let i = 0; i < 3; i++) {
        for (const sun of [false, true]) {
          const name = (sun ? 'sun' : 'soft') + i;
          await load(name, i, { view: 'Face', level: 'studio', mode: 'Talk', yaw: 0, sun, time: 3.79 });
          await capture(name, 3.79);
        }
        if (kind === 'skin') continue;
        for (const mode of ['Reach', 'Sit', 'Turn']) {
          const name = mode + i;
          await load(name, i, { view: 'Body', level: 'studio', mode, sun: false, yaw: 0.37 });
          await capture(name, 0.78);
        }
      }
      if (kind === 'skin') {
        save(kind + '.json', JSON.stringify(info, null, 2) + '\n');
        return;
      }
      await load(
        'bob',
        0,
        { view: 'Face', level: 'studio', mode: 'Talk', yaw: 0.31 },
        { cut: 'Chin bob', length: 20, fade: 0, part: 0, curl: 5, volume: 36, flow: 15 },
      );
      await capture('bob', 1.5);
      // Shared one-stride timeline with four mesh switches at fixed frame numbers.
      let frame = 0;
      for (let i = 0; i < 2; i++) {
        for (const level of ['film', 'studio', 'game', 'mobile']) {
          const name = level + i;
          await load(name, i, { view: 'Body', level, mode: 'Walk', yaw: -0.18, sun: false });
          await capture(name, 0.375);
          for (let j = 0; j < 8; j++, frame++)
            await capture('walk' + String(frame).padStart(3, '0'), frame / 12);
        }
      }
    }
    save(kind + '.json', JSON.stringify(info, null, 2) + '\n');
  },
  ['bench', 'atlas'].includes(kind) ? { width: 640, height: 360 } : { width: 480, height: 480 },
);
