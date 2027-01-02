"""Run alone or pass an exported cache to measure expression response."""
import json
from pathlib import Path
import sys

import numpy as np

from skin_strain import bind_strain

points = np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0], [4, 2, 1]], dtype=float)
weights = bind_strain(points, [[0, 1, 2], [3, 3, 3]])
rest = weights(points)
np.testing.assert_allclose(rest, 0.64)
np.testing.assert_array_equal(weights(points[:, [1, 2, 0]] + 4), rest)
assert weights(points * 0.9)[0] > 0.97
assert weights(points * 1.1)[0] < 0.30
assert weights(points * 0.9)[3] == rest[3]
np.testing.assert_array_equal(weights(points), rest)

if len(sys.argv) > 1:
    cache = Path(sys.argv[1])
    scene = json.loads((cache / "scene.json").read_text())
    head = next(m for m in scene["meshes"] if m["name"] == "head")
    assert head["mats"][0]["relaxedNormal"]
    _, first, mapping = np.unique(head["sourceIds"], return_index=True, return_inverse=True)
    ix = mapping[head["ix"][:head["groups"][0]["count"]]]
    face = np.fromfile(cache / "face.bin", np.float32).reshape(-1, len(mapping), 3)
    evaluate = bind_strain(np.reshape(head["positions"], (-1, 3))[first], ix)
    uv = np.reshape(head["uv"], (-1, 2))[first]
    x, y = uv[:, 0] * 1536, (1 - uv[:, 1]) * 1024
    regions = {
        "forehead": (abs(x - 512) < 155) & (y > 90) & (y < 190),
        "lower lid": (abs(abs(x - 512) - 150) < 55) & (y > 315) & (y < 355),
        "mouth corner": (abs(abs(x - 512) - 148) < 24) & (y > 560) & (y < 645),
    }
    history = np.array([evaluate(f[first]) for f in face])
    assert np.isfinite(history).all() and history.min() >= 0.27999 and history.max() <= 1
    np.testing.assert_array_equal(history[0], evaluate(face[0, first]))
    for name, region in regions.items():
        series = history[:, region]
        print(name, region.sum(), "means", series.mean(axis=1).round(3),
              "median range", round(float(np.median(np.ptp(series, axis=0))), 4))
    assert np.ptp(history[:, regions["mouth corner"]], axis=0).max() > 0.1

    if len(sys.argv) == 4:
        # Match the second normal map against the original unweathered actor.
        # File numbering shifts when the exporter adds an image to a material.
        static, bare = map(Path, sys.argv[2:])
        control = json.loads((static / "scene.json").read_text())
        original = json.loads((bare / "scene.json").read_text())
        dry = next(m for m in original["meshes"] if m["name"] == "head")
        second = head["mats"][0].pop("relaxedNormal")
        assert (cache / second).read_bytes() == (bare / dry["mats"][0]["normal"]).read_bytes()
        for a, b in zip(scene["meshes"], control["meshes"], strict=True):
            for mat, other in zip(a["mats"], b["mats"], strict=True):
                for field in ("map", "normal", "roughnessMap", "reflectance", "relief"):
                    if mat.get(field):
                        assert (cache / mat[field]).read_bytes() == (static / other[field]).read_bytes()
                        mat[field] = other[field]
        assert scene == control
        for name in ("face.bin", "outfit.bin"):
            assert (cache / name).read_bytes() == (static / name).read_bytes()
        print("Matched scene, deformation, full and relaxed tangent maps")
