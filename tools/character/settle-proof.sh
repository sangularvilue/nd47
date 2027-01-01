#!/usr/bin/env bash
# Run with the portrait export server, HDR and Python dependencies from the handoff.
set -euo pipefail
work=${1:?fresh output directory}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
if [[ ${2:-} != --assemble ]]; then
  mkdir "$work"
  node -e 'const cast = require("./assets/character/audition.json"); console.log(JSON.stringify({...cast.find(r => r.name === "Reed"), maturity: 1}))' >"$work/Reed.json"
  node "$tools/warning-track.mjs" "$work/before.json" 100 100
  node "$tools/warning-track.mjs" "$work/after.json" 100 100 100
  node "$tools/settle-audit.mjs" "$work/before.json" "$work/after.json" >"$work/cast.json"
  for tag in before after; do
    node "$tools/export.cjs" "$work/$tag-cache" 24 "$work/Reed.json" "$work/$tag.json" Talk "$(seq -s, 193 224)"
  done
  python "$tools/settle-check.py" "$work" --cache
  for tag in before after; do
    start=1
    stop=33
    if [[ $tag == after ]]; then start=2; stop=22; fi
    blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/$tag-cache" "$work/$tag-out" 960 5 "$start" "$stop" 1 tousled eyes passes
    python "$tools/resolve.py" "$work/$tag-out" "$work/$tag" .05
  done
fi
python "$tools/settle-check.py" "$work" --cache
cp "$work"/before/{0001,00{22..32}}.png "$work/after/"
python "$tools/settle-check.py" "$work" >"$work/settle.json"
ffmpeg -v error -y -framerate 24 -start_number 1 -i "$work/before/%04d.png" \
  -framerate 24 -start_number 1 -i "$work/after/%04d.png" \
  -filter_complex '[0:v][1:v]vstack,split[a][b];[b]setpts=2*(PTS-STARTPTS),tpad=stop=1:stop_mode=clone,fps=24[s];[a][s]concat=n=2:v=1:a=0,fps=24[v]' \
  -map '[v]' -c:v libx264 -preset fast -crf 13 -pix_fmt yuv420p -movflags +faststart "$work/settle.mp4"
montage "$work"/{before,after}/{0005,0007,0010}.png -tile 3x2 -geometry +0+0 "$work/settle.png"
