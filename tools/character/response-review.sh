#!/usr/bin/env bash
set -euo pipefail
base=${1:?original warning proof}
work=${2:?response proof}
web=${3:?response-web output}
# Use uncompressed poses on both sides so the comparison has only one encode.
ffmpeg -loglevel error -framerate 24 -start_number 188 -i "$base/frames/%04d.png" \
  -framerate 24 -start_number 188 -i "$work/frames/%04d.png" -i "$work/warning-reading.mp4" \
  -filter_complex '[0:v][1:v]hstack=inputs=2[v];[2:a]atrim=start=5.75:end=7.75,asetpts=PTS-STARTPTS[a]' \
  -map '[v]' -map '[a]' -t 2 -c:v libx264 -crf 14 -pix_fmt yuv420p -c:a aac \
  -movflags +faststart "$work/response-pair.mp4"
montage "$base/frames/"{0200,0212,0217,0221}.png "$work/frames/"{0200,0212,0217,0221}.png \
  -tile 4x2 -crop 224x198+80+96 -geometry +1+1 -quality 97 "$work/response.jpg"
montage "$web"/{Amara,Ellis,Soren}-{212,221}-{0,1}.png \
  -tile 4x3 -crop 262x240+93+96 -geometry +1+1 -quality 96 "$work/response-web.jpg"
lighting=${4:?updated portrait lighting directory}
montage "$web"/{Amara,Ellis,Soren}-221-1.png "$lighting"/{Amara,Ellis,Soren}-221-1.png \
  -tile 3x2 -crop 274x270+87+84 -geometry +1+1 -quality 96 "$work/response-light.jpg"
