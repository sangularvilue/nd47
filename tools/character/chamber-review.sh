#!/usr/bin/env bash
# Assemble a silent optical study. First second at authored timing followed by 3x slow motion.
set -euo pipefail
cache=${1:?pose cache}
before=${2:?coated PNG directory}
after=${3:?refracted PNG directory}
out=${4:?review directory}
mkdir -p "$out"
python tools/character/chamber-check.py "$cache" "$before" "$after" >"$out/chamber.json"
ffmpeg -v error -y -framerate 24 -start_number 1 -i "$before/%04d.png" \
    -framerate 24 -start_number 1 -i "$after/%04d.png" \
    -filter_complex '[0:v][1:v]vstack=inputs=2,trim=end_frame=24,split[normal][slow];[slow]setpts=3*PTS,tpad=stop=2:stop_mode=clone,fps=24[repeat];[normal][repeat]concat=n=2:v=1:a=0[v]' \
    -map '[v]' -r 24 -frames:v 96 -pix_fmt yuv420p -c:v libx264 -crf 12 -movflags +faststart "$out/chamber.mp4"
