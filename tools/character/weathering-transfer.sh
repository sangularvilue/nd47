#!/usr/bin/env bash
# Compare skin on a second senior in the same reading.
set -euo pipefail
work=${1:?fresh directory}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
unset CHARACTER_FACE_MODULE CHARACTER_FRAMES
mkdir "$work"
node "$tools/warning-track.mjs" "$work/clip.json" 100 100 100 100
for value in 0 100; do
  node -e 'const r=require("./assets/character/ages.json").find(r=>r.name==="Imani"); console.log(JSON.stringify({...r, weathering:+process.argv[1]}))' "$value" >"$work/$value.json"
  node "$tools/export.cjs" "$work/cache$value" 24 "$work/$value.json" "$work/clip.json" Talk 119,135,211,216
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/cache$value" "$work/out$value" 896 16 2 3 1 tousled expression passes
  python "$tools/resolve.py" "$work/out$value" "$work/$value" .04
done
montage "$work"/{0,100}/0002.png -tile 2x1 -geometry +1+1 -quality 96 "$work/weathering-transfer.jpg"
