#!/usr/bin/env bash
set -euo pipefail
previous=${1:?§95 attention directory}
work=${2:?diction directory with resolved reading}
for side in before after; do
    src="$previous/take/light/frames"
    if [[ "$side" == after ]]; then src="$work/reading/frames"; fi
    mkdir "$work/$side"
    for i in {1..24}; do
        ln -s "$(realpath -e "$src/$(printf '%04d.png' "$((i+120))")")" "$work/$side/$(printf '%04d.png' "$i")"
    done
done
bash tools/character/orbit-review.sh "$work/before" "$work/after" "$work"
mv "$work/orbit.mp4" "$work/diction.mp4"
montage "$work/before"/{0013,0015,0017}.png "$work/after"/{0013,0015,0017}.png -tile 3x2 -geometry +1+1 -quality 96 "$work/diction.jpg"
