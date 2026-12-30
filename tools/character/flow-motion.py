"""Use the same two crowns and lip patch over the entire rendered interval."""

import json
from pathlib import Path
import sys

import numpy as np

from incisor_profile import audit


def summarize(rows):
    measures = np.asarray(list(rows.values()))
    speed = np.linalg.norm(np.diff(measures[:, 2:], axis=0), axis=1)
    opening = measures[:, 1]
    peak = int(speed.argmax())
    return {
        "crossingFrames": [f for f, row in rows.items() if row[0]],
        "peakStepMm": round(float(speed[peak]), 3),
        "peakAt": peak + 51,
        "peakStepDuringMayMm": round(float(speed[55:63].max()), 3),
        "sealAt111Mm": float(opening[61]),
        "peakOpeningMm": float(opening.max()),
        "frames": rows,
    }


if __name__ == "__main__":
    result = dict(
        fps=24,
        first=50,
        last=235,
        columns=[
            "crossing triangle pairs",
            "central gap mm",
            "lower rim Y mm",
            "lower rim Z mm",
        ],
        speedPlane="local YZ",
    )
    for key, path in zip(["story", "flow"], sys.argv[1:], strict=True):
        result[key] = summarize(audit(Path(path), full=True))
    print(json.dumps(result, allow_nan=False))
