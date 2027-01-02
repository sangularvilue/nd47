#!/usr/bin/env bash
# One second of licensed speech followed by a silent half-speed replay.
set -euo pipefail
work=${1:?fresh output directory}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1 CHARACTER_STRAIN=1
unset CHARACTER_FACE_MODULE CHARACTER_FRAMES
if [[ ${2:-} != --assemble ]]; then
  mkdir "$work"
  node "$tools/warning-track.mjs" "$work/clip.json" 100 100 100 100
  node -e 'const r=require("./assets/character/ages.json").find(r=>r.name==="Imani"); console.log(JSON.stringify({...r,weathering:100}))' >"$work/actor.json"
  node "$tools/export.cjs" "$work/cache" 24 "$work/actor.json" "$work/clip.json" Talk "$(seq -s, 204 227)"
  python "$tools/strain-test.py" "$work/cache"
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/cache" "$work/out" 544 5 1 25 1 tousled expression passes
  python "$tools/resolve.py" "$work/out" "$work/png" .04
fi
ffmpeg -y -v error -framerate 24 -start_number 1 -i "$work/png/%04d.png" -ss 8.5 -t 1 -i assets/character/cart.ogg \
  -filter_complex '[0:v]split[a][b];[b]setpts=2*(PTS-STARTPTS),tpad=stop=1:stop_mode=clone,fps=24[s];[a][s]concat=n=2:v=1:a=0,fps=24,pad=ceil(iw/2)*2:ceil(ih/2)*2[v];[1:a]apad=whole_dur=3[voice]' \
  -map '[v]' -map '[voice]' -t 3 -c:v libx264 -pix_fmt yuv420p -crf 13 -c:a aac -b:a 160k -movflags +faststart "$work/strain.mp4"
