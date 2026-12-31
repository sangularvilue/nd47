// Test a preset link, live signed edit, persistence and exact undo at a held time.
const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
runCache(async page => {
  const url = new URL(page.url());
  const lids = process.argv.includes('--lids');
  const key = lids ? 'lidWeight' : 'cheekVolume';
  const start = lids ? 100 : -68;
  url.search = '?test=1&take=flow&cast=ages&contour=1&actor=Lane&edit=cheekVolume&warmth=100&attention=100&diction=100&inflection=100&frame=165';
  if (lids) {
    url.searchParams.set('edit', key);
    url.searchParams.set('actor', 'Soren');
    url.searchParams.set(key, start);
  }
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  const slider = page.locator('#edit-' + key);
  assert.equal(await slider.inputValue(), String(start));
  await page.evaluate(() => {
    const head = test.stage.actor.actor;
    window.before = { head, pose: head.mesh.geometry.attributes.position.array.slice() };
  });
  async function check(value) {
    await page.waitForFunction(([k, v]) => test.stage.actor.recipe[k] === v &&
      !document.getElementById('sheet').disabled, [key, value]);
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
  assert.equal(recipe[key], 85);
  if (!lids) assert.deepEqual([recipe.chinDepth, recipe.noseWidth], [72, -58]);
  await page.click('#undo');
  assert.equal(await check(start), 0);
  console.log(recipe.name, 'restored exactly at frame 165 after editing and exporting');
});
