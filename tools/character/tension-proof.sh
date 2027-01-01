#!/usr/bin/env bash
# Use the portrait dependencies and loopback server from §130.
set -euo pipefail
work=${1:?fresh output directory}
mkdir "$work"
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
unset CHARACTER_FACE_MODULE CHARACTER_FRAMES
tools=tools/character
node "$tools/warning-track.mjs" "$work/clip.json" 100 100 100 100
g++ -O3 -shared -fPIC -std=c++17 "$tools/filaments.cpp" -o "$work/light.so"
for value in 0 100; do
  node -p "JSON.stringify({...require('./assets/character/audition.json').find(r=>r.name==='Reed'),maturity:1,speechTension:$value})" >"$work/$value.json"
  node "$tools/export.cjs" "$work/cache$value" 24 "$work/$value.json" "$work/clip.json" Talk 119,135,211,216
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/cache$value" "$work/out$value" 384 5 1 5 1 tousled passes
  python "$tools/filaments.py" "$work/cache$value" "$work/out$value" "$work/light.so" --ss 7 --grain .05 --strength 1.15
done
montage "$work"/out{0,100}/000{1..4}.png -tile 4x2 -crop 200x162+92+143 -geometry +1+1 -quality 98 "$work/tension.jpg"
cmp "$work/cache0/outfit.bin" "$work/cache100/outfit.bin"
for path in "$work/cache0/"*.png; do cmp "$path" "$work/cache100/${path##*/}"; done
node - "$work" <<'JS'
const assert = require('node:assert/strict');
const path = require('node:path');
const [a,b] = [0,100].map(value => {
  const data = require(path.resolve(process.argv[2], 'cache' + value, 'scene.json'));
  assert.equal(data.recipe.speechTension, value);
  delete data.recipe.speechTension;
  delete data.meshes.find(m => m.name === 'head').positions;
  return data;
});
assert.deepEqual(a.sourceFrames, [0,119,135,211,216]);
assert.deepEqual(a,b);
JS
