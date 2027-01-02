"""Check matched inputs and detect normal reversals in the posed Film face."""

import json
from pathlib import Path
import sys

import numpy as np


def read(folder, restraint, bias, frames):
    data = json.loads((folder / "scene.json").read_text())
    assert data["sourceFrames"] == frames
    assert data["recipe"].pop("restraint", 0) == restraint
    assert data["recipe"].pop("smileBias", 0) == bias
    head = next(m for m in data["meshes"] if m["name"] == "head")
    del head["positions"]
    shape = (len(data["frames"]), len(head["sourceIds"]), 3)
    return data, np.fromfile(folder / "face.bin", np.float32).reshape(shape), head


def normals(vertices, triangles):
    a, b, c = vertices[triangles].transpose(1, 0, 2)
    n = np.cross(b - a, c - a)
    return n / np.linalg.norm(n, axis=1)[:, None]


import argparse

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("before", type=Path)
parser.add_argument("after", type=Path)
parser.add_argument("--report", action="store_true", help="record all normal changes over 90 degrees")
args = parser.parse_args()
before, after = args.before, args.after
motion = before.name == "cache0"
frames = [0, *range(120, 144)] if motion else [0, 119, 135, 211, 216]
response = (10, -95) if before.name == "Reed" else (100, 0)
scene, original, mesh = read(before, 0, 0, frames)
comparison, revised, _ = read(after, *response, frames)
assert np.isfinite(revised).all() and np.isfinite(original).all()
assert scene == comparison
for file in [before / "outfit.bin", *before.glob("*.png")]:
    assert file.read_bytes() == (after / file.name).read_bytes(), file.name
ix = np.array(mesh["ix"]).reshape(-1, 3)


def compare(x, y, frame):
    moved = np.any(x != y, axis=1)
    triangles = ix[np.any(moved[ix], axis=1)]
    dots = np.sum(normals(x, triangles) * normals(y, triangles), axis=1)
    assert np.isfinite(dots).all()
    changed = triangles[dots <= 0]
    ids = np.array(mesh["sourceIds"])[changed]
    return dict(
        frame=frame,
        triangles=len(dots),
        minimum=float(dots.min()) if dots.size else None,
        flagged=ids.tolist(),
    )


rows = []
for frame, x, y in zip(scene["sourceFrames"], original, revised):
    if frame == 211:
        assert np.array_equal(x, y), frame
    rows.append(compare(x, y, frame))
report = dict(between_settings=rows)
if motion:
    for name, clip in (("control", original), ("restrained", revised)):
        # The first cache sample is an isolated camera anchor.
        report[name] = [compare(x, y, frame) for x, y, frame in zip(clip[1:], clip[2:], frames[2:])]
print(json.dumps(report, allow_nan=False))
if not args.report and any(row["flagged"] for row in rows):
    raise SystemExit("Check the flagged triangles before adoption")
