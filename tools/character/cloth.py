"""Offline position-based jacket dynamics on the fitted, skinned drape cache.

The skinned stream remains the reference for strain and contact. The correction
is deliberately bounded. This adds inertia to an existing drape and cannot
repair a layer crossing already present in the reference.
"""

import json
from pathlib import Path
import sys

import numpy as np


def length(x):
    return np.sqrt(np.sum(x * x, axis=-1, keepdims=True))


def simulate(src):
    scene = json.loads((src / "scene.json").read_text())
    if not scene.get("outfitCache") or scene["recipe"]["wardrobe"] != "varsity.v1":
        raise ValueError("Requires a varsity.v1 skinned outfit stream")
    data = next(m for m in scene["meshes"] if m["name"] == "outfit")
    shape = (len(scene["frames"]), len(data["positions"]) // 3, 3)
    source = np.memmap(src / "outfit.bin", np.float32, "r", shape=shape)
    result = source.copy()
    # Limit springs to one panel group. Keep shared vertices and the high
    # collar pinned. Duplicate UV vertices with a shared position move together.
    group = data["groups"][2]
    ix = np.array(data["ix"])
    start, stop = group["start"], group["start"] + group["count"]
    ids, remap = np.unique(ix[start:stop], return_inverse=True)
    fixed = np.isin(ids, np.r_[ix[:start], ix[stop:]])
    _, first, weld = np.unique(
        np.round(source[0, ids], 5), axis=0, return_index=True, return_inverse=True
    )
    triangles = weld[remap].reshape(-1, 3)
    edges = np.vstack([triangles[:, [0, 1]], triangles[:, [1, 2]], triangles[:, [2, 0]]])
    a, b = np.unique(np.sort(edges, axis=1), axis=0).T
    reference = source[:, ids[first]].astype(float)
    # Define freedom by distance from the hem instead of absolute body height.
    h = reference[0, :, 1]
    freedom = np.clip(1 - (h - h.min()) / 0.26, 0, 1)
    freedom[weld[fixed]] = 0
    free = freedom[:, None]
    weighted = free[a] + free[b]
    edge_weight = 1 / np.maximum(1e-8, weighted)
    degree = np.bincount(np.r_[a, b], minlength=len(h))[:, None]
    limit = {"Tailored": 0.004, "Regular": 0.009, "Loose": 0.014}[scene["recipe"]["fit"]]
    dt = 1 / scene["fps"]
    substeps = int(np.ceil(dt * 96))
    step = dt / substeps
    prev = reference[0]
    x = prev.copy()
    v = np.zeros_like(x)
    worst = 0
    for i, frame in enumerate(reference):
        for j in range(1, substeps + 1):
            target = prev + (frame - prev) * (j / substeps)
            before = x
            # Spring back toward the current fitted drape with damping.
            velocity = (frame - prev) / dt
            v = velocity + (v - velocity) * np.exp(-step * 19)
            x = x + step * v + step**2 * (740 * (target - x) + [0, -2.4, 0])
            desired = length(target[a] - target[b])
            x = target + (x - target) * free
            for _ in range(5):
                d = x[a] - x[b]
                force = (1 - desired / np.maximum(length(d), 1e-8)) * d * edge_weight
                change = np.zeros_like(x)
                np.add.at(change, a, -force)
                np.add.at(change, b, force)
                x += 1.38 * free * change / np.maximum(degree, 1)
                delta = x - target
                x = target + delta * np.minimum(1, limit * free / np.maximum(1e-8, length(delta)))
            v = (x - before) / step
        delta = x - frame
        result[i, ids] += delta[weld]
        worst = max(worst, float(length(delta).max()))
        prev = frame
    if not np.isfinite(result).all() or worst > limit + 1e-6:
        raise ValueError("Unstable cloth solve")
    assert np.array_equal(result[:, ids[fixed]], source[:, ids[fixed]])
    result.tofile(src / "cloth.bin")
    print(
        json.dumps(
            dict(
                name=scene["recipe"]["name"],
                mode=scene["mode"],
                frames=len(source),
                dynamicVertices=int((free > 0).sum()),
                maxTravelMM=round(1000 * worst, 3),
                substeps=substeps,
            )
        )
    )


if __name__ == "__main__":
    simulate(Path(sys.argv[1]))
