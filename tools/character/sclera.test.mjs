import test from 'node:test';
import assert from 'node:assert/strict';
import { scleraPixels } from '../../src/character/sclera.mjs';

test('the shared sclera atlas is opaque and deterministic for each eye', () => {
  const left = scleraPixels(-1, 128);
  assert.ok(left instanceof Uint8ClampedArray);
  assert.equal(left.length, 128 * 128 * 4);
  assert.deepEqual(left, scleraPixels(-1, 128));
  assert.notDeepEqual(left, scleraPixels(1, 128));
  assert.ok(left.every((value, i) => i % 4 !== 3 || value === 255));
  assert.equal(scleraPixels(1).length, 512 * 512 * 4);
});

test('the iris border has a narrow cool transition into a neutral sclera', () => {
  const size = 256;
  const pixels = scleraPixels(1, size);
  const at = (x, y) => {
    const col = Math.floor((15.23 + x) * size / 30.46);
    const row = Math.floor((15.23 - y) * size / 30.46);
    return [...pixels.slice((row * size + col) * 4, (row * size + col) * 4 + 3)];
  };
  assert.deepEqual(at(0, 0), [255, 255, 255]);
  const [r, g, b] = at(0, 6.1);
  assert.ok(r >= 225 && r < g && g < b && b < 255);
  assert.deepEqual(at(0, 7), [255, 255, 255]);
  const [red, green, blue] = at(-13, 0);
  assert.ok(red > blue && blue > green && green >= 220);
});
