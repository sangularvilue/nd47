import { readFileSync, writeFileSync } from 'node:fs';
import { dentalReach } from '../../src/character/tongue.mjs';

const [src, dest, strength = '1'] = process.argv.slice(2);
const clip = JSON.parse(readFileSync(src));
if (clip.tracks.tongueReach) throw Error('Keep the existing authored tongueReach track');
clip.tracks.tongueReach = dentalReach(clip, Number(strength));
writeFileSync(dest, JSON.stringify(clip));
