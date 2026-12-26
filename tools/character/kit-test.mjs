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

test('hoodie offsets preserve the shoulder pivot, finger lengths and adjacent actor rows', async () => {
  const { fitSleeves } = await import('../../src/character/nd47-kit/sleeves.mjs');
  const names = ['spine_3', 'upperarm_l', 'hand_l', 'index_1_l', 'upperarm_r', 'hand_r', 'index_1_r'];
  const joints = [
    [0, 0, 0],
    [0.18, 1.4, 0],
    [0.25, 0.96, 0.08],
    [0.28, 0.9, 0.11],
    [-0.18, 1.4, 0],
    [-0.25, 0.96, 0.08],
    [-0.28, 0.9, 0.11],
  ];
  const R = { H: { bones: names, joints }, at: (key) => names.indexOf(key) };
  const bones = 12 * names.length;
  const state = new Float32Array(2 * bones);
  for (let i = bones; i < state.length; i += 12) {
    state[i] = state[i + 5] = state[i + 10] = 1;
    state[i + 3] = 0.07;
  }
  const original = state.slice();
  const at = (i) => {
    const p = joints[i];
    return [0, 1, 2].map((r) => {
      const k = bones + 12 * i + 4 * r;
      return state[k] * p[0] + state[k + 1] * p[1] + state[k + 2] * p[2] + state[k + 3];
    });
  };
  const dist = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
  const fit = fitSleeves({ R, state, bones });
  for (const t of [0, 8, 7.4, 3, 11]) {
    state.set(original);
    const initial = joints.map((_, i) => at(i));
    fit(t);
    assert.deepEqual(state.subarray(0, bones + 12), original.subarray(0, bones + 12));
    for (const arm of [1, 4]) {
      assert.ok(dist(at(arm), initial[arm]) < 1e-6);
      assert.ok(dist(at(arm + 1), initial[arm + 1]) > 0.01);
      for (const i of [arm, arm + 1])
        assert.ok(Math.abs(dist(at(i), at(i + 1)) - dist(initial[i], initial[i + 1])) < 1e-6);
    }
  }
});

test('collar skinning preserves the jaw and does not accumulate transforms on seek', async () => {
  const { bindCollar } = await import('../../src/character/nd47-kit/collar.mjs');
  const { Matrix4, BufferGeometry, Float32BufferAttribute } = await import('three');
  const geometry = new BufferGeometry();
  const raw = [0, -0.08, 0.01, 0.132, -0.2, -0.09, -0.13, -0.21, -0.09];
  const a = new Float32BufferAttribute(raw, 3);
  geometry.setAttribute('position', a);
  const sit = bindCollar(geometry, { H: { joints: [[0, 1.41, 0.034]], eye: [0, 1.65, 0.126] }, at: () => 0 });
  const neck = new Matrix4().makeTranslation(35, 1.41, 296);
  const head = new Matrix4().makeTranslation(35, 1.65, 296.114);
  sit(head, neck);
  const first = a.array.slice();
  assert.deepEqual(first.slice(0, 3), new Float32Array(raw.slice(0, 3)));
  assert.ok(a.getX(1) < 0.07 && a.getX(2) > -0.07);
  sit(head.clone().multiply(new Matrix4().makeRotationY(0.42)), neck);
  assert.notDeepEqual(a.array, first);
  sit(head, neck);
  assert.deepEqual(a.array, first);
});

test('distant hoodie restores only the front and back holes, preserving attributes and seams', async (t) => {
  const { repairPanels } = await import('../../src/character/nd47-kit/panels.mjs');
  const { loadRig, loadGarment } = await import('../../src/people2/kit.js');
  t.mock.method(globalThis, 'fetch', async (f) => {
    const path = new URL(f);
    assert.ok(path.href.startsWith(new URL('../../assets/', import.meta.url).href));
    return new Response(readFileSync(path));
  });
  const top = await loadGarment(await loadRig('man'), 'hoodie');
  const before = top.ix.map((attr) => attr.array.slice()),
    n = top.geo.attributes.position.count;
  const patches = repairPanels(top);
  assert.deepEqual(
    patches.sort((a, b) => a.triangles - b.triangles),
    [
      { panel: 'front', triangles: 2 },
      { panel: 'back', triangles: 6 },
    ],
  );
  for (let i = 0; i < 3; i++) assert.deepEqual(top.ix[i].array.slice(0, before[i].length), before[i]);
  const ix = top.ix[2].array;
  assert.equal(ix.length, before[2].length + 24);
  assert.equal(top.H.tris[2], ix.length / 3);
  const oriented = new Set();
  for (let i = 0; i < ix.length; i += 3)
    for (let j = 0; j < 3; j++) oriented.add(ix[i + j] * n + ix[i + ((j + 1) % 3)]);
  for (let i = before[2].length; i < ix.length; i += 3)
    for (let j = 0; j < 3; j++)
      assert.ok(oriented.has(ix[i + ((j + 1) % 3)] * n + ix[i + j]), 'new edges have opposite neighbours');
  assert.deepEqual(repairPanels(top), []);
});
