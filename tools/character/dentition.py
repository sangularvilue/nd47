"""Optional adult ICT dental finish. All edits live in the head bind space."""

import numpy as np


def _arches(points, triangles):
    # Work on the welded teeth only. Neither the triangle order nor the
    # numbering of the UV duplicates identifies a specific tooth.
    neighbors = {}
    for tri in triangles:
        for vertex in tri:
            neighbors.setdefault(vertex, set()).update(tri)
    teeth = []
    while neighbors:
        todo = [next(iter(neighbors))]
        ids = []
        while todo:
            vertex = todo.pop()
            if vertex in neighbors:
                todo.extend(neighbors.pop(vertex))
                ids.append(vertex)
        teeth.append(np.array(sorted(ids)))
    if len(teeth) != 32:
        raise ValueError("Dental finish requires 32 disconnected adult ICT teeth")
    teeth.sort(key=lambda ids: points[ids, 1].mean(), reverse=True)
    for arch in (teeth[:16], teeth[16:]):
        # Along each side of the arch, incisors have the greatest depth z.
        arch.sort(key=lambda ids: points[ids, 0].mean())
        for half in (arch[:8], arch[8:]):
            yield sorted(half, key=lambda ids: points[ids, 2].mean(), reverse=True)


def finish(points, triangles, dental_shade=0, *, oral=False, base_tint=None):
    """Return Enamel vertex colours and upper crown wear offsets in metres."""
    if not 0 <= dental_shade <= 100:
        raise ValueError("Dental shade out of range")
    # An existing portrait finish keeps its own colour and untrimmed bite.
    tint = np.ones((len(points), 4), dtype="f") if base_tint is None else base_tint.copy()
    if tint.shape != (len(points), 4):
        raise ValueError("Expected one RGBA per welded head point")
    wear = np.zeros(len(points), dtype="f")
    for quadrant, row in enumerate(_arches(points, triangles)):
        upper = quadrant < 2
        side = -1 if quadrant % 2 == 0 else 1
        for rank, ids in enumerate(row):
            p = points[ids] * 1000
            y = p[:, 1] if upper else -p[:, 1]
            edge = y - y.min()
            # Project on the tangent to the dental arc. Positive is distal
            # on either side. Restrict the width estimate to the crown.
            a = p[:, 0] * side - p[:, 2] * (0.22, 0.62, 1.1, 2.2)[min(rank, 3)]
            crown = a[edge < 8]
            u = np.clip(2 * (a - crown.min()) / max(np.ptp(crown), 0.1) - 1, -1, 1)

            # Shallow wear facets on the six fixed front teeth. Round the
            # distal corners of the lateral incisors more than the mesial
            # ones. Keep all changes inside the existing bite envelope.
            if base_tint is None and upper and rank < 3:
                base = (0.22, 0.60, 0.14)[rank] + side * (0.14, -0.16, 0.07)[rank]
                corner = (0.33, 0.60, 0.42)[rank] * u**2 * (1 + 0.24 * u)
                trim = np.minimum(1.05, base + corner) * np.clip(1 - edge / 5, 0, 1) ** 2
                wear[ids] = trim * 0.001
                edge = edge + trim
                edge -= edge.min()

            # Thin enamel transmits more of the dark oral cavity at the
            # cutting edge. Warmer, darker dentin dominates at the neck.
            thin = np.exp(-edge[:, None] / 1.05)
            neck = np.clip((edge[:, None] - 3.0) / 6.5, 0, 1)
            body = [0.51, 0.415, 0.305] - thin * [0.23, 0.15, 0.068]
            body -= neck * [0.17, 0.184, 0.16]
            if rank == 2:
                body *= [0.96, 0.91, 0.84]  # More chromatic canines.
            shade = 1 - 0.18 * u**2 + side * (0.018 if rank % 2 else -0.023)
            if oral:
                # The curved crown already shadows its sides. Ease the
                # painted falloff, especially toward the cutting surface.
                shade += 0.16 * u**2
                body *= [1.035, 1.012, 0.975]
            if base_tint is None:
                tint[ids, :3] = body * shade[:, None]
            if dental_shade:
                # Same relative linear RGB change as enamel.mjs. Dentin is
                # most apparent at the neck, less so near the incisal edge.
                depth = (0.075, 0.135, 0.205, 0.16)[min(rank, 3)]
                depth += side * (0.023 if rank % 2 else -0.017)
                loss = depth + 0.08 * neck + 0.047 * u[:, None] ** 2
                warm = 1 - 0.72 * thin
                tint[ids, :3] *= 1 - (loss + warm * [0, 0.046, 0.122]) * (dental_shade / 100)
    return tint, wear


def bind_teeth(mesh, points, faces, groups, dental_shade=0, *, oral=False):
    """Bind once, then apply to a fresh, welded copy of each posed sample."""
    slot = groups[3]
    start, count = slot["start"] // 3, slot["count"] // 3
    color, wear = finish(points, faces[start : start + count], dental_shade, oral=oral)
    mesh.color_attributes.new(name="Enamel", type="FLOAT_COLOR", domain="POINT").data.foreach_set(
        "color", color.ravel()
    )
    bs = mesh.materials[3].node_tree.nodes["Principled BSDF"]
    bs.inputs["Emission Strength"].default_value = 0.008
    bs.inputs["Subsurface Scale"].default_value = 0.00065
    bs.inputs["Subsurface Radius"].default_value = (1.0, 0.79, 0.57)
    bs.inputs["Coat IOR"].default_value = 1.336
    bs.inputs["Coat Roughness"].default_value = 0.17
    if oral:
        # Broader, more even transport through enamel below the saliva coat.
        bs.inputs["Subsurface Weight"].default_value = 0.68
        bs.inputs["Subsurface Scale"].default_value = 0.00155
        bs.inputs["Subsurface Radius"].default_value = (1.0, 0.9, 0.81)
        bs.inputs["Emission Strength"].default_value = 0.032
        bs.inputs["Coat Roughness"].default_value = 0.21
        bs.inputs["Specular IOR Level"].default_value = 0.27
    worn = np.flatnonzero(wear)

    def update(posed):
        posed[worn, 1] += wear[worn]

    return update
