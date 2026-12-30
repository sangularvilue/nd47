#!/usr/bin/env bash
# Reuse chamber-proof.sh outputs. The two optical terms share a pose and shutter.
set -euo pipefail
work=${1:?completed chamber study directory}
tools=tools/character
export OPENBLAS_NUM_THREADS=1
for mode in reflect transmit; do
    blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/take" "$work/$mode" \
        960 8 1 25 1 tousled eyes passes chamber "$mode"
done
bash "$tools/reflection-review.sh" "$work/take" "$work/flat-motion/clean" \
    "$work/chamber-motion/clean" "$work/reflect" "$work/transmit" "$work/paired"
