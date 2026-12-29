const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const expected = require('../../assets/character/story-track.json');
const quiet = require('../../assets/character/quiet-track.json');

runCache(async page => {
  const url = new URL(page.url());
  url.search = '?test=1&take=story&actor=Reed&frame=82';
  await page.setViewportSize({ width: 960, height: 720 });
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  assert.equal(await page.locator('#accentRows input').count(), 5);
  const snapshot = () => page.evaluate(() => {
    const { stage } = test;
    return {
      frame: Math.round(24 * stage.state.time),
      actor: stage.actor.recipe.name,
      brow: stage.actor.clip.tracks.browInnerUp_L[2 * 135][1],
      jaw: stage.actor.clip.tracks.jawOffset,
    };
  });
  assert.equal((await snapshot()).frame, 82);
  await page.getByRole('button', { name: 'Guinevere' }).click();
  const start = await snapshot();
  assert.equal(start.frame, 135);
  const slider = page.getByRole('slider', { name: 'Guinevere accent' });
  await slider.fill('0');
  const edited = await snapshot();
  assert.deepEqual(edited, { ...start, brow: quiet.tracks.browInnerUp_L[270][1] });
  assert.notEqual(edited.brow, start.brow);
  await page.locator('#otherCast').focus();
  const href = new URL(await page.locator('#otherCast').getAttribute('href'), url);
  assert.equal(href.searchParams.get('accents'), '100,100,0,100,100');
  assert.equal(href.searchParams.get('take'), 'story');
  const download = page.waitForEvent('download');
  await page.click('#saveTracks');
  const saved = JSON.parse(readFileSync(await (await download).path()));
  assert.equal(saved.tracks.browInnerUp_L[270][1], edited.brow);
  assert.deepEqual(saved.tracks.jawOffset, expected.tracks.jawOffset);
  await page.click('#resetAccents');
  assert.deepEqual(await snapshot(), start);
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  console.log('Story accents passed seek, edit, cast link, save and reset');
});
