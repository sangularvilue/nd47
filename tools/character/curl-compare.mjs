// Run against two outputs of curl-study.sh. Pass a third to include an intermediate.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { curlShape } from './curl-shape.mjs';

const folders = process.argv.slice(2);
assert.ok(folders.length >= 2, 'Supply at least two study directories');
function read(folder, actor) {
  const file = name => readFileSync(join(folder, actor, name));
  const { recipe, sourceFrames, fps, mode, clip, frames, hairOffsets, guides } = JSON.parse(file('scene.json'));
  return {
    fixed: {
      recipe, sourceFrames, fps, mode, clip, frames, hairOffsets,
      face: file('face.bin'), outfit: file('outfit.bin'),
      roots: guides.map(g => g.slice(0, 3)),
    },
    shape: curlShape(guides),
  };
}
const results = {};
for (const actor of ['8', '6']) {
  const [first, ...others] = folders.map(folder => read(folder, actor));
  for (const next of others) assert.deepEqual(next.fixed, first.fixed);
  const { recipe, sourceFrames, roots } = first.fixed;
  results[recipe.name] = {
    sourceFrames, matchedRoots: roots.length,
    variants: [first, ...others].map(({ shape }) => shape),
  };
}
console.log(JSON.stringify(results, null, 2));
