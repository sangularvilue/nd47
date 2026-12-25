import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { faceSample } from '../../src/character/nd47-kit/index.mjs';
import { talkPose, applyPlants } from '../../src/character/nd47-kit/shot.mjs';
import { sample } from '../../src/character/performance.mjs';

test('split expression channels and captured closure survive light-head conversion', () => {
  const v = faceSample({
    eyeBlink_L: 1,
    eyeBlink_R: 0.2,
    tongueLift: 0.5,
    autoSeal: 0,
    mouthClose: 0.7,
    gazeX: -0.31,
  });
  assert.equal(v.c.eyeBlinkLeft, 1);
  assert.equal(v.c.eyeBlinkRight, 0.2);
  assert.equal(v.c.tongueUp, 0.5);
  assert.equal(v.shut, 0.7);
  assert.equal(v.c.eyeLookInLeft, 0.5);
  assert.equal(v.c.eyeLookOutRight, 0.5);
  assert.equal(v.c.eyeLookUpLeft, 0);
  assert.ok(!('gazeX' in v.c));
});
test('the whole licensed delivery maps to finite rig controls and preserves the M seal', () => {
  const clip = JSON.parse(readFileSync(new URL('../../assets/character/cart.json', import.meta.url)));
  for (let i = 0; i < clip.duration * 24; i++) {
    const { c, shut, teeth } = faceSample(sample(clip, i / 24));
    for (const a of [...Object.values(c), shut, teeth]) assert.ok(a >= 0 && a <= 1);
    if (i === 111) assert.ok(shut > 0.9);
  }
});
test('shot seeks do not accumulate displacement or change phase at handoffs', () => {
  const rig = { move: { start: { n: 3, fps: 2, go: [0, 0.4, 1.2] }, pal: { speed: 1.1 } } };
  for (const t of [1.8, 6, 7]) {
    const a = talkPose(rig, 1, t - 1e-6),
      b = talkPose(rig, 1, t);
    assert.equal(a.body, b.from);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 0.00001);
    assert.equal(b.fade, 0);
  }
  const a = talkPose(rig, 1, 8);
  talkPose(rig, 0.8, 4);
  assert.deepEqual(talkPose(rig, 1, 8), a);
  const b = talkPose(rig, 0.8, 8);
  assert.equal(a.t, b.t);
  assert.ok(Math.abs(Math.hypot(a.x - 35, a.y + 296.5) - 2.3) < 1e-9);
  assert.ok(Math.abs(Math.hypot(b.x - 35, b.y + 296.5) - 1.84) < 1e-9);
});
test('subframe plant offsets affect only this actor’s foot and ball translations', () => {
  const bones = ['foot_l', 'ball_l', 'foot_r', 'ball_r'];
  const state = new Float64Array(120);
  const view = { R: { at: (key) => bones.indexOf(key) }, state, bones: 60 };
  const track = {
    rate: 30,
    keys: [
      [10, 0, 0, 0, -20, 0],
      [30, 0, 0, 0, -40, 0],
    ],
  };
  applyPlants(view, track, 1 / 60);
  assert.deepEqual(
    [...state.entries()].filter(([, v]) => v),
    [
      [63, 0.002],
      [75, 0.002],
      [91, -0.003],
      [103, -0.003],
    ],
  );
  const before = state.slice();
  applyPlants(view, track, 20);
  assert.deepEqual(state, before);
});
