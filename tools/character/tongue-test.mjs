import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { dentalReach, tongueReachRig } from '../../src/character/tongue.mjs';
import { checkPerformance, sample } from '../../src/character/performance.mjs';
import { readPack } from '../../src/character/recipe.mjs';
import { storyMixer } from '../../src/character/story.mjs';

const load = name => readFileSync(new URL('../../assets/character/' + name, import.meta.url));
const pack = i => readPack(Uint8Array.from(gunzipSync(load('face' + i + '.bin.gz'))).buffer);
const clip = JSON.parse(load('flow-track.json'));
test('dental reach affects only TH and DH with bounded, portable timing', () => {
  const keys = pack(0).keys;
  const take = { ...clip, tracks: { ...clip.tracks, tongueReach: dentalReach(clip) } };
  checkPerformance(take, keys);
  const saved = JSON.parse(JSON.stringify(take));
  for (const [a, b, k] of clip.phones) {
    if (/^(TH|DH)$/.test(k)) assert.ok(sample(saved, (a+b)/2).tongueReach > 0.90);
  }
  assert.equal(sample(saved, 89/24).tongueReach, 0);
  for (const v of [-0.1, NaN, 1.1]) {
    assert.throws(() => dentalReach(clip,v));
    assert.throws(() => checkPerformance({...clip, tracks:{tongueReach:[[0,v]]}},keys));
  }
  for (let f=0; f<400; f++) {
    const { tongueReach, ...rest } = sample(saved, f/24);
    assert.deepEqual(rest, sample(clip, f/24));
  }
});

test('Flow preserves existing tracks and restores zero without a new channel', () => {
  const quiet = JSON.parse(load('quiet-track.json'));
  const mixer = storyMixer(quiet, clip);
  mixer.setTongue(100);
  mixer.setDiction(90);
  assert.deepEqual(mixer.tracks.tongueReach, dentalReach(clip));
  mixer.setTongue(0);
  assert.ok(!Object.hasOwn(mixer.tracks,'tongueReach'));
  assert.throws(() => mixer.setTongue(101));
  assert.ok(!storyMixer(quiet, {...clip, tracks:{...clip.tracks, tongueReach:[[0,0]]}}).setTongue);
});

for (const level of [0, 1, 2, 3]) {
  test('tongue reach respects the seal and retained anatomy at level ' + level, () => {
    const a = pack(level);
    const move = tongueReachRig(a.src,a.pos);
    if (level > 1) return assert.equal(move, null);
    const posed = a.pos.slice();
    move(posed, 1, 0);
    assert.deepEqual(posed,a.pos);
    for (let i=0;i<a.src.length;i++) {
      if (a.src[i]>=20263 && a.src[i]<=20434) posed[3*i+1] -= 0.005;
    }
    const base = posed.slice();
    move(posed, 1, 1);
    assert.deepEqual(posed,base);
    move(posed, 1, 0);
    let peak=0;
    const offsets = new Map();
    a.src.forEach((id,i) => {
      const k = i*3;
      const d = posed.slice(k,k+3).map((x,j) => x-base[k+j]);
      if (offsets.has(id)) assert.deepEqual(d, offsets.get(id));
      offsets.set(id,d);
      if (id<16611 || id>17038) assert.ok(d.every(v => v===0));
      peak=Math.max(peak,d[2]);
    });
    assert.ok(peak>0.004 && peak<0.015);
  });
}
