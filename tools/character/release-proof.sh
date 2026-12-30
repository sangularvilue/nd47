#!/usr/bin/env bash
# Run after reading-proof.sh with the Story export and the same HDR.
set -euo pipefail
work=${1:?Story proof directory}
tools=tools/character
export OPENBLAS_NUM_THREADS=1
node "$tools/incisor-track.mjs" "$work/exit.json" --release
node "$tools/export.cjs" "$work/exit" 24 "$work/reed.json" "$work/exit.json" Talk 105,106,107,108,109,110,111,112,113
blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/exit" "$work/exit/out" 384 5 0 10 1 tousled passes
python "$tools/filaments.py" "$work/exit" "$work/exit/out" "$work/quiet.so" --ss 7 --grain .05 --strength 1.15
montage "$work/movie/passes"/0{105..113}.png "$work/exit/out"/000{1..9}.png \
  -tile 9x2 -crop 120x86+128+205 -geometry +1+1 "$work/exit.png"
ffmpeg -y -loglevel error -framerate 6 -start_number 105 -i "$work/movie/passes/%04d.png" \
  -framerate 6 -start_number 1 -i "$work/exit/out/%04d.png" \
  -filter_complex '[0:v]trim=end_frame=9[a];[a][1:v]hstack=shortest=1,loop=loop=2:size=9:start=0,fps=24' \
  -t 4.5 -pix_fmt yuv420p -c:v libx264 -crf 13 -movflags +faststart "$work/exit.mp4"
# Real-time context. Both sides use the original Story frames outside the
# nine-frame retake. The audio stays on the source frame clock.
ffmpeg -y -loglevel error -framerate 24 -start_number 88 -i "$work/movie/passes/%04d.png" \
  -framerate 24 -start_number 1 -i "$work/exit/out/%04d.png" \
  -ss 3.666666667 -i assets/character/cart.ogg -filter_complex \
  '[0:v]trim=end_frame=42,split=2[original][base];[1:v]settb=1/24,setpts=N+17[insert];[base][insert]overlay=format=rgb:eof_action=pass:repeatlast=0[edit];[original][edit]hstack[v]' \
  -map '[v]' -map 2:a -t 1.75 -pix_fmt yuv420p -c:v libx264 -crf 13 -c:a aac -movflags +faststart "$work/context.mp4"
