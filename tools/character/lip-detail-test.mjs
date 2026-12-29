import test from 'node:test';
import assert from 'node:assert/strict';
import { lipCreaseField } from '../../src/character/lip-detail.mjs';

test('vermilion creases repeat and stay off the inner mouth and corners', () => {
  const field = lipCreaseField();
  const { valley, x, y, width } = field;
  assert.deepEqual(field, lipCreaseField());
  assert.notDeepEqual(valley, lipCreaseField({ seed: 56 }).valley);
  assert.ok(lipCreaseField({ strength: 0 }).valley.every(v => v === 0));
  let upper = 0, lower = 0;
  valley.forEach((v, i) => {
    assert.ok(Number.isFinite(v));
    if (v === 0) return;
    const u = Math.abs(x + i % width + 0.5 - 512);
    const row = y + Math.floor(i / width) + 0.5;
    assert.ok(u < 94);
    if (row < 581) {
      assert.ok(row < 543 + 37 * (u / 94) ** 3);
      upper++;
    } else {
      assert.ok(row > 624 - 41 * (u / 94) ** 3);
      lower++;
    }
  });
  assert.ok(upper > 200 && lower > 200);
});

test('lip texture is a bounded, version-one recipe setting', async () => {
  const { cast, validate } = await import('../../src/character/recipe.mjs');
  const { lipDetail, ...old } = cast[0];
  assert.equal(lipDetail, 60);
  assert.equal(validate(old).lipDetail, 60);
  for (const value of [0, 35, 100]) {
    const saved = JSON.stringify(validate({ ...old, lipDetail: value }));
    assert.equal(validate(JSON.parse(saved)).lipDetail, value);
  }
  for (const value of [NaN, -1, 101, '0', null])
    assert.throws(() => validate({ ...old, lipDetail: value }), /lipDetail/);
});
