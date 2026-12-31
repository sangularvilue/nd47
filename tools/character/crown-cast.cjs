// Geometry only. No renderer or texture generation needed.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runCache } = require('./browser.cjs');
const recipes = require('../../assets/character/audition.json');
const cache = process.argv[2];
const { clip, recipe, sourceFrames } = JSON.parse(readFileSync(join(cache, 'scene.json')));
assert.equal(recipes.length, 10);
assert.equal(recipe.crownRound, 100);
assert.equal(recipe.eyeSmile, 0);
runCache(async page => {
  const { report, reed } = await page.evaluate(async ({ clip, recipes, sourceFrames }) => {
    const { pack } = await import('./src/character/nd47.mjs');
    const { makeRig } = await import('./src/character/rig.mjs');
    const { faceRig } = await import('./src/character/face.mjs');
    const { validate, tiers } = await import('./src/character/recipe.mjs');
    const { sample } = await import('./src/character/performance.mjs');
    const report = [];
    let reed;
    for (const level of ['film', 'studio']) {
      const tier = tiers[level], asset = await pack('face' + tier.face);
      const teeth = new Set();
      let offset = 0;
      for (const [name, count] of Object.entries(asset.groups)) {
        if (name === 'teeth') for (const i of asset.ix.subarray(offset, offset + count)) teeth.add(i);
        offset += count;
      }
      for (const actor of recipes) {
        const r = validate({ ...actor, maturity: 1, eyeSmile: 0, dentalShade: 100 });
        // The exported head includes the posed neck. Seat it against the
        // collar for Reed's exact full-buffer comparison.
        const body = level === 'film' && actor.name === 'Reed'
          ? makeRig(await pack('outfit' + tier.outfit), r) : null;
        const rig = faceRig(r, tier, asset, null, null);
        const p = rig.mesh.geometry.attributes.position.array;
        const frames = [];
        for (const frame of [123, 133, 135, 137, 141, 144]) {
          const t = frame / 24, controls = sample(clip, t);
          const state = body?.pose('Talk', t, controls);
          rig.animate(controls, t, state, 0, 0);
          const before = p.slice();
          rig.animate(controls, t, state, 0, 100);
          let peak = 0;
          const changed = new Set();
          for (let k = 0; k < p.length; k++) {
            if (before[k] === p[k]) continue;
            const i = Math.floor(k / 3);
            if (!Number.isFinite(p[k]) || k % 3 !== 1 || !teeth.has(i) ||
                [18074, 18150].includes(asset.src[i]) || before[k] > p[k])
              throw Error('Unexpected movement ' + actor.name + ' ' + frame + ' ' + k);
            changed.add(asset.src[i]);
            peak = Math.max(peak, p[k] - before[k]);
          }
          if (!peak) throw Error('No change to ' + actor.name + ' ' + level);
          frames.push([frame, changed.size, +(peak * 1000 * rig.head.scale.x).toFixed(4)]);
          if (frame === 135 && level === 'film' && actor.name === 'Reed') {
            let bytes = '';
            const buf = new Uint8Array(p.buffer, p.byteOffset, p.byteLength);
            for (let i = 0; i < buf.length; i += 16384)
              bytes += String.fromCharCode(...buf.subarray(i, i + 16384));
            reed = btoa(bytes);
          }
          rig.animate(controls, t, state, 0, 0);
          if (p.some((x, k) => x !== before[k])) throw Error('Reset mismatch');
        }
        report.push({ actor: actor.name, level, frames });
        rig.head.traverse(o => {
          o.geometry?.dispose();
          for (const material of [o.material].flat()) material?.dispose();
        });
      }
    }
    return { report, reed };
  }, { clip, recipes, sourceFrames });
  const face = Buffer.from(reed, 'base64');
  const start = sourceFrames.indexOf(135) * face.length;
  assert.ok(face.equals(readFileSync(join(cache, 'face.bin')).subarray(start, start + face.length)));
  console.log(JSON.stringify({ reedFilm135: 'identical', fields: ['frame', 'sourceVertices', 'maxTrimMm'], report }, null, 2));
});
