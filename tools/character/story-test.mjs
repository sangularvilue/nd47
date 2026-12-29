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
