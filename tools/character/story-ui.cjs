const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const reading = process.env.READING_TAKE || 'story';
const expected = require('../../assets/character/' + reading + '-track.json');
const quiet = require('../../assets/character/quiet-track.json');

runCache(async page => {
  const url = new URL(page.url());
  url.search = '?test=1&take=' + reading + '&actor=Reed&frame=82';
  await page.setViewportSize({ width: 960, height: 720 });
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  assert.equal(await page.locator('#accentRows input').count(), reading === 'flow' ? 14 : 5);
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
  if (reading === 'flow') {
    await page.getByRole('slider', { name: 'TH reach on month' }).fill('100');
    await page.getByRole('button', { name: 'TH reach', exact: true }).click();
    assert.equal((await snapshot()).frame, 106);
    const recovery = page.getByRole('slider', { name: 'Slower reopening on glance' });
    assert.ok(await recovery.isDisabled());
    await page.getByRole('slider', { name: 'Lid follow on glance' }).fill('100');
    await recovery.fill('100');
    await page.getByRole('button', { name: 'Slower reopening', exact: true }).click();
    assert.equal((await snapshot()).frame, 200);
    await page.getByRole('button', { name: 'Lid follow', exact: true }).click();
    assert.equal((await snapshot()).frame, 198);
    await page.getByRole('slider', { name: 'Concern on Warning' }).fill('100');
    await page.getByRole('slider', { name: 'Brow and cheek on Warning' }).fill('100');
    await page.getByRole('button', { name: 'Concern', exact: true }).click();
    assert.equal((await snapshot()).frame, 217);
    await page.getByRole('slider', { name: 'Eye emphasis on Knights' }).fill('100');
    await page.getByRole('button', { name: 'Eye emphasis', exact: true }).click();
    assert.equal((await snapshot()).frame, 165);
    await page.getByRole('slider', { name: 'Upper lip on Queen Guinevere' }).fill('100');
    await page.getByRole('slider', { name: 'Smile on Queen Guinevere' }).fill('100');
    await page.getByRole('slider', { name: 'Look back on Queen Guinevere' }).fill('100');
    await page.getByRole('button', { name: 'Look back', exact: true }).click();
    assert.equal((await snapshot()).frame, 128);
    await page.getByRole('button', { name: 'Guinevere', exact: true }).click();
    await slider.fill('80');
    await slider.fill('0');
  }
  const directed = await snapshot();
  await page.locator('#otherCast').focus();
  const href = new URL(await page.locator('#otherCast').getAttribute('href'), url);
  assert.equal(href.searchParams.get('accents'), '100,100,0,100,100');
  assert.equal(href.searchParams.get('take'), reading);
  if (reading === 'flow') assert.equal(href.searchParams.get('warmth'), '100');
  if (reading === 'flow') assert.equal(href.searchParams.get('attention'), '100');
  if (reading === 'flow') assert.equal(href.searchParams.get('diction'), '100');
  if (reading === 'flow') assert.equal(href.searchParams.get('inflection'), '100');
  if (reading === 'flow') assert.equal(href.searchParams.get('warning'), '100');
  if (reading === 'flow') assert.equal(href.searchParams.get('response'), '100');
  if (reading === 'flow') assert.equal(href.searchParams.get('settle'), '100');
  if (reading === 'flow') assert.equal(href.searchParams.get('recovery'), '100');
  if (reading === 'flow') assert.equal(href.searchParams.get('tongue'), '100');
  await page.locator('#eyePanel summary').click();
  const gaze = () => page.evaluate(async () => {
    const {sample} = await import('./src/character/performance.mjs');
    return sample(test.stage.actor.clip,135/24).gazeX;
  });
  const before = await gaze();
  await page.locator('#eyeHorizontal').fill('4');
  assert.ok(Math.abs(await gaze() - before - 4*Math.PI/180) < 1e-7);
  await page.click('#eyeUndo');
  assert.equal(await gaze(),before);
  await page.locator('#eyeHorizontal').fill('3');
  const download = page.waitForEvent('download');
  await page.click('#saveTracks');
  const saved = JSON.parse(readFileSync(await (await download).path()));
  assert.equal(saved.tracks.browInnerUp_L[270][1], directed.brow);
  assert.equal(saved.delivery.eyeAdjustments.length,1);
  if (reading === 'flow') {
    assert.ok(saved.tracks.tongueReach.some(([t,v]) => t > 4.38 && t < 4.44 && v > 0.95));
    assert.ok(saved.tracks.eyeBlink_L[400][1] > expected.tracks.eyeBlink_L[400][1] + 0.08);
    assert.ok(saved.tracks.eyeBlink_L[395][1] > expected.tracks.eyeBlink_L[395][1] + 0.12);
    assert.ok(saved.tracks.jawOffset.find(([time]) => time === 217 / 24)[1] >= 0.089);
    assert.ok(saved.tracks.browDown_R[434][1] > 0.35);
    assert.ok(saved.tracks.cheekRaiser_R[440][1] > 0.45);
    assert.ok(saved.tracks.eyeWide_L[330][1] > 0.32);
    assert.ok(saved.tracks.mouthUpperUp_L[270][1] > 0.36);
    assert.ok(saved.tracks.neckYaw[256][1] < expected.tracks.neckYaw[256][1] - 0.06);
    assert.ok(saved.tracks.gazeX[244][1] < expected.tracks.gazeX[244][1] - 0.07);
  } else assert.deepEqual(saved.tracks.gazeX, expected.tracks.gazeX);
  assert.deepEqual(saved.tracks.jawOffset, directed.jaw);
  if (reading === 'flow') assert.ok(directed.jaw.find(([t]) => t === 134 / 24)[1] > 0.05);
  if (reading === 'flow') assert.ok(saved.tracks.mouthSmile_L[272][1] > 0.3);
  await page.click('#resetAccents');
  assert.equal(await page.evaluate(() => 'tongueReach' in test.stage.actor.clip.tracks), false);
  assert.equal(await page.evaluate(() => test.stage.actor.clip.tracks.mouthSmile_L[272][1]),
    expected.tracks.mouthSmile_L[272][1]);
  assert.equal(await page.evaluate(() => test.stage.actor.clip.tracks.eyeWide_L[330][1]),
    expected.tracks.eyeWide_L[330][1]);
  assert.equal(await page.evaluate(() => test.stage.actor.clip.tracks.eyeBlink_L[395][1]),
    expected.tracks.eyeBlink_L[395][1]);
  assert.deepEqual(await snapshot(), start);
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  console.log('Story accents passed seek, edit, cast link, save and reset');
});
