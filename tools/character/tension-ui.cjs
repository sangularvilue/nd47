const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

runCache(async (page) => {
  const url = new URL(page.url());
  url.search = '?test=1&take=flow&actor=Reed&edit=speechTension&frame=135';
  await page.setViewportSize({ width: 840, height: 640 });
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  const control = page.getByRole('slider', { name: 'Speech around mouth' });
  assert.equal(await control.inputValue(), '0');
  await control.fill('97');
  const at = async value => page.waitForFunction(v =>
    test.stage.actor.recipe.speechTension === v && Math.round(test.stage.state.time * 24) === 135, value);
  await at(97);
  const download = page.waitForEvent('download');
  await page.click('#save');
  const saved = JSON.parse(readFileSync(await (await download).path(), 'utf8'));
  assert.equal(saved.speechTension, 97);
  await page.click('#undo');
  await at(0);
  assert.equal(await control.inputValue(), '0');
  console.log('Reed held frame 135 through speech tension edit, save and undo');
});
