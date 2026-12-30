"""Compare posed lower lip against the two upper central incisor crowns."""

import json
import sys
from pathlib import Path
import numpy as np


def patch(indices, ids, seeds, rings):
    for _ in range(rings):
        picked = indices[np.isin(ids[indices], seeds).any(axis=1)]
        grown = np.unique(ids[picked])
        if len(grown) == len(seeds):
            break
        seeds = grown
    return picked


def crossing(a, b):
    # AABB cull, then test each edge against each opposing triangle.
    mask = (
        (a.min(axis=1)[:, None] <= b.max(axis=1))
        & (a.max(axis=1)[:, None] >= b.min(axis=1))
    ).all(axis=2)
    i, j = np.where(mask)

    def pierce(edges, triangles):
        x, y, z = triangles.transpose(1, 0, 2)
        u, v = y - x, z - x
        hit = np.zeros(len(x), bool)
        for k in range(3):
            start = edges[:, k]
            ray = edges[:, (k + 1) % 3] - start
            h = np.cross(ray, v)
            det = (h * u).sum(axis=1)
            delta = start - x
            q = np.cross(delta, u)
            with np.errstate(divide="ignore", invalid="ignore"):
                s = (delta * h).sum(axis=1) / det
                t = (ray * q).sum(axis=1) / det
                d = (v * q).sum(axis=1) / det
            hit |= (
                (abs(det) > 1e-10)
                & (s >= 0)
                & (t >= 0)
                & (s + t <= 1)
                & (d >= 0)
                & (d <= 1)
            )
        return hit

    return int((pierce(a[i], b[j]) | pierce(b[j], a[i])).sum())


def audit(folder, regions=None, full=False, sparse=False):
    scene = json.loads((folder / "scene.json").read_text())
    head = next(m for m in scene["meshes"] if m["name"] == "head")
    ids = np.array(head["sourceIds"])
    xyz = np.memmap(
        folder / "face.bin", "<f4", "r", shape=(len(scene["frames"]), len(ids), 3)
    )
    frames = scene.get("sourceFrames", list(range(len(xyz))))

    def triangles(g):
        group = head["groups"][g]
        return np.array(
            head["ix"][group["start"] : group["start"] + group["count"]]
        ).reshape(-1, 3)

    crown = patch(triangles(3), ids, [18074, 18150], 100)
    lip = patch(triangles(0), ids, [5517, 5938, 6443], 7)
    if sparse:
        if not frames or frames[0] != 0 or len(frames) < 2 or frames != sorted(set(frames)):
            raise ValueError("Expected calibration and increasing frame numbers")
        return measure(xyz[1:], frames[1:], ids, lip, crown)
    if full:
        if frames != list(range(len(frames))) or len(frames) < 236:
            raise ValueError("Expected complete 24 fps reading")
        return measure(xyz[50:236], range(50, 236), ids, lip, crown)
    if regions:
        info = json.loads((regions / "header.json").read_text())
        indices = np.asarray(info["indices"])
        assert np.array_equal(ids[indices], info["ids"])
        assert np.isin(crown, indices).all() and np.isin(lip, indices).all()
        lookup = np.full(len(ids), -1)
        lookup[indices] = np.arange(len(indices))
        crown, lip, ids = lookup[crown], lookup[lip], ids[indices]
        frames = info["frames"]
        return {
            name: measure(
                np.fromfile(regions / f"{i}.bin", "<f4").reshape(
                    len(frames), len(ids), 3
                ),
                frames,
                ids,
                lip,
                crown,
            )
            for i, name in enumerate(info["names"])
        }
    return measure(
        xyz[frames.index(105) : frames.index(113) + 1], range(105, 114), ids, lip, crown
    )


def measure(xyz, frames, ids, lip, crown):
    rows = {}
    for f, frame in zip(frames, xyz, strict=True):
        p = frame.astype(float) * 1000

        def pos(k):
            return p[np.flatnonzero(ids == k)[0]]

        rows[f] = [
            crossing(p[lip], p[crown]),
            round(pos(5533)[1] - pos(5517)[1], 3),
            *pos(5517)[1:].round(3),
        ]
    return rows


if __name__ == "__main__":
    if sys.argv[1] == "--regions":
        print(json.dumps(audit(Path(sys.argv[2]), Path(sys.argv[3]))))
        sys.exit()
    print(json.dumps({Path(d).name: audit(Path(d)) for d in sys.argv[1:]}, indent=2))
