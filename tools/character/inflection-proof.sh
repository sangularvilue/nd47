#!/usr/bin/env bash
# Start with the complete §91 Flow, §95 attention and §102 diction studies.
set -euo pipefail
flow=${1:?Flow path}
attention=${2:?Look back path}
diction=${3:?Upper lip path}
work=${4:?new output path}
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
tools=tools/character
if [[ ${5:-} != --assemble ]];then
  mkdir "$work"
  node "$tools/inflection-track.mjs" "$diction/show.json" "$work/take.json"
  node "$tools/export.cjs" "$work/cache" 24 "$diction/recipe.json" "$work/take.json" Talk "$(seq -s, 160 183)"
  node "$tools/inflection-baseline.cjs" "$work" "$diction/show.json"
  g++ -O3 -shared -fPIC -std=c++17 "$tools/filaments.cpp" -o "$work/light.so"
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/cache" "$work/out" 384 5 2 23 1 tousled passes
  python "$tools/filaments.py" "$work/cache" "$work/out" "$work/light.so" --ss 7 --grain .05 --strength 1.15
fi
python "$tools/inflection-assemble.py" "$flow" "$attention" "$diction" "$work" >"$work/inflection.json"
ffmpeg -v error -framerate 24 -start_number 50 -i "$work/reading/frames/%04d.png" \
    -i "$diction/diction-reading.mp4" -map 0:v -map 1:a -c:v libx264 -crf 15 \
    -pix_fmt yuv420p -c:a copy -movflags +faststart "$work/inflection-reading.mp4"
montage "$diction/reading/frames"/{0161,0165,0169,0173,0181}.png "$work/reading/frames"/{0161,0165,0169,0173,0181}.png \
    -tile 5x2 -crop 230x140+80+85 -geometry +1+1 -quality 96 "$work/inflection.jpg"
ffmpeg -v error -i "$diction/diction-reading.mp4" -i "$work/inflection-reading.mp4" \
  -filter_complex '[0:v][1:v]hstack=inputs=2,trim=start_frame=110:end_frame=134,setpts=3*(PTS-STARTPTS),tpad=stop=2:stop_mode=clone,fps=24[v]' \
  -map '[v]' -an -t 3 -pix_fmt yuv420p -c:v libx264 -crf 12 -movflags +faststart "$work/inflection.mp4"
