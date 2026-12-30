// Cache just the oral region at 48 Hz for offline intersection checks.
const { runCache } = require('./browser.cjs');
const fs = require('node:fs');
const clip = JSON.parse(fs.readFileSync(process.argv[2]));
const recipes = require('../../assets/character/audition.json');
const out = process.argv[3];
fs.mkdirSync(out, { recursive: true });
(async () => {
  await runCache(async (page) => {
    await page.exposeFunction('saveOral', (index, data) => {
      fs.writeFileSync(out + '/' + index + '.bin', Buffer.from(data, 'base64'));
    });
    const header = await page.evaluate(
      async ({ recipes, clip }) => {
        const { pack } = await import('./src/character/nd47.mjs');
        const { faceRig } = await import('./src/character/face.mjs');
        const { validate, tiers } = await import('./src/character/recipe.mjs');
        const { sample } = await import('./src/character/performance.mjs');
        const a = await pack('face0');
        const indices = [];
        for (let i = 0; i < a.src.length; i++) {
          if (Math.abs(a.pos[i * 3]) < 0.03 && a.pos[i * 3 + 1] < -0.035 && a.pos[i * 3 + 2] > 0)
            indices.push(i);
        }
        const frames = Array.from({ length: 17 }, (_, i) => 105 + i / 2);
        const names = [];
        for (const recipe of recipes) {
          const actor = faceRig(validate({ ...recipe, maturity: 1 }), tiers.film, a, null, null);
          const v = actor.mesh.geometry.attributes.position.array;
          const buffer = new Float32Array(indices.length * 3 * frames.length);
          let n = 0;
          for (const f of frames) {
            actor.animate(sample(clip, f / 24), f / 24);
            for (const i of indices) for (let k = 0; k < 3; k++) buffer[n++] = v[3 * i + k];
          }
          const bytes = new Uint8Array(buffer.buffer);
          let s = '';
          for (let j = 0; j < bytes.length; j += 16384)
            s += String.fromCharCode(...bytes.subarray(j, j + 16384));
          await window.saveOral(names.length, btoa(s));
          names.push(recipe.name);
        }
        return { names, frames, indices, ids: indices.map((i) => a.src[i]) };
      },
      { recipes: process.argv.includes('--one') ? recipes.slice(0, 1) : recipes, clip },
    );
    fs.writeFileSync(out + '/header.json', JSON.stringify(header));
  });
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
