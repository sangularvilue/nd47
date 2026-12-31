#!/usr/bin/env bash
# Use the full matching 384 px Warning cache and resolved passes from §122.
set -euo pipefail
base=${1:?warning-proof directory}
work=${2:?fresh directory}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
mkdir "$work"
node "$tools/warning-track.mjs" "$work/before.json"
cmp "$base/take.json" "$work/before.json"
node "$tools/warning-track.mjs" "$work/after.json" 100 100
node "$tools/export.cjs" "$work/cache" 24 "$base/recipe.json" "$work/after.json" Talk "$(seq -s, 50 235)"
python - "$base/cache" "$work/cache" <<'PY'
from pathlib import Path
import json, sys
old, new = map(Path, sys.argv[1:])
a, b = (json.loads((d / 'scene.json').read_text()) for d in (old, new))
for key in a.keys() | b.keys():
    if key != 'clip' and a[key] != b[key]:
        raise ValueError('Changed scene field ' + key)
for name in [*old.glob('*.png'), old / 'outfit.bin']:
    if name.read_bytes() != (new / name.name).read_bytes():
        raise ValueError('Changed surface or garment ' + name.name)
x, y = ((d / 'face.bin').read_bytes() for d in (old, new))
stride, extra = divmod(len(x), len(a['frames']))
if extra or len(x) != len(y) or x[:145*stride] != y[:145*stride] or x[178*stride:] != y[178*stride:]:
    raise ValueError('New animation exceeds planned retake')
PY
blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/cache" "$work/out" 384 5 145 178 1 tousled passes
g++ -O3 -shared -fPIC -std=c++17 "$tools/filaments.cpp" -o "$work/light.so"
python "$tools/filaments.py" "$work/cache" "$work/out" "$work/light.so" --ss 7 --grain .05 --strength 1.15
for i in {1..144} {178..186}; do
  f=$(printf %04d "$i")
  cp "$base/out/$f."{png,exr} "$work/out/"
done
bash "$tools/warning-proof.sh" "$work" --assemble
