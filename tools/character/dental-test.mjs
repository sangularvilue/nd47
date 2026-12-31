import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { tintMouth } from '../../src/character/enamel.mjs';
import { readPack, tiers } from '../../src/character/recipe.mjs';

for (const { face } of [tiers.film, tiers.studio]) {
  test('dental shade warms and darkens front enamel at face LOD ' + face, () => {
    const url = new URL('../../assets/character/face' + face + '.bin.gz', import.meta.url);
    const asset = readPack(Uint8Array.from(gunzipSync(readFileSync(url))).buffer);
    function colorsAt(...shade) {
      const colors = Float32Array.from(asset.pos, (_, k) => 0.73 + (k % 9) * 0.023);
      tintMouth(asset, colors, ...shade);
      return colors;
    }
    const original = colorsAt();
    assert.deepEqual(colorsAt(0), original);
    const middle = colorsAt(50);
    const full = colorsAt(100);

    const teeth = new Set();
    let start = 0;
    for (const [group, count] of Object.entries(asset.groups)) {
      if (group === 'teeth') {
        for (const i of asset.ix.subarray(start, start + count)) teeth.add(i);
      }
      start += count;
    }
    assert.ok(teeth.size > 0, 'expected teeth');
    const central = [], canine = [];
    const luminance = (colors, k) =>
      0.2126 * colors[k] + 0.7152 * colors[k + 1] + 0.0722 * colors[k + 2];

    for (let i = 0; i < asset.src.length; i++) {
      const k = i * 3;
      for (let channel = k; channel < k + 3; channel++) {
        if (!teeth.has(i)) {
          assert.equal(full[channel], original[channel]);
          assert.equal(middle[channel], original[channel]);
        } else {
          assert.ok(Math.abs(middle[channel] - (original[channel] + full[channel]) / 2) < 1e-7);
        }
      }
      if (!teeth.has(i)) continue;
      const x = Math.abs(asset.pos[k]);
      const z = asset.pos[k + 2];
      if (z < 0.016) continue;
      const loss = 1 - luminance(full, k) / luminance(original, k);
      const warmth = full[k + 2] / full[k] - original[k + 2] / original[k];
      if (x < 0.005) central.push({ loss, warmth });
      if (x > 0.013 && x < 0.020) canine.push({ loss, warmth });
    }

    const means = [central, canine].map((patch) => {
      assert.ok(patch.length > 0, 'expected vertices in both front enamel patches');
      const loss = patch.reduce((sum, entry) => sum + entry.loss, 0) / patch.length;
      const warmth = patch.reduce((sum, entry) => sum + entry.warmth, 0) / patch.length;
      assert.ok(loss > 0 && loss < 0.35, 'expected modest luminance attenuation');
      assert.ok(warmth < 0, 'expected less blue relative to red');
      return loss;
    });
    assert.ok(means[1] > means[0], 'canine enamel should attenuate more than central enamel');
  });
}

for (const { face } of [tiers.film, tiers.studio]) {
  test('rounding stays on the upper incisor edges and respects UV splits at LOD ' + face, () => {
    const url = new URL('../../assets/character/face' + face + '.bin.gz', import.meta.url);
    const asset = readPack(Uint8Array.from(gunzipSync(readFileSync(url))).buffer);
    const edges = [];
    const colors = new Float32Array(asset.pos.length);
    tintMouth(asset, colors, 0, edges);
    assert.ok(edges.length > 0);
    const cut = new Map(edges);
    const sources = new Map();
    for (let i = 0; i < asset.src.length; i++) {
      const value = cut.get(3 * i + 1) || 0;
      const id = asset.src[i];
      if (sources.has(id)) assert.equal(value, sources.get(id));
      sources.set(id, value);
      if (!value) continue;
      assert.ok(value > 0 && value < 0.00126);
      assert.ok(Math.abs(asset.pos[3 * i]) < 0.019);
      assert.ok(asset.pos[3 * i + 2] > 0.010);
      assert.ok(id !== 18074 && id !== 18150);
    }
    const tinted = [];
    tintMouth(asset, colors, 100, tinted);
    assert.deepEqual(tinted, edges);
  });
}

test('retained teeth inherit identical Film colour and edge offsets in Studio', () => {
  const pairs = [0, 1].map(face => {
    const url = new URL('../../assets/character/face' + face + '.bin.gz', import.meta.url);
    const asset = readPack(Uint8Array.from(gunzipSync(readFileSync(url))).buffer);
    let start = 0;
    for (const [name, count] of Object.entries(asset.groups)) {
      if (name === 'teeth') break;
      start += count;
    }
    const indices = asset.ix.subarray(start, start + asset.groups.teeth);
    return amount => {
      const colors = new Float32Array(asset.pos.length), edges = [];
      tintMouth(asset, colors, amount, edges);
      const cuts = new Map(edges);
      const values = new Map();
      for (const i of indices)
        values.set(asset.src[i], [...colors.subarray(3 * i, 3 * i + 3), cuts.get(3 * i + 1) || 0]);
      return values;
    };
  });
  for (const shade of [0, 50, 100]) {
    const [film, studio] = pairs.map(measure => measure(shade));
    assert.equal(studio.size, 451);
    for (const [id, result] of studio) assert.deepEqual(result, film.get(id), 'source ' + id);
  }
});
