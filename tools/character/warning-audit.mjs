// Compare mouth contact and the response of the two lip rims on the ten
// edited age-study actors. Use Film topology without textures or eyeballs.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { faceRig } from '../../src/character/face.mjs';
import { readPack, tiers } from '../../src/character/recipe.mjs';
import { sample } from '../../src/character/performance.mjs';
import { withContour } from '../../src/character/contour.mjs';

const load = name => readFileSync(new URL('../../assets/character/' + name, import.meta.url));
const clips = process.argv.slice(2).map(path => JSON.parse(readFileSync(path)));
if (clips.length !== 2) throw Error('Supply baseline and revised tracks');
const asset = readPack(Uint8Array.from(gunzipSync(load('face0.bin.gz'))).buffer);
const [upper, lower] = [5533, 5517].map(id => 3 * asset.src.indexOf(id) + 1);
if (Math.min(upper, lower) < 0) throw Error('Missing inner lip landmarks');
const round = x => +x.toFixed(3);
const actors = JSON.parse(load('ages.json')).map(withContour).map(recipe => {
  const actor = faceRig(recipe, { ...tiers.mobile, face: 0 }, { ...asset, eyes: [] }, null, null);
  const p = actor.mesh.geometry.attributes.position.array;
  const mm = 1000 * actor.head.scale.y * recipe.height / 177;
  const measure = frame => clips.map(clip => {
    const time = frame / 24;
    actor.animate(sample(clip, time), time);
    const gap = round((p[upper] - p[lower]) * mm);
    if (!Number.isFinite(gap)) throw Error('Invalid aperture for ' + recipe.name);
    return gap;
  });
  const seal = [211, 212].map(measure);
  const vowel = measure(217);
  if (seal.some(([a, b]) => a !== b) || vowel[1] <= vowel[0])
    throw Error('Unexpected M or AO response on ' + recipe.name + ' ' + JSON.stringify({seal, vowel}));
  return { name: recipe.name, seal, vowel, gain: round(vowel[1] - vowel[0]) };
});
console.log(JSON.stringify({ rows: ['M 211', 'M 212', 'AO 217'], units: 'scaled central lip gap mm',
  order: ['off', 'on'], actors }, null, 2));
