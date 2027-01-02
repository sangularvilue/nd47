#!/usr/bin/env bash
# §152 transfer at 87708a4 supplies the control and the exact performance.
set -euo pipefail
base=${1:?section 152 transfer}
work=${2:?new directory}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
unset CHARACTER_FACE_MODULE CHARACTER_FRAMES
if [[ ${3:-} != --assemble ]]; then
  mkdir "$work"
  for value in 0 1; do
    CHARACTER_STRAIN=$value node "$tools/export.cjs" "$work/cache$value" 24 "$base/100.json" "$base/clip.json" Talk 119,135,211,216
    if (( value )); then
      python "$tools/strain-test.py" "$work/cache1" "$work/cache0" "$base/cache0"
    else
      python "$tools/weathering-check.py" "$base/cache0" "$work/cache0"
    fi
    blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/cache$value" "$work/out$value" 896 16 2 3 1 tousled expression passes
    python "$tools/resolve.py" "$work/out$value" "$work/$value" .04
  done
fi
montage "$base/100/0002.png" "$work"/{0,1}/0002.png -tile 3x1 -geometry +1+1 -quality 96 "$work/strain.jpg"
