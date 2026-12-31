// Re-evaluate the same recipe on the current rig, without the new eye layer.
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { runCache } = require('./browser.cjs');
const work = process.argv[2];
const { sourceFrames, recipe } = JSON.parse(readFileSync(join(work, 'cache/scene.json')));
const clip = JSON.parse(readFileSync(process.argv[3]));
runCache(async page => {
  const poses = [];
  await page.exposeFunction('capturePose', data => { poses.push(Buffer.from(data, 'base64')); });
  await page.evaluate(async ({ sourceFrames, recipe, clip }) => {
    const { pack } = await import('./src/character/nd47.mjs');
    const { tiers } = await import('./src/character/recipe.mjs');
    const { sample } = await import('./src/character/performance.mjs');
    const { makeRig } = await import('./src/character/rig.mjs');
    const { faceRig } = await import('./src/character/face.mjs');
    const body = makeRig(await pack('outfit0'), recipe);
    const actor = faceRig(recipe, tiers.film, await pack('face0'), null, null);
    const p = actor.mesh.geometry.attributes.position.array;
    const bytes = new Uint8Array(p.buffer, p.byteOffset, p.byteLength);
    for (const f of sourceFrames) {
      const t = f / 24, controls = sample(clip, t);
      actor.animate(controls, t, body.pose('Talk', t, controls));
      let data = '';
      for (let i = 0; i < bytes.length; i += 16384)
        data += String.fromCharCode(...bytes.subarray(i, i + 16384));
      await capturePose(btoa(data));
    }
  }, { sourceFrames, recipe, clip });
  writeFileSync(join(work, 'current.bin'), Buffer.concat(poses));
});
