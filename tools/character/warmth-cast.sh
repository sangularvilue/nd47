#!/usr/bin/env bash
# Render the same authored beat on two other actors, one cache at a time.
set -euo pipefail
work=${1:?warmth-proof directory}
so=${2:?compiled filaments}
export OPENBLAS_NUM_THREADS=1 CHARACTER_CPU_CANVAS=1
for actor in Imani Soren; do
  cache=$(mktemp -d "$work/portrait.XXXXXX")
  node -e "const r=require('./assets/character/audition.json').find(r=>r.name===process.argv[1]); console.log(JSON.stringify({...r,maturity:1}))" "$actor" >"$cache/actor.json"
  node tools/character/export.cjs "$cache" 24 "$cache/actor.json" "$work.json" Talk 124,136,154
  blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$cache" "$cache/out" 384 5 1 4 1 tousled passes
  python tools/character/filaments.py "$cache" "$cache/out" "$so" --ss 7 --grain .05 --strength 1.15
  montage "$cache"/out/000{1..3}.png -tile 3x1 -geometry +1+1 "$work/$actor.png"
  find "$cache" -depth -delete
done
montage "$work/take/movie/passes"/{0124,0136,0154}.png -tile 3x1 -geometry +1+1 "$work/Reed.png"
montage "$work"/{Reed,Imani,Soren}.png -tile 1x3 -geometry +0+0 "$work/warmth-cast.png"
