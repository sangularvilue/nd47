import { test } from 'node:test';
import assert from 'node:assert/strict';
import { furrows, shadeFurrows } from '../../src/character/furrows.mjs';
import { mottle } from '../../src/character/mottling.mjs';
import { cast, validate, changeStage } from '../../src/character/recipe.mjs';
import { identities } from '../../src/character/identities.mjs';

test('weathering is optional and clears at younger stages', () => {
  const { weathering, ...old } = cast[0];
  assert.equal(validate(old).weathering, 0);
  for (const amount of [-1, 101, '40', NaN]) assert.throws(() => validate({ ...old, weathering: amount }));
  assert.equal(changeStage({ ...cast[0], weathering: 100 }, 'Age 9').weathering, 0);
});

test('furrows have signed relief, replay by identity and avoid the wet lip and eye centres', () => {
  const reference = furrows('Soren');
  for (const id of Object.keys(identities)) {
    const depth = furrows(id);
    assert.ok(depth.every(Number.isFinite));
    assert.ok(depth.some((d) => d < -0.1) && depth.some((d) => d > 0.4));
    if (id === 'Soren') assert.deepEqual(depth, reference);
    else assert.ok(depth.some((d, i) => d !== reference[i]));
    for (const [x, y] of [
      [362, 286],
      [662, 286],
      [512, 583],
    ]) {
      for (let j = y - 8; j <= y + 8; j++)
        assert.ok(depth.subarray(j * 1024 + x - 20, j * 1024 + x + 20).every((d) => d === 0));
    }
  }
});

function tint(width, id, amount) {
  const ctx = {
    canvas: { width, height: Math.floor((width * 2) / 3) },
    getImageData(x, y, w, h) {
      return { data: new Uint8ClampedArray(w * h * 4).fill(150), w };
    },
    putImageData({ data, w }, x, y) {
      this.result = { data, w, x, y };
    },
  };
  mottle(ctx, id, amount);
  return ctx.result;
}
test('pigment stays in the same chart at 512 and 1536 and protects mucosa', () => {
  assert.equal(tint(512, 'Soren', 0), undefined);
  const low = tint(512, 'Soren', 100),
    high = tint(1536, 'Soren', 100);
  assert.deepEqual(low, tint(512, 'Soren', 100));
  assert.ok(low.data.some((d) => d < 147));
  const pixel = (p, x, y) => 4 * ((y - p.y) * p.w + x - p.x);
  for (let y = 90; y < 720; y += 9)
    for (let x = 69; x < 960; x += 9) {
      const i = pixel(low, x / 3, y / 3),
        j = pixel(high, x + 1, y + 1);
      for (let c = 0; c < 4; c++) assert.equal(low.data[i + c], high.data[j + c]);
      if (Math.hypot(x - 512, y - 585) < 70 || Math.hypot(Math.abs(x - 512) - 150, y - 286) < 45)
        assert.ok(low.data.slice(i, i + 4).every((v) => v === 150));
    }
});

test('Game averages subpixel creases without tinting raised skin or other charts', () => {
  const p = new Uint8ClampedArray(512 * 341 * 4).fill(180);
  const f = new Float32Array(1024 * 1024);
  f[2 * 1024 + 2] = 1;
  f[2 * 1024 + 1] = -1;
  shadeFurrows(p, 512, f, 100);
  assert.equal(p[0], 178);
  assert.ok(p.subarray(3).every((v) => v === 180));
});
