// Use a locally served checkout and the same §106 performance as the Cycles test.
const { runCache } = require('./browser.cjs');
const { readFileSync, writeFileSync } = require('node:fs');
const assert = require('node:assert/strict');

runCache(async page => {
  const png = await page.evaluate(async track => {
    const { createStage } = await import('./src/character/stage.mjs');
    const { withContour } = await import('./src/character/contour.mjs');
    const actors = await (await fetch('./assets/character/ages.json')).json();
    const host = document.createElement('div');
    host.style.cssText = 'width:384px;height:384px';
    document.body.append(host);
    const stage = createStage(host);
    const sheet = document.createElement('canvas');
    sheet.width = 3 * 322;
    sheet.height = 3 * 208;
    const ctx = sheet.getContext('2d');
    ctx.fillStyle = '#15191b';
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    for (const [row, name] of ['Niko', 'Ellis', 'Soren'].entries()) {
      const source = withContour(actors.find(r => r.name === name));
      for (const [col, recession] of [0, 45, 90].entries()) {
        await stage.load({ ...source, recession }, {
          level: 'studio', view: 'Face', filmAngle: true, mode: 'Talk', time: 165 / 24,
        }, track);
        if (stage.actor.recipe.recession !== recession || stage.canvas.width !== 384)
          throw Error('Unexpected slider value or canvas size');
        ctx.drawImage(stage.canvas, 32, 0, 320, 206, 322 * col + 1, 208 * row + 1, 320, 206);
      }
    }
    return sheet.toDataURL('image/jpeg', 0.97).split(',')[1];
  }, JSON.parse(readFileSync(process.argv[2], 'utf8')));
  assert.ok(png);
  writeFileSync(process.argv[3], Buffer.from(png, 'base64'));
});
