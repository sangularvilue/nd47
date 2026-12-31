import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { readPack, stageOf, tiers, validate } from '../../src/character/recipe.mjs';
import { contours, sculptFace, withContour } from '../../src/character/contour.mjs';

const read = file => readFileSync(new URL('../../assets/character/' + file, import.meta.url));
const actors = JSON.parse(read('ages.json'));
test('face edits persist separately from the casting study', () => {
  assert.equal(Object.keys(contours).length, 10);
  for (const r of actors) {
    const edited = withContour(r);
    assert.deepEqual(validate(JSON.parse(JSON.stringify(edited))), edited);
    assert.equal(r.cheekVolume, 0);
    assert.notEqual(r.cheekVolume, edited.cheekVolume);
    assert.equal(validate({ ...edited, chinDepth: -15 }).chinDepth, -15);
  }
});

test('all four face packs retain the same displacement at shared vertices', () => {
  const packs = Object.values(tiers).map(({face}) =>
    readPack(Uint8Array.from(gunzipSync(read('face' + face + '.bin.gz'))).buffer));
  for (const r of actors.map(withContour)) {
    const reference = new Map();
    for (const a of packs) {
      const delta = new Float32Array(a.pos.length);
      sculptFace(a, delta, r, stageOf(r).youth);
      let overlap = 0, moved = 0;
      for (const [i, id] of a.src.entries()) {
        const k = i * 3;
        assert.equal(delta[k + 1], 0);
        const distance = Math.hypot(delta[k], delta[k + 2]);
        assert.ok(distance < 0.008);
        if (id >= 11248 || a.pos[k + 1] > -0.009) assert.equal(distance, 0);
        if (distance > 0.0001) moved++;
        if (a === packs[0]) reference.set(id, k);
        else if (reference.has(id) && distance > 0.0001) {
          const j = reference.get(id);
          if (a.pos[k] !== packs[0].pos[j] || a.pos[k + 1] !== packs[0].pos[j + 1] ||
              a.pos[k + 2] !== packs[0].pos[j + 2]) continue;
          assert.equal(delta[k], packs[0].delta[j]);
          assert.equal(delta[k + 2], packs[0].delta[j + 2]);
          overlap++;
        }
      }
      if (a === packs[0]) a.delta = delta;
      else assert.equal(overlap, moved);
      assert.ok(moved >= (a === packs[3] ? 1 : 100));
    }
  }
});
