#!/usr/bin/env bash
# Run at repository root with the Studio server on 4173 and CHARACTER_HDR set.
set -euo pipefail
b=${1:?fresh directory for renders}
t=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1 CHARACTER_STRAIN=1
unset CHARACTER_FACE_MODULE CHARACTER_FRAMES CHARACTER_LINEAR CHARACTER_LASH_DETAIL
if [[ ${2:-} != --assemble ]]; then
  mkdir "$b"
  node "$t/warning-track.mjs" "$b/clip.json" 100 100 100 100
  g++ -O3 -shared -fPIC -std=c++17 "$t/filaments.cpp" -o "$b/light.so"
fi
for actor in Imani Celia; do
  if [[ ${2:-} != --assemble ]]; then
    for amount in 0 100; do
      root="$b/$actor-$amount"
      node -e '
        const name=process.argv[1], r=require("./assets/character/ages.json").find(a=>a.name===name);
        console.log(JSON.stringify({...r, lashFan:100, weathering:name==="Imani"?100:0, frontLayers:+process.argv[2]}))
      ' "$actor" "$amount" >"$root.json"
      node "$t/export.cjs" "$root-cache" 24 "$root.json" "$b/clip.json" Talk 119,135,211,216
      blender -b -t 2 --python-exit-code 1 -P "$t/cycles.py" -- "$root-cache" "$root" 768 12 2 3 1 tousled passes
      python "$t/filaments.py" "$root-cache" "$root" "$b/light.so" --ss 6 --grain .04 --lash-detail
    done
  fi
  python "$t/layers-check.py" "$b/$actor-0-cache" "$b/$actor-100-cache"
  montage "$b/$actor-0/0002.png" "$b/$actor-100/0002.png" -tile 2x1 -geometry +1+1 \
    -background '#141919' -sampling-factor 4:4:4 -quality 96 "$b/layers-${actor,,}.jpg"
done
