"""Vertical clearance at upper cutting tips above the lower lip triangle mesh."""
import json
from pathlib import Path
import sys

import numpy as np


def clearance(point, triangles):
    """Highest projected surface at this X,Z, with negative values inside."""
    a, b, c = triangles.transpose(1, 0, 2)
    u, v, w = b - a, c - a, point - a

    def det(x, y):
        return x[:, 0] * y[:, 2] - x[:, 2] * y[:, 0]

    d = det(u, v)
    with np.errstate(invalid='ignore', divide='ignore'):
        s, t = det(w, v) / d, det(u, w) / d
    valid = (abs(d) > 1e-9) & (s >= 0) & (t >= 0) & (s + t <= 1)
    if not valid.any():
        return None
    return round(float((w[:, 1] - s * u[:, 1] - t * v[:, 1])[valid].min()), 3)


def audit(folder):
    scene = json.loads((folder / 'scene.json').read_text())
    head = next(m for m in scene['meshes'] if m['name'] == 'head')
    ids = head['sourceIds']
    xyz = np.memmap(folder / 'face.bin', '<f4', 'r', shape=(len(scene['frames']), len(ids), 3))
    frames = scene.get('sourceFrames', list(range(len(xyz))))
    # Flood the lower-lip patch from the inner rim, crossing UV splits
    # by source ID. Restrict to neighboring skin triangles.
    group = head['groups'][0]
    skin = np.array(head['ix'][group['start']:group['start']+group['count']]).reshape(-1, 3)
    source = np.asarray(ids)[skin]
    seeds = [5517, 5938, 6443]
    for _ in range(5):
        take = np.isin(source, seeds).any(axis=1)
        seeds = np.unique(source[take])
    rows = {}
    for frame in range(203, 209):
        p = xyz[frames.index(frame)].astype(float) * 1000
        rows[frame] = [clearance(p[ids.index(k)], p[skin[take]]) for k in (18074, 18150)]
    return rows


if __name__ == '__main__':
    print(json.dumps({Path(d).name: audit(Path(d)) for d in sys.argv[1:]}, indent=2))
