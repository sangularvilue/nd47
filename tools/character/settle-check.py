"""Verify the two glances share a camera, globe motion, appearance and speech clock."""
import json
from pathlib import Path
import sys

root = Path(sys.argv[1])
tags = ("before", "after")
caches = [root / (tag + "-cache") for tag in tags]
a, b = [json.loads((p / "scene.json").read_text()) for p in caches]
sources = [0, *range(193, 225)]
assert a["sourceFrames"] == sources and a["fps"] == 24
assert all(a[k] == b[k] for k in a if k != "clip")
for path in [*caches[0].glob("*.png"), caches[0] / "outfit.bin"]:
    assert path.read_bytes() == (caches[1] / path.name).read_bytes(), path
x, y = [(c / "face.bin").read_bytes() for c in caches]
stride, remainder = divmod(len(x), len(sources))
assert not remainder and len(x) == len(y)
assert x[:2*stride] == y[:2*stride] and x[22*stride:] == y[22*stride:]
assert x != y
if "--cache" in sys.argv:
    sys.exit(0)

import numpy as np
from eye_motion import measure

data = [measure(cache, root / tag, 1, 33, eye_sensor=960) for cache, tag in zip(caches, tags)]
assert np.allclose(data[0][:, :, 2:5], data[1][:, :, 2:5])
assert all(np.isfinite(v).all() for v in data)
report = dict(
    description="Reed, frames 193–224. Pinhole pupil coverage ignores lashes and lens blur. Eyes in mesh order.",
    sourceFrames=sources[1:], cast=json.loads((root / "cast.json").read_text()),
)
for tag, v in zip(tags, data):
    report[tag] = dict(pupilFraction=v[:, :, 1].round(4).tolist(), irisPixels=v[:, :, 0].round(2).tolist())
print(json.dumps(report, indent=2, allow_nan=False))
