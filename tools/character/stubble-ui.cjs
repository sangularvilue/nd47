const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
runCache(async page => {
  await page.goto(new URL('/docs/character/cast.html#stubble', page.url()).href);
  const target = new URL(await page.locator('#stubble a[href*="edit=beard"]').getAttribute('href'), page.url());
  target.searchParams.set('test', '1');
  await page.goto(target.href);
  await page.waitForFunction(() => window.ready);
  assert.equal(await page.locator('#edit-beard').inputValue(), '78');
  assert.equal(await page.locator('#edit-gray').inputValue(), '91');
  assert.deepEqual(await page.evaluate(() => [
    test.stage.actor.recipe.name, test.stage.actor.recipe.lidWeight,
    Math.round(test.stage.state.time * 24), document.querySelector('#tabs .active').textContent,
  ]), ['Soren', 25, 165, 'Hair']);
  console.log('Soren stubble link opened Hair at frame 165');
});
