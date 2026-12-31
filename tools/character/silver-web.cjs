// Compare the two short-cut materials on one posed mesh under three views.
const { runCache } = require('./browser.cjs');
const { readFileSync, writeFileSync } = require('node:fs');
const assert = require('node:assert/strict');

runCache(async page => {
  const result = await page.evaluate(async ({ track, recipe, level }) => {
    const { createStage } = await import('./src/character/stage.mjs');
    const host = document.createElement('div');
    host.style.cssText = 'width:448px;height:448px';
    document.body.append(host);
    const stage = createStage(host);
    await stage.load(recipe, { level, view: 'Face', filmAngle: true, mode: 'Talk', time: 165 / 24 }, track);
    const hair = stage.actor.actor.hair.mesh;
    const revised = hair.material;
    // Three's material clone restores the default shader callbacks.
    const original = revised.clone();
    if (revised.customProgramCacheKey() === original.customProgramCacheKey())
      throw Error('Expected a distinct short hair program');
    const sheet = document.createElement('canvas');
    sheet.width = 3 * 390;
    sheet.height = 2 * 236;
    const ctx = sheet.getContext('2d');
    ctx.fillStyle = '#15191b';
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    const vertex = hair.geometry.attributes.position;
    const positions = vertex.array.slice();
    for (const [row, material] of [original, revised].entries()) {
      hair.material = material;
      for (const [col, yaw] of [-0.73, 0, 0.73].entries()) {
        stage.state.yaw = yaw;
        stage.render(165 / 24, true);
        if (positions.some((v,i) => vertex.array[i] !== v)) throw Error('Hair moved during material test');
        ctx.drawImage(stage.canvas, 30, 0, 388, 234, 390 * col + 1, 236 * row + 1, 388, 234);
      }
    }
    original.dispose();
    return { count: vertex.count, data: sheet.toDataURL('image/jpeg', 0.98).split(',')[1] };
  }, { recipe: JSON.parse(readFileSync(process.argv[2], 'utf8')),
    track: JSON.parse(readFileSync(process.argv[3], 'utf8')), level: process.argv[5] || 'studio' });
  assert.ok(result.count && result.data);
  writeFileSync(process.argv[4], Buffer.from(result.data, 'base64'));
  console.log('Matched', result.count, 'hair vertices across three views');
});
