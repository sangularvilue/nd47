import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { cornerRig } from '../../src/character/corners.mjs';
import { faceRig } from '../../src/character/face.mjs';
import { cast, readPack, tiers, validate } from '../../src/character/recipe.mjs';

const file = new URL('../../assets/character/face0.bin.gz', import.meta.url);
const asset = readPack(Uint8Array.from(gunzipSync(readFileSync(file))).buffer);
const bind = cornerRig(asset);

test('lip corner correction leaves scan, rigid translations and opposite side alone', () => {
  const p = asset.pos.slice();
  bind(p, 100);
  assert.deepEqual(p, asset.pos);
  const moved = p.map((v, i) => v + [.001, -.004, .003][i % 3]);
  const corrected = moved.slice();
  bind(corrected, 100);
  assert.ok(corrected.every((v, i) => Math.abs(v - moved[i]) < 1e-8));
  const k = 3 * asset.src.indexOf(5700);
  p[k] += .0003;
  const before = p.slice();
  bind(p, 0);
  assert.deepEqual(p, before);
  bind(p, 100);
  assert.ok(p[k] < before[k] - .0001);
  for (let i = 0; i < asset.src.length; i++)
    if (asset.pos[i * 3] > 0) assert.equal(p[3 * i], before[3 * i]);
});

test('Film lip corner support is linear and independent of preceding poses', () => {
  const rig = faceRig(cast[0], { ...tiers.mobile, face: 0 }, { ...asset, eyes: [] }, null, null);
  const pose = (weight, smile) => {
    rig.animate({ mouthSmile_L: smile, mouthSmile_R: .23, jawOpen: .12, gazeX: 0, gazeY: 0 },
      0, null, 0, 0, 0, 0, 0, weight);
    return rig.mesh.geometry.attributes.position.array.slice();
  };
  const a = pose(0, .5), b = pose(100, .5);
  assert.ok(a.some((v, i) => Math.abs(b[i] - v) > .0001));
  const half = pose(50, .5);
  assert.ok(half.every((v, i) => Math.abs(v - (a[i] + b[i]) / 2) < 1e-8));
  pose(100, .1);
  assert.deepEqual(pose(100, .5), b);
  assert.deepEqual(pose(0, .5), a);
  assert.throws(() => validate({ ...cast[0], cornerSupport: 101 }));
  assert.throws(() => validate({ ...cast[0], cornerSupport: -1 }));
});
