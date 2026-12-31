#!/usr/bin/env bash
# Run with §96 dependencies, CHARACTER_HDR and a checkout served at 4173.
set -euo pipefail
work=${1:?fresh work directory}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
if [[ ${2:-} != --assemble ]]; then
  mkdir "$work"
  node -e 'console.log(JSON.stringify({...require("./assets/character/audition.json")[0],maturity:1,eyeSmile:95}))' > "$work/recipe.json"
  node "$tools/warning-track.mjs" "$work/before.json" 0
  node "$tools/warning-track.mjs" "$work/take.json"
  node "$tools/warning-audit.mjs" "$work/before.json" "$work/take.json" > "$work/actors.json"
  node "$tools/export.cjs" "$work/cache" 24 "$work/recipe.json" "$work/take.json" Talk "$(seq -s, 50 235)"
  g++ -O3 -shared -fPIC -std=c++17 "$tools/filaments.cpp" -o "$work/light.so"
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/cache" "$work/out" 384 5 1 187 1 tousled passes
  python "$tools/filaments.py" "$work/cache" "$work/out" "$work/light.so" --ss 7 --grain .05 --strength 1.15
fi
python "$tools/warning-finish.py" "$work" >"$work/warning-contact.json"
ffmpeg -loglevel error -framerate 24 -start_number 50 -i "$work/frames/%04d.png" \
  -i docs/character/evidence/inflection-reading.mp4 -map 0:v -map 1:a -c:v libx264 -crf 15 \
  -pix_fmt yuv420p -c:a copy -movflags +faststart "$work/warning-reading.mp4"
montage "$work/frames/"{0192,0199,0207,0211,0217,0221,0228,0234}.png \
  -tile 4x2 -crop 264x218+64+74 -geometry +1+1 -quality 97 "$work/warning.jpg"
