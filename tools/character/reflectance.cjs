// Compare the registered scan to unit specular gain on the same posed mesh.
const { runCache } = require('./browser.cjs');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const cast = require('../../assets/character/audition.json');
const clip = require('../../assets/character/audition-track.json');
runCache(async (page) => {
  await page.evaluate(async () => {
    const { createStage } = await import('./src/character/stage.mjs');
    const mount = document.createElement('div');
    mount.style.cssText = 'width:384px;height:384px';
    document.body.append(mount);
    window.stage = createStage(mount);
  });
  for (const i of [0, 8, 5]) {
    const recipe = { ...cast[i], maturity: 1 };
    const result = await page.evaluate(async ({ recipe, clip }) => {
      const { stage } = window;
      await stage.load(recipe, { level: 'studio', view: 'Face', mode: 'Talk', zoom: 0.8 }, clip);
      const skin = stage.actor.actor.mesh.material[0];
      const tex = skin.specularColorMap;
      if (tex.repeat.x !== 1.5 || tex.image.width !== 2048 || tex.colorSpace !== '' || skin.ior !== 1.4)
        throw Error('Unexpected portrait reflectance setup');
      const color = skin.specularColor.clone();
      function capture() {
        stage.render(115 / 24, true);
        return stage.canvas.toDataURL().split(',')[1];
      }
      const after = capture();
      skin.specularColorMap = null;
      skin.specularColor.setScalar(1);
      skin.needsUpdate = true;
      const before = capture();
      skin.specularColorMap = tex;
      skin.specularColor.copy(color);
      skin.needsUpdate = true;
      return { before, after, restored: capture() };
    }, { recipe, clip });
    assert.ok(result.before !== result.after, 'No highlight changes for ' + recipe.name);
    assert.ok(result.after === result.restored, 'State drift for ' + recipe.name);
    for (const key of ['before', 'after'])
      writeFileSync(join(out, recipe.name + '-' + key + '.png'), Buffer.from(result[key], 'base64'));
    console.log(recipe.name, 'verified');
  }
});
