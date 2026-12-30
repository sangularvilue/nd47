#!/usr/bin/env bash
# First argument is the complete Story reading-proof directory.
set -euo pipefail
old=${1:?Story directory}
work=${2:?new performance directory}
tools=tools/character
export OPENBLAS_NUM_THREADS=1
mkdir -p "$work"
if [[ ${3:-} != --resume ]]; then
  node "$tools/export.cjs" "$work/speech" 24 "$old/reed.json" assets/character/flow-track.json Talk
  g++ -O3 -shared -fPIC -std=c++17 "$tools/filaments.cpp" -o "$work/curves.so"
fi
python "$tools/speech.py" "$work/speech" "$work/movie" --look tousled --samples 5 --grain .05 \
  --filaments "$work/curves.so" --reuse "$old/speech" "$old/movie"
python "$tools/eye_motion.py" "$work/speech" "$work/movie/passes" >"$work/eyes.json"
bash "$tools/hair-light-proof.sh" "$work" "$work/light"
