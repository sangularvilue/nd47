"""Compare changed tongue triangles with the full dental mesh before and after posing."""
import json
import sys
from pathlib import Path
from importlib import import_module

import numpy as np

contact = import_module('tongue-contact')
folder = Path(sys.argv[1])
head = json.loads((folder / 'head.json').read_text())
ids = np.array(head['sourceIds'])
surface = contact.triangles_for(head, 2)
teeth = contact.triangles_for(head, 3)
allowed = (ids >= 16611) & (ids <= 17038)


def normals(v, t):
    a, b, c = v[t].transpose(1, 0, 2)
    n = np.cross(b-a, c-a)
    return n / np.linalg.norm(n, axis=1)[:, None]


def measure(path):
    samples = np.memmap(path, '<f4', 'r').reshape(len(head['frames']), 2, len(ids), 3)
    peak, minimum = 0, 1
    active, collisions = [], []
    for frame, (a, b) in zip(head['frames'], samples):
        changed = (a != b).any(axis=1)
        assert not changed[~allowed].any()
        if not changed.any():
            continue
        active.append(frame)
        tri = surface[changed[surface].any(axis=1)]
        dots = (normals(a, tri) * normals(b, tri)).sum(axis=1)
        assert np.isfinite(dots).all()
        minimum = min(minimum, float(dots.min()))
        peak = max(peak, float(np.max(b[changed, 2] - a[changed, 2])))
        def hits(v):
            return set(zip(*contact.contact_pairs(v[tri].astype(float), v[teeth].astype(float))))
        new = hits(b)
        if new:
            added = new - hits(a)
            if added:
                collisions.append([frame, len(added)])
    return dict(name=path.stem, active=active, maxLocalAdvanceMM=round(1000*peak, 3),
                minNormalDot=round(minimum, 5), addedContacts=collisions)


actors = [measure(p) for p in sorted(folder.glob('*.bin'))]
print(json.dumps(dict(frames=head['frames'], actors=actors), indent=2))
assert len(actors) == 10 and all(a['active'] and not a['addedContacts'] and a['minNormalDot'] > 0 for a in actors)
