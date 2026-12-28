#!/bin/sh
# Run from the repository root with the studio server running.
# Usage: sh tools/character/audition.sh scratch curves.so
set -eu
work=$1
lib=$2
shift 2
if [ "$#" -eq 0 ]; then set -- Reed Ellis; fi
for actor do
  case "$actor" in Reed|Ellis|Lane) ;; *) echo "Unknown actor" >&2; exit 2 ;; esac
  take="$work/$actor"
  mkdir -p "$take/out"
  node -e 'const actor = require("./assets/character/audition.json").find(r => r.name === process.argv[1]); console.log(JSON.stringify(actor,null,2))' "$actor" >"$take/recipe.json"
  node tools/character/export.cjs "$take" 24 "$take/recipe.json" assets/character/audition-track.json
  blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$take" "$take/out" 768 16 115 116 1 tousled passes
  python tools/character/filaments.py "$take" "$take/out" "$lib" --ss 6 --grain .05 --strength .89
done
