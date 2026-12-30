#!/usr/bin/env bash
# Run with the baseline checkout at BEFORE and current checkout at STUDIO_URL.
set -euo pipefail
work=${1:?new output directory}
speech=${2:?original speech cache}
: "${BEFORE:?URL of character.html from 797c7d8}"
: "${STUDIO_URL:?URL of current character.html}"
: "${CHARACTER_HDR:?studio environment map}"
mkdir -p "$work"
tools=tools/character
clip=assets/character/flow-track.json
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
node -e "console.log(JSON.stringify({...require('./assets/character/audition.json').find(r=>r.name==='Soren'),maturity:1}))" >"$work/soren.json"
current=$STUDIO_URL
for take in before after; do
  export STUDIO_URL=$current
  if [[ $take == before ]]; then export STUDIO_URL=$BEFORE; fi
  node "$tools/release-audit.cjs" "$clip" "$work/$take-oral"
  node "$tools/export.cjs" "$work/$take" 48 "$work/soren.json" "$clip" Talk 216,217,218,219,220
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/$take" "$work/$take/out" 768 12 1 6 1 tousled mouth
done
python "$tools/incisor_profile.py" --regions "$speech" "$work/after-oral" >"$work/profile.json"
python "$tools/check-release.py" "$work/before-oral" "$work/after-oral" "$work/profile.json" >"$work/soren-release.json"
montage "$work"/{before,after}/out/000{1..5}.png -tile 5x2 -geometry +1+1 "$work/soren-release.png"
