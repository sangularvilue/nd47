#!/usr/bin/env bash
set -euo pipefail
work=${1:?tongue-proof folder}
for strength in 25 50 75 100; do
  node tools/character/tongue-cast.mjs "$work/reach.json" "$work/actors" "$strength"
  python tools/character/tongue-audit.py "$work/actors" >"$work/cast-$strength.json"
done
python - "$work" <<'PY'
from pathlib import Path
import json, sys
folder = Path(sys.argv[1])
studies = {str(strength): json.loads((folder / f'cast-{strength}.json').read_text())
           for strength in (25, 50, 75, 100)}
(folder / 'tongue-cast.json').write_text(json.dumps(studies, indent=2))
PY
