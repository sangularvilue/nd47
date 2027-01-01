import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { cheekRig, speechRig } from '../../src/character/cheeks.mjs';
import { readPack, tiers } from '../../src/character/recipe.mjs';

function face(tier) {
  const path = new URL('../../assets/character/face' + tier.face + '.bin.gz', import.meta.url);
  return readPack(Uint8Array.from(gunzipSync(readFileSync(path))).buffer);
}

test('cheek detail is opt-in and leaves the neutral pose intact', () => {
  const asset = face(tiers.film);
  assert.equal(cheekRig(asset), null);
  assert.equal(cheekRig(asset, 0), null);

  const pose = asset.pos.slice();
  cheekRig(asset, 100)(pose, { eyeBlink_L: 1, eyeBlink_R: 1, mouthClose: 1, autoSeal: 1 });
  assert.deepEqual(pose, asset.pos);
});

for (const tier of [tiers.film, tiers.studio, tiers.game]) {
  test('cheek lift and groove follow same-side smile at face LOD ' + tier.face, () => {
    const asset = face(tier);
    const pose = asset.pos.slice();
    const halfway = asset.pos.slice();
    const smile = { mouthSmile_L: 0.9, cheekRaiser_L: 0.7, cheekSquint_L: 0.6 };
    cheekRig(asset, 100)(pose, smile);
    cheekRig(asset, 50)(halfway, smile);

    let lift = 0;
    let groove = 0;
    const moved = new Set();
    const sourceDisplacements = new Map();
    for (let i = 0; i < asset.src.length; i++) {
      const k = i * 3;
      const dx = pose[k] - asset.pos[k];
      const dy = pose[k + 1] - asset.pos[k + 1];
      const dz = pose[k + 2] - asset.pos[k + 2];
      const length = Math.hypot(dx, dy, dz);
      assert.ok(length < 0.0023);
      const displacement = [dx, dy, dz];
      const previous = sourceDisplacements.get(asset.src[i]);
      if (previous) assert.deepEqual(displacement, previous);
      sourceDisplacements.set(asset.src[i], displacement);
      if (!length) continue;

      moved.add(i);
      assert.ok(asset.pos[k] > 0);
      lift = Math.max(lift, dy);
      groove = Math.min(groove, dz);
      for (let c = 0; c < 3; c++) {
        assert.ok(Math.abs(halfway[k + c] - asset.pos[k + c] - displacement[c] / 2) < 1e-8);
      }
    }
    assert.ok(lift > 0.0005);
    assert.ok(groove < -0.0001);

    let start = 0;
    for (const [group, count] of Object.entries(asset.groups)) {
      if (group !== 'skin') {
        assert.equal(asset.ix.subarray(start, start + count).some((i) => moved.has(i)), false, group);
      }
      start += count;
    }
    for (const lipContact of [6216, 6470, 5711, 5966]) {
      assert.equal(moved.has(asset.src.indexOf(lipContact)), false);
    }
  });
}

test('spread speech moves the cheek independently of smile and lip seal', () => {
  const asset = face(tiers.film);
  const posed = asset.pos.slice();
  cheekRig(asset, 100)(posed, { mouthStretch_R: 0.55, mouthDimple_R: 0.4, mouthUpperUp_R: 0.2, autoSeal: 0 });

  let lift = 0;
  for (let k = 0; k < posed.length; k += 3) {
    if (asset.pos[k] >= 0) assert.deepEqual(posed.subarray(k, k + 3), asset.pos.subarray(k, k + 3));
    lift = Math.max(lift, posed[k + 1] - asset.pos[k + 1]);
  }
  assert.ok(lift > 0.0001 && lift < 0.0006);
});

for (const tier of [tiers.film, tiers.studio, tiers.game]) {
  test('speech tension protects contact and follows articulation at LOD ' + tier.face, () => {
    const asset = face(tier);
    assert.equal(speechRig(asset), null);
    const move = speechRig(asset, 100);
    const pose = values => {
      const p = asset.pos.slice();
      move(p, values);
      return p;
    };
    const wide = { mouthStretch_L: 0.3, mouthDimple_L: 0.2 };
    assert.deepEqual(pose({}), asset.pos);
    assert.deepEqual(pose({ ...wide, autoSeal: 1, jawOpen: 0.2 }), asset.pos);
    const spread = pose(wide);
    const round = pose({ mouthPucker: 0.55, mouthFunnel: 0.3, jawOpen: 0.23 });
    const seen = new Map();
    let peak = 0;
    for (let i = 0; i < asset.src.length; i++) {
      const k = i * 3;
      const delta = round.slice(k, k + 3).map((v, c) => v - asset.pos[k + c]);
      if (seen.has(asset.src[i])) assert.deepEqual(delta, seen.get(asset.src[i]));
      seen.set(asset.src[i], delta);
      if (asset.pos[k] <= 0) assert.deepEqual(spread.slice(k,k+3), asset.pos.slice(k,k+3));
      if (asset.src[i] >= 11248 || Math.abs(asset.pos[k]) <= 0.014)
        assert.deepEqual(round.slice(k,k+3), asset.pos.slice(k,k+3));
      assert.ok(Math.hypot(...delta) < 0.003);
      if (spread[k] > asset.pos[k]) {
        assert.ok(round[k] < asset.pos[k]);
        peak = Math.max(peak, spread[k] - asset.pos[k]);
      }
    }
    assert.ok(peak > 0.001);
  });
}
