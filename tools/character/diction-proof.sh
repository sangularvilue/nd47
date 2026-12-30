#!/usr/bin/env bash
# Serve the checkout on 4173. Requires the §95 study cache.
set -euo pipefail
previous=${1:?§95 attention directory with take/light}
work=${2:?fresh directory}
mkdir "$work"
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
node "$tools/attention-track.mjs" "$work/attention.json"
node "$tools/diction-track.mjs" "$work/attention.json" "$work/show.json"
node "$tools/show-audit.cjs" "$work/attention.json" "$work/show.json" >"$work/measurements.json"
g++ -O3 -shared -fPIC -std=c++17 "$tools/filaments.cpp" -o "$work/light.so"
cache="$work/film"
node -e 'console.log(JSON.stringify({...require("./assets/character/audition.json")[0],maturity:1,eyeSmile:0}))' >"$work/recipe.json"
node "$tools/export.cjs" "$cache" 24 "$work/recipe.json" "$work/show.json" Talk "$(seq -s, 121 144)"
CHARACTER_FRAMES=11,12,13,14,15,16,17,18,20,21,22 blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$cache" "$work/full" 384 5 1 25 1 tousled passes
python "$tools/filaments.py" "$cache" "$work/full" "$work/light.so" --ss 7 --grain .05 --strength 1.15
python "$tools/diction-assemble.py" "$previous" "$cache" "$work/full" "$work/reading" >"$work/assembly.json"
ffmpeg -v error -framerate 24 -start_number 50 -i "$work/reading/frames/%04d.png" \
    -i "$previous/take/light/story-light.mp4" -map 0:v -map 1:a -c:v libx264 -crf 15 \
    -pix_fmt yuv420p -c:a copy -movflags +faststart "$work/diction-reading.mp4"
bash "$tools/diction-review.sh" "$previous" "$work"
