import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { readPack } from '../../src/character/recipe.mjs';
import { lashPaths } from '../../src/character/lashes.mjs';
import { weightedLids } from '../../src/character/lids.mjs';
const asset = name => readFileSync(new URL('../../assets/character/' + name, import.meta.url));
const groom = JSON.parse(asset('lash-guides.json'));
const face = readPack(Uint8Array.from(gunzipSync(asset('face0.bin.gz'))).buffer);
test('the lash bindings follow translated strips and keep tapered shafts', () => {
  const update = lashPaths(face.src, face.pos, groom);
  const base = update(face.pos).slice();
  assert.equal(base.length, 336 * 6 * 3);
  const lifted = face.pos.map((v, i) => v + (i % 3 === 1 ? 0.002 : 0));
  const after = update(lifted);
  for (let i = 0; i < base.length; i++)
    assert.ok(Math.abs(after[i] - base[i] - (i % 3 === 1 ? 0.002 : 0)) < 1e-7);
  for (let i = 0; i < groom.radii.length; i++)
    if (i % 6) assert.ok(groom.radii[i] > 0 && groom.radii[i] < groom.radii[i - 1]);
  assert.deepEqual(update(face.pos), base);
});
test('missing or collapsed lash guides cannot silently generate bad lines', () => {
  assert.throws(() => lashPaths([], [], groom), /Missing/);
  assert.throws(() => lashPaths(face.src, face.pos, groom)(new Float32Array(face.pos.length)), /Collapsed/);
});

test('upper lash roots ride each lid independently through signed weight edits', () => {
  const update = lashPaths(face.src, face.pos, groom);
  const base = update(face.pos).slice();
  const move = weightedLids(face);
  for (const sign of [-1, 1]) for (const weight of [-100, 100]) {
    const positions = face.pos.slice();
    move(positions, { [sign > 0 ? 'eyeBlink_R' : 'eyeBlink_L']: 1 }, weight);
    const after = update(positions);
    let moved = 0;
    for (let k = 0; k < base.length; k += 18) {
      const source = groom.a[k / 3];
      const upper = (source - 25351) % 684 < 342;
      if (!upper || sign * base[k] < 0) {
        assert.deepEqual(after.slice(k, k + 18), base.slice(k, k + 18));
        continue;
      }
      const travel = after[k + 1] - base[k + 1];
      assert.ok(travel * weight <= 0);
      if (Math.abs(travel) > 0.0002) moved++;
      for (let j = k + 3; j < k + 18; j += 3) {
        const length = p => Math.hypot(p[j] - p[j-3], p[j+1] - p[j-2], p[j+2] - p[j-1]);
        assert.ok(Math.abs(length(after) - length(base)) < 1e-8);
      }
    }
    assert.ok(moved >= 80, 'moving roots ' + moved);
  }
});
