#!/bin/bash
# WORK=<folder> PY=<python, see tools/gear/build.sh> MESHOPT=<node_modules/meshoptimizer> tools/street/build.sh [piece...]: assets/street/street.bin
cd "$(dirname "$0")/../gear"; B='[4600,1500]' K='[8600,2400]'; export KEEP=1 SHAPES=street SHAPES_DIR=../street WANT="{\"lamp\":[4600,1100],\"bin0\":$B,\"bin1\":$B,\"bin2\":$B,\"recycle\":[2600,700],\"hydrant\":[5400,1300],\"barrier\":[3400,900],\"hoop0\":[1000,300],\"hoop1\":[1500,420],\"bike0\":$K,\"bike1\":[8800,3000],\"bike2\":$K}"
nice -n 15 $PY build.py $WORK "$@" || exit 1; nice -n 15 node pack.mjs $WORK ../../assets/street/street.bin lamp bin0 bin1 bin2 recycle hydrant barrier hoop0 hoop1 bike0 bike1 bike2
