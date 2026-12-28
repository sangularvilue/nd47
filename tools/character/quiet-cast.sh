#!/usr/bin/env bash
# Run at repository root with the checkout served on port 4173. Use a fresh
# output directory when the rig, recipe, lighting or performance changes.
set -euo pipefail
out=${1:?output directory}
mkdir -p "$out"
shift
if (( !$# )); then set -- {0..9}; fi
for i in "$@"; do
  [[ "$i" =~ ^[0-9]$ ]] || exit 2
  cache="$out/$i"
  if [[ -e "$cache/done" ]]; then continue; fi
  node -e "console.log(JSON.stringify({...require('./assets/character/audition.json')[$i],maturity:1}, null, 2))" > "$out/$i.json"
  node tools/character/export.cjs "$cache" 24 "$out/$i.json" assets/character/quiet-track.json Talk 111,115,123
  blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$cache" "$cache/out" 448 8 0 4 1 tousled passes
  python tools/character/filaments.py "$cache" "$cache/out" "${FILAMENTS_LIB:?compiled filaments.so}" --ss 7 --grain .05 --strength 1.15
  montage "$cache"/out/000{0,1,2,3}.png -tile 4x1 -geometry +0+0 -quality 94 "$out/$i.jpg"
  touch "$cache/done"
done
