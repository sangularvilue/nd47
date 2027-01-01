"""Check matched inputs and detect normal reversals in the posed Film face."""
import json
from pathlib import Path
import sys

import numpy as np


def read(folder, fullness):
    data = json.loads((folder / 'scene.json').read_text())
    assert data['sourceFrames'] == [0, 119, 135, 211, 216]
    assert data['recipe'].pop('lipFullness', 0) == fullness
    head = next(m for m in data['meshes'] if m['name'] == 'head')
    del head['positions']
    shape = (len(data['frames']), len(head['sourceIds']), 3)
    return data, np.fromfile(folder / 'face.bin', np.float32).reshape(shape), head


def normals(vertices, triangles):
    a, b, c = vertices[triangles].transpose(1, 0, 2)
    n = np.cross(b - a, c - a)
    return n / np.linalg.norm(n, axis=1)[:, None]


before, after = map(Path, sys.argv[1:])
scene, original, mesh = read(before, 0)
comparison, revised, _ = read(after, 100)
assert scene == comparison
for file in [before / 'outfit.bin', *before.glob('*.png')]:
    assert file.read_bytes() == (after / file.name).read_bytes(), file.name
ix = np.array(mesh['ix']).reshape(-1, 3)
contact = [mesh['sourceIds'].index(i) for i in [5533, 5517, 6216, 6470, 5711, 5966]]
for frame, x, y in zip(scene['sourceFrames'], original, revised):
    assert np.array_equal(x[contact], y[contact]), frame
    moved = np.any(x != y, axis=1)
    triangles = ix[np.any(moved[ix], axis=1)]
    dots = np.sum(normals(x, triangles) * normals(y, triangles), axis=1)
    assert dots.size and np.all(dots > 0), frame
    print(frame, len(triangles), float(dots.min()))
