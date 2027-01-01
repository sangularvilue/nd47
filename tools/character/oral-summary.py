"""Combine measurements of the raw Cycles crops before denoising."""
from pathlib import Path
import sys
import json

folder = Path(sys.argv[1])
report = {}
for name in ('reed', 'imani', 'motion'):
    item = json.loads((folder / (name + '.json')).read_text())
    frames = [r['frame'] for r in item['rows']]
    assert frames == (list(range(121, 145)) if name == 'motion' else [135, 216])
    report[name] = item
print(json.dumps(report, indent=2))
