#!/usr/bin/env bash
# The 0 and 25 baseline directories are from §110 before the beard correction.
set -euo pipefail
out=${1:?new proof directory}
take=${2:?inflection take}
old=${3:?original lid-weight study directory}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
if [[ ${4:-} != --assemble ]]; then
  mkdir "$out"
  g++ -O3 -shared -fPIC -std=c++17 "$tools/filaments.cpp" -o "$out/light.so"
  for strength in 0 25; do
    tmp=$(mktemp -d "$out/work.XXXXXX")
    node "$tools/export.cjs" "$tmp/cache" 24 "$old/$strength.json" "$take" Talk "$(seq -s, 156 179)"
    frames=''
    if [[ $strength == 25 ]]; then frames=2,10,18; fi
    CHARACTER_FRAMES="$frames" blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$tmp/cache" "$tmp/out" 320 5 1 25 1 tousled passes
    python "$tools/filaments.py" "$tmp/cache" "$tmp/out" "$out/light.so" --ss 6 --grain .05 --strength 1.15
    mkdir "$out/$strength"
    mv "$tmp"/out/*.png "$out/$strength/"
    rm -r -- "$tmp"
    if [[ ${4:-} == --motion-only ]]; then exit 0; fi
  done
  node "$tools/stubble-study.cjs" "$out/web" "$take"
fi
montage "$old/25/"{0002,0010,0018}.png "$out/25/"{0002,0010,0018}.png \
  -tile 3x2 -geometry +1+1 -quality 97 "$out/stubble-film.jpg"
montage "$out/web/"{Niko,Lane,Soren}-before.png "$out/web/"{Niko,Lane,Soren}.png \
  -tile 3x2 -geometry +1+1 -quality 96 "$out/stubble-web.jpg"
cp "$out/web/stubble.json" "$out/stubble.json"
ffmpeg -v error -framerate 24 -start_number 1 -i "$old/0/%04d.png" \
  -framerate 24 -start_number 1 -i "$out/0/%04d.png" \
  -filter_complex '[0:v][1:v]hstack=inputs=2,split[a][b];[b]setpts=3*(PTS-STARTPTS),tpad=stop=2:stop_mode=clone,fps=24[slow];[a][slow]concat=n=2:v=1:a=0,fps=24[v]' \
  -map '[v]' -an -t 4 -pix_fmt yuv420p -c:v libx264 -crf 13 -movflags +faststart "$out/stubble.mp4"
