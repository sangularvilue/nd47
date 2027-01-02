#!/usr/bin/env bash
set -euo pipefail
base=${1:?section 148 delivery directory}
work=${2:?fresh output}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
unset CHARACTER_FACE_MODULE CHARACTER_FRAMES
mkdir "$work"
g++ -O3 -shared -fPIC -std=c++17 "$tools/filaments.cpp" -o "$work/light.so"
node "$tools/warning-track.mjs" "$work/clip.json" 100 100 100 100
node -e 'console.log(JSON.stringify({...JSON.parse(require("fs").readFileSync(process.argv[1])),weathering:100}))' "$base/Soren.json" >"$work/Soren.json"
node "$tools/export.cjs" "$work/Soren" 24 "$work/Soren.json" "$work/clip.json" Talk 119,135,211,216
blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/Soren" "$work/out" 768 12 2 3 1 tousled passes
python "$tools/filaments.py" "$work/Soren" "$work/out" "$work/light.so" --ss 6 --grain .04
montage "$base/Soren-out/0002.png" "$work/out/0002.png" -crop 510x510+155+115 -tile 2x1 -geometry +1+1 -quality 96 "$work/weathering.jpg"
