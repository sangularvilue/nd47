const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
runCache(async page => {
  await page.goto(new URL('/docs/character/cast.html#temples', page.url()).href);
  const target = new URL(await page.locator('#temples a[href*="edit=recession"]').getAttribute('href'), page.url());
  target.searchParams.set('test', '1');
  await page.goto(target.href);
  await page.waitForFunction(() => window.ready);
  assert.equal(await page.locator('#edit-recession').inputValue(), '90');
  assert.equal(await page.locator('#edit-gray').inputValue(), '91');
  assert.deepEqual(await page.evaluate(() => [
    test.stage.actor.recipe.name, test.stage.actor.recipe.lidWeight,
    Math.round(test.stage.state.time * 24), document.querySelector('#tabs .active').textContent,
  ]), ['Soren', 0, 165, 'Hair']);
  const slider = page.getByRole('slider', { name: 'Temple recession' });
  await slider.press('Home');
  await page.waitForFunction(() => test.stage.actor.recipe.recession === 0);
  await page.locator('#undo').click();
  await page.waitForFunction(() => test.stage.actor.recipe.recession === 90);
  assert.equal(await slider.inputValue(), '90');
  console.log('Soren temple link opened Hair at frame 165');
});
