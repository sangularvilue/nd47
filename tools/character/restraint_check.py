"""Compare the 24-frame 'May' excerpt on matching 384 px film exports."""

import argparse
import json
from pathlib import Path

import numpy as np

from aperture import visible_mouth
from dentition import finish
from optics import PORTRAIT

FRAMES = range(110, 134)


def measure(folder, scene):
    head = next(m for m in scene["meshes"] if m["name"] == "head")
    ids = head["sourceIds"]
    faces = np.memmap(
        folder / "face.bin", np.float32, "r", shape=(len(scene["frames"]), len(ids), 3)
    )
    # Repeat Cycles' enamel wear after welding the split ICT dental vertices.
    _, unique, inverse = np.unique(ids, return_index=True, return_inverse=True)
    slot = head["groups"][3]
    start, count = slot["start"], slot["count"]
    triangles = inverse[np.reshape(head["ix"][start : start + count], (-1, 3))]
    _, wear = finish(np.reshape(head["positions"], (-1, 3))[unique], triangles)
    # Sample each bilabial at the nearest frame to the phone midpoint
    # across the complete track, including closures outside the excerpt.
    stops = [round((a + b) * scene["fps"] / 2) for a, b, phone in scene["clip"]["phones"]
             if phone in ("B", "M", "P")]
    posed = {i: faces[i].copy() for i in set(FRAMES).union(stops)}
    for sample in posed.values():
        sample[:, 1] += wear[inverse]
    report = visible_mouth(scene, posed, FRAMES, size=384, offset=PORTRAIT)
    seals = visible_mouth(scene, posed, stops, size=384, offset=PORTRAIT)
    interior = [row["total"] for row in report]
    if any(interior[:2]):
        raise ValueError(f"Exposed interior during the M seal in {folder}")
    teeth = [row["visiblePixels"]["teeth"] for row in report]
    # Use the same signed central gap and bilateral corner landmarks as cadence.py.
    y = faces[FRAMES.start : FRAMES.stop, :, 1]
    gap = (y[:, ids.index(5533)] - y[:, ids.index(5517)]) * 1000
    lift = y[:, [ids.index(6185), ids.index(5680)]].mean(axis=1) * 1000
    step = np.abs(np.diff(lift))
    # Approximate speed by the 24 Hz displacement of paired landmarks,
    # excluding the loop boundary. This includes jaw-driven lip motion.
    centers = faces[:, [ids.index(6185), ids.index(5680)], 1].mean(axis=1) * 1000
    speed = np.abs(np.diff(centers))
    return dict(
        wholeTrack=dict(
            frames=len(centers),
            bilabialFrames=stops,
            exposedInteriorPx2=[row["total"] for row in seals],
            cornerStepP95Mm=round(float(np.percentile(speed, 95)), 3),
            peakCornerStepMm=round(float(speed.max()), 3),
            peakCornerStepToFrame=int(speed.argmax()) + 1,
        ),
        closedFrames=[i for i, area in zip(FRAMES, interior) if area == 0],
        peakTeethPx2=max(teeth),
        peakTeethFrame=FRAMES[int(np.argmax(teeth))],
        peakGapMm=round(float(gap.max()), 3),
        peakGapFrame=FRAMES[int(gap.argmax())],
        cornerRiseMm=[round(float(x), 3) for x in lift - lift[0]],
        peakCornerStepMm=round(float(step.max()), 3),
        peakCornerStepToFrame=FRAMES[int(step.argmax()) + 1],
        teethPx2=teeth,
        interiorPx2=interior,
        gapMm=[round(float(x), 3) for x in gap],
    )


def compare(before, after):
    if {f.name for f in before.glob("*.png")} != {f.name for f in after.glob("*.png")}:
        raise ValueError("Texture set changed")
    for file in [before / "outfit.bin", *before.glob("*.png")]:
        if file.read_bytes() != (after / file.name).read_bytes():
            raise ValueError(f"Changed {file.name}")
    scenes = [json.loads((folder / "scene.json").read_text()) for folder in (before, after)]
    amounts = [s["clip"]["delivery"].pop("restraint", 0) for s in scenes]
    # The export stores the posed frame-zero head in addition to face.bin.
    # Its soft tissue can change. Verify topology and the enamel bind points.
    first, second = [next(m for m in s["meshes"] if m["name"] == "head") for s in scenes]
    slot = first["groups"][3]
    teeth = first["ix"][slot["start"] : slot["start"] + slot["count"]]
    np.testing.assert_array_equal(
        np.reshape(first["positions"], (-1, 3))[teeth],
        np.reshape(second["positions"], (-1, 3))[teeth],
    )
    second["positions"] = first["positions"]
    if scenes[0]["fps"] != 24 or scenes[0] != scenes[1] or amounts[0] >= amounts[1]:
        raise ValueError("Expected matching 24 fps scenes differing only in restraint")
    return dict(
        first=FRAMES.start,
        last=FRAMES.stop - 1,
        fps=24,
        restraint=amounts,
        baseline=measure(before, scenes[0]),
        revised=measure(after, scenes[1]),
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("before", type=Path)
    parser.add_argument("after", type=Path)
    args = parser.parse_args()
    print(json.dumps(compare(args.before, args.after), indent=2, allow_nan=False))
