#!/usr/bin/env bash
set -euo pipefail
out=${1:?fresh directory}
take=${2:?inflection take}
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
tools=tools/character
if [[ ${3:-} == --quarter ]]; then
  weights=(25)
else
  mkdir "$out"
  weights=(100 0 25)
fi
g++ -O3 -shared -fPIC -std=c++17 "$tools/filaments.cpp" -o "$out/light.so"
for weight in "${weights[@]}"; do
  node --input-type=module - "$weight" >"$out/$weight.json" <<'JS'
import { readFileSync } from 'node:fs';
import { withContour } from './src/character/contour.mjs';
const actor = JSON.parse(readFileSync('assets/character/ages.json')).find(r => r.name === 'Soren');
console.log(JSON.stringify({ ...withContour(actor), lidWeight: Number(process.argv[2]) }));
JS
  tmp=$(mktemp -d "$out/work.XXXXXX")
  node "$tools/export.cjs" "$tmp/cache" 24 "$out/$weight.json" "$take" Talk "$(seq -s, 156 179)"
  frames=''
  if [[ $weight == 25 ]]; then frames=2,10,18; fi
  CHARACTER_FRAMES="$frames" blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$tmp/cache" "$tmp/out" 320 5 1 25 1 tousled passes
  python "$tools/filaments.py" "$tmp/cache" "$tmp/out" "$out/light.so" --ss 6 --grain .05 --strength 1.15
  mkdir "$out/$weight"
  mv "$tmp"/out/*.png "$out/$weight/"
  rm -r -- "$tmp"
done
montage "$out"/{0,25,100}/{0002,0010,0018}.png -tile 3x3 -crop 220x160+55+69 \
  -geometry +1+1 -quality 97 "$out/lid-weight-quarter.jpg"
if [[ ${3:-} == --quarter ]]; then exit 0; fi
ffmpeg -v error -framerate 24 -start_number 1 -i "$out/0/%04d.png" \
  -framerate 24 -start_number 1 -i "$out/100/%04d.png" \
  -filter_complex '[0:v][1:v]hstack=inputs=2,setpts=3*(PTS-STARTPTS),tpad=stop=2:stop_mode=clone,fps=24[v]' \
  -map '[v]' -an -t 3 -pix_fmt yuv420p -c:v libx264 -crf 12 -movflags +faststart "$out/lid-weight.mp4"
montage "$out"/{0,100}/{0002,0010,0014,0018,0024}.png -tile 5x2 -crop 184x102+72+74 \
  -geometry +1+1 -quality 97 "$out/lid-weight.jpg"
