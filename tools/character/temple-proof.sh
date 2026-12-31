#!/usr/bin/env bash
# Supply the §115 working directory with new/ (baseline cache) and movie/.
set -euo pipefail
out=${1:?new directory}
take=${2:?inflection take}
old=${3:?iris study directory}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
if [[ ${4:-} != --assemble ]]; then
  mkdir "$out"
  node -e "console.log(JSON.stringify({...JSON.parse(require('node:fs').readFileSync(process.argv[1],'utf8')).recipe,recession:90}))" "$old/new/scene.json" > "$out/90.json"
  node "$tools/export.cjs" "$out/90" 24 "$out/90.json" "$take" Talk "$(seq -s, 156 179)"
  for data in face.bin outfit.bin; do cmp "$old/new/$data" "$out/90/$data"; done
  g++ -O3 -shared -fPIC -std=c++17 "$tools/filaments.cpp" -o "$out/light.so"
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$out/90" "$out/movie" 320 5 1 25 1 tousled passes
  python "$tools/filaments.py" "$out/90" "$out/movie" "$out/light.so" --ss 6 --grain .05 --strength 1.15
  node "$tools/temple-study.cjs" "$take" "$out/temples-web.jpg"
fi
montage "$old/movie/"{0002,0010,0018}.png "$out/movie/"{0002,0010,0018}.png \
  -tile 3x2 -geometry +1+1 -quality 97 "$out/temples-film.jpg"
ffmpeg -v error -framerate 24 -start_number 1 -i "$old/movie/%04d.png" \
  -framerate 24 -start_number 1 -i "$out/movie/%04d.png" \
  -filter_complex '[0:v][1:v]hstack=inputs=2,split[a][b];[b]setpts=3*(PTS-STARTPTS),tpad=stop=2:stop_mode=clone,fps=24[slow];[a][slow]concat=n=2:v=1:a=0,fps=24[v]' \
  -map '[v]' -an -t 4 -pix_fmt yuv420p -c:v libx264 -crf 13 -movflags +faststart "$out/temples.mp4"
