import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { sample, checkPerformance } from '../../src/character/performance.mjs';
import { listenerTake } from '../../src/character/listener.mjs';
import { storyMixer } from '../../src/character/story.mjs';
import { faceRig } from '../../src/character/face.mjs';
import { readPack, tiers } from '../../src/character/recipe.mjs';

const load = name => readFileSync(new URL('../../assets/character/' + name, import.meta.url));
const cue = JSON.parse(load('listener.json'));
const asset = readPack(Uint8Array.from(gunzipSync(load('face0.bin.gz'))).buffer);
const take = JSON.parse(load('flow-track.json'));
const mixer = storyMixer(JSON.parse(load('quiet-track.json')), take);
for (const set of [mixer.setWarmth, mixer.setDiction, mixer.setAttention, mixer.setInflection,
  mixer.setWarning, mixer.setResponse, mixer.setLidFollow, mixer.setRecovery]) set(100);
take.tracks = mixer.tracks;
const alternate = listenerTake(take, cue);

test('the editable gaze layer leaves the source, head timing and speech controls intact', () => {
  checkPerformance(alternate, asset.keys);
  assert.equal(take.delivery.eyeAdjustments, undefined);
  assert.throws(() => listenerTake(alternate, cue));
  for (let i = 0; i < take.duration * 48; i++) {
    const a = sample(take, i / 48), b = sample(alternate, i / 48);
    if (i <= 392 || i >= 434) assert.deepEqual(a, b);
    for (const name of Object.keys(a)) {
      if (!/^(eyeBlink_|eyeWide_|browInnerUp_|browOuterUp_|gaze[XY])/.test(name))
        assert.deepEqual(a[name], b[name], name);
    }
  }
});

test('same cue on all ten Film heads preserves central lip contact', () => {
  const actors = JSON.parse(load('ages.json'));
  assert.equal(actors.length, 10);
  const [top, bottom] = [5533, 5517].map(id => 3 * asset.src.indexOf(id) + 1);
  assert.ok(Math.min(top, bottom) >= 0);
  for (const recipe of actors) {
    const rig = faceRig(recipe, { ...tiers.mobile, face: 0 }, { ...asset, eyes: [] }, null, null);
    const p = rig.mesh.geometry.attributes.position.array;
    for (const frame of [209, 211, 212, 214, 217]) {
      const [a, b] = [take, alternate].map(clip => {
        rig.animate(sample(clip, frame / 24), frame / 24);
        return p[top] - p[bottom];
      });
      assert.ok(Math.abs(a - b) < 0.00005, recipe.name + ' frame ' + frame);
      if (frame === 211 || frame === 212) assert.ok(b <= 0.00005, recipe.name + ' seal ' + b);
    }
  }
});
