// Matching before / after exposures from the same held speech sample.
const { runCache } = require('./browser.cjs');
const fs = require('node:fs');
const { join } = require('node:path');
const [out, take] = process.argv.slice(2);
const track = JSON.parse(fs.readFileSync(take));
fs.mkdirSync(out, { recursive: true });
runCache(async page => {
  await page.exposeFunction('savePortrait', (name, data, actor) => {
    fs.writeFileSync(join(out, name + '.png'), Buffer.from(data.split(',')[1], 'base64'));
    fs.writeFileSync(join(out, name + '.json'), JSON.stringify(actor, null, 2));
    console.log(name);
  });
  await page.evaluate(async ({ track, youngOnly }) => {
    const { createStage } = await import('./src/character/stage.mjs');
    const { withContour } = await import('./src/character/contour.mjs');
    const { validate } = await import('./src/character/recipe.mjs');
    const actors = await (await fetch('./assets/character/ages.json')).json();
    const mount = document.createElement('div');
    mount.style.cssText = 'width:384px;height:384px';
    document.body.append(mount);
    const stage = createStage(mount);
    for (const actor of actors) {
      if (youngOnly && actor.growth === 'Adult') continue;
      let original;
      for (const r of [actor, withContour(actor)]) {
        await stage.load(validate(r), { level: 'film', view: 'Face', mode: 'Talk', filmAngle: true }, track);
        if (r === actor) original = stage.actor.actor.head;
        else if (stage.actor.actor.head !== original) throw Error('Contour rebuilt actor');
        stage.render(165 / 24, true);
        await savePortrait(r.name + (r === actor ? '-base' : ''), stage.canvas.toDataURL(), stage.actor.recipe);
      }
    }
  }, { track, youngOnly: process.argv.includes('--young-only') });
});
