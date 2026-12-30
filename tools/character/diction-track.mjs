import { readFileSync, writeFileSync } from 'node:fs';
import { dictionLayer } from '../../src/character/diction.mjs';
const take = JSON.parse(readFileSync(process.argv[2]));
dictionLayer(take.tracks)(Number(process.argv[4] ?? 100));
writeFileSync(process.argv[3], JSON.stringify(take) + '\n');
