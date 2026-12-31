const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');

runCache(async page => {
  const url = new URL(page.url());
  url.search = '?test=1&take=flow&actor=Reed&warning=100&frame=217&edit=lidWeight&lidWeight=-50';
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  const slider = page.locator('#edit-lidWeight');
  const check = async weight => {
    await page.waitForFunction(w => test.stage.actor?.recipe.lidWeight === w, weight);
    assert.equal(await slider.inputValue(), String(weight));
    assert.deepEqual(await page.evaluate(() => [
      test.recipe().lidWeight, test.stage.actor.recipe.name, Math.round(test.stage.state.time * 24),
    ]), [weight, 'Reed', 217]);
  };
  await check(-50);
  await slider.fill('25');
  await check(25);
  await page.locator('#undo').click();
  await check(-50);
  console.log('Reed keeps frame 217 through a signed lid edit and undo');
});
