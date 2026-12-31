// Serve the checkout on 4173. Both takes share the same rig, camera and lighting.
const { runCache } = require('./browser.cjs');
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const [out, before, after, lighting] = process.argv.slice(2);
const takes = [before, after].map(file => JSON.parse(readFileSync(file)));
mkdirSync(out, { recursive: true });
runCache(async page => {
  await page.exposeFunction('savePose', (name, data) => {
    writeFileSync(join(out, name + '.png'), Buffer.from(data, 'base64'));
  });
  if (lighting === '--original') {
    const { execFileSync } = require('node:child_process');
    const stage = execFileSync('git', ['show', '816d81d:src/character/stage.mjs']);
    await page.route('**/src/character/stage.mjs', route =>
      route.fulfill({ body: stage, contentType: 'text/javascript' }));
  }
  await page.evaluate(async ({takes, probe}) => {
    const { createStage } = await import('./src/character/stage.mjs');
    const cast = await (await fetch('./assets/character/audition.json')).json();
    const mount = document.createElement('div');
    mount.style.cssText = 'width:448px;height:448px';
    document.body.append(mount);
    const stage = createStage(mount);
    for (const name of ['Amara', 'Ellis', 'Soren']) {
      const recipe = { ...cast.find(r => r.name === name), maturity: 1 };
      await stage.load(recipe, { level: 'film', view: 'Face', mode: 'Talk', filmAngle: true }, { ...takes[0] });
      for (const f of probe ? [221] : [200, 212, 217, 221, 228]) {
        const images = [];
        for (const [i, take] of takes.entries()) {
          if (probe && !i) continue;
          stage.actor.clip.tracks = take.tracks;
          stage.render(f / 24, true);
          images[i] = stage.canvas.toDataURL().split(',')[1];
          await window.savePose(name + '-' + f + '-' + i, images[i]);
        }
        if (!probe && (images[0] === images[1]) !== (f === 228)) throw Error('Unexpected pose difference ' + name + ' ' + f);
      }
    }
  }, { takes, probe: lighting === '--lighting' });
});
