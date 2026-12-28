#!/bin/sh
set -eu
work=$1
shift
node tools/character/age-motion.cjs "$work" "$@"
ffmpeg -v error -y -framerate 24 -start_number 80 -i "$work/0/%d.png" \
  -framerate 24 -start_number 80 -i "$work/1/%d.png" -framerate 24 -start_number 80 -i "$work/2/%d.png" \
  -i assets/character/cart.ogg \
  -filter_complex '[0:v][1:v][2:v]hstack=inputs=3[v];[3:a]atrim=start_sample=73500:end_sample=139650,aresample=48000,asetpts=PTS-STARTPTS[a]' -map '[v]' -map '[a]' \
  -c:v libx264 -crf 15 -threads 2 -pix_fmt yuv420p -c:a aac -ar 48000 -b:a 192k -movflags +faststart "$work/reed.mp4"
