// Exercise the actual cast controls and capture the editor at one speech frame.
const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const cast = require('../../assets/character/audition.json');
const track = require('../../assets/character/audition-track.json');
const out = process.argv[2];
if (out) mkdirSync(out, { recursive: true });
runCache(async (page) => {
  const url = new URL(page.url());
  url.searchParams.set('take', 'audition');
  url.searchParams.set('actor', 'Reed');
  await page.setViewportSize({ width: 1220, height: 880 });
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  let frame = 0;
  async function check(actor, view = 'Face') {
    await page.waitForFunction(({ actor, view }) =>
      test.stage.state.view === view && Object.keys(actor).every(k => test.stage.actor.recipe[k] === actor[k]),
      { actor, view });
    assert.deepEqual(await page.evaluate(() => test.stage.actor.clip), track);
    assert.equal(await page.evaluate(() => Math.round(test.stage.state.time * 24)), 115);
    if (out) await page.screenshot({ path: out + '/' + ++frame + '.png' });
  }
  const click = (id, name) => page.locator('#' + id).getByText(name, { exact: true }).click();
  const [reed, ellis, lane] = cast;
  await check(reed);
  await click('cast', 'Ellis');
  await check(ellis);
  await click('tabs', 'Hair');
  await page.selectOption('#edit-cut', 'Ivy league');
  await check({ ...ellis, ...await page.evaluate(async () => (await import('./src/character/recipe.mjs')).styles['Ivy league']) });
  await page.click('#reset');
  await check(ellis);
  await click('tabs', 'Build');
  await click('views', 'Body');
  await check(ellis, 'Body');
  await click('cast', 'Lane');
  await check(lane, 'Body');
  await page.fill('#edit-height', '164');
  await check({ ...lane, height: 164 }, 'Body');
  await page.click('#reset');
  await click('tabs', 'Clothing');
  await page.fill('#edit-jacket', '#a44233');
  const rust = { ...lane, jacket: '#a44233' };
  await page.selectOption('#edit-fit', 'Loose');
  await page.selectOption('#edit-print', 'Bands');
  await check({ ...rust, fit: 'Loose', print: 'Bands' }, 'Body');
  await page.click('#undo');
  await check({ ...rust, fit: 'Loose' }, 'Body');
  await click('views', 'Face');
  await click('tabs', 'Skin');
  await check({ ...rust, fit: 'Loose' });
  console.log('Cast, cut, reset, height, color, fit, print and undo held the reading at frame 115');
});
