import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { cast } from '../../src/character/recipe.mjs';
import { character } from '../../src/character/nd47.mjs';
import { bakeCrowd } from '../../src/character/crowd.mjs';

// Local fetch for build machines. No browser, WebGL context or network required.
globalThis.fetch = async (url) => new Response(readFileSync(url));
const dir = process.argv[2] || 'crowd';
mkdirSync(dir, { recursive: true });
const recipes =
  process.argv.length > 3 ? process.argv.slice(3).map((path) => JSON.parse(readFileSync(path))) : cast;
for (const r of recipes) {
  const actor = await character(r, 'mobile');
  const data = bakeCrowd(actor);
  const file = dir + '/' + r.name.replace(/[^a-z0-9_-]/gi, '_') + '.vat';
  writeFileSync(file, new Uint8Array(data));
  console.log(file, data.byteLength);
  actor.dispose();
}
