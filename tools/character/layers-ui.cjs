const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

runCache(async page => {
  const crown = process.argv.includes('--crown');
  const field = crown ? 'crownBreak' : 'frontLayers';
  const url = new URL(page.url());
  url.search = '?test=1&take=flow&cast=ages&actor=Imani&frame=135&frontLayers=100';
  url.searchParams.set('edit', field);
  url.searchParams.set(field, '100');
  await page.setViewportSize({ width: 730, height: 540 });
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  const slider = page.getByRole('slider', { name: crown ? 'Crown variation' : 'Face-framing locks', exact: true });
  assert.equal(await slider.inputValue(), '100');
  const original = await page.evaluateHandle(() => test.stage.actor);
  const read = () => original.evaluate((actor, crown) => {
    if (test.stage.actor !== actor) throw Error('Rebuilt the entire character');
    if (Math.round(test.stage.state.time * 24) !== 135) throw Error('Performance time changed');
    return test.stage.actor.actor.hair.guides.map(line => crown ? line[10] : line.at(-1));
  }, crown);
  const full = await read();
  await slider.fill('38');
  await page.waitForFunction(key => test.stage.actor.recipe[key] === 38, field);
  assert.ok((await read()).some((z, i) => z !== full[i]));
  const download = page.waitForEvent('download');
  await page.click('#save');
  assert.equal(JSON.parse(readFileSync(await (await download).path()))[field], 38);
  await page.click('#undo');
  await page.waitForFunction(key => test.stage.actor.recipe[key] === 100, field);
  assert.deepEqual(await read(), full);
  console.log(field, 'load, edit, save and undo passed');
});
