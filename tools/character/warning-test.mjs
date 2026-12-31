import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { checkPerformance, sample } from '../../src/character/performance.mjs';
import { readPack } from '../../src/character/recipe.mjs';
import { storyMixer } from '../../src/character/story.mjs';

const assets = new URL('../../assets/character/', import.meta.url);
const load = (name) => JSON.parse(readFileSync(new URL(name + '-track.json', assets)));
const quiet = load('quiet');
const flow = load('flow');
const mix = () => storyMixer(quiet, flow);

test('warning is bounded, reversible and restricted to Flow', () => {
  const mixer = mix();
  assert.equal(storyMixer(quiet, load('story')).setWarning, null);
  assert.deepEqual(mixer.tracks, flow.tracks);
  mixer.setWarning(150);
  const maximum = structuredClone(mixer.tracks);
  assert.notDeepEqual(maximum, flow.tracks);
  for (const value of [-1, 151, NaN, Infinity, '100']) {
    assert.throws(() => mixer.setWarning(value), /warning/i);
    assert.deepEqual(mixer.tracks, maximum);
  }
  mixer.setWarning(0);
  assert.deepEqual(mixer.tracks, flow.tracks);
});

test('warning rebases on diction, warmth and the final word accent', () => {
  const a = mix();
  const b = mix();
  a.setWarning(100);
  a.setDiction(90);
  a.setWarmth(70);
  a.set(4, 60);
  b.set(4, 60);
  b.setWarmth(70);
  b.setDiction(90);
  const original = structuredClone(b.tracks);
  b.setWarning(100);
  assert.deepEqual(a.tracks, b.tracks);
  assert.notDeepEqual(a.tracks, original);
  a.setWarning(0);
  assert.deepEqual(a.tracks, original);
  a.setWarmth(0);
  a.set(4, 100);
  a.setDiction(0);
  assert.deepEqual(a.tracks, flow.tracks);
  assert.deepEqual(flow, load('flow'));
  assert.deepEqual(quiet, load('quiet'));
});

test('warning keeps contact timing and leads the head with the eyes', () => {
  const mixer = mix();
  mixer.setWarning(100);
  const take = { ...flow, tracks: mixer.tracks };
  const bytes = gunzipSync(readFileSync(new URL('face0.bin.gz', assets)));
  const { keys } = readPack(Uint8Array.from(bytes).buffer);
  checkPerformance(take, keys);
  const types = new Set();
  for (const [start, end, phone] of flow.phones) {
    if (!['M', 'V'].includes(phone) || start * 24 < 188 || end * 24 > 235) continue;
    types.add(phone);
    for (const time of [start, (start + end) / 2, end]) {
      const baseline = sample(flow, time);
      const active = sample(take, time);
      for (const key of ['autoSeal', 'mouthClose', 'incisorContact', 'incisorGuard', 'jawOpen']) {
        assert.equal(active[key], baseline[key], phone + ' ' + key + ' at ' + time);
      }
    }
  }
  assert.deepEqual([...types].sort(), ['M', 'V']);
  const delta = (channel, frame) => sample(take, frame / 24)[channel] - sample(flow, frame / 24)[channel];
  assert.ok(delta('gazeX', 198.5) < -0.08);
  assert.ok(Math.abs(delta('neckYaw', 198.5)) < 1e-8);
  assert.ok(delta('neckYaw', 210) < -0.03);
  for (let frame = 220; frame <= 232; frame += 0.5) {
    assert.ok(Math.abs(delta('gazeX', frame) + delta('neckYaw', frame)) < 1e-8);
    assert.ok(Math.abs(delta('gazeY', frame) - delta('neckPitch', frame)) < 1e-8);
  }
  for (const frame of [187, 236]) {
    assert.deepEqual(sample(take, frame / 24), sample(flow, frame / 24));
  }
});
