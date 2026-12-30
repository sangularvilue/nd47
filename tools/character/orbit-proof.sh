#!/usr/bin/env bash
set -euo pipefail
work=${1:?new work folder}
mkdir "$work"
export OPENBLAS_NUM_THREADS=1 CHARACTER_CPU_CANVAS=1
tools=tools/character
node "$tools/attention-track.mjs" "$work/track.json"
g++ -O3 -shared -fPIC -std=c++17 "$tools/filaments.cpp" -o "$work/light.so"
for amount in 0 95; do
    node -e 'console.log(JSON.stringify({...require("./assets/character/audition.json")[0],maturity:1,eyeSmile:+process.argv[1]}))' "$amount" >"$work/$amount.json"
    src="$work/$amount"
    node "$tools/export.cjs" "$src" 24 "$work/$amount.json" "$work/track.json" Talk "$(seq -s, 121 144)"
    blender -b -t 2 --python-exit-code 1 -P "$tools/cycles.py" -- "$src" "$src/out" 384 5 1 25 1 tousled passes
    python "$tools/filaments.py" "$src" "$src/out" "$work/light.so" --ss 7 --grain .05 --strength 1.15
done
bash "$tools/orbit-review.sh" "$work/0/out" "$work/95/out" "$work"
node "$tools/orbit-ui.cjs" "$work/web"
node "$tools/orbit-audit.cjs" "$work/track.json" >"$work/orbit.jsonl"
python "$tools/orbit-package.py" "$work/0" "$work/95" "$work/web" "$work/orbit.jsonl" "$work"
