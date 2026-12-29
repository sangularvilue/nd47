"""Check a paired Reed export and quantify local contrast on the 768 px still."""

import argparse
import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter


def compare(before, after, left, right):
    old, new = [json.loads((folder / "scene.json").read_text()) for folder in (before, after)]
    if old.get("sourceFrames") != [0, 52, 83, 85, 111, 115, 123, 133]:
        raise ValueError("Expected the sparse Reed study")
    for key in ("frames", "hairOffsets", "sourceFrames", "fps", "clip", "guides"):
        if old[key] != new[key]:
            raise ValueError("Mismatch in " + key)
    for name in ("face.bin", "outfit.bin"):
        if not (before / name).stat().st_size or (before / name).read_bytes() != (after / name).read_bytes():
            raise ValueError("Mismatch in " + name)
    changes = {}
    for key in ("map", "normal", "roughnessMap"):
        def surface(take, folder):
            head = next(m for m in take["meshes"] if m["name"] == "head")
            return np.asarray(Image.open(folder / head["mats"][0][key]).convert("RGB"))
        changed = np.any(surface(old, before) != surface(new, after), axis=2)
        y, x = np.where(changed)
        changes[key] = int(len(y))
        if np.any((y < 490) | (y >= 680) | (x < 390) | (x >= 634)):
            raise ValueError("Unrelated atlas change in " + key)
    if not changes["map"] or not changes["normal"] or changes["roughnessMap"]:
        raise ValueError("Unexpected texture changes")
    samples = {}
    for name, path in [("before", left), ("after", right)]:
        img = np.asarray(Image.open(path).convert("L"), dtype=float)
        if img.shape != (768, 768):
            raise ValueError("Expected square portraits at 768")
        hp = img - gaussian_filter(img, 1.6)
        cells = {}
        for label, x, y, w, h in [("farCheek", 263, 391, 50, 45),
                                   ("nearCheek", 430, 389, 58, 47),
                                   ("lowerLip", 331, 515, 57, 10)]:
            patch = np.s_[y:y+h, x:x+w]
            cells[label] = dict(meanLuma=round(float(img[patch].mean()), 3),
                                highPassRMS=round(float(np.sqrt(np.mean(hp[patch] ** 2))), 3))
        samples[name] = cells
    return dict(sourceFrames=old["sourceFrames"], geometryMatches=True,
                changedTexels=changes, contrast=samples)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("before", "after", "left", "right"):
        parser.add_argument(name, type=Path)
    print(json.dumps(compare(**vars(parser.parse_args())), indent=2, allow_nan=False))
