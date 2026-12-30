"""Compare Flow caches from release-audit.cjs, including subframe rim velocity."""

import json
import sys
from pathlib import Path

import numpy as np


def load(folder):
    header = json.loads((folder / "header.json").read_text())
    names = header["names"]
    if (
        len(set(names)) != 10
        or len(names) != 10
        or header["frames"] != [105 + i / 2 for i in range(17)]
    ):
        raise ValueError("Expected ten actors at 48 Hz for frames 105–113")
    ids = header["ids"]
    data = {}
    for i, name in enumerate(names):
        xyz = np.fromfile(folder / f"{i}.bin", "<f4").reshape(17, len(ids), 3)
        if not np.isfinite(xyz).all():
            raise ValueError(f"Nonfinite pose for {name}")
        data[name] = xyz
    return ids, data


def compare(baseline, candidate, profile):
    ids, before = load(baseline)
    new_ids, after = load(candidate)
    contacts = json.loads(profile.read_text())
    if (
        ids != new_ids
        or before.keys() != after.keys()
        or contacts.keys() != after.keys()
    ):
        raise ValueError("Incompatible topology or cast")
    report = {}
    for name, xyz in after.items():
        rows = contacts[name]
        if sorted(map(float, rows)) != [105 + i / 2 for i in range(17)]:
            raise ValueError(f"Incomplete contact check for {name}")
        if any(row[0] for row in rows.values()) or abs(rows["111"][1]) > 0.2:
            raise ValueError(f"Crossing or missed closure for {name}")
        changed = np.flatnonzero(np.any(xyz != before[name], axis=(1, 2)))
        if any(i not in (7, 8, 9) for i in changed):
            raise ValueError(f"Change outside release for {name}")
        rim = ids.index(5517)

        def peak(p):
            delta = np.diff(p[:, rim].astype(float), axis=0)
            return round(float(np.linalg.norm(delta, axis=1).max()) * 1000, 3)

        old, new = peak(before[name]), peak(xyz)
        if new > old or (name == "Soren" and new > 4):
            raise ValueError(f"Excessive rim travel for {name}")
        report[name] = dict(
            beforeMm=old,
            afterMm=new,
            changedFrames=(105 + changed / 2).tolist(),
            gapAt111Mm=rows["111"][1],
        )
    return dict(fps=48, first=105, last=113, point=5517, crossingPoses=0, actors=report)


if __name__ == "__main__":
    print(json.dumps(compare(*map(Path, sys.argv[1:])), indent=2))
