#!/usr/bin/env bash
# Run from the worktree with the export server and the film dependencies active.
set -euo pipefail
work=${1:?fresh output directory}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
unset CHARACTER_FACE_MODULE
mkdir "$work"
node -e 'const cast = require("./assets/character/audition.json"); console.log(JSON.stringify({...cast.find(r => r.name === "Reed"), maturity: 1}))' >"$work/Reed.json"
node "$tools/warning-track.mjs" "$work/take.json" 100 100
# Replay the previous eye generators in the same module context. Their only
# imports are T, rng and smooth, already present in the face module.
{
  git show b8c0e15:src/character/face.mjs | sed '/^import .*from .*sclera\.mjs/d; /^import .*from .*iris\.mjs/d'
  for module in iris sclera; do
    git show "b8c0e15:src/character/$module.mjs" | sed '/^import /d'
  done
} >"$work/original.mjs"
for label in before after; do
  cache="$work/$label-cache"
  if [[ $label == before ]]; then
    export CHARACTER_FACE_MODULE="$work/original.mjs"
  else
    unset CHARACTER_FACE_MODULE
  fi
  node "$tools/export.cjs" "$cache" 24 "$work/Reed.json" "$work/take.json" Talk 199,220
done
python - "$work" <<'PY'
from pathlib import Path
import sys, json
base = Path(sys.argv[1])
a,b = (base / (label+'-cache') for label in ['before','after'])
scene = json.loads((a/'scene.json').read_text())
maps = {m['mats'][0]['map'] for m in scene['meshes'] if m['name'] in ('iris','sclera')}
changed = {p.name for p in a.iterdir() if p.read_bytes() != (b/p.name).read_bytes()}
if len(maps) != 4 or changed != maps:
    raise ValueError(f'Expected changes only to {maps}, got {changed}')
PY
for label in before after; do
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/$label-cache" "$work/$label-pass" 1600 16 1 3 1 tousled eyes passes
  python "$tools/resolve.py" "$work/$label-pass" "$work/$label" .05
done
montage "$work"/{before,after}/0001.png "$work"/{before,after}/0002.png -tile 2x2 -geometry +0+0 "$work/limbus.png"
