#!/usr/bin/env bash
# Use the complete layers-proof.sh render folder as input.
set -euo pipefail
base=${1:?layers directory}
out=${2:?output directory}
t=tools/character
export OPENBLAS_NUM_THREADS=1
mkdir -p "$out"
for name in Celia Imani; do
  p="$base/$name-100"
  if [[ ${3:-} != --assemble ]]; then
    python "$t/filaments.py" "$p-cache" "$p" "$base/light.so" --ss 6 --grain .04 \
      --lash-detail --shoulder --out "$out/$name"
  fi
  montage "$p/0002.png" "$out/$name/0002.png" -tile 2x1 -geometry +0+0 \
    -define webp:lossless=true "$out/sheen-${name,,}.webp"
done
python "$t/sheen-check.py" "$base" "$out" >"$out/sheen.json"
