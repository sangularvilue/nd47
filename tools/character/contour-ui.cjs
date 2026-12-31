// Test a preset link, live signed edit, persistence and exact undo at a held time.
const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
runCache(async page => {
  const url = new URL(page.url());
  url.search = '?test=1&take=flow&cast=ages&contour=1&actor=Lane&edit=cheekVolume&warmth=100&attention=100&diction=100&inflection=100&frame=165';
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  const slider = page.locator('#edit-cheekVolume');
  assert.equal(await slider.inputValue(), '-68');
  await page.evaluate(() => {
    const head = test.stage.actor.actor;
    window.before = { head, pose: head.mesh.geometry.attributes.position.array.slice() };
  });
  async function check(value) {
    await page.waitForFunction(v => test.stage.actor.recipe.cheekVolume === v &&
      !document.getElementById('sheet').disabled, value);
    const count = await page.evaluate(() => {
      const actor = test.stage.actor.actor;
      if (actor !== before.head) throw Error('Lost actor');
      if (Math.round(test.stage.state.time * 24) !== 165) throw Error('Lost time');
      const p = actor.mesh.geometry.attributes.position.array;
      return before.pose.reduce((n, x, i) => n + (p[i] !== x), 0);
    });
    return count;
  }
  await slider.fill('85');
  assert.ok(await check(85) > 100);
  const download = page.waitForEvent('download');
  await page.click('#save');
  const recipe = JSON.parse(readFileSync(await (await download).path(), 'utf8'));
  assert.deepEqual([recipe.cheekVolume, recipe.chinDepth, recipe.noseWidth], [85, 72, -58]);
  await page.click('#undo');
  assert.equal(await check(-68), 0);
  console.log('Lane restored exactly at frame 165 after editing and exporting');
});
