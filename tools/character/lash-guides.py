"""Bake portable film lash guides and optionally write posed float32 XYZ samples."""

import argparse
import json
from pathlib import Path

import numpy as np

from eyelids import Lashes


def bake(cache, points_output, amount=0):
    scene = json.loads((cache / "scene.json").read_text())
    head = next(part for part in scene["meshes"] if part["name"] == "head")
    poses = len(scene["frames"])
    source_ids = np.asarray(head["sourceIds"])
    vertices = np.asarray(head["positions"]).reshape(-1, 3)
    groom = Lashes(head)
    rest = groom._sample(vertices)
    segment_lengths = np.linalg.norm(np.diff(rest, axis=1), axis=-1)
    if not np.all(segment_lengths > 1e-8):
        raise ValueError("Invalid rest lash segment")
    guides = {
        "a": source_ids[groom.a].ravel().tolist(),
        "b": source_ids[groom.b].ravel().tolist(),
        "w": groom.w.ravel(),
        "length": (groom.length / segment_lengths).ravel(),
        "pitch": groom.pitch.ravel(),
        "yaw": groom.yaw.ravel(),
        "radii": groom.radii.ravel(),
    }
    for key in ("w", "length", "pitch", "yaw", "radii"):
        guides[key] = guides[key].astype(float).round(10).tolist()

    # Per-shaft pitch delta in radians and relative length/radius gains.
    # Store the endpoint, never an actor-specific pose or absolute length.
    full = Lashes(head, fan=1)
    guides["fan"] = np.column_stack([
        (full.pitch - groom.pitch)[:, -1],
        full.length[:, 0] / groom.length[:, 0] - 1,
        np.where(groom.upper, 0.10, 0.14),
    ]).round(10).tolist()
    if points_output is not None:
        groom = Lashes(head, fan=amount / 100)
        faces = np.memmap(cache / "face.bin", dtype="<f4", mode="r",
                          shape=(poses, len(vertices), 3))
        with points_output.open("wb") as output:
            for face in faces:
                groom.points(face).astype("<f4", copy=False).tofile(output)

    asset = Path(__file__).resolve().parents[2] / "assets" / "character" / "lash-guides.json"
    asset.write_text(json.dumps(guides, separators=(",", ":"), allow_nan=False) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("points_output", type=Path, nargs="?",
                        help="Write little-endian float32 points in pose, lash, point, XYZ order")
    parser.add_argument("--fan", type=float, default=0)
    args = parser.parse_args()
    bake(args.cache, args.points_output, args.fan)
