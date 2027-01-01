"""Verify the seven-frame retake and map the closing phrase to the full reading."""
from pathlib import Path
import json
import shutil
import sys

work = Path(sys.argv[1])
original, revised, full = [work / p for p in ("original", "revised", "cache")]


def scene(folder):
    return json.loads((folder / "scene.json").read_text())


def samples(folder, name, count):
    data = (folder / name).read_bytes()
    stride, remainder = divmod(len(data), count)
    if not stride or remainder:
        raise ValueError(f"Invalid {name} in {folder}")
    return [data[i : i + stride] for i in range(0, len(data), stride)]


a, b, c = map(scene, [original, revised, full])
frames = [0, *range(193, 225)]
if a["sourceFrames"] != frames or a["fps"] != 24 or c["sourceFrames"] != [0, *range(50, 236)]:
    raise ValueError("Unexpected frame range")
for key in a.keys() | b.keys() | c.keys():
    if key != "clip" and a[key] != b[key]:
        raise ValueError("Glance changed " + key)
    if key in ("frames", "hairOffsets", "sourceFrames"):
        if [c[key][c["sourceFrames"].index(f)] for f in frames] != b[key]:
            raise ValueError("Retake timing mismatch " + key)
    elif b[key] != c[key]:
        raise ValueError("Reading changed " + key)
for image in original.glob("*.png"):
    if any(image.read_bytes() != (other / image.name).read_bytes() for other in (revised, full)):
        raise ValueError("Retake changed " + image.name)
for name in ("face.bin", "outfit.bin"):
    x, y = (samples(folder, name, len(frames)) for folder in (original, revised))
    changed = [f for f, u, v in zip(frames, x, y) if u != v]
    if changed != (list(range(198, 205)) if name == "face.bin" else []):
        raise ValueError(f"Unexpected changes in {name} at {changed}")
    z = samples(full, name, len(c["sourceFrames"]))
    if y != [z[c["sourceFrames"].index(f)] for f in frames]:
        raise ValueError(f"Reading changed {name}")
del a, b, c, x, y, z
if "--validate" in sys.argv:
    sys.exit(0)

from eye_motion import measure
import numpy as np

for row, f in enumerate(frames[1:], 1):
    for ext in ("exr", "png"):
        target = work / "new" / f"{row:04d}.{ext}"
        if not 198 <= f <= 204:
            shutil.copyfile(work / "old" / target.name, target)
        shutil.copyfile(target, work / "out" / f"{f - 49:04d}.{ext}")
old, new = (measure(cache, work / tag, 1, len(frames))
            for cache, tag in ((original, "old"), (revised, "new")))
if not np.allclose(old[:, :, 2:5], new[:, :, 2:5]):
    raise ValueError("Globe moved")
report = dict(description="Reed at 24 fps. Pinhole projection excludes lashes and lens blur. Peak opening is the largest positive one-frame difference in mm across frames 196 to 207.",
              sourceFrames=frames[1:], cast=json.loads((work / "actors.json").read_text()))
for tag, v in (("original", old), ("revised", new)):
    report[tag] = dict(pupilFraction=v[:, :, 1].round(4).tolist(),
                       irisPixels=v[:, :, 0].round(2).tolist())
print(json.dumps(report, indent=2, allow_nan=False))
