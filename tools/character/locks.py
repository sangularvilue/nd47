"""Cycles curve children grown from the portable, posed character guides."""

import bpy
import numpy as np


def fibers(guides, copies=5, bend=1.0, interview=False):
    """Group neighbouring guides into locks without moving their roots."""
    from mathutils.kdtree import KDTree

    rng = np.random.default_rng(294)
    guides = np.asarray(guides, float).reshape(len(guides), -1, 3)
    count, steps = guides.shape[:2]
    t = np.linspace(0, 1, steps)[None, :, None]
    roots = guides[:, 0]
    normals = roots - [0, 0.004, -0.074]
    normals /= np.linalg.norm(normals, axis=1)[:, None]
    # Coherent directions of growth. Split the two sides of a part even
    # when roots touch, by including the projected tip in the distance.
    seeds = roots * 0.65 + guides[:, -1] * 0.35
    tree = KDTree(max(1, count // 9))
    for i in rng.choice(count, max(1, count // 9), replace=False):
        tree.insert(seeds[i], int(i))
    tree.balance()
    locks = np.array([tree.find(p)[1] for p in seeds])
    weight = (t * (2 - t)) ** 1.4 * rng.uniform(0.62, 0.932, (count, 1, 1))
    guides = guides + weight * (guides[locks] - guides)
    # Transport a local tangent frame across each guide. Children separate
    # near the bulb and gather loosely at the tip. Keep flyaways sparse.
    tangent = np.cross(normals, guides[:, -1] - roots)
    tangent /= np.maximum(1e-7, np.linalg.norm(tangent, axis=1)[:, None])
    across = np.cross(normals, tangent)
    # Break up uniform highlights using a different bend plane, crown height
    # and amount of spring per lock. Pin the bulbs and taper through the tips.
    phase = rng.uniform(-1.5, 1.5, size=(count, 1, 1))[locks]
    lift = rng.uniform(-0.002, 0.0046, size=(count, 1, 1))[locks]
    front = np.clip((roots[:, 1:2, None] + 0.016) / 0.063, 0.2, 1)
    front *= bend
    arch = np.sin(np.pi * t * (0.72 + 0.16 * phase))
    guides += normals[:, None] * lift * front * arch
    guides += tangent[:, None] * np.sin(5 * t + phase) * t * front * 0.002
    if interview:
        # A second scale of variation within each lock. Phase stays fixed
        # through the shot, including seeks. Respect short lengths and curl.
        wisps = np.random.default_rng(814)
        amount = wisps.uniform(0.0004, 0.0027, (count, 1, 1)) * front
        phase = wisps.uniform(-np.pi, np.pi, (count, 1, 1))
        amount = amount * t * (2 - t)
        guides += amount * (
            normals[:, None] * np.sin(6.2 * t + phase) + tangent[:, None] * np.sin(7.7 * t + phase)
        )
        # Rare fine hairs sit just above the combed surface.
        loose = wisps.random((count, 1, 1)) < 0.046
        guides += normals[:, None] * loose * amount * (1.65 + t)
    strands, radii = [], []
    for _ in range(copies):
        offsets = rng.normal(size=(2, count, 1, 1))
        delta = offsets[0] * tangent[:, None] + offsets[1] * across[:, None]
        tip = rng.normal(size=(count, 1, 3))
        length = rng.uniform(0.89, 1.045, (count, 1, 1))
        variation = np.where(rng.random((count, 1, 1)) < 0.019, 0.0052, 0.0004)
        path = roots[:, None] + length * (guides - roots[:, None])
        path += (0.00068 - 0.0004 * t) * delta + tip * variation * t**2
        path -= normals[:, None] * (1 - t) ** 6 * 0.0009
        strands.append(path)
        thickness = rng.uniform(0.000035, 0.000056, (count, 1, 1))
        radii.append(thickness * (1 - 0.96 * t**3))
    # Pigment varies in neighbouring tufts. Independent colour per hair alone
    # averages away as soon as several children occupy the same pixel.
    tuft = rng.normal(0, 0.63, count)[locks]
    tint = np.exp(tuft + rng.normal(0, 0.18, count) - 0.12).clip(0.21, 3.5)
    return (
        np.concatenate(strands).astype("f"),
        np.concatenate(radii).astype("f"),
        np.tile(tint, copies).astype("f"),
    )


def hair_material(recipe, interview=False, combed=False):
    mat = bpy.data.materials.new("Cuticle")
    mat.use_nodes = True
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    bs = nodes.new("ShaderNodeBsdfHairPrincipled")
    bs.inputs["Roughness"].default_value = 0.19 if interview else 0.267
    bs.inputs["Radial Roughness"].default_value = 0.235 if interview else 0.29
    bs.inputs["Random Roughness"].default_value = 0.14
    bs.inputs["IOR"].default_value = 1.55
    silver = recipe["gray"] / 100 if combed else 0
    if combed:
        # Widen the longitudinal reflection on the aligned temple hairs.
        bs.inputs["Roughness"].default_value = 0.286 + 0.122 * silver
        bs.inputs["Radial Roughness"].default_value = 0.325 + 0.085 * silver
        bs.inputs["Random Roughness"].default_value = 0.24
        bs.inputs["IOR"].default_value = 1.475
    h = recipe["color"]
    pigment = [max(0.001, (int(h[i : i + 2], 16) / 255) ** 2.2) for i in (1, 3, 5)]
    random = nodes.new("ShaderNodeHairInfo").outputs["Random"]
    ramp = nodes.new("ShaderNodeValToRGB")
    start, end = ramp.color_ramp.elements
    cutoff = 1 - recipe["gray"] / 100
    start.color = [*(v * 0.36 for v in pigment), 1]
    end.color = (0.57, 0.53, 0.47, 1)
    if silver:
        end.color = (0.48, 0.47, 0.45, 1)
    if cutoff > 0:
        point = ramp.color_ramp.elements.new(cutoff * 0.9999)
        point.color = [*(min(v * 1.46, 1) for v in pigment), 1]
    else:
        start.color = end.color
    if 0 < cutoff < 1:
        ramp.color_ramp.elements.new(cutoff).color = end.color
    if cutoff == 1:
        end.color = point.color
    link(random, ramp.inputs["Fac"])
    tint = nodes.new("ShaderNodeAttribute")
    tint.attribute_name = "tuftTint"
    pigment_mix = nodes.new("ShaderNodeVectorMath")
    pigment_mix.operation = "SCALE"
    link(ramp.outputs["Color"], pigment_mix.inputs[0])
    link(tint.outputs["Fac"], pigment_mix.inputs["Scale"])
    link(pigment_mix.outputs[0], bs.inputs["Color"])
    if interview:
        # Resolve projected pigment independently of the noisy specular lobe.
        # The third channel measures true strand coverage after lens sampling.
        channels = nodes.new("ShaderNodeCombineXYZ")
        link(tint.outputs["Fac"], channels.inputs["X"])
        link(random, channels.inputs["Y"])
        channels.inputs["Z"].default_value = 1
        aov = nodes.new("ShaderNodeOutputAOV")
        aov.aov_name = "Strand"
        link(channels.outputs[0], aov.inputs["Color"])
    link(bs.outputs[0], nodes["Material Output"].inputs["Surface"])
    return mat


def bind_groom(head, take, interview=False, archive=None, tousled=False, bundled=False, relaxed=False):
    curves = bpy.data.hair_curves.new("Groom")
    obj = bpy.data.objects.new(curves.name, curves)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = head
    if not take["guides"]:
        return lambda frame: None
    recipe = take["recipe"]
    # Limit extra crown volume for a buzz cut and for already curled hair.
    bend = min(1.0, recipe["length"] / 4) * min(1.0, (110 - recipe["curl"]) / 100)
    repair = False
    if archive is None:
        strands, radii, tint = fibers(take["guides"], bend=bend, interview=interview)
    else:
        from comb import comb
        from silver import pigment_gain, silver_tint
        from tufts import bundle_strength

        separation = bundle_strength(recipe) if bundled else 0
        strands, radii, tint = comb(take["guides"], bend, tousled=tousled, separation=separation)
        tint = silver_tint(tint, recipe["gray"])
        # Retain the actual posed inputs to Cycles for the detail pass.
        repair = relaxed or bool(separation)
        flags = {"repair_bends": True} if repair else {}
        np.savez(archive, strands=strands, radii=radii, tint=tint,
                 pigment_gain=pigment_gain(recipe["gray"]), **flags)
    count, steps = strands.shape[:2]
    curves.add_curves([steps] * count)
    curves.attributes.new("radius", "FLOAT", "POINT").data.foreach_set("value", radii.ravel())
    curves.attributes.new("tuftTint", "FLOAT", "CURVE").data.foreach_set("value", tint)
    curves.materials.append(
        hair_material(take["recipe"], interview=interview, combed=archive is not None)
    )
    tips = np.linspace(0, 1, steps, dtype="f")[None, :, None] ** 2
    offsets = np.zeros((len(take["frames"]), 3), dtype="f")
    if take.get("hairOffsets"):
        offsets = np.asarray(take["hairOffsets"], dtype="f")
        if offsets.shape != (len(take["frames"]), 3) or not np.isfinite(offsets).all():
            raise ValueError("Invalid hair offsets")

    from tufts import pose_strands

    def update(i):
        curves.position_data.foreach_set("vector", pose_strands(strands, tips, offsets[i], repair).ravel())
        curves.update_tag()

    return update
