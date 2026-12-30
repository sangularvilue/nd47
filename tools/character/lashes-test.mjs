import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { readPack } from '../../src/character/recipe.mjs';
import { lashPaths } from '../../src/character/lashes.mjs';
const asset = name => readFileSync(new URL('../../assets/character/' + name, import.meta.url));
const groom = JSON.parse(asset('lash-guides.json'));
const face = readPack(Uint8Array.from(gunzipSync(asset('face0.bin.gz'))).buffer);
test('the lash bindings follow translated strips and keep tapered shafts', () => {
  const update = lashPaths(face.src, face.pos, groom);
  const base = update(face.pos).slice();
  assert.equal(base.length, 336 * 6 * 3);
  const lifted = face.pos.map((v, i) => v + (i % 3 === 1 ? 0.002 : 0));
  const after = update(lifted);
  for (let i = 0; i < base.length; i++)
    assert.ok(Math.abs(after[i] - base[i] - (i % 3 === 1 ? 0.002 : 0)) < 1e-7);
  for (let i = 0; i < groom.radii.length; i++)
    if (i % 6) assert.ok(groom.radii[i] > 0 && groom.radii[i] < groom.radii[i - 1]);
  assert.deepEqual(update(face.pos), base);
});
test('missing or collapsed lash guides cannot silently generate bad lines', () => {
  assert.throws(() => lashPaths([], [], groom), /Missing/);
  assert.throws(() => lashPaths(face.src, face.pos, groom)(new Float32Array(face.pos.length)), /Collapsed/);
});
