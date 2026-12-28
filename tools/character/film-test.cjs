// Start on a precise source frame and verify a pristine copy survives editing.
const { runCache } = require('./browser.cjs');
const fs = require('node:fs');
const assert = require('node:assert/strict');
runCache(async (page) => {
  const take = JSON.parse(fs.readFileSync('docs/character/evidence/settled.json'));
  const url = new URL(page.url());
  url.searchParams.set('take', 'settled');
  url.searchParams.set('frame', '132');
  await page.setViewportSize({ width: 1140, height: 820 });
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  assert.equal(await page.inputValue('#time'), '5.5');
  assert.equal(await page.inputValue('#eyeRelax'), '70');
  assert.equal(await page.inputValue('#phrasing'), '85');
  assert.ok(await page.isVisible('#eyePanel input'));
  assert.deepEqual(await page.evaluate(() => test.stage.actor.clip), take);
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  await page.fill('#eyeRelax', '55');
  assert.equal(await page.evaluate(() => test.stage.actor.clip.delivery.eyeKeys.length), 7);
  await page.click('#filmTake');
  await page.waitForFunction(
    () =>
      test.stage.actor.clip.delivery.eyeKeys.length === 6 &&
      document.querySelector('#eyeRelax').value === '74',
  );
  assert.deepEqual(await page.evaluate(() => test.stage.actor.clip), take);
  url.searchParams.set('take', 'measured');
  url.searchParams.set('frame', '115');
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  const measured = JSON.parse(fs.readFileSync('docs/character/evidence/measured.json'));
  assert.equal(await page.inputValue('#restraint'), '85');
  assert.deepEqual(await page.evaluate(() => test.stage.actor.clip), measured);
  await page.fill('#restraint', '0');
  assert.deepEqual(await page.evaluate(() => test.stage.actor.clip), take);
  await page.fill('#restraint', '85');
  assert.deepEqual(await page.evaluate(() => test.stage.actor.clip), measured);
  assert.equal(await page.evaluate(() => Math.round(+document.querySelector('#time').value * 24)), 115);
  console.log('Film link at frame 132, manual adjustment and reset to frame 133 passed');
});
