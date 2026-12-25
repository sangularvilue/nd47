#!/bin/bash
# Rebuild assets/basilica/gi.webp after a change to the model. bake.sh <folder with three.mjs and addons as .mjs> <work folder> [rays] [passes]: passes are averaged, for less noise
set -e; D=$(cd "$(dirname "$0")" && pwd); A=$D/../../assets/basilica; W=$2; mkdir -p $W; PY=${PYTHON:-python3}
cat > $W/load.mjs <<EOF
import { pathToFileURL as u } from 'url'; const N = '$1/';
export const resolve = (s, c, n) => s === 'three' ? { url: u(N + 'three.mjs').href, shortCircuit: true } : s.startsWith('three/addons/') ? { url: u(N + s.split('/').pop().replace(/(\.module)?\.js$/, (m) => m.replace('.js', '.mjs'))).href, shortCircuit: true } : n(s, c);
export const load = (url, c, n) => n(url, /\/src\/.*\.js$/.test(url) ? { ...c, format: 'module' } : c);
EOF
echo "globalThis.location ??= { search: '', hash: '' }; import { register } from 'module'; register('file://$W/load.mjs');" > $W/reg.mjs
node --import $W/reg.mjs $D/dump.mjs $W/scene.bin; $PY $D/pack.py glass $A/glass.webp $W/glass.rgb; $PY $D/pack.py shade $W/scene.bin $A
gcc -O3 -march=native -fno-math-errno -fopenmp $D/bake.c -lm -o $W/bake; L=; time for i in $(seq 0 $((${4:-4} - 1))); do OMP_NUM_THREADS=${THREADS:-3} $W/bake $W/scene.bin $W/glass.rgb $W/out$i.raw ${3:-128} $i; L=$L,$W/out$i.raw; done; $PY $D/pack.py gi ${L#,} 68 36 154 $A
