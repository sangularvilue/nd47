import assert from 'node:assert/strict';
import test from 'node:test';
import { shave, beardCast, stubbleLayers } from '../../src/character/shave.mjs';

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

test('beard colour correction is confined to the chin, jaw and upper lip', () => {
  for (const [u, y] of [[0, 581], [80, 431], [210, 305], [440, 541], [10, 893]])
    assert.equal(beardCast(u, y, 0), 0);
  assert.equal(beardCast(290, 540, 0), 1);
  assert.equal(beardCast(0, 720, 0), 1);
  assert.equal(beardCast(0, 489, 0), 0.48);
  assert.equal(beardCast(0, 489, 0.2), 0);
});

test('stubble layers blend continuously from pigmented to silver', () => {
  assert.equal(stubbleLayers(0, 0).lift, stubbleLayers(0, 100).lift);
  assert.equal(stubbleLayers(100, 0).lift, 0);
  assert.ok(stubbleLayers(100, 0).detail > stubbleLayers(0, 0).detail);
  assert.ok(stubbleLayers(100, 0).chroma < stubbleLayers(0, 0).chroma);
  for (const beard of [8, 17, 50, 100]) {
    let previous = stubbleLayers(beard, 0);
    for (let gray = 1; gray <= 100; gray++) {
      const current = stubbleLayers(beard, gray);
      assert.ok(current.lift > previous.lift && current.lift - previous.lift < 0.01);
      assert.ok(current.detail < previous.detail && previous.detail - current.detail < 0.01);
      assert.equal(current.chroma, previous.chroma);
      previous = current;
    }
  }
});

for (const width of [512, 1536]) {
  test('silver lifts embedded stubble without touching protected atlas regions at ' + width, () => {
    const data = new Uint8ClampedArray(width * Math.floor(width * 2 / 3) * 4).fill(148);
    const at = (x, y) => 4 * (Math.floor(y * width / 1536) * width + Math.floor(x * width / 1536));
    const stubble = [at(440, 704), at(872, 544)];
    const protectedPixels = [at(512, 581), at(471, 450), at(1028, 540), at(366, 199)];
    for (const i of [...stubble, ...protectedPixels]) data.set([71, 61, 40, 249], i);

    const dark = data.slice();
    shave(dark, width, 65, 0);
    assert.deepEqual(dark, data);
    const middle = data.slice();
    shave(middle, width, 65, 50);
    const silver = data.slice();
    shave(silver, width, 65, 100);

    for (const i of stubble) {
      for (let c = i; c < i + 3; c++) {
        assert.ok(dark[c] < middle[c] && middle[c] < silver[c] && silver[c] < 148);
        assert.ok(Math.abs(middle[c] - (dark[c] + silver[c]) / 2) <= 1);
      }
      assert.equal(silver[i + 3], data[i + 3]);
      assert.equal(middle[i + 3], data[i + 3]);
    }
    for (const i of protectedPixels) {
      assert.deepEqual(middle.subarray(i, i + 4), data.subarray(i, i + 4));
      assert.deepEqual(silver.subarray(i, i + 4), data.subarray(i, i + 4));
    }
  });
}
