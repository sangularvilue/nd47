#!/usr/bin/env bash
# Use §113 Soren motion as the full-frame control. Supply its original
# e306125 export cache separately for the higher resolution crops.
set -euo pipefail
out=${1:?new directory}
take=${2:?inflection take}
recipe=${3:?zero weight recipe}
control=${4:?original export cache}
old=${5:?original stubble motion directory containing 0/}
tools=tools/character
export CHARACTER_CPU_CANVAS=1 OPENBLAS_NUM_THREADS=1
if [[ ${6:-} != --assemble ]]; then
  mkdir "$out"
  node "$tools/export.cjs" "$out/new" 24 "$recipe" "$take" Talk "$(seq -s, 156 179)"
  for data in face.bin outfit.bin; do cmp "$control/$data" "$out/new/$data"; done
  for variant in base finish; do
    cache=$control
    if [[ $variant == finish ]]; then cache=$out/new; fi
    CHARACTER_FRAMES=2,10,18 blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$cache" "$out/$variant" 1280 12 1 25 1 tousled eyes passes
    python "$tools/resolve.py" "$out/$variant" "$out/$variant/clean" .05
    convert "$out/$variant/clean/"*.png -append "$out/$variant.png"
  done
  convert "$out/base.png" "$out/finish.png" +append "$out/ab.png"
  g++ -O3 -shared -fPIC -std=c++17 "$tools/filaments.cpp" -o "$out/light.so"
  blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$out/new" "$out/movie" 320 5 1 25 1 tousled passes
  python "$tools/filaments.py" "$out/new" "$out/movie" "$out/light.so" --ss 6 --grain .05 --strength 1.15
  node "$tools/iris-layer-web.cjs" "$out/fill" "$take"
fi
convert "$out/ab.png" -quality 97 "$out/iris-layer.jpg"
montage "$out/fill"/soren-{film,studio}-{before,after}.png -tile 2x2 -crop 320x148+96+152 -geometry +1+1 -quality 97 "$out/iris-layer-web.jpg"
ffmpeg -v error -framerate 24 -start_number 1 -i "$old/0/%04d.png" \
  -framerate 24 -start_number 1 -i "$out/movie/%04d.png" \
  -filter_complex '[0:v][1:v]hstack=inputs=2,split[a][b];[b]setpts=3*(PTS-STARTPTS),tpad=stop=2:stop_mode=clone,fps=24[slow];[a][slow]concat=n=2:v=1:a=0,fps=24[v]' \
  -map '[v]' -an -t 4 -pix_fmt yuv420p -c:v libx264 -crf 13 -movflags +faststart "$out/iris-layer.mp4"
