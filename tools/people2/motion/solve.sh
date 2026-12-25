#!/bin/bash
# solve.sh <man|woman> <steps> <rig folder with rig.npz of MHR> <work folder> [only=clip,clip]   inputs are in in/; one clip goes to <work>/walk_<sex>.npz, all clips to <work>/fit_<sex>.npz
H=$(cd "$(dirname "$0")" && pwd); mkdir -p "$4"; for s in m f; do cp "$H/in/src_$s.json" "$4/"; gzip -dc "$H/in/src_$s.f32.gz" > "$4/src_$s.f32"; done
exec nice -n 15 ${PYTHON:-python3} -u "$H/../motion_fit.py" "$3" "$H/in" "$4" "$1" "$2" "${@:5}"
