#!/usr/bin/env bash
# Use the §102 shot with scene.json, §103 shade comparisons and a fresh work directory.
set -euo pipefail
previous=${1:?§102 film export}
shade=${2:?§103 study}
work=${3:?fresh output path}
mkdir "$work"
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
python - "$previous" "$work" <<'PY'
from pathlib import Path
import json,sys
src,out = map(Path,sys.argv[1:])
scene = json.loads((src/'scene.json').read_text())
(out/'recipe.json').write_text(json.dumps(dict(scene['recipe'], dentalShade=100, crownRound=100)))
(out/'track.json').write_text(json.dumps(scene['clip']))
PY
node tools/character/export.cjs "$work/cache" 24 "$work/recipe.json" "$work/track.json" Talk "$(seq -s, 121 144)"
python tools/character/crown-check.py "$previous" "$work/cache" >"$work/incisors.json"
node tools/character/crown-cast.cjs "$work/cache" >"$work/incisors-cast.json"
CHARACTER_FRAMES=13,15,17,21 blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$work/cache" "$work/rounded" 1024 24 1 25 1 tousled mouth
montage "$shade"/{original,enamel}/{0013,0015,0017,0021}.png "$work"/rounded/{0013,0015,0017,0021}.png \
    -tile 4x3 -geometry +1+1 -quality 95 "$work/incisors.jpg"
bash tools/character/crown-motion.sh "$previous" "$work/cache" "$work/compare"
