"""Assemble rendered passes and a matching transform-only hair filter input."""

import json
import math
import sys
from pathlib import Path

from incisor_profile import audit


def assemble(flow, work):
    original = json.loads((flow / "speech/scene.json").read_text())
    sparse = json.loads((work / "scene.json").read_text())
    if not original["fps"] == sparse["fps"] == 24:
        raise ValueError("Expected 24 Hz")
    if original["recipe"] != sparse["recipe"]:
        raise ValueError("Cannot reuse another actor or recipe")
    if sparse["sourceFrames"] != [0, *range(121, 162)]:
        raise ValueError("Expected 121–161 plus camera calibration")

    def head(scene):
        index = next(i for i, m in enumerate(scene["meshes"]) if m["name"] == "head")
        return [f[index] for f in scene["frames"]]

    matrices, replacement = head(original), head(sparse)
    if matrices[0] != replacement[0]:
        raise ValueError("Camera reference changed")
    # The 90 Hz tip simulation samples 42 preceding steps. Render the
    # tail after the head motion has stopped to avoid a hair discontinuity.
    indices = {f: i for i, f in enumerate(sparse["sourceFrames"]) if i}
    for f, i in indices.items():
        if f >= 150 and math.dist(matrices[f], replacement[i]) > 1e-10:
            raise ValueError(f"Head did not return by {f}")
        matrices[f] = replacement[i]
    tail = math.dist(original["hairOffsets"][161], sparse["hairOffsets"][-1])
    if not tail <= 1e-10:
        raise ValueError("Extend the retake until the hair returns")
    rows = audit(work, sparse=True)
    if any(r[0] for r in rows.values()):
        raise ValueError("Incisor crossing on the retake")
    target = work / "take"
    speech = target / "speech"
    passes = target / "movie/passes"
    speech.mkdir(parents=True, exist_ok=True)
    passes.mkdir(parents=True, exist_ok=True)
    # StrandMotion reads only the head object matrix and calibration pose.
    data = dict(meshes=[dict(name="head")], frames=[[m] for m in matrices])
    (speech / "scene.json").write_text(json.dumps(data))
    for f in range(50, 236):
        for ext in ("exr", "png"):
            src = (
                work / "out" / f"{indices[f]:04d}.{ext}"
                if f in indices
                else flow / "movie/passes" / f"{f:04d}.{ext}"
            )
            dst = passes / f"{f:04d}.{ext}"
            if dst.is_symlink() and dst.resolve() == src.resolve(strict=True):
                continue
            dst.symlink_to(src.resolve(strict=True))
    voice = target / "movie/tousled.mp4"
    src = (flow / "movie/tousled.mp4").resolve(strict=True)
    if not voice.is_symlink() or voice.resolve() != src:
        voice.symlink_to(src)
    print(
        json.dumps(
            dict(
                first=121,
                last=161,
                originalPasses=145,
                animatedFrames=len(indices),
                crossingFrames=[],
                returnFrame=150,
                hairMatchedAt=161,
                hairErrorMetres=tail,
            ),
            indent=2,
        )
    )


if __name__ == "__main__":
    assemble(*map(Path, sys.argv[1:]))
