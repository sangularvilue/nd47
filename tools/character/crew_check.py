"""Detect exposed neck between the crew and jacket in the fixed recital shot."""

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def projected_gaps(cam, outfit, head):
    # Use the post-weld, subdivided geometry. The original tee intentionally
    # omits fabric behind the jacket, so collision testing alone misses holes.
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    vertices, faces, labels = [], [], []
    for obj in (outfit, head):
        posed = obj.evaluated_get(deps)
        offset = len(vertices)
        vertices.extend(posed.matrix_world @ v.co for v in posed.data.vertices)
        for p in posed.data.polygons:
            label = "skin" if obj == head else {1: "tee", 2: "jacket"}.get(p.material_index)
            if label:
                faces.append([offset + j for j in p.vertices])
                labels.append(label)
    bvh = BVHTree.FromPolygons(vertices, faces)
    orientation = cam.matrix_world.to_quaternion()
    step = cam.data.sensor_width / 384

    def material(x, y):
        v = Vector(((x - 191.5) * step, (191.5 - y) * step, -cam.data.lens))
        face = bvh.ray_cast(cam.location, orientation @ v)[2]
        return labels[face] if face is not None else None

    # Measure from either outside edge towards the centre. The visible
    # throat between the two inner edges of the band is meant to be open.
    gaps = []
    scanned = 0
    for y in range(337, 384):
        row = [material(x, y) for x in range(83, 301)]
        for side, line in enumerate((row, row[::-1])):
            if "tee" not in line or "jacket" not in line:
                continue
            end = line.index("tee")
            if "jacket" not in line[:end]:
                continue
            scanned += 1
            gap = end - 1 - max(i for i in range(end) if line[i] == "jacket")
            if gap:
                gaps.append([y, side, gap])
    if scanned < 40:
        raise ValueError("Expected Reed in the recital camera")
    return dict(
        sideScans=scanned,
        pixels=sum(g[2] for g in gaps),
        widest=max([0] + [g[2] for g in gaps]),
        gaps=gaps,
    )
