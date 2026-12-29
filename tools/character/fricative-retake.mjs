// Local study of the voiced fricative in “gave”. Keep the following seal.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { sample } from '../../src/character/performance.mjs';
const base = JSON.parse(readFileSync(new URL('../../assets/character/story-track.json', import.meta.url)));
const take = structuredClone(base);
const jaw = [.14, .165, .145, .109, .093, .105];
const lower = [.018, .044, .107, .178, .197, .115];
const middle = (values, t, original) => {
  const f = t * 24;
  if (f <= 202 || f >= 209) return original(t);
  const keys = [original(202/24), ...values, original(209/24)];
  const i = Math.floor(f) - 202;
  return keys[i] + (keys[i+1] - keys[i]) * (f % 1);
};
const original = t => sample(base, t);
for (const key of take.tracks.mouthShrugLower) {
  const t = key[0];
  if (t*24 < 202 || t*24 > 209) continue;
  key[1] = middle(lower, t, s => original(s).mouthShrugLower);
  take.tracks.jawOffset.push([t, middle(jaw, t, s => original(s).jawOpen) - original(t).jawOpen]);
}
take.tracks.jawOffset.sort((a,b) => a[0]-b[0]);
for (let i=0; i<base.duration*48; i++) {
  const a = original(i/48), b = sample(take, i/48);
  assert.equal(a.autoSeal,b.autoSeal);
  if (i <= 404 || i >= 418) for (const k of Object.keys(a)) assert.ok(Math.abs(a[k]-b[k]) < 1e-8, k+" at "+i);
}
writeFileSync(process.argv[2], JSON.stringify(take)+'\n');
