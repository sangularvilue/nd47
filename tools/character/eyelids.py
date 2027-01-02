"""Grow individual lashes from the posed ICT strips hidden by the film exporter."""

import numpy as np


def lash_grid(part):
    """Return indices into the original pose stream, ordered from temple to nose."""
    # Each eye has three upper and three lower cards. Each is a 6 x 19 grid.
    # The cache retains their animated vertices even after dropping their faces.
    lookup = {source: i for i, source in enumerate(part["sourceIds"])}
    try:
        cards = np.array([lookup[i] for i in range(25351, 26719)]).reshape(12, 114)
    except KeyError as exc:
        raise ValueError("The film lash groom needs full ICT lash strips") from exc
    uv = np.asarray(part["uv"]).reshape(-1, 2)
    rows = np.take_along_axis(cards, np.argsort(-uv[cards, 1], axis=1), 1).reshape(12, 6, 19)
    grid = np.take_along_axis(rows, np.argsort(uv[rows, 0], axis=2), 2)
    grid[:6] = grid[:6, :, ::-1]
    return grid


class Lashes:
    def __init__(self, part, *, fan=0):
        grid = lash_grid(part)
        rng = np.random.default_rng(3185)
        # Three slightly separated follicles feed each small fan. The tip
        # follows the shared direction but each member has its own bend.
        card, center = [], []
        for i in (0, 3, 6, 9):
            fans = 37 if i % 6 == 0 else 19
            root = (np.arange(fans) + rng.uniform(0.08, 0.92, fans)) / fans
            center.extend(np.repeat(1.95 + 14.7 * root, 3))
            card.extend(np.tile(np.arange(i, i + 3), fans))
        card, center = np.asarray(card), np.asarray(center)
        n = len(card)
        upper = card % 6 < 3
        self.upper = upper
        t = np.linspace(0, 1, 6)
        spread = (card % 3 - 1) * 0.123 + rng.normal(0, 0.046, n)
        col = center[:, None] + spread[:, None] * (1 - 0.74 * t)
        j = np.floor(col).astype(int)
        row = np.arange(6)[None, :]
        self.a = grid[card[:, None], row, j]
        self.b = grid[card[:, None], row, j + 1]
        self.w = (col - j)[..., None]
        # Buffers use metres. Keep the inner corner free and shorten both
        # ends of the row. Scale each segment once at bind time so a blink
        # changes the direction of a lash without stretching its shaft.
        arch = np.sin(np.pi * (center - 1.95) / 14.7)
        scale = (0.47 + 0.53 * arch) * rng.uniform(0.64, 0.9, n) * np.where(upper, 1, 0.85)
        rest = self._sample(np.asarray(part["positions"]).reshape(-1, 3))
        self.length = np.linalg.norm(np.diff(rest, axis=1), axis=-1) * scale[:, None]
        # Raise the tips slightly around the local horizontal axis. Preserve
        # the studio-authored downturn across the shut lid and outer corner.
        angle = np.where(upper, 0.19, -0.02) + rng.normal(0, 0.073, n)
        # Fan the outer shaft above the lid while preserving the root direction.
        bend = np.random.default_rng(395).uniform(0.20, 0.58, n) * upper
        self.pitch = angle[:, None] + bend[:, None] * t[None, 1:]
        self.yaw = (rng.normal(0, 0.051, n) + np.where(card < 6, 0.05, -0.05))[:, None]
        width = rng.uniform(0.000046, 0.000065, n) * np.where(upper, 1, 0.70)
        # Lower lashes turn out in smaller, uneven fans. Decouple tips
        # without shifting follicles or changing the upper row.
        variation = np.random.default_rng(934)
        lower = ~upper
        self.yaw[lower, 0] += variation.normal(0, 0.17, lower.sum())
        self.pitch[lower] += variation.normal(0, 0.12, (lower.sum(), 1))
        self.length[lower] *= variation.uniform(0.53, 1.08, (lower.sum(), 1))
        width[lower] *= variation.uniform(0.68, 1.04, lower.sum())
        if not 0 <= fan <= 1:
            raise ValueError("Lash fan must be normalized")
        if fan:
            # Increase lift through the middle of the upper lid. Follicles
            # and the radius taper stay bound to the speaking face.
            lift = np.random.default_rng(678)
            curl = np.repeat(lift.uniform(0.11, 0.34, n // 3), 3)
            self.pitch[upper] += fan * curl[upper, None] * t[None, 1:] ** 0.65
            self.length[upper] *= (1 + fan * 0.18 * arch[upper, None])
            self.length[lower] *= 1 + fan * 0.21
            width *= 1 + fan * np.where(upper, 0.10, 0.14)
        self.radii = (width[:, None] * (1 - 0.94 * t**2.2)).astype("f")

    def _sample(self, vertices):
        return vertices[self.a] * (1 - self.w) + vertices[self.b] * self.w

    def points(self, vertices):
        path = self._sample(vertices)
        step = np.diff(path, axis=1)
        length = np.linalg.norm(step, axis=-1)
        if not np.all(length > 1e-8):
            raise ValueError("Invalid posed lash segment")
        step *= (self.length / length)[..., None]
        x, y, z = np.moveaxis(step, 2, 0)
        c, s = np.cos(self.pitch), np.sin(self.pitch)
        y, z = c * y + s * z, c * z - s * y
        c, s = np.cos(self.yaw), np.sin(self.yaw)
        x, z = c * x + s * z, c * z - s * x
        path[:, 1:] = path[:, :1] + np.cumsum(np.stack([x, y, z], axis=2), axis=1)
        return path.astype("f")


def bind_eyelids(head, part, color, *, fan=0, coverage=False):
    import bpy

    groom = Lashes(part, fan=fan)
    curves = bpy.data.hair_curves.new("Lashes")
    obj = bpy.data.objects.new(curves.name, curves)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = head
    count, steps = groom.radii.shape
    curves.add_curves([steps] * count)
    curves.attributes.new("radius", "FLOAT", "POINT").data.foreach_set("value", groom.radii.ravel())
    # A cylinder catches a broad, grazing reflection along the shaft.
    # Use the same pigment as the darkest brow hairs, with a rougher
    # longitudinal lobe to avoid isolated hot pixels on the fine tips.
    material = bpy.data.materials.new("Lash cuticle")
    material.use_nodes = True
    tree = material.node_tree
    shader = tree.nodes.new("ShaderNodeBsdfHairPrincipled")
    shader.inputs["Color"].default_value = [*(max(0.001, c * 0.65 * 1.6) for c in color), 1]
    shader.inputs["Roughness"].default_value = 0.39
    shader.inputs["Radial Roughness"].default_value = 0.42
    shader.inputs["Random Roughness"].default_value = 0.09
    shader.inputs["IOR"].default_value = 1.47
    tree.links.new(shader.outputs[0], tree.nodes["Material Output"].inputs["Surface"])
    if coverage:
        mask = tree.nodes.new("ShaderNodeOutputAOV")
        mask.aov_name = "Lash"
        mask.inputs["Color"].default_value = (1, 1, 1, 1)
    curves.materials.append(material)

    def update(vertices):
        curves.position_data.foreach_set("vector", groom.points(vertices).ravel())
        curves.update_tag()

    return update
