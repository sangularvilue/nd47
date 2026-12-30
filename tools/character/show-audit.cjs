// Run against a served checkout using browser.cjs's cache-only harness.
const { basename } = require('node:path');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runCache } = require('./browser.cjs');
const recipes = require('../../assets/character/audition.json');

async function audit() {
  const paths = process.argv.slice(2);
  assert.equal(paths.length, 2, 'Usage: node tools/character/show-audit.cjs baseline.json alternate.json');
  const clips = paths.map((path) => JSON.parse(readFileSync(path, 'utf8')));
  assert.ok(recipes.length === 10 && recipes.every(({ growth }) => growth === 'Adult'),
    'Expected an adult audition cast');

  await runCache(async (page) => {
    const result = await page.evaluate(async ({ clips, recipes }) => {
      const { pack } = await import('./src/character/nd47.mjs');
      const { faceRig } = await import('./src/character/face.mjs');
      const { validate, tiers } = await import('./src/character/recipe.mjs');
      const { sample } = await import('./src/character/performance.mjs');
      const asset = await pack('face0');
      const sourceIds = { upperLip: 5533, incisors: [18074, 18150], lowerLip: 5517 };
      const indices = [sourceIds.upperLip, ...sourceIds.incisors, sourceIds.lowerLip].map((id) => {
        const index = asset.src.indexOf(id);
        if (index < 0) throw Error('Missing mouth landmark ' + id);
        return index * 3 + 1;
      });
      const fps = 24;
      const samples = Array.from({ length: 24 }, (_, i) => {
        const frame = 121 + i;
        const time = frame / fps;
        const poses = clips.map((clip) => sample(clip, time));
        return { frame, time, poses, identicalPose: JSON.stringify(poses[0]) === JSON.stringify(poses[1]) };
      });
      const round = (n) => Number(n.toFixed(4));
      const actors = recipes.map((recipe) => {
        const actor = faceRig(validate({ ...recipe, maturity: 1 }), tiers.film, asset, null, null);
        const positions = actor.mesh.geometry.attributes.position.array;
        const mm = 1000 * actor.head.scale.y;
        const measurements = samples.map(({ frame, time, poses, identicalPose }) => {
          let baselineGeometry;
          const values = poses.map((pose, i) => {
            actor.animate(pose, time);
            if (identicalPose) {
              if (i === 0) baselineGeometry = positions.slice();
              else if (positions.some((value, j) => value !== baselineGeometry[j])) {
                throw Error(recipe.name + ' geometry differs for identical sampled tracks at frame ' + frame);
              }
            }
            const [lip, a, b, lower] = indices.map((index) => positions[index]);
            const offsets = [(lip - a) * mm, (lip - b) * mm];
            if (!offsets.every(Number.isFinite)) {
              throw Error(recipe.name + ' has invalid upper tooth landmarks at frame ' + frame);
            }
            return { gap: (lip - lower) * mm, offsets, exposure: Math.max(0, ...offsets) };
          });
          return {
            frame, identicalPose,
            lipToIncisorMm: values.map(({ offsets }) => offsets.map(round)),
            centralLipGapMm: values.map(({ gap }) => round(gap)),
            upperToothExposureMm: values.map(({ exposure }) => round(exposure)),
            deltaExposureMm: round(values[1].exposure - values[0].exposure),
          };
        });
        actor.head.traverse((object) => {
          object.geometry?.dispose();
          for (const material of [object.material].flat()) material?.dispose();
        });
        return { name: recipe.name, measurements };
      });
      return { fps, sourceIds, actors };
    }, { clips, recipes });
    console.log(JSON.stringify({ takes: paths.map(path => basename(path)), ...result }, null, 2));
  });
}

audit().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
