"""Measure pupil placement relative to the projected ICT eyelid rims."""

import argparse
import json
from pathlib import Path

import numpy as np

from eye_motion import project
from optics import PORTRAIT


def lid_center(rim):
    """Use the area centroid of the polygon formed by the upper and lower rims."""
    previous = np.roll(rim, 1, axis=1)
    cross = rim[:, :, 0] * previous[:, :, 1] - rim[:, :, 1] * previous[:, :, 0]
    double_area = cross.sum(axis=1)
    center = np.full((len(rim), 2), np.nan)
    valid = np.abs(double_area) > 1e-6
    center[valid] = (
        (cross[valid, :, None] * (rim[valid] + previous[valid])).sum(axis=1)
        / (3 * double_area[valid, None])
    )
    return center, np.abs(double_area) / 2


def exposure(mask, split):
    """Return area and centre of visible eye surfaces, separated at the nose."""
    if mask.ndim != 2 or not np.isfinite(mask).all() or not 0 < split < mask.shape[1]:
        raise ValueError("Invalid eye coverage or split")
    results = []
    for start, end in [(0, split), (split, mask.shape[1])]:
        weight = np.clip(mask[:, start:end].astype(float), 0, 1)
        area = weight.sum()
        x = (weight.sum(0) @ np.arange(start, end)) / area + 0.5 if area else None
        results.append((area, x))
    return results


def measure(cache, frames, size=384, passes=None):
    """Project the film camera's view in source-frame numbers."""
    scene = json.loads((cache / "scene.json").read_text())
    parts = scene["meshes"]
    head = next(i for i, part in enumerate(parts) if part["name"] == "head")
    eyes = [i for i, part in enumerate(parts) if part["name"] == "iris"]
    matrices = np.asarray(scene["frames"]).reshape(len(scene["frames"]), -1, 4, 4).swapaxes(2, 3)
    numbers = scene.get("sourceFrames", range(len(matrices)))
    if len(numbers) != len(matrices) or any(a >= b for a, b in zip(numbers, numbers[1:])):
        raise ValueError("Invalid source frame mapping")
    lookup = {n: i for i, n in enumerate(numbers)}
    if len(eyes) != 2 or not all(f in lookup for f in frames):
        raise ValueError("Expected two iris caps and valid source frame numbers")

    source = parts[head]["sourceIds"]
    faces = np.memmap(
        cache / "face.bin", np.float32, mode="r", shape=(len(matrices), len(source), 3)
    )
    # Use the first instance of each source vertex, as lidContact does.
    index = {v: i for i, v in reversed(list(enumerate(source)))}
    rim = [*range(1533, 1546), *range(1508, 1524)]
    rim_ids = np.array([[index[v + offset] for v in rim] for offset in (0, 2214)])
    apex = []
    for i in eyes:
        cap = np.asarray(parts[i]["positions"]).reshape(-1, 3)
        apex.append(cap[cap[:, 2].argmax()])

    camera = matrices[0, head, :3, 3] - [0, 0.022, 0] + PORTRAIT
    back = PORTRAIT / np.linalg.norm(PORTRAIT)
    right = np.cross([0, 1, 0], back)
    right /= np.linalg.norm(right)
    basis = np.stack([right, np.cross(right, back), back], axis=1)
    kappa = scene.get("optics", {}).get("angleKappa", 0.049)
    rows = []
    for number in frames:
        frame = lookup[number]
        head_matrix = matrices[frame, head]
        eye_matrices = matrices[frame, eyes]
        eye_local = np.linalg.inv(head_matrix) @ eye_matrices
        sides = np.sign(eye_local[:, 0, 3])
        # ICT IDs with offset 2214 belong to the positive-x eye.
        rims = faces[frame, rim_ids[(sides > 0).astype(int)]]
        rims = rims @ head_matrix[:3, :3].T + head_matrix[:3, 3]
        projected_rims = project(rims.reshape(-1, 3), camera, basis, size)
        projected_rims = projected_rims[:, :2].reshape(2, -1, 2)
        center, area = lid_center(projected_rims)
        widths = np.ptp(projected_rims[:, :, 0], axis=1)

        rotation = eye_matrices[:, :3, :3]
        origin = eye_matrices[:, :3, 3]
        tips = np.einsum("eij,ej->ei", rotation, apex) + origin
        pupil = project(tips, camera, basis, size)[:, :2]
        visual_local = np.column_stack((-sides * np.sin(kappa), np.zeros(2), np.full(2, np.cos(kappa))))
        visual = np.einsum("eij,ej->ei", rotation, visual_local)
        lens = camera - origin
        angle = np.degrees(np.arctan2(
            np.linalg.norm(np.cross(visual, lens), axis=1),
            np.einsum("ei,ei->e", visual, lens),
        ))
        coverage = None
        if passes is not None:
            import OpenEXR
            with OpenEXR.File(str(passes / f"{frame:04d}.exr"), separate_channels=True) as image:
                mask = image.channels()["ViewLayer.Eye.R"].pixels
                if mask.shape != (size, size):
                    raise ValueError("Set --size to the square render width")
                coverage = exposure(mask, round(pupil[:, 0].mean()))
        observations = []
        for i in np.argsort(pupil[:, 0]):
            nasal = (center[i, 0] - pupil[i, 0]) * sides[i]
            # A blink may make the projected rims cross and invalidate their centroid.
            usable = np.isfinite(nasal) and area[i] >= widths[i] * size / 384
            observations.append(dict(
                pupilPx=pupil[i].round(2).tolist(),
                lidCenterPx=center[i].round(2).tolist() if usable else None,
                lidWidthPx=round(float(widths[i]), 2),
                lidAreaPx2=round(float(area[i]), 2),
                nasalOffsetPx=round(float(nasal), 2) if usable else None,
                visualAxisToLensDeg=round(float(angle[i]), 2),
            ))
        if coverage is not None:
            for entry, (pixels, x), i in zip(observations, coverage, np.argsort(pupil[:, 0])):
                entry["visibleEyeAreaPx2"] = round(float(pixels), 2)
                # A sliver of sclera can remain even after the iris disappears.
                entry["surfaceOffsetPx"] = (
                    round(float((x - pupil[i, 0]) * sides[i]), 2)
                    if x is not None and pixels >= widths[i] * size / 384 else None
                )
        rows.append(dict(frame=number, eyes=observations))
    return dict(size=size, angleKappa=kappa, eyeOrder="screen left to right", frames=rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("frames", type=int, nargs="*", default=[52, 83, 85, 111, 115, 123, 133, 155, 220])
    parser.add_argument("--size", type=int, default=384)
    parser.add_argument("--passes", type=Path, help="Optional directory of matching Cycles Eye AOVs")
    args = parser.parse_args()
    print(json.dumps(measure(args.cache, args.frames, args.size, args.passes), indent=2, allow_nan=False))
