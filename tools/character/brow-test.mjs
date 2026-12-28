import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { ageFace } from '../../src/character/aging.mjs';
import { readPack, tiers } from '../../src/character/recipe.mjs';

const actions = ['browDown', 'browInnerUp', 'browOuterUp'];

for (const tier of Object.values(tiers)) {
  test('mature brow folds track brow actions at face LOD ' + tier.face, () => {
    const path = new URL('../../assets/character/face' + tier.face + '.bin.gz', import.meta.url);
    const asset = readPack(Uint8Array.from(gunzipSync(readFileSync(path))).buffer);
    const neutral = asset.pos.slice();
    assert.equal(ageFace(asset, neutral, 0), null);
    const update = ageFace(asset, neutral, 1);
    function pose(controls) {
      const dynamic = neutral.slice();
      update(dynamic, controls);
      return dynamic;
    }
    assert.deepEqual(pose({}), neutral);
    function amplitude(positions, region) {
      let peak = 0;
      for (let k = 0; k < positions.length; k += 3) {
        if (region(asset.pos[k], asset.pos[k + 1])) {
          peak = Math.max(peak, Math.abs(positions[k + 2] - neutral[k + 2]));
        }
      }
      return peak;
    }

    const full = Object.fromEntries(actions.flatMap((action) => [
      [action + '_L', 1], [action + '_R', 1],
    ]));
    const positions = pose(full);
    const bySource = new Map();
    let duplicates = 0;
    for (let i = 0; i < asset.src.length; i++) {
      const k = i * 3;
      assert.equal(positions[k], neutral[k]);
      assert.equal(positions[k + 1], neutral[k + 1]);
      const delta = positions[k + 2] - neutral[k + 2];
      assert.ok(Math.abs(delta) < 0.002);
      if (asset.pos[k + 1] <= 0.010) assert.equal(delta, 0);
      if (bySource.has(asset.src[i])) {
        duplicates++;
        assert.equal(delta, bySource.get(asset.src[i]));
      }
      bySource.set(asset.src[i], delta);
    }
    // The distant mesh has only a handful of vertices across the upper face.
    if (tier === tiers.mobile) return;
    assert.ok(duplicates > 0);

    for (const action of actions) {
      for (const [side, sign] of [['L', 1], ['R', -1]]) {
        const control = action + '_' + side;
        const positions = pose({ [control]: 1 });
        const near = amplitude(positions, (x) => sign * x > 0.005);
        const far = amplitude(positions, (x) => sign * x < -0.005);
        assert.ok(near > 0.00002 && near > 2 * far, control + " " + near + " " + far);
      }
    }

    const frown = pose({ browDown_L: 1, browDown_R: 1 });
    const raiseInner = pose({ browInnerUp_L: 1, browInnerUp_R: 1 });
    const raiseOuter = pose({ browOuterUp_L: 1, browOuterUp_R: 1 });
    const glabella = (x, y) => Math.abs(x) < 0.016 && y < 0.03;
    const outerForehead = (x, y) => Math.abs(x) > 0.035 && y > 0.035;
    assert.ok(amplitude(frown, glabella) > 2 * amplitude(raiseInner, glabella));
    assert.ok(amplitude(raiseOuter, outerForehead) > 2 * amplitude(raiseInner, outerForehead));
    assert.ok(amplitude(raiseOuter, outerForehead) > 2 * amplitude(frown, outerForehead));
    assert.ok(amplitude(raiseInner, (x, y) => Math.abs(x) < 0.02 && y > 0.038) > 0.00002);

    for (const control of Object.keys(full)) {
      const below = pose({ [control]: 0.099 });
      const above = pose({ [control]: 0.101 });
      let step = 0;
      for (let k = 2; k < neutral.length; k += 3) {
        step = Math.max(step, Math.abs(above[k] - below[k]));
      }
      assert.ok(step > 0 && step < 0.000025, control);
    }
  });
}
