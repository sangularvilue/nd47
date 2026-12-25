const { run } = require('./browser.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const out = process.argv[2] || 'review';
fs.mkdirSync(out, { recursive: true });
run(
  async (p) => {
    await p.screenshot({ path: out + '/editor.png' });
    await p.click('#copy');
    assert.equal(await p.inputValue('#name'), 'Reed copy');
    await p.click('#undo');
    assert.equal(await p.inputValue('#name'), 'Reed');
    await p.locator('#edit-height').press('ArrowRight');
    await p.waitForFunction(() => test.stage.actor.recipe.height === 178);
    await p.click('#undo');
    await p.waitForFunction(() => test.stage.actor.recipe.height === 177);
    await p.getByRole('button', { name: 'Hair', exact: true }).click();
    await p.selectOption('#edit-cut', 'Chin bob');
    assert.equal(await p.inputValue('#edit-length'), '20');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#save')]);
    const file = await dl.path();
    assert.equal(JSON.parse(fs.readFileSync(file)).cut, 'Chin bob');
    await p.click('#reset');
    await p.setInputFiles('#file', file);
    await p.waitForFunction(() => test.stage.actor.recipe.cut === 'Chin bob');
    await p.setInputFiles('#file', {
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"version":2}'),
    });
    await p.waitForFunction(() => document.querySelector('#status').textContent.includes('v1'));
    assert.equal(await p.inputValue('#edit-cut'), 'Chin bob');
    await p.click('#reset');
    await p.selectOption('#tier', 'game');
    await p.waitForFunction(() => test.stage.actor.level === 'game');
    await p.click('#play');
    await p.waitForFunction(() => +document.querySelector('#time').value > 0);
    await p.click('#play');
    await p.click('details summary');
    await p.click('#gesture');
    await p.waitForFunction(() => test.stage.actor.clip.targets?.hand_l && test.stage.state.view === 'Body');
    await p.evaluate(() => test.seek(1.1));
    await p.screenshot({ path: out + '/reach.png' });
    await p.click('#speech');
    await p.waitForFunction(
      () => test.stage.actor.clip.audio === 'cart.ogg' && test.stage.state.view === 'Face',
    );
    await p.click('details summary');
    await p.click('#views button:nth-child(3)');
    await p.waitForFunction(() => test.stage.state.view === 'Crowd' && test.stage.stats().triangles === 386);
    await p.selectOption('#batch', 'mesh');
    await p.waitForFunction(() => test.stage.stats().triangles === 210818);
    await p.click('#views button:first-child');
    await p.waitForFunction(() => test.stage.state.view === 'Face' && test.stage.actor.level === 'game');
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForFunction(() => test.stage.canvas.width === 390);
    await p.screenshot({ path: out + '/phone.png' });
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390);
    console.log('Browser controls, invalid load, JSON round trip, playback and narrow viewport passed');
  },
  { width: 1280, height: 840 },
);
