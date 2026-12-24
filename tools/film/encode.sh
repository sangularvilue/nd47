#!/bin/bash
# Joins the finished frames into the film: straight cuts, then what a small camera adds after its lens: a little sharpening, faint corner
# shading, sensor noise that differs in every frame. Usage: encode.sh <frames folder> <film.mp4> [fps] [shot...]
set -e; in=$1; out=$2; fps=${3:-24}; shift 3 || shift $#; here=$(cd "$(dirname "$0")" && pwd)
shots=${*:-$(node --input-type=module -e "import('$here/shots.mjs').then((m) => console.log(Object.keys(m.SHOTS).join(' ')))")}
list=$(mktemp); trap 'rm -f $list' EXIT; n=0
for s in $shots; do for f in $(ls "$in/$s"/*.jpg | sort); do echo "file '$(realpath "$f")'"; echo "duration $(echo "scale=8; 1/$fps" | bc)"; n=$((n + 1)); done; done > "$list"
len=$(echo "$(grep -c ^file "$list") / $fps" | bc -l)
ffmpeg -v error -y -r "$fps" -f concat -safe 0 -i "$list" -vf "settb=1/$fps,setpts=N,unsharp=5:5:0.30:5:5:0,vignette=a=PI/11,noise=c0s=4:c0f=t:c1s=2:c1f=t:c2s=2:c2f=t,fade=t=in:st=0:d=0.5,fade=t=out:st=$(echo "$len - 0.8" | bc -l):d=0.8,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" \
  -r "$fps" -c:v libx264 -preset "${PRESET:-slow}" -crf "${CRF:-16}" -profile:v high -color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart -an "$out"
ffprobe -v error -show_entries format=duration,size -of csv=p=0 "$out"
