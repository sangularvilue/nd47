// Add intention to the quiet reading without changing the recording, phones
// or gaze. Input is the isolated vowel-retake.mjs export for "befell".
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { checkPerformance, sample, smooth } from '../../src/character/performance.mjs';
import { readPack } from '../../src/character/recipe.mjs';
import assert from 'node:assert/strict';
const assets = new URL('../../assets/character/', import.meta.url);
const base = JSON.parse(readFileSync(new URL('quiet-track.json', assets)));
const clip = JSON.parse(readFileSync(process.argv[2]));
const { keys } = readPack(Uint8Array.from(gunzipSync(readFileSync(new URL('face0.bin.gz', assets)))).buffer);
// All beats are in source frames. Ease into a hold and let the opposite
// brow arrive on a separate subframe. Values are deltas on existing keys.
const beats = [
  // Anticipate the first clause and sustain attention into the open vowel.
  ['browOuterUp', 68, 78, 85, 96, .105, .047, 1.5],
  ['browInnerUp', 70, 79, 86, 98, .062, .088, 1],
  ['eyeWide', 72, 79, 83, 91, .025, .018, .5],
  // Delay cheek compression past the consonant. Keep the smile through release.
  ['cheekRaiser', 101, 109, 111, 116, -.102, -.078, .5],
  ['cheekRaiser', 113, 118, 120, 128, .064, .046, .5],
  ['cheekSquint', 103, 110, 114, 120, -.066, -.045, 0],
  ['eyeSquint', 104, 111, 116, 121, -.036, -.038, 0],
  // One raised brow at the name, then relax the pinched lower lid.
  ['browInnerUp', 124, 131, 134, 146, .112, .042, 2],
  ['browOuterUp', 125, 131, 136, 147, .079, .031, 2],
  ['cheekRaiser', 130, 136, 139, 146, -.113, -.012, 0],
  ['eyeSquint', 132, 136, 139, 145, -.066, -.012, 0],
  // Give "knights" a separate accent, then gather the brows on "warning".
  ['browOuterUp', 158, 166, 169, 181, .046, .138, -1],
  ['browInnerUp', 158, 166, 170, 183, .057, .097, -1],
  ['cheekRaiser', 164, 171, 174, 184, .052, .038, 1],
  ['browDown', 203, 215, 219, 227, .072, .044, 1],
  ['browDown', 220, 226, 229, 235, -.046, -.039, 0],
];
for (const [key, start, peak, hold, end, left, right, lag] of beats) {
  for (const side of ['L', 'R']) {
    for (const row of clip.tracks[key + '_' + side]) {
      const f = row[0] * 24 - (side === 'R' ? lag : 0);
      if (f <= start || f >= end) continue;
      const weight = smooth(start, peak, f) * smooth(end, hold, f);
      row[1] = Math.min(1, Math.max(0, row[1] + weight * (side === 'L' ? left : right)));
    }
  }
}
checkPerformance(clip, keys);
for (const k of ['text','audio','duration','phones','delivery']) assert.deepEqual(clip[k], base[k]);
for (let f = 0; f < base.duration * 24; f++) {
  const a = sample(base, f / 24), b = sample(clip, f / 24);
  for (const k of ['autoSeal','tongueLift','neckYaw','neckPitch','gazeX','gazeY','eyeBlink_L','eyeBlink_R'])
    assert.equal(a[k], b[k]);
  if (f <= 80 || f >= 90) assert.ok(Math.abs(b.jawOpen - a.jawOpen) < 1e-6);
}
writeFileSync(process.argv[3] || new URL('story-track.json', assets), JSON.stringify(clip) + '\n');
