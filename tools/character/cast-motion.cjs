// Render every other source frame from the same 24 Hz timeline at the
// interactive tier. Each canvas is captured after a forced seek, independent
// of software WebGL throughput. This is not an FPS benchmark.
const { runCache } = require('./browser.cjs');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const out = process.argv[2];
const recipes = require('../../assets/character/audition.json');
const clip = require('../../assets/character/audition-track.json');
// Optional actor names refresh just those tiles in a matching full cache.
const selected = new Set(process.argv.slice(3));
for (const name of selected)
  if (!recipes.some(r => r.name === name)) throw Error('Unknown cast member ' + name);
runCache(async (page) => {
  await page.exposeFunction('writeShot', (i, f, data) => {
    writeFileSync(join(out, String(i), String(f) + '.jpg'), Buffer.from(data.split(',')[1], 'base64'));
  });
  await page.evaluate(async () => {
    const { createStage } = await import('./src/character/stage.mjs');
    const mount = document.createElement('div');
    mount.style.cssText = 'width:256px;height:256px';
    document.body.append(mount);
    window.portrait = createStage(mount);
  });
  for (const [i, r] of recipes.entries()) {
    if (selected.size && !selected.has(r.name)) continue;
    mkdirSync(join(out, String(i)), { recursive: true });
    await page.evaluate(async ({ i, r, clip }) => {
      const canvas = document.querySelector('canvas');
      await portrait.load(r, { level: 'studio', view: 'Face', mode: 'Talk' }, clip);
      if (portrait.actor.recipe.identity !== r.identity) throw Error('Failed to switch actor');
      for (let f = 0; f < 93; f++) {
        portrait.render((50 + 2 * f) / 24, true);
        await writeShot(i, f, canvas.toDataURL('image/jpeg', 0.97));
      }
    }, { i, r, clip });
    console.log(r.name);
  }
});
