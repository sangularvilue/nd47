#!/usr/bin/env bash
# Match the §154 clip except for the keyed gaze and lid relaxation layer.
set -euo pipefail
base=${1:?section 154 moving directory}
work=${2:?fresh directory}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1 CHARACTER_STRAIN=1
unset CHARACTER_FACE_MODULE CHARACTER_FRAMES
if [[ ${3:-} != --assemble ]]; then
  mkdir "$work"
  node --input-type=module - "$base/clip.json" "$work/clip.json" <<'JS'
import fs from 'node:fs';
import { listenerTake } from './src/character/listener.mjs';
const take = JSON.parse(fs.readFileSync(process.argv[2]));
const cue = JSON.parse(fs.readFileSync('assets/character/listener.json'));
fs.writeFileSync(process.argv[3],JSON.stringify(listenerTake(take, cue))+'\n');
JS
  node "$tools/export.cjs" "$work/cache" 24 "$base/actor.json" "$work/clip.json" Talk "$(seq -s, 204 227)"
  python "$tools/listener-check.py" "$base/cache" "$work/cache"
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/cache" "$work/out" 544 5 1 25 1 tousled expression passes
  python "$tools/resolve.py" "$work/out" "$work/png" .04
fi
python "$tools/strain-gaze.py" "$work"
ffmpeg -y -v error -framerate 24 -start_number 1 -i "$base/png/%04d.png" -framerate 24 -start_number 1 -i "$work/png/%04d.png" -ss 8.5 -t 1 -i assets/character/cart.ogg \
  -filter_complex '[0:v][1:v]hstack,split[a][b];[b]setpts=2*(PTS-STARTPTS),tpad=stop=1:stop_mode=clone,fps=24[s];[a][s]concat=n=2:v=1:a=0,fps=24[v];[2:a]apad=whole_dur=3[voice]' \
  -map '[v]' -map '[voice]' -t 3 -c:v libx264 -pix_fmt yuv420p -crf 13 -c:a aac -b:a 160k -movflags +faststart "$work/listener.mp4"
