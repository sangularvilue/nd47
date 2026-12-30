#!/usr/bin/env bash
# Run sequentially after release-proof.sh on the same Story directory.
set -euo pipefail
work=${1:?Story proof directory}
tools=tools/character
python "$tools/release-section.py" "$work/speech" "$work/exit" >"$work/exit.svg"
python "$tools/incisor_profile.py" "$work/speech" "$work/exit" >"$work/exit-profile.json"
for take in original exit; do
  clip="$work/exit.json"
  if [[ "$take" == original ]]; then clip=assets/character/story-track.json; fi
  node "$tools/release-audit.cjs" "$clip" "$work/$take-oral"
  python "$tools/incisor_profile.py" --regions "$work/speech" "$work/$take-oral" >"$work/$take-oral.json"
done
python - "$work" <<'PY'
from pathlib import Path
import json, sys
work=Path(sys.argv[1])
before, after = [json.loads((work / (name+'-oral.json')).read_text()) for name in ('original','exit')]
if len(before)!=10 or before.keys()!=after.keys():
    raise ValueError('Mismatched cast')
for name, frames in after.items():
    if len(frames)!=17 or frames.keys()!=before[name].keys():
        raise ValueError('Mismatched poses on '+name)
    for f, (crossings,*_) in frames.items():
        if crossings:
            raise ValueError(f'{name} at {f} still has {crossings} crossing pairs')
    if abs(frames['111'][1])>.2:
        raise ValueError('Failed M closure on '+name)
for take in [before,after]:
    print(sum(row[0]>0 for frames in take.values() for row in frames.values()),'of 170 poses intersect')
PY
