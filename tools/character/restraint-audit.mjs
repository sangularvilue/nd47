// Compare actor-local smile responses against the same Film speech sample.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { faceRig } from '../../src/character/face.mjs';
import { checkPerformance, sample } from '../../src/character/performance.mjs';
import { readPack, tiers, validate } from '../../src/character/recipe.mjs';
import { smileResponse } from '../../src/character/restraint.mjs';

const path = process.argv[2];
assert.ok(path, 'Usage: node tools/character/restraint-audit.mjs clip.json');
const load = name => readFileSync(new URL('../../assets/character/' + name, import.meta.url));
const asset = readPack(Uint8Array.from(gunzipSync(load('face0.bin.gz'))).buffer);
const clip = checkPerformance(JSON.parse(readFileSync(path)), asset.keys);
const recipes = JSON.parse(load('audition.json'));
const frames = [82, 119, 123, 130, 135, 140, 211, 212, 216, 219, 228];
const blinkFrames = [123, 228];
const landmarkIds = { L: 6185, R: 5680 };
const variants = {
  default: {},
  restraint: { restraint: 100 },
  biasLeft: { smileBias: 100 },
  biasRight: { smileBias: -100 },
};

function offset(id) {
  const index = asset.src.indexOf(id);
  assert.ok(index >= 0, 'Missing landmark ' + id);
  return index * 3;
}

const eyes = [['L', 2214], ['R', 0]].map(([side, shift]) => ({
  side,
  top: offset(1539 + shift),
  lower: Array.from({ length: 16 }, (_, i) => offset(1523 - i + shift)),
}));

// Interpolate the lower lid at the central upper landmark's horizontal position.
function lidGap(p, { side, top, lower }) {
  const x = Math.abs(p[top]);
  for (let i = 1; i < lower.length; i++) {
    const a = lower[i - 1], b = lower[i];
    const lo = Math.abs(p[a]), hi = Math.abs(p[b]);
    if (lo <= x && x <= hi && hi > lo) {
      const y = p[a + 1] + (p[b + 1] - p[a + 1]) * (x - lo) / (hi - lo);
      return p[top + 1] - y;
    }
  }
  throw Error('No lower rim below upper landmark for eye ' + side);
}

const corners = Object.values(landmarkIds).map(offset);
const lips = [5533, 5517, 6216, 6470, 5711, 5966].map(offset);
const actions = ['cheekRaiser', 'cheekSquint', 'eyeSquint', 'mouthSmile', 'mouthDimple', 'mouthUpperUp'];
const allowed = new Set(actions.flatMap(action => [action + '_L', action + '_R']));
const softened = new Set();
const samples = frames.map(frame => ({ frame, time: frame / 24, channels: sample(clip, frame / 24) }));
const sealed = samples.filter(({ channels }) => channels.autoSeal === 1).map(({ frame }) => frame);
assert.equal(recipes.length, 10);
assert.ok(sealed.length, 'Missing full lip seal');
assert.ok(samples.some(({ channels }) => channels.eyeBlink_L > 0.9), 'Missing blink');
assert.ok(samples.some(({ channels }) => channels.tongueLift > 0.9), 'Missing tongue lift');

for (const { frame, channels } of samples) {
  Object.freeze(channels);
  for (const [name, { restraint, smileBias }] of Object.entries(variants)) {
    const posed = smileResponse(channels, restraint, smileBias);
    assert.deepEqual(Object.keys(posed), Object.keys(channels));
    for (const [key, value] of Object.entries(channels)) {
      const context = name + ' changed ' + key + ' at frame ' + frame;
      if (!allowed.has(key) || sealed.includes(frame)) assert.equal(posed[key], value, context);
      else if (name === 'restraint' && posed[key] < value) softened.add(key.slice(0, -2));
    }
  }
}
assert.deepEqual([...softened].sort(), actions.slice().sort());

const actors = recipes.map(recipe => {
  const rigs = Object.values(variants).map(offsets => faceRig(validate({ ...recipe, maturity: 1, ...offsets }),
    { ...tiers.mobile, face: tiers.film.face }, { ...asset, eyes: [] }, null, null));
  const positions = rigs.map(actor => actor.mesh.geometry.attributes.position.array);
  const [base] = positions;
  const scale = 1000 * rigs[0].head.scale.y * recipe.height / 177;
  const blinkGap = {};
  const measurements = samples.map(({ frame, time, channels }) => {
    for (const actor of rigs) actor.animate(channels, time);
    const context = recipe.name + ' frame ' + frame;
    assert.ok(positions.every(p => p.every(Number.isFinite)), 'Non-finite geometry for ' + context);
    if (sealed.includes(frame)) {
      for (const p of positions.slice(1)) {
        for (const k of lips) assert.deepEqual(p.slice(k, k + 3), base.slice(k, k + 3), context);
      }
    }

    if (blinkFrames.includes(frame)) {
      blinkGap[frame] = Object.fromEntries(eyes.map(eye => {
        const gaps = positions.map(p => lidGap(p, eye) * scale);
        const gapMm = Object.fromEntries(Object.keys(variants).map((name, i) => [name, gaps[i]]));
        const reopened = Object.keys(variants).slice(1).filter((name, i) => gaps[0] <= 0 && gaps[i + 1] > 0);
        assert.deepEqual(reopened, [], context + " reopened " + eye.side);
        assert.ok(gaps.every(gap => Math.abs(gap - gaps[0]) < .06), context + " shifted " + eye.side);
        return [eye.side, { blink: channels['eyeBlink_' + eye.side], gapMm, reopened }];
      }));
    }

    const deltas = positions.slice(1).map(p => corners.map(k =>
      [0, 1, 2].map(axis => (p[k + axis] - base[k + axis]) * scale)));
    if (frame === 135) {
      const [restraint, biasLeft, biasRight] = deltas;
      assert.ok(restraint.every(([, y]) => y < -0.1), 'Insufficient bilateral smile release for ' + context);
      assert.ok(biasLeft[0][1] - biasLeft[1][1] > 0.1, 'Expected left favour for ' + context);
      assert.ok(biasRight[1][1] - biasRight[0][1] > 0.1, 'Expected right favour for ' + context);
    }
    return deltas.map(sides => sides.map(xyz => xyz.map(value => +value.toFixed(3))));
  });
  for (const actor of rigs) actor.head.traverse(object => {
    object.geometry?.dispose();
    for (const material of [object.material].flat()) material?.dispose();
  });
  return { name: recipe.name, delta: measurements, blinkGap };
});

console.log(JSON.stringify({
  units: 'mm',
  axes: ['x', 'y', 'z'],
  landmarkIds,
  variants: Object.keys(variants).slice(1),
  frames,
  sealed,
  actors,
}));
