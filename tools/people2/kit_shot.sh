#!/bin/bash
# Pictures of the kit people on the bare stage.  kit_shot.sh <out folder> women|men   needs node + playwright, $PY with pillow; CDN=<folder with cached three.js files> if there is no network
T=$(cd "$(dirname "$0")" && pwd); export ROOT=${ROOT:-$T/../..} H=1000 W=1500; O=$1; mkdir -p $O/i $O/p $O/b; PY=${PY:-python3}; [ "$2" = men ] && q="only=0,2,4&row=1&gap=0.95" || q="set=women&row=1&gap=0.8"
Q="$q&clip=idle&t=1.2" node $T/stage.cjs $O/i kit f=400,1.4,-303.8,400,0.88,-300,32
Q="$q&t=1.2" node $T/stage.cjs $O/p kit p=400,1.4,-303.8,400,0.88,-300,32 n=399.5,1.5,-301.7,399.4,1.2,-300,46 m=400.6,1.5,-301.7,400.7,1.2,-300,46
Q="$q&clip=idle&t=2&h=3.14" node $T/stage.cjs $O/b kit b=400,1.4,-303.8,400,0.88,-300,32 s=402.4,1.4,-302.6,400,0.85,-300,38
$PY -I $T/montage.py $O/sheet.jpg 1000 3 $O/i/f.jpg $O/p/p.jpg $O/b/b.jpg $O/p/n.jpg $O/p/m.jpg $O/b/s.jpg
