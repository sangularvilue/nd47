#!/bin/bash
# Rebuilds assets/people2. Needs Python 3 with numpy scipy numba pillow bpy meshoptimizer, and the source packs unpacked in tools/dl:
#   dl/ict/ICT-FaceKit-master            https://github.com/ICT-VGL/ICT-FaceKit (MIT)
#   dl/mpfb                              https://github.com/makehumancommunity/mpfb2 (its CC0 body data only; no add-on code is used)
#   dl/makehuman_system_assets_cc0, dl/shoes01_cc0, dl/shoes02_ccby   MakeHuman community asset packs
#   dl/style                             100STYLE Neutral_ID.bvh, Neutral_FW.bvh https://zenodo.org/records/8127870 (CC BY 4.0)
set -e; cd "$(dirname "$0")/.."; export OUT="$PWD/../assets/people2" OMP_NUM_THREADS=2; [ -d dl ] || { echo "no $PWD/dl"; exit 1; }
mkdir -p cache out; python3 people2/reg.py; python3 people2/uvmap.py; python3 people2/bodyfit.py man woman; python3 people2/hairtex.py; python3 people2/skin.py man woman
for n in man woman; do for p in stand walk; do python3 people2/outfits.py $n $p; done; python3 people2/assemble.py $n; done; python3 people2/crown.py man:Male_Adult_08:cap woman:Female_Adult_01:beanie
