#!/usr/bin/env bash
# Run from the checkout served at localhost:4173. Film dependencies in §76.
# For matched captures, use the same browser settings at both revisions.
set -euo pipefail
work=${1:?work directory}
mode=${2:-motion}
tools=tools/character
mkdir -p "$work"
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
node -e "console.log(JSON.stringify({...require('./assets/character/audition.json')[0],maturity:1}, null, 2))" > "$work/actor.json"
case "$mode" in
  still) frames=52,83,85,111,115,123,133; pixels=768; samples=16; stop=2 ;;
  motion) frames=$(seq -s, 110 133); pixels=512; samples=10; stop=25 ;;
  *) exit 2 ;;
esac
cache="$work/$mode"
out="$work/$mode-passes"
if [[ -e "$out" ]]; then echo 'Use an empty output directory' >&2; exit 2; fi
node "$tools/export.cjs" "$cache" 24 "$work/actor.json" assets/character/quiet-track.json Talk "$frames"
g++ -O3 -shared -fPIC -std=c++17 "$tools/filaments.cpp" -o "$work/skin.so"
blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$cache" "$out" "$pixels" "$samples" 1 "$stop" 1 tousled passes
python "$tools/filaments.py" "$cache" "$out" "$work/skin.so" --ss 7 --grain .05 --strength 1.15
if [[ $mode == motion ]]; then
  ffmpeg -v error -y -framerate 24 -start_number 1 -i "$out/%04d.png" -i assets/character/cart.ogg \
    -filter_complex '[1:a]atrim=start_sample=101063:end_sample=123113,asetpts=PTS-STARTPTS,aresample=48000[a]' \
    -map 0:v -map '[a]' -c:v libx264 -pix_fmt yuv420p -crf 14 -c:a aac -movflags +faststart "$work/skin.mp4"
fi
