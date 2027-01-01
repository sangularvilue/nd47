"""Report tongue-tip and tooth triangle contacts in a Film export."""

import argparse
import json
from pathlib import Path

import numpy as np


TIP_MIN = 16611
TIP_MAX = 17038
CONTACT_TOLERANCE = 1e-9  # Head-local meters.


def normalized(vectors):
    lengths = np.linalg.norm(vectors, axis=-1, keepdims=True)
    return np.divide(vectors, lengths, out=np.zeros_like(vectors), where=lengths > 0)


def intersection_mask(first, second):
    """Apply separating-axis tests to pairs of triangles, including coplanar pairs."""
    origin = first[:, :1]
    first = first - origin
    second = second - origin
    first_edges = normalized(np.roll(first, -1, axis=1) - first)
    second_edges = normalized(np.roll(second, -1, axis=1) - second)
    first_normal = normalized(np.cross(first_edges[:, 0], first_edges[:, 1]))[:, None]
    second_normal = normalized(np.cross(second_edges[:, 0], second_edges[:, 1]))[:, None]
    edge_crosses = np.cross(first_edges[:, :, None], second_edges[:, None, :])
    axes = normalized(np.concatenate([
        first_normal,
        second_normal,
        edge_crosses.reshape(-1, 9, 3),
        np.cross(first_edges, first_normal),
        np.cross(second_edges, second_normal),
    ], axis=1))
    a = first @ axes.transpose(0, 2, 1)
    b = second @ axes.transpose(0, 2, 1)
    separated = ((a.max(axis=1) + CONTACT_TOLERANCE < b.min(axis=1))
                 | (b.max(axis=1) + CONTACT_TOLERANCE < a.min(axis=1)))
    return ~separated.any(axis=1)


def contact_pairs(tip, teeth):
    """Limit narrow-phase tests to triangle bounding boxes that overlap."""
    tip_min, tip_max = tip.min(axis=1), tip.max(axis=1)
    teeth_min, teeth_max = teeth.min(axis=1), teeth.max(axis=1)
    near_tip = (
        (teeth_min <= tip_max.max(axis=0) + CONTACT_TOLERANCE)
        & (teeth_max >= tip_min.min(axis=0) - CONTACT_TOLERANCE)
    ).all(axis=1)
    near_indices = np.flatnonzero(near_tip)
    overlaps = (
        (tip_min[:, None] <= teeth_max[near_indices] + CONTACT_TOLERANCE)
        & (tip_max[:, None] >= teeth_min[near_indices] - CONTACT_TOLERANCE)
    ).all(axis=2)
    tip_rows, tooth_rows = np.nonzero(overlaps)
    tooth_rows = near_indices[tooth_rows]
    touching = intersection_mask(tip[tip_rows], teeth[tooth_rows])
    return tip_rows[touching], tooth_rows[touching]


def triangles_for(head, material):
    indices = np.asarray(head["ix"])
    return np.concatenate([
        indices[group["start"]:group["start"] + group["count"]].reshape(-1, 3)
        for group in head["groups"] if group["materialIndex"] == material
    ])


def report(directory):
    scene = json.loads((directory / "scene.json").read_text())
    head = next(mesh for mesh in scene["meshes"] if mesh["name"] == "head")
    ids = np.asarray(head["sourceIds"])
    tongue = triangles_for(head, 2)
    teeth = triangles_for(head, 3)
    tip = tongue[((ids[tongue] >= TIP_MIN) & (ids[tongue] <= TIP_MAX)).all(axis=1)]
    if not len(tip) or not len(teeth):
        raise ValueError("Film export has no tongue-tip or tooth triangles")
    frame_count = len(scene["frames"])
    frames = scene.get("sourceFrames", range(frame_count))
    positions = np.memmap(directory / "face.bin", "<f4", "r").reshape(frame_count, len(ids), 3)
    rows = []
    for source_frame, vertices in zip(frames, positions, strict=True):
        tip_rows, tooth_rows = contact_pairs(
            vertices[tip].astype(np.float64), vertices[teeth].astype(np.float64)
        )
        rows.append({
            "sourceFrame": source_frame,
            "intersectionPairs": len(tip_rows),
            "tipTriangles": len(np.unique(tip_rows)),
            "toothTriangles": len(np.unique(tooth_rows)),
            "tipSourceIds": np.unique(ids[tip[tip_rows]]).tolist(),
            "toothSourceIds": np.unique(ids[teeth[tooth_rows]]).tolist(),
        })
    return {
        "tipTriangleCount": len(tip),
        "toothTriangleCount": len(teeth),
        "frames": rows,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path, help="Directory containing scene.json and face.bin")
    print(json.dumps(report(parser.parse_args().export), indent=2))
