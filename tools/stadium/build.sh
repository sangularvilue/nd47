#!/bin/bash
# WORK=<folder> PY=<python, see tools/gear/build.sh> MESHOPT=<node_modules/meshoptimizer> tools/stadium/build.sh [piece...]: assets/stadium/fittings.bin
cd "$(dirname "$0")/../gear"; export SHAPES=fittings SHAPES_DIR=../stadium WANT='{"goal":[4600,1100,0],"pylon":[420,120,0],"bench":[5200,1100,0],"bottles":[1500,320],"towels":[900,220],"drinks":[6000,1200,0],"rack":[5400,1200,0],"camera":[6000,1200,0],"handrail":[620,200,0],"cover":[4200,800,0],"loge":[2000,420,0],"logechair":[1150,190,0]}'
nice -n 15 $PY build.py $WORK "$@" || exit 1; nice -n 15 node pack.mjs $WORK ../../assets/stadium/fittings.bin goal pylon bench bottles towels drinks rack camera handrail cover loge logechair
