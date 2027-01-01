#!/usr/bin/env bash
# Requires nape-proof inputs. Play a single second in real time and at one third speed.
set -euo pipefail
work=${1:?nape proof directory}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
unset CHARACTER_FACE_MODULE
node "$tools/export.cjs" "$work/motion" 24 "$work/recipe.json" "$work/take.json" Talk "$(seq -s, 156 179)"
blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/motion" "$work/movie" 384 5 1 25 1 tousled nape passes
python "$tools/resolve.py" "$work/movie" "$work/clean" .05
ffmpeg -v error -framerate 24 -start_number 1 -i "$work/clean/%04d.png" \
  -filter_complex '[0:v]split[a][b];[b]setpts=3*(PTS-STARTPTS),tpad=stop=2:stop_mode=clone,fps=24[slow];[a][slow]concat=n=2:v=1:a=0,fps=24[v]' \
  -map '[v]' -an -t 4 -pix_fmt yuv420p -c:v libx264 -crf 14 -movflags +faststart "$work/nape.mp4"
