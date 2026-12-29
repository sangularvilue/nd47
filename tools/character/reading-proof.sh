#!/usr/bin/env bash
# Run at repository root with the checkout served locally on 4173.
# Pass a new work directory. For interrupted Cycles runs keep the work
# directory, inputs and source checkout unchanged and add --resume.
set -euo pipefail
work=${1:?work directory}
tools=tools/character
assets=assets/character
if [[ ${2:-} != --resume ]]; then
  mkdir "$work"
  node -e "console.log(JSON.stringify({...require('./$assets/audition.json')[0],maturity:1}, null, 2))" > "$work/reed.json"
  node "$tools/export.cjs" "$work/speech" 24 "$work/reed.json" "$assets/${READING_TAKE:-quiet}-track.json" Talk
  g++ -O3 -shared -fPIC -std=c++17 "$tools/filaments.cpp" -o "$work/quiet.so"
fi
python "$tools/speech.py" "$work/speech" "$work/movie" --look tousled --samples 5 --grain .05 --filaments "$work/quiet.so"
python "$tools/eye_motion.py" "$work/speech" "$work/movie/passes" > "$work/eyes.json"
montage "$work/movie/passes"/{0052,0083,0085,0111,0115,0123,0133,0155,0220}.png \
  -tile 3x3 -geometry +0+0 -quality 95 "$work/poses.jpg"
# Optional full export from b7f8101, before the mouth retakes (§69).
if [[ -n ${BROW_CACHE:-} ]]; then
  python "$tools/smile-motion.py" "$BROW_CACHE" "$work/speech" --reading > "$work/motion.json"
fi
