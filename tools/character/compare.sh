#!/bin/sh
# Play exactly the same audio interval and frame number on each side.
set -eu
font=${FONT_FILE:-/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf}
if [ "${1:-}" = "--workshop" ]; then
  shift
  # Both takes start at frame 50. Labels sit outside the two camera images.
  exec ffmpeg -loglevel error -i "$1" -i "$2" \
    -filter_complex "[0:v][1:v]hstack=shortest=1,pad=768:424:0:40:color=0x14181b,drawtext=fontfile=$font:text='Current':fontsize=17:fontcolor=0xbcebd2:x=16:y=12,drawtext=fontfile=$font:text='Earlier':fontsize=17:fontcolor=white:x=400:y=12[v]" \
    -map '[v]' -map 0:a:0 -c:v libx264 -preset medium -crf 15 -pix_fmt yuv420p -c:a copy -movflags +faststart "$3"
fi
ffmpeg -loglevel error -ss 3 -i "$1" -i "$2" \
  -filter_complex "[0:v]scale=352:352:flags=lanczos[a];[a][1:v]hstack=shortest=1,pad=704:388:0:36:color=0x181c20,drawtext=fontfile=$font:text='First pass':fontsize=16:fontcolor=white:x=14:y=10,drawtext=fontfile=$font:text='Revised':fontsize=16:fontcolor=0xbcebd2:x=366:y=10[v]" \
  -map '[v]' -map 1:a:0 -c:v libx264 -preset medium -crf 15 -pix_fmt yuv420p -c:a copy -movflags +faststart "$3"
