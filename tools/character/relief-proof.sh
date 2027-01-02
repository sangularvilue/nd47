#!/usr/bin/env bash
# Isolate only the post-denoise relief signal, leaving the shader bump enabled.
set -euo pipefail
base=${1:?layers folder}
out=${2:?sheen folder}
export OPENBLAS_NUM_THREADS=1
for name in Celia Imani; do
  p="$base/$name-100"
  d="$out/$name"
  python tools/character/filaments.py "$p-cache" "$p" "$base/light.so" --grain .04 \
    --lash-detail --shoulder --skin-relief 0 --out "$d/flat"
  montage "$d/0002.png" "$d/flat/0002.png" -tile 2x1 -crop 320x348+214+201 -geometry +0+0 \
    -define webp:lossless=true "$out/relief-${name,,}.webp"
done
