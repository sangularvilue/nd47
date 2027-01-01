#!/usr/bin/env bash
# Reuse the performance from profile-proof.sh. Render the widest audition mouth.
set -euo pipefail
work=${1:?profile study folder}
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
unset CHARACTER_FRAMES CHARACTER_FACE_MODULE
tools=tools/character
for value in 0 100; do
  node -p "JSON.stringify({...require('./assets/character/audition.json').find(r=>r.name==='Imani'),maturity:1,lipFullness:$value})" >"$work/Imani$value.json"
  node "$tools/export.cjs" "$work/ImaniCache$value" 24 "$work/Imani$value.json" "$work/clip.json" Talk 119,135,211,216
  CHARACTER_FRAMES=2,4 blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/ImaniCache$value" "$work/Imani$value" 960 16 1 5 1 tousled mouth
done
python "$tools/profile-check.py" "$work/ImaniCache0" "$work/ImaniCache100"
montage "$work"/Imani{0,100}/000{2,4}.png -tile 2x2 -geometry +1+1 -quality 98 "$work/transfer.jpg"
