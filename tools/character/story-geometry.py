"""Compare local skin positions across complete 24 fps quiet and story bakes."""

from pathlib import Path
import json
import sys

import numpy as np


def load(folder):
    scene = json.loads((folder / "scene.json").read_text())
    head = next(mesh for mesh in scene["meshes"] if mesh["name"] == "head")
    ids, columns = np.unique(head["sourceIds"], return_index=True)
    face = np.memmap(folder / "face.bin", "<f4", "r",
                     shape=(len(scene["frames"]), len(head["sourceIds"]), 3))
    if scene.get("sourceFrames", list(range(len(face)))) != list(range(len(face))):
        raise ValueError("Use the full reading export")
    meta = {key: scene["clip"][key] for key in ("duration", "text", "audio", "phones")}
    if scene["fps"] != 24 or len(face) < 236:
        raise ValueError("Expected at least 236 samples at 24 Hz")
    return meta, ids, columns, face


def compare(before, after):
    meta, ids, first, a = load(before)
    other, target, second, b = load(after)
    if not np.array_equal(ids, target) or meta != other:
        raise ValueError("Expected matching voice, clock and landmarks")
    # Select the two bands once on the head in the first neutral pose.
    x, y, z = a[0, first].T
    surface = (ids < 11248) & (z > -0.024)
    patches = {
        "brow": surface & (y > .014) & (y < .045) & (abs(x) < .062),
        "cheek": surface & (y < -.017) & (y > -.052) & (abs(x) > .027),
    }
    landmarks = np.searchsorted(ids, [5533, 5517, 6216, 6470, 5711, 5966])
    if not np.array_equal(ids[landmarks], [5533, 5517, 6216, 6470, 5711, 5966]):
        raise ValueError("Missing lip samples")

    def gaps(points, cols, f):
        sample = points[f, cols[landmarks], 1].astype(float)
        return (sample[::2] - sample[1::2]) * 1000

    report = {}
    for name, points, cols in [("quiet", a, first), ("story", b, second)]:
        aperture = np.array([gaps(points, cols, f)[0] for f in range(82, 88)])
        report[name] = dict(
            centreGap82to87Mm=aperture.round(4).tolist(),
            peakOpeningStepMm=round(float(abs(np.diff(aperture)).max()), 4),
            mayAt111CentreLeftRightMm=gaps(points, cols, 111).round(4).tolist(),
        )
    report["skinPeakDeltaMm"] = {}
    for name, mask in patches.items():
        if not mask.any():
            raise ValueError("Empty facial patch")
        band = {}
        for f in (80, 110, 118, 135, 168, 217, 235):
            diff = b[f, second[mask]] - a[f, first[mask]]
            band[f] = round(float(np.linalg.norm(diff, axis=-1).max()) * 1000, 4)
        report["skinPeakDeltaMm"][name] = band
    return report


if __name__ == "__main__":
    print(json.dumps(compare(*map(Path, sys.argv[1:])), indent=2, allow_nan=False))
