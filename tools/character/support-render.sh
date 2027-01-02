#!/usr/bin/env bash
set -euo pipefail
base=${1:?restraint-motion directory}
work=${2:?support-proof directory}
tools=tools/character
for side in before after; do
  take="$base/cache100"
  if [[ $side == after ]]; then take="$work/cache100"; fi
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$take" "$work/$side" 1440 10 11 21 9 tousled mouth
done
montage "$work"/{before,after}/{0011,0020}.png -tile 2x2 -geometry +1+1 -quality 98 "$work/corners.jpg"
