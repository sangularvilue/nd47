#!/usr/bin/env bash
# Fresh folder with §130 portrait environment and studio server.
set -euo pipefail
work=${1:?fresh output directory}
mkdir "$work"
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
unset CHARACTER_FRAMES CHARACTER_FACE_MODULE
tools=tools/character
node "$tools/warning-track.mjs" "$work/clip.json" 100 100 100 100
node "$tools/tension-audit.mjs" "$work/clip.json" --profile >"$work/profile.json"
for value in 0 100; do
  node -p "JSON.stringify({...require('./assets/character/audition.json').find(r=>r.name==='Reed'),maturity:1,lipFullness:$value})" >"$work/$value.json"
  node "$tools/export.cjs" "$work/cache$value" 24 "$work/$value.json" "$work/clip.json" Talk 119,135,211,216
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/cache$value" "$work/out$value" 1280 24 1 5 1 tousled mouth
done
python "$tools/profile-check.py" "$work/cache0" "$work/cache100"
montage "$work"/out{0,100}/000{1..4}.png -crop 352x190+55+65 -tile 4x2 -geometry +1+1 -quality 98 "$work/profile.jpg"
