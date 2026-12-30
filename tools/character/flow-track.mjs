// Spread lower lip travel across the approach and release. Keep the
// phoneme midpoints and the stop closures on the licensed clock.
import { readFileSync, writeFileSync } from 'node:fs';
import { sample, smooth, eyeOffset } from '../../src/character/performance.mjs';
const take = JSON.parse(readFileSync(new URL('../../assets/character/story-track.json', import.meta.url)));
take.delivery.releaseFricatives = true;
const keys = Array.from({ length: Math.floor(48 * take.duration) + 1 }, (_, i) => sample(take, i / 48));
const roll = [],
  contact = [];
for (let i = 0; i < keys.length; i++) {
  const t = i / 48;
  let sum = 0,
    w = 0;
  for (let j = -5; j <= 5; j++) {
    const weight = Math.exp(-0.5 * (j / 1.65) ** 2);
    sum += weight * (keys[i + j]?.mouthRollLower ?? 0);
    w += weight;
  }
  let seat = 0;
  for (const [a, b, k] of take.phones) {
    if (!/^[FV]$/.test(k)) continue;
    const peak = Math.round((a + b) * 12) / 24;
    const enter = Math.min(peak, a + 0.007),
      leave = Math.max(peak, b - 0.035);
    seat = Math.max(seat, smooth(enter - 0.095, enter, t) * smooth(leave + 0.088, leave, t));
  }
  const seal = keys[i].autoSeal;
  roll.push([t, (sum / w) * (1 - smooth(0.2, 0.9, seal))]);
  contact.push([t, seat]);
}
take.tracks.incisorContact = contact;
take.tracks.mouthRollLower = roll;
// A short glance toward the imagined listeners before returning on “knights”.
// Existing authored brow and cheek beats, neck motion and blinks stay in place.
const glance = [
  [154, 0, 0, 0],
  [156, 0.086, -0.035, 0.12],
  [159, 0.081, -0.032, 0.32],
  [162, 0.073, -0.029, 0.41],
  [164, 0.004, 0.01, 0.22],
  [166, 0, 0, 0],
].map(([f, x, y, soften]) => [f / 24, x, y, soften]);
// This take already contains absolute channels, which take precedence
// over procedural eye keys. Bake the offset once into those channels.
for (const [key, axis] of [
  ['gazeX', 0],
  ['gazeY', 1],
  ['eyeBlink_L', 2],
  ['eyeBlink_R', 2],
]) {
  for (const row of take.tracks[key]) {
    const delta = eyeOffset(glance, row[0])[axis];
    row[1] += axis === 2 ? 0.15 * delta * (1 - row[1]) : delta;
  }
}
writeFileSync(process.argv[2], JSON.stringify(take) + '\n');
