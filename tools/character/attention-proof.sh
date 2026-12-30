#!/usr/bin/env bash
# Use the complete Flow study, sparse Smile study and a fresh work path.
set -euo pipefail
flow=${1:?Flow directory}
warm=${2:?Smile directory}
work=${3:?new output directory}
reed=${4:?Reed recipe}
so=${5:?filaments .so}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
if [[ ${6:-} != --resume ]]; then
  node "$tools/attention-track.mjs" "$work.json"
  node "$tools/export.cjs" "$work" 24 "$reed" "$work.json" Talk "$(seq -s, 121 161)"
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work" "$work/out" 384 5 1 42 1 tousled passes
  python "$tools/filaments.py" "$work" "$work/out" "$so" --ss 7 --grain .05 --strength 1.15
fi
python "$tools/attention-assemble.py" "$flow" "$work" >"$work/assembly.json"
python "$tools/attention-eyes.py" "$work" "$warm" "$flow/speech" >"$work/eyes.json"
bash "$tools/hair-light-proof.sh" "$work/take" "$work/take/light"
# Both rows before temporal hair filtering. Columns share exact time.
montage "$warm/out"/{0002,0004,0007,0012,0019}.png "$work/out"/{0006,0008,0011,0016,0023}.png \
  -tile 5x2 -geometry +1+1 -quality 95 "$work/attention.jpg"
ffmpeg -v error -y -i "$warm/take/light/story-light.mp4" -i "$work/take/light/story-light.mp4" \
  -filter_complex '[0:v][1:v]hstack=inputs=2[v]' -map '[v]' -map 1:a -c:a copy -c:v libx264 -crf 14 \
  -pix_fmt yuv420p -movflags +faststart "$work/comparison.mp4"
