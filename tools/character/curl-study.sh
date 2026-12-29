#!/usr/bin/env bash
# Use the same version on localhost:4173 as in the checkout. See HANDOFF §82.
set -euo pipefail
out=${1:?new output directory}
mkdir "$out"
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
g++ -O3 -shared -fPIC -std=c++17 tools/character/filaments.cpp -o "$out/curl.so"
for i in 8 6; do
  node -e "console.log(JSON.stringify({...require('./assets/character/audition.json')[$i],maturity:1}))" > "$out/$i.json"
  node tools/character/export.cjs "$out/$i" 24 "$out/$i.json" assets/character/quiet-track.json Talk 115
  blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$out/$i" "$out/$i/out" 512 10 1 2 1 tousled passes
  python tools/character/filaments.py "$out/$i" "$out/$i/out" "$out/curl.so" --ss 7 --grain .05 --strength 1.15
done
node tools/character/head-sheet.cjs "$out/imani.png" Imani
