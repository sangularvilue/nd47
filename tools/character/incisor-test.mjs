import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { readPack } from '../../src/character/recipe.mjs';
import { incisorContact } from '../../src/character/lips.mjs';
import { sample, checkPerformance } from '../../src/character/performance.mjs';

const assets = new URL('../../assets/character/', import.meta.url);
const pack = readPack(gunzipSync(readFileSync(new URL('face0.bin.gz', assets))).buffer);
const solve = incisorContact(pack);
const at = (id) => 3 * pack.src.indexOf(id);

test('incisor channel is optional and normalized', () => {
  const clip = JSON.parse(readFileSync(new URL('story-track.json', assets)));
  checkPerformance(clip, pack.keys);
  for (const amount of [-0.1, 1.1, NaN]) {
    clip.tracks.incisorContact = [[0, amount]];
    assert.throws(() => checkPerformance(clip, pack.keys), /Invalid key/);
  }
  clip.tracks.incisorContact = [
    [0, 0],
    [1, 1],
  ];
  checkPerformance(clip, pack.keys);
});

test('zero, absent and bilabial poses are bit-identical', () => {
  const p = pack.pos.slice();
  solve(p, 0, 0);
  solve(p, undefined, 0);
  solve(p, 1, 1);
  assert.deepEqual(p, pack.pos);
});

test('rim follows the posed edge without moving the teeth or upper lip', () => {
  for (const offset of [-0.001, 0.001]) {
    const p = pack.pos.slice();
    const lip = at(5517);
    for (const id of [18074, 18150]) p[at(id) + 1] += offset;
    const original = p.slice();
    solve(p, 1, 0);
    const edge = Math.min(original[at(18074) + 1], original[at(18150) + 1]);
    assert.ok(Math.abs(p[lip + 1] - edge + 0.00012) < 1e-7);
    for (const id of [18074, 18150, 5533, 5529])
      assert.deepEqual(p.slice(at(id), at(id) + 3), original.slice(at(id), at(id) + 3));
    assert.equal(p[lip], original[lip]);
    assert.ok(Math.abs(p[lip + 2] - original[lip + 2]) <= 0.003001);
  }
});

test('release timing separates the last V from M and leaves isolated stops intact', () => {
  const clip = JSON.parse(readFileSync(new URL('story-track.json', assets)));
  const take = structuredClone(clip);
  take.delivery.releaseFricatives = true;
  checkPerformance(take, pack.keys);
  assert.equal(sample(take, 108 / 24).autoSeal, 0);
  assert.equal(sample(take, 111 / 24).autoSeal, 1);
  assert.ok(sample(take, 109 / 24).mouthRollLower < 0.05);
  for (let f = 0; f < clip.duration * 48; f++) {
    const now = sample(take, f / 48),
      base = sample(clip, f / 48);
    if (f < 211 || f > 222) assert.deepEqual(now, base);
    assert.equal(now.neckYaw, base.neckYaw);
    assert.equal(now.gazeX, base.gazeX);
  }
  take.delivery.releaseFricatives = 'yes';
  assert.throws(() => checkPerformance(take, pack.keys));
});

test('absolute jaw capture retains original timing even with the release option', () => {
  const clip = JSON.parse(readFileSync(new URL('story-track.json', assets)));
  clip.tracks.jawOpen = [[0, 0.1]];
  const take = structuredClone(clip);
  take.delivery.releaseFricatives = true;
  for (let f = 210; f < 225; f++) assert.deepEqual(sample(take, f / 48), sample(clip, f / 48));
});

test('lead is confined to the release before the following M', () => {
  const clip = JSON.parse(readFileSync(new URL('flow-track.json', assets)));
  for (let f = 50; f <= 235; f += 0.25) {
    const pose = sample(clip, f / 24);
    if (f <= 108 || f >= 110.25) assert.equal(pose.incisorLead, undefined);
    if (f === 109) assert.ok(pose.incisorLead > 0.95);
  }
});

test('only exposed incisors need extra forward travel, bounded by the outer edge', () => {
  const lip = at(5517);
  const pose = (height, lead) => {
    const p = pack.pos.slice();
    const y = Math.min(p[at(18074) + 1], p[at(18150) + 1]);
    p[at(5533) + 1] = y + height;
    p[lip + 2] = (p[at(18074) + 2] + p[at(18150) + 2]) / 2;
    solve(p, 0.62, 0.1, 1, lead);
    return p;
  };
  assert.deepEqual(pose(0.003, 1), pose(0.003, 0));
  const before = pose(0.0055, 0);
  const after = pose(0.0055, 1);
  const shift = after[lip + 2] - before[lip + 2];
  assert.ok(shift > 0.002 && shift < 0.002501);
  for (const id of [18074, 18150, 5533]) {
    assert.deepEqual(before.slice(at(id), at(id) + 3), after.slice(at(id), at(id) + 3));
  }
});
