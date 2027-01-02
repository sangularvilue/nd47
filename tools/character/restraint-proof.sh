#!/usr/bin/env bash
# Use a completed bundle-proof.sh work directory for matched lighting and takes.
set -euo pipefail
base=${1:?section 146 locks directory}
work=${2:?fresh directory}
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
unset CHARACTER_FRAMES CHARACTER_FACE_MODULE
tools=tools/character
mkdir "$work"
for actor in Soren Reed; do
  node -e '
    const r=JSON.parse(require("fs").readFileSync(process.argv[1]))
    const response=r.name==="Soren"?{restraint:100,smileBias:0}:{restraint:10,smileBias:-95}
    console.log(JSON.stringify({...r,...response}))
  ' "$base/$actor.json" >"$work/$actor.json"
  node "$tools/export.cjs" "$work/$actor" 24 "$work/$actor.json" "$base/clip.json" Talk 119,135,211,216
  out="$work/$actor-out"
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/$actor" "$out" 768 12 2 3 1 tousled passes
  python "$tools/filaments.py" "$work/$actor" "$out" "$base/light.so" --ss 6 --grain .04
done
montage "$base/Soren-original/0002.png" "$work/Soren-out/0002.png" "$base/Reed-original/0002.png" "$work/Reed-out/0002.png" -crop 434x358+192+207 -tile 2x2 -geometry +1+1 -quality 98 "$work/restraint.jpg"
montage "$work"/{Reed,Soren}-out/0002.png -tile 2x1 -geometry +1+1 -quality 97 "$work/delivery-pair.jpg"
