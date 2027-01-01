#!/usr/bin/env bash
set -euo pipefail
work=${1:?fresh output folder}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
mkdir "$work"
node "$tools/warning-track.mjs" "$work/take.json" 100 100
node -e 'const cast = require("./assets/character/audition.json"); console.log(JSON.stringify({...cast.find(r => r.name === "Ellis"), maturity: 1}))' >"$work/recipe.json"
git show a703abc:src/character/face.mjs >"$work/original.mjs"
for variant in current original; do
  cache="$work/$variant"
  if [[ "$variant" == original ]]; then export CHARACTER_FACE_MODULE="$work/original.mjs"; fi
  node "$tools/export.cjs" "$cache" 24 "$work/recipe.json" "$work/take.json" Talk 55,167,170,220
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$cache" "$cache/out" 448 7 1 5 1 tousled nape passes
  python "$tools/resolve.py" "$cache/out" "$cache/clean" .05
done
cmp "$work/original/outfit.bin" "$work/current/outfit.bin"
montage "$work"/{original,current}/clean/*.png -tile 4x2 -geometry 352x352+1+1 -quality 96 "$work/nape.jpg"
