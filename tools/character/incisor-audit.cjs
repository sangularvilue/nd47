// Measure the face rig alone. No wardrobe, texture bakes or scene lighting.
const { runCache } = require('./browser.cjs');
const original = require('../../assets/character/story-track.json');
const alternate = JSON.parse(require('node:fs').readFileSync(process.argv[2]));
const recipes = require('../../assets/character/audition.json');
const frames = original.phones
  .filter(([, , p]) => /^[FV]$/.test(p))
  .map(([s, e]) => Math.round((s + e) * 12));
(async () => {
  await runCache(async (page) => {
    const actors = await page.evaluate(
      async ({ recipes, frames, original, alternate }) => {
        const { pack } = await import('./src/character/nd47.mjs');
        const { faceRig } = await import('./src/character/face.mjs');
        const { validate, tiers } = await import('./src/character/recipe.mjs');
        const { sample } = await import('./src/character/performance.mjs');
        const a = await pack('face0');
        const { cuttingEdge } = await import('./src/character/lips.mjs');
        const clearance = cuttingEdge(a);
        return recipes.map((recipe) => {
          const actor = faceRig(validate({ ...recipe, maturity: 1 }), tiers.film, a, null, null);
          const v = actor.mesh.geometry.attributes.position.array;
          function measure(clip, frame) {
            actor.animate(sample(clip, frame / 24), frame / 24);
            return clearance(v).map((value) => {
              if (!Number.isFinite(value)) throw Error('No lip surface under cutting edge');
              return +(1000 * value).toFixed(3);
            });
          }
          return {
            name: recipe.name,
            rows: frames.map((f) => [measure(original, f), measure(alternate, f)]),
          };
        });
      },
      { recipes, frames, original, alternate },
    );
    console.log(
      JSON.stringify({ frames, units: 'mm', takes: ['original', 'alternate'], tips: [18074, 18150], actors }),
    );
  });
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
