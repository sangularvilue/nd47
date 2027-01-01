#!/usr/bin/env bash
# Same 24 cached speech exposures, lighting and camera on both sides.
set -euo pipefail
src=${1:?Reed frames 121 through 144 with a reference sample}
work=${2:?fresh output directory}
mkdir "$work"
tools=tools/character
export OPENBLAS_NUM_THREADS=1
unset CHARACTER_FRAMES
python - "$src" <<'PY'
import json, sys
from pathlib import Path
scene = json.loads((Path(sys.argv[1])/'scene.json').read_text())
assert scene['fps'] == 24 and scene['sourceFrames'] == [0, *range(121,145)]
assert scene['clip']['audio'] == 'cart.ogg'
PY
for side in before after; do
  flags=()
  if [[ $side == after ]]; then flags+=(oral); fi
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$src" "$work/$side" 600 8 1 25 1 tousled mouth "${flags[@]}"
done
python "$tools/crown-resolve.py" "$work"
bash "$tools/orbit-review.sh" "$work/resolved/before" "$work/resolved/after" "$work/resolved"
mv "$work/resolved/orbit.mp4" "$work/oral.mp4"
mv "$work/resolved/orbit.jpg" "$work/oral.jpg"
python "$tools/oral-measure.py" "$src" "$work/before" "$work/after" 600 >"$work/motion.json"
