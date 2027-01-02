const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

const variants = [
  ['--profile', 'lipFullness', 'Lip fullness', 97],
  ['--restraint', 'restraint', 'Actor smile restraint', 97, 23],
  ['--bias', 'smileBias', 'Smile bias', -97, 23],
  ['--support', 'cornerSupport', 'Lip corner support · Film', 97, 23],
];
const [, key, label, target, queryValue] = variants.find(([flag]) => process.argv.includes(flag)) ??
  [null, 'speechTension', 'Speech around mouth', 97];
runCache(async (page) => {
  const url = new URL(page.url());
  url.search = '?test=1&take=flow&actor=Reed&frame=135&edit=' + key;
  await page.setViewportSize({ width: 840, height: 640 });
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  const control = page.getByRole('slider', { name: label, exact: true });
  assert.equal(await control.inputValue(), '0');
  if (key === 'smileBias') assert.equal(await control.getAttribute('aria-valuetext'), 'Neutral, 0');
  const originalActor = queryValue === undefined ? null : await page.evaluateHandle(() => test.stage.actor);
  await control.fill(String(target));
  const at = async value => page.waitForFunction(([key, v]) =>
    test.stage.actor.recipe[key] === v && Math.round(test.stage.state.time * 24) === 135, [key, value]);
  await at(target);
  if (key === 'smileBias') assert.equal(await control.getAttribute('aria-valuetext'), 'Actor right, -97');
  if (originalActor) assert.ok(await originalActor.evaluate(actor => actor === test.stage.actor));
  const download = page.waitForEvent('download');
  await page.click('#save');
  const saved = JSON.parse(readFileSync(await (await download).path(), 'utf8'));
  assert.equal(saved[key], target);
  await page.click('#undo');
  await at(0);
  assert.equal(await control.inputValue(), '0');
  if (originalActor) {
    assert.ok(await originalActor.evaluate(actor => actor === test.stage.actor));
    await originalActor.dispose();
    url.searchParams.set(key, queryValue);
    await page.goto(url.href);
    await page.waitForFunction(() => window.ready);
    await at(queryValue);
    assert.equal(await control.inputValue(), String(queryValue));
    if (key === 'smileBias') assert.equal(await control.getAttribute('aria-valuetext'), 'Actor left, 23');
  }
  console.log(label, 'held frame 135 through edit, save and undo');
});
