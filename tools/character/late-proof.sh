#!/usr/bin/env bash
set -euo pipefail
work=${1:?fresh directory}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
unset CHARACTER_FACE_MODULE CHARACTER_FRAMES
mkdir "$work"
g++ -O3 -shared -fPIC -std=c++17 "$tools/filaments.cpp" -o "$work/light.so"
node "$tools/warning-track.mjs" "$work/clip.json" 100 100 100 100
node "$tools/export.cjs" "$work/cache" 24 assets/character/soren-late.json "$work/clip.json" Talk 119,135,211,216
blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/cache" "$work/out" 768 12 2 3 1 tousled passes
python "$tools/filaments.py" "$work/cache" "$work/out" "$work/light.so" --ss 6 --grain .04
