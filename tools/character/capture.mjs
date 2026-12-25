// Convert a local capture for the CLI exporter with the same parser as the studio.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { readPack } from '../../src/character/recipe.mjs';
import { importCapture } from '../../src/character/capture.mjs';

const [input, fps = '60'] = process.argv.slice(2);
if (!input) throw Error('Usage: node tools/character/capture.mjs capture.csv [fps] > performance.json');
const packed = readFileSync(new URL('../../assets/character/face0.bin.gz', import.meta.url));
const { keys } = readPack(Uint8Array.from(gunzipSync(packed)).buffer);
const { clip, ignored, samples, start } = importCapture(readFileSync(input, 'utf8'), keys, Number(fps));
console.error(
  JSON.stringify({ samples, start, duration: clip.duration, channels: Object.keys(clip.tracks), ignored }),
);
console.log(JSON.stringify(clip));
