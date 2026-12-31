import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { groom } from '../../src/character/groom.mjs';
import { readPack, tiers, validate } from '../../src/character/recipe.mjs';

const assets = new URL('../../assets/character/', import.meta.url);
const actors = JSON.parse(readFileSync(new URL('audition.json', assets), 'utf8'));
const { recession: _recession, ...recipe } = actors.find(({ name }) => name === 'Reed');

function testGroom(tier, recession) {
  const bytes = gunzipSync(readFileSync(new URL('face' + tier.face + '.bin.gz', assets)));
  const asset = readPack(Uint8Array.from(bytes).buffer);
  return groom({ ...recipe, color: '#352317', recession }, tier, null, asset.pos, asset.src);
}

function scalpAngles([x, y, z]) {
  return [Math.atan2(x, z + 0.074), Math.atan2(Math.hypot(x, z + 0.074), y - 0.004)];
}

test('recession defaults to zero and accepts only bounded numeric percentages', () => {
  assert.equal(validate(recipe).recession, 0);
  for (const recession of [0, 20.5, 50, 100]) {
    assert.equal(validate({ ...recipe, recession }).recession, recession);
  }
  for (const recession of [-1, 101, NaN, null, '50']) {
    assert.throws(() => validate({ ...recipe, recession }), /recession/);
  }
});

for (const tier of [tiers.film, tiers.studio]) {
  test('temple roots and scalp tint recede together at face LOD ' + tier.face, () => {
    const sampleTier = { ...tier, hairs: 1000 };
    const baseline = testGroom(sampleTier, 0);
    const middle = testGroom(sampleTier, 50);
    const receded = testGroom(sampleTier, 100);
    // Exported guide centrelines are available only at film fidelity.
    if (tier === tiers.film) {
      assert.ok(baseline.guides.length > 0);
      assert.equal(receded.guides.length, baseline.guides.length);

      let center = 0;
      const retreat = [0, 0];
      for (const [i, line] of baseline.guides.entries()) {
        const root = line.slice(0, 3);
        const end = receded.guides[i].slice(0, 3);
        const [azimuth, before] = scalpAngles(root);
        const [, halfway] = scalpAngles(middle.guides[i].slice(0, 3));
        const [, after] = scalpAngles(end);
        assert.ok(end.every(Number.isFinite));
        assert.ok(Math.hypot(...end.map((v, axis) => v - root[axis])) < 0.065);
        if (Math.abs(azimuth) < 0.025) {
          center++;
          assert.ok(Math.abs(after - before) < 0.005, 'central hairline shifted');
        }
        if (Math.abs(azimuth) > 0.35 && Math.abs(azimuth) < 1.3 && after < before - 0.015) {
          assert.ok(halfway < before && halfway > after);
          retreat[azimuth < 0 ? 0 : 1]++;
        }
      }
      assert.ok(center > 0);
      assert.ok(retreat.every((count) => count > 0), 'expected retreat at both temples');
    }

    let lighter = 0;
    for (const [i, before] of baseline.roots.entries()) {
      const after = receded.roots[i];
      assert.ok(after >= before && after <= 1, 'recession added scalp tint');
      if (after > before + 0.01) {
        assert.ok(middle.roots[i] >= before && middle.roots[i] <= after);
        lighter++;
      }
    }
    assert.ok(lighter > 0, 'expected less tint on the newly exposed scalp');
  });
}

test('recession reshapes the mobile hair shell without changing its topology', () => {
  const before = testGroom(tiers.mobile, 0).mesh.geometry;
  const after = testGroom(tiers.mobile, 100).mesh.geometry;
  assert.deepEqual(after.index.array, before.index.array);
  const oldPositions = before.attributes.position.array;
  const newPositions = after.attributes.position.array;
  assert.equal(newPositions.length, oldPositions.length);
  assert.ok(newPositions.every(Number.isFinite));
  let displacement = 0;
  for (let k = 0; k < oldPositions.length; k += 3) {
    displacement = Math.max(displacement, Math.hypot(
      newPositions[k] - oldPositions[k],
      newPositions[k + 1] - oldPositions[k + 1],
      newPositions[k + 2] - oldPositions[k + 2],
    ));
  }
  assert.ok(displacement > 0.001 && displacement < 0.065);
});
