"""Summarize 3D lower rim travel in millimetres per frame for the cast."""

import json
import sys
from pathlib import Path

import numpy as np


def summary(actor):
    samples = np.asarray(actor["takes"][0])
    if samples.shape != (186, 4, 3) or not np.isfinite(samples).all():
        raise ValueError("Expected 186 finite samples and four landmarks")
    step = np.linalg.norm(np.diff(samples[:, 0], axis=0), axis=1)
    gap = samples[:, 1, 1] - samples[:, 0, 1]
    return dict(
        name=actor["name"],
        peakMm=round(float(step.max()), 3),
        frame=51 + int(step.argmax()),
        mayPeakMm=round(float(step[55:63].max()), 3),
        gapAt111Mm=round(float(gap[61]), 3),
    )


if __name__ == "__main__":
    rows = [summary(a) for a in json.loads(Path(sys.argv[1]).read_text())]
    if len(rows) != 10 or len({a["name"] for a in rows}) != 10:
        raise ValueError("Expected the complete cast")
    print(
        json.dumps(dict(first=50, last=235, fps=24, point=5517, actors=rows), indent=2)
    )
