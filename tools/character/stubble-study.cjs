// Bake the current and historical skin on the same chart. Compare them
// on the same posed WebGL head so the light, geometry and keys cannot drift.
const { runCache } = require('./browser.cjs');
const { execFileSync } = require('node:child_process');
const { mkdirSync, writeFileSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const [dir, take] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
runCache(async page => {
  for (const name of ['face','shave']) {
    const body = execFileSync('git', ['show', 'df6c9bf:src/character/' + name + '.mjs'], {encoding:'utf8'})
      .replace("from './shave.mjs'", "from './original-shave.mjs'");
    await page.route('**/src/character/original-' + name + '.mjs', route =>
      route.fulfill({ body, contentType:'text/javascript' }));
  }
  await page.exposeFunction('storeSkin', (key, png) => {
    writeFileSync(join(dir, key + '.png'), Buffer.from(png.split(',')[1], 'base64'));
    console.log(key);
  });
  const audit = await page.evaluate(async track => {
    const { skinMap: previous } = await import('./src/character/original-face.mjs');
    const { skinMap } = await import('./src/character/face.mjs');
    const { skinFolds } = await import('./src/character/skin.mjs');
    const { createStage } = await import('./src/character/stage.mjs');
    const { withContour } = await import('./src/character/contour.mjs');
    const actors = await (await fetch('./assets/character/ages.json')).json();
    const [source, pigment] = await Promise.all(['./assets/people2/man_c.webp','./assets/character/pigment.png']
      .map(async src => { const image = new Image(); image.src = src; await image.decode(); return image; }));
    const mount = document.createElement('div');
    mount.style.cssText = 'width:384px;height:384px';
    document.body.append(mount);
    const stage = createStage(mount);
    const result = [];
    for (const name of ['Niko', 'Lane', 'Soren', 'Tomas', 'Imani']) {
      const r = withContour(actors.find(a => a.name === name));
      if (name === 'Soren') r.lidWeight = 25;
      const render = ['Niko', 'Lane', 'Soren'].includes(name);
      if (render) await stage.load(r, { level:'film', view:'Face', mode:'Talk', filmAngle:true }, track);
      const folds = skinFolds(r);
      const old = previous(r, source, 1536, pigment, folds);
      const material = render ? stage.actor.actor.mesh.material[0] : null;
      const current = material ? material.map : skinMap(r, source, 1536, pigment, folds);
      const samples = [];
      let reference;
      for (const map of [old, current]) {
        const px = map.image.getContext('2d').getImageData(0,0,1536,1024).data;
        let total = 0, chroma = 0, count = 0, changed = 0;
        for (let i = 0; i < px.length; i += 4) {
          const x = i / 4 % 1536, y = Math.floor(i / 6144), u = Math.abs(x - 512);
          if (reference && (reference[i] !== px[i] || reference[i+1] !== px[i+1] || reference[i+2] !== px[i+2])) {
            changed++;
            if (!r.beard || y < 280 || x >= 1024 || (u < 59 && y > 548 && y < 618))
              throw Error('Unexpected colour change on ' + name + ' at ' + x + ',' + y);
          }
          if (y < 550 || y > 735 || u < 148 || u > 244) continue;
          const luma = j => 0.3 * px[j] + 0.6 * px[j+1] + 0.1 * px[j+2];
          const red = j => px[j] - px[j+1];
          total += Math.abs(luma(i) - luma(i - 4));
          chroma += Math.abs(red(i) - red(i - 4));
          count++;
        }
        samples.push({ lumaStep:total/count, redGreenStep:chroma/count, changed });
        if (render) {
          material.map = map;
          stage.render(165/24, true);
          await storeSkin(name + (reference ? '' : '-before'), stage.canvas.toDataURL());
        }
        reference = px;
      }
      old.dispose();
      if (!render) current.dispose();
      result.push({ name, beard:r.beard, gray:r.gray, before:samples[0], after:samples[1] });
    }
    return result;
  }, JSON.parse(readFileSync(take)));
  writeFileSync(join(dir, 'stubble.json'), JSON.stringify(audit, null, 2) + '\n');
});
