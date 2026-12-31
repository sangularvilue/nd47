#!/usr/bin/env bash
# Old is the completed §117 study. Keep its 90/ cache and movie/ renders.
set -euo pipefail
out=${1:?new output folder}
old=${2:?temple study folder}
take=${3:?inflection take}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
if [[ ${4:-} != --assemble ]]; then
  mkdir "$out"
  g++ -O3 -shared -fPIC -std=c++17 "$tools/filaments.cpp" -o "$out/light.so"
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$old/90" "$out/movie" 320 5 1 25 1 tousled passes
  python "$tools/filaments.py" "$old/90" "$out/movie" "$out/light.so" --ss 6 --grain .05 --strength 1.15
  node "$tools/silver-web.cjs" "$old/90.json" "$take" "$out/silver-web.jpg"
fi
python "$tools/silver-check.py" "$old/90" "$old/movie" "$out/movie" > "$out/silver.json"
montage "$old/movie/"{0002,0010,0018}.png "$out/movie/"{0002,0010,0018}.png \
  -tile 3x2 -geometry +1+1 -quality 97 "$out/silver-film.jpg"
ffmpeg -v error -framerate 24 -start_number 1 -i "$old/movie/%04d.png" \
  -framerate 24 -start_number 1 -i "$out/movie/%04d.png" \
  -filter_complex '[0:v][1:v]hstack=inputs=2,split[a][b];[b]setpts=3*(PTS-STARTPTS),tpad=stop=2:stop_mode=clone,fps=24[slow];[a][slow]concat=n=2:v=1:a=0,fps=24[v]' \
  -map '[v]' -an -t 4 -pix_fmt yuv420p -c:v libx264 -crf 13 -movflags +faststart "$out/silver.mp4"
