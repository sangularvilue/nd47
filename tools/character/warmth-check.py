"""Check the sparse smile retake against the original full Flow cache."""
import json
from pathlib import Path
import sys
from incisor_profile import audit

flow, warm = map(Path, sys.argv[1:])
base = json.loads((flow / 'speech/scene.json').read_text())
edit = json.loads((warm / 'scene.json').read_text())
frames = edit['sourceFrames']
if frames != [0, *range(125, 154)] or base['fps'] != edit['fps'] or edit['fps'] != 24:
    raise ValueError('Mismatched frame clock')
head = next(i for i, mesh in enumerate(base['meshes']) if mesh['name'] == 'head')
for i, f in enumerate(frames):
    if edit['frames'][i][head] != base['frames'][f][head]:
        raise ValueError(f'Head transform changed at {f}')
rows = audit(warm, sparse=True)
crossings = [f for f, row in rows.items() if row[0]]
print(json.dumps(dict(first=125, last=153, fps=24, crossingFrames=crossings,
                      matchingHeadTransforms=True, centralGapMm={f:r[1] for f,r in rows.items()}), indent=2))
if crossings:
    raise ValueError('Central incisor collision')
