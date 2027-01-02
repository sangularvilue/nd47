const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
const { eyeAdjustments, fps } = require('../../assets/character/listener.json');
runCache(async page => {
  const url = new URL(page.url());
  url.search = '?test=1&take=flow&gaze=listener&cast=ages&actor=Imani&weathering=100&frame=209&warmth=100&attention=100&inflection=100&diction=100&warning=100&response=100&settle=100&recovery=100';
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  assert.equal(await page.evaluate(() => test.stage.actor.recipe.name), 'Imani');
  const keys = () => page.evaluate(() => test.stage.actor.clip.delivery.eyeAdjustments);
  const expected = eyeAdjustments.map(([frame,...rest]) => [frame / fps,...rest]);
  assert.deepEqual(await keys(), expected);
  assert.equal(await page.textContent('#eyeCount'), 'Key 4 of 8');
  await page.click('#eyeRemove');
  assert.equal((await keys()).length, 7);
  await page.click('#eyeUndo');
  assert.deepEqual(await keys(), expected);
  console.log('Imani, listener layer, removal and undo verified');
});
