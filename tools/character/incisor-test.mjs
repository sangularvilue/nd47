import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { readPack } from '../../src/character/recipe.mjs';
import { incisorContact } from '../../src/character/lips.mjs';
import { checkPerformance } from '../../src/character/performance.mjs';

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
