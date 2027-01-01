"""Local, orthographic visibility at closures. Units are millimetres and mm².

Rasterize the actual cached lids, lips, globes and iris caps. This isolates
coverage from material colour and camera motion. It deliberately excludes
transparent waterlines, hair and light transport.
"""

import numpy as np
from optics import WORKSHOP, LENS, SENSOR


def depth(triangles, centre, half_width=17, half_height=10, pitch=0.2):
    grid = np.full((round(2 * half_height / pitch), round(2 * half_width / pitch)), -np.inf)
    triangles = (triangles - [centre - half_width, -half_height, 0]) / [pitch, pitch, 1]
    lo = np.maximum(0, np.floor(triangles[:, :, :2].min(1)).astype(int))
    hi = np.minimum(grid.shape[::-1], np.ceil(triangles[:, :, :2].max(1)).astype(int))
    for i in np.flatnonzero((hi > lo).all(axis=1)):
        a, b, c = triangles[i]
        dx, dy, dz = b - a
        ex, ey, ez = c - a
        det = dx * ey - dy * ex
        if abs(det) < 1e-10:
            continue
        x, y = lo[i]
        X, Y = hi[i]
        py, px = np.ogrid[y:Y, x:X]
        px = px + 0.5 - a[0]
        py = py + 0.5 - a[1]
        u = (px * ey - py * ex) / det
        v = (py * dx - px * dy) / det
        inside = (u >= -1e-7) & (v >= -1e-7) & (u + v <= 1 + 1e-7)
        tile = grid[y:Y, x:X]
        np.maximum(tile, a[2] + u * dz + v * ez, out=tile, where=inside)
    return grid


def visibility(scene, faces, frames):
    meshes = scene["meshes"]
    head = next(i for i, p in enumerate(meshes) if p["name"] == "head")
    part = meshes[head]
    skin = np.array(part["ix"][: part["groups"][0]["count"]]).reshape(-1, 3)
    eyes = [
        (i, p["name"], np.array(p["positions"]).reshape(-1, 3), np.array(p["ix"]).reshape(-1, 3))
        for i, p in enumerate(meshes)
        if p["name"] in ("sclera", "iris")
    ]
    report = []
    for frame in frames:
        matrices = np.array(scene["frames"][frame]).reshape(-1, 4, 4).transpose(0, 2, 1)
        local = np.linalg.inv(matrices[head]) @ matrices
        areas = {}
        for j, name, points, indices in eyes:
            pos = (points @ local[j, :3, :3].T + local[j, :3, 3]) * 1000
            side = "left" if local[j, 0, 3] > 0 else "right"
            centre = local[j, 0, 3] * 1000
            if side not in areas:
                areas[side] = {"skin": depth(faces[frame][skin] * 1000, centre)}
            areas[side][name] = depth(pos[indices], centre)
        row = dict(frame=frame, second=round(frame / scene["fps"], 3))
        for side, maps in areas.items():
            visible = np.maximum(maps["sclera"], maps["iris"]) > maps["skin"]
            iris = visible & (maps["iris"] > maps["sclera"])
            row[side] = dict(
                eyeArea=round(np.count_nonzero(visible) * 0.04, 2),
                irisCapArea=round(np.count_nonzero(iris) * 0.04, 2),
            )
        report.append(row)
    return report


def visible_mouth(scene, faces, frames, size=384, offset=WORKSHOP, *, separate_tip=False):
    """Projected oral surfaces in the selected camera. Units are output pixels."""
    index = next(i for i, p in enumerate(scene["meshes"]) if p["name"] == "head")
    part = scene["meshes"][index]
    keys = part["sourceIds"]
    lip = [keys.index(5533), keys.index(5517)]
    # Reconstruct the fixed Y-up camera in cycles.py from the first head pose.
    matrices = np.array(scene["frames"])[:, index].reshape(-1, 4, 4).transpose(0, 2, 1)
    offset = np.array(offset)
    camera = matrices[0, :3, 3] + [0, -0.022, 0] + offset
    back = offset / np.linalg.norm(offset)
    right = np.cross([0, 1, 0], back)
    right /= np.linalg.norm(right)
    axes = np.stack([right, np.cross(back, right), back], axis=1)
    ix = np.asarray(part["ix"])
    ranges = []
    for g in part["groups"][:4]:
        ranges.append(ix[g["start"] : g["start"] + g["count"]].reshape(-1, 3))
    if len(ranges) != 4:
        raise ValueError("The projected mouth check requires a full film cache")
    labels = ["skin", "cavity", "gumAndTongue", "teeth"]
    if separate_tip:
        ids = np.asarray(keys)[ranges[2]]
        tip = ((ids >= 16611) & (ids <= 17038)).all(axis=1)
        ranges.append(ranges[2][tip])
        ranges[2] = ranges[2][~tip]
        labels[2] = "remainingTissue"
        labels.append("tongueTip")
    report = []
    for frame in frames:
        m = matrices[frame]
        local = (faces[frame] @ m[:3, :3].T + m[:3, 3] - camera) @ axes
        # Reciprocal forward distance is linear in projected coordinates.
        inv = -1 / local[:, 2:3]
        if np.any(inv <= 0):
            raise ValueError("Head crosses the portrait camera")
        uv = local[:, :2] * inv * (size * LENS / SENSOR)
        uv -= uv[lip].mean(0)
        projected = np.c_[uv, inv]
        planes = [
            depth(projected[tri], 0, half_width=24, half_height=9, pitch=0.25) for tri in ranges
        ]
        front = np.argmax(planes, axis=0)
        visible = {
            name: float(np.count_nonzero(front == slot)) / 16
            for slot, name in enumerate(labels)
            if slot
        }
        row = dict(frame=int(frame), visiblePixels=visible, total=sum(visible.values()))
        if separate_tip:
            # Positive behind the lip midpoint. Use a percentile to avoid
            # drawing conclusions from one isolated foreground sample.
            tip_depth = planes[-1][front == len(planes) - 1]
            row['tipBehindLipsMM'] = None if not tip_depth.size else round(
                1000 * (np.percentile(1 / tip_depth, 10) + local[lip, 2].mean()), 3
            )
        report.append(row)
    return report
