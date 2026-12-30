#!/usr/bin/env bash
set -euo pipefail
cache=${1:?cache}
before=${2:?coated PNG directory}
glass=${3:?standard glass PNG directory}
reflection=${4:?reflected radiance EXR directory}
transmission=${5:?transmitted radiance EXR directory}
out=${6:?output directory}
python tools/character/resolve.py "$transmission" "$out/clean" .05 "$reflection"
python tools/character/chamber-check.py "$cache" "$before" "$out/clean" >"$out/paired.json"
ffmpeg -v error -y -framerate 24 -start_number 1 -i "$before/%04d.png" \
    -framerate 24 -start_number 1 -i "$glass/%04d.png" \
    -framerate 24 -start_number 1 -i "$out/clean/%04d.png" \
    -filter_complex '[0:v][1:v][2:v]vstack=inputs=3,trim=end_frame=24,split[normal][slow];[slow]setpts=3*PTS,tpad=stop=2:stop_mode=clone,fps=24[repeat];[normal][repeat]concat=n=2:v=1:a=0[v]' \
    -map '[v]' -r 24 -frames:v 96 -pix_fmt yuv420p -c:v libx264 -crf 12 -movflags +faststart "$out/paired.mp4"
