#!/usr/bin/env bash
# Match §154 on a 1280 sensor, then inspect the blink on a 960 sensor.
set -euo pipefail
b=${1:?new output directory}
t=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1 CHARACTER_STRAIN=1
unset CHARACTER_FACE_MODULE CHARACTER_FRAMES CHARACTER_LINEAR CHARACTER_LASH_DETAIL
if [[ ${2:-} != --assemble ]]; then
  mkdir "$b"
  node "$t/warning-track.mjs" "$b/clip.json" 100 100 100 100
  node -e 'let r=require("./assets/character/ages.json").find(r=>r.name==="Imani");console.log(JSON.stringify({...r,weathering:100}))' >"$b/actor.json"
  node "$t/export.cjs" "$b/cache" 24 "$b/actor.json" "$b/clip.json" Talk 119,120,121,122,123,124,125,126,127,128,129,135
  for choice in fan base; do
    opt=()
    if [[ $choice == fan ]]; then opt=(fan); fi
    blender -b -t 2 --python-exit-code 1 -P "$t/cycles.py" -- "$b/cache" "$b/$choice" 1280 16 12 13 1 tousled eyes passes "${opt[@]}"
  done
  blender -b -t 2 --python-exit-code 1 -P "$t/cycles.py" -- "$b/cache" "$b/blink" 960 8 1 12 1 tousled eyes passes fan
fi
for name in base fan blink; do
  python "$t/resolve.py" "$b/$name" "$b/$name-png" .04
done
for name in fan blink; do
  CHARACTER_LASH_DETAIL=1 python "$t/resolve.py" "$b/$name" "$b/$name-detail" .04
done
python "$t/fan-report.py" "$b"
montage "$b"/{base-png,fan-png,fan-detail}/0012.png -tile 1x3 -crop 456x135+28+12 -geometry +1+1 "$b/fan.png"
ffmpeg -v error -y -framerate 8 -start_number 1 -i "$b/blink-png/%04d.png" -framerate 8 -start_number 1 -i "$b/blink-detail/%04d.png" \
  -filter_complex '[0:v][1:v]vstack,loop=loop=2:size=11:start=0,setpts=N/(8*TB),fps=24' -an -c:v libx264 -crf 12 -pix_fmt yuv420p -movflags +faststart "$b/fan.mp4"
