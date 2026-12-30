"""Compare the visible dark patch in two matched eye renders during a glance."""

import json
from pathlib import Path
import sys

import numpy as np

from eye_motion import measure, summarize


def distribution(values):
    return dict(median=round(float(np.median(values)), 3),
                p95=round(float(np.percentile(values, 95)), 3),
                max=round(float(np.max(values)), 3))


def compare(cache, baseline, test):
    first, stop = 1, 25
    with (cache / "scene.json").open() as source:
        ids = json.load(source)["sourceFrames"][first:stop]
    if ids != list(range(121, 145)):
        raise ValueError("Expected the Look back cue on source frames 121 to 144")
    a, b = [measure(cache, path, first, stop, eye_sensor=960, highlight=True) for path in (baseline, test)]
    # The pinhole projection of the original shell is a common reference.
    # Only use frames where both original pupils were largely unobstructed.
    visible = (a[:, :, 1] >= 0.75).all(1)
    adjacent = visible[1:] & visible[:-1]
    result = dict(sourceFrames=ids, sensorWidth=960, cropWidth=384,
                  visible=[i for i, keep in zip(ids, visible) if keep])
    for label, data in (("coated", a), ("refracted", b)):
        residual = data[:, :, 5:7] - data[:, :, 3:5]
        peak = data[:, :, 7]
        summary = summarize(data, ids[0])
        result[label] = dict(
            peakLuma=distribution(peak[visible]),
            peakLumaStep=distribution(np.abs(np.diff(peak, axis=0)[adjacent])),
            medianErrorPx=summary["darkCentreErrorMedianPx"],
            p95ErrorPx=summary["darkCentreErrorP95Px"],
            lensOffsetCorrelationXY=summary["darkCentreCorrelationXY"],
            residualStepPx=distribution(np.linalg.norm(np.diff(residual, axis=0)[adjacent], axis=-1)),
        )
    delta = np.linalg.norm(b[:, :, 5:7] - a[:, :, 5:7], axis=2)
    result["changePx"] = distribution(delta[visible])
    result["peakChangeFrame"] = ids[int(np.argmax(np.where(visible, delta.max(1), -1)))]
    return result


if __name__ == "__main__":
    print(json.dumps(compare(*map(Path, sys.argv[1:])), indent=2, allow_nan=False))
