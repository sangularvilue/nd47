"""Measure projected visible surface in the same 48 by 18 pixel window at the lips."""
from pathlib import Path
import json
import sys

import numpy as np
from aperture import visible_mouth
from dentition import finish
from optics import PORTRAIT


def load(path):
    scene = json.loads((path / 'scene.json').read_text())
    head = next(p for p in scene['meshes'] if p['name'] == 'head')
    _, unique, inverse = np.unique(head['sourceIds'], return_index=True, return_inverse=True)
    slot = head['groups'][3]
    start = slot['start']
    teeth = inverse[np.array(head['ix'][start:start + slot['count']]).reshape(-1, 3)]
    _, wear = finish(np.array(head['positions']).reshape(-1, 3)[unique], teeth)
    posed = np.fromfile(path / 'face.bin', 'f').reshape(len(scene['frames']), -1, 3)
    posed[:, :, 1] += wear[inverse]
    return scene, posed


first, second = map(Path, sys.argv[1:])
scene, before = load(first)
other, after = load(second)
assert scene['sourceFrames'] == other['sourceFrames']
assert scene['frames'] == other['frames']
assert scene['recipe'] == other['recipe']
ids = np.array(next(m for m in scene['meshes'] if m['name'] == 'head')['sourceIds'])
outside = (ids < 16611) | (ids > 17038)
assert np.array_equal(before[:, outside], after[:, outside])
frames = np.flatnonzero(np.any(before != after, axis=(1, 2))).tolist()
assert frames
report = []
for pos in (before, after):
    rows = visible_mouth(scene, pos, frames, offset=PORTRAIT, separate_tip=True)
    for row in rows:
        row['frame'] = scene['sourceFrames'][row['frame']]
    report.append(rows)
print(json.dumps(dict(original=report[0], reach=report[1]), indent=2))
