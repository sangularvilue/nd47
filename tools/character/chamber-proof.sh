#!/usr/bin/env bash
# Run in the repository with the checkout server, HDR and §96 dependencies.
set -euo pipefail
work=${1:?new work directory}
mkdir "$work"
tools=tools/character
cache=$work/take
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
node -e 'console.log(JSON.stringify({...require("./assets/character/audition.json")[0], maturity:1}))' >"$work/reed.json"
node "$tools/attention-track.mjs" "$work/clip.json"
node "$tools/export.cjs" "$cache" 24 "$work/reed.json" "$work/clip.json" Talk "$(seq -s, 121 144)"
for version in flat chamber; do
    extra=()
    if [[ $version == chamber ]]; then extra=(chamber); fi
    for study in still motion; do
        path="$work/$version-$study"
        settings=(960 8 1 25 1)
        if [[ $study == still ]]; then settings=(1920 24 16 17 1); fi
        blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$cache" "$path" \
            "${settings[@]}" tousled eyes passes "${extra[@]}"
        python "$tools/resolve.py" "$path" "$path/clean" .05
    done
done
bash "$tools/chamber-review.sh" "$cache" "$work/flat-motion/clean" "$work/chamber-motion/clean" "$work"
convert "$work"/{flat,chamber}-still/clean/0016.png -append "$work/chamber.png"
