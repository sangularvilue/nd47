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

test('eye lead and head follow mix independently with smile, brow emphasis and reset', () => {
  const flow = load('flow');
  const a = storyMixer(quiet, flow), b = storyMixer(quiet, flow);
  const take = { ...flow, tracks: a.tracks };
  a.setAttention(100);
  a.setWarmth(100);
  a.set(2, 60);
  b.set(2, 60);
  b.setWarmth(100);
  b.setAttention(100);
  assert.deepEqual(a.tracks, b.tracks);
  a.set(2, 100);
  const dir = mkdtempSync(join(tmpdir(), 'attention-'));
  try {
    const path = join(dir, 'take.json');
    execFileSync(process.execPath, [fileURLToPath(new URL('./attention-track.mjs', import.meta.url)), path]);
    assert.deepEqual(take, JSON.parse(readFileSync(path)));
  } finally {
    rmSync(dir, { recursive: true });
  }
  const delta = (key, f) => sample(take, f / 24)[key] - sample(flow, f / 24)[key];
  assert.ok(delta('gazeX', 122) < -0.07);
  assert.ok(Math.abs(delta('neckYaw', 122)) < 1e-8);
  assert.ok(delta('neckYaw', 128) < -0.06);
  assert.ok(delta('browOuterUp_L', 131) > delta('browOuterUp_R', 131));
  for (let f = 130; f <= 150; f += 0.5) {
    assert.ok(Math.abs(delta('gazeX', f) + delta('neckYaw', f)) < 1e-8);
    assert.ok(Math.abs(delta('gazeY', f) - delta('neckPitch', f)) < 1e-8);
  }
  a.setWarmth(0);
  for (const key of Object.keys(flow.tracks)) {
    if (/^(jaw|mouth|cheek|incisor|chest|torso)/.test(key))
      assert.deepEqual(take.tracks[key], flow.tracks[key]);
  }
  assert.throws(() => a.setAttention(Infinity));
  assert.throws(() => a.setAttention(-1));
  a.setAttention(0);
  assert.deepEqual(take, flow);
});

test('upper lip direction rebases across smile edits and leaves second W peak and V contact intact', () => {
  const flow = load('flow');
  const a = storyMixer(quiet, flow), b = storyMixer(quiet, flow);
  a.setDiction(100);
  a.setWarmth(100);
  a.set(2, 47);
  a.setAttention(100);
  b.set(2, 47);
  b.setAttention(100);
  b.setWarmth(100);
  const original = structuredClone(b.tracks);
  b.setDiction(100);
  assert.deepEqual(a.tracks, b.tracks);
  assert.ok(a.tracks.mouthUpperUp_L[270][1] > 0.36);
  assert.throws(() => a.setDiction(-1));
  assert.throws(() => a.setDiction(NaN));
  assert.throws(() => a.setWarmth(151));
  assert.deepEqual(a.tracks, b.tracks);
  for (const [key, rows] of Object.entries(a.tracks)) {
    if (key === 'jawOffset') {
      assert.deepEqual(rows.slice(0, original[key].length), original[key]);
      for (let f = 121; f <= 144; f += 0.5) {
        const delta = sample({ ...flow, tracks: a.tracks }, f / 24).jawOpen -
          sample({ ...flow, tracks: original }, f / 24).jawOpen;
        if (f <= 131 || f >= 136.5) assert.equal(delta, 0);
        if (f === 134) assert.ok(Math.abs(delta - 0.055) < 1e-8);
      }
      continue;
    }
    for (const [i, [time, v]] of rows.entries()) {
      const frame = time * 24;
      if (frame <= 130 || frame >= 143 || frame === 139 ||
          !/^(mouthUpperUp_|mouthStretch_)/.test(key)) assert.equal(v, original[key][i][1]);
    }
  }
  a.setDiction(0);
  assert.deepEqual(a.tracks, original);
  a.setWarmth(0);
  a.setAttention(0);
  a.set(2, 100);
  assert.deepEqual(a.tracks, flow.tracks);
});

test('eye emphasis responds to the return glance and releases without changing diction or gaze', () => {
  const flow = load('flow');
  const a = storyMixer(quiet, flow), b = storyMixer(quiet, flow);
  a.setInflection(100);
  for (const m of [a, b]) {
    m.setDiction(100);
    m.setWarmth(100);
    m.setAttention(100);
    m.set(3, 75);
  }
  const original = structuredClone(b.tracks);
  b.setInflection(100);
  assert.deepEqual(a.tracks, b.tracks);
  assert.ok(a.tracks.eyeWide_L[330][1] > 0.32);
  assert.ok(a.tracks.cheekRaiser_L[344][1] > original.cheekRaiser_L[344][1] + 0.15);
  assert.ok(a.tracks.browOuterUp_L[332][1] > a.tracks.browOuterUp_R[332][1]);
  for (const [key, curve] of Object.entries(a.tracks)) {
    for (const [i, row] of curve.entries()) {
      const f = row[0] * 24;
      if (f <= 160 || f >= 182 || !/^(eyeBlink|eyeWide|eyeSquint|brow|cheek)/.test(key))
        assert.deepEqual(row, original[key][i]);
    }
  }
  assert.throws(() => a.setInflection(151));
  assert.throws(() => a.setInflection(NaN));
  a.setInflection(0);
  assert.deepEqual(a.tracks, original);
  assert.equal(storyMixer(quiet, story).setInflection, null);
});
