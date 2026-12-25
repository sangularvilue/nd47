#!/bin/sh
# Play exactly the same audio interval and frame number on each side.
set -eu
font=${FONT_FILE:-/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf}
ffmpeg -loglevel error -ss 3 -i "$1" -i "$2" \
  -filter_complex "[0:v]scale=352:352:flags=lanczos[a];[a][1:v]hstack=shortest=1,pad=704:388:0:36:color=0x181c20,drawtext=fontfile=$font:text='First pass':fontsize=16:fontcolor=white:x=14:y=10,drawtext=fontfile=$font:text='Revised':fontsize=16:fontcolor=0xbcebd2:x=366:y=10[v]" \
  -map '[v]' -map 1:a:0 -c:v libx264 -preset medium -crf 15 -pix_fmt yuv420p -c:a copy -movflags +faststart "$3"
