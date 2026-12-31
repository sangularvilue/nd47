import { readFileSync, writeFileSync } from 'node:fs';
import { inflectionLayer } from '../../src/character/inflection.mjs';
const take = JSON.parse(readFileSync(process.argv[2]));
inflectionLayer(take.tracks)(Number(process.argv[4] ?? 100));
writeFileSync(process.argv[3], JSON.stringify(take) + '\n');
