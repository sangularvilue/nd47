#!/bin/bash
# Bakes assets/tex/clouds.webp and the half-size phone copy (gcc + Pillow). Takes a few minutes.
set -e; cd "$(dirname "$0")"; T=$(mktemp -d); PY=${PY:-python3}
gcc -O3 -ffast-math -fopenmp clouds.c -lm -o $T/clouds; $T/clouds ${1:-4096} ${2:-1024} $T/c.pgm
$PY - $T/c.pgm ../../assets/tex <<'P'
import sys
from PIL import Image
i = Image.open(sys.argv[1]); w, h = i.size; h //= 3
i.save(sys.argv[2] + '/clouds.webp', quality=86, method=6)
j = Image.new('L', (w // 2, h // 2 * 3))
for k in range(3): j.paste(i.crop((0, h * k, w, h * k + h)).resize((w // 2, h // 2), Image.LANCZOS), (0, h // 2 * k))
j.save(sys.argv[2] + '/512/clouds.webp', quality=84, method=6)
P
cp $T/c.pgm ${KEEP:-/dev/null}; rm -r $T
