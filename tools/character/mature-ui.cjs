const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
runCache(async (page) => {
  const url = new URL(page.url());
  url.search = '?test=1&take=mature&actor=Reed&frame=123';
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  assert.equal(await page.inputValue('#edit-maturity'), '1');
  assert.equal(await page.locator('#cast button').count(), 10);
  const state = () => page.evaluate(() => [
    test.stage.actor.recipe.name,
    test.stage.actor.recipe.maturity,
    Math.round(test.stage.state.time * 24),
  ]);
  assert.deepEqual(await state(), ['Reed', 1, 123]);
  await page.getByRole('button', { name: 'Imani', exact: true }).click();
  await page.waitForFunction(() => test.stage.actor.recipe.name === 'Imani');
  assert.deepEqual(await state(), ['Imani', 1, 123]);
  console.log('Mature reading retains frame 123 when switching identities');
});
