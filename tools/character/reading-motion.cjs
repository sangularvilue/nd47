// Sample the full face rig without allocating texture maps or garment meshes.
const { runCache } = require('./browser.cjs');
const fs = require('node:fs');
const clips = process.argv.slice(2).map((file) => JSON.parse(fs.readFileSync(file)));
const recipes = require('../../assets/character/audition.json');
(async () => {
  await runCache(async (page) => {
    const result = await page.evaluate(
      async ({ clips, recipes }) => {
        const { pack } = await import('./src/character/nd47.mjs');
        const { faceRig } = await import('./src/character/face.mjs');
        const { validate, tiers } = await import('./src/character/recipe.mjs');
        const { sample } = await import('./src/character/performance.mjs');
        const asset = await pack('face0');
        const points = [5517, 5533, 5515, 5519].map((id) => asset.src.indexOf(id) * 3);
        const actors = [];
        for (const recipe of recipes) {
          const actor = faceRig(validate({ ...recipe, maturity: 1 }), tiers.film, asset, null, null);
          const v = actor.mesh.geometry.attributes.position.array;
          const takes = clips.map((clip) =>
            Array.from({ length: 186 }, (_, i) => {
              const t = (i + 50) / 24;
              actor.animate(sample(clip, t), t);
              return points.map((j) => Array.from(v.subarray(j, j + 3), (x) => +(x * 1000).toFixed(4)));
            }),
          );
          actors.push({ name: recipe.name, takes });
        }
        return actors;
      },
      { recipes: process.env.ONE ? [recipes[0]] : recipes, clips },
    );
    console.log(JSON.stringify(result));
  });
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
