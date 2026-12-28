#!/bin/sh
# Render one native-rate second from each audition cache.
set -eu
work=$1
lib=$2
for actor in Reed Ellis; do
  take="$work/$actor"
  mkdir -p "$take/motion"
  blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$take" "$take/motion" 384 5 110 134 1 tousled passes
  python tools/character/filaments.py "$take" "$take/motion" "$lib" --ss 7 --grain .06 --strength 1.15
done
ffmpeg -y -v error -framerate 24 -start_number 110 -i "$work/Reed/motion/%04d.png" \
  -framerate 24 -start_number 110 -i "$work/Ellis/motion/%04d.png" \
  -ss 4.583333333 -i assets/character/cart.ogg -t 1 \
  -filter_complex '[0:v][1:v]hstack=shortest=1[v]' -map '[v]' -map 2:a \
  -c:v libx264 -crf 15 -pix_fmt yuv420p -c:a aac -ar 48000 -b:a 192k -movflags +faststart "$work/audition.mp4"
