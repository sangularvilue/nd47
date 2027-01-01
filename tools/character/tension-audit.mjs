// Compare two independent Film actors using the exact same speech sample.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { faceRig } from '../../src/character/face.mjs';
import { checkPerformance, sample } from '../../src/character/performance.mjs';
import { readPack, tiers, validate } from '../../src/character/recipe.mjs';

const load = name => readFileSync(new URL('../../assets/character/' + name, import.meta.url));
const asset = readPack(Uint8Array.from(gunzipSync(load('face0.bin.gz'))).buffer);
const clip = checkPerformance(JSON.parse(readFileSync(process.argv[2])), asset.keys);
const recipes = JSON.parse(load('audition.json'));
const frames = [82, 119, 135, 211, 212, 214, 215, 216, 217, 218, 219, 220];
const contact = [5533, 5517, 6216, 6470, 5711, 5966].map(id => asset.src.indexOf(id) * 3);
const profile = process.argv[3] === '--profile';
const field = profile ? 'lipFullness' : 'speechTension';
const vertex = profile ? 5514 : 2376;
const corner = asset.src.indexOf(vertex) * 3;
assert.ok([corner, ...contact].every(k => k >= 0));
assert.equal(recipes.length, 10);
const actors = recipes.map(recipe => {
  const pair = [0, 100].map(amount => faceRig(validate({ ...recipe, maturity: 1, [field]: amount }),
    { ...tiers.mobile, face: 0 }, { ...asset, eyes: [] }, null, null));
  const [a, b] = pair.map(actor => actor.mesh.geometry.attributes.position.array);
  const scale = 1000 * pair[0].head.scale.y * recipe.height / 177;
  const delta = frames.map(frame => {
    const channels = sample(clip, frame / 24);
    for (const actor of pair) actor.animate(channels, frame / 24);
    const context = recipe.name + ' frame ' + frame;
    for (const k of contact) assert.deepEqual(a.slice(k,k+3), b.slice(k,k+3), context);
    if (!profile && channels.autoSeal === 1) assert.deepEqual(a, b, context);
    const xyz = [0,1,2].map(c => +((b[corner+c] - a[corner+c]) * scale).toFixed(3));
    if (profile) assert.ok(xyz[1] < 0 && xyz[2] > 0.5, context);
    else if (frame === 135) assert.ok(xyz[0] > 0.5, context);
    else if (frame === 216) assert.ok(xyz[0] < -0.5, context);
    return xyz;
  });
  for (const actor of pair) actor.head.traverse(object => {
    object.geometry?.dispose();
    for (const material of [object.material].flat()) material?.dispose();
  });
  return { name: recipe.name, delta };
});
console.log(JSON.stringify({ units: 'mm', vertex, frames, actors }));
