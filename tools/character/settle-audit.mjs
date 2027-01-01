// Measure signed central eyelid aperture using the headless Film face rig.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { faceRig } from '../../src/character/face.mjs';
import { checkPerformance, sample } from '../../src/character/performance.mjs';
import { readPack, tiers, validate } from '../../src/character/recipe.mjs';

const recovery = process.argv[4] === '--recovery';
const paths = process.argv.slice(2, recovery ? 4 : undefined);
assert.equal(paths.length, 2, 'Usage: node tools/character/settle-audit.mjs before.json after.json [--recovery]');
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
// Sample both rims on the same vertical line through each upper midpoint.
const pairs = [0, 2214].map(offset => ({
  upper: offsets([offset + 1539])[0],
  lower: offsets(Array.from({length: 16}, (_, i) => offset + 1523 - i)),
}));
const frames = recovery ? Array.from({ length: 12 }, (_, i) => i + 196) : [194, 197, 199, 202, 207, 211, 217, 220, 224, 228];
const results = recipes.map((recipe) => {
  const actor = faceRig(validate({ ...recipe, maturity: 1 }),
    { ...tiers.mobile, face: 0 }, { ...asset, eyes: [] }, null, null);
  const positions = actor.mesh.geometry.attributes.position.array;
  const mm = 1000 * actor.head.scale.y * recipe.height / 177;
  const baseline = new Float32Array(positions.length);
  function unchanged(region) {
    return region.every((k) => [0, 1, 2].every((axis) => positions[k + axis] === baseline[k + axis]));
  }
  const aperture = (p, { upper, lower }) => {
    const x = Math.abs(p[upper]);
    const i = lower.findIndex(k => Math.abs(p[k]) >= x);
    assert.ok(i > 0, 'Upper midpoint outside lower rim');
    const a = lower[i - 1], b = lower[i];
    const t = (x - Math.abs(p[a])) / (Math.abs(p[b]) - Math.abs(p[a]));
    return (p[upper + 1] - p[a + 1] - t * (p[b + 1] - p[a + 1])) * mm;
  };
  const round = (n) => +n.toFixed(4);
  const measurements = {};
  for (const frame of new Set([...frames, 211, 212, 228])) {
    const time = frame / 24;
    actor.animate(sample(clips[0], time), time);
    baseline.set(positions);
    actor.animate(sample(clips[1], time), time);
    const context = recipe.name + ' at frame ' + frame;
    assert.ok(baseline.every(Number.isFinite) && positions.every(Number.isFinite), context);
    if (frame === 211 || frame === 212) assert.ok(unchanged(lips), 'M lip contact moved on ' + context);
    if (frame === 228) assert.ok(unchanged(lids), 'Blink rim moved on ' + context);
    if (frames.includes(frame)) {
      measurements[frame] = pairs.map(pair => {
        const before = aperture(baseline, pair), after = aperture(positions, pair);
        if (!recovery && frame === 197) assert.ok(after < before - 0.4 && after > 2, context);
        if (frame >= 217 || (recovery && (frame <= 197 || frame >= 205))) assert.equal(after, before, context);
        if (recovery) assert.ok(after > 2 && after <= before + 0.001, context);
        return [before, after, after - before].map(round);
      });
    }
  }
  actor.head.traverse((object) => {
    object.geometry?.dispose();
    for (const material of [object.material].flat()) material?.dispose();
  });
  if (!recovery) return { name: recipe.name, aperture: measurements };
  const peakOpening = pairs.map((_, side) => [0, 1].map(take => {
    const widths = frames.map(f => measurements[f][side][take]);
    return round(Math.max(...widths.slice(1).map((v, i) => v - widths[i])));
  }));
  for (const [before, after] of peakOpening) {
    assert.ok(after > 0 && after < before / 2, 'Abrupt lid recovery on ' + recipe.name);
  }
  return { name: recipe.name, peakOpening, aperture: measurements };
});
console.log(JSON.stringify({ units: 'mm', sides: ['R','L'], fields: ['before', 'after', 'delta'], actors: results }));
