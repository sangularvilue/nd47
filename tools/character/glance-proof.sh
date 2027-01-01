#!/usr/bin/env bash
# Fresh directory, portrait environment and checkout server as in §130.
set -euo pipefail
work=${1:?output directory}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
unset CHARACTER_FACE_MODULE CHARACTER_FRAMES
case ${2:-all} in
  all)
    mkdir "$work"
    node -e 'const cast = require("./assets/character/audition.json"); console.log(JSON.stringify({...cast.find(r => r.name === "Reed"), maturity: 1}))' >"$work/Reed.json"
    git archive 93a7984 src/character assets/character/{quiet,flow}-track.json tools/character/warning-track.mjs | tar -x -C "$work"
    node "$work/tools/character/warning-track.mjs" "$work/original.json" 100 100 100
    node "$tools/warning-track.mjs" "$work/revised.json" 100 100 100 100
    node "$tools/settle-audit.mjs" "$work/original.json" "$work/revised.json" --recovery >"$work/actors.json"
    g++ -O3 -shared -fPIC -std=c++17 "$tools/filaments.cpp" -o "$work/light.so"
    for tag in original revised; do
      node "$tools/export.cjs" "$work/$tag" 24 "$work/Reed.json" "$work/$tag.json" Talk "$(seq -s, 193 224)"
    done
    for tag in old new; do
      if [[ $tag == old ]]; then cache=original; first=1; stop=33; else cache=revised; first=6; stop=13; fi
      blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/$cache" "$work/$tag" 384 5 "$first" "$stop" 1 tousled passes
      python "$tools/filaments.py" "$work/$cache" "$work/$tag" "$work/light.so" --ss 7 --grain .05 --strength 1.15
    done
    ;;
  --reading|--assemble) ;;
  *) exit 2 ;;
esac
if [[ ${2:-all} != --assemble ]]; then
  node "$tools/export.cjs" "$work/cache" 24 "$work/Reed.json" "$work/revised.json" Talk "$(seq -s, 50 235)"
  python "$tools/glance-check.py" "$work" --validate
  export CHARACTER_FRAMES="$(seq -s, 1 143),$(seq -s, 176 186)"
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$work/cache" "$work/out" 384 5 1 187 1 tousled passes
  python "$tools/filaments.py" "$work/cache" "$work/out" "$work/light.so" --ss 7 --grain .05 --strength 1.15
fi
python "$tools/glance-check.py" "$work" >"$work/glance.json"
bash "$tools/warning-proof.sh" "$work" --assemble
mv "$work/warning-reading.mp4" "$work/glance-reading.mp4"
cp "$work/warning-contact.json" "$work/glance-contact.json"
# Same 32 frames on both sides, then a silent half-speed replay.
ffmpeg -v error -y -framerate 24 -start_number 1 -i "$work/old/%04d.png" \
  -framerate 24 -start_number 1 -i "$work/new/%04d.png" -i "$work/glance-reading.mp4" \
  -filter_complex '[0:v][1:v]hstack,split[a][b];[b]setpts=2*(PTS-STARTPTS),tpad=stop=1:stop_mode=clone,fps=24[s];[a][s]concat=n=2:v=1:a=0,fps=24[v];[2:a]atrim=start=5.958333:end=7.291667,asetpts=PTS-STARTPTS,afade=t=in:d=0.014,afade=t=out:st=1.298:d=0.035,apad=whole_dur=4[voice]' \
  -map '[v]' -map '[voice]' -c:v libx264 -crf 13 -pix_fmt yuv420p -c:a aac -movflags +faststart "$work/glance-pair.mp4"
montage "$work"/{old,new}/{0006,0008,0010}.png -tile 3x2 -crop 232x232+76+83 -geometry +1+1 -quality 97 "$work/glance.jpg"
