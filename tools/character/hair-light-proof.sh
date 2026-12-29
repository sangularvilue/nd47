#!/usr/bin/env bash
set -euo pipefail
root=${1:?completed reading-proof directory}
out=${2:?new output directory}
mkdir "$out"
python tools/character/hair_light.py "$root" "$out/frames" > "$out/story-light.json"
ffmpeg -v error -framerate 24 -start_number 50 -i "$out/frames/%04d.png" \
  -i "$root/movie/tousled.mp4" -map 0:v -map 1:a -c:v libx264 -crf 15 \
  -pix_fmt yuv420p -c:a copy -movflags +faststart "$out/story-light.mp4"
montage "$root/movie/passes"/{0132..0137}.png "$out/frames"/{0132..0137}.png \
  -tile 6x2 -crop 130x96+185+36 -geometry +1+1 "$out/story-light.png"
