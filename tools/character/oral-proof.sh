#!/usr/bin/env bash
# Use the §137 caches at full lip fullness. Fixed sensor, matched pose.
set -euo pipefail
profile=${1:?profile-proof and profile-transfer output}
work=${2:?output directory}
mkdir -p "$work"
tools=tools/character
export OPENBLAS_NUM_THREADS=1
for actor in reed imani; do
  if [[ $actor == reed ]]; then
    cache="$profile/cache100"
    reference="$profile/out100"
    size=1280
    samples=24
  else
    cache="$profile/ImaniCache100"
    reference="$profile/Imani100"
    size=960
    samples=16
  fi
  if [[ ${3:-} != --assemble ]]; then
    CHARACTER_FRAMES=2,4 blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$cache" "$work/$actor" "$size" "$samples" 1 5 1 tousled mouth oral
  fi
  python "$tools/oral-measure.py" "$cache" "$reference" "$work/$actor" "$size" >"$work/$actor.json"
  montage "$reference"/000{2,4}.png "$work/$actor"/000{2,4}.png -tile 2x2 -geometry +1+1 -quality 98 "$work/oral-$actor.jpg"
done
