const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

const profile = process.argv.includes('--profile');
const key = profile ? 'lipFullness' : 'speechTension';
const label = profile ? 'Lip fullness' : 'Speech around mouth';
runCache(async (page) => {
  const url = new URL(page.url());
  url.search = '?test=1&take=flow&actor=Reed&frame=135&edit=' + key;
  await page.setViewportSize({ width: 840, height: 640 });
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  const control = page.getByRole('slider', { name: label });
  assert.equal(await control.inputValue(), '0');
  await control.fill('97');
  const at = async value => page.waitForFunction(([key, v]) =>
    test.stage.actor.recipe[key] === v && Math.round(test.stage.state.time * 24) === 135, [key, value]);
  await at(97);
  const download = page.waitForEvent('download');
  await page.click('#save');
  const saved = JSON.parse(readFileSync(await (await download).path(), 'utf8'));
  assert.equal(saved[key], 97);
  await page.click('#undo');
  await at(0);
  assert.equal(await control.inputValue(), '0');
  console.log(label, 'held frame 135 through edit, save and undo');
});
