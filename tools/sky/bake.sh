#!/bin/bash
# Bakes assets/tex/clouds.webp and the half-size phone copy (gcc + Pillow). Takes a few minutes.
set -e; cd "$(dirname "$0")"; T=$(mktemp -d); PY=${PY:-python3}
gcc -O3 -ffast-math -fopenmp clouds.c -lm -o $T/clouds; $T/clouds ${1:-4096} ${2:-1024} $T/c.pgm
$PY - $T/c.pgm ../../assets/tex <<'P'
import sys
import numpy as np
from PIL import Image
i = Image.open(sys.argv[1]); w, h = i.size; h //= 3
# one small round puff ten degrees west of the sun reads as a moon: take it out, bridging the thin cloud on either side
A = np.array(i).astype('f4'); s = w / 4096; cx, cy, r = 3554 * s, 409 * s, 50 * s; x0, x1 = int(cx - r), int(cx + r)
for k in range(3):
    y, x = np.mgrid[int(k * h + cy - r):int(k * h + cy + r), x0:x1]; t = (x - x0) / (x1 - x0); f = A[y, x0 - 1] * (1 - t) + A[y, x1] * t
    d = np.hypot(x - cx, y - k * h - cy) / r; m = np.clip((1 - d) / 0.12, 0, 1); A[y, x] = A[y, x] * (1 - m) + f * m
i = Image.fromarray(np.uint8(A + 0.5))
i.save(sys.argv[2] + '/clouds.webp', quality=86, method=6)
j = Image.new('L', (w // 2, h // 2 * 3))
for k in range(3): j.paste(i.crop((0, h * k, w, h * k + h)).resize((w // 2, h // 2), Image.LANCZOS), (0, h // 2 * k))
j.save(sys.argv[2] + '/512/clouds.webp', quality=84, method=6)
P
cp $T/c.pgm ${KEEP:-/dev/null}; rm -r $T
