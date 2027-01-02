"""Film eye and tooth surfaces on the existing animated topology."""

import numpy as np

# Metres from the target, in the Y-up performance cache. Shared with the
# projected contact test. Both shots use a 95 mm lens on a 36 mm sensor.
WORKSHOP = (0.335, 0.045, 0.841)
PORTRAIT = (0.131, 0.031, 0.887)
LENS = 95
SENSOR = 36


def cornea(mesh, points):
    # The source caps sit under animated lids. Change the surface normal of
    # the tear layer without growing the collision shell through a blink.
    xy = points[:, :2] / 0.0081
    z = np.sqrt(np.maximum(0.0, 1 - np.einsum("ij,ij->i", xy, xy)))
    mesh.normals_split_custom_set_from_vertices(np.c_[xy, z].tolist())


def enamel(mesh, points, faces, groups, dental_shade=0):
    # Label each crown from its connected component at bind time. Follow
    # the same vertices when the jaw moves. No dependence on camera angle.
    section = groups[3]
    begin = section["start"] // 3
    triangles = faces[begin : begin + section["count"] // 3]
    adjacent = {}
    for tri in triangles:
        for v in tri:
            adjacent.setdefault(v, set()).update(tri)
    rng = np.random.default_rng(183)
    tint = np.ones((len(points), 4), dtype="f")
    while adjacent:
        queue = [next(iter(adjacent))]
        ids = []
        while queue:
            vertex = queue.pop()
            if vertex in adjacent:
                queue.extend(adjacent.pop(vertex))
                ids.append(vertex)
        p = points[ids]
        upper = p[:, 1].mean() > -0.072
        y = p[:, 1] * (1 if upper else -1)
        edge = (y - y.min()) * 1000
        offset = np.abs(p[:, 0] - p[:, 0].mean())
        # More dentin toward the root. Less saturated at the thin biting edge.
        tip = np.exp(-edge / 1.8)[:, None]
        root = np.clip((edge - 3) / 8, 0, 1)[:, None]
        enamel = [0.58, 0.47, 0.34] + tip * [-0.12, -0.06, 0.02] - root * [0.12, 0.13, 0.11]
        shade = 1.0 - 0.16 * (offset / max(offset.max(), 0.0001)) ** 2
        tint[ids, :3] = enamel * shade[:, None] * rng.uniform(0.90, 1.05)
    if dental_shade:
        from dentition import finish

        tint, _ = finish(points, triangles, dental_shade, base_tint=tint)
    mesh.color_attributes.new(name="Enamel", type="FLOAT_COLOR", domain="POINT").data.foreach_set(
        "color", tint.ravel()
    )


def lip_gloss(uv):
    """Damp visible vermilion, in the same chart as lip-detail.mjs."""
    x, y = uv.T
    u = np.abs(x * 1536 - 512)
    y = (1 - y) * 1024
    outer = np.sqrt(np.maximum(0, 1 - (u / 122) ** 2))
    opening = (u / 94) ** 3
    bow = 9 * np.exp(-(((u - 27) / 14) ** 2))
    fade = np.clip((102 - u) / 35, 0, 1)
    def band(edge, moist):
        span = moist - edge
        t = (y - edge) / np.where(np.abs(span) > 1, span, 1)
        return np.exp(-(((t - 0.68) / 0.36) ** 2)) * np.clip((np.abs(span) - 2) / 10, 0, 1)
    upper = band(584 - 71 * outer - bow, 543 + 37 * opening)
    lower = band(586 + 76 * outer, 624 - 41 * opening)
    return fade * np.minimum(1, 0.46 * upper + 0.94 * lower)


def vermilion(mesh, uv):
    mask = lip_gloss(uv)
    mesh.attributes.new("Vermilion", "FLOAT", "CORNER").data.foreach_set("value", mask.astype("f"))


def lid_tint(points, upper):
    """Diffuse visibility under the upper lid in head-local metres."""
    rim = upper[np.argsort(upper[:, 0])]
    gap = np.interp(points[:, 0], rim[:, 0], rim[:, 1]) - points[:, 1]
    # A soft falloff over the first few millimetres of visible eye.
    # Keep the glossy tear coat separate. Do not change the aperture.
    t = np.clip((gap + 0.0007) / 0.0062, 0, 1)
    return 0.43 + 0.57 * t * t * (3 - 2 * t)


def lower_tint(points, lower):
    rim = lower[np.argsort(lower[:, 0])]
    gap = points[:, 1] - np.interp(points[:, 0], rim[:, 0], rim[:, 1])
    t = np.clip((gap + 0.0004) / 0.004, 0, 1)
    return 0.50 + 0.50 * t * t * (3 - 2 * t)


def bind_lid_shade(objects, parts, head, enclosure=False):
    """Follow the posed upper rim independently on both moving eyes."""
    ids = parts[head]["sourceIds"]
    rims = [[ids.index(i + offset) for i in range(1533, 1546)] for offset in (0, 2214)]
    lower = [[ids.index(i + offset) for i in range(1508, 1524)] for offset in (0, 2214)] if enclosure else []
    eyes = []
    for obj, part in zip(objects, parts):
        if part["name"] not in ("iris", "sclera"):
            continue
        attr = obj.data.attributes.new("LidShade", "FLOAT", "POINT")
        eyes.append((obj, attr, np.asarray(part["positions"]).reshape(-1, 3)))

    def update(vertices):
        inverse = objects[head].matrix_world.inverted()
        for obj, attr, points in eyes:
            relative = np.asarray(inverse @ obj.matrix_world)
            local = points @ relative[:3, :3].T + relative[:3, 3]
            side = int(relative[0, 3] > 0)
            shade = lid_tint(local, vertices[rims[side]])
            if enclosure:
                shade *= lower_tint(local, vertices[lower[side]])
            attr.data.foreach_set("value", shade.astype("f"))
            obj.data.update()

    return update


def iris_light(nodes, link, bs, slope):
    """Keep the outer tear normal while lighting a shallow iris bowl.

    This is an effective scattering direction, not a second ray interface.
    Use eye-local coordinates in metres so the field follows the globe.
    """
    geo = nodes.new("ShaderNodeNewGeometry")
    link(geo.outputs["Normal"], bs.inputs["Coat Normal"])
    coord = nodes.new("ShaderNodeTexCoord")
    axis = nodes.new("ShaderNodeVectorMath")
    axis.operation = "MULTIPLY_ADD"
    link(coord.outputs["Object"], axis.inputs[0])
    axis.inputs[1].default_value = (-slope, -slope, 0)
    axis.inputs[2].default_value = (0, 0, 1)
    normal = nodes.new("ShaderNodeVectorTransform")
    normal.vector_type = "NORMAL"
    normal.convert_from = "OBJECT"
    normal.convert_to = "WORLD"
    link(axis.outputs[0], normal.inputs[0])
    link(normal.outputs[0], bs.inputs["Normal"])
