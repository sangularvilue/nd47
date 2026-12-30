#!/usr/bin/env bash
# Requires the checkout server on 4173, CHARACTER_HDR, Blender, OIDN and ImageMagick.
set -euo pipefail
work=${1:?new work directory}
mkdir "$work"
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
tools=tools/character
node -e 'console.log(JSON.stringify({...require("./assets/character/audition.json")[0], maturity:1}))' >"$work/reed.json"
node "$tools/attention-track.mjs" "$work/clip.json"
node "$tools/export.cjs" "$work/take" 24 "$work/reed.json" "$work/clip.json" Talk 123,128,136
python "$tools/sclera-check.py" "$work/take" >"$work/check.json"
blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/take" "$work/out" 1920 24 3 4 1 tousled eyes
python "$tools/denoise.py" "$work/out" "$work/clean"
blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/take" "$work/data" 1920 24 3 4 1 tousled eyes passes
python "$tools/resolve.py" "$work/data" "$work/resolved" .05
node "$tools/quiet-web.cjs" "$work/web" --ages Reed Imani Soren
montage "$work/web"/{0,8,9}/115.jpg -tile 3x1 -geometry +1+1 -quality 95 "$work/web.jpg"
