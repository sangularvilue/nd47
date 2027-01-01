import { readFileSync, writeFileSync } from 'node:fs';
import { storyMixer } from '../../src/character/story.mjs';

const load = name => JSON.parse(readFileSync(new URL('../../assets/character/' + name + '.json', import.meta.url)));
const take = load('flow-track');
const mixer = storyMixer(load('quiet-track'), take);
for (const set of [mixer.setWarmth, mixer.setDiction, mixer.setAttention, mixer.setInflection]) set(100);
take.tracks = mixer.tracks;
mixer.setWarning(Number(process.argv[3] ?? 100));
mixer.setResponse(Number(process.argv[4] ?? 0));
mixer.setLidFollow(Number(process.argv[5] ?? 0));
mixer.setRecovery(Number(process.argv[6] ?? 0));
writeFileSync(process.argv[2], JSON.stringify(take) + '\n');
