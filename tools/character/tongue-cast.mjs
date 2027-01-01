import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { faceRig } from '../../src/character/face.mjs';
import { checkPerformance, sample } from '../../src/character/performance.mjs';
import { readPack, tiers, validate } from '../../src/character/recipe.mjs';

const [track, out, percent = '100'] = process.argv.slice(2);
const load = name => readFileSync(new URL('../../assets/character/' + name, import.meta.url));
const asset = readPack(Uint8Array.from(gunzipSync(load('face0.bin.gz'))).buffer);
const clip = checkPerformance(JSON.parse(readFileSync(track)), asset.keys);
assert.ok(clip.tracks.tongueReach);
const recipes = JSON.parse(load('audition.json'));
const frames = Array.from({ length: 186 }, (_, i) => i + 50)
  .filter(f => sample(clip, f / 24).tongueReach > 0);
mkdirSync(out, { recursive: true });
const groups = [];
let start = 0;
for (const count of Object.values(asset.groups)) {
  groups.push({start, count, materialIndex: groups.length});
  start += count;
}
writeFileSync(out + '/head.json', JSON.stringify({
  sourceIds: Array.from(asset.src), ix: Array.from(asset.ix), groups, frames,
}));
for (const recipe of recipes) {
  const actor = faceRig(validate({ ...recipe, maturity: 1, lipFullness: 100 }),
    { ...tiers.mobile, face: 0 }, { ...asset, eyes: [] }, null, null);
  const positions = actor.mesh.geometry.attributes.position.array;
  const samples = [];
  for (const f of frames) {
    const v = sample(clip, f / 24);
    actor.animate({...v, tongueReach: 0}, f / 24);
    samples.push(Buffer.from(positions.slice().buffer));
    actor.animate({ ...v, tongueReach: v.tongueReach * Number(percent) / 100 }, f / 24);
    samples.push(Buffer.from(positions.slice().buffer));
  }
  writeFileSync(out + '/' + recipe.name + '.bin', Buffer.concat(samples));
  actor.head.traverse(object => {
    object.geometry?.dispose();
    for (const material of [object.material].flat()) material?.dispose();
  });
}
