// Deep-link directly to an added identity, with its own pose and controls.
const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
runCache(async (page) => {
  const url = new URL(page.url());
  url.searchParams.set('take', 'audition');
  url.searchParams.set('actor', 'Amara');
  url.searchParams.set('frame', '111');
  await page.setViewportSize({width: 390, height: 844});
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  assert.equal(await page.locator('#cast button').count(), 10);
  assert.equal(await page.locator('#cast .active').textContent(), 'Amara');
  assert.equal(await page.locator('#edit-identity').inputValue(), 'Amara');
  assert.equal(await page.evaluate(() => test.stage.actor.recipe.identity), 'Amara');
  assert.equal(await page.evaluate(() => test.stage.state.time * 24), 111);
  assert.deepEqual(await page.evaluate(() => Array.from(document.querySelectorAll('#cast button'))
    .filter(b => b.scrollWidth > b.clientWidth).map(b => b.textContent)), []);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  if (process.argv[2]) await page.screenshot({path: process.argv[2]});
  console.log('Ten buttons on phone, selected Amara at 111');
});
