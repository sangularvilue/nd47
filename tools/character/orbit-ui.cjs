// Exercise actual slider, JSON save and undo. Save matched WebGL portraits.
const { runCache } = require('./browser.cjs');
const { readFileSync, writeFileSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const out = process.argv[2];
mkdirSync(out, { recursive: true });
runCache(async page => {
  const url = new URL(page.url());
  url.search = '?test=1&take=flow&actor=Reed&edit=eyeSmile&warmth=100&attention=100&frame=136';
  await page.setViewportSize({ width: 1200, height: 860 });
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  const slider = page.locator('#edit-eyeSmile');
  const waitFor = async (name, amount) => page.waitForFunction(({ name, amount }) => {
    const { stage } = test;
    return stage.actor.recipe.name === name && stage.actor.recipe.eyeSmile === amount &&
      Math.round(stage.state.time * 24) === 136 && !document.getElementById('sheet').disabled;
  }, { name, amount });
  const capture = async name => {
    const { shot, face } = await page.evaluate(() => {
      const { stage } = test;
      stage.render(136 / 24, true);
      const positions = stage.actor.actor.mesh.geometry.attributes.position.array;
      const bytes = new Uint8Array(positions.buffer, positions.byteOffset, positions.byteLength);
      let body = '';
      for (let i = 0; i < bytes.length; i += 16384)
        body += String.fromCharCode(...bytes.subarray(i, i + 16384));
      return { shot: stage.canvas.toDataURL('image/png').split(',')[1], face: btoa(body) };
    });
    writeFileSync(join(out, name + '.png'), Buffer.from(shot, 'base64'));
    const data = Buffer.from(face, 'base64');
    writeFileSync(join(out, name + '.bin'), data);
    return data;
  };
  for (const [i, name] of ['Reed', 'Imani', 'Soren'].entries()) {
    const amount = require('../../assets/character/audition.json').find(r => r.name === name).eyeSmile;
    if (i) await page.locator('#cast').getByText(name, { exact: true }).click();
    await waitFor(name, amount);
    assert.equal(await slider.inputValue(), String(amount));
    await page.evaluate(() => { window.boundHead = test.stage.actor.actor.head; });
    const live = await capture(name);
    await slider.fill('0');
    await waitFor(name, 0);
    assert.ok(await page.evaluate(() => window.boundHead === test.stage.actor.actor.head));
    assert.ok(!live.equals(await capture(name + '-off')));
    if (i === 0) {
      const download = page.waitForEvent('download');
      await page.click('#save');
      const recipe = JSON.parse(readFileSync(await (await download).path(), 'utf8'));
      assert.equal(recipe.eyeSmile, 0);
      assert.equal(recipe.cheekDetail, amount);
    }
    await page.click('#undo');
    await waitFor(name, amount);
    assert.deepEqual(await capture(name), live);
    console.log(name, amount, 'edited in place, undo matched');
  }
});
