import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Vector3 } from 'three';
import { readPack, cast, validate, tiers, styles } from '../../src/character/recipe.mjs';
import { makeRig } from '../../src/character/rig.mjs';
import { sample, checkPerformance } from '../../src/character/performance.mjs';

const load = (name) => readFileSync(new URL('../../assets/character/' + name, import.meta.url));
const pack = (name) => readPack(Uint8Array.from(gunzipSync(load(name + '.bin.gz'))).buffer);
const clip = JSON.parse(load('cart.json'));
test('canonical recipes, cut library and rejection of malformed edits', () => {
  assert.equal(Object.keys(styles).length, 30);
  for (const cut of Object.values(styles)) validate({ ...cast[1], ...cut });
  for (const r of cast) assert.deepEqual(validate(JSON.parse(JSON.stringify(r))), r);
  for (const edit of [
    { weight: Infinity },
    { rig: 'wrong' },
    { color: 'red' },
    { cut: 'unknown' },
    { version: 2 },
    { age: undefined },
    { extra: 0 },
  ]) {
    assert.throws(() => validate({ ...cast[0], ...edit }));
  }
});
test('voice, closure and authored channel import', () => {
  const keys = pack('face0').keys;
  checkPerformance(clip, keys);
  for (const [a, b, phone] of clip.phones) {
    if (/^[BMP]$/.test(phone)) {
      const values = sample(clip, (a + b) * 0.5);
      assert.ok(values.jawOpen < 0.08 && values.mouthClose > 0.04, phone + ' at ' + a);
    }
  }
  const tracks = {
    jawOpen: [
      [0, 0],
      [1, 0.8],
    ],
  };
  assert.equal(sample(checkPerformance({ ...clip, tracks }, keys), 0.5).jawOpen, 0.4);
  for (const tracks of [
    { unknown: [[0, 1]] },
    {
      jawOpen: [
        [1, 0],
        [0, 1],
      ],
    },
    { id45: [[1, 0.2]] },
    { gazeX: [[1, 2]] },
  ]) {
    assert.throws(() => checkPerformance({ ...clip, tracks }, keys));
  }
});
test('four tiers share phase, regenerated fits and contact targets', () => {
  for (const r of cast) {
    const phases = [];
    for (const { face, outfit } of Object.values(tiers)) {
      const f = pack('face' + face),
        body = pack('outfit' + outfit);
      for (const [asset, n] of [
        [f, f.src.length],
        [body, body.count],
      ]) {
        assert.ok(asset.ix.every((i) => i < n));
        assert.equal(
          Object.values(asset.groups).reduce((a, b) => a + b),
          asset.ix.length,
        );
      }
      const rig = makeRig(body, r),
        edited = makeRig(body, { ...r, hips: r.hips + 15 });
      assert.notDeepEqual(rig.drapes[0], edited.drapes[0]);
      for (const mode of ['Walk', 'Reach', 'Sit', 'Turn']) {
        const state = rig.pose(mode, 0.59, sample(clip, 0.59, false));
        assert.ok(state.positions.every(Number.isFinite));
        assert.ok(Math.abs(Math.min(...state.positions.filter((_, i) => i % 3 === 1)) - state.floor) < 1e-6);
        if (mode === 'Walk') phases.push(state.phase);
        if (mode === 'Reach') {
          const wrist = state.points[state.ids.hand_l].clone().multiplyScalar(state.height);
          const miss = wrist.distanceTo(new Vector3(0.245, 1.26, 0.455));
          assert.ok(miss < 0.02, r.name + ' wrist error ' + miss);
        }
      }
    }
    assert.equal(new Set(phases).size, 1);
  }
});

test('ball contact follows root travel during stance and source edits change all mesh levels', () => {
  for (const r of cast)
    for (const tier of Object.values(tiers)) {
      const b = pack('outfit' + tier.outfit),
        rig = makeRig(b, r);
      for (const [leg, phase] of [
        ['l', 0],
        ['r', 0.5],
      ]) {
        const z = [];
        for (const frame of [4, 5, 6, 7]) {
          const t = (phase * 4) / 3 + frame / 12;
          const s = rig.pose('Walk', t, {});
          z.push(s.points[s.ids['ball_' + leg]].z * s.height + s.speed * t);
        }
        assert.ok(Math.max(...z) - Math.min(...z) < 0.012, r.name + ' toe travel ' + z);
      }
    }
});

test('the lip solver respects authored keys and compensates identity differences', async () => {
  const { contactWeight } = await import('../../src/character/performance.mjs');
  const { lip } = pack('face0');
  for (const [i, r] of cast.entries()) {
    const id = ['id45', 'id113', 'id76'][i],
      strength = 0.01 * r.strength;
    for (const [a, b, k] of clip.phones) {
      if (!/^[BMP]$/.test(k)) continue;
      const v = sample(clip, Math.round((a + b) * 12) / 24);
      v.mouthClose = contactWeight(lip, id, strength, v);
      const gap =
        lip.rest + lip[id] * strength + Object.entries(v).reduce((n, [k, x]) => n + (lip[k] || 0) * x, 0);
      assert.ok(Math.abs(gap) < 0.0005, r.name + ' ' + k + ' ' + a + ' gap ' + gap);
    }
    const manual = sample({ ...clip, tracks: { mouthClose: [[0, 0.12]] } }, 3.22);
    assert.equal(contactWeight(lip, id, strength, manual), 0.12);
  }
});
test('timed reach holds a wrist target across heights, sides and LODs', () => {
  const motion = JSON.parse(load('reach.json')),
    keys = pack('face0').keys;
  checkPerformance(motion, keys);
  for (const targets of [
    { palm_l: [[0, 0, 1, 0]] },
    { hand_r: [] },
    { hand_l: [[0, 1]] },
    {
      hand_l: [
        [2, 0, 0, 0],
        [1, 0, 0, 0],
      ],
    },
  ]) {
    assert.throws(() => checkPerformance({ ...motion, targets }, keys));
  }
  for (const r of cast)
    for (const { outfit } of Object.values(tiers)) {
      const rig = makeRig(pack('outfit' + outfit), r);
      for (const time of [0.8, 1.1, 1.4]) {
        const face = sample(motion, time);
        for (const side of ['l', 'r']) {
          const target = side === 'l' ? face.targets.hand_l : [-0.16, 1.26, 0.36];
          const joint = 'hand_' + side;
          const state = rig.pose('Talk', time, { ...face, targets: { [joint]: target } });
          const error = state.points[state.ids[joint]]
            .clone()
            .multiplyScalar(state.height)
            .distanceTo(new Vector3(...target));
          assert.ok(error < 0.02, r.name + ' ' + joint + ' ' + error);
        }
      }
    }
});

test('baked crowd is repeatable, responds to edits and preserves placement phase', async (t) => {
  const { character } = await import('../../src/character/nd47.mjs');
  const { bakeCrowd, crowd } = await import('../../src/character/crowd.mjs');
  t.mock.method(globalThis, 'fetch', async (url) => new Response(readFileSync(url)));
  const actor = await character(cast[0], 'mobile');
  const a = bakeCrowd(actor);
  actor.seek(0.91, 'Turn', true);
  assert.deepEqual(bakeCrowd(actor), a);
  assert.ok(actor.refit({ ...cast[0], height: 190, hips: 56 }));
  const edited = bakeCrowd(actor);
  assert.notDeepEqual(edited, a);
  const fresh = await character({ ...cast[0], height: 190, hips: 56 }, 'mobile');
  assert.deepEqual(edited, bakeCrowd(fresh));
  const crowdActor = crowd(edited, [
    { x: 1, z: -3, phase: 0.25 },
    { x: -1, z: 2, phase: 0.75 },
  ]);
  crowdActor.seek(6.5);
  assert.equal(crowdActor.mesh.material.uniforms.seconds.value, 6.5);
  assert.deepEqual([...crowdActor.mesh.geometry.attributes.phase.array], [0.25, 0.75]);
  assert.throws(() => crowd(edited.slice(0, -1), []));
  crowdActor.dispose();
  fresh.dispose();
  actor.dispose();
});

test('the lower neck stays anchored to the torso as the skull turns', async (t) => {
  const { character } = await import('../../src/character/nd47.mjs');
  t.mock.method(globalThis, 'fetch', async (url) => new Response(readFileSync(url)));
  for (const r of cast) {
    const c = {
      ...clip,
      tracks: {
        neckYaw: [
          [0, -0.32],
          [1, 0.32],
        ],
        neckPitch: [[0, 0.02]],
        neckRoll: [[0, 0]],
      },
    };
    const actor = await character(r, 'mobile', c);
    const head = actor.actor.mesh;
    const snapshot = (t) => {
      actor.seek(t, 'Talk', true);
      const position = head.geometry.attributes.position;
      return Array.from({ length: position.count }, (_, i) =>
        new Vector3().fromBufferAttribute(position, i).applyMatrix4(head.matrixWorld),
      );
    };
    const left = snapshot(0),
      right = snapshot(1);
    const error = left.map((v, i) => v.distanceTo(right[i]));
    // Vertices at the bottom edge should stay put even through a 37 degree sweep.
    const min = Math.min(...left.map((p) => p.y));
    const base = error.filter((d, i) => left[i].y < min + 0.024);
    assert.ok(base.length >= 2);
    assert.ok(Math.max(...base) < 0.0001, r.name + ' lower neck ' + Math.max(...base));
    assert.ok(Math.max(...error) > 0.04);
    actor.dispose();
  }
});
