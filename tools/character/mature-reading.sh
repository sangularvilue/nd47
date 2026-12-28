#!/bin/sh
# Run from the repo root with the editor server and Cycles dependencies from §58.
# The cache includes all 402 posed frames. speech.py renders frames 50–235.
set -eu
work=${1:?work directory}
lib=${2:?path to compiled filaments library}
mkdir -p "$work"
node - "$work" <<'JS'
const fs = require('node:fs');
const r = require('./assets/character/audition.json').find(r => r.name === 'Reed');
if (!r) throw Error('Missing adult Reed');
fs.writeFileSync(process.argv[2] + '/actor.json', JSON.stringify({ ...r, maturity: 1 }, null, 2) + '\n');
JS
node tools/character/export.cjs "$work/reading" 24 "$work/actor.json" assets/character/audition-track.json Talk
python tools/character/speech.py "$work/reading" "$work/film" --look tousled --samples 5 --grain .05 --filaments "$lib"
