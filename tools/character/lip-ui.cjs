const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

runCache(async (page) => {
  const url = new URL(page.url());
  url.search = '?test=1&take=quiet&actor=Reed&frame=115';
  await page.setViewportSize({ width: 840, height: 640 });
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  const control = page.getByRole('slider', { name: 'Lip texture' });
  assert.equal(await control.inputValue(), '60');
  await control.fill('97');
  const at = async value => page.waitForFunction(v =>
    test.stage.actor.recipe.lipDetail === v && Math.round(test.stage.state.time * 24) === 115, value);
  await at(97);
  const download = page.waitForEvent('download');
  await page.click('#save');
  const saved = JSON.parse(readFileSync(await (await download).path(), 'utf8'));
  assert.equal(saved.lipDetail, 97);
  await page.click('#undo');
  await at(60);
  assert.equal(await control.inputValue(), '60');
  console.log('Reed held frame 115 through lip texture edit, save and undo');
});
