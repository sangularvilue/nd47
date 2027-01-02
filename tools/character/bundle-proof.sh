#!/usr/bin/env bash
set -euo pipefail
work=${1:?fresh folder}
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
unset CHARACTER_FRAMES CHARACTER_FACE_MODULE
tools=tools/character
assemble() {
  python "$tools/bundle-check.py" "$work" >"$work/bundle.json"
  montage "$work"/{Reed,Soren}-{original,bundled}/0002.png -crop 528x322+145+4 -tile 2x2 -geometry +1+1 -quality 98 "$work/bundle.jpg"
  montage "$work"/{Reed,Soren}-bundled/0002.png -tile 2x1 -geometry +1+1 -quality 97 "$work/portraits.jpg"
  python "$tools/bundle-check.py" "$work" Reed --variant relaxed >"$work/relaxed.json"
  montage "$work"/Reed-{original,relaxed,bundled}/0002.png -crop 528x322+145+4 -tile 3x1 -geometry +1+1 -quality 98 "$work/relaxed.jpg"
}
if [[ ${2:-} == --assemble ]]; then
  assemble
  exit 0
fi
mkdir "$work"
g++ -O3 -shared -fPIC -std=c++17 "$tools/filaments.cpp" -o "$work/light.so"
node "$tools/warning-track.mjs" "$work/clip.json" 100 100 100 100
for actor in Reed Soren; do
  node -e '
    const cast=require("./assets/character/audition.json"), r=cast[0]
    const actor={...cast.find(a=>a.name===process.argv[1]), maturity:1,lipFullness:100}
    for(const key of "cut length part fade curl volume flow wisps separation".split(" ")) actor[key]=r[key]
    console.log(JSON.stringify(actor))
  ' "$actor" >"$work/$actor.json"
  node "$tools/export.cjs" "$work/$actor" 24 "$work/$actor.json" "$work/clip.json" Talk 119,135,211,216
  modes=(original bundled)
  if [[ $actor == Reed ]]; then modes+=(relaxed); fi
  for mode in "${modes[@]}"; do
    out="$work/$actor-$mode"
    flags=(tousled passes)
    if [[ $mode != original ]]; then flags+=("$mode"); fi
    blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/$actor" "$out" 768 12 2 3 1 "${flags[@]}"
    python "$tools/filaments.py" "$work/$actor" "$out" "$work/light.so" --ss 6 --grain .04
  done
done
assemble
