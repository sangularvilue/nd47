#!/usr/bin/env bash
# Render the same saved recipe at two points in the line, with a held
# camera origin. Reclaim temporary Cycles passes after each successful pair.
set -euo pipefail
work=${1:?contour proof directory}
track=${2:?take.json}
actor=${3:-Soren}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
g++ -O3 -shared -fPIC -std=c++17 "$tools/filaments.cpp" -o "$work/light.so"
for name in "$actor-base" "$actor"; do
  tmp=$(mktemp -d "$work/film.XXXXXX")
  node "$tools/export.cjs" "$tmp/cache" 24 "$work/pairs/$name.json" "$track" Talk 115,165
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$tmp/cache" "$tmp/out" 384 6 1 3 1 tousled passes
  python "$tools/filaments.py" "$tmp/cache" "$tmp/out" "$work/light.so" --ss 7 --grain .05 --strength 1.15
  cp "$tmp/out/0001.png" "$work/$name-115.png"
  cp "$tmp/out/0002.png" "$work/$name-165.png"
  rm -r -- "$tmp"
done
montage "$work/$actor"{-base,}-{115,165}.png -tile 2x2 -geometry +1+1 -background '#202529' -quality 96 "$work/contour-$actor.jpg"
