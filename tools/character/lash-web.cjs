// Film-tier WebGL preview of the same guide attachments used in Cycles.
const { runCache } = require('./browser.cjs');
const assert = require('node:assert/strict');
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const out = process.argv[2], track = JSON.parse(readFileSync(process.argv[3]));
const actor = { ...require('../../assets/character/audition.json')[0], maturity: 1 };
mkdirSync(out, { recursive: true });
runCache(async page => {
  await page.exposeFunction('writeEye', (name, data) =>
    writeFileSync(join(out, name + '.png'), Buffer.from(data.split(',')[1], 'base64')));
  const count = await page.evaluate(async ({ actor, track }) => {
    const { createStage } = await import('./src/character/stage.mjs');
    const mount = document.createElement('div');
    mount.style.cssText = 'width:760px;height:760px';
    document.body.append(mount);
    const stage = createStage(mount);
    await stage.load(actor, { level: 'film', view: 'Face', mode: 'Talk', filmAngle: true }, track);
    const head = stage.actor.actor;
    const lines = head.head.getObjectByName('Eyelashes');
    const strip = head.mesh.material[4];
    if (strip.visible || !lines.visible || !lines.isLineSegments) throw Error('Expected lashes');
    const crop = document.createElement('canvas');
    crop.width = 320;
    crop.height = 154;
    const ctx = crop.getContext('2d');
    for (const frame of [123, 128, 136]) {
      for (const old of [true, false]) {
        strip.visible = old;
        lines.visible = !old;
        stage.render(frame / 24, true);
        const canvas = stage.canvas;
        ctx.drawImage(canvas, 0.29 * canvas.width, 0.343 * canvas.height,
          0.42 * canvas.width, 0.202 * canvas.height, 0, 0, crop.width, crop.height);
        await writeEye((old ? 'strip-' : 'lash-') + frame, crop.toDataURL());
      }
    }
    return lines.geometry.attributes.position.count;
  }, { actor, track });
  assert.equal(count, 336 * 6);
  console.log('Printed and verified 336 guide-driven lashes');
});
