#!/usr/bin/env bash
# Reproduce the intermediate shading study in isolation from the checkout.
set -euo pipefail
profile=${1:?profile-proof output}
work=${2:?oral-proof output}
mkdir "$work/variant"
cp tools/character/*.py "$work/variant/"
patch -d "$work/variant" -p0 <tools/character/oral-grade.patch
export OPENBLAS_NUM_THREADS=1
CHARACTER_FRAMES=2 blender -b -t 2 --python-exit-code 1 -P "$work/variant/cycles.py" -- "$profile/cache100" "$work/gradient" 1280 24 1 5 1 tousled mouth oral
montage "$work/gradient/0002.png" "$profile/out100/0002.png" "$work/reed/0002.png" -tile 1x3 -crop 352x164+55+74 -geometry +1+1 -quality 98 "$work/oral-grade.jpg"
