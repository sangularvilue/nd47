import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { orbitalRig } from '../../src/character/orbit.mjs';
import { readPack, tiers } from '../../src/character/recipe.mjs';

const smile = { cheekRaiser_L: 1, cheekSquint_L: 1, mouthSmile_L: 1 };
const contacts = new Set([6216, 6470, 5711, 5966]);
for (const offset of [0, 2214]) {
  for (let id = 1508; id <= 1523; id++) contacts.add(id + offset);
  for (let id = 1533; id <= 1545; id++) contacts.add(id + offset);
}

for (const tier of [tiers.film, tiers.studio]) {
  test('left orbital lift preserves contact geometry at face LOD ' + tier.face, () => {
    const path = new URL('../../assets/character/face' + tier.face + '.bin.gz', import.meta.url);
    const asset = readPack(Uint8Array.from(gunzipSync(readFileSync(path))).buffer);
    assert.equal(orbitalRig(asset), null);
    assert.equal(orbitalRig(asset, 0), null);
    const update = orbitalRig(asset, 100);
    function pose(values) {
      const positions = asset.pos.slice();
      update(positions, values);
      return positions;
    }
    assert.deepEqual(pose({}), asset.pos);
    assert.deepEqual(pose({ ...smile, eyeBlink_L: 1 }), asset.pos);

    const positions = pose(smile);
    const moved = new Set();
    const bySource = new Map();
    let lift = 0;
    for (let i = 0; i < asset.src.length; i++) {
      const k = i * 3;
      const x = asset.pos[k];
      const y = asset.pos[k + 1];
      const delta = [0, 1, 2].map((axis) => positions[k + axis] - asset.pos[k + axis]);
      const source = asset.src[i];
      if (bySource.has(source)) assert.deepEqual(delta, bySource.get(source), 'source ' + source);
      bySource.set(source, delta);
      if (!delta.some(Boolean)) continue;

      moved.add(i);
      assert.ok(x > 0 && y > -0.045, 'movement reached the opposite side or lower face');
      assert.equal(contacts.has(source), false, 'contact ' + source);
      if (x > 0.022 && x < 0.055 && y > -0.026 && y < 0.003) {
        lift = Math.max(lift, delta[1]);
      }
    }
    assert.ok(lift > 0.00005, 'expected elevation between the lower lid and upper cheek');

    let start = 0;
    for (const [group, count] of Object.entries(asset.groups)) {
      if (group !== 'skin') {
        assert.equal(asset.ix.subarray(start, start + count).some((i) => moved.has(i)), false, group);
      }
      start += count;
    }
  });
}

import { validate, cast } from '../../src/character/recipe.mjs';
test('saved v1 recipes keep their original eyelids unless enabled', () => {
  const { eyeSmile, ...legacy } = cast[0];
  assert.equal(validate(legacy).eyeSmile, 0);
  assert.equal(validate({ ...legacy, eyeSmile: 73 }).eyeSmile, 73);
  for (const value of [NaN, -1, 101, '95']) {
    assert.throws(() => validate({ ...legacy, eyeSmile: value }), /eyeSmile/);
  }
});

test('the in-place response recovers the original skin and interpolates linearly', () => {
  const path = new URL('../../assets/character/face0.bin.gz', import.meta.url);
  const asset = readPack(Uint8Array.from(gunzipSync(readFileSync(path))).buffer);
  const apply = orbitalRig(asset, 100);
  const full = asset.pos.slice(), half = asset.pos.slice(), off = asset.pos.slice();
  apply(full, smile);
  apply(half, smile, 50);
  apply(off, smile, 0);
  assert.deepEqual(off, asset.pos);
  for (let k = 0; k < off.length; k++)
    assert.ok(Math.abs((full[k] + off[k]) * 0.5 - half[k]) < 1e-8);
});
