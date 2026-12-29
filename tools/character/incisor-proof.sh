#!/usr/bin/env bash
# Use the same export and film from reading-proof.sh. Render an isolated
# alternate release, leaving both film and published animation untouched.
set -euo pipefail
work=${1:?reading proof directory}
tools=tools/character
export OPENBLAS_NUM_THREADS=1
node "$tools/incisor-track.mjs" "$work/incisor.json"
node "$tools/export.cjs" "$work/incisor" 24 "$work/reed.json" "$work/incisor.json" Talk 203,204,205,206,207,208
blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/incisor" "$work/incisor/out" 384 5 0 7 1 tousled passes
python "$tools/filaments.py" "$work/incisor" "$work/incisor/out" "$work/quiet.so" --ss 7 --grain .05 --strength 1.15
montage "$work/movie/passes"/0{203..208}.png "$work/incisor/out"/000{1..6}.png -tile 6x2 -geometry +0+0 -quality 95 "$work/incisor.jpg"
montage "$work/movie/passes"/0{203..208}.png "$work/incisor/out"/000{1..6}.png \
  -tile 6x2 -crop 120x86+128+205 -geometry +1+1 "$work/incisor.png"
# Quarter-speed comparison, original left. Six frames repeated four times.
ffmpeg -y -loglevel error -framerate 6 -start_number 203 -i "$work/movie/passes/%04d.png" \
  -framerate 6 -start_number 1 -i "$work/incisor/out/%04d.png" \
  -filter_complex '[0:v]trim=end_frame=6[a];[a][1:v]hstack=shortest=1,loop=loop=3:size=6:start=0,fps=24' \
  -t 4 -pix_fmt yuv420p -c:v libx264 -crf 13 -movflags +faststart "$work/incisor.mp4"
