"""Confirm paired portrait caches differ only in the intended skin maps."""

import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image


def read(folder, value):
    data = json.loads((folder / "scene.json").read_text())
    assert data["sourceFrames"] == [0, 119, 135, 211, 216]
    assert data["recipe"].pop("weathering", 0) == value
    data["recipe"].setdefault("cornerSupport", 0)
    return data


before, after = map(Path, sys.argv[1:])
scene = read(before, 0)
assert scene == read(after, 100)
skin = next(m for m in scene["meshes"] if m["name"] == "head")["mats"][0]
changed = {
    p.name for p in before.iterdir() if p.is_file() and p.read_bytes() != (after / p.name).read_bytes()
}
assert changed == {"scene.json", skin["map"], skin["normal"]}, changed
report = {"identity": scene["recipe"]["identity"], "frames": scene["sourceFrames"]}
for field in ("map", "normal"):

    def texture(folder):
        with Image.open(folder / skin[field]) as image:
            return np.asarray(image.convert("RGB"), dtype=float)

    a, b = texture(before), texture(after)
    assert a.shape == b.shape == (1024, 1536, 3)
    delta = np.abs(b - a)
    assert not delta[:, 1024:].any()
    for x, y in [(362, 286), (662, 286), (512, 583)]:
        assert not delta[y - 8 : y + 8, x - 20 : x + 20].any()
    changed_pixels = delta.max(axis=2) > 0
    report[field] = {
        "pixels": int(changed_pixels.sum()),
        "median_abs_rgb_change": np.median(delta[changed_pixels], axis=0).tolist(),
    }
print(json.dumps(report, allow_nan=False))
