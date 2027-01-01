import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { throatProfile } from '../../src/character/throat.mjs';

const recipe = { muscle: 36, fat: 18 };
const sculpt = throatProfile(recipe, 0);

test('neck relief stops before the crew, jaw and nape', () => {
  for (const [z, gap, depth] of [[0.065,0.008,0.16], [0.08,0.02,0.13], [-0.035,0.03,0.16]]) {
    const before = new Vector3(0.023,0.02,z), p = before.clone();
    sculpt(p, gap, depth, 0.12, 0.08, 0.27);
    assert.deepEqual(p, before);
  }
});

test('throat shifts with the jaw, and muscle relief mirrors across opposite turns', () => {
  function pose(x, yaw, jaw, apply = sculpt) {
    const p = new Vector3(x, 0.021, 0.063);
    apply(p, 0.025, 0.164, yaw, 0.2 * yaw, jaw);
    assert.equal(p.y, 0.021);
    return p;
  }
  assert.ok(pose(0, 0, 0).z > pose(0, 0, 0.7).z);
  const right = pose(0.032, 0.12, 0);
  const left = pose(-0.032, -0.12, 0);
  assert.ok(Math.abs(right.z - left.z) < 1e-10 && Math.abs(right.x + left.x) < 1e-10);
  assert.ok(Math.abs(right.z - pose(0.032, -0.12, 0).z) > 0.0001);
  assert.equal(pose(0, 0, 0, throatProfile(recipe, 1)).z, 0.063);
  for (const x of [-0.06,-0.04,-0.02,0,0.02,0.04,0.06]) {
    const rest = new Vector3(x, 0.021, 0.063);
    assert.ok(rest.distanceTo(pose(x, 0.32, 0.45)) < 0.006);
  }
});
