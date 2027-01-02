#!/usr/bin/env bash
set -euo pipefail
base=${1:?locks directory}
work=${2:?fresh directory}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
unset CHARACTER_FACE_MODULE CHARACTER_FRAMES
if [[ ${3:-} != --assemble ]]; then
  mkdir "$work"
  for value in 0 100; do
    node -e 'const r=JSON.parse(require("fs").readFileSync(process.argv[1])); console.log(JSON.stringify({...r,restraint:Number(process.argv[2])}))' "$base/Soren.json" "$value" >"$work/$value.json"
    node "$tools/export.cjs" "$work/cache$value" 24 "$work/$value.json" "$base/clip.json" Talk "$(seq -s, 120 143)"
    blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/cache$value" "$work/out$value" 480 4 1 25 1 tousled expression passes
    python "$tools/resolve.py" "$work/out$value" "$work/$value" .04
  done
fi
ffmpeg -y -v error -framerate 24 -start_number 1 -i "$work/0/%04d.png" -framerate 24 -start_number 1 -i "$work/100/%04d.png" -ss 5 -t 1 -i assets/character/cart.ogg \
  -filter_complex '[0:v][1:v]hstack,split[a][b];[b]setpts=2*(PTS-STARTPTS),tpad=stop=1:stop_mode=clone,fps=24[s];[a][s]concat=n=2:v=1:a=0,fps=24[v];[2:a]apad=whole_dur=3[voice]' \
  -map '[v]' -map '[voice]' -t 3 -c:v libx264 -pix_fmt yuv420p -crf 13 -c:a aac -b:a 160k -movflags +faststart "$work/restraint.mp4"
