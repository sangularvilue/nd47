#!/usr/bin/env bash
# Reuse the matching Flow shot outside the authored expression.
set -euo pipefail
flow=${1:?complete Flow proof directory}
work=${2:?new directory}
reed=${3:?Reed JSON}
so=${4:?compiled filaments library}
tools=tools/character
export OPENBLAS_NUM_THREADS=1 CHARACTER_CPU_CANVAS=1
if [[ ${5:-} != --resume ]]; then
  node "$tools/warmth-track.mjs" "$work.json"
  node "$tools/export.cjs" "$work" 24 "$reed" "$work.json" Talk "$(seq -s, 125 153)"
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work" "$work/out" 384 5 1 30 1 tousled passes
  python "$tools/filaments.py" "$work" "$work/out" "$so" --ss 7 --grain .05 --strength 1.15
fi
python "$tools/warmth-check.py" "$flow" "$work" >"$work/warmth-contact.json"
result="$work/take"
mkdir -p "$result/movie/passes"
ln -s "$(realpath "$flow/speech")" "$result/speech"
ln -s "$(realpath "$flow/movie/tousled.mp4")" "$result/movie/tousled.mp4"
for i in {50..235}; do
  f=$(printf '%04d' "$i")
  source="$flow/movie/passes/$f"
  if ((i>=125 && i<=153)); then source="$work/out/$(printf '%04d' "$((i-124))")"; fi
  for ext in png exr; do
    ln -s "$(realpath -e "$source.$ext")" "$result/movie/passes/$f.$ext"
  done
done
# Only the head transforms are read from the full scene by hair_light.py.
bash "$tools/hair-light-proof.sh" "$result" "$result/light"
montage "$flow/light/frames"/{0130,0136,0140,0145}.png "$result/light/frames"/{0130,0136,0140,0145}.png \
  -tile 4x2 -geometry +1+1 "$work/warmth.png"
