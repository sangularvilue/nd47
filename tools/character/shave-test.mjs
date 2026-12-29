import assert from 'node:assert/strict';
import test from 'node:test';
import { shave } from '../../src/character/shave.mjs';

for (const width of [512, 1536]) {
  test('stubble control respects lip, nose, alpha and chart edges at ' + width, () => {
    const data = new Uint8ClampedArray(width * Math.floor(width * 2 / 3) * 4).fill(148);
    const at = (x, y) => 4 * (Math.floor(y * width / 1536) * width + Math.floor(x * width / 1536));
    const protectedPixels = [at(512, 581), at(471, 450), at(1028, 540), at(366, 199)];
    const chin = at(440, 704);
    const jaw = at(872, 544);
    for (const i of [...protectedPixels, chin, jaw]) data.set([71, 61, 40, 249], i);
    const original = data.slice();
    shave(data, width, 17);
    assert.deepEqual(data, original);
    const mid = original.slice();
    shave(mid, width, 8);
    shave(data, width, 0);
    for (const i of [chin, jaw]) {
      assert.ok(data[i] > mid[i] && mid[i] > original[i]);
      assert.equal(data[i + 3], original[i + 3]);
    }
    for (const i of protectedPixels) assert.deepEqual(data.slice(i, i+4), original.slice(i, i+4));
  });
}
