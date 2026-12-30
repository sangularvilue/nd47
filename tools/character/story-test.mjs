import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';
import { sample } from '../../src/character/performance.mjs';
import { accents, storyMixer } from '../../src/character/story.mjs';

const load = name => JSON.parse(readFileSync(new URL('../../assets/character/' + name + '-track.json', import.meta.url)));
const quiet = load('quiet'), story = load('story');

test('the checked-in story is reproducible from the vowel test', () => {
  const dir = mkdtempSync(join(tmpdir(), 'nd47-story-'));
  try {
    const run = (file, ...args) => execFileSync(process.execPath,
      [fileURLToPath(new URL(file, import.meta.url)), ...args]);
    const input = join(dir, 'vowel.json'), output = join(dir, 'story.json');
    run('vowel-retake.mjs', input);
    run('story-reading.mjs', input, output);
    assert.deepEqual(JSON.parse(readFileSync(output)), story);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('independent word controls edit only their window and reset exactly', () => {
  const mixer = storyMixer(quiet, story);
  const take = { ...story, tracks: mixer.tracks };
  for (const [index, [name, frame, start, end]] of accents.entries()) {
    mixer.set(index, 0);
    assert.notDeepEqual(sample(take, frame / 24), sample(story, frame / 24), name);
    mixer.set(index, 150);
    for (let f = 50; f <= 235; f++) {
      const a = sample(story, f / 24), b = sample(take, f / 24);
      if (f < start || f > end) assert.deepEqual(a, b, name + ' at ' + f);
      for (const k of ['autoSeal','gazeX','gazeY','jawOpen','eyeBlink_L','eyeBlink_R','tongueLift'])
        assert.equal(a[k], b[k]);
    }
    mixer.set(index, 100);
    assert.deepEqual(take, story);
  }
  assert.throws(() => mixer.set(0, NaN));
  assert.throws(() => mixer.set(2, 151));
  assert.deepEqual(quiet, load('quiet'));
  assert.deepEqual(story, load('story'));
});

test('the smile is reversible, order-independent and leaves speech timing intact', () => {
  const flow = load('flow');
  const a = storyMixer(quiet, flow), b = storyMixer(quiet, flow);
  a.setWarmth(100);
  a.set(2, 40);
  b.set(2, 40);
  b.setWarmth(100);
  assert.deepEqual(a.tracks, b.tracks);
  assert.ok(a.tracks.mouthSmile_L[272][1] > 0.3);
  a.set(2, 100);
  for (let f = 50; f <= 235; f += 0.5) {
    const base = sample(flow, f / 24), edited = sample({ ...flow, tracks: a.tracks }, f / 24);
    if (f <= 124 || f >= 153.5) {
      // The 48 Hz sample times are rounded in the source curves.
      for (const key of Object.keys(base))
        if (edited[key] !== base[key]) assert.ok(Math.abs(edited[key] - base[key]) < 1e-12, key);
    }
    for (const k of ['autoSeal', 'jawOpen', 'incisorContact', 'gazeX', 'gazeY', 'eyeBlink_L', 'neckYaw'])
      assert.equal(edited[k], base[k]);
  }
  a.setWarmth(0);
  assert.deepEqual(a.tracks, flow.tracks);
  assert.deepEqual(flow, load('flow'));
  assert.throws(() => a.setWarmth(151));
  assert.throws(() => a.setWarmth(NaN));
});
