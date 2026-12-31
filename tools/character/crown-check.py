"""Check the edited incisor edges on the actual 24-pose film export."""
import json
import sys
from pathlib import Path

import numpy as np

from dentition import finish
from incisor_profile import audit


def check(base, edit):
    old, new = [json.loads((directory / "scene.json").read_text()) for directory in (base, edit)]
    frames = old["sourceFrames"]
    if frames != new["sourceFrames"] or old["frames"] != new["frames"]:
        raise ValueError("Mismatched takes")
    head = next(m for m in new["meshes"] if m["name"] == "head")
    ids, index, inverse = np.unique(head["sourceIds"], return_index=True, return_inverse=True)
    g = head["groups"][3]
    triangles = inverse[np.array(head["ix"][g["start"]:g["start"]+g["count"]]).reshape(-1, 3)]
    a, b = [np.memmap(directory / "face.bin", "<f4", "r",
                      shape=(len(frames), len(inverse), 3)) for directory in (base, edit)]
    delta = b - a
    moved = np.flatnonzero(np.any(delta != 0, axis=(0, 2)))
    if not moved.size or not np.isin(inverse[moved], triangles).all():
        raise ValueError("Expected only enamel changes")
    if delta[:, :, (0, 2)].any() or delta.min() < 0:
        raise ValueError("Expected only upward trimming")
    if np.isin(ids[inverse[moved]], [18074, 18150]).any():
        raise ValueError("Incisor tip moved")
    cosines = []
    for posed, scene in ((a, old), (b, new)):
        mesh = next(m for m in scene["meshes"] if m["name"] == "head")
        bind = np.array(mesh["positions"]).reshape(-1, 3)[index]
        _, wear = finish(bind, triangles)
        points = posed[:, index, :].astype(float)
        for correction in [0, 1]:
            if correction:
                points[:, :, 1] += wear
            p = points[:, triangles]
            normals = np.cross(p[:, :, 1]-p[:, :, 0], p[:, :, 2]-p[:, :, 0])
            norms = np.linalg.norm(normals, axis=2)
            if not np.all(norms > 1e-12):
                raise ValueError("Degenerate enamel triangle")
            cosines.append(normals / norms[:, :, None])
    minima = [(x*y).sum(axis=2).min() for x, y in zip(cosines[:2], cosines[2:])]
    if min(minima) <= 0:
        raise ValueError(f"Reversed enamel triangle {minima}")
    crossings = [f for f, row in audit(edit, sparse=True).items() if row[0]]
    if crossings:
        raise ValueError(f"Central lip intersection {crossings}")
    print(json.dumps(dict(poses=frames, movedSources=len(np.unique(inverse[moved])),
                          maxTrimMm=float(delta.max()*1000), minNormalDot=minima,
                          centralContactTipsChanged=False, crossingFrames=crossings), indent=2))


if __name__ == "__main__":
    check(*map(Path, sys.argv[1:]))
