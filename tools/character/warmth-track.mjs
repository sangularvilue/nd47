import { readFileSync, writeFileSync } from 'node:fs';
import { warmthLayer } from '../../src/character/warmth.mjs';
const clip = JSON.parse(readFileSync(new URL('../../assets/character/flow-track.json', import.meta.url)));
warmthLayer(clip.tracks)(Number(process.argv[3] ?? 100));
writeFileSync(process.argv[2], JSON.stringify(clip) + '\n');
