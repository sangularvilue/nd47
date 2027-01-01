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

test('brow and cheek response is independent, order invariant and bounded', () => {
  const a = mix(), b = mix();
  assert.equal(storyMixer(quiet, load('story')).setResponse, null);
  a.setResponse(100);
  a.setWarning(90);
  a.set(4, 115);
  a.setWarmth(30);
  a.setDiction(65);
  b.set(4, 115);
  b.setDiction(65);
  b.setWarmth(30);
  b.setWarning(90);
  const original = structuredClone(b.tracks);
  b.setResponse(100);
  assert.deepEqual(a.tracks, b.tracks);
  for (const n of [Infinity, NaN, '40', 151, -1]) assert.throws(() => a.setResponse(n), /response/);
  assert.deepEqual(a.tracks, b.tracks);
  for (const [key, rows] of Object.entries(a.tracks)) {
    if (!/^(brow|eyeWide|eyeSquint|cheek)/.test(key)) {
      assert.deepEqual(rows, original[key]);
      continue;
    }
    for (const [i, [time, value]] of rows.entries()) {
      assert.ok(value >= 0 && value <= 1);
      if (time * 24 <= 193 || time * 24 >= 227) assert.equal(value, original[key][i][1]);
    }
  }
  assert.ok(a.tracks.cheekRaiser_R[440][1] > original.cheekRaiser_R[440][1] + 0.3);
  assert.ok(a.tracks.browInnerUp_L[400][1] > original.browInnerUp_L[400][1] + 0.15);
  a.setResponse(0);
  assert.deepEqual(a.tracks, original);
  b.setWarning(0);
  b.setResponse(0);
  b.setWarning(90);
  assert.deepEqual(b.tracks, original);
});

test('lid follow survives rebasing and never changes the gaze, mouth or closing blink', () => {
  const a = mix(), b = mix();
  assert.equal(storyMixer(quiet, load('story')).setLidFollow, null);
  const direct = m => {
    m.setWarning(105);
    m.setResponse(100);
    m.setWarmth(82);
    m.setDiction(91);
    m.set(4, 80);
  };
  a.setLidFollow(150);
  direct(a);
  direct(b);
  const base = structuredClone(b.tracks);
  b.setLidFollow(150);
  assert.deepEqual(a.tracks, b.tracks);
  for (const [name, rows] of Object.entries(a.tracks)) {
    if (!/^eye(Blink|Wide)_/.test(name)) {
      assert.deepEqual(rows, base[name]);
      continue;
    }
    for (const [i, [t, amount]] of rows.entries()) {
      assert.ok(amount >= 0 && amount <= 1);
      if (t * 24 <= 193 || t * 24 >= 214) assert.equal(amount, base[name][i][1]);
    }
  }
  assert.ok(a.tracks.eyeBlink_R[395][1] > base.eyeBlink_R[395][1] + 0.15);
  assert.ok(a.tracks.eyeWide_L[400][1] < base.eyeWide_L[400][1] * 0.1);
  for (const value of [-1, 151, NaN, '50']) assert.throws(() => a.setLidFollow(value), /settle/);
  assert.deepEqual(a.tracks, b.tracks);
  a.setLidFollow(0);
  assert.deepEqual(a.tracks, base);
});

test('lid recovery overlaps downward tracking and staggers the eyes on landing', () => {
  const m = mix();
  m.setWarning(100);
  m.setResponse(100);
  const baseline = structuredClone(m.tracks);
  m.setLidFollow(100);
  const earlier = structuredClone(m.tracks);
  m.setRecovery(100);
  const ratio = (side, f) => {
    const key = 'eyeBlink_' + side;
    const v = baseline[key][2 * f][1];
    return (m.tracks[key][2 * f][1] - v) / (1 - v);
  };
  for (const [side, peak, follow] of [['L', 0.156, 0.083], ['R', 0.13, 0.071]]) {
    assert.ok(Math.abs(ratio(side, 197.5) - peak) < 1e-6);
    assert.ok(ratio(side, 200) > 0.65 * peak);
    assert.ok(Math.abs(ratio(side, 205) - follow) < 1e-6);
    assert.equal(ratio(side, 214), 0);
  }
  for (const v of [-1, NaN, '50', 151]) assert.throws(() => m.setRecovery(v), /recovery/);
  const other = mix();
  other.setRecovery(100);
  assert.deepEqual(other.tracks, flow.tracks);
  other.setLidFollow(100);
  other.setResponse(100);
  other.setWarning(100);
  other.set(4, 100);
  assert.deepEqual(other.tracks, m.tracks);
  other.setRecovery(0);
  assert.deepEqual(other.tracks, earlier);
  assert.ok(ratio('L', 201) / 0.156 > ratio('R', 201) / 0.13);
});
