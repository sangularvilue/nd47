const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

runCache(async (page) => {
  const url = new URL(page.url());
  url.search = '?test=1&take=flow&cast=ages&actor=Soren&frame=135&edit=weathering';
  await page.setViewportSize({ width: 840, height: 640 });
  const load = async () => {
    await page.goto(url.href);
    await page.waitForFunction(() => window.ready);
  };
  const at = async (name, weathering) =>
    page.waitForFunction(
      ([name, weathering]) => {
        const { recipe } = test.stage.actor;
        return (
          recipe.name === name &&
          recipe.weathering === weathering &&
          Math.round(test.stage.state.time * 24) === 135
        );
      },
      [name, weathering],
    );

  await load();
  await at('Soren', 0);
  const control = page.getByRole('slider', { name: 'Skin weathering', exact: true });
  assert.equal(await control.inputValue(), '0');
  const originalActor = await page.evaluateHandle(() => test.stage.actor);
  await control.fill('97');
  await at('Soren', 97);
  assert.ok(await originalActor.evaluate((actor) => actor !== test.stage.actor));
  await originalActor.dispose();

  const download = page.waitForEvent('download');
  await page.click('#save');
  const saved = JSON.parse(readFileSync(await (await download).path(), 'utf8'));
  assert.equal(saved.name, 'Soren');
  assert.equal(saved.weathering, 97);
  await page.click('#undo');
  await at('Soren', 0);
  assert.equal(await control.inputValue(), '0');

  url.searchParams.set('weathering', '23');
  await load();
  await at('Soren', 23);
  assert.equal(await control.inputValue(), '23');
  await page.getByRole('button', { name: 'Reed', exact: true }).click();
  await at('Reed', 0);
  await page.getByRole('button', { name: 'Skin', exact: true }).click();
  assert.equal(await control.count(), 0);

  console.log('Skin weathering rebuilt Soren at frame 135, saved, undid and respected the youth bypass');
});
