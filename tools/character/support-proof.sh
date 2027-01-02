#!/usr/bin/env bash
# Soren with full restraint, same inputs as §148.
set -euo pipefail
base=${1:?restraint-motion directory}
work=${2:?fresh directory}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
unset CHARACTER_FACE_MODULE CHARACTER_FRAMES
mkdir "$work"
node "$tools/warning-track.mjs" "$work/clip.json" 100 100 100 100
for value in 100 0; do
  node -e 'const r=JSON.parse(require("fs").readFileSync(process.argv[1])); console.log(JSON.stringify({...r,cornerSupport:100}))' "$base/$value.json" >"$work/$value.json"
  node "$tools/export.cjs" "$work/cache$value" 24 "$work/$value.json" "$work/clip.json" Talk "$(seq -s, 120 143)"
done
