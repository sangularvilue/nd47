import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { ageFace } from '../../src/character/aging.mjs';
import { readPack, tiers } from '../../src/character/recipe.mjs';

function face(tier) {
  const path = new URL('../../assets/character/face' + tier.face + '.bin.gz', import.meta.url);
  return readPack(Uint8Array.from(gunzipSync(readFileSync(path))).buffer);
}

function checkWinding(asset, shaped) {
  function normal(p, i) {
    const a = asset.ix[i] * 3, b = asset.ix[i + 1] * 3, c = asset.ix[i + 2] * 3;
    const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2];
    const u = p[c] - p[a], v = p[c + 1] - p[a + 1], w = p[c + 2] - p[a + 2];
    return [y * w - z * v, z * u - x * w, x * v - y * u];
  }
  for (let i = 0; i < asset.groups.skin; i += 3) {
    const before = normal(asset.pos, i);
    if (!before.some(Boolean)) continue;
    const after = normal(shaped, i);
    assert.ok(before.reduce((sum, n, j) => sum + n * after[j], 0) > 0,
      'Reversed or collapsed skin triangle ' + i / 3);
  }
}

for (const tier of Object.values(tiers)) {
  test('age changes exposed facial tissue and preserves contacts at face LOD ' + tier.face, () => {
    const asset = face(tier);
    const original = asset.pos.slice();
    const neutral = original.slice();
    ageFace(asset, neutral, 0);
    assert.deepEqual(neutral, original);
    ageFace(asset, neutral, 1);
    const halfway = original.slice();
    ageFace(asset, halfway, 0.5);

    checkWinding(asset, halfway);
    checkWinding(asset, neutral);
    const moved = new Set();
    const bySource = new Map();
    let cheekDescent = 0;
    let jowlDescent = 0;
    let bagFullness = 0;
    let templeHollow = 0;
    let foldDepth = 0;
    let foldRidge = 0;
    let tipDescent = 0;
    let chinDescent = 0;

    for (let i = 0; i < asset.src.length; i++) {
      const k = 3 * i;
      const x = Math.abs(original[k]);
      const y = original[k + 1];
      const [dx, dy, dz] = neutral.subarray(k, k + 3).map((value, c) => value - original[k + c]);
      const delta = [dx, dy, dz];
      const prior = bySource.get(asset.src[i]);
      if (prior) assert.deepEqual(delta, prior);
      bySource.set(asset.src[i], delta);

      if (delta.every((value) => value === 0)) continue;
      moved.add(i);
      assert.ok(y > -0.150 && Math.hypot(...delta) < 0.0115);
      for (let c = 0; c < 3; c++) {
        assert.ok(Math.abs(halfway[k + c] - original[k + c] - delta[c] / 2) < 1e-8);
      }
      if (x < 0.014 && original[k + 2] > 0.044) tipDescent = Math.max(tipDescent, -dy);
      if (x < 0.022 && y < -0.104) chinDescent = Math.max(chinDescent, -dy);
      if (x > 0.038 && x < 0.064 && y < -0.020 && y > -0.052) cheekDescent = Math.max(cheekDescent, -dy);
      if (x > 0.037 && x < 0.066 && y < -0.074 && y > -0.099) jowlDescent = Math.max(jowlDescent, -dy);
      if (x > 0.026 && x < 0.050 && y < -0.010 && y > -0.019) bagFullness = Math.max(bagFullness, dz);
      if (x > 0.054 && y > 0 && y < 0.037) templeHollow = Math.max(templeHollow, -dz);
      if (x > 0.023 && x < 0.034 && y < -0.044 && y > -0.063 && original[k + 2] > 0.014) {
        foldDepth = Math.max(foldDepth, -dz);
        foldRidge = Math.max(foldRidge, dz);
      }
    }
    assert.ok(cheekDescent > 0.001);
    assert.ok(jowlDescent > 0.0005);
    if (tier !== tiers.mobile) {
      assert.ok(tipDescent > 0.003);
      assert.ok(chinDescent > 0.003);
      assert.ok(jowlDescent > 0.006);
      assert.ok(bagFullness > 0.0005);
      assert.ok(templeHollow > 0.0003);
      // The game mesh samples the broader rise beside the narrow trough.
      if (tier === tiers.game) assert.ok(foldRidge > 0.00025);
      else assert.ok(foldDepth > 0.00025);
    }

    let start = 0;
    for (const [name, count] of Object.entries(asset.groups)) {
      if (name !== 'skin') {
        assert.equal(asset.ix.subarray(start, start + count).some((i) => moved.has(i)), false, name);
      }
      start += count;
    }
    for (const id of [6216, 6470, 5711, 5966]) {
      assert.equal(moved.has(asset.src.indexOf(id)), false);
    }
    for (const offset of [0, 2214]) {
      for (let id = 1508; id <= 1523; id++) {
        assert.equal(moved.has(asset.src.indexOf(id + offset)), false);
      }
      for (let id = 1533; id <= 1545; id++) {
        assert.equal(moved.has(asset.src.indexOf(id + offset)), false);
      }
    }
    assert.deepEqual(asset.pos, original);
  });
}

test('visual maturity is optional, bounded and resets at younger growth stages', async () => {
  const { changeStage, validate } = await import('../../src/character/recipe.mjs');
  const roster = JSON.parse(readFileSync(new URL('../../assets/character/ages.json', import.meta.url)));
  const { maturity, ...previous } = roster.at(-1);
  assert.equal(maturity, 1);
  assert.equal(validate(previous).maturity, 0);
  for (const value of [-0.01, 1.01, null, NaN, '0.5']) {
    assert.throws(() => validate({ ...previous, maturity: value }), /maturity/);
  }
  const younger = changeStage(roster.at(-1), 'Age 9');
  assert.equal(younger.maturity, 0);
  assert.equal(younger.age, 0);
  assert.equal(younger.identity, previous.identity);
  for (const r of roster) assert.deepEqual(validate(r), r);
});
