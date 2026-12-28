"""Measure projected sclera overlap with exterior skin in two face-pose caches."""

import argparse
import json
from pathlib import Path

import numpy as np


SOURCE_FRAMES = [0, 115]
STEP = 0.08  # millimetres
CENTRAL_WIDTH = 8  # millimetres either side of the globe centre
# At least 65% reduction in the central band for each eye and pose.
MAX_REMAINING = 0.35


def skin_depth(triangles, x, y):
    depth = np.full((len(x), len(y)), -np.inf)
    low, high = triangles.min(axis=1), triangles.max(axis=1)
    relevant = (
        (low[:, 0] <= x[-1]) & (high[:, 0] >= x[0])
        & (low[:, 1] <= y[-1]) & (high[:, 1] >= y[0])
        & (high[:, 2] > 0)
    )
    for triangle, lo, hi in zip(triangles[relevant], low[relevant], high[relevant]):
        origin, v1, v2 = triangle
        u, v = v1 - origin, v2 - origin
        determinant = u[0] * v[1] - u[1] * v[0]
        # Match the outward-sided skin material seen from head-local +Z.
        if determinant <= 1e-10:
            continue
        i = slice(*np.searchsorted(x, [lo[0], hi[0]]))
        j = slice(*np.searchsorted(y, [lo[1], hi[1]]))
        dx, dy = x[i, None] - origin[0], y[None, j] - origin[1]
        a = (dx * v[1] - dy * v[0]) / determinant
        b = (dy * u[0] - dx * u[1]) / determinant
        hit = (a >= 0) & (b >= 0) & (a + b <= 1)
        z = np.where(hit, origin[2] + a * u[2] + b * v[2], -np.inf)
        np.maximum(depth[i, j], z, out=depth[i, j])
    return depth


def measure(cache):
    scene = json.loads((cache / "scene.json").read_text())
    if scene["fps"] != 24 or scene["sourceFrames"] != SOURCE_FRAMES:
        raise ValueError(f"{cache} must contain source frames 0 and 115 at 24 fps")
    meshes = scene["meshes"]
    head_index = next(i for i, mesh in enumerate(meshes) if mesh["name"] == "head")
    head = meshes[head_index]
    skin = next(group for group in head["groups"] if group["materialIndex"] == 0)
    start, count = skin["start"], skin["count"]
    indices = np.asarray(head["ix"][start:start + count]).reshape(-1, 3)
    eye_indices = [i for i, mesh in enumerate(meshes) if mesh["name"] == "sclera"]
    if len(eye_indices) != 2:
        raise ValueError(f"{cache} must contain two sclera meshes")
    radii = {
        i: 1000 * np.median(np.linalg.norm(np.asarray(meshes[i]["positions"]).reshape(-1, 3), axis=1))
        for i in eye_indices
    }
    vertices = np.fromfile(cache / "face.bin", dtype="<f4").reshape(2, len(head["sourceIds"]), 3)
    results = {}
    for frame, positions, matrices in zip(SOURCE_FRAMES, vertices, scene["frames"]):
        matrices = np.asarray(matrices).reshape(-1, 4, 4).transpose(0, 2, 1)
        face = positions[indices] * 1000
        for i in eye_indices:
            transform = np.linalg.solve(matrices[head_index], matrices[i])
            center = transform[:3, 3] * 1000
            radius = radii[i]
            grid = np.arange(-int(radius / STEP), int(radius / STEP) + 1) * STEP
            radial_squared = grid[:, None] ** 2 + grid[None, :] ** 2
            globe = np.sqrt(np.maximum(radius ** 2 - radial_squared, 0))
            lid = skin_depth(face - center, grid, grid)
            # The front hemisphere can occlude skin in this head-on view.
            overlap = (lid > 0) & (globe > lid)
            side = "+X" if center[0] > 0 else "-X"
            central = overlap & (np.abs(grid[:, None]) <= CENTRAL_WIDTH)
            results[frame, side] = (int(central.sum()) * STEP ** 2, int(overlap.sum()) * STEP ** 2)
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("before_cache", type=Path)
    parser.add_argument("after_cache", type=Path)
    args = parser.parse_args()
    try:
        before, after = measure(args.before_cache), measure(args.after_cache)
    except (OSError, ValueError) as error:
        parser.error(str(error))
    rows = []
    for (frame, side), (central_before, total_before) in sorted(before.items()):
        central_after, total_after = after[frame, side]
        fraction = central_after / central_before if central_before else None
        rows.append({
            "frame": frame,
            "eye": side,
            "central_before_mm2": round(central_before, 2),
            "central_after_mm2": round(central_after, 2),
            "total_before_mm2": round(total_before, 2),
            "total_after_mm2": round(total_after, 2),
            "passed": fraction is not None and fraction <= MAX_REMAINING and total_after < total_before,
        })
    print(json.dumps(rows, separators=(",", ":")))
    return 0 if all(row["passed"] for row in rows) else 1


if __name__ == "__main__":
    raise SystemExit(main())
