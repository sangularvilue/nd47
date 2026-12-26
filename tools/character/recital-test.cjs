// Check the performance transport without forcing the whole campus to load.
const { run } = require('./browser.cjs');
const fs = require('node:fs');
const assert = require('node:assert/strict');

run(
  async (page) => {
    await page.selectOption('#tier', 'game');
    await page.waitForFunction(() => test.stage.actor.level === 'game');
    await page.click('details summary');
    await page.click('#recital');
    await page.waitForFunction(
      () => test.stage.actor.clip.delivery?.inflection && +document.querySelector('#time').value > 2,
    );
    assert.ok(await page.isEnabled('#audio'));
    await page.click('#audio');
    assert.equal(await page.textContent('#audio'), 'Sound on');
    await page.click('#play');
    await page.waitForFunction(() => +document.querySelector('#time').value > 2.25);
    await page.click('#play');
    const wait = page.waitForEvent('download');
    await page.click('#saveTracks');
    const file = await (await wait).path();
    const expected = JSON.parse(fs.readFileSync('docs/character/evidence/inflected.json'));
    assert.deepEqual(JSON.parse(fs.readFileSync(file)), expected);
    await page.click('#speech');
    await page.waitForFunction(() => !test.stage.actor.clip.delivery?.inflection);
    await page.setInputFiles('#trackFile', {
      name: 'recovered.json',
      mimeType: 'application/json',
      buffer: fs.readFileSync(file),
    });
    await page.waitForFunction(() => test.stage.actor.clip.delivery?.inflection);
    assert.ok(await page.isEnabled('#audio'));
    await page.click('#cast button:nth-child(2)');
    await page.waitForFunction(() => test.stage.actor.recipe.name === 'Ellis');
    assert.deepEqual(await page.evaluate(() => test.stage.actor.clip), expected);
    await page.click('#gesture');
    await page.waitForFunction(() => test.stage.actor.clip.targets?.hand_l);
    assert.ok(await page.isDisabled('#audio'));
    console.log('Pitch playback, save, reload, transfer to Ellis, and external clip isolation passed');
  },
  { width: 760, height: 560 },
);
