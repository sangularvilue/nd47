#!/bin/bash
# Rebuild assets/mainhall/gi.bin after a change to the model: bake.sh <loader.mjs for node --import> <work folder> [rays]
set -e; D=$(cd "$(dirname "$0")" && pwd); W=$2; mkdir -p $W $D/../../assets/mainhall
node --import $1 $D/dump.mjs $W; gcc -O3 -march=native -fno-math-errno -fopenmp $D/bake.c -lm -o $W/bake; for k in 0 1; do OMP_NUM_THREADS=${THREADS:-2} $W/bake $W/scene$k.bin $W/out$k.raw ${3:-256}; done; ${PYTHON:-python3} $D/pack.py $W $D/../../assets/mainhall/gi.bin
