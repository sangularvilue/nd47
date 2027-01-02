"""Check final display pixels against the actual coverage of the lash curves."""
import json
from pathlib import Path
import sys

import numpy as np
import OpenEXR
from PIL import Image

work = Path(sys.argv[1])
frames = json.loads((work / "cache/scene.json").read_text())["sourceFrames"]
report = []
for mode in ["fan", "blink"]:
    for path in sorted((work / mode).glob("*.exr")):
        with OpenEXR.File(str(path), separate_channels=True) as exr:
            coverage = exr.channels()["ViewLayer.Lash.R"].pixels.astype("f")
            eye = exr.channels()["ViewLayer.Eye.R"].pixels.astype("f")
        assert np.isfinite(coverage).all() and coverage.max() > 0
        name = path.stem + ".png"
        before, after = [
            np.asarray(Image.open(work / (mode + suffix) / name), dtype=int)
            for suffix in ("-png", "-detail")
        ]
        delta = before - after
        assert delta.min() >= 0 and delta.max() > 0
        assert not delta[coverage == 0].any()
        report.append(dict(frame=frames[int(path.stem)], width=coverage.shape[1],
                           lashArea=float(coverage.sum()), eyeArea=float(eye.sum()),
                           changed=int((delta.max(axis=2) > 0).sum()), maxDrop=int(delta.max())))
        if mode == "fan":
            Image.fromarray(np.uint8(np.clip(coverage, 0, 1) * 255)).save(work / "fan-mask.png")
assert len(report) == 12
(work / "fan.json").write_text(json.dumps(report, indent=2, allow_nan=False) + "\n")
