"""Match the displayed pose columns to real exports, including seek positions."""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

out = Path(sys.argv[1])
assets = Path("assets/character")
actors = json.loads((assets / "audition.json").read_text())
clip = json.loads((assets / "quiet-track.json").read_text())
frames = [0, 111, 115, 123]
report = {}
for i, actor in enumerate(actors):
    cache = out / str(i)
    scene = json.loads((cache / "scene.json").read_text())
    assert scene["sourceFrames"] == frames and scene["fps"] == 24
    assert scene["recipe"] == dict(actor, maturity=1), actor["name"]
    # Caches predating the blend slider used the full imported curves.
    scene["clip"]["delivery"].setdefault("articulationMix", 1)
    assert scene["clip"] == clip
    errors = {}
    with Image.open(out / f"{i}.jpg") as sheet:
        assert sheet.size == (1792, 448)
        for slot, source in enumerate(frames):
            tile = sheet.crop((448 * slot, 0, 448 * (slot + 1), 448))
            with Image.open(cache / "out" / f"{slot:04d}.png") as image:
                expected = np.asarray(image.convert("RGB"), dtype=np.float32)
            difference = float(np.abs(expected - np.asarray(tile)).mean())
            assert difference < 3, (i, source, difference)
            errors[source] = round(difference, 4)
    report[actor["name"]] = errors
print(json.dumps(report, indent=2))
