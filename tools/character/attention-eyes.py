"""Compare Reed's rendered pupil visibility and world-space eyeline around the attention beat."""

import argparse
import json
from pathlib import Path

import numpy as np

from eye_motion import measure
from optics import PORTRAIT


def angles(directions):
    x, y, z = np.moveaxis(directions, -1, 0)
    return np.degrees(
        np.stack([np.arctan2(x, z), np.arctan2(y, np.hypot(x, z))], axis=-1)
    )


def read_take(cache, first, last):
    scene = json.loads((cache / "scene.json").read_text())
    poses = (
        np.asarray(scene["frames"])
        .reshape(len(scene["frames"]), -1, 4, 4)
        .swapaxes(2, 3)
    )
    sources = scene.get("sourceFrames", range(len(poses)))
    sparse = "sourceFrames" in scene
    start = sources.index(first)
    stop = sources.index(last) + 1
    if list(sources[start:stop]) != list(range(first, last + 1)):
        raise ValueError(f"{cache} needs consecutive source frames {first} to {last}")
    names = [part["name"] for part in scene["meshes"]]
    head = poses[:, names.index("head")]
    eyes = poses[:, [i for i, name in enumerate(names) if name == "iris"]]
    kappa = scene.get("optics", {}).get("angleKappa", 0.049)
    fps = scene["fps"]
    del scene

    lens = head[0, :3, 3] - [0, 0.022, 0] + PORTRAIT
    head = head[start:stop]
    eyes = eyes[start:stop]
    local = np.linalg.solve(head[:, None], eyes)
    sides = np.sign(local[..., 0, 3])
    visual = np.stack(
        [
            -sides * np.sin(kappa),
            np.zeros_like(sides),
            np.full_like(sides, np.cos(kappa)),
        ],
        axis=-1,
    )
    world = np.einsum("...ij,...j->...i", eyes[..., :3, :3], visual)
    to_camera = lens - eyes[..., :3, 3]
    camera_error = angles(world) - angles(to_camera)

    passes = cache / "out" if sparse else cache.parent / "movie" / "passes"
    measured = measure(cache, passes, start, stop)
    rows = []
    for i, frame in enumerate(sources[start:stop]):
        rows.append(
            dict(
                frame=frame,
                seconds=round(frame / fps, 4),
                pupilVisibleFraction=measured[i, :, 1].round(4).tolist(),
                irisVisibleAreaPx=measured[i, :, 0].round(3).tolist(),
                lensAngleDegrees=measured[i, :, 2].round(4).tolist(),
                gazeWorldYawPitchDegrees=angles(world[i]).round(4).tolist(),
                gazeMinusLensYawPitchDegrees=camera_error[i].round(4).tolist(),
                headWorldYawPitchDegrees=angles(head[i, :3, 2]).round(4).tolist(),
                irisTipFromGlobePx=measured[i, :, 3:5].round(3).tolist(),
                darkCentreFromGlobePx=measured[i, :, 5:7].round(3).tolist(),
            )
        )
    return fps, rows


def binocular_lens_angle(row):
    return sum(row["lensAngleDegrees"]) / 2


def events(rows, fps):
    dip_window = [row for row in rows if 125 <= row["frame"] <= 134]
    lowest = min(
        dip_window,
        key=lambda row: np.mean(row["gazeMinusLensYawPitchDegrees"], axis=0)[1],
    )
    away = max(dip_window, key=binocular_lens_angle)
    recovery = [row for row in rows if row["frame"] > away["frame"]]
    nearest = min(recovery, key=binocular_lens_angle)
    visible_return = next(
        (
            row
            for row in recovery
            if max(row["lensAngleDegrees"]) <= 2
            and min(row["pupilVisibleFraction"]) >= 0.75
        ),
        None,
    )
    return dict(
        dipWindow=[125, 134],
        lowestEyeline=lowest,
        farthestFromLens=away,
        closestAfterPeak=nearest,
        secondsFromPeakToClosest=round((nearest["frame"] - away["frame"]) / fps, 4),
        firstVisibleReturnWithinTwoDegrees=visible_return,
        framesWithBothPupilsAtLeast75Percent=[
            row["frame"] for row in rows if min(row["pupilVisibleFraction"]) >= 0.75
        ],
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("attention", type=Path)
    parser.add_argument("warm", type=Path)
    parser.add_argument("speech", type=Path)
    args = parser.parse_args()
    report = dict(
        description=(
            "Per-eye arrays use cache iris mesh order. Positive yaw points toward world +X, "
            "positive pitch points up. Lens angle is the 3D angular error for each eye. "
            "Pupil fractions use the geometric depth test on the rendered portrait."
        ),
        takes={},
    )
    for name, (first, last) in {
        "attention": (121, 161),
        "warm": (125, 153),
        "speech": (121, 161),
    }.items():
        fps, rows = read_take(getattr(args, name), first, last)
        shared = [row for row in rows if 125 <= row["frame"] <= 153]
        report["takes"][name] = dict(
            fps=fps, sharedRangeEvents=events(shared, fps), frames=rows
        )
    print(json.dumps(report, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
