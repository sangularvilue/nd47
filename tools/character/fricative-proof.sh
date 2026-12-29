#!/usr/bin/env bash
# Use the same export and film from reading-proof.sh. Render an isolated
# alternate release, leaving both film and published animation untouched.
set -euo pipefail
work=${1:?reading proof directory}
tools=tools/character
export OPENBLAS_NUM_THREADS=1
node "$tools/fricative-retake.mjs" "$work/fricative.json"
node "$tools/export.cjs" "$work/fricative" 24 "$work/reed.json" "$work/fricative.json" Talk 203,204,205,206,207,208
blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/fricative" "$work/fricative/out" 384 5 0 7 1 tousled passes
python "$tools/filaments.py" "$work/fricative" "$work/fricative/out" "$work/quiet.so" --ss 7 --grain .05 --strength 1.15
montage "$work/movie/passes"/0{203..208}.png "$work/fricative/out"/000{1..6}.png -tile 6x2 -geometry +0+0 -quality 95 "$work/fricative.jpg"
montage "$work/movie/passes"/0{203..208}.png "$work/fricative/out"/000{1..6}.png \
  -tile 6x2 -crop 120x86+128+205 -geometry +1+1 "$work/fricative.png"
