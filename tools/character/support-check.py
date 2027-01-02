"""Check §148 against the re-export, including all material and animation inputs."""
import json
from pathlib import Path
import sys

import numpy as np


def read(path, amount):
    scene = json.loads((path / 'scene.json').read_text())
    assert scene['recipe'].pop('cornerSupport', 0) == amount
    assert scene['sourceFrames'] == [0, *range(120, 144)]
    mesh = next(m for m in scene['meshes'] if m['name'] == 'head')
    del mesh['positions']
    p = np.fromfile(path / 'face.bin', 'f').reshape(25, len(mesh['sourceIds']), 3)
    assert np.isfinite(p).all()
    return scene, mesh, p


def normals(p, faces):
    a, b, c = np.moveaxis(p[:, faces].astype(float), 2, 0)
    n = np.cross(b - a, c - a)
    lengths = np.linalg.norm(n, axis=2, keepdims=True)
    assert np.all(lengths > 0)
    return n / lengths


def turns(a, b):
    return int(((a * b).sum(-1) < 0).sum())


def check(old, new):
    scene, head, a = read(old, 0)
    updated, _, b = read(new, 100)
    assert scene == updated
    for path in (old / 'outfit.bin', *old.glob('*.png')):
        assert path.read_bytes() == (new / path.name).read_bytes(), path.name
    ix = np.asarray(head['ix']).reshape(-1, 3)
    moved = np.any(a != b, axis=(0, 2))
    assert moved.any()
    ids = np.asarray(head['sourceIds'])
    assert not np.any(moved & np.isin(ids, [5533, 5517, 6216, 6470, 5711, 5966]))
    patch = ix[moved[ix].any(1)]
    before, after = (normals(x[1:], patch) for x in (a, b))
    summary = dict(vertices=int(moved.sum()), triangles=len(patch),
                   before=turns(before[1:], before[:-1]), after=turns(after[1:], after[:-1]),
                   maxLocalMm=float(1000*np.linalg.norm(b-a, axis=2).max()))
    return summary, before, after, patch


original, revised = map(Path, sys.argv[1:])
a, raw, fixed, patch = check(original/'cache0', revised/'cache0')
b, restrained, edited, other = check(original/'cache100', revised/'cache100')
assert np.array_equal(patch, other)
print(json.dumps(dict(originalSmile=a, restrainedSmile=b,
                      betweenBefore=turns(raw, restrained), betweenAfter=turns(fixed, edited))))
