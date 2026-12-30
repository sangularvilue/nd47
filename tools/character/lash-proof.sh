#!/usr/bin/env bash
# Use the full-resolution enabled film cache created by orbit-proof.sh.
set -euo pipefail
work=${1:?orbit study directory}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
python "$tools/lash-guides.py" "$work/95" "$work/lash-gold.bin"
node "$tools/lash-parity.mjs" "$work/95" "$work/lash-gold.bin" >"$work/lash-parity.json"
node "$tools/lash-web.cjs" "$work/lash" "$work/track.json"
montage "$work/lash"/{strip,lash}-{123,128,136}.png -tile 3x2 -geometry +1+1 "$work/lash-web.png"
