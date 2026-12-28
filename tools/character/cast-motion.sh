#!/bin/sh
# Render the editor's interactive preview and play it back at source speed.
set -eu
work=$1
shift
node tools/character/cast-motion.cjs "$work" "$@"
set --
for i in 0 1 2 3 4 5 6 7 8 9; do
  set -- "$@" -framerate 12 -i "$work/$i/%d.jpg"
done
ffmpeg -loglevel error -y "$@" -ss 2.083333333 -i assets/character/cart.ogg \
  -filter_complex '[0:v][1:v][2:v][3:v][4:v]hstack=inputs=5[a];[5:v][6:v][7:v][8:v][9:v]hstack=inputs=5[b];[a][b]vstack=inputs=2[v]' \
  -map '[v]' -map 10:a -t 7.75 -c:v libx264 -threads 2 -crf 16 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "$work/cast-motion.mp4"
