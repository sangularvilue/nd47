const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

runCache(async page => {
  const url = new URL(page.url());
  url.search = '?test=1&take=flow&cast=ages&actor=Imani&frame=135&edit=lashFan&lashFan=100';
  await page.setViewportSize({ width: 730, height: 540 });
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  const slider = page.getByRole('slider', { name: 'Lash fan (Film)', exact: true });
  assert.equal(await slider.inputValue(), '100');
  const actor = await page.evaluateHandle(() => test.stage.actor);
  const read = () => actor.evaluate(a => {
    if (a !== test.stage.actor || Math.round(test.stage.state.time * 24) !== 135)
      throw Error('Unexpected rebuild or time change');
    const geo = a.actor.head.getObjectByName('Eyelashes').geometry;
    return { tips: Array.from(geo.attributes.position.array), opacity: geo.attributes.color.getW(0) };
  });
  const full = await read();
  await slider.fill('38');
  await page.waitForFunction(() => test.stage.actor.recipe.lashFan === 38);
  const partial = await read();
  assert.notDeepEqual(partial.tips, full.tips);
  assert.ok(partial.opacity < full.opacity);
  const download = page.waitForEvent('download');
  await page.click('#save');
  assert.equal(JSON.parse(readFileSync(await (await download).path())).lashFan, 38);
  await page.click('#undo');
  await page.waitForFunction(() => test.stage.actor.recipe.lashFan === 100);
  assert.deepEqual(await read(), full);
  console.log('Lash fan load, in-place edit, save and exact undo passed');
});
