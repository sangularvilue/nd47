import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { tintMouth } from '../../src/character/enamel.mjs';
import { readPack, tiers } from '../../src/character/recipe.mjs';

for (const { face } of Object.values(tiers)) {
  test('mouth tint respects material boundaries at face LOD ' + face, () => {
    const url = new URL('../../assets/character/face' + face + '.bin.gz', import.meta.url);
    const buffer = Uint8Array.from(gunzipSync(readFileSync(url)));
    const asset = readPack(buffer.buffer);
    const original = buffer.slice();
    const colors = Float32Array.from(asset.pos, (_, k) => 0.73 + (k % 9) * 0.023);
    const before = colors.slice();
    let offset = 0;
    const regions = Object.fromEntries(Object.entries(asset.groups).map(([name, count]) => {
      const start = offset;
      offset += count;
      return [name, new Set(asset.ix.subarray(start, offset))];
    }));
    tintMouth(asset, colors);
    assert.ok(Buffer.from(buffer.buffer).equals(Buffer.from(original.buffer)));

    const protectedVertices = new Set(Object.entries(regions)
      .filter(([name]) => !['cavity', 'tongue', 'teeth'].includes(name))
      .flatMap(([, vertices]) => [...vertices]));
    const shaded = new Set();
    for (const name of ['cavity', 'tongue', 'teeth']) {
      if (!regions[name]?.size) continue;
      const front = [], back = [];
      const bySource = new Map();
      for (const i of regions[name]) {
        const k = i * 3;
        if (protectedVertices.has(i) || asset.pos[k + 1] > -0.025) continue;
        shaded.add(i);
        const rgb = [...colors.subarray(k, k + 3)];
        assert.ok(rgb.every((v) => v > 0 && v < 1), name);
        assert.notDeepEqual(rgb, [...before.subarray(k, k + 3)]);
        if (asset.pos[k + 2] > 0.016) front.push(rgb[0]);
        if (asset.pos[k + 2] < -0.016) back.push(rgb[0]);
        const source = asset.src[i];
        if (bySource.has(source)) assert.deepEqual(rgb, bySource.get(source));
        bySource.set(source, rgb);
      }
      assert.ok(front.length && back.length, name);
      const mean = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;
      assert.ok(mean(front) > 1.4 * mean(back), name);
      if (name === 'teeth') assert.ok(Math.max(...front) - Math.min(...front) > 0.1);
      if (name === 'tongue') assert.ok(Math.max(...front) < 0.57);
    }
    for (let k = 0; k < colors.length; k++) {
      if (!shaded.has(Math.floor(k / 3))) assert.equal(colors[k], before[k]);
    }

    const first = colors.slice();
    tintMouth(asset, colors);
    assert.deepEqual(colors, first);
  });
}
