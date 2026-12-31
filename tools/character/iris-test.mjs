import test from 'node:test';
import assert from 'node:assert/strict';
import { irisPixels, irisSeed } from '../../src/character/iris.mjs';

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

test('the cast has twenty repeatable iris patterns with the same pupil aperture', () => {
  const cast = JSON.parse(readFileSync(new URL('../../assets/character/audition.json', import.meta.url)));
  const seeds = cast.flatMap(({ identity }) => [-1, 1].map(side => irisSeed(identity, side)));
  assert.equal(new Set(seeds).size, 20);
  const atlas = seed => irisPixels('#506751', 64, seed);
  const pixels = atlas(seeds[0]);
  assert.deepEqual(atlas(irisSeed(cast[0].identity, -1)), pixels);
  for (const seed of seeds.slice(1)) {
    const other = atlas(seed);
    assert.notDeepEqual(other, pixels);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      if (Math.hypot(x - 31.5, y - 31.5) > 12.8) continue;
      const i = 4 * (64 * y + x);
      assert.deepEqual(other.subarray(i, i + 4), pixels.subarray(i, i + 4));
    }
  }
});

test('the pale iris correction preserves aperture and reduces ring variation', () => {
  const size = 128, seed = irisSeed('Soren', 1);
  function measure(layered) {
    const p = irisPixels('#829097', size, seed, layered);
    const samples = [];
    for (let i = 0; i < size * size; i++) {
      const radius = Math.hypot(i % size + 0.5 - 64, Math.floor(i / size) + 0.5 - 64) / 64;
      if (radius <= 0.40) assert.deepEqual([...p.slice(i * 4, i * 4 + 4)], [12, 10, 9, 255]);
      if (radius > 0.61 && radius < 0.8) samples.push(p[i * 4 + 1]);
    }
    const average = a => a.reduce((sum, v) => sum + v, 0) / a.length;
    const mean = average(samples);
    return { mean, relative: Math.sqrt(average(samples.map(v => (v - mean) ** 2))) / mean };
  }
  const a = measure(false), b = measure(true);
  assert.ok(b.mean < a.mean * 0.8 && b.mean > a.mean * 0.7);
  assert.ok(b.relative > 0.04 && b.relative < 0.7 * a.relative);
});

test('only the layered eye responds when the lower lid rises', () => {
  for (const level of [0, 1]) {
    const bytes = readFileSync(new URL('../../assets/character/face' + level + '.bin.gz', import.meta.url));
    const asset = readPack(Uint8Array.from(gunzipSync(bytes)).buffer);
    for (const side of [-1, 1]) {
      const shade = upperMargin(asset, side, level, true);
      const p = asset.pos.slice();
      const x = side * 0.032;
      const upperOnly = upperMargin(asset, side, level);
      const original = upperOnly(p)(x, -0.003);
      const before = shade(p)(x, -0.003);
      for (let i = 0; i < asset.src.length; i++) {
        const id = asset.src[i] - (side > 0 ? 2214 : 0);
        if ((id >= 1508 && id <= 1523) || [1553,1561,1563].includes(id)) p[3 * i + 1] += 0.003;
      }
      assert.equal(upperOnly(p)(x, -0.003), original);
      assert.ok(shade(p)(x, -0.003) < before * 0.7);
      assert.ok(shade(p)(x, 0.008) > 0.42);
    }
  }
});
