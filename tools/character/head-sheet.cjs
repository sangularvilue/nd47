const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

runCache(async page => {
  const url = new URL(page.url());
  const actor = process.argv[3] || 'Reed';
  url.search = new URLSearchParams({ test: 1, take: 'quiet', actor, frame: 115 });
  await page.setViewportSize({ width: 850, height: 630 });
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  await page.getByText('Performance & export', { exact: true }).click();
  const state = () => page.evaluate(() => {
    const { stage } = test;
    return [stage.state, stage.canvas.width, stage.canvas.height, stage.actor.recipe];
  });
  const before = await state();
  assert.equal(Math.round(before[0].time * 24), 115);
  const promise = page.waitForEvent('download');
  await page.click('#sheet');
  const file = await promise;
  assert.equal(file.suggestedFilename(), actor + '-' + before[0].level + '-4.792s.png');
  assert.deepEqual(await state(), before);
  const png = readFileSync(await file.path());
  assert.equal(png.readUInt32BE(16), 1024);
  assert.equal(png.readUInt32BE(20), 1104);
  const unique = await page.evaluate(async data => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + data;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d');
    return new Set([0, 1, 2, 3].map(i => {
      ctx.drawImage(img, i % 2 * 512, Math.floor(i / 2) * 552, 512, 512, 0, 0, 64, 64);
      return canvas.toDataURL();
    })).size;
  }, png.toString('base64'));
  assert.equal(unique, 4);
  if (process.argv[2]) await file.saveAs(process.argv[2]);
  console.log('Four distinct head views, unchanged framing, time and recipe');
});
