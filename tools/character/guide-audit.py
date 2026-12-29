"""Measure portable guide lengths and flag possible head intersections.

The sign is the nearest triangle centre's plane, not a watertight
inside/outside query. The test covers guide samples above the jaw only.
"""

import json
import sys
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree


def measure(folder):
    scene = json.loads((folder / "scene.json").read_text())
    guides = np.asarray(scene["guides"]).reshape(len(scene["guides"]), -1, 3)
    head = next(part for part in scene["meshes"] if part["name"] == "head")
    vertices = np.memmap(
        folder / "face.bin", dtype="<f4", mode="r", shape=(len(head["sourceIds"]), 3)
    )
    triangles = vertices[
        np.asarray(head["ix"][: head["groups"][0]["count"]]).reshape(-1, 3)
    ]
    normals = np.cross(
        triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0]
    )
    normals /= np.maximum(np.linalg.norm(normals, axis=-1, keepdims=True), 1e-12)
    centers = triangles.mean(axis=1)
    points = guides[:, 2:].reshape(-1, 3)
    _, ids = cKDTree(centers).query(points)
    signed = np.einsum("ij,ij->i", points - centers[ids], normals[ids])
    flagged = (signed < -0.004) & (points[:, 1] > -0.09)
    lengths = np.linalg.norm(np.diff(guides, axis=1), axis=-1).sum(1)
    return dict(
        actor=scene["recipe"]["name"],
        guides=len(guides),
        medianMm=round(float(np.median(lengths) * 1000), 2),
        samples=len(points),
        flagged=int(flagged.sum()),
        flaggedPercent=round(100 * float(flagged.mean()), 4),
    )


if __name__ == "__main__":
    print(json.dumps([measure(Path(p)) for p in sys.argv[1:]], indent=2))
