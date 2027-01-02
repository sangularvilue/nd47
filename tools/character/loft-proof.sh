#!/usr/bin/env bash
# Reuse the §160 caches and §162 soft resolves as fixed comparison frames.
set -euo pipefail
base=${1:?layers folder}
out=${2:?sheen folder}
t=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1 CHARACTER_STRAIN=1
unset CHARACTER_FACE_MODULE CHARACTER_FRAMES CHARACTER_LINEAR CHARACTER_LASH_DETAIL
for a in Imani Celia; do
  d="$out/$a"
  if [[ ${3:-} != --assemble ]]; then
    node -e 'const fs=require("fs");const r=JSON.parse(fs.readFileSync(process.argv[1]));console.log(JSON.stringify({...r,crownBreak:100}))' "$base/$a-100.json" >"$d/actor.json"
    node "$t/export.cjs" "$d/cache" 24 "$d/actor.json" "$base/clip.json" Talk 119,135,211,216
    blender -b -t 2 --python-exit-code 1 -P "$t/cycles.py" -- "$d/cache" "$d/passes" 768 12 2 3 1 tousled passes
    python "$t/filaments.py" "$d/cache" "$d/passes" "$base/light.so" --grain .04 --lash-detail --shoulder
  fi
  montage "$d/0002.png" "$d/passes/0002.png" -tile 2x1 -geometry +0+0 \
    -define webp:lossless=true "$out/loft-${a,,}.webp"
  python "$t/loft-check.py" "$base/$a-100-cache" "$d/cache" "$base/$a-100/0002.exr" "$d/passes/0002.exr"
done
