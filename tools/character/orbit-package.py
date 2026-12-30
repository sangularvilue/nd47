"""Confirm that the live editor at frame 136 reproduces the two Cycles inputs."""

import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image


def package(before, after, web, audit, out):
    out.mkdir(exist_ok=True, parents=True)
    report = {}
    for directory, suffix in ((before, "-off"), (after, "")):
        data = json.loads((directory / "scene.json").read_text())
        frames = data["sourceFrames"]
        if frames != [0, *range(121, 145)]:
            raise ValueError("Unexpected pose selection")
        pose = np.memmap(directory / "face.bin", "f", "r").reshape(len(frames), -1)
        browser = np.fromfile(web / ("Reed" + suffix + ".bin"), "f")
        np.testing.assert_array_equal(pose[frames.index(136)], browser)
        report["Reed" + suffix] = "all coordinates identical"
    header, *cast = [json.loads(line) for line in audit.read_text().splitlines()]
    if len(cast) != 10:
        raise ValueError("Missing actor measurements")
    for name in ("Reed", "Imani", "Soren"):
        for suffix in ("", "-off"):
            with Image.open(web / (name + suffix + ".png")) as image:
                image.convert("RGB").save(out / ("orbit-" + name + suffix + ".jpg"),
                                          quality=97, subsampling=0)
    (out / "orbit.json").write_text(json.dumps({
        "filmEditorMatchAt136": report, **header, "agesCast": cast,
    }, indent=2) + "\n")


if __name__ == "__main__":
    package(*map(Path, sys.argv[1:]))
