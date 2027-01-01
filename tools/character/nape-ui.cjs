const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
runCache(async page => {
  await page.goto(new URL('/docs/character/cast.html#nape', page.url()).href);
  const target = new URL(await page.locator('#nape a[href*="edit=neckLength"]').getAttribute('href'), page.url());
  target.searchParams.set('test', '1');
  await page.goto(target.href);
  await page.waitForFunction(() => window.ready);
  const check = async width => {
    await page.waitForFunction(w => test.stage.actor?.recipe.neckWidth === w, width);
    assert.deepEqual(await page.evaluate(() => [
      test.stage.actor.recipe.name, test.recipe().neckLength,
      Math.round(test.stage.state.time * 24), test.stage.state.yaw,
      document.querySelector('#tabs .active').textContent,
    ]), ['Ellis', -18, 167, 2, 'Proportions']);
  };
  await check(34);
  if (process.argv[2]) await page.screenshot({path:process.argv[2]});
  await page.locator('#edit-neckWidth').fill('0');
  await check(0);
  await page.locator('#undo').click();
  await check(34);
  console.log('Ellis nape view passed signed length, width edit, undo, pose and angle checks');
});
