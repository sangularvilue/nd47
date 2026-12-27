// Exercise live keys without mutating a preset or changing the playhead.
const { run } = require('./browser.cjs');
const fs = require('node:fs');
const assert = require('node:assert/strict');

run(
  async (page) => {
    await page.selectOption('#tier', 'game');
    await page.waitForFunction(() => test.stage.actor.level === 'game');
    await page.click('.edit > details > summary');
    await page.click('#recital');
    await page.waitForFunction(
      () => test.stage.actor.clip.delivery?.inflection && +document.querySelector('#time').value > 2,
    );
    await page.click('#eyePanel summary');
    const keys = () => page.evaluate(() => test.stage.actor.clip.delivery.eyeKeys);
    const seek = (frame) => page.evaluate((i) => test.seek(i / 24), frame);
    await seek(130);
    await page.fill('#eyeHorizontal', '-2');
    await page.fill('#eyeVertical', '1');
    await page.fill('#eyeRelax', '60');
    const row = (await keys())[0];
    assert.equal(row[0], 130 / 24);
    assert.equal(row[1], (-2 * Math.PI) / 180);
    assert.equal(row[2], Math.PI / 180);
    assert.equal(row[3], 0.6);
    await page.click('#eyeUndo');
    assert.equal((await keys())[0][3], 0);
    await seek(132);
    await page.click('#eyeAdd');
    assert.equal((await keys()).length, 2);
    await page.click('#eyePrev');
    assert.equal(await page.inputValue('#eyeHorizontal'), '-2');
    await page.click('#eyeRemove');
    assert.equal((await keys()).length, 1);
    await page.click('#eyeUndo');
    assert.equal((await keys()).length, 2);
    await page.click('#eyeNext');
    assert.equal(await page.inputValue('#time'), '5.5');
    const data = fs.readFileSync('docs/character/evidence/settled.json');
    const expected = JSON.parse(data);
    await page.setInputFiles('#trackFile', {
      name: 'settled.json',
      mimeType: 'application/json',
      buffer: data,
    });
    await page.waitForFunction(() => test.stage.actor.clip.delivery.eyeKeys?.length === 6);
    await seek(133);
    assert.equal(await page.inputValue('#eyeRelax'), '74');
    assert.ok(await page.isDisabled('#eyeUndo'));
    if (process.argv[2]) {
      await page.locator('#eyePanel').scrollIntoViewIfNeeded();
      await page.screenshot({ path: process.argv[2] });
    }
    await page.click('#cast button:nth-child(2)');
    await page.waitForFunction(() => test.stage.actor.recipe.name === 'Ellis');
    const wait = page.waitForEvent('download');
    await page.click('#saveTracks');
    const file = await (await wait).path();
    assert.deepEqual(JSON.parse(fs.readFileSync(file)), expected);
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    await page.click('#recital');
    await page.waitForFunction(() => !test.stage.actor.clip.delivery.eyeKeys);
    assert.equal(await page.inputValue('#eyeRelax'), '0');
    await page.click('#gesture');
    await page.waitForFunction(() => test.stage.actor.clip.targets?.hand_l);
    assert.ok(await page.isHidden('#eyePanel'));
    console.log('Gaze editing, undo, key navigation, transfer, saved file and narrow layout passed');
  },
  { width: 1160, height: 830 },
);
