"""Compare pupil exposure and eyeline in every fixed-camera casting portrait.

Pinhole visibility ignores hair, translucent meniscus, lens effects and lashes.
The dark-pixel centroid can include shadows and cannot establish gaze by itself.
"""
import json
from pathlib import Path
import sys
from eye_motion import measure

work = Path(sys.argv[1])
cast = "ages" if "--ages" in sys.argv else "audition"
actors = json.loads(Path(f"assets/character/{cast}.json").read_text())
rows = []
for i, actor in enumerate(actors):
    root = work / str(i)
    scene = json.loads((root / "scene.json").read_text())
    assert scene["sourceFrames"] == [0, 115] and {"maturity": 0, **scene["recipe"]} == {"maturity": 0, **actor}
    del scene
    observations = measure(root, root / "out", 1, 2)[0]
    rows.append({
        "actor": actor["name"],
        "visibleIrisPx2": observations[:, 0].round(2).tolist(),
        "visiblePupilFraction": observations[:, 1].round(4).tolist(),
        "visualAxisToLensDeg": observations[:, 2].round(3).tolist(),
    })
print(json.dumps(dict(frame=115, size=448, portraits=rows), indent=2, allow_nan=False))
