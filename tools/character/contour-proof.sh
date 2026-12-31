#!/usr/bin/env bash
# Input is the baked §106 take. Use the same server and HDR as §106.
set -euo pipefail
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
work=${1:?new directory}
track=${2:?take.json}
tools=tools/character
if [[ ${3:-} != --assemble ]]; then
  mkdir "$work"
  node "$tools/contour-web.cjs" "$work/pairs" "$track"
  node "$tools/throat.mjs" "$track" > "$work/contour-throat.json"
fi
for suffix in '' -base; do
  montage "$work/pairs/"{Reed,Mina,Amara,Celia,Niko,Ellis,Lane,Tomas,Imani,Soren}"$suffix.png" \
    -tile 5x2 -geometry +0+0 -quality 95 "$work/contour$suffix.jpg"
done
