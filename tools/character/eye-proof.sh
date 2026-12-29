#!/usr/bin/env bash
# Run from a checkout served on 4173 with the film environment from §69.
# Use one work folder across all three revisions listed in §78.
set -euo pipefail
work=${1:?work directory}
phase=${2:?old, focus or shade}
tools=tools/character
mkdir -p "$work"
node -e "console.log(JSON.stringify({...require('./assets/character/audition.json')[0],maturity:1}, null, 2))" > "$work/reed.json"
g++ -O3 -shared -fPIC -std=c++17 "$tools/filaments.cpp" -o "$work/quiet.so"
export OPENBLAS_NUM_THREADS=1
export_take() {
  node "$tools/export.cjs" "$work/$1" 24 "$work/reed.json" assets/character/quiet-track.json Talk "$2"
}
portrait() {
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/$1" "$work/$2" "$3" "$4" 1 "$5" 1 tousled passes
  python "$tools/filaments.py" "$work/$1" "$work/$2" "$work/quiet.so" --ss 7 --grain .05 --strength 1.15
}
case "$phase" in
  old)
    export_take original 52,83,115,123,125,133
    portrait original old 768 16 2
    ;;
  focus)
    export_take eye 52,83,115,123,125,133
    portrait eye trial 768 16 2
    export_take talk "$(seq -s, 110 133)"
    portrait talk motion 512 10 25
    python "$tools/seat.py" "$work/talk" {110..133} --passes "$work/motion" --size 512 > "$work/visible.json"
    for cache in original eye; do
      python "$tools/seat.py" "$work/$cache" 52 83 115 123 125 133 > "$work/$cache.json"
    done
    ffmpeg -v error -y -framerate 24 -start_number 1 -i "$work/motion/%04d.png" -i assets/character/cart.ogg \
      -filter_complex '[1:a]atrim=start_sample=101063:end_sample=123113,asetpts=PTS-STARTPTS,aresample=48000[a]' \
      -map 0:v -map '[a]' -c:v libx264 -pix_fmt yuv420p -crf 14 -c:a aac -movflags +faststart "$work/eye.mp4"
    ;;
  shade)
    portrait eye shaded 768 16 2
    montage "$work"/{old,trial,shaded}/0001.png -tile 1x3 -crop 348x110+210+264 -geometry +0+0 "$work/view.png"
    node "$tools/quiet-web.cjs" "$work/browser" Reed Imani Soren
    montage "$work"/browser/{0,5,8}/115.jpg -tile 3x1 -geometry +0+0 -quality 94 "$work/web.jpg"
    ;;
  *) exit 2 ;;
esac
