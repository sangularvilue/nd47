"""Measure the posed lip, cheek and brow landmarks throughout the portrait shot, before encoding."""

import argparse
import json
from pathlib import Path

import numpy as np


def cadence(cache):
    take = json.loads((cache / "scene.json").read_text())
    first, stop = 50, 236
    if take["mode"] != "Talk" or take["fps"] != 24 or len(take["frames"]) < stop:
        raise ValueError("Expected a full 24 fps talk cache including samples 50–235")
    head = next(m for m in take["meshes"] if m["name"] == "head")
    keys = head["sourceIds"]
    xyz = np.memmap(
        cache / "face.bin", np.float32, mode="r", shape=(len(take["frames"]), len(keys), 3)
    )

    def at(k):
        return xyz[first:stop, keys.index(k)] * 1000

    # Rigid head motion cancels because these points are in skull-local space.
    offset = at(5533) - at(5517)
    gap = offset[:, 1]
    flanks = (at(6216) + at(6470) - at(5711) - at(5966)) * 0.5
    delta = np.abs(np.diff(gap))
    if not np.isfinite(offset).all() or not np.isfinite(flanks).all():
        raise ValueError("Nonfinite mouth landmarks")

    def mm(value):
        return round(float(value), 2)

    def lift(i, j):
        # Bilateral average relative to the first frame of the take, not
        # the first frame of the excerpt. Exclude rigid head translation.
        base = xyz[0, keys.index(i), 1] + xyz[0, keys.index(j), 1]
        return list(map(mm, 0.5 * (at(i)[:, 1] + at(j)[:, 1] - 1000 * base)))

    return dict(
        first=first,
        fps=24,
        units="mm in head space",
        peakChange=mm(delta.max()),
        peakAtFrame=first + 1 + int(delta.argmax()),
        p95Change=mm(np.percentile(delta, 95)),
        gap=list(map(mm, gap)),
        # ICT points of maximum vertical smile displacement at either commissure.
        cornerLift=lift(6185, 5680),
        cornerSpan=list(map(mm, np.abs(at(6185)[:, 0] - at(5680)[:, 0]))),
        cheek=lift(1153, 3372),
        brow=lift(482, 2723),
        # Positive depth puts the upper landmark in front of the lower.
        depth=list(map(mm, offset[:, 2])),
        flankSpan=list(map(mm, np.abs(flanks[:, 0]))),
        flankLift=list(map(mm, flanks[:, 1])),
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    args = parser.parse_args()
    print(json.dumps(cadence(args.cache), separators=(",", ":")))
