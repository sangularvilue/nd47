#!/bin/bash
# The people kit from the bare MHR body to packed garments. Facts, formats and open faults: tools/people2/KIT_NOTES.md
#   WORK=<empty folder> PY=<python with requirements-kit.txt> PYT=<python with torch + mhr> kit_build.sh setup|poses|drape|pack  [sex] [garments...]
#   kit_build.sh setup                 folders, links, body measures
#   kit_build.sh poses man             our stances solved on the MHR body, captured clips, hands (hours on one thread)
#   kit_build.sh drape man [clips...]  every garment that is missing in WORK/cache, clip by clip, 1-2 min a garment and clip
#   kit_build.sh pack man hoodie       writes WORK/out and assets/kit, then the item headers
# Needs in WORK: dl/ (asset packs, see fetch in KIT_NOTES.md), mhr/ (lod1.npz, rig.npz), m2w/ (src_m.*, src_f.* from motion_src.mjs)
set -e; T=$(cd "$(dirname "$0")" && pwd); R=$T/../..; WORK=$(cd "$WORK" && pwd); PY=${PY:-python3}; PYT=${PYT:-$PY}; export OMP_NUM_THREADS=${OMP_NUM_THREADS:-2} OUT=$WORK/out; cd "$WORK"; k() { "$PY" src/kit.py "$@"; }
cmd=$1; sex=$2; shift 2 || shift $#
case $cmd in
  setup) mkdir -p cache/pose out m2w mhr dl; ln -sfn "$T" src; cp -n "$T"/bodies/body_*.json cache/ ;;
  poses) k targets $sex; cp cache/pair_$sex.npz cache/pose/; "$PYT" src/mhr_fit.py mhr cache/pose $sex; cp cache/pose/mhr_$sex.npz cache/; k clay $sex; cp cache/kit_${sex}_shoes.pkl cache/pose/ 2>/dev/null || { "$PY" -c "import sys; sys.path.insert(0,'src'); import kit; kit.hero('$sex')"; cp cache/kit_${sex}_shoes.pkl cache/pose/; }
         "$PYT" src/motion_fit.py mhr cache/pose m2w $sex 500; "$PYT" src/mhr_takes.py mhr cache/pose m2w cache $sex; k clay $sex ;;
  drape) for c in ${@:-stand walk pocket talk cheer cup phone sit}; do k drape $sex $c; done ;;
  pack)  k pack $sex "$@"; mkdir -p "$R/assets/kit"; for g in "$@"; do cp out/kit_${sex}_$g.bin.gz "$R/assets/kit/"; done; "$PY" -I src/kit_items.py "$R/assets/kit" ;;
esac
