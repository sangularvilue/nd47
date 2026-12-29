"""Compare head-local facial motion in two ICT exports around the /m/ in May."""

import argparse
import json
from pathlib import Path

import numpy as np


FIRST, LAST, MAY_M = 96, 143, 111


def load(folder):
    scene = json.loads((folder / "scene.json").read_text())
    head = next((part for part in scene["meshes"] if part["name"] == "head"), None)
    if head is None:
        raise ValueError(f"{folder} has no head mesh")
    count = len(scene["frames"])
    source_frames = scene.get("sourceFrames", range(count))
    if len(source_frames) != count or any(
        b <= a for a, b in zip(source_frames, source_frames[1:])
    ):
        raise ValueError(f"{folder} has invalid sourceFrames")
    ids, unique = np.unique(head["sourceIds"], return_index=True)
    path = folder / "face.bin"
    shape = (count, len(head["sourceIds"]), 3)
    if path.stat().st_size != np.prod(shape) * 4:
        raise ValueError(f"{path} does not match the exported frame and vertex counts")
    face = np.memmap(path, dtype="<f4", mode="r", shape=shape)
    return scene, dict(zip(source_frames, range(count))), ids, unique, face


def cheek_zones(reference, ids):
    # Fixed patches around the cheek pad in cheeks.mjs. Select once from frame
    # zero so both takes measure the same skin, with each source vertex counted once.
    x, y, z = reference.T
    cheek = (np.abs(np.abs(x) - 0.048) < 0.016) & (np.abs(y + 0.039) < 0.010)
    cheek &= (z > 0.005) & (ids < 11248)
    return {"cheekL": ids[cheek & (x > 0)], "cheekR": ids[cheek & (x < 0)]}


def rms_motion(delta):
    return np.sqrt(np.mean(np.sum(delta**2, axis=-1), axis=-1))


def peak(values, frames):
    index = int(np.argmax(values))
    return {"value": round(float(values[index]), 4), "frame": int(frames[index])}


def measure(points, frames, fps):
    adjacent = np.diff(frames) == 1
    consecutive = adjacent[:-1] & adjacent[1:]
    step = np.diff(points, axis=0)
    accel = np.diff(step, axis=0) * fps**2
    return {
        "atMFromFirstMm": round(
            float(rms_motion(points[frames == MAY_M] - points[0])[0]), 4
        ),
        "peakFromFirstMm": peak(rms_motion(points - points[0]), frames),
        "peakStepMm": peak(rms_motion(step[adjacent]), frames[1:][adjacent]),
        "peakAccelerationMmPerS2": peak(
            rms_motion(accel[consecutive]), frames[1:-1][consecutive]
        ),
    }


def compare(before, after, reading=False):
    takes = [load(folder) for folder in (before, after)]
    first, second = [take[0] for take in takes]
    if any(first[key] != second[key] for key in ("fps", "mode")) or any(
        first["clip"][key] != second["clip"][key] for key in ("duration", "phones")
    ):
        raise ValueError(
            "Expected takes with matching FPS, playback mode, duration and phone timing"
        )

    _, before_frames, ids, unique, face = takes[0]
    window = range(50, 236) if reading else range(FIRST, LAST + 1)
    frames = np.array(sorted(set(before_frames) & set(takes[1][1]) & set(window)))
    if reading and (len(frames) != len(window) or first["fps"] != 24):
        raise ValueError("The full reading requires every frame 50–235 at 24 fps")
    adjacent = np.diff(frames) == 1
    if MAY_M not in frames or not (adjacent[:-1] & adjacent[1:]).any():
        raise ValueError(
            "Expected shared frame 111 and at least three consecutive frames in 96–143"
        )
    fps = first["fps"]
    zones = {
        "cornerL": [6185],
        "cornerR": [5680],
        **cheek_zones(face[before_frames[0], unique], ids),
        "mouthOpening": [5533, 5517],
    }

    metrics = {}
    for name, source_ids in zones.items():
        if len(source_ids) == 0:
            raise ValueError(f"No vertices in {name}")
        reports, samples = {}, []
        for label, (_, frame_map, take_ids, take_unique, face) in zip(
            ("before", "after"), takes
        ):
            if not np.isin(source_ids, take_ids).all():
                raise ValueError(f"{label} take is missing source vertices for {name}")
            columns = take_unique[np.searchsorted(take_ids, source_ids)]
            rows = [frame_map[frame] for frame in frames]
            points = face[np.ix_(rows, columns)].astype(np.float64) * 1000
            if not np.isfinite(points).all():
                raise ValueError(f"{label} take has non-finite positions in {name}")
            if name == "mouthOpening":
                # Signed vertical separation of the upper and lower inner lip.
                points = points[:, :1, 1:2] - points[:, 1:, 1:2]
            reports[label] = measure(points, frames, fps)
            if name == "mouthOpening":
                gap = points[:, 0, 0]
                reports[label].update(
                    gapAtSealMm=round(float(gap[frames == MAY_M][0]), 4),
                    peakGapMm=peak(gap, frames),
                )
            samples.append(points)
        metrics[name] = {
            "vertices": len(source_ids),
            **reports,
            "peakBetweenTakesMm": peak(rms_motion(samples[1] - samples[0]), frames),
        }
    return {
        "fps": fps,
        "first": int(frames[0]),
        "last": int(frames[-1]),
        "frameCount": len(frames),
        "mayMFrame": MAY_M,
        "metrics": metrics,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("before", type=Path)
    parser.add_argument("after", type=Path)
    parser.add_argument("--reading", action="store_true", help="Require all 186 frames of the published shot")
    args = parser.parse_args()
    try:
        result = compare(args.before, args.after, args.reading)
    except (OSError, ValueError, KeyError) as error:
        parser.error(str(error))
    print(json.dumps(result, allow_nan=False, separators=(",", ":")))
