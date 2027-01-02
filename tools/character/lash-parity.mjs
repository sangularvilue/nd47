// Compare JS line centrelines to the actual Python hair-curve generator.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lashPaths, styleLashes } from '../../src/character/lashes.mjs';
const [dir, expected] = process.argv.slice(2);
const { frames, meshes } = JSON.parse(readFileSync(join(dir, 'scene.json')));
const head = meshes.find(part => part.name === 'head');
const groom = JSON.parse(readFileSync(new URL('../../assets/character/lash-guides.json', import.meta.url)));
const floats = path => new Float32Array(Uint8Array.from(readFileSync(path)).buffer);
const poses = floats(join(dir, 'face.bin')), reference = floats(expected);
const stride = head.sourceIds.length * 3, count = groom.radii.length * 3;
assert.equal(poses.length, stride * frames.length);
assert.equal(reference.length, count * frames.length);
const update = lashPaths(head.sourceIds, head.positions, styleLashes(groom, Number(process.argv[4] ?? 0)));
let max = 0;
for (let i = 0; i < frames.length; i++) {
  const points = update(poses.subarray(i * stride, (i + 1) * stride));
  for (let j = 0; j < count; j++)
    max = Math.max(max, Math.abs(reference[i * count + j] - points[j]));
}
assert.ok(max < 1e-7, 'Lash coordinate mismatch in metres ' + max);
console.log(JSON.stringify({ poses: frames.length, lashes: groom.yaw.length,
  positionsCompared: reference.length / 3, maxCoordinateErrorMetres: max }, null, 2));
