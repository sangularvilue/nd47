"""Measure the shirt and jacket in the exported take, in world millimetres."""

import json
from pathlib import Path
import sys

import numpy as np


def inspect(path):
    scene = json.loads((path / "scene.json").read_text())
    i = next(k for k, m in enumerate(scene["meshes"]) if m["name"] == "outfit")
    outfit = scene["meshes"][i]
    frames = np.array(scene["frames"])[:, i, :].reshape(-1, 4, 4).transpose(0, 2, 1)
    n = len(frames)
    vertices = np.memmap(
        path / "outfit.bin", np.float32, "r", shape=(n, len(outfit["positions"]) // 3, 3)
    )
    report = {"name": scene["recipe"]["name"], "fps": scene["fps"], "samples": n}
    for group, name in [(1, "tee"), (2, "varsity")]:
        region = outfit["groups"][group]
        start = region["start"]
        selection = np.unique(outfit["ix"][start : start + region["count"]])
        # Keep a fixed set of garment vertices through the performance.
        height = vertices[0, selection, 1]
        ids = selection[height > height.max() - 0.020]
        xyz = vertices[:, ids] @ frames[:, :3, :3].transpose(0, 2, 1) + frames[:, None, :3, 3]
        if not np.isfinite(xyz).all():
            raise ValueError("Nonfinite garment position")
        report[name] = {
            "points": len(ids),
            "centroidRangeMm": np.ptp(xyz.mean(axis=1) * 1000, axis=0).round(3).tolist(),
            "maxVertexRangeMm": np.ptp(xyz * 1000, axis=0).max(axis=0).round(3).tolist(),
        }
    if scene.get("hairOffsets"):
        d = np.array(scene["hairOffsets"])
        if d.shape != (n, 3) or not np.isfinite(d).all():
            raise ValueError("Invalid hair offsets")
        report["tipPeakMm"] = round(float(np.linalg.norm(d, axis=1).max()) * 1000, 4)
    return report


if __name__ == "__main__":
    print(json.dumps([inspect(Path(p)) for p in sys.argv[1:]], indent=2))
