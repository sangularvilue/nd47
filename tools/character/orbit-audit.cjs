// Serve the checkout on port 4173 before running the audit.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runCache } = require('./browser.cjs');
const recipes = require('../../assets/character/ages.json');

const frames = [121, 123, 128, 136, 142, 144];

async function audit() {
  assert.ok(process.argv[2], 'Usage: node tools/character/orbit-audit.cjs attention-track.json');
  assert.equal(recipes.length, 10);
  const track = JSON.parse(readFileSync(process.argv[2], 'utf8'));

  await runCache(async (page) => {
    const results = await page.evaluate(async ({ recipes, track, frames }) => {
      const { pack } = await import('./src/character/nd47.mjs');
      const { faceRig } = await import('./src/character/face.mjs');
      const { validate, tiers } = await import('./src/character/recipe.mjs');
      const { sample } = await import('./src/character/performance.mjs');

      function triangleNormal(p, a, b, c) {
        const abX = p[b] - p[a], abY = p[b + 1] - p[a + 1], abZ = p[b + 2] - p[a + 2];
        const acX = p[c] - p[a], acY = p[c + 1] - p[a + 1], acZ = p[c + 2] - p[a + 2];
        return [abY * acZ - abZ * acY, abZ * acX - abX * acZ, abX * acY - abY * acX];
      }

      function measure(actor, values, time, context) {
        actor.animate(values, time);
        const positions = actor.mesh.geometry.attributes.position.array;
        if (!positions.every(Number.isFinite)) throw Error(context + ' has nonfinite face positions');
        return positions;
      }

      function dispose(actor) {
        actor.head.traverse((object) => {
          object.geometry?.dispose();
          for (const material of [object.material].flat()) material?.dispose();
        });
      }

      const results = recipes.map(({ name, eyeSmile }) => ({ name, eyeSmile }));
      for (const tierName of ['film', 'studio']) {
        const tier = tiers[tierName];
        const asset = await pack('face' + tier.face);
        for (const [index, recipe] of recipes.entries()) {
          const baseline = faceRig(validate({ ...recipe, eyeSmile: 0 }), tier, asset, null, null);
          const enabled = faceRig(validate(recipe), tier, asset, null, null);
          const mm = 1000 * enabled.head.scale.x;
          try {
            results[index][tierName] = frames.map((frame) => {
              const time = frame / 24;
              const context = recipe.name + ' ' + tierName + ' frame ' + frame;
              const values = sample(track, time);
              const before = measure(baseline, values, time, context);
              const after = measure(enabled, values, time, context);
              let lift = 0;
              for (let k = 1; k < after.length; k += 3) lift = Math.max(lift, after[k] - before[k]);

              for (let i = 0; i < asset.groups.skin; i += 3) {
                const a = asset.ix[i] * 3, b = asset.ix[i + 1] * 3, c = asset.ix[i + 2] * 3;
                const original = triangleNormal(before, a, b, c);
                // Degenerate baseline triangles have no reliable orientation.
                if (Math.hypot(...original) <= 1e-10) continue;
                const changed = triangleNormal(after, a, b, c);
                if (original.reduce((dot, value, axis) => dot + value * changed[axis], 0) <= 0) {
                  throw Error(context + ' reversed or collapsed skin triangle ' + i / 3);
                }
              }

              const blink = { ...values, eyeBlink_L: 1, eyeBlink_R: 1 };
              const closed = measure(baseline, blink, time, context);
              const closedEnabled = measure(enabled, blink, time, context);
              if (closedEnabled.some((value, i) => value !== closed[i])) {
                throw Error(context + ' changed under full blink');
              }
              return +((mm * lift).toFixed(4));
            });
          } finally {
            dispose(baseline);
            dispose(enabled);
          }
        }
      }
      return results;
    }, { recipes, track, frames });

    console.log(JSON.stringify({ frames, units: 'mm', metric: 'peak lift' }));
    for (const actor of results) console.log(JSON.stringify(actor));
  });
}

audit().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
