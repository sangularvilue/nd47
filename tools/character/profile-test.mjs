import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { lipProfile } from '../../src/character/lip-detail.mjs';
import { readPack, tiers, validate, cast } from '../../src/character/recipe.mjs';

test('lip fullness defaults to the original profile and round trips', () => {
  const { lipFullness, ...legacy } = cast[0];
  assert.equal(lipFullness, 0);
  assert.deepEqual(validate(legacy), cast[0]);
  for (const value of [0, 45, 100])
    assert.equal(validate(JSON.parse(JSON.stringify({...legacy, lipFullness:value}))).lipFullness, value);
  for (const value of [-1, 101, null]) assert.throws(() => validate({...legacy, lipFullness:value}));
});

test('lip pads follow the same vertices across levels and preserve closure landmarks', () => {
  const offsets = new Map();
  for (const tier of Object.values(tiers)) {
    const path = new URL('../../assets/character/face' + tier.face + '.bin.gz', import.meta.url);
    const asset = readPack(Uint8Array.from(gunzipSync(readFileSync(path))).buffer);
    assert.equal(lipProfile(asset), null);
    const p = new Float32Array(asset.pos.length);
    const half = p.slice();
    lipProfile(asset, 100)(p);
    lipProfile(asset, 50)(half);
    let count = 0;
    for (let i = 0; i < asset.src.length; i++) {
      const id = asset.src[i], k = i * 3;
      assert.equal(p[k], 0);
      for (const c of [1, 2]) {
        const v = p[k+c];
        assert.equal(half[k+c], v/2);
        assert.ok(Math.abs(v) <= 0.00141);
        if (id >= 11248 || [5533,5517,6216,6470,5711,5966].includes(id)) assert.equal(v, 0);
        const key = id * 3 + c;
        if (offsets.has(key)) assert.equal(v, offsets.get(key), 'seam or tier mismatch at ' + id);
        offsets.set(key, v);
      }
      if (p[k+2]) count++;
    }
    assert.ok(count > 0, 'missing lip profile on ' + tier.face);
  }
});
