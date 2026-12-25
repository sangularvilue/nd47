#!/bin/bash
# WORK=<folder> PY=<python with numpy scipy scikit-image embreex pillow> MESHOPT=<node_modules/meshoptimizer> tools/gear/build.sh [piece...]: assets/props/tailgate.bin (two minutes, under 1.5 GB)
cd "$(dirname "$0")"; nice -n 15 $PY build.py $WORK "$@" || exit 1; nice -n 15 node pack.mjs $WORK ../../assets/props/tailgate.bin tent table cover chair lawnchair cooler coolerOpen softcooler kettle gas jug board beanbag food_burgers food_chips food_chili food_drinks food_sweets
