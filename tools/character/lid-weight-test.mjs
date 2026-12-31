import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { cast, validate, readPack } from '../../src/character/recipe.mjs';
import { weightedLids } from '../../src/character/lids.mjs';

test('lid weight keeps old actors unchanged and accepts only bounded amounts', () => {
  const { lidWeight, ...legacy } = cast[0];
  assert.equal(lidWeight, 0);
  assert.deepEqual(validate(legacy), cast[0]);
  assert.equal(validate({ ...legacy, lidWeight: -100 }).lidWeight, -100);
  for (const value of [-101, 101, '40', NaN]) assert.throws(() => validate({ ...legacy, lidWeight: value }));
});

for (const level of [0, 1, 2, 3]) test('upper lid follows gaze and releases for a blink at level ' + level, () => {
  const path = new URL('../../assets/character/face' + level + '.bin.gz', import.meta.url);
  const asset = readPack(Uint8Array.from(gunzipSync(readFileSync(path))).buffer);
  const apply = weightedLids(asset);
  const pose = (values, amount = 100) => {
    const p = asset.pos.slice();
    apply(p, Object.freeze(values), amount);
    return p;
  };
  assert.deepEqual(pose({}, 0), asset.pos);
  assert.deepEqual(pose({ eyeBlink_L: 0.75, eyeBlink_R: 1, eyeWide_L: 1 }), asset.pos);
  const lower = pose({ gazeY: -0.1 }), upper = pose({ gazeY: 0.1 }), half = pose({ gazeY: -0.1 }, 50);
  const raised = pose({}, -100), lookingDown = pose({ gazeY: -0.12 }, -100);
  assert.deepEqual(pose({ eyeBlink_L: 0.68, eyeBlink_R: 1 }, -100), asset.pos);
  assert.deepEqual(pose({ eyeWide_L: 0.58, eyeWide_R: 1 }, -100), asset.pos);
  let moved = 0, lashes = 0;
  for (let k = 0; k < lower.length; k += 3) {
    if (asset.pos[k + 1] === lower[k + 1]) continue;
    moved++;
    assert.ok(lookingDown[k + 1] >= asset.pos[k + 1]);
    assert.ok(raised[k + 1] >= lookingDown[k + 1]);
    assert.ok(raised[k + 1] - asset.pos[k + 1] < 0.0025);
    const source = asset.src[k / 3];
    if (source >= 11248) {
      assert.ok(source >= 25351 && source < 26719 && (source - 25351) % 684 < 342);
      lashes++;
    } else assert.ok(asset.pos[k + 1] >= -0.009);
    assert.ok(lower[k + 1] <= upper[k + 1]);
    assert.ok(Math.abs(0.5 * (asset.pos[k+1] + lower[k+1]) - half[k+1]) < 1e-8);
  }
  if (level === 0) assert.ok(lashes > 500);
  if (level < 2) assert.ok(moved > 0);
});
