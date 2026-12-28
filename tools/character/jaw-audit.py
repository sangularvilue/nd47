"""Inspect jaw velocity and mouth visibility for 24 fps film exports containing source frames 96–143."""

import sys
import json
from pathlib import Path
import numpy as np
from scipy.sparse import coo_array
from scipy.sparse.csgraph import connected_components
from aperture import depth
from optics import PORTRAIT, WORKSHOP, LENS, SENSOR

WINDOW = np.arange(96, 144)
PAIRS = [(5711, 5966), (5533, 5517), (6216, 6470)]

if len(sys.argv) < 2:
    raise SystemExit("Expected at least one film export")
for path in map(Path, sys.argv[1:]):
    s = json.loads((path / "scene.json").read_text())
    h, head = next(
        (i, part) for i, part in enumerate(s["meshes"]) if part["name"] == "head"
    )
    ids = np.array(head["sourceIds"])
    index = dict(
        zip(s.get("sourceFrames", range(len(s["frames"]))), range(len(s["frames"])))
    )
    rows = [index[i] for i in WINDOW]
    xyz = np.memmap(
        path / "face.bin", "<f4", "r", shape=(len(s["frames"]), len(ids), 3)
    )
    cached = xyz[rows]
    groups = [
        np.array(head["ix"][g["start"] : g["start"] + g["count"]]).reshape(-1, 3)
        for g in head["groups"][:4]
    ]
    print(path)
    phone = lambda i: next(
        (p for a, b, p in s["clip"]["phones"] if a <= i / s["fps"] < b), "-"
    )
    for i in range(108, 115):
        pos = xyz[index[i]]
        diffs = [
            1000 * (pos[np.where(ids == top)[0][0]] - pos[np.where(ids == bot)[0][0]])
            for top, bot in PAIRS
        ]
        print(i, phone(i), "R/C/L gap Y,Z", np.array(diffs)[:, 1:].round(3).tolist())
    # Track the rigid lower arch. Weld UV seams before locating tooth crowns.
    vertices = np.unique(ids[groups[3]])
    edges = np.searchsorted(
        vertices, ids[groups[3]][:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2)
    )
    _, label = connected_components(
        coo_array((np.ones(len(edges)), edges.T), shape=(len(vertices),) * 2).tocsr(),
        directed=False,
    )
    columns = np.array([np.flatnonzero(ids == i)[0] for i in vertices])
    lower = [
        columns[label == i]
        for i in np.unique(label)
        if np.mean(xyz[0, columns[label == i], 1]) < -0.072
    ]
    print("Lower crown components:", len(lower))
    lower = np.concatenate(lower)
    upper = np.setdiff1d(columns, lower)
    for name, cols in [("lower crowns", lower), ("upper crowns", upper)]:
        center = cached[:, cols].mean(axis=1) * 1000
        motion = np.diff(center, axis=0)
        print(
            name,
            "step p95 mm",
            round(float(np.percentile(np.linalg.norm(motion, axis=1), 95)), 3),
        )
        for what, vec, frame in [
            ("step mm", motion, WINDOW[1:]),
            ("second diff mm/frame²", np.diff(motion, axis=0), WINDOW[1:-1]),
        ]:
            magnitude = np.linalg.norm(vec, axis=1)
            print(
                what,
                [
                    (int(frame[j]), phone(frame[j]), round(float(magnitude[j]), 3))
                    for j in np.argsort(-magnitude)[:5]
                ],
            )
        print("mean Y mm 109–115:", center[109 - 96 : 116 - 96, 1].round(3).tolist())
    matrices = np.array(s["frames"])[:, h].reshape(-1, 4, 4).transpose(0, 2, 1)
    lip = [np.flatnonzero(ids == i)[0] for i in PAIRS[1]]
    for name, offset in [("portrait", PORTRAIT), ("workshop", WORKSHOP)]:
        camera = matrices[0, :3, 3] + [0, -0.022, 0] + offset
        back = np.array(offset) / np.linalg.norm(offset)
        right = np.cross([0, 1, 0], back)
        right /= np.linalg.norm(right)
        basis = np.stack([right, np.cross(back, right), back], axis=1)
        for i in range(109, 113):
            row = index[i]
            m = matrices[row]
            p = (xyz[row] @ m[:3, :3].T + m[:3, 3] - camera) @ basis
            inv = -1 / p[:, 2:3]
            uv = p[:, :2] * inv * (384 * LENS / SENSOR)
            uv -= uv[lip].mean(0)
            projected = np.c_[uv, inv]
            planes = [
                depth(projected[t], 0, half_width=24, half_height=9, pitch=0.125)
                for t in groups
            ]
            front = np.argmax(planes, axis=0)
            x = np.arange(front.shape[1]) * 0.125 - 24 + 0.0625
            sectors = [x < -4, (x >= -4) & (x <= 4), x > 4]
            print(
                name,
                i,
                "oral area by R/C/L px²",
                [float(np.count_nonzero(front[:, side]) / 64) for side in sectors],
            )
