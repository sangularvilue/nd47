"""Summarize randomized single-clip judgments for one matched pair of files.

python tools/character/screening-score.py render.mp4 live.mp4 responses/*.json
"""

import argparse
from hashlib import sha256
import json
from math import sqrt
from pathlib import Path
from uuid import UUID


def summarize(rows):
    n = len(rows)
    if not n:
        return {"n": 0}
    k = sum(r["choice"] == "filmed" for r in rows)
    p = k / n
    z = 1.959963984540054
    scale = 1 + z * z / n
    center = (p + z * z / (2 * n)) / scale
    delta = z * sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / scale
    return {
        "n": n,
        "judgedFilmed": k,
        "fraction": round(p, 4),
        "wilson95": [round(max(0, center - delta), 4), round(min(1, center + delta), 4)],
        "veryConfidentFilmed": sum(
            r["confidence"] == "very" and r["choice"] == "filmed" for r in rows
        ),
        "reportedGuess": sum(r["confidence"] == "guess" for r in rows),
        "withPlaybackDrops": sum(bool(r.get("droppedFrames")) for r in rows),
        "unknownPlaybackDrops": sum("droppedFrames" not in r for r in rows),
        "displayWidths": sorted({r["displayWidth"] for r in rows}),
    }


def score(render, control, rows):
    if render == control:
        raise ValueError("Provide a different control")
    seen = set()
    arms = {"control": [], "render": []}
    for row in rows:
        key = UUID(row["trialId"])
        if key in seen:
            raise ValueError("Repeated trial file")
        if row["version"] != 1 or (row["render"], row["control"]) != (render, control):
            raise ValueError("Different screening version or clips")
        if (
            row["stimulus"] not in arms
            or row["choice"] not in ("generated", "filmed")
            or row["confidence"] not in ("guess", "somewhat", "very")
        ):
            raise ValueError("Unexpected response")
        seen.add(key)
        arms[row["stimulus"]].append(row)
    return {
        "renderHash": render,
        "controlHash": control,
        **{name: summarize(arm) for name, arm in arms.items()},
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("render", type=Path)
    parser.add_argument("control", type=Path)
    parser.add_argument("results", nargs="+", type=Path)
    args = parser.parse_args()
    print(
        json.dumps(
            score(
                sha256(args.render.read_bytes()).hexdigest(),
                sha256(args.control.read_bytes()).hexdigest(),
                [json.loads(file.read_text()) for file in args.results],
            ),
            indent=2,
        )
    )
