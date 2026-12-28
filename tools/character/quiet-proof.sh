#!/usr/bin/env bash
# Serve this checkout locally on 4173 first. Set CHARACTER_HDR and PYTHONPATH
# as for the tousled film. Run from the repository root with a new output path.
set -euo pipefail
work=${1:?output directory}
tools=tools/character
assets=assets/character
if [[ ${2:-} != --encode ]]; then
  mkdir "$work"
  node "$tools/quiet-reading.mjs"
  node -e "console.log(JSON.stringify({...require('./assets/character/audition.json')[0],maturity:1}, null, 2))" > "$work/actor.json"
  for track in audition quiet; do
    node "$tools/export.cjs" "$work/$track" 24 "$work/actor.json" "$assets/$track-track.json" Talk "$(seq -s, 96 143)"
  done
  python "$tools/smile-motion.py" "$work/audition" "$work/quiet" > "$work/motion.json"
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/quiet" "$work/quiet/out" 384 5 0 49 1 tousled passes
  python "$tools/filaments.py" "$work/quiet" "$work/quiet/out" "${FILAMENTS_LIB:?compiled filaments.so}" --ss 7 --grain .05 --strength 1.15
fi
# The published reading starts at frame 50. Decode frames 46..93 for
# the old side. Sparse export slot zero establishes the camera only.
mkdir -p "$work/previous"
ffmpeg -v error -y -i docs/character/evidence/brow-reading.mp4 -vf 'trim=start_frame=46:end_frame=94,setpts=PTS-STARTPTS' "$work/previous/%04d.png"
ffmpeg -v error -y -framerate 24 -start_number 1 -i "$work/previous/%04d.png" \
  -framerate 24 -start_number 1 -i "$work/quiet/out/%04d.png" -i "$assets/cart.ogg" \
  -filter_complex '[0:v][1:v]hstack=shortest=1[v];[2:a]atrim=start_sample=88200:end_sample=132300,aresample=48000,asetpts=PTS-STARTPTS[a]' \
  -map '[v]' -map '[a]' -c:v libx264 -crf 14 -pix_fmt yuv420p -c:a aac -movflags +faststart "$work/quiet.mp4"
python "$tools/cast-check.py" --quiet "$work"
