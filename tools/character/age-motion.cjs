// One identity across three stages, all sampled from the same performance.
const { runCache } = require('./browser.cjs');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const out = process.argv[2];
const young = require('../../assets/character/ages.json')[0];
const adult = require('../../assets/character/audition.json')[0];
const clip = require('../../assets/character/audition-track.json');
const fixedHair = process.argv.includes('--fixed-hair');
const actors = fixedHair
  ? [0, 0.5, 1].map(maturity => ({ ...adult, maturity }))
  : [young, adult, { ...adult, age: 91, gray: 86, maturity: 1, hairline: -5 }];
mkdirSync(out, {recursive: true});
writeFileSync(join(out, 'reed.json'), JSON.stringify(actors, null, 2) + '\n');
runCache(async (page) => {
  await page.exposeFunction('saveFrame', (i, f, data) => {
    writeFileSync(join(out, String(i), String(f) + '.png'), Buffer.from(data.split(',')[1], 'base64'));
  });
  await page.evaluate(async () => {
    const { createStage } = await import('./src/character/stage.mjs');
    const mount = document.createElement('div');
    mount.style.cssText = 'width:320px;height:320px';
    document.body.append(mount);
    window.portrait = createStage(mount);
  });
  for (const [i, recipe] of actors.entries()) {
    if (process.argv[3] === "--older-only" && i !== 2) continue;
    mkdirSync(join(out, String(i)), { recursive: true });
    await page.evaluate(async ({ i, recipe, clip }) => {
      await portrait.load(recipe, { level: 'studio', view: 'Face', mode: 'Talk' }, clip);
      const canvas = document.querySelector('canvas');
      for (let frame = 80; frame < 152; frame++) {
        portrait.render(frame / 24, true);
        await saveFrame(i, frame, canvas.toDataURL());
      }
    }, { i, recipe, clip });
    console.log(i, recipe.growth, recipe.maturity || 0);
  }
});
