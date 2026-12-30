"""Check planar eye export and lash direction on the Look back blink and return."""

from pathlib import Path
import json
import sys

import numpy as np
from PIL import Image

from eyelids import Lashes


def check(folder):
    data = json.loads((folder / "scene.json").read_text())
    globes = [p for p in data["meshes"] if p["name"] == "sclera"]
    if len(globes) != 2:
        raise ValueError("Expected two sclera meshes")
    images = []
    for part in globes:
        xyz = np.reshape(part["positions"], (-1, 3))
        uv = np.reshape(part["uv"], (-1, 2))
        np.testing.assert_allclose(uv, 0.5 + xyz[:, :2] / 0.03046, atol=1e-7)
        image = Image.open(folder / part["mats"][0]["map"]).convert("RGB")
        if image.size != (512, 512) or image.getpixel((256, 256)) != (255, 255, 255):
            raise ValueError("Unexpected sclera map")
        images.append(np.asarray(image))
    if np.array_equal(*images):
        raise ValueError("Identical vascular patterns")
    head = next(p for p in data["meshes"] if p["name"] == "head")
    groom = Lashes(head)
    poses = np.fromfile(folder / "face.bin", "f").reshape(-1, len(head["sourceIds"]), 3)
    upper = groom.upper
    result = {}
    for frame in (123, 128, 136):
        points = groom.points(poses[data["sourceFrames"].index(frame)])
        lengths = np.linalg.norm(np.diff(points, axis=1), axis=2)
        np.testing.assert_allclose(lengths, groom.length, atol=1e-8)
        lift = (points[upper, -1, 1] - points[upper, 0, 1]) * 1000
        result[frame] = round(float(np.median(lift)), 3)
    if not result[123] < 0 < result[136]:
        raise ValueError("Upper lashes should turn down on closure and up on return")
    return {"upperCount": int(upper.sum()), "medianTipHeightAboveRootMm": result}


if __name__ == "__main__":
    print(json.dumps(check(Path(sys.argv[1])), indent=2))
