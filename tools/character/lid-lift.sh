#!/usr/bin/env bash
# Run after warning-proof.sh. The reference uses Reed at the original zero setting.
set -euo pipefail
base=${1:?warning proof directory}
out=${2:?fresh output directory}
tools=tools/character
mkdir "$out"
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
node "$tools/lid-weight-audit.mjs" "$base/take.json" --lift >"$out/lid-lift.json"
node -e 'console.log(JSON.stringify({...JSON.parse(require("fs").readFileSync(process.argv[1])),lidWeight:-100}))' "$base/recipe.json" >"$out/raised.json"
node "$tools/export.cjs" "$out/cache" 24 "$out/raised.json" "$base/take.json" Talk 200,217,228,230
cmp "$base/cache/surface8.png" "$out/cache/surface8.png"
for variant in original raised; do
  cache="$base/cache"; frames=151,168,179,181; end=187
  if [[ $variant == raised ]]; then cache="$out/cache"; frames=1,2,3,4; end=5; fi
  CHARACTER_FRAMES="$frames" blender -b -t 1 --python-exit-code 1 -P "$tools/cycles.py" -- "$cache" "$out/$variant" 960 9 1 "$end" 1 tousled eyes passes
  python "$tools/resolve.py" "$out/$variant" "$out/$variant/clean" .05
  convert "$out/$variant/clean/"*.png -append "$out/$variant.png"
done
convert "$out/original.png" "$out/raised.png" +append -quality 97 "$out/lid-lift.jpg"
