import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sample } from '../../src/character/performance.mjs';
import { storyMixer } from '../../src/character/story.mjs';

const load = (name) =>
  JSON.parse(readFileSync(new URL('../../assets/character/' + name + '-track.json', import.meta.url)));
const story = load('story'),
  flow = load('flow');

test('reproduce the reading without changing the recording, phones or authored staging', () => {
  const dir = mkdtempSync(join(tmpdir(), 'flow-'));
  try {
    const out = join(dir, 'take.json');
    execFileSync(process.execPath, [fileURLToPath(new URL('flow-track.mjs', import.meta.url)), out]);
    assert.deepEqual(JSON.parse(readFileSync(out)), flow);
  } finally {
    rmSync(dir, { recursive: true });
  }
  for (const key of ['audio', 'text', 'duration', 'phones']) assert.deepEqual(flow[key], story[key]);
  const mixer = storyMixer(load('quiet'), flow);
  mixer.set(1, 45);
  for (const key of ['incisorContact', 'mouthRollLower'])
    assert.deepEqual(mixer.tracks[key], flow.tracks[key]);
  for (let i = 0; i < 48 * flow.duration; i++) {
    const t = i / 48,
      a = sample(story, t),
      b = sample(flow, t);
    for (const key of ['neckYaw', 'neckPitch', 'neckRoll', 'torsoYaw', 'tongueLift'])
      assert.equal(a[key], b[key]);
    if (i < 308 || i > 332)
      for (const key of ['gazeX', 'gazeY', 'eyeBlink_L', 'eyeBlink_R']) assert.equal(a[key], b[key]);
    assert.ok(b.incisorContact >= 0 && b.incisorContact <= 1);
  }
  assert.ok(sample(flow, 156 / 24).gazeX - sample(story, 156 / 24).gazeX > 0.08);
});

test('sparse editor adjustments survive JSON and layer over absolute channels', () => {
  const edit = structuredClone(flow);
  const t = 159 / 24;
  edit.delivery.eyeAdjustments = [[t, 0.05, -0.015, 0.6]];
  const a = sample(flow, t),
    b = sample(JSON.parse(JSON.stringify(edit)), t);
  assert.ok(Math.abs(b.gazeX - a.gazeX - 0.05) < 1e-8);
  assert.ok(Math.abs(b.gazeY - a.gazeY + 0.015) < 1e-8);
  assert.ok(b.eyeBlink_L > a.eyeBlink_L && b.eyeBlink_L < 1);
  assert.equal(b.jawOpen, a.jawOpen);
  assert.deepEqual(sample(edit, t - 0.2), sample(flow, t - 0.2));
  assert.deepEqual(sample(edit, t + 0.2), sample(flow, t + 0.2));
  assert.deepEqual(sample(edit, t, false), sample(flow, t, false));
});

test('the secondary crown correction follows the sampled contact and yields to the M transition', () => {
  assert.equal(sample(flow, 82 / 24).incisorGuard, 1);
  assert.equal(sample(flow, 108 / 24).incisorExit, 1);
  assert.equal(sample(flow, 108 / 24).incisorGuard, undefined);
  assert.equal(sample(story, 82 / 24).incisorGuard, undefined);
  assert.equal(sample(flow, 82 / 24, false).incisorGuard, undefined);
});
