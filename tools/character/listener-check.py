"""Isolate the authored eye treatment across matched motion exports."""
import json
from pathlib import Path
import sys
import numpy as np

base, variant = map(Path, sys.argv[1:])
def read(folder):
    return json.loads((folder / "scene.json").read_text())

a, b = read(base), read(variant)
assert len(b["clip"]["delivery"].pop("eyeAdjustments")) == 8
for m, n in zip(a["meshes"], b["meshes"], strict=True):
    assert m == n
for left, right in zip(a["frames"], b["frames"], strict=True):
    for mesh, u, v in zip(a["meshes"], left, right, strict=True):
        if mesh["name"] not in ("sclera", "iris"):
            assert u == v, mesh["name"]
a.pop("frames")
b.pop("frames")
assert a == b
for path in base.iterdir():
    if path.name not in ("scene.json", "face.bin"):
        assert path.read_bytes() == (variant / path.name).read_bytes(), path
head = next(m for m in a["meshes"] if m["name"] == "head")
def posed(folder):
    return np.fromfile(folder / "face.bin", np.float32).reshape(-1, len(head["sourceIds"]), 3)
delta = np.linalg.norm(posed(base) - posed(variant), axis=2) * 1000
assert np.isfinite(delta).all()
assert delta.max() > 0 and delta[0].max() == 0
assert delta[np.asarray(a["sourceFrames"]) >= 217].max() == 0
# The cavity material also includes the socket. The source expression
# shapes have small nonlocal deltas, including a slight tongue response.
group = head["groups"][3]
ids = head["ix"][group["start"]:][:group["count"]]
assert delta[:, ids].max() == 0
lower = np.reshape(head["positions"], (-1, 3))[:, 1] < -0.04
print("Peak facial change in mm", delta.max())
print("Peak change below -40 mm in head space", delta[:, lower].max())
print("Matched body, head transform, teeth, textures and performance tracks")
