// Bake an alternate delivery to ordinary human.v1 curves. Closure,
// tongue and gaze keep the original speech clock. The cheeks and corners
// can hold an intention across consonants without snapping on the vowel.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { checkPerformance, sample } from '../../src/character/performance.mjs';
import { readPack } from '../../src/character/recipe.mjs';

const assets = new URL('../../assets/character/', import.meta.url);
const { keys } = readPack(Uint8Array.from(gunzipSync(readFileSync(new URL('face0.bin.gz', assets)))).buffer);
const original = checkPerformance(JSON.parse(readFileSync(new URL('audition-track.json', assets))), keys);
const quiet = structuredClone(original);
quiet.delivery.articulationMix = 1;
const times = Array.from({ length: Math.ceil(original.duration * 48) + 1 }, (_, i) =>
  Math.min(i / 48, original.duration),
);
const poses = times.map((t) => sample(original, t));
// Half window in 48 Hz ticks, gain on each side. Keep the faster lip
// consonants distinct from the much slower cheek response.
for (const [control, radius, left, right] of [
  ['mouthSmile', 8, 0.55, 0.46],
  ['cheekRaiser', 9, 0.69, 0.6],
  ['cheekSquint', 8, 0.65, 0.57],
  ['mouthDimple', 6, 0.66, 0.53],
  ['noseSneer', 6, 0.56, 0.48],
  ['mouthPucker', 4, 0.68, 0.68],
  ['mouthFunnel', 4, 0.82, 0.82],
  ['mouthStretch', 2, 0.79, 0.78],
  ['mouthUpperUp', 2, 0.83, 0.83],
]) {
  for (const side of keys.includes(control) ? [''] : ['L', 'R']) {
    const key = side ? control + '_' + side : control;
    quiet.tracks[key] = times.map((t, i) => {
      let sum = 0,
        weight = 0;
      for (let j = Math.max(0, i - radius); j <= Math.min(times.length - 1, i + radius); j++) {
        const w = 1 + Math.cos((Math.PI * (i - j)) / (radius + 1));
        sum += poses[j][key] * w;
        weight += w;
      }
      const gain = side === 'L' ? left : right;
      return [t, +((sum / weight) * gain).toFixed(6)];
    });
  }
}
// Shape the release in "May" on the 24 fps review clock. The jaw
// decelerates over the vowel instead of reversing on a single frame.
// Use a cubic midpoint at half frames to avoid a linear hinge.
const opening = [poses[222].jawOpen, 0.043, 0.106, 0.164, 0.194, 0.182, 0.152, 0.123, poses[238].jawOpen];
quiet.tracks.jawOffset = times
  .map((t, i) => {
    const x = i / 2 - 111;
    if (x <= 0 || x >= opening.length - 1) return [t, poses[i].jawOpen];
    if (Number.isInteger(x)) return [t, opening[x]];
    const j = Math.floor(x);
    const a = opening[j],
      b = opening[j + 1];
    const before = opening[j - 1] ?? poses[220].jawOpen;
    const after = opening[j + 2] ?? poses[240].jawOpen;
    return [t, (9 * (a + b) - before - after) / 16];
  })
  .map(([t, v], i) => [t, v - poses[i].jawOpen])
  .slice(222, 239);
checkPerformance(quiet, keys);
for (const [i, t] of times.entries()) {
  const pose = sample(quiet, t);
  if (i <= 222 || i >= 238) assert.ok(Math.abs(pose.jawOpen - poses[i].jawOpen) < 1e-12);
  for (const key of ['autoSeal', 'tongueLift', 'gazeX', 'eyeBlink_L', 'neckYaw'])
    assert.equal(pose[key], poses[i][key]);
}
writeFileSync(new URL('quiet-track.json', assets), JSON.stringify(quiet) + '\n');
