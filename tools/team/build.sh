#!/bin/bash
# WORK=<empty folder> PY=<python with numpy scipy scikit-image embreex pillow> MESHOPT=<node_modules/meshoptimizer> tools/team/build.sh [build...]: assets/stadium/team.{bin,json}. About two minutes per build, 1.3 GB
cd "$(dirname "$0")"; for b in ${@:-line back catch staff coach}; do nice -n 15 $PY player.py $b $WORK/$b.raw $WORK/$b.jpg || exit 1; done
nice -n 15 node pack.mjs $WORK ../../assets/stadium line back catch staff coach; echo ENDTEAM
