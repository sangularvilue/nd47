import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { faceRig } from '../../src/character/face.mjs';
import { cast, readPack, tiers, validate } from '../../src/character/recipe.mjs';
import { smileResponse } from '../../src/character/restraint.mjs';

const sample = Object.freeze({
  mouthSmile_L: .45, mouthSmile_R: .4, mouthUpperUp_L: .4,
  eyeBlink_L: 1, eyeSquint_L: .2, jawOpen: .1, gazeX: 0, gazeY: 0,
});

test('independent smile response preserves blinks, speech seals and unrelated actions', () => {
  assert.equal(smileResponse(sample), sample);
  const sealed = { ...sample, autoSeal: 1 };
  assert.equal(smileResponse(sealed, 100, -100), sealed);
  const vowel = { mouthUpperUp_R: .4, cheekRaiser_L: .6 };
  assert.deepEqual(smileResponse(vowel, 100, 100), vowel);
  const acted = smileResponse(sample, 100, 100);
  assert.equal(acted.eyeSquint_L, sample.eyeSquint_L);
  assert.equal(acted.jawOpen, sample.jawOpen);
  assert.ok(acted.mouthUpperUp_L > .2);
  assert.ok(acted.mouthSmile_L > acted.mouthSmile_R);
  assert.ok(acted.mouthSmile_R > 0);
});

test('old recipes load and actor offsets enforce their own ranges', () => {
  const { restraint, smileBias, ...legacy } = cast[0];
  assert.equal(validate(legacy).restraint, 0);
  assert.equal(validate(legacy).smileBias, 0);
  for (const patch of [{ restraint: -1 }, { restraint: 101 }, { smileBias: -101 }, { smileBias: 101 }])
    assert.throws(() => validate({ ...legacy, ...patch }));
});

for (const [name, {face}] of Object.entries(tiers)) test('smile replay and reset at ' + name, () => {
  const file = new URL('../../assets/character/face' + face + '.bin.gz', import.meta.url);
  const asset = readPack(Uint8Array.from(gunzipSync(readFileSync(file))).buffer);
  const actor = faceRig(validate(cast[0]), { ...tiers.mobile, face }, { ...asset, eyes: [] }, null, null);
  function pose(amount) {
    actor.animate(sample, 0, null, 0, 0, 0, amount, 0);
    return actor.mesh.geometry.attributes.position.array.slice();
  }
  const base = pose(0);
  const edited = pose(100);
  assert.ok(edited.every(Number.isFinite));
  if (name === "mobile") {
    assert.ok(asset.keys.every(k => k.startsWith("id")));
    assert.deepEqual(edited, base);
  } else assert.ok(edited.some((v, i) => Math.abs(v - base[i]) > .0004));
  assert.deepEqual(pose(0), base);
  assert.deepEqual(pose(100), edited);
});
