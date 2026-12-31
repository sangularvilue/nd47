// Compare two Flow takes using Film face topology and no rendered assets.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { faceRig } from '../../src/character/face.mjs';
import { checkPerformance, sample } from '../../src/character/performance.mjs';
import { readPack, tiers, validate } from '../../src/character/recipe.mjs';

const paths = process.argv.slice(2);
assert.equal(paths.length, 2, 'Usage: node tools/character/response-audit.mjs before.json after.json');
const load = (name) => readFileSync(new URL('../../assets/character/' + name, import.meta.url));
const asset = readPack(Uint8Array.from(gunzipSync(load('face0.bin.gz'))).buffer);
const clips = paths.map((path) => checkPerformance(JSON.parse(readFileSync(path)), asset.keys));
const recipes = JSON.parse(load('audition.json'));
assert.ok(recipes.length === 10 && recipes.every(({ growth }) => growth === 'Adult'));

function offsets(ids) {
  return ids.map((id) => {
    const vertex = asset.src.indexOf(id);
    assert.ok(vertex >= 0, 'Missing landmark ' + id);
    return 3 * vertex;
  });
}

const lips = offsets([5533, 5517, 6216, 6470, 5711, 5966]);
const lids = offsets([0, 2214].flatMap((offset) => [
  ...Array.from({ length: 16 }, (_, i) => 1508 + offset + i),
  ...Array.from({ length: 13 }, (_, i) => 1533 + offset + i),
]));
const cheeks = [], brows = [];
for (let k = 0; k < asset.pos.length; k += 3) {
  if (asset.src[k / 3] >= 11248) continue;
  const x = Math.abs(asset.pos[k]), y = asset.pos[k + 1], z = asset.pos[k + 2];
  if (x > 0.025 && x < 0.068 && y > -0.055 && y < -0.009 && z > -0.015) cheeks.push(k);
  if (x > 0.012 && x < 0.062 && y > 0.014 && y < 0.034 && z > -0.015) brows.push(k);
}
assert.ok(cheeks.length && brows.length, 'Missing cheek or brow samples');

const frames = [200, 212, 217, 221];
const results = recipes.map((recipe) => {
  const actor = faceRig(validate({ ...recipe, maturity: 1 }),
    { ...tiers.mobile, face: 0 }, { ...asset, eyes: [] }, null, null);
  const positions = actor.mesh.geometry.attributes.position.array;
  const mm = 1000 * actor.head.scale.y * recipe.height / 177;
  const baseline = new Float32Array(positions.length);
  function peak(region) {
    let largest = 0;
    for (const k of region) {
      largest = Math.max(largest, Math.hypot(
        positions[k] - baseline[k],
        positions[k + 1] - baseline[k + 1],
        positions[k + 2] - baseline[k + 2],
      ));
    }
    return largest * mm;
  }

  const measurements = {};
  for (const frame of [...frames, 211, 228]) {
    const time = frame / 24;
    actor.animate(sample(clips[0], time), time);
    baseline.set(positions);
    actor.animate(sample(clips[1], time), time);
    const context = recipe.name + ' at frame ' + frame;
    assert.ok(baseline.every(Number.isFinite) && positions.every(Number.isFinite), context);
    if (frame === 211 || frame === 212) assert.equal(peak(lips), 0, 'M lip contact moved on ' + context);
    if (frame === 228) assert.equal(peak(lids), 0, 'Blink rim moved on ' + context);
    if (frames.includes(frame)) {
      measurements[frame] = [peak(cheeks), peak(brows)].map((value) => +value.toFixed(4));
    }
  }
  actor.head.traverse((object) => {
    object.geometry?.dispose();
    for (const material of [object.material].flat()) material?.dispose();
  });
  return { name: recipe.name, peak: measurements };
});
console.log(JSON.stringify({ units: 'mm', regions: ['cheek', 'brow'], actors: results }));
