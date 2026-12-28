#!/bin/sh
# Ten portraits using the same Cycles camera and lighting, posed by the browser.
# Run from repo root with the studio served. Arguments are work dir and curves.so.
set -eu
work=$1
lib=$2
cast=${3:-audition}
case "$cast" in ages|audition|fixed) ;; *) exit 2 ;; esac
mkdir -p "$work"
node - "$work" "$cast" <<'JS'
const { writeFileSync } = require('node:fs');
const fixed = process.argv[3] === 'fixed';
const cast = require('./assets/character/' + (fixed ? 'audition' : process.argv[3]) + '.json');
if (fixed) for (const actor of cast) actor.maturity = 1;
cast.forEach((actor, i) => writeFileSync(process.argv[2]+'/'+i+'.json', JSON.stringify(actor,null,2)+'\n'));
JS
indices="9 0 8 1 2 3 4 5 6 7"
if [ "$cast" = fixed ]; then indices="0 5 8"; fi
for i in $indices; do
  take="$work/$i"
  mkdir -p "$take/out"
  node tools/character/export.cjs "$take" 24 "$work/$i.json" assets/character/audition-track.json Talk 115
  blender -b -t 2 --python-exit-code 1 -P tools/character/cycles.py -- "$take" "$take/out" 448 8 1 2 1 tousled passes
  python tools/character/filaments.py "$take" "$take/out" "$lib" --ss 6 --grain .05 --strength .89
  cp "$take/out/0001.png" "$work/$i.png"
done
if [ "$cast" = fixed ]; then
  python tools/character/fixed-sheet.py "$work" "${4:?provide the audition render directory}"
else
  python tools/character/cast-sheet.py "$work" "$cast"
fi
