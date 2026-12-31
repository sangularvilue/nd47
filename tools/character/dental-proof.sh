#!/usr/bin/env bash
# Inputs are §102's sparse export and an empty study directory.
set -euo pipefail
src=${1:?diction film cache}
out=${2:?fresh output directory}
mkdir "$out"
mkdir "$out/cache"
for f in "$src"/*.png "$src"/*.bin;do ln -s "$(realpath -e "$f")" "$out/cache/";done
python - "$src" "$out" <<'PY'
from pathlib import Path
import json,sys
source,out = map(Path,sys.argv[1:])
data=json.loads((source/'scene.json').read_text())
assert data['sourceFrames']==[0,*range(121,145)] and data['recipe'].get('dentalShade',0)==0
data['recipe']['dentalShade']=100
(out/'cache/scene.json').write_text(json.dumps(data,separators=(',',':')))
PY
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
for variant in original enamel;do
    cache=$src
    if [[ "$variant" == enamel ]];then cache="$out/cache";fi
    CHARACTER_FRAMES=13,15,17,21 blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$cache" "$out/$variant" 1024 24 1 25 1 tousled mouth
done
montage "$out"/{original,enamel}/{0013,0015,0017,0021}.png -tile 4x2 -geometry +1+1 -quality 95 "$out/dental.jpg"
node tools/character/dental-ui.cjs "$out/web"
montage "$out"/web/web-{0,100}.png -tile 2x1 -crop 238x108+307+448 -geometry +1+1 "$out/dental-web.png"
