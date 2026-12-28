#!/bin/sh
# One second at native rate, matching the Settled interview camera.
# Usage: sh tools/character/collar-study.sh exported-cache working-directory curves.so [collar|measured]
set -eu
cache=$1
out=$2
library=$3
name=${4:-collar}
case "$name" in
  collar) reference=settled; start=60 ;;
  measured) reference=collar; start=0 ;;
  *) echo "Expected collar or measured" >&2; exit 2 ;;
esac
mkdir -p "$out/passes"
blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$cache" "$out/passes" 384 5 110 134 1 tousled passes
python tools/character/filaments.py "$cache" "$out/passes" "$library" --ss 7 --grain .06 --strength 1.15
ffmpeg -y -v error -framerate 24 -start_number 110 -i "$out/passes/%04d.png" \
  -ss 4.583333333 -i assets/character/cart.ogg -t 1 -c:v libx264 -crf 15 -pix_fmt yuv420p \
  -c:a aac -ar 48000 -b:a 192k -movflags +faststart "$out/$name.mp4"
# Select by source frame index. Settled starts at 50, the two shorter excerpts at 110.
ffmpeg -y -v error -i "$out/$name.mp4" -i "docs/character/evidence/$reference.mp4" \
  -filter_complex "[1:v]trim=start_frame=$start:end_frame=$((start+24)),setpts=PTS-STARTPTS[old];[0:v][old]hstack=shortest=1[v]" \
  -map '[v]' -map 0:a -r 24 -c:v libx264 -crf 15 -pix_fmt yuv420p -c:a copy -movflags +faststart "$out/$name-comparison.mp4"
