#!/usr/bin/env bash
# Normal speed with source speech followed by silent threefold slow motion.
set -euo pipefail
off=${1:?zero response PNG directory}
on=${2:?enabled PNG directory}
out=${3:?review directory}
mkdir -p "$out"
ffmpeg -v error -y -framerate 24 -start_number 1 -i "$off/%04d.png" \
    -framerate 24 -start_number 1 -i "$on/%04d.png" -i assets/character/cart.ogg \
    -filter_complex '[0:v][1:v]hstack=inputs=2,trim=end_frame=24,split[normal][slow];[slow]setpts=3*PTS,tpad=stop=2:stop_mode=clone,fps=24[repeat];[normal][repeat]concat=n=2:v=1:a=0[v];[2:a]aresample=48000,atrim=start_sample=242000:end_sample=290000,asetpts=PTS-STARTPTS,afade=t=in:d=0.008,afade=t=out:st=0.992:d=0.008,apad=whole_dur=4[a]' \
    -map '[v]' -map '[a]' -r 24 -t 4 -pix_fmt yuv420p -c:v libx264 -crf 12 -c:a aac -movflags +faststart "$out/orbit.mp4"
montage "$off"/{0003,0008,0016,0022}.png "$on"/{0003,0008,0016,0022}.png \
    -tile 4x2 -geometry +1+1 -quality 96 "$out/orbit.jpg"
