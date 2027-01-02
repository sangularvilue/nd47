#!/usr/bin/env bash
# Use the §153 film cache with animated creases. Render one change per crop.
set -euo pipefail
src=${1:?strain proof cache1}
work=${2:?fresh output directory}
tools=tools/character
export OPENBLAS_NUM_THREADS=1
unset CHARACTER_FRAMES
mkdir "$work"
python - "$src" "$work" <<'PY'
import json
from pathlib import Path
import sys
src, work = map(Path, sys.argv[1:])
data = json.loads((src/'scene.json').read_text())
assert data['sourceFrames'][2] == 135 and data['recipe']['dentalShade'] == 0
copy = work/'shade'
copy.mkdir()
for f in src.iterdir():
    if f.name != 'scene.json':
        (copy/f.name).symlink_to(f.resolve())
data['recipe']['dentalShade'] = 70
(copy/'scene.json').write_text(json.dumps(data, separators=(',', ':')))
PY
render() {
  local cache=$1 name=$2 region=$3
  shift 3
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$cache" "$work/$name-exr" 1280 16 2 3 1 tousled "$region" passes "$@"
  python "$tools/resolve.py" "$work/$name-exr" "$work/$name" .04
}
render "$src" control mouth
render "$work/shade" shaded mouth
montage "$work"/{control,shaded}/0002.png -tile 2x1 -geometry +1+1 -quality 97 "$work/teeth.jpg"
render "$src" lid eyes
render "$src" thin eyes thinrim
montage "$work"/{lid,thin}/0002.png -tile 2x1 -geometry +1+1 -quality 97 "$work/lid.jpg"
