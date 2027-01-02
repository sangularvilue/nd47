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
  assert.equal(Object.keys(styles).length, 33);
  assert.equal(styles['Layered waves'].frontLayers, 100);
  assert.equal(styles['Beach waves'].frontLayers, 0);
  for (const cut of Object.values(styles)) validate({ ...cast[1], ...cut });
  for (const r of cast) assert.deepEqual(validate(JSON.parse(JSON.stringify(r))), r);
  for (const edit of [
    { weight: Infinity },
    { rig: 'wrong' },
    { color: 'red' },
    { cut: 'unknown' },
    { wisps: -1 },
    { wisps: 101 },
    { separation: -1 },
    { cheekDetail: 101 },
    { speechTension: 101 },
    { version: 2 },
    { age: undefined },
    { extra: 0 },
  ]) {
    assert.throws(() => validate({ ...cast[0], ...edit }));
  }
});
test('loose part redirects the same fixed follicles in film and on the web', async () => {
  const { groom } = await import('../../src/character/groom.mjs');
  const { fringe } = await import('../../src/character/fringe.mjs');
  const recipe = validate({ ...cast[0], ...styles['Loose side part'] });
  const { wisps, ...legacy } = recipe;
  assert.equal(wisps, 100);
  assert.equal(validate(legacy).wisps, 0);
  assert.equal(styles['Side part'].wisps, 0);
  const face = pack('face0');
  const cut = (r, tier) => groom(r, tier, null, face.pos, face.src);
  const initial = cut(cast[0], tiers.film);
  const final = cut(recipe, tiers.film);
  const guides = structuredClone(initial.guides);
  const changed = fringe(guides, recipe);
  assert.ok(changed.size >= 20 && changed.size <= 35);
  assert.deepEqual(final.guides, guides);
  const halfway = structuredClone(initial.guides);
  assert.deepEqual(fringe(halfway, { ...cast[0], wisps: 50 }), changed);
  for (const i of changed) {
    for (let k = 0; k < guides[i].length; k++) {
      assert.equal(halfway[i][k], 0.5 * (initial.guides[i][k] + guides[i][k]));
    }
    assert.deepEqual(guides[i].slice(0, 3), initial.guides[i].slice(0, 3));
    assert.notDeepEqual(guides[i].slice(-3), initial.guides[i].slice(-3));
    assert.ok(guides[i].every(Number.isFinite));
  }
  for (const tier of [tiers.studio, tiers.game, tiers.mobile]) {
    const before = cut(validate(legacy), tier).mesh.geometry;
    assert.deepEqual(before.attributes.position.array, cut(cast[0], tier).mesh.geometry.attributes.position.array);
    const after = cut(recipe, tier).mesh.geometry;
    assert.deepEqual(before.index.array, after.index.array);
    const a = before.attributes.position.array;
    const b = after.attributes.position.array;
    assert.ok(b.every(Number.isFinite));
    assert.equal(b.some((v, i) => v !== a[i]), tier.hairs > 0);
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

test('delivery cues follow the voice clock and yield to imported channels', () => {
  const keys = pack('face0').keys;
  const { delivery } = clip;
  checkPerformance(clip, keys);
  const frame = sample(clip, 2.63);
  assert.ok(frame.eyeBlink_L > 0.25 && frame.eyeBlink_L < 0.6);
  assert.ok(Math.abs(frame.neckYaw + 0.065) < 1e-6);
  assert.ok(Math.abs(frame.gazeX + frame.neckYaw + frame.torsoYaw + 0.088) < 1e-6);
  assert.ok(Math.abs(sample(clip, clip.duration + 2.63).gazeY - frame.gazeY) < 1e-6);
  assert.equal(sample(clip, 2.63, false).neckYaw, 0);
  for (const at of delivery.blinks) {
    assert.ok(sample(clip, at).eyeBlink_L > 0.99);
    assert.ok(sample(clip, at + 0.012).eyeBlink_R > 0.98);
    const unblinking = { ...clip, delivery: { ...delivery, blinks: [] } };
    for (const side of ['eyeBlink_R', 'eyeBlink_L']) {
      const recovered = sample(clip, at + 0.19)[side];
      assert.equal(recovered, sample(unblinking, at + 0.19)[side]);
      assert.ok(recovered < 0.17);
    }
  }
  const keyed = { ...clip, tracks: { eyeBlink_L: [[0, 0.17]], neckYaw: [[0, 0.21]] } };
  assert.equal(sample(keyed, delivery.blinks[0]).eyeBlink_L, 0.17);
  assert.equal(sample(keyed, 2.63).neckYaw, 0.21);
  for (const edit of [
    { energy: delivery.energy.slice(1) },
    { energy: delivery.energy.with(0, 1.2) },
    { beats: delivery.beats.slice(1) },
    { beats: delivery.beats.slice(0, -1) },
    { blinks: [1, 0.2] },
    { blinks: [clip.duration + 1] },
  ])
    assert.throws(() => checkPerformance({ ...clip, delivery: { ...delivery, ...edit } }, keys), /delivery/);
});

test('the film and studio tear lines move with a blink', () => {
  for (const level of [0, 1]) {
    const asset = pack('face' + level);
    const count = asset.groups.meniscus;
    assert.ok(count > 0);
    const ids = new Set(asset.ix.slice(-count));
    const moved = new Set();
    for (const side of ['L', 'R']) {
      const key = 'eyeBlink_' + side;
      const vertices = asset[key + '$'];
      const displacement = asset[key];
      vertices.forEach((v, i) => {
        if (ids.has(v) && Math.abs(displacement[3 * i + 1]) > 20) moved.add(v);
      });
    }
    assert.ok(moved.size > 10, 'moving meniscus points ' + moved.size);
  }
});

test('full-resolution lid correction follows the selected side and leaves open eyes untouched', async () => {
  const { lidContact } = await import('../../src/character/lids.mjs');
  const face = pack('face0');
  const fit = lidContact(face);
  for (const key of ['eyeBlink_L', 'eyeBlink_R']) {
    const xyz = face.pos.slice();
    fit(xyz, { [key]: 0.2 });
    assert.deepEqual(xyz, face.pos);
    face[key + '$'].forEach((idx, i) => {
      for (let k = 0; k < 3; k++) xyz[idx * 3 + k] += face[key][3 * i + k] * 0.00001;
    });
    const original = xyz.slice();
    fit(xyz, { [key]: 1 });
    const sign = key === 'eyeBlink_L' ? 1 : -1;
    let largest = 0;
    for (let j = 0; j < xyz.length; j += 3) {
      assert.equal(xyz[j], original[j]);
      const dy = original[j + 1] - xyz[j + 1];
      if (xyz[j] * sign < 0) assert.equal(dy, 0);
      assert.ok(dy >= 0 && dy < 0.00211);
      largest = Math.max(largest, dy);
    }
    assert.ok(largest > 0.0002);
  }
});

test('tongue lift spares gums, palate and teeth and keeps UV seams together', async () => {
  const { tongueRig } = await import('../../src/character/face.mjs');
  for (const level of [0, 1, 2, 3]) {
    const face = pack('face' + level);
    const move = tongueRig(face.src, face.pos);
    const raised = face.pos.slice();
    move(raised, 0);
    assert.deepEqual(raised, face.pos);
    move(raised, 1);
    const unique = new Map();
    let peak = 0;
    face.src.forEach((id, i) => {
      const k = 3 * i;
      const dy = raised[k + 1] - face.pos[k + 1];
      assert.equal(raised[k], face.pos[k]);
      assert.equal(raised[k + 2], face.pos[k + 2]);
      if (id < 16611 || id > 17038) assert.equal(dy, 0, 'unexpected movement at ' + id);
      if (unique.has(id)) assert.equal(dy, unique.get(id));
      unique.set(id, dy);
      assert.ok(dy >= 0 && dy < 0.006001);
      peak = Math.max(peak, dy);
    });
    if (level < 2) assert.ok(peak > 0.005, 'missing tongue tip at level ' + level);
    else assert.equal(peak, 0);
  }
});

test('delivery moves the cheeks during a spread vowel and follows keyed overrides', () => {
  const utter = (phone, tracks = {}) => sample({ ...clip, phones: [[0.9, 1.1, phone]], tracks }, 1);
  const rounded = utter('UW');
  const spread = utter('IY');
  for (const side of ['L', 'R']) {
    for (const name of ['cheekSquint_', 'mouthDimple_', 'mouthSmile_']) {
      const key = name + side;
      assert.ok(spread[key] > rounded[key]);
      assert.equal(utter('IY', { [key]: [[0, 0]] })[key], 0);
    }
  }
  assert.equal(utter('M').mouthDimple_L, 0);
});

test('neck offsets migrate v1 recipes and refit at every tier', () => {
  const { neckLength, neckWidth, ...old } = cast[0];
  const migrated = validate(old);
  assert.equal(migrated.neckLength, 0);
  assert.equal(migrated.neckWidth, 0);
  assert.throws(() => validate({ ...old, neckLength: 16 }));
  assert.throws(() => validate({ ...old, neckWidth: 101 }));
  for (const recipe of cast) {
    for (const tier of Object.values(tiers)) {
      const body = pack('outfit' + tier.outfit);
      const a = makeRig(body, { ...recipe, neckLength: 0, neckWidth: 0 });
      const b = makeRig(body, { ...recipe, neckLength: -14, neckWidth: 50 });
      const look = sample(clip, 1, false);
      const oldPose = a.pose('Stand', 1, look);
      const pose = b.pose('Stand', 1, look);
      assert.ok(Math.abs(pose.eye.distanceTo(oldPose.eye) - 0.014) < 1e-6);
      assert.ok(pose.collar.origin.distanceTo(oldPose.collar.origin) < 1e-6);
      assert.ok(pose.collar.bulk > oldPose.collar.bulk);
      assert.notDeepEqual(b.drapes[0], a.drapes[0]);
      assert.equal(pose.floor, oldPose.floor);
    }
  }
});

test('the chest track moves the collar while preserving fixed feet and keyed gaze', () => {
  const keys = pack('face0').keys;
  for (const value of [-0.01, 1.01]) {
    assert.throws(() => checkPerformance({ ...clip, tracks: { chestLift: [[0, value]] } }, keys));
  }
  const tracks = { ...clip.tracks, gazeX: [[0, 0.2]] };
  const pose = sample({ ...clip, tracks }, 2.63);
  assert.equal(pose.gazeX, 0.2);
  assert.ok(pose.chestLift > 0.45 && pose.chestLift < 0.96);
  for (const recipe of cast) {
    const rig = makeRig(pack('outfit0'), recipe);
    const a = rig.pose('Talk', 3, { ...pose, chestLift: 0 });
    const feet = ['foot_l', 'foot_r'].map((k) => a.points[a.ids[k]].clone());
    const b = rig.pose('Talk', 3, { ...pose, chestLift: 1 });
    assert.ok(Math.abs(b.collar.origin.distanceTo(a.collar.origin) - 0.005) < 1e-6);
    assert.ok(b.eye.clone().sub(a.eye).distanceTo(b.collar.origin.clone().sub(a.collar.origin)) < 1e-6);
    for (const [i, k] of ['foot_l', 'foot_r'].entries()) assert.deepEqual(feet[i], b.points[b.ids[k]]);
  }
});

test('groom tips react to motion, preserve roots, settle and replay after a seek', async (t) => {
  const { tipOffset } = await import('../../src/character/groom.mjs');
  const { character } = await import('../../src/character/nd47.mjs');
  t.mock.method(globalThis, 'fetch', async (url) => new Response(readFileSync(url)));
  const still = { version: 1, rig: 'human.v1', duration: 3, phones: [], tracks: {} };
  assert.equal(tipOffset(still, 1, 30).length(), 0);
  const turn = {
    ...still,
    tracks: {
      neckRoll: [
        [0, 0],
        [0.1, 0.4],
        [0.2, 0],
      ],
    },
  };
  const response = tipOffset(turn, 0.12, 30);
  assert.ok(response.length() > 0.001 && response.length() <= 0.020001);
  assert.equal(tipOffset(turn, 1, 30).length(), 0);
  assert.ok(tipOffset(turn, 3.12, 30).distanceTo(response) < 1e-8);
  const actor = await character(cast[0], 'mobile', turn);
  const sampleAt = (time) => {
    actor.seek(time, 'Talk', true);
    return actor.actor.hair.mesh.geometry.attributes.position.array.slice();
  };
  const positions = sampleAt(0.12);
  assert.notDeepEqual(positions, sampleAt(1));
  assert.deepEqual(positions, sampleAt(0.12));
  actor.dispose();
  const { groom } = await import('../../src/character/groom.mjs');
  const a = pack('face2');
  const cut = groom(cast[0], tiers.game, null, a.pos, a.src);
  const xyz = cut.mesh.geometry.attributes.position.array;
  const rest = xyz.slice();
  cut.move(response);
  const start = 3 * 65 * 15;
  for (let i = start; i < xyz.length; i += 6 * (tiers.game.segments + 1)) {
    assert.deepEqual(xyz.slice(i, i + 6), rest.slice(i, i + 6));
    const tip = i + 6 * tiers.game.segments;
    assert.ok(
      new Vector3().fromArray(xyz, tip).sub(new Vector3().fromArray(rest, tip)).distanceTo(response) < 1e-6,
    );
  }
});

test('CSV capture maps sides, shared weights, eye directions and timing into the portable tracks', async () => {
  const { importCapture } = await import('../../src/character/capture.mjs');
  const keys = pack('face0').keys;
  const fields =
    'Timecode,EyeBlinkLeft,eyeBlink_R,BrowInnerUp,EyeLookOutLeft,EyeLookInLeft,EyeLookInRight,EyeLookOutRight,JawOpen,Unknown';
  const a = '"01:02:59:29.5",1,0.3,0.6,1,0,1,0,0.2,4';
  const b = '01:03:00:00.5,0,0.1,0.4,0,0,0,0,0.6,7';
  const result = importCapture([fields, a, b].join('\r\n'), keys, 30);
  assert.deepEqual(result.ignored, ['Unknown']);
  assert.ok(Math.abs(result.clip.duration - 2 / 30) < 1e-9);
  const first = sample(result.clip, 0);
  assert.equal(first.eyeBlink_L, 1);
  assert.equal(first.eyeBlink_R, 0.3);
  assert.equal(first.browInnerUp_R, 0.6);
  assert.equal(first.browInnerUp_L, 0.6);
  assert.equal(first.gazeX, 0.45);
  assert.ok(Math.abs(sample(result.clip, 1 / 60).jawOpen - 0.4) < 1e-9);
  assert.equal(sample(result.clip, 1.5 / 30).jawOpen, 0.6);
  const seconds = importCapture('Seconds,JawOpen\n1,0\n1.1,1\n1.4,0\n1.5,0', keys);
  assert.ok(Math.abs(seconds.clip.duration - 0.6) < 1e-10);
  for (const invalid of [
    [fields, a, a],
    [fields, b, a],
    [fields, a, b.replace('00.5', '30.5')],
    ['Seconds,JawOpen', '0,0', '1,1.2'],
    ['Seconds,id45', '0,1', '1,1'],
    ['Seconds,JawOpen', '0,0', '1,'],
    ['Seconds,JawOpen', '0,0', '1,0,0'],
  ])
    assert.throws(() => importCapture(invalid.join('\n'), keys, 30));
});

test('film lip correction only lifts skin at a seal and respects the two independent flanks', async () => {
  const { lipContact } = await import('../../src/character/lips.mjs');
  const a = pack('face0');
  const fit = lipContact(a);
  const y = (id) => 3 * a.src.indexOf(id) + 1;
  const xyz = a.pos.slice();
  // Full contact requested with only one side still open.
  xyz[y(6216)] = xyz[y(6470)] + 0.00042;
  xyz[y(5711)] = xyz[y(5966)] - 0.00012;
  const before = xyz.slice();
  fit(xyz, 0.35);
  assert.deepEqual(xyz, before);
  fit(xyz, 1);
  assert.ok(xyz[y(6470)] > xyz[y(6216)]);
  assert.ok(xyz[y(5966)] - before[y(5966)] < 0.00007);
  for (let i = 0; i < xyz.length; i++) {
    if (i % 3 !== 1 || a.src[Math.floor(i / 3)] >= 11248) assert.equal(xyz[i], before[i]);
    assert.ok(xyz[i] - before[i] >= 0 && xyz[i] - before[i] < 0.000766);
  }
  const authored = { ...clip, tracks: { mouthClose: [[0, 0]] } };
  assert.equal(sample(authored, 111 / 24).autoSeal, 0);
});

test('the fitted rib strips and drape scale survive each wardrobe bake', () => {
  for (const level of [0, 1, 2]) {
    const body = pack('outfit' + level);
    assert.equal(body.knit.length, 2 * body.count);
    assert.ok(body.detailScale > 1);
    for (const r of cast) {
      const rig = makeRig(body, r);
      const state = rig.pose('Talk', 4, sample(clip, 4));
      if (level === 0) assert.equal(state.collar.rim.length, 57);
      let previous = -Infinity;
      for (const { angle, radius } of state.collar.rim || []) {
        assert.ok(angle >= previous);
        assert.ok(radius > 0.02 && radius < 0.12);
        previous = angle;
      }
    }
  }
});

test('articulation follows vowel travel and anticipates rounding without leaking a seal', () => {
  const utter = (phone, t) => sample({ ...clip, phones: [[3.3, 3.62, phone]], tracks: {} }, t);
  const onset = utter('EY', 3.33);
  const tail = utter('EY', 3.59);
  assert.ok(onset.jawOpen > tail.jawOpen);
  assert.ok(tail.mouthStretch_L > onset.mouthStretch_L);
  assert.ok(utter('AW', 3.59).mouthPucker > utter('AW', 3.33).mouthPucker);
  assert.ok(utter('W', 3.28).mouthPucker > 0.5);
  assert.ok(utter('F', 3.5).mouthShrugLower > 0.25);
  assert.ok(utter('F', 3.5).mouthUpperUp_L > 0.22);
  assert.ok(utter('F', 3.5).mouthUpperUp_L !== utter('F', 3.5).mouthUpperUp_R);
  assert.equal(utter('M', 3.51).mouthUpperUp_L, 0);
  assert.equal(sample({ ...clip, tracks: { mouthUpperUp_L: [[0, 0.75]] } }, 3.5).mouthUpperUp_L, 0.75);
});

test('listener fixations are authored, validated, seekable and subordinate to capture', () => {
  const { focus, ...rest } = clip.delivery;
  const baseline = { ...clip, delivery: rest };
  const dx = (t) => sample(clip, t).gazeX - sample(baseline, t).gazeX;
  assert.ok(Math.abs(dx(5.28) + 0.165) < 1e-6);
  assert.ok(Math.abs(dx(5.37) - 0.032) < 1e-6);
  assert.ok(Math.abs(dx(5.3) - dx(5.3 + clip.duration)) < 1e-6);
  assert.equal(sample({ ...clip, tracks: { gazeX: [[0, -0.19]] } }, 5.28).gazeX, -0.19);
  for (const bad of [
    [],
    focus.slice(0, 1),
    [focus[0], focus[0]],
    [focus[0], [1, 1.5, 0]],
    [focus[0], [1, 0, NaN]],
  ])
    assert.throws(() => checkPerformance({ ...clip, delivery: { ...rest, focus: bad } }, []), /delivery/);
});

test('the animated upper fold relaxes in a blink without moving the lid margins', async () => {
  const { lidFold } = await import('../../src/character/lids.mjs');
  const face = pack('face0');
  const fold = lidFold(face);
  const xyz = face.pos.slice();
  fold(xyz, { eyeBlink_L: 1, eyeBlink_R: 1 });
  assert.deepEqual(xyz, face.pos);
  fold(xyz, { eyeBlink_L: 1, eyeBlink_R: 0 });
  let changed = 0;
  for (let i = 0; i < face.src.length; i++) {
    const k = i * 3;
    const d = Math.hypot(xyz[k + 1] - face.pos[k + 1], xyz[k + 2] - face.pos[k + 2]);
    if (!d) continue;
    assert.ok(d < 0.0009);
    assert.ok(face.uv[i * 2] * 1536 < 512);
    assert.ok((1 - face.uv[i * 2 + 1]) * 1024 <= 275);
    changed++;
  }
  assert.ok(changed > 10);
});

test('relative pitch cues change the delivery, preserve seals and defer to imported tracks', () => {
  const variant = JSON.parse(
    readFileSync(new URL('../../docs/character/evidence/inflected.json', import.meta.url)),
  );
  const keys = pack('face0').keys;
  checkPerformance(variant, keys);
  const { inflection, ...base } = variant.delivery;
  assert.deepEqual(base, clip.delivery);
  assert.deepEqual(variant.phones, clip.phones);
  const high = sample(variant, 5.53);
  assert.ok(high.browInnerUp_L > sample(clip, 5.53).browInnerUp_L);
  assert.ok(sample(variant, 2.5).eyeBlink_L < sample(clip, 2.5).eyeBlink_L);
  for (const [a, b, k] of clip.phones)
    if (/^[BMP]$/.test(k)) {
      const pose = sample(variant, (a + b) / 2);
      assert.equal(pose.autoSeal, sample(clip, (a + b) / 2).autoSeal);
      assert.ok(pose.mouthLeft + pose.mouthRight < 0.001);
    }
  const override = {
    ...variant,
    tracks: { ...variant.tracks, mouthRight: [[0, 0.17]], browDown_L: [[0, 0.2]] },
  };
  assert.equal(sample(override, 8.04).browDown_L, 0.2);
  assert.equal(sample(override, 8.04).mouthRight, 0.17);
  for (const invalid of [
    null,
    [],
    inflection.slice(2),
    inflection.map(() => 1.1),
    inflection.map(() => NaN),
  ]) {
    assert.throws(
      () => checkPerformance({ ...variant, delivery: { ...base, inflection: invalid } }, keys),
      /delivery/,
    );
  }
});

test('the pitch take differentiates the rounded onset, high vowel, broad vowel and nasal stop', () => {
  const variant = JSON.parse(
    readFileSync(new URL('../../docs/character/evidence/inflected.json', import.meta.url)),
  );
  const at = (frame) => sample(variant, frame / 24);
  assert.ok(at(132).mouthPucker > at(134).mouthPucker + 0.45);
  assert.ok(at(134).mouthStretch_L > at(155).mouthStretch_L + 0.3);
  assert.ok(at(85).jawOpen > at(134).jawOpen * 1.7);
  assert.ok(at(85).jawOpen > at(136).jawOpen * 2);
});

test('growth stages keep identity and dress while moving the rig and preserving existing adults', async () => {
  const { growthCast, changeStage, headScale, preset, stages } = await import(
    '../../src/character/recipe.mjs'
  );
  const adult = cast[0];
  const { growth, ...legacy } = adult;
  assert.deepEqual(validate(legacy), adult);
  for (const invalid of [null, 5, 'child', 'toString', undefined])
    assert.throws(() => validate({ ...adult, growth: invalid }), /growth/);
  for (const r of growthCast) {
    assert.deepEqual(validate(JSON.parse(JSON.stringify(r))), r);
    assert.equal(preset('Age test', 'Crew', { growth: r.growth }).height, r.height);
    const s = stages[r.growth];
    for (const k of ['height', 'weight']) {
      assert.throws(() => validate({ ...r, [k]: s[k][0] - 1 }), /Invalid/);
      assert.throws(() => validate({ ...r, [k]: s[k][1] + 1 }), /Invalid/);
      for (const j of [0, 1, 2])
        assert.equal(changeStage({ ...adult, [k]: stages.Adult[k][j] }, r.growth)[k], s[k][j]);
    }
    for (const k of ['identity', 'wardrobe', 'jacket', 'jeans', 'cut', 'color', 'tone', 'iris'])
      assert.equal(r[k], adult[k]);
    assert.ok(headScale(r) > headScale(adult));
  }
  for (const { outfit } of Object.values(tiers)) {
    const body = pack('outfit' + outfit);
    let arm = 0,
      leg = 0,
      head = Infinity;
    for (const r of [...growthCast, adult]) {
      const rig = makeRig(body, r);
      const pose = (mode) => rig.pose(mode, 0.59, sample(clip, 0.59, false));
      const { ids, points } = pose('Stand');
      const dist = (a, b) => points[ids[a]].distanceTo(points[ids[b]]);
      const reach = dist('upperarm_l', 'lowerarm_l') + dist('lowerarm_l', 'hand_l');
      const stride = dist('thigh_l', 'calf_l') + dist('calf_l', 'foot_l');
      assert.ok(arm < reach && leg < stride && head > headScale(r));
      arm = reach;
      leg = stride;
      head = headScale(r);
      for (const mode of ['Sit', 'Reach', 'Turn', 'Walk'])
        assert.ok(pose(mode).positions.every(Number.isFinite));
      const plant = [];
      for (const frame of [4, 5, 6, 7]) {
        const t = frame / 12,
          s = rig.pose('Walk', t, {});
        plant.push(s.points[ids.ball_l].z * s.height + s.speed * t);
      }
      assert.ok(Math.max(...plant) - Math.min(...plant) < 0.012);
      // Preserve an explicit reachable wrist target in stage metres.
      const scale = r.height / 177;
      const goal = [0.203 * scale, 1.24 * scale, 0.38 * scale];
      const wrist = rig.pose('Stand', 0, { ...sample(clip, 0, false), targets: { hand_l: goal } }).points[
        ids.hand_l
      ];
      assert.ok(
        wrist
          .clone()
          .multiplyScalar(scale)
          .distanceTo(new Vector3(...goal)) < 0.002,
      );
    }
  }
});

test('the checked-in pitch curve releases the May seal over several frames', async () => {
  const { contactWeight } = await import('../../src/character/performance.mjs');
  const { lip } = pack('face0');
  const inflection = JSON.parse(load('cart-pitch.json'));
  const take = { ...clip, delivery: { ...clip.delivery, inflection } };
  assert.deepEqual(
    take,
    JSON.parse(readFileSync(new URL('../../docs/character/evidence/inflected.json', import.meta.url))),
  );
  const gaps = [111, 112, 113, 114].map((frame) => {
    const pose = sample(take, frame / 24);
    pose.mouthClose = contactWeight(lip, 'id45', 0.8, pose);
    let separation = lip.rest + lip.id45 * 0.8;
    for (const [k, delta] of Object.entries(lip)) separation += delta * (pose[k] || 0);
    return separation * 1000;
  });
  assert.ok(Math.abs(gaps[0]) < 0.1 && gaps[3] > 12);
  for (let i = 1; i < gaps.length; i++) {
    assert.ok(gaps[i] > gaps[i - 1] && gaps[i] - gaps[i - 1] < 7.1);
  }
});

for (const [level, columns] of [
  [0, 56],
  [1, 28],
])
  test('the varsity facing shares each rib edge and its weights on outfit' + level, () => {
    const { groups, ix, count, knit, uv, J, W } = pack('outfit' + level);
    const band = Array.from({ length: count }, (_, i) => i)
      .filter((i) => uv[i * 2 + 1] === Math.round(0.248 * 65535) && knit[2 * i] === 255)
      .sort((a, b) => uv[2 * a] - uv[2 * b]);
    assert.equal(band.length, columns + 1);
    const edge = band.slice(columns / 4, (3 * columns) / 4 + 1);
    const directed = new Map();
    for (let i = groups.hands; i < groups.hands + groups.tee; i += 3) {
      for (let j = 0; j < 3; j++) {
        const key = ix[i + j] * count + ix[i + ((j + 1) % 3)];
        directed.set(key, (directed.get(key) || 0) + 1);
      }
    }
    for (let step = 0; step < 3; step++) {
      for (let i = 0; i < edge.length; i++) {
        const dest = count - (3 - step) * edge.length + i;
        for (const attr of [J, W])
          assert.deepEqual(attr.slice(dest * 4, dest * 4 + 4), attr.slice(edge[i] * 4, edge[i] * 4 + 4));
        const current = step === 0 ? edge[i] : dest - edge.length;
        if (i === 0) continue;
        const prev = step === 0 ? edge[i - 1] : current - 1;
        assert.equal(directed.get(prev * count + current), 1);
        assert.equal(directed.get(current * count + prev), 1);
      }
    }
  });

test('phrase intensity preserves seals, seeks and explicit tracks', () => {
  const take = JSON.parse(
    readFileSync(new URL('../../docs/character/evidence/inflected.json', import.meta.url)),
  );
  const keys = pack('face0').keys;
  const variant = (phrasing) => ({ ...take, delivery: { ...take.delivery, phrasing } });
  for (const x of [-0.01, 1.01, NaN, null, true])
    assert.throws(() => checkPerformance(variant(x), keys), /delivery/);
  assert.throws(
    () => checkPerformance({ ...clip, delivery: { ...clip.delivery, phrasing: 0.75 } }, keys),
    /delivery/,
  );
  const testTake = checkPerformance(variant(0.85), keys);
  const frame = 134 / 24;
  const sample1 = sample(testTake, frame);
  assert.ok(sample1.cheekRaiser_L > sample(take, frame).cheekRaiser_L + 0.08);
  assert.deepEqual(sample(variant(0), frame), sample(take, frame));
  for (const [a, b, k] of take.phones)
    if (/^[BMP]$/.test(k)) {
      const old = sample(take, (a + b) / 2),
        revised = sample(testTake, (a + b) / 2);
      for (const channel of ['autoSeal', 'jawOpen', 'mouthClose', 'mouthDimple_R'])
        assert.equal(revised[channel], old[channel]);
    }
  assert.deepEqual(sample(testTake, frame), sample1);
  const over = {
    ...testTake,
    tracks: { ...take.tracks, cheekRaiser_L: [[0, 0.23]], browDown_R: [[0, 0.12]] },
  };
  assert.equal(sample(over, frame).cheekRaiser_L, 0.23);
  assert.equal(sample(over, frame).browDown_R, 0.12);
});

test('expressive speech keeps the cheek engaged through M and anticipates closure', () => {
  const take = JSON.parse(
    readFileSync(new URL('../../docs/character/evidence/phrased.json', import.meta.url)),
  );
  const at = (frame) => sample(take, frame / 24);
  const neutral = { ...take, delivery: { ...take.delivery, phrasing: 0 } };
  // The word “May” swells across the lip contact, even on the less active side.
  for (const side of ['L', 'R']) {
    for (let f = 108; f <= 113; f++) {
      assert.ok(at(f)['cheekRaiser_' + side] > at(107)['cheekRaiser_' + side]);
    }
    const hold = at(111)['mouthSmile_' + side];
    assert.ok(hold > 0.15 && hold < at(115)['mouthSmile_' + side]);
    assert.equal(sample(neutral, 111 / 24)['mouthSmile_' + side], 0);
    const keyed = { ...take, tracks: { ...take.tracks, ['mouthSmile_' + side]: [[0, 0]] } };
    assert.equal(sample(keyed, 111 / 24)['mouthSmile_' + side], 0);
    assert.ok(at(111)['cheekRaiser_' + side] > 0.48);
  }
  assert.equal(at(111).autoSeal, 1);
  // Start closing before the M of “them”, but keep the vowel at 208.
  assert.equal(at(208).autoSeal, 0);
  assert.ok(at(209).autoSeal > sample(neutral, 209 / 24).autoSeal + 0.1);
  assert.ok(at(210).autoSeal > 0.8);
  assert.equal(at(211).autoSeal, 1);
  assert.deepEqual(sample(take, 111 / 24, false), sample(neutral, 111 / 24, false));
});

test('free cuff and elbow clearance keeps the wrist path aligned at tier switches', () => {
  const bodies = [0, 1, 2].map((k) => pack('outfit' + k));
  for (const recipe of cast) {
    const rigs = bodies.map((a) => makeRig(a, recipe));
    for (const [mode, time] of [
      ['Stand', 0],
      ['Turn', 0.78],
      ['Sit', 0],
      ['Walk', 1 / 3],
      ['Walk', 1],
      ['Walk', 1.29],
    ]) {
      const states = rigs.map((r) => r.pose(mode, time, sample(clip, time, false)));
      for (const side of ['l', 'r']) {
        for (const joint of ['hand_', 'lowerarm_']) {
          const key = joint + side;
          for (const st of states.slice(1)) {
            const gap = states[0].points[states[0].ids[key]].distanceTo(st.points[st.ids[key]]);
            assert.ok(gap < 1e-6, recipe.name + ' ' + mode + ' ' + key + ' ' + gap);
          }
        }
      }
    }
  }
});

test('mobile hair has one crown pole, one open rim and no collapsed triangles', async () => {
  const { groom } = await import('../../src/character/groom.mjs');
  const a = pack('face3');
  for (const name of ['Side part', 'Piecey side part', 'Short coils', 'Long sweep']) {
    const { mesh } = groom({ ...cast[0], ...styles[name] }, tiers.mobile, null, a.pos, a.src);
    const g = mesh.geometry,
      p = g.attributes.position;
    const edges = new Map();
    assert.equal(p.count, 109);
    assert.equal(g.index.count, 198 * 3);
    for (let k = 0; k < g.index.count; k += 3) {
      const face = [...g.index.array.slice(k, k + 3)];
      const [u, v, w] = face.map((i) => new Vector3().fromBufferAttribute(p, i));
      assert.ok(u.sub(w).cross(v.sub(w)).lengthSq() > 1e-15);
      for (let j = 0; j < 3; j++) {
        const a = face[j],
          b = face[(j + 1) % 3];
        const key = Math.min(a, b) * p.count + Math.max(a, b);
        edges.set(key, (edges.get(key) || 0) + 1);
      }
    }
    assert.equal([...edges.values()].filter((v) => v === 1).length, 18);
    assert.ok([...edges.values()].every((v) => v <= 2));
    g.dispose();
    mesh.material.dispose();
  }
});

test('timed gaze corrections ease out, respect blinks and preserve keyed controls', () => {
  const eyeKeys = [
    [1, 0.1, -0.02, 0.4],
    [1.1, 0, 0, 0.6],
    [2.75, 0.04, 0, 1],
  ];
  const take = { ...clip, delivery: { ...clip.delivery, eyeKeys } };
  const keys = pack('face0').keys;
  checkPerformance(take, keys);
  const at = (t) => sample(take, t);
  for (const t of [0, 0.9, 1.225, 2, 3, 11]) assert.deepEqual(at(t), sample(clip, t));
  assert.ok(Math.abs(at(1.05).gazeX - sample(clip, 1.05).gazeX - 0.05) < 1e-8);
  assert.ok(at(1).eyeBlink_L > sample(clip, 1).eyeBlink_L);
  assert.equal(at(2.75).eyeBlink_L, 1);
  const tracks = { gazeX: [[0, 0.21]], eyeWide_L: [[0, 0.3]] };
  const fixed = sample({ ...take, tracks }, 1);
  assert.equal(fixed.gazeX, 0.21);
  assert.equal(fixed.eyeWide_L, 0.3);
  const bad = [
    [],
    null,
    [[0, 0, 0]],
    [[0, 0.26, 0, 0]],
    [[clip.duration, 0, 0, 1]],
    [[0, 0, NaN, 0]],
    [[0, 0, 0, 2]],
    [eyeKeys[0], eyeKeys[0]],
  ];
  for (const value of bad)
    assert.throws(
      () => checkPerformance({ ...clip, delivery: { ...clip.delivery, eyeKeys: value } }, keys),
      /delivery/,
    );
});

test('the saved return to lens changes the eye region only after the blink', () => {
  const read = (id) =>
    JSON.parse(readFileSync(new URL('../../docs/character/evidence/' + id + '.json', import.meta.url)));
  const before = read('phrased');
  const take = checkPerformance(read('settled'), pack('face0').keys);
  const frames = [];
  for (let i = 50; i <= 235; i++) {
    const a = sample(before, i / 24),
      b = sample(take, i / 24);
    const changed = Object.keys(a).filter((k) => a[k] !== b[k]);
    if (changed.length) frames.push(i);
    assert.ok(
      changed.every((k) => /^(eye|gaze|brow)/.test(k)),
      String(i) + ' ' + changed,
    );
  }
  assert.deepEqual(
    frames,
    Array.from({ length: 10 }, (_, i) => 128 + i),
  );
  assert.ok(sample(take, 5.5).eyeWide_L < 0.04);
});

test('gameplay keeps the original contact surface beneath the jaw', () => {
  function contactTriangles(level) {
    const a = pack('face' + level),
      triangles = [];
    for (let i = 0; i < a.groups.skin; i += 3) {
      const ids = Array.from(a.ix.slice(i, i + 3));
      if (ids.some((id) => a.pos[id * 3 + 1] < -0.108)) triangles.push(ids.map((id) => a.src[id]).join(','));
    }
    return triangles.sort();
  }
  const full = contactTriangles(0);
  assert.ok(full.length > 0);
  assert.deepEqual(contactTriangles(2), full);
});

test('restraint preserves stops, rounded consonants, head and eye performance and authored overrides', () => {
  const take = JSON.parse(readFileSync(new URL('../../docs/character/evidence/measured.json', import.meta.url)));
  const original = JSON.parse(readFileSync(new URL('../../docs/character/evidence/settled.json', import.meta.url)));
  const keys = pack('face0').keys;
  checkPerformance(take, keys);
  const edit = (restraint) => ({ ...take, delivery: { ...take.delivery, restraint } });
  for (const value of [-1, 1.1, Infinity, null, '0.85']) assert.throws(() => checkPerformance(edit(value), keys));
  const zero = edit(0);
  for (let i = 0; i < take.duration * 24; i++) {
    const t = i / 24;
    const a = sample(original, t);
    const b = sample(take, t);
    assert.deepEqual(sample(zero, t), a);
    for (const key of ['jawOpen', 'autoSeal', 'mouthClose', 'mouthPucker', 'neckYaw', 'gazeX', 'gazeY', 'eyeBlink_L', 'eyeBlink_R']) {
      assert.equal(b[key], a[key]);
    }
    if (a.autoSeal === 1) assert.deepEqual(b, a);
  }
  const t = 115 / 24;
  for (const side of ['L', 'R']) {
    const key = 'mouthSmile_' + side;
    const middle = sample(edit(0.5), t)[key];
    assert.ok(sample(original, t)[key] > middle && middle > sample(take, t)[key]);
    const keyed = { ...take, tracks: { ...take.tracks, [key]: [[0, 0.71]] } };
    assert.equal(sample(keyed, t)[key], 0.71);
  }
});

test('lock separation moves crown arcs without moving follicles or changing a legacy cut', async () => {
  const { groom } = await import('../../src/character/groom.mjs');
  const { separation, cheekDetail, ...legacy } = cast[0];
  assert.deepEqual(validate(legacy), cast[0]);
  const a = pack('face0');
  const paths = (value) =>
    groom({ ...cast[0], separation: value }, tiers.film, null, a.pos, a.src).guides;
  const before = paths(0), after = paths(85);
  assert.deepEqual(after, paths(85));
  let peak = 0;
  for (const [i, path] of after.entries()) {
    assert.deepEqual(path.slice(0, 3), before[i].slice(0, 3));
    for (let k = 3; k < path.length; k++) peak = Math.max(peak, Math.abs(path[k] - before[i][k]));
  }
  assert.ok(peak > 0.005 && peak < 0.02);
});

test('the audition uses ten different facial shapes on the same wardrobe and rig in every pack', async () => {
  const { identities } = await import('../../src/character/identities.mjs');
  const actors = JSON.parse(load('audition.json')).map(validate);
  assert.equal(actors.length, 10);
  assert.deepEqual(actors.map((r) => r.identity), Object.keys(identities));
  assert.equal(new Set(Object.values(identities)).size, actors.length);
  for (const actor of actors)
    for (const key of ['rig', 'wardrobe', 'fit', 'jacket', 'tee', 'sleeves', 'jeans', 'print'])
      assert.equal(actor[key], actors[0][key]);
  for (const tier of Object.values(tiers)) {
    const asset = pack('face' + tier.face);
    const shapes = Object.values(identities);
    for (const [i, id] of shapes.entries()) {
      assert.ok(asset.keys.includes(id));
      assert.equal(asset[id].length, asset[id + '$'].length * 3);
      assert.ok(Number.isFinite(asset.lip[id]));
      for (const other of shapes.slice(0, i)) assert.notDeepEqual(asset[id], asset[other]);
    }
  }
});

test('orbital depth follows strength without shifting the common neutral head', async () => {
  const { socketDepth } = await import('../../src/character/lids.mjs');
  for (const actor of JSON.parse(load('audition.json'))) {
    for (const sign of [1, -1]) {
      const z = socketDepth(actor, sign);
      assert.ok(Math.abs(socketDepth({ ...actor, strength: 0 }, sign)) === 0);
      assert.equal(socketDepth({ ...actor, strength: actor.strength / 2 }, sign), z / 2);
      if (['Amara', 'Tomas'].includes(actor.identity)) assert.ok(z < 0 && z > -0.002);
      else assert.equal(z, 0);
    }
  }
});

test('additive jaw corrections preserve procedural contact and the speech clock', () => {
  const keys = pack('face0').keys;
  const source = checkPerformance(JSON.parse(load('audition-track.json')), keys);
  const take = checkPerformance(JSON.parse(load('quiet-track.json')), keys);
  assert.deepEqual(take.phones, source.phones);
  for (let frame = 0; frame < take.duration * 24; frame++) {
    const a = sample(source, frame / 24);
    const b = sample(take, frame / 24);
    assert.equal(a.autoSeal, b.autoSeal);
    assert.equal(a.gazeX, b.gazeX);
    if (frame < 112 || frame > 118) assert.ok(Math.abs(a.jawOpen - b.jawOpen) < 1e-12);
  }
  assert.equal(sample(take, 111 / 24).autoSeal, 1);
  assert.ok(sample(take, 114 / 24).jawOpen < sample(source, 114 / 24).jawOpen);
  for (const value of [-1, 1]) {
    const edit = { ...source, tracks: { jawOffset: [[0, value]] } };
    assert.equal(sample(edit, 114 / 24).jawOpen, value === 1 ? 1 : 0);
  }
});

test('quiet blend has exact endpoints, interpolates speech and leaves contact and focus intact', () => {
  const keys = pack('face0').keys;
  const original = JSON.parse(load('audition-track.json'));
  const quiet = JSON.parse(load('quiet-track.json'));
  const mixed = structuredClone(quiet);
  for (const mix of [-0.01, 1.01, null, '0']) {
    mixed.delivery.articulationMix = mix;
    assert.throws(() => checkPerformance(mixed, keys));
  }
  for (const mix of [0, 0.37, 1]) {
    mixed.delivery.articulationMix = mix;
    checkPerformance(mixed, keys);
    for (let frame = 0; frame < quiet.duration * 24; frame++) {
      const t = frame / 24;
      const a = sample(original, t), b = sample(quiet, t), m = sample(mixed, t);
      for (const key of Object.keys(a)) {
        assert.ok(Math.abs(m[key] - ((1 - mix) * a[key] + mix * b[key])) < 1e-9, key + ' frame ' + frame);
      }
    }
  }
});
