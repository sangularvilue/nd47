const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
runCache(async (page) => {
  const url = new URL(page.url());
  const quiet = process.argv.includes('--quiet');
  url.search = '?test=1&take=' + (quiet ? 'quiet' : 'mature') + '&actor=Reed&frame=123';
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
  assert.equal(await page.locator('#takeMix').evaluate(el => !el.hidden), quiet);
  const angle = () => page.getAttribute('#filmAngle', 'aria-pressed');
  assert.equal(await angle(), String(quiet));
  if (quiet) {
    await page.click('#front');
    assert.equal(await angle(), 'false');
    await page.click('#filmAngle');
    assert.equal(await angle(), 'true');
    for (const label of ['Direct sun', 'Soft light']) {
      await page.click('#light');
      assert.equal(await page.textContent('#light'), label);
      assert.equal(await angle(), 'true');
      assert.deepEqual(await state(), ['Reed', 1, 123]);
    }
    await page.locator('#articulation').evaluate(slider => {
      slider.closest('details').open = true;
      slider.value = '37';
      slider.dispatchEvent(new Event('input'));
    });
    assert.equal(await page.locator('#articulationValue').textContent(), '37%');
  }
  await page.getByRole('button', { name: 'Imani', exact: true }).click();
  await page.waitForFunction(() => test.stage.actor.recipe.name === 'Imani');
  assert.deepEqual(await state(), ['Imani', 1, 123]);
  const baked = await page.evaluate(() => !!test.stage.actor.clip.tracks.mouthSmile_L);
  assert.equal(baked, quiet);
  if (quiet) {
    assert.equal(await page.evaluate(() => test.stage.actor.clip.delivery.articulationMix), 0.37);
    const download = page.waitForEvent('download');
    await page.locator('#saveTracks').click();
    const saved = JSON.parse(require('node:fs').readFileSync(await (await download).path(), 'utf8'));
    assert.equal(saved.delivery.articulationMix, 0.37);
    await page.click('#otherCast');
    await page.waitForURL(/cast=ages/);
    await page.waitForFunction(() => window.ready);
    assert.deepEqual(await state(), ['Imani', 0.83, 123]);
    assert.equal(await angle(), 'true');
    assert.equal(await page.inputValue('#articulation'), '37');
  }
  console.log(url.search, 'retains the delivery and frame when switching identities');
});
