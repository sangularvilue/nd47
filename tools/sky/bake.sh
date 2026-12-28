#!/bin/bash
# Bakes the cloud deck (assets/tex/clouds.webp, the phone copy, film_assets/clouds.webp at twice the size) and the shadow it throws (assets/gi/clouds.webp).
# gcc + numpy + Pillow. SEED picks another sky: keep the campus in the sun at the start (see the shade map). Takes a few minutes.
set -e; cd "$(dirname "$0")"; T=$(mktemp -d); PY=${PY:-python3}; export SEED=${SEED:-33}
gcc -O3 -march=native -ffast-math -fopenmp clouds.c -lm -o $T/clouds; $T/clouds dome ${1:-8192} ${2:-2048} $T/c.pgm; $T/clouds shade 512 448 $T/s.pgm
mkdir -p ../../film_assets
$PY - $T ../../assets ../../film_assets <<'P'
import sys
from PIL import Image
t, a, f = sys.argv[1:4]; i = Image.open(t + '/c.pgm'); w, h = i.size; h //= 3
def small(k, W, H):  # each layer on its own, or their edges would mix
    j = Image.new('L', (W, H * 3))
    for n in range(3): j.paste(i.crop((0, h * n, w, h * n + h)).resize((W, H), Image.LANCZOS), (0, H * n))
    return j
i.save(f + '/clouds.webp', quality=92, method=6)
small(i, 4096, 1024).save(a + '/tex/clouds.webp', quality=88, method=6); small(i, 2048, 512).save(a + '/tex/512/clouds.webp', quality=86, method=6)
s = Image.open(t + '/s.pgm'); b = Image.new('L', s.size, 255); b.paste(s.crop((6, 6, s.width - 6, s.height - 6)), (6, 6)); b.save(a + '/gi/clouds.webp', quality=90, method=6)
P
rm -r $T
