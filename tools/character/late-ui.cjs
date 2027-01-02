const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
const recipe = require('../../assets/character/soren-late.json');

runCache(async (page) => {
  const url = new URL(page.url());
  url.search =
    '?test=1&take=flow&variant=soren-late&actor=Soren&frame=135&edit=weathering&warmth=100&diction=100&attention=100&inflection=100&warning=100&response=100&settle=100&recovery=100';
  await page.setViewportSize({ width: 840, height: 640 });
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  assert.deepEqual(await page.evaluate(() => test.stage.actor.recipe), recipe);
  assert.equal(await page.getByRole('slider', { name: 'Skin weathering', exact: true }).inputValue(), '100');
  assert.equal(await page.evaluate(() => Math.round(test.stage.state.time * 24)), 135);
  console.log('Matched Soren saved recipe and frame');
});
