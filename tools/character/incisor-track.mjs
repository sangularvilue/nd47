import { readFileSync, writeFileSync } from 'node:fs';
import { sample, smooth } from '../../src/character/performance.mjs';
const take = JSON.parse(readFileSync(new URL('../../assets/character/story-track.json', import.meta.url)));
if (process.argv.includes('--release')) take.delivery.releaseFricatives = true;
const curve = [];
for (let i = 0; i <= 48 * take.duration; i++) {
  const t = i / 48;
  curve.push([t, smooth(0.05, 0.52, sample(take, t).mouthRollLower)]);
}
take.tracks.incisorContact = curve;
writeFileSync(process.argv[2], JSON.stringify(take) + '\n');
