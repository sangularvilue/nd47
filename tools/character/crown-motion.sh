#!/usr/bin/env bash
# The actual 24 consecutive Cycles exposures. Use even cropped dimensions for h264.
set -euo pipefail
prev=${1:?section 102 cache}
next=${2:?rounded crown cache}
work=${3:?output directory}
mkdir -p "$work"
for state in before after; do
    src=$prev
    if [[ "$state" == after ]]; then src=$next; fi
    blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$src" "$work/$state" 600 8 1 25 1 tousled mouth
done
bash tools/character/orbit-review.sh "$work/before" "$work/after" "$work"
mv "$work/orbit.mp4" "$work/crown.mp4"
python tools/character/crown-resolve.py "$work"
bash tools/character/orbit-review.sh "$work/resolved/before" "$work/resolved/after" "$work/resolved"
mv "$work/resolved/orbit.mp4" "$work/resolved/crown.mp4"
