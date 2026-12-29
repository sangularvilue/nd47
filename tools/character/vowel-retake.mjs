// Short, silent experiment on "befell". Leave the published track untouched.
import { readFileSync, writeFileSync } from 'node:fs';
import { sample } from '../../src/character/performance.mjs';
import assert from 'node:assert/strict';
const base = JSON.parse(readFileSync(new URL('../../assets/character/quiet-track.json', import.meta.url)));
const take = structuredClone(base);
const at = frame => sample(base, frame / 24);
const curve = (values, x) => {
  const i = Math.floor(x);
  if (x === i) return values[i];
  return (9 * (values[i] + values[i+1]) - (values[i-1] ?? values[i]) -
    (values[i+2] ?? values[i+1])) / 16;
};
// Let the jaw lead the lower lip away from the teeth. Peak a little
// later, after the upper lip has begun to relax. Key half frames too.
const jaw = [at(80).jawOpen, 0.052, 0.074, 0.108, 0.144, 0.183, 0.207, 0.199, 0.169, 0.143, at(90).jawOpen];
const lower = [at(80).mouthShrugLower, 0.295, 0.30, 0.258, 0.183, 0.096, 0.031, 0, 0, 0, at(90).mouthShrugLower];
const offsets = [];
take.tracks.mouthShrugLower = take.tracks.mouthUpperUp_L.map(([t]) => {
  const f = t * 24;
  const pose = sample(base, t);
  if (f < 80 || f > 90) return [t, pose.mouthShrugLower];
  offsets.push([t, curve(jaw, f - 80) - pose.jawOpen]);
  return [t, Math.max(0, curve(lower, f - 80))];
});
take.tracks.jawOffset.unshift(...offsets);
for (const side of ['L', 'R']) {
  for (const key of take.tracks['mouthUpperUp_' + side]) {
    const x = (key[0] * 24 - 81) / 8;
    if (x > 0 && x < 1) key[1] += (side === 'L' ? 0.067 : 0.044) * Math.sin(Math.PI * x) ** 2;
  }
}
for (let i = 0; i < base.duration * 24; i++) {
  const a = at(i), b = sample(take, i / 24);
  if (i <= 80 || i >= 90) for (const k of ['jawOpen', 'mouthShrugLower', 'mouthUpperUp_L', 'mouthUpperUp_R'])
    assert.ok(Math.abs(a[k] - b[k]) < 1e-6, k + ' at ' + i);
  for (const k of ['autoSeal', 'tongueLift', 'neckYaw', 'gazeX']) assert.equal(a[k], b[k]);
}
writeFileSync(process.argv[2], JSON.stringify(take) + '\n');
