import test from 'node:test';
import assert from 'node:assert/strict';
import { irisPixels } from '../../src/character/iris.mjs';

test('the iris retains its calibrated aperture, pigment and dark outer ring', () => {
  const side = 128;
  const tint = '#63827d';
  const pixels = irisPixels(tint, side);
  assert.deepEqual(pixels, irisPixels(tint, side));
  const ring = (source, lo, hi) => {
    const result = [0, 0, 0];
    let count = 0;
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      const r = Math.hypot(x + 0.5 - side/2, y + 0.5 - side/2) / (side/2);
      if (r < lo || r > hi) continue;
      const at = 4 * (x + side * y);
      assert.equal(source[at + 3], 255);
      for (let c = 0; c < 3; c++) result[c] += source[at + c];
      count++;
    }
    return result.map(value => value / count);
  };
  assert.deepEqual(ring(pixels, 0, 0.40), [12, 10, 9]);
  const [r, g, b] = ring(pixels, 0.61, 0.8);
  assert.ok(g > b && b > r);
  assert.ok(ring(pixels, 0.93, 0.95)[1] < g * 0.7);
  const brown = irisPixels('#69432a', side);
  const [red, green, blue] = ring(brown, 0.61, 0.8);
  assert.ok(red > green && green > blue);
  assert.deepEqual(ring(brown, 0, 0.40), [12, 10, 9]);
});

import { upperMargin } from '../../src/character/lids.mjs';
import { readPack } from '../../src/character/recipe.mjs';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';

test('upper rim follows the eyelid across both portrait packs', () => {
  for (const level of [0, 1]) {
    const bytes = readFileSync(new URL('../../assets/character/face' + level + '.bin.gz', import.meta.url));
    const asset = readPack(Uint8Array.from(gunzipSync(bytes)).buffer);
    for (const side of [-1, 1]) {
      const update = upperMargin(asset, side, level);
      const p = asset.pos.slice();
      const x = side * 0.032;
      const rest = update(p)(x, 0);
      assert.ok(rest > 0.55 && rest < 1);
      for (let i = 1; i < p.length; i += 3) p[i] -= 0.006;
      const closing = update(p);
      assert.equal(closing(x, 0), 0.43);
      assert.ok(Math.abs(closing(x, -0.006) - rest) < 1e-6);
    }
  }
});
