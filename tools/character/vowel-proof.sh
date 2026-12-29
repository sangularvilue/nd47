#!/usr/bin/env bash
# Use the same export and film from reading-proof.sh. Render an isolated
# alternate release, leaving both film and published animation untouched.
set -euo pipefail
work=${1:?reading proof directory}
tools=tools/character
export OPENBLAS_NUM_THREADS=1
node "$tools/vowel-retake.mjs" "$work/vowel.json"
node "$tools/export.cjs" "$work/vowel" 24 "$work/reed.json" "$work/vowel.json" Talk 82,83,84,85,86,87
blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/vowel" "$work/vowel/out" 384 5 0 7 1 tousled passes
python "$tools/filaments.py" "$work/vowel" "$work/vowel/out" "$work/quiet.so" --ss 7 --grain .05 --strength 1.15
montage "$work/movie/passes"/00{82..87}.png "$work/vowel/out"/000{1..6}.png -tile 6x2 -geometry +0+0 -quality 95 "$work/vowel.jpg"
