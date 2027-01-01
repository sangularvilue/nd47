#!/usr/bin/env bash
# The portrait environment and checkout server are described in §130.
set -euo pipefail
work=${1:?output folder}
tools=tools/character
export OPENBLAS_NUM_THREADS=1 CHARACTER_CPU_CANVAS=1
unset CHARACTER_FACE_MODULE CHARACTER_FRAMES
frames=89,97,99,102,103,104,105,106,107,108,109,110,135,159,178,187,208,211
if [[ ${2:-} == '' ]]; then
  mkdir "$work"
  node "$tools/warning-track.mjs" "$work/clip.json" 100 100 100 100
  node "$tools/tongue-track.mjs" "$work/clip.json" "$work/reach.json"
  node -p "JSON.stringify({...require('./assets/character/audition.json').find(r=>r.name==='Reed'),maturity:1,lipFullness:100})" >"$work/full.json"
  node "$tools/export.cjs" "$work/base" 24 "$work/full.json" "$work/clip.json" Talk "$frames"
  node "$tools/export.cjs" "$work/final" 24 "$work/full.json" "$work/reach.json" Talk "$frames"
  CHARACTER_FRAMES=7,8,17 blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/base" "$work/old" 1024 16 1 19 1 tousled mouth
  CHARACTER_FRAMES=7,8,17 blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/final" "$work/render" 1024 16 1 19 1 tousled mouth
fi
if [[ ${2:-} != --assemble ]]; then
  CHARACTER_FRAMES=4,5,6,9,10,11,12 blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/base" "$work/old" 1024 16 1 19 1 tousled mouth
  CHARACTER_FRAMES=6,9 blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/final" "$work/render" 1024 16 1 19 1 tousled mouth
fi
python "$tools/tongue-visibility.py" "$work/base" "$work/final" >"$work/visibility.json"
for cache in base final; do
  python "$tools/tongue-contact.py" "$work/$cache" >"$work/$cache-contact.json"
done
cmp "$work/base-contact.json" "$work/final-contact.json"
# Share only poses with identical meshes and scene inputs.
python - "$work" <<'PY'
import json, sys, shutil
from pathlib import Path
import numpy as np
work = Path(sys.argv[1])
a, b = (json.loads((work / folder / 'scene.json').read_text()) for folder in ('base','final'))
assert b['clip']['tracks'].pop('tongueReach')
assert a == b
assert a['sourceFrames'][4:13] == list(range(102,111))
for f in [work/'base'/'outfit.bin', *(work/'base').glob('*.png')]:
    assert f.read_bytes() == (work/'final'/f.name).read_bytes()
x, y = (np.fromfile(work / folder / 'face.bin','f').reshape(len(a['frames']),-1) for folder in ('base','final'))
for i in (4,5,10,11,12):
    assert np.array_equal(x[i],y[i]), i
    name = f'{i:04d}.png'
    shutil.copyfile(work/'old'/name, work/'render'/name)
PY
montage "$work"/{old,render}/{0007,0008,0017}.png -tile 3x2 -crop 292x156+38+57 -geometry +1+1 -quality 98 "$work/tongue.jpg"
# Frames 102–110 with licensed audio followed by a silent fivefold replay.
ffmpeg -v error -y -framerate 24 -start_number 4 -i "$work/old/%04d.png" \
  -framerate 24 -start_number 4 -i "$work/render/%04d.png" -i assets/character/cart.ogg \
  -filter_complex '[0:v][1:v]hstack,trim=end_frame=9,split[a][b];[b]setpts=5*PTS,tpad=stop=4:stop_mode=clone,fps=24[s];[a][s]concat=n=2:v=1:a=0,fps=24[v];[2:a]aresample=48000,atrim=start_sample=204000:end_sample=222000,asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st=0.365:d=0.01,apad=whole_dur=2.25[voice]' \
  -map '[v]' -map '[voice]' -t 2.25 -c:v libx264 -crf 13 -pix_fmt yuv420p -c:a aac -movflags +faststart "$work/tongue.mp4"
