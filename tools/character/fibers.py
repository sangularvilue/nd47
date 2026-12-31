"""Bind short film hairs in the original ICT chart and evaluate on the posed cache."""

from whiskers import beard_offsets
import bpy
from mathutils.bvhtree import BVHTree
import numpy as np


def bind_face_hair(head, part, recipe, materials, lashes_enabled=True):
    # Restrict the UV lookup to skin triangles. Mouth, eye and scalp charts can overlap.
    uv = np.asarray(part["uv"]).reshape(-1, 2) * [1536, -1024] + [0, 1024]
    triangles = np.asarray(part["ix"][: part["groups"][0]["count"]]).reshape(-1, 3)
    tree = BVHTree.FromPolygons(
        np.c_[uv, np.zeros(len(uv))].tolist(), triangles.tolist(), all_triangles=True
    )
    curves = bpy.data.curves.new("Facial hair", "CURVE")
    curves.dimensions = "3D"
    curves.resolution_u = 1
    curves.bevel_depth = 0.00005
    curves.bevel_resolution = 0
    obj = bpy.data.objects.new(curves.name, curves)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = head
    for mat in materials:
        curves.materials.append(mat)

    rng = np.random.default_rng(881)
    roots, tips, offsets, rad, lashes = [], [], [], [], []
    separate = set()
    beard = []
    for sign in [-1, 1]:

        def add(x, y, dx, dy, arc, radius, lash=0):
            roots.append([512 + sign * (512 - x), y])
            tips.append([512 + sign * (512 - x - dx), y + dy])
            offsets.append(arc)
            rad.append(radius)
            lashes.append(lash)

        # The rim follows a different arc above and below the tear film.
        first_lash = len(roots)
        for upper, count in [(True, 86), (False, 38)]:
            for i in range(count):
                t = (i + rng.uniform(0.04, 0.96)) / count
                x = 328 + 65 * t
                y = np.interp(
                    x,
                    [328, 342, 363, 377, 393],
                    [281, 278, 277, 278, 281] if upper else [297, 298, 298, 297, 297],
                )
                length = (
                    rng.uniform(4.6, 7.7)
                    * (0.55 + 0.45 * np.sin(t * np.pi))
                    * (1 if upper else 0.53)
                )
                u = np.linspace(0, 1, 5)
                dx = sign * length * (0.69 - t + rng.normal(0, 0.16))
                dy = (1 if upper else -1) * length * rng.uniform(0.4, 0.74)
                arc = np.stack(
                    [dx * u, dy * (u * u - 0.32 * u), length * u * (1 - 0.24 * u)], axis=1
                )
                add(
                    x,
                    y + rng.normal(0, 0.65),
                    0,
                    0,
                    arc,
                    1.35 if upper else 0.75,
                    sign if upper else 0,
                )
        if not lashes_enabled:
            separate.update(range(first_lash, len(roots)))
        for i in range(round(4.7 * recipe["brows"])):
            t = rng.random() ** 0.83
            x = 269 + 190 * t
            y = np.interp(x, [269, 305, 362, 425, 459], [203, 198, 196, 198, 201])
            y += rng.normal(0, 5 + 6 * t)
            length = rng.uniform(11, 29)
            dx = -length * (1 - 0.61 * t**5)
            dy = length * (0.42 - 0.52 * t - 0.58 * t**6) + rng.normal(0, 4)
            add(
                x,
                y,
                dx,
                dy,
                np.array([[0, 0, z] for z in [-0.07, 0.48, 0.81, 0.83, 0.48]]),
                rng.uniform(0.58, 1.28),
            )
        for i in range(round(44 * recipe["beard"])):
            x, y = rng.uniform([180, 440], [512, 810])
            # Preserve the clean margin of the lips, nostrils and cheekbones.
            if y < 540 + 0.34 * (x - 340) or np.hypot((512 - x) / 135, (y - 580) / 110) < 1:
                continue
            u = np.linspace(0, 1, 5) * rng.uniform(0.45, 1.1)
            arc = np.stack([sign * u * (512 - x) / 600, -u, u * 0.91], axis=1) * (
                0.34 + recipe["beard"] * 0.021
            )
            beard.append(len(roots))
            add(x, y, 0, 0, arc, rng.uniform(0.53, 1))

    # A second, finer layer sits underneath the stray hairs. Grow up from
    # the medial edge, then sweep laterally towards the tapered tail. Add
    # this last so the old lash and beard roots keep their exact seeds.
    for sign in [-1, 1]:
        under = np.random.default_rng(328 + sign)
        for _ in range(round(6.8 * recipe["brows"])):
            t = under.beta(1.55, 1.4)
            x = 270 + 186 * t
            axis = np.interp(x, [270, 316, 366, 423, 456], [205, 196, 194, 199, 202])
            width = 5 + 3 * t
            y = axis + np.clip(under.normal(), -2.1, 2.1) * width
            length = under.uniform(15, 32)
            dx = -length * (1 - 0.74 * t**6)
            dy = (0.3 - 0.47 * t - 0.55 * t**6) * length + 0.44 * (axis - y)
            arc = np.zeros((5, 3))
            arc[:, 1] = np.array([0, 0.17, 0.28, 0.18, 0]) * under.uniform(0.5, 1.2)
            arc[:, 2] = [-0.07, 0.34, 0.55, 0.50, 0.31]
            add(x, y, dx, dy + under.normal(0, 2), arc, under.uniform(0.62, 1.04))

    def bind(locations):
        ids = np.array([tree.find_nearest((x, y, 0))[2] for x, y in locations])
        tri = triangles[ids]
        abc = uv[tri]
        # Barycentric weights remain fixed through identity edits and speech.
        ab = abc[:, 1:] - abc[:, :1]
        inv = np.linalg.pinv(ab)
        w = np.einsum("ij,ijk->ik", locations - abc[:, 0], inv)
        if not np.isfinite(w).all() or np.max(np.abs(w)) > 1.01:
            raise ValueError("Hair roots outside the face chart")
        return tri, np.c_[1 - w.sum(axis=1), w]

    start, end = bind(roots), bind(tips)
    offsets = np.array(offsets) * 0.001
    lashes = np.array(lashes)
    ids = part["sourceIds"]
    lids = [
        (ids.index(a), ids.index(b), lashes == sign)
        for a, b, sign in [(1537, 1518, -1), (3751, 3732, 1)]
    ]
    beard = np.asarray(beard, dtype=int)
    lengths = np.linalg.norm(offsets[beard, -1], axis=1)
    sweep = np.random.default_rng(7621).normal(0, 0.34, len(beard))
    rad = np.asarray(rad)
    rad[beard] *= 1.28
    splines = []
    for i, r in enumerate(rad):
        # Preserve the existing brow and beard seeds when swapping lash rigs.
        color = len(materials) - 1 if not lashes[i] and rng.random() * 100 < recipe["gray"] else i % 3
        if i in separate:
            continue
        s = curves.splines.new("POLY")
        s.points.add(4)
        s.points.foreach_set("radius", np.array([1, 0.91, 0.72, 0.44, 0.05], dtype="f") * r)
        s.material_index = color
        splines.append((i, s))
    t = np.linspace(0, 1, 5)[None, :, None]
    co = np.ones((len(rad), 5, 4), dtype="f")

    def update(vertices):
        a, b = [np.einsum("ijk,ij->ik", vertices[tri], w) for tri, w in (start, end)]
        if len(beard):
            offsets[beard] = beard_offsets(vertices[start[0][beard]], lengths, sweep)
        co[:, :, :3] = a[:, None, :] * (1 - t) + b[:, None, :] * t + offsets
        for top, bottom, mask in lids:
            blink = 1 - np.clip((vertices[top, 1] - vertices[bottom, 1]) / 0.0075, 0, 1)
            co[mask, :, 1] -= offsets[mask, :, 2] * blink * 0.62
        for i, s in splines:
            s.points.foreach_set("co", co[i].ravel())

    return update
