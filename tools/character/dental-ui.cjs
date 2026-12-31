// Compare the same posed mesh in the running editor, including recipe export.
const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
const { readFileSync, writeFileSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');
const out = process.argv[2];
mkdirSync(out, { recursive: true });
runCache(async page => {
  const url = new URL(page.url());
  url.search = '?test=1&take=flow&actor=Reed&edit=dentalShade&dentalShade=100&warmth=100&attention=100&diction=100&eyeSmile=0&frame=135';
  await page.setViewportSize({ width: 1200, height: 860 });
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  const slider = page.locator('#edit-dentalShade');
  async function capture(amount) {
    await page.waitForFunction(value => test.stage.actor.recipe.dentalShade === value &&
      !document.getElementById('sheet').disabled, amount);
    assert.equal(await slider.inputValue(), String(amount));
    const data = await page.evaluate(value => {
      const { stage } = test;
      if (Math.round(stage.state.time * 24) !== 135) throw Error('Time changed');
      stage.render(135 / 24, true);
      const { actor } = stage.actor;
      const { color, position } = actor.mesh.geometry.attributes;
      if (!window.dental) window.dental = {
        head: actor.head, vertices: position.array.slice(), colors: color.array.slice(),
      };
      if (dental.head !== actor.head || dental.vertices.some((x, i) => x !== position.array[i]))
        throw Error('Shade changed posed geometry');
      const changed = dental.colors.some((x, i) => x !== color.array[i]);
      if (changed !== (value === 0)) throw Error('Unexpected enamel buffer');
      return stage.canvas.toDataURL('image/png').split(',')[1];
    }, amount);
    const image = Buffer.from(data, 'base64');
    writeFileSync(join(out, 'web-' + amount + '.png'), image);
    return image;
  }
  const on = await capture(100);
  const download = page.waitForEvent('download');
  await page.click('#save');
  const recipe = JSON.parse(readFileSync(await (await download).path(), 'utf8'));
  assert.equal(recipe.dentalShade, 100);
  assert.equal(recipe.eyeSmile, 0);
  await slider.fill('0');
  const off = await capture(0);
  assert.ok(!on.equals(off));
  await page.click('#undo');
  assert.ok((await capture(100)).equals(on));
  console.log('Enamel changed in place, saved and restored with identical pixels');
});
